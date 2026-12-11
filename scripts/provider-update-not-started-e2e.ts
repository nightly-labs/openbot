import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { ProviderRuntimeSnapshot } from "@openbot/contracts/ipc";
import { Effect, Result } from "effect";
import lockValue from "../native-runtime.lock.json";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { ProviderRuntime } from "../src/backend/agent/provider-runtime";
import { isProviderCliVersionNotStarted, ProviderCliVersionNotStartedError } from "../src/backend/agent-client";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { BUILT_IN_PROVIDER_DRIVERS, NO_PROVIDER_CREDENTIALS } from "../src/backend/provider-drivers";
import { ProviderRuntimeFailure } from "../src/main/provider-runtime-effects";
import { ProviderRuntimeManager } from "../src/main/provider-runtime-manager";
import { parseAgentRuntimeLock } from "./agent-runtime-lock";

const OUT = resolve(import.meta.dirname, "../.openbot-build/provider-update-not-started-e2e");
const OLDER = "1.5.3";
const NEWER = "1.5.4";
const WAIT_MS = 30_000;

const fakeAgy = (version: string, crashes: boolean) => `#!/usr/bin/env node
const fs = require("node:fs");
const NL = String.fromCharCode(10);
if (process.argv[2] === "--version") {
  process.stdout.write("${version}" + NL);
  process.exit(0);
}
if (${crashes}) process.kill(process.pid, "SIGILL");
fs.appendFileSync(process.env.FAKE_AGY_LOG, process.pid + NL);
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
function handle(message) {
  if (message.id === undefined) return;
  if (message.method === "initialize")
    return write({ id: message.id, result: { protocolVersion: 1, agentCapabilities: {}, authMethods: [] } });
  if (message.method === "session/new")
    return write({ id: message.id, result: {
      sessionId: "s-" + message.id,
      models: { availableModels: [{ modelId: "gemini-fake", name: "Gemini Fake" }], currentModelId: "gemini-fake" },
    } });
  write({ id: message.id, result: {} });
}
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let index;
  while ((index = buffer.indexOf(NL)) >= 0) {
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (line.trim()) handle(JSON.parse(line));
  }
});
setInterval(() => {}, 1000);
`;

interface UpdateResult {
  failed: boolean;
  markedNotStarted: boolean;
  state: string | undefined;
  version: string | null | undefined;
  messageNamesVersion: boolean;
}

interface Report {
  passed: boolean;
  idleProvider?: UpdateResult;
  runningProvider?: UpdateResult;
  olderAlsoFails?: UpdateResult;
  manager?: {
    phaseAfterFailure: string;
    savedAfterFailure: string;
    offerAfterFailure: string | null;
    offerAfterRestart: string | null;
    laterOfferAfterRestart: string | null;
    phaseAfterRetry: string;
    savedAfterRetry: string;
  };
  error?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-provider-update-not-started-e2e-"));
const log = join(root, "agy.log");
const report: Report = { passed: false };
process.env.FAKE_AGY_LOG = log;
process.env.GEMINI_HOME = join(root, "gemini");

async function fakeExecutable(scenario: string, version: string, crashes: boolean): Promise<string> {
  const bin = join(root, scenario, "agy", version, "bin");
  await mkdir(bin, { recursive: true });
  const executable = join(bin, "antigravity");
  await writeFile(executable, fakeAgy(version, crashes));
  await chmod(executable, 0o755);
  return executable;
}

async function updateBackend(scenario: string, runningBefore: boolean, olderCrashes = false): Promise<UpdateResult> {
  const older = await fakeExecutable(scenario, OLDER, olderCrashes);
  const newer = await fakeExecutable(scenario, NEWER, true);
  const store = new AgentStore(
    join(root, scenario, "profile"),
    join(root, scenario, "home"),
    new OpenBotDatabase(join(root, scenario, "profile")),
  );
  const providers = new ProviderRuntime({
    offProviders: BUILT_IN_PROVIDER_DRIVERS.map((driver) => driver.id).filter((id) => id !== "antigravity"),
    conversation: new ConversationRuntime(
      store,
      () => undefined,
      () => store.list(),
    ),
    hooks: {
      bindClient: () => undefined,
      onProvidersReady: () => Effect.void,
      onProviderLost: () => undefined,
      onClientStopped: () => Effect.void,
      isStopping: () => false,
      isProviderBusy: () => false,
      isAgentBusy: () => false,
      isProviderAssigned: () => true,
      onAgentClientLost: () => Effect.void,
      sharedRoot: () => join(root, scenario, "shared"),
      onProviderResumed: () => undefined,
      onProviderActivated: () => Effect.void,
      captureConfigRevision: () => 0,
    },
    emit: () => undefined,
    emitError: () => undefined,
    requestTimeoutMs: 5_000,
    preferredProvider: "antigravity",
    clientFactory: null,
    bundledExecutables: { antigravity: older },
    credentials: { ...NO_PROVIDER_CREDENTIALS, providerTempDirectory: join(root, scenario, "temp") },
    redactMcp: (text) => text,
  });
  const row = () => providers.status().providers?.find((candidate) => candidate.id === "antigravity");
  try {
    if (runningBefore) await runCauseEffect(Effect.result(providers.ensureProvider("antigravity")));
    const update = await runCauseEffect(
      Effect.result(
        providers.updateProviderCli(
          "antigravity",
          () => Effect.succeed(newer),
          new AbortController().signal,
          () => undefined,
        ),
      ),
    );
    const after = row();
    return {
      failed: Result.isFailure(update),
      markedNotStarted: Result.isFailure(update) && isProviderCliVersionNotStarted(update.failure.cause),
      state: after?.state,
      version: after?.version,
      messageNamesVersion: after?.message?.includes(NEWER) ?? false,
    };
  } finally {
    for (const client of await runCauseEffect(providers.dispose())) await runCauseEffect(client.stop());
  }
}

async function updateManager(): Promise<NonNullable<Report["manager"]>> {
  const version = "999.0.0";
  const packageRoot = join(root, "manager", "package");
  await mkdir(join(packageRoot, "bin"), { recursive: true });
  await mkdir(join(packageRoot, "codex-path"), { recursive: true });
  await writeFile(join(packageRoot, "codex-package.json"), JSON.stringify({ version }));
  await writeFile(join(packageRoot, "bin", "codex"), `#!/bin/sh\necho "codex-cli ${version}"\n`);
  await chmod(join(packageRoot, "bin", "codex"), 0o755);
  await writeFile(join(packageRoot, "bin", "codex-code-mode-host"), "");
  await writeFile(join(packageRoot, "codex-path", "rg"), "");
  const archivePath = join(root, "manager", "codex.tar.gz");
  execFileSync("tar", ["-czf", archivePath, "-C", packageRoot, "bin", "codex-path", "codex-package.json"]);
  const archive = await readFile(archivePath);
  const license = Buffer.from("Apache License 2.0 (test copy)\n");
  const sha256 = (value: Buffer) => createHash("sha256").update(value).digest("hex");
  const pinned = parseAgentRuntimeLock(lockValue);
  const lock = {
    ...pinned,
    codex: {
      ...pinned.codex,
      version,
      tag: `rust-v${version}`,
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
  const store = join(root, "manager", "store");
  const olderBin = join(store, "codex", "linux-x64", "0.1.0", "bin");
  await mkdir(olderBin, { recursive: true });
  await writeFile(join(olderBin, "codex"), `#!/bin/sh\necho "codex-cli 0.1.0"\n`);
  await chmod(join(olderBin, "codex"), 0o755);
  const savedPath = join(store, ".not-started-versions-linux-x64.json");
  const saved = async (): Promise<string> => (await readFile(savedPath, "utf8").catch(() => "")).trim();
  let starts = 0;
  const createManager = (codexVersion: string) =>
    new ProviderRuntimeManager({
      root: store,
      downloadRoot: join(root, "manager", "downloads"),
      platform: "linux",
      architecture: "x64",
      lock: { ...lock, codex: { ...lock.codex, version: codexVersion, tag: `rust-v${codexVersion}` } },
      availableDiskBytes: async () => Number.MAX_SAFE_INTEGER,
      fetchImpl: async (input) => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
        if (url.endsWith("/LICENSE")) return new Response(license);
        if (url.endsWith(".tar.gz"))
          return new Response(archive, { headers: { "content-length": String(archive.length) } });
        return new Response("not found", { status: 404 });
      },
      updateRuntime: (_runtime, install) =>
        install().pipe(
          Effect.flatMap(() => {
            starts += 1;
            return starts === 1
              ? Effect.fail(
                  new ProviderRuntimeFailure({ cause: new ProviderCliVersionNotStartedError("did not start") }),
                )
              : Effect.void;
          }),
        ),
    });
  const codexPhase = (manager: ProviderRuntimeManager, phase: string): Promise<ProviderRuntimeSnapshot> =>
    new Promise((resolveWait, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timed out waiting for Codex to be ${phase}.`)), WAIT_MS);
      const listener = (snapshot: ProviderRuntimeSnapshot) => {
        if (snapshot.providers.codex.phase !== phase) return;
        clearTimeout(timer);
        manager.off("status", listener);
        resolveWait(snapshot);
      };
      manager.on("status", listener);
    });
  const offerAfterStart = async (codexVersion: string) => {
    const manager = createManager(codexVersion);
    try {
      return (await runCauseEffect(manager.initialize())).providers.codex.availableVersion ?? null;
    } finally {
      await runCauseEffect(manager.stop()).catch(() => undefined);
    }
  };

  const first = createManager(version);
  let failure: ProviderRuntimeSnapshot;
  try {
    await runCauseEffect(first.initialize());
    const failed = codexPhase(first, "download-error");
    await runCauseEffect(first.download("codex"));
    failure = await failed;
  } finally {
    await runCauseEffect(first.stop()).catch(() => undefined);
  }
  const savedAfterFailure = await saved();
  const offerAfterRestart = await offerAfterStart(version);
  const laterOfferAfterRestart = await offerAfterStart("999.1.0");
  const retried = createManager(version);
  try {
    await runCauseEffect(retried.initialize());
    const ready = codexPhase(retried, "ready");
    await runCauseEffect(retried.download("codex"));
    const done = await ready;
    return {
      phaseAfterFailure: failure.providers.codex.phase,
      savedAfterFailure,
      offerAfterFailure: failure.providers.codex.availableVersion ?? null,
      offerAfterRestart,
      laterOfferAfterRestart,
      phaseAfterRetry: done.providers.codex.phase,
      savedAfterRetry: await saved(),
    };
  } finally {
    await runCauseEffect(retried.stop()).catch(() => undefined);
  }
}

try {
  report.idleProvider = await updateBackend("idle", false);
  report.runningProvider = await updateBackend("running", true);
  report.olderAlsoFails = await updateBackend("older-also-fails", false, true);
  report.manager = await updateManager();
  const kept = (result: UpdateResult) =>
    result.failed &&
    result.markedNotStarted &&
    result.state === "available" &&
    result.version === OLDER &&
    result.messageNamesVersion;
  report.passed =
    kept(report.idleProvider) &&
    kept(report.runningProvider) &&
    report.olderAlsoFails.failed &&
    !report.olderAlsoFails.markedNotStarted &&
    report.olderAlsoFails.state !== "available" &&
    !report.olderAlsoFails.messageNamesVersion &&
    report.manager.phaseAfterFailure === "download-error" &&
    report.manager.savedAfterFailure === JSON.stringify({ codex: "999.0.0" }) &&
    report.manager.offerAfterFailure === null &&
    report.manager.offerAfterRestart === null &&
    report.manager.laterOfferAfterRestart === "999.1.0" &&
    report.manager.phaseAfterRetry === "ready" &&
    report.manager.savedAfterRetry === JSON.stringify({});
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  const pids = (await readFile(log, "utf8").catch(() => "")).split("\n").filter(Boolean).map(Number);
  for (const pid of pids) {
    try {
      process.kill(pid);
    } catch {}
  }
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (!report.passed) process.exitCode = 1;
