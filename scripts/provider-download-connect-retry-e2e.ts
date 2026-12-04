import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chmod, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { ProviderRuntimeSnapshot } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import lockValue from "../native-runtime.lock.json";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { ProviderRuntimeManager } from "../src/main/provider-runtime-manager";
import { parseAgentRuntimeLock } from "./agent-runtime-lock";

const OUT = resolve(import.meta.dirname, "../.openbot-build/provider-download-connect-retry-e2e");
const WAIT_MS = 30_000;
const VERSION = "999.0.0";
const root = await mkdtemp(join(tmpdir(), "openbot-provider-connect-retry-"));

type ArchiveAnswer = "connect-timeout" | "certificate" | "archive";

interface Outcome {
  phase: string;
  version: string | null;
  message: string | null;
  archiveRequests: number;
  installed: boolean;
}

interface Report {
  passed: boolean;
  recovers?: Outcome;
  neverConnects?: Outcome;
  certificateError?: Outcome;
  cancelDuringWait?: Outcome;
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
writeFileSync(join(packageRoot, "codex-path", "rg"), "");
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

function networkError(code: string, message: string): TypeError {
  return new TypeError("fetch failed", { cause: Object.assign(new Error(message), { code }) });
}

async function runScenario(
  name: string,
  answers: readonly ArchiveAnswer[],
  onArchiveRequest?: (manager: ProviderRuntimeManager, request: number) => void,
): Promise<Outcome> {
  const store = join(root, name, "store");
  const downloads = join(root, name, "downloads");
  mkdirSync(store, { recursive: true });
  mkdirSync(downloads, { recursive: true });
  let archiveRequests = 0;
  let manager: ProviderRuntimeManager | null = null;
  const fetchImpl = async (input: string | URL | Request): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.endsWith("/LICENSE")) return new Response(license);
    if (!url.endsWith(".tar.gz")) return new Response("not found", { status: 404 });
    archiveRequests += 1;
    if (manager) onArchiveRequest?.(manager, archiveRequests);
    const answer = answers[Math.min(archiveRequests, answers.length) - 1];
    if (answer === "connect-timeout")
      throw networkError(
        "UND_ERR_CONNECT_TIMEOUT",
        "Connect Timeout Error (attempted address: downloads.example.test:443, timeout: 10000ms)",
      );
    if (answer === "certificate") throw networkError("CERT_HAS_EXPIRED", "certificate has expired");
    return new Response(archive, { headers: { "content-length": String(archive.length) } });
  };
  manager = new ProviderRuntimeManager({
    root: store,
    downloadRoot: downloads,
    platform: "linux",
    architecture: "x64",
    lock,
    fetchImpl,
    availableDiskBytes: async () => Number.MAX_SAFE_INTEGER,
    updateRuntime: (_runtime, install) => install().pipe(Effect.asVoid),
  });
  const active = manager;
  const settled = new Promise<ProviderRuntimeSnapshot>((resolveWait, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${name} to settle.`)), WAIT_MS);
    const listener = (snapshot: ProviderRuntimeSnapshot) => {
      const phase = snapshot.providers.codex.phase;
      if (phase === "downloading" || phase === "finishing") return;
      clearTimeout(timer);
      active.off("status", listener);
      resolveWait(snapshot);
    };
    active.on("status", listener);
  });
  try {
    await runCauseEffect(active.download("codex"));
    const snapshot = await settled;
    return {
      phase: snapshot.providers.codex.phase,
      version: snapshot.providers.codex.version,
      message: snapshot.providers.codex.message,
      archiveRequests,
      installed: existsSync(join(store, "codex", "linux-x64", VERSION, "bin", "codex")),
    };
  } finally {
    await runCauseEffect(active.stop()).catch(() => undefined);
  }
}

try {
  const unreachable = sourceText("error.provider.downloadUnreachable");

  const recovers = await runScenario("recovers", ["connect-timeout", "connect-timeout", "archive"]);
  report.recovers = recovers;
  const neverConnects = await runScenario("never-connects", ["connect-timeout"]);
  report.neverConnects = neverConnects;
  const certificateError = await runScenario("certificate-error", ["certificate"]);
  report.certificateError = certificateError;
  const cancelDuringWait = await runScenario(
    "cancel-during-wait",
    ["connect-timeout", "archive"],
    (manager, request) => {
      if (request === 1) setImmediate(() => void runCauseEffect(manager.cancel("codex")).catch(() => undefined));
    },
  );
  report.cancelDuringWait = cancelDuringWait;

  report.passed =
    recovers.phase === "ready" &&
    recovers.version === VERSION &&
    recovers.archiveRequests === 3 &&
    recovers.installed &&
    neverConnects.phase === "download-error" &&
    neverConnects.message === unreachable &&
    neverConnects.archiveRequests === 3 &&
    !neverConnects.installed &&
    certificateError.phase === "download-error" &&
    certificateError.archiveRequests === 1 &&
    certificateError.message !== unreachable &&
    (certificateError.message ?? "").includes("certificate has expired") &&
    cancelDuringWait.phase !== "ready" &&
    cancelDuringWait.archiveRequests === 1 &&
    !cancelDuringWait.installed;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
