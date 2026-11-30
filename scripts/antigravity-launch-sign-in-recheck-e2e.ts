import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentProviderState } from "@openbot/contracts/ipc";
import { Effect, Exit } from "effect";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { ProviderRuntime } from "../src/backend/agent/provider-runtime";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { BUILT_IN_PROVIDER_DRIVERS, NO_PROVIDER_CREDENTIALS } from "../src/backend/provider-drivers";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-launch-sign-in-recheck-e2e");
const RECOVERY_WAIT_MS = 20_000;
const EXHAUSTION_WAIT_MS = 75_000;

const FAKE_AGY = `#!/usr/bin/env node
if (process.argv[2] === "--version") {
  process.stdout.write("1.5.19\\n");
  process.exit(0);
}
const fs = require("node:fs");
const NL = String.fromCharCode(10);
fs.appendFileSync(process.env.FAKE_AGY_LOG, JSON.stringify({ pid: process.pid }) + NL);
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const signedIn = () => fs.existsSync(process.env.FAKE_AGY_SIGNED_IN) && !fs.existsSync(process.env.FAKE_AGY_OFFLINE);
function handle(message) {
  if (message.id === undefined) return;
  switch (message.method) {
    case "initialize":
      return write({ id: message.id, result: {
        protocolVersion: 1,
        agentCapabilities: { auth: { logout: {} } },
        authMethods: [{ id: "oauth-personal", name: "Google" }],
      } });
    case "session/new":
      if (!signedIn()) return write({ id: message.id, error: { code: -32000, message: "Authentication required" } });
      return write({ id: message.id, result: {
        sessionId: "s-" + message.id,
        models: { availableModels: [{ modelId: "gemini-fake", name: "Gemini Fake" }], currentModelId: "gemini-fake" },
      } });
    default:
      return write({ id: message.id, result: {} });
  }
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
process.stdin.on("end", () => process.exit(0));
`;

interface CaseReport {
  atLaunch?: { state: AgentProviderState | undefined; recheckPending: boolean; starts: number };
  sendDuringRecheck?: { failed: boolean; recheckPending: boolean; signInRequired: boolean };
  end?: { states: (AgentProviderState | undefined)[]; recheckPending: boolean; starts: number };
}

interface Report {
  passed: boolean;
  offlineAtLaunch?: CaseReport;
  signedOut?: CaseReport;
  error?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-antigravity-launch-recheck-e2e-"));
const log = join(root, "agy.jsonl");
const signedInFile = join(root, "signed-in");
const offlineFile = join(root, "offline");
const executable = join(root, "bin", "antigravity");
const report: Report = { passed: false };
const saved = {
  GEMINI_HOME: process.env.GEMINI_HOME,
  OPENBOT_ANTIGRAVITY_PATH: process.env.OPENBOT_ANTIGRAVITY_PATH,
  FAKE_AGY_LOG: process.env.FAKE_AGY_LOG,
  FAKE_AGY_SIGNED_IN: process.env.FAKE_AGY_SIGNED_IN,
  FAKE_AGY_OFFLINE: process.env.FAKE_AGY_OFFLINE,
};
process.env.GEMINI_HOME = join(root, "gemini");
delete process.env.OPENBOT_ANTIGRAVITY_PATH;
process.env.FAKE_AGY_LOG = log;
process.env.FAKE_AGY_SIGNED_IN = signedInFile;
process.env.FAKE_AGY_OFFLINE = offlineFile;

async function starts(): Promise<number> {
  const text = await readFile(log, "utf8").catch(() => "");
  return text.split("\n").filter(Boolean).length;
}

const store = new AgentStore(join(root, "profile"), join(root, "home"), new OpenBotDatabase(join(root, "profile")));

function createRuntime(states: (AgentProviderState | undefined)[], onStatus: () => void): ProviderRuntime {
  return new ProviderRuntime({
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
      sharedRoot: () => join(root, "shared"),
      onProviderResumed: () => undefined,
      onProviderActivated: () => Effect.void,
      captureConfigRevision: () => 0,
    },
    emit: (event) => {
      if (event.type !== "status") return;
      const state = event.status.providers?.find((row) => row.id === "antigravity")?.state;
      if (states.at(-1) !== state) states.push(state);
      onStatus();
    },
    emitError: () => undefined,
    requestTimeoutMs: 5_000,
    preferredProvider: "antigravity",
    clientFactory: null,
    bundledExecutables: { antigravity: executable },
    credentials: NO_PROVIDER_CREDENTIALS,
    redactMcp: (text) => text,
  });
}

function waitFor(condition: () => boolean, timeoutMs: number, what: string, listen: (check: () => void) => void) {
  return new Promise<void>((resolveWait, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${what}.`)), timeoutMs);
    const check = () => {
      if (!condition()) return;
      clearTimeout(timer);
      resolveWait();
    };
    listen(check);
    check();
  });
}

async function runCase(
  prepare: () => Promise<void>,
  afterLaunch: (runtime: ProviderRuntime) => Promise<void>,
  done: (runtime: ProviderRuntime) => boolean,
  timeoutMs: number,
): Promise<CaseReport> {
  await rm(log, { force: true });
  await prepare();
  const states: (AgentProviderState | undefined)[] = [];
  let onStatus = () => {};
  const runtime = createRuntime(states, () => onStatus());
  const state = () => runtime.status().providers?.find((row) => row.id === "antigravity")?.state;
  const result: CaseReport = {};
  try {
    await runCauseEffect(runtime.start());
    result.atLaunch = {
      state: state(),
      recheckPending: runtime.signInRecheckPending("antigravity"),
      starts: await starts(),
    };
    await afterLaunch(runtime);
    const from = states.length;
    await waitFor(
      () => done(runtime),
      timeoutMs,
      "the sign-in rechecks to end",
      (check) => {
        onStatus = () => queueMicrotask(check);
      },
    );
    result.end = {
      states: states.slice(from),
      recheckPending: runtime.signInRecheckPending("antigravity"),
      starts: await starts(),
    };
    return result;
  } finally {
    for (const client of await runCauseEffect(runtime.dispose())) await runCauseEffect(client.stop());
  }
}

try {
  await mkdir(join(root, "bin"), { recursive: true });
  await writeFile(executable, FAKE_AGY);
  await chmod(executable, 0o755);
  const stateOf = (runtime: ProviderRuntime) =>
    runtime.status().providers?.find((row) => row.id === "antigravity")?.state;

  report.offlineAtLaunch = await runCase(
    async () => {
      await writeFile(signedInFile, "");
      await writeFile(offlineFile, "");
    },
    () => rm(offlineFile, { force: true }),
    (runtime) => stateOf(runtime) === "available",
    RECOVERY_WAIT_MS,
  );
  assert.equal(report.offlineAtLaunch.atLaunch?.state, "sign-in-required");
  assert.equal(report.offlineAtLaunch.atLaunch?.recheckPending, true);
  assert.equal(report.offlineAtLaunch.end?.states.at(-1), "available");
  assert.equal(report.offlineAtLaunch.end?.recheckPending, false);

  const signedOut: CaseReport = {};
  report.signedOut = signedOut;
  Object.assign(
    signedOut,
    await runCase(
      async () => {
        await rm(signedInFile, { force: true });
        await rm(offlineFile, { force: true });
      },
      async (runtime) => {
        const send = await Effect.runPromiseExit(runtime.ensureProvider("antigravity"));
        signedOut.sendDuringRecheck = {
          failed: Exit.isFailure(send),
          recheckPending: runtime.signInRecheckPending("antigravity"),
          signInRequired: runtime.signInRequired("antigravity"),
        };
      },
      (runtime) => !runtime.signInRecheckPending("antigravity"),
      EXHAUSTION_WAIT_MS,
    ),
  );
  assert.equal(signedOut.atLaunch?.state, "sign-in-required");
  assert.equal(signedOut.atLaunch?.recheckPending, true);
  assert.deepEqual(signedOut.sendDuringRecheck, { failed: true, recheckPending: true, signInRequired: true });
  assert.equal(signedOut.end?.recheckPending, false);
  assert.equal(signedOut.end?.states.at(-1), "sign-in-required");
  assert.ok((signedOut.end?.starts ?? 0) <= 5, "Gemini was checked at most 3 more times after the send");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
  throw error;
} finally {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
process.exit(0);
