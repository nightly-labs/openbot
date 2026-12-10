import { chmod, mkdtemp, rm } from "node:fs/promises";
import { request as httpRequest } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CentralAuthState, HostStatus } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseServerControlLines } from "./local-daemon-client";
import { ServerMode, takeServerModeEnvironment } from "./server-mode";

async function sendSocketRequest(socketPath: string, method: "GET" | "POST", path: string) {
  return await new Promise<{ status: number; lines: Record<string, string> }>((resolve, reject) => {
    const req = httpRequest({ socketPath, method, path }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("end", () => {
        resolve({
          status: res.statusCode ?? 0,
          lines: parseServerControlLines(Buffer.concat(chunks).toString("utf8")),
        });
      });
    });
    req.on("error", reject);
    req.end();
  });
}

describe("takeServerModeEnvironment", () => {
  it("uses OPENBOT_SERVER_CONTROL_DIR when provided", () => {
    const env = takeServerModeEnvironment(
      {
        OPENBOT_SERVER: "1",
        XDG_RUNTIME_DIR: "/run/user/1000",
        OPENBOT_SERVER_CONTROL_DIR: "/run/user/1000/openbot",
      },
      true,
      "linux",
    );
    expect(env).toEqual({
      controlSocketPath: "/run/user/1000/openbot/control.sock",
      setupPagePort: null,
    });
  });

  it("allows unpackaged runs when OPENBOT_DEV_SERVER=1 is set", () => {
    const env = takeServerModeEnvironment(
      { OPENBOT_SERVER: "1", OPENBOT_DEV_SERVER: "1", XDG_RUNTIME_DIR: "/run/user/1000" },
      false,
      "linux",
    );
    expect(env?.controlSocketPath).toBe("/run/user/1000/control.sock");
    expect(
      takeServerModeEnvironment({ OPENBOT_SERVER: "1", XDG_RUNTIME_DIR: "/run/user/1000" }, false, "linux"),
    ).toBeNull();
  });
});

describe("ServerMode local daemon endpoints", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const cleanup = cleanups.pop();
      if (cleanup) await cleanup();
    }
  });

  function createHarness(options: { configured: boolean; signedIn: boolean }) {
    let configured = options.configured;
    const authState: CentralAuthState = options.signedIn
      ? {
          status: "signed_in",
          user: { id: "u1", email: "owner@example.com", name: "Owner", avatarUrl: null },
        }
      : { status: "signed_out" };
    const status = (): HostStatus => ({
      phase: configured ? "online" : "unconfigured",
      configured,
      serverId: configured ? "srv-1" : null,
      serverName: configured ? "KovaForge" : null,
      logoUrl: null,
      appearance: null,
      enabledOnLaunch: configured,
      apiUrl: configured ? "wss://signal.openbot.run/v1/signal" : null,
      apiOnline: configured,
      message: null,
      remoteDesktopReady: false,
      remoteDesktopScreenRecordingDenied: false,
      remoteDesktopNeedsX11Session: false,
      remoteDesktopUnattended: false,
      remoteDesktopActiveSessions: 0,
      remoteDesktopMaxSessions: 0,
    });
    const host = {
      getStatus: vi.fn(status),
      configure: vi.fn(() =>
        Effect.sync(() => {
          configured = true;
          return status();
        }),
      ),
      start: vi.fn(() => Effect.sync(status)),
      updateIdentity: vi.fn(() => Effect.sync(status)),
      getMobileConnectHost: vi.fn(() => null),
      refreshRegistration: vi.fn(() => Effect.void),
      createLocalDaemonConnection: vi.fn(() =>
        Effect.succeed({
          serverId: "srv-1",
          serverName: "KovaForge",
          apiUrl: "http://localhost:43123",
          fingerprint: "fp-123",
          publicKey: "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAtest\n-----END PUBLIC KEY-----\n",
          username: "owner@example.com",
          sessionToken: "tok-secret-123",
          role: "owner" as const,
        }),
      ),
    };
    const centralAuth = {
      getState: vi.fn(() => authState),
      requestEmailCode: vi.fn(() => Effect.succeed(authState)),
      cancelCompanySignIn: vi.fn(() => Effect.succeed(authState)),
      verifyEmailCode: vi.fn(() => Effect.succeed(authState)),
      hasSession: vi.fn(() => options.signedIn),
      retry: vi.fn(() => Effect.succeed(authState)),
      canPersistSession: vi.fn(() => true),
      redeemServerClaim: vi.fn(() => Effect.succeed(null)),
      logout: vi.fn(() => Effect.succeed({ status: "signed_out" as const })),
      createMobileConnect: vi.fn(() => Effect.die("unused")),
    };
    return { host, centralAuth };
  }

  it("advertises user_data in /v1/status and mints loopback connection on /v1/local-connect", async () => {
    const dir = await mkdtemp(join(tmpdir(), "openbot-sm-"));
    await chmod(dir, 0o700);
    const socketPath = join(dir, "control.sock");
    const { host, centralAuth } = createHarness({ configured: true, signedIn: true });
    const mode = new ServerMode({
      environment: { controlSocketPath: socketPath, setupPagePort: null },
      version: "0.81.3",
      centralAuth,
      host,
      memory: null,
      userDataPath: "/home/test/.config/OpenBot",
      onError: () => undefined,
    });
    await Effect.runPromise(mode.listen());
    cleanups.push(async () => {
      await Effect.runPromise(mode.close());
      await rm(dir, { recursive: true, force: true });
    });

    const statusRes = await sendSocketRequest(socketPath, "GET", "/v1/status");
    expect(statusRes.status).toBe(200);
    expect(statusRes.lines.user_data).toBe("/home/test/.config/OpenBot");

    const connectRes = await sendSocketRequest(socketPath, "POST", "/v1/local-connect");
    expect(connectRes.status).toBe(200);
    const expectedPublicKey = "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAtest\n-----END PUBLIC KEY-----\n";
    expect(connectRes.lines).toMatchObject({
      server_id: "srv-1",
      server_name: "KovaForge",
      api_url: "http://localhost:43123",
      fingerprint: "fp-123",
      public_key_b64: Buffer.from(expectedPublicKey, "utf8").toString("base64"),
      username: "owner@example.com",
      session_token: "tok-secret-123",
      role: "owner",
    });
    expect(Buffer.from(connectRes.lines.public_key_b64 ?? "", "base64").toString("utf8")).toBe(expectedPublicKey);
  });

  it("returns 409 not_configured on /v1/local-connect when signed out and unconfigured", async () => {
    const dir = await mkdtemp(join(tmpdir(), "openbot-sm-"));
    await chmod(dir, 0o700);
    const socketPath = join(dir, "control.sock");
    const { host, centralAuth } = createHarness({ configured: false, signedIn: false });
    const mode = new ServerMode({
      environment: { controlSocketPath: socketPath, setupPagePort: null },
      version: "0.81.3",
      centralAuth,
      host,
      memory: null,
      userDataPath: "/home/test/.config/OpenBot",
      onError: () => undefined,
    });
    await Effect.runPromise(mode.listen());
    cleanups.push(async () => {
      await Effect.runPromise(mode.close());
      await rm(dir, { recursive: true, force: true });
    });

    const connectRes = await sendSocketRequest(socketPath, "POST", "/v1/local-connect");
    expect(connectRes.status).toBe(409);
    expect(connectRes.lines.error).toBe("not_configured");
  });
});
