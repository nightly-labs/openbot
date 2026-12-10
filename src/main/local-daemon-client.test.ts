import { chmod, mkdtemp, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Effect } from "effect";
import { afterEach, describe, expect, it } from "vitest";
import {
  decodeLocalDaemonConnection,
  detectLocalDaemonClient,
  localDaemonClientUserDataPath,
  requestLocalDaemonConnection,
  resolveLocalDaemonSocketCandidates,
} from "./local-daemon-client";
import { remoteServerSummaries } from "./remote-server-summaries";

async function startMockSocket(
  dirMode: number,
  socketMode: number,
  handler: (method: string, path: string) => { status: number; body: string },
) {
  const dir = await mkdtemp(join(tmpdir(), "openbot-ldc-"));
  await chmod(dir, dirMode);
  const socketPath = join(dir, "control.sock");
  const server: Server = createServer((req, res) => {
    const answer = handler(req.method ?? "GET", req.url ?? "/");
    res.writeHead(answer.status, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(answer.body);
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(socketPath, () => resolve());
  });
  await chmod(socketPath, socketMode);
  return {
    dir,
    socketPath,
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await rm(dir, { recursive: true, force: true });
    },
  };
}

describe("local-daemon-client", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const cleanup = cleanups.pop();
      if (cleanup) await cleanup();
    }
  });

  it("resolves candidate control sockets in priority order", () => {
    expect(
      resolveLocalDaemonSocketCandidates({
        OPENBOT_SERVER_CONTROL_DIR: "/custom/dir",
        XDG_RUNTIME_DIR: "/run/user/1000",
      }),
    ).toEqual(["/custom/dir/control.sock", "/run/user/1000/openbot/control.sock", "/run/user/1000/control.sock"]);
  });

  it("derives sibling client userData directory", () => {
    expect(localDaemonClientUserDataPath("/home/mike/.config/OpenBot")).toBe("/home/mike/.config/OpenBot-client");
  });

  it("rejects non-loopback api_url when decoding connection", () => {
    expect(
      decodeLocalDaemonConnection({
        server_id: "srv-1",
        server_name: "KovaForge",
        api_url: "https://remote.example.com",
        fingerprint: "fp",
        public_key: "pub",
        username: "owner",
        session_token: "tok",
        role: "owner",
      }),
    ).toBeNull();
    expect(
      decodeLocalDaemonConnection({
        server_id: "srv-1",
        server_name: "KovaForge",
        api_url: "http://localhost:43123",
        fingerprint: "fp",
        public_key: "pub",
        username: "owner",
        session_token: "tok",
        role: "owner",
      }),
    ).toEqual({
      serverId: "srv-1",
      serverName: "KovaForge",
      apiUrl: "http://localhost:43123",
      fingerprint: "fp",
      publicKey: "pub",
      username: "owner",
      sessionToken: "tok",
      role: "owner",
    });
  });

  it("preserves multiline PEM public keys via public_key_b64", () => {
    const pem = "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAtest\n-----END PUBLIC KEY-----\n";
    const decoded = decodeLocalDaemonConnection({
      server_id: "srv-1",
      server_name: "KovaForge",
      api_url: "http://localhost:43123",
      fingerprint: "fp",
      public_key_b64: Buffer.from(pem, "utf8").toString("base64"),
      username: "owner",
      session_token: "tok",
      role: "owner",
    });
    expect(decoded?.publicKey).toBe(pem);
  });

  it("omits the synthetic local server summary when includeLocalServer is false and remote servers exist", () => {
    const remoteServers = [
      {
        id: "srv-1",
        name: "KovaForge",
        apiUrl: "http://localhost:43123",
        fingerprint: "fp",
        publicKey: "pub",
        username: "owner@example.com",
        encryptedToken: "",
        remoteDesktopAvailable: false,
        logoVersion: null,
        role: "owner" as const,
      },
    ];
    const statusFor = () => ({
      state: "online" as const,
      compatibility: null,
      issue: null,
      connectionSequence: 1,
      capabilitiesPending: false,
      hostRestart: null,
      hostedSleep: null,
      hostedIssue: null,
      hostedStart: null,
    });
    const hidden = remoteServerSummaries(
      remoteServers,
      "srv-1",
      statusFor,
      {},
      () => false,
      () => undefined,
      false,
    );
    expect(hidden.map((server) => server.id)).toEqual(["srv-1"]);

    const fallback = remoteServerSummaries(
      [],
      "local",
      statusFor,
      {},
      () => false,
      () => undefined,
      false,
    );
    expect(fallback.map((server) => server.id)).toEqual(["local"]);
  });

  it("detects a matching private user daemon and fetches its loopback connection", async () => {
    const mock = await startMockSocket(0o700, 0o600, (method, path) => {
      if (method === "GET" && path === "/v1/status") {
        return { status: 200, body: "version=0.81.3\nuser_data=/home/mike/.config/OpenBot\n" };
      }
      if (method === "POST" && path === "/v1/local-connect") {
        return {
          status: 200,
          body: [
            "server_id=srv-1",
            "server_name=KovaForge",
            "api_url=http://localhost:44556",
            "fingerprint=fp-1",
            "public_key=pub-1",
            "username=owner@example.com",
            "session_token=secret-token",
            "role=owner",
          ].join("\n"),
        };
      }
      return { status: 404, body: "error=not_found\n" };
    });
    cleanups.push(mock.close);

    const detected = await detectLocalDaemonClient({
      environment: { OPENBOT_SERVER_CONTROL_DIR: mock.dir },
      platform: "linux",
      targetUserDataPath: "/home/mike/.config/OpenBot",
      explicitConnect: false,
    });
    expect(detected).toEqual({
      socketPath: mock.socketPath,
      targetUserDataPath: "/home/mike/.config/OpenBot",
    });

    const mismatch = await detectLocalDaemonClient({
      environment: { OPENBOT_SERVER_CONTROL_DIR: mock.dir },
      platform: "linux",
      targetUserDataPath: "/home/mike/.config/OtherProfile",
      explicitConnect: false,
    });
    expect(mismatch).toBeNull();

    const explicit = await detectLocalDaemonClient({
      environment: { OPENBOT_SERVER_CONTROL_DIR: mock.dir },
      platform: "linux",
      targetUserDataPath: "/home/mike/.config/OtherProfile",
      explicitConnect: true,
    });
    expect(explicit?.socketPath).toBe(mock.socketPath);

    const connection = await Effect.runPromise(requestLocalDaemonConnection(mock.socketPath));
    expect(connection.apiUrl).toBe("http://localhost:44556");
    expect(connection.sessionToken).toBe("secret-token");
  });

  it("refuses sockets in non-private directories or with group/world permissions", async () => {
    const badDir = await startMockSocket(0o755, 0o600, () => ({
      status: 200,
      body: "user_data=/home/mike/.config/OpenBot\n",
    }));
    cleanups.push(badDir.close);
    expect(
      await detectLocalDaemonClient({
        environment: { OPENBOT_SERVER_CONTROL_DIR: badDir.dir },
        platform: "linux",
        targetUserDataPath: "/home/mike/.config/OpenBot",
        explicitConnect: true,
      }),
    ).toBeNull();

    const badSock = await startMockSocket(0o700, 0o644, () => ({
      status: 200,
      body: "user_data=/home/mike/.config/OpenBot\n",
    }));
    cleanups.push(badSock.close);
    expect(
      await detectLocalDaemonClient({
        environment: { OPENBOT_SERVER_CONTROL_DIR: badSock.dir },
        platform: "linux",
        targetUserDataPath: "/home/mike/.config/OpenBot",
        explicitConnect: true,
      }),
    ).toBeNull();
  });
});
