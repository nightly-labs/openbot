import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DEFAULT_PROVIDER_ACCOUNT_ID } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { ProviderRuntime } from "../src/backend/agent/provider-runtime";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MuseAgentClient } from "../src/backend/muse-client";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { BUILT_IN_PROVIDER_DRIVERS, NO_PROVIDER_CREDENTIALS } from "../src/backend/provider-drivers";

const OUT = resolve(import.meta.dirname, "../.openbot-build/muse-late-account-check-e2e");
const LATE_ANSWER_MS = 6_000;
const WAIT_MS = 20_000;

const FAKE_MUSE = `#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline");
if (process.argv.includes("--version")) {
  process.stdout.write("muse 1.4.28-R10562.1\\n");
  process.exit(0);
}
if (process.argv[2] !== "serve") process.exit(0);
const dir = process.env.FAKE_MUSE_DIR;
const send = (frame) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...frame }) + "\\n");
const lines = readline.createInterface({ input: process.stdin });
lines.on("close", () => process.exit(0));
lines.on("line", (line) => {
  const message = JSON.parse(line);
  if (message.id === undefined) return;
  const reply = (result) => send({ id: message.id, result });
  switch (message.method) {
    case "initialize":
      return reply({ schema: { version: 1, fingerprint: "fake" }, sessionDurability: "durable", serverInfo: { name: "muse", version: "1.4.28" } });
    case "account/read": {
      const answer = fs.existsSync(path.join(dir, "signed-in"))
        ? { state: "accountLogin", credentialRequired: true, label: "user@example.com" }
        : { state: "loggedOut", credentialRequired: true };
      const late = fs.existsSync(path.join(dir, "late"));
      return setTimeout(() => reply(answer), late ? ${LATE_ANSWER_MS} : 0);
    }
    case "model/list":
      return reply({ providerId: "meta", models: [{ modelId: "muse-1", displayLabel: "Muse 1", providerId: "meta" }] });
    default:
      return reply({});
  }
});
`;

interface Step {
  state?: string;
  message?: string | null;
  accountReady?: boolean;
}

const root = await mkdtemp(join(tmpdir(), "openbot-muse-late-account-check-e2e-"));
const executable = join(root, "bin", "muse");
const fakeDir = join(root, "fake");
const saved = { OPENBOT_MUSE_PATH: process.env.OPENBOT_MUSE_PATH, FAKE_MUSE_DIR: process.env.FAKE_MUSE_DIR };
process.env.OPENBOT_MUSE_PATH = executable;
process.env.FAKE_MUSE_DIR = fakeDir;
const store = new AgentStore(join(root, "profile"), join(root, "home"), new OpenBotDatabase(join(root, "profile")));
const report: { passed: boolean; lateCheck?: Step; afterSignedOutTurn?: Step; error?: string } = { passed: false };
const statusListeners = new Set<() => void>();

const runtime = new ProviderRuntime({
  offProviders: BUILT_IN_PROVIDER_DRIVERS.map((driver) => driver.id).filter((id) => id !== "muse"),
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
    if (event.type === "status") for (const listener of statusListeners) listener();
  },
  emitError: () => undefined,
  requestTimeoutMs: 5_000,
  preferredProvider: "muse",
  clientFactory: null,
  bundledExecutables: {},
  credentials: NO_PROVIDER_CREDENTIALS,
  redactMcp: (text) => text,
});

function museStep(): Step {
  const row = runtime.status().providers?.find((candidate) => candidate.id === "muse");
  return {
    ...(row ? { state: row.state, message: row.message ?? null } : {}),
    accountReady: runtime.accountReady("muse", DEFAULT_PROVIDER_ACCOUNT_ID),
  };
}

function waitForState(state: string): Promise<void> {
  return new Promise((resolveWait, reject) => {
    const check = () => {
      if (museStep().state !== state) return;
      statusListeners.delete(check);
      clearTimeout(timer);
      resolveWait();
    };
    const timer = setTimeout(() => {
      statusListeners.delete(check);
      reject(new Error(`Muse did not reach the state ${state}.`));
    }, WAIT_MS);
    statusListeners.add(check);
    check();
  });
}

try {
  await mkdir(join(root, "bin"), { recursive: true });
  await mkdir(fakeDir, { recursive: true });
  await writeFile(executable, FAKE_MUSE);
  await chmod(executable, 0o755);
  await writeFile(join(fakeDir, "signed-in"), "");
  await writeFile(join(fakeDir, "late"), "");

  await Effect.runPromise(runtime.ensureProvider("muse"));
  report.lateCheck = museStep();
  assert.equal(report.lateCheck.state, "available", "A late account check keeps Muse available.");
  assert.equal(report.lateCheck.accountReady, true, "A late account check keeps the Muse account ready.");

  await rm(join(fakeDir, "late"));
  await rm(join(fakeDir, "signed-in"));
  const client = runtime.currentClient("muse");
  assert.ok(client instanceof MuseAgentClient, "The Muse client runs.");
  client.emit("notification", {
    method: "error",
    params: { threadId: "t", turnId: "u", error: { message: "401 Unauthorized" }, willRetry: false },
  });
  await waitForState("sign-in-required");
  report.afterSignedOutTurn = museStep();
  assert.equal(report.afterSignedOutTurn.accountReady, false, "A signed-out Muse is not ready.");
  assert.equal(report.afterSignedOutTurn.message, "Sign in to Muse on the host computer to continue.");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message || String(error) : String(error);
} finally {
  for (const client of await runCauseEffect(runtime.dispose())) await runCauseEffect(client.stop());
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  process.exitCode = report.passed ? 0 : 1;
}
