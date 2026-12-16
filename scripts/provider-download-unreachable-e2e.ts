import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chmod, mkdtemp, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { ProviderRuntimeSnapshot } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import lockValue from "../native-runtime.lock.json";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { ProviderRuntimeManager } from "../src/main/provider-runtime-manager";
import { parseAgentRuntimeLock } from "./agent-runtime-lock";

const OUT = resolve(import.meta.dirname, "../.openbot-build/provider-download-unreachable-e2e");
const WAIT_MS = 30_000;
const VERSION = "999.0.0";
const ETAG = '"openbot-e2e-archive"';
const UNREACHABLE = sourceText("error.provider.downloadUnreachable");
const root = await mkdtemp(join(tmpdir(), "openbot-provider-download-unreachable-"));

type ServerMode = "reset-midway" | "resume" | "not-found";

interface Attempt {
  phase: string;
  message: string | null;
  showsAddress: boolean;
  rangeRequested: string | null;
}

interface Report {
  passed: boolean;
  resetMidway?: Attempt;
  retryAfterReset?: Attempt;
  refusedConnection?: Attempt;
  notFound?: Attempt;
  error?: string;
}

const report: Report = { passed: false };

const packageRoot = join(root, "package");
mkdirSync(join(packageRoot, "bin"), { recursive: true });
mkdirSync(join(packageRoot, "codex-path"), { recursive: true });
writeFileSync(join(packageRoot, "codex-package.json"), JSON.stringify({ version: VERSION }));
writeFileSync(join(packageRoot, "bin", "codex"), `#!/bin/sh\necho "codex-cli ${VERSION}"\n`);
await chmod(join(packageRoot, "bin", "codex"), 0o755);
writeFileSync(join(packageRoot, "bin", "codex-code-mode-host"), "");
writeFileSync(join(packageRoot, "codex-path", "rg"), "x".repeat(256 * 1024));
const archivePath = join(root, "codex.tar.gz");
execFileSync("tar", ["-czf", archivePath, "-C", packageRoot, "bin", "codex-path", "codex-package.json"]);
const archive = readFileSync(archivePath);
const license = Buffer.from("Apache License 2.0 (test copy)\n");
const sha256 = (value: Buffer) => createHash("sha256").update(value).digest("hex");

const pinned = parseAgentRuntimeLock(lockValue);
const lock = {
  ...pinned,
  codex: {
    ...pinned.codex,
    version: VERSION,
    tag: `rust-v${VERSION}`,
    licenseSha256: sha256(license),
    artifacts: {
      ...pinned.codex.artifacts,
      "linux-x64": {
        ...pinned.codex.artifacts["linux-x64"],
        assetSha256: sha256(archive),
        downloadBytes: archive.length,
        installedBytes: 1_000_000,
      },
    },
  },
};

function listeningPort(listening: Server): number {
  const address = listening.address();
  if (address === null || typeof address === "string") throw new Error("The test server has no port.");
  return address.port;
}

let mode: ServerMode = "reset-midway";
let rangeRequested: string | null = null;
const server: Server = createServer((request, response) => {
  rangeRequested = request.headers.range ?? null;
  if (mode === "not-found") {
    response.writeHead(404).end("not found");
    return;
  }
  const start = Number(/^bytes=(\d+)-$/u.exec(rangeRequested ?? "")?.[1] ?? 0);
  if (mode === "reset-midway") {
    response.writeHead(200, { "content-length": String(archive.length), etag: ETAG });
    response.write(archive.subarray(0, Math.floor(archive.length / 2)), () => {
      setTimeout(() => request.socket.resetAndDestroy(), 50);
    });
    return;
  }
  const body = archive.subarray(start);
  response.writeHead(start > 0 ? 206 : 200, {
    "content-length": String(body.length),
    etag: ETAG,
    ...(start > 0 ? { "content-range": `bytes ${start}-${archive.length - 1}/${archive.length}` } : {}),
  });
  response.end(body);
});
await new Promise<void>((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
const serverPort = listeningPort(server);
const closed = createServer();
await new Promise<void>((resolveListen) => closed.listen(0, "127.0.0.1", resolveListen));
const closedPort = listeningPort(closed);
await new Promise<void>((resolveClose) => closed.close(() => resolveClose()));

let archivePort = serverPort;
const fetchImpl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.endsWith("/LICENSE")) return new Response(license);
  if (url.endsWith(".tar.gz")) return fetch(`http://127.0.0.1:${archivePort}/codex.tar.gz`, init);
  return new Response("not found", { status: 404 });
};

const store = join(root, "store");
const downloads = join(root, "downloads");
mkdirSync(store, { recursive: true });
mkdirSync(downloads, { recursive: true });
const manager = new ProviderRuntimeManager({
  root: store,
  downloadRoot: downloads,
  platform: "linux",
  architecture: "x64",
  lock,
  fetchImpl,
  availableDiskBytes: async () => Number.MAX_SAFE_INTEGER,
  updateRuntime: (_runtime, install) => install().pipe(Effect.asVoid),
});

function codexSettles(): Promise<ProviderRuntimeSnapshot> {
  return new Promise((resolveWait, reject) => {
    const timer = setTimeout(() => reject(new Error("Timed out waiting for the Codex download to end.")), WAIT_MS);
    const listener = (snapshot: ProviderRuntimeSnapshot) => {
      const phase = snapshot.providers.codex.phase;
      if (phase !== "download-error" && phase !== "ready") return;
      clearTimeout(timer);
      manager.off("status", listener);
      resolveWait(snapshot);
    };
    manager.on("status", listener);
  });
}

async function attempt(nextMode: ServerMode, port: number): Promise<Attempt> {
  mode = nextMode;
  archivePort = port;
  rangeRequested = null;
  const settled = codexSettles();
  await runCauseEffect(manager.download("codex"));
  const snapshot = await settled;
  const message = snapshot.providers.codex.message;
  return {
    phase: snapshot.providers.codex.phase,
    message,
    showsAddress: message?.includes("127.0.0.1") ?? false,
    rangeRequested,
  };
}

try {
  const resetMidway = await attempt("reset-midway", serverPort);
  report.resetMidway = resetMidway;
  const retryAfterReset = await attempt("resume", serverPort);
  report.retryAfterReset = retryAfterReset;
  await rm(join(store, "codex"), { recursive: true, force: true });
  const refusedConnection = await attempt("resume", closedPort);
  report.refusedConnection = refusedConnection;
  const notFound = await attempt("not-found", serverPort);
  report.notFound = notFound;

  report.passed =
    resetMidway.phase === "download-error" &&
    resetMidway.message === UNREACHABLE &&
    retryAfterReset.phase === "ready" &&
    retryAfterReset.rangeRequested !== null &&
    retryAfterReset.rangeRequested !== "bytes=0-" &&
    refusedConnection.phase === "download-error" &&
    refusedConnection.message === UNREACHABLE &&
    !refusedConnection.showsAddress &&
    notFound.phase === "download-error" &&
    notFound.message === sourceText("error.provider.downloadHttp", { status: 404 });
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await runCauseEffect(manager.stop()).catch(() => undefined);
  await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
