import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type AccountUsageLimit, AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-usage-verify-retry-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-antigravity-verify-retry-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeAgy = join(root, "antigravity", "1.5.22", "bin", "antigravity");
const logPath = join(root, "agy.jsonl");
const verifyFlag = join(root, "verify");
const geminiHome = join(home, ".gemini");
const MINUTE = 60_000;

process.env.HOME = home;
process.env.GEMINI_HOME = geminiHome;
process.env.OPENBOT_ANTIGRAVITY_PATH = fakeAgy;
process.env.FAKE_AGY_LOG = logPath;
process.env.FAKE_AGY_VERIFY = verifyFlag;
mkdirSync(home, { recursive: true });

const realNow = Date.now.bind(Date);
let skewMs = 0;
Date.now = () => realNow() + skewMs;

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const FAKE_AGY = `#!/usr/bin/env node
if (process.argv[2] === "--version") {
  process.stdout.write("1.5.22\\n");
  process.exit(0);
}
const fs = require("node:fs");
const NL = String.fromCharCode(10);
const log = (entry) => fs.appendFileSync(process.env.FAKE_AGY_LOG, JSON.stringify({ pid: process.pid, ...entry }) + NL);
if (process.argv[2] === "usage") {
  const verify = fs.existsSync(process.env.FAKE_AGY_VERIFY);
  log({ usage: true, verify });
  if (verify) {
    process.stderr.write("Error: Eligibility check failed: Your current account is not eligible for Antigravity. Verify your account to continue." + NL);
    process.exit(1);
  }
  const reset = new Date(Date.now() + 3 * 86400000).toISOString();
  process.stdout.write(JSON.stringify({ status: "SUCCESS", command: { name: "usage", data: { groups: [
    { name: "Gemini Models", buckets: [{ id: "gemini-weekly", window: "weekly", remaining_fraction: 0.75, reset_time: reset }] },
  ] } } }) + NL);
  process.exit(0);
}
if (process.argv[2] === "-p") process.exit(0);
log({ start: true });
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const MODEL = "gemini-3-pro";
const setup = (sessionId) => ({ sessionId, models: { availableModels: [{ modelId: MODEL, name: "Gemini 3 Pro" }], currentModelId: MODEL } });
let sessions = 0;
function handle(message) {
  if (message.id === undefined) return;
  if (message.method === "initialize")
    return write({ id: message.id, result: { protocolVersion: 1, authMethods: [], agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } } } });
  if (message.method === "session/new") return write({ id: message.id, result: setup("agy-" + process.pid + "-" + ++sessions) });
  if (message.method === "session/resume" || message.method === "session/load") return write({ id: message.id, result: setup(message.params.sessionId) });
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

interface Poll {
  sent: number;
  reading: boolean;
  verifyAccount: boolean;
}

const report: { cases: { name: string; details: unknown }[]; passed: boolean; error?: string } = {
  cases: [],
  passed: false,
};

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  onChanged: () => () => {},
  onControlChanged: () => () => {},
  onDocumentChanged: () => () => {},
  clearControls: () => {},
  endControl: () => {},
  close: () => Effect.void,
  clearAgentSession: () => Effect.void,
  shareTab: () => undefined,
  unshareThread: () => undefined,
  agentTab: () => null,
};

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = realNow() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (realNow() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

function usageRuns(): number {
  if (!existsSync(logPath)) return 0;
  return completeLines(readFileSync(logPath, "utf8"))
    .filter(Boolean)
    .filter((line) => JSON.parse(line).usage === true).length;
}

await mkdir(join(root, "antigravity", "1.5.22", "bin"), { recursive: true });
await writeFile(fakeAgy, FAKE_AGY, { mode: 0o755 });
await mkdir(join(geminiHome, "antigravity-acp"), { recursive: true });
await writeFile(
  join(geminiHome, "antigravity-acp", "antigravity-oauth-token"),
  JSON.stringify({
    token: {
      access_token: "fake-access-token",
      token_type: "Bearer",
      refresh_token: "fake-refresh",
      expiry: new Date(realNow() + 3_600_000).toISOString(),
    },
    auth_method: "consumer",
    id_token_email: "",
  }),
  { mode: 0o600 },
);
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "antigravity",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "antigravity"),
});

async function pollAfter(minutes: number): Promise<Poll> {
  skewMs += minutes * MINUTE;
  const before = usageRuns();
  const usage = await runCauseEffect(agents.getUsage());
  const limit: AccountUsageLimit | undefined = usage.limits.find((entry) => entry.id === "antigravity");
  return {
    sent: usageRuns() - before,
    reading: Boolean(limit?.primary || limit?.secondary),
    verifyAccount: limit?.readFailedReason === "accountVerification",
  };
}

try {
  writeFileSync(verifyFlag, "");
  await runCauseEffect(agents.initialize());
  await waitFor(
    "Gemini to be available",
    () => agents.getStatus().providers?.find((row) => row.id === "antigravity")?.state === "available",
  );
  const unverified = await pollAfter(0);
  assert.ok(unverified.sent >= 1, "The first poll reads the usage.");
  assert.ok(unverified.verifyAccount, "The usage shows that Google must verify the account.");
  report.cases.push({ name: "an account that Google must verify", details: unverified });

  await rm(verifyFlag);
  const early = await pollAfter(0.5);
  assert.equal(early.sent, 0, "A poll half a minute after the failed read sends none.");
  assert.ok(early.verifyAccount, "It shows the kept failure.");
  const verified = await pollAfter(0.5 + 1 / 60);
  assert.equal(verified.sent, 1, "A poll one minute after the failed read reads again.");
  assert.ok(verified.reading, "After the verification, the usage shows a reading.");
  assert.ok(!verified.verifyAccount, "The verification status is gone.");
  report.cases.push({ name: "the status clears one minute after the verification", details: { early, verified } });

  writeFileSync(verifyFlag, "");
  const failedAgain = await pollAfter(4 + 1 / 60);
  assert.equal(failedAgain.sent, 1);
  assert.ok(failedAgain.verifyAccount);
  const waits: { minutes: number; early: number; due: number }[] = [];
  for (const minutes of [1, 2, 4, 5, 5]) {
    const before = await pollAfter(minutes - 0.25);
    const due = await pollAfter(0.25 + 1 / 60);
    assert.equal(before.sent, 0, `No read during the ${minutes} minute wait.`);
    assert.equal(due.sent, 1, `A read after the ${minutes} minute wait.`);
    assert.ok(due.verifyAccount, "Each failed read shows the verification status.");
    waits.push({ minutes, early: before.sent, due: due.sent });
  }
  report.cases.push({ name: "verification reads wait longer each time, up to five minutes", details: { waits } });

  await rm(verifyFlag);
  const recovered = await pollAfter(5 + 1 / 60);
  assert.equal(recovered.sent, 1);
  assert.ok(recovered.reading && !recovered.verifyAccount, "A read that succeeds clears the status.");
  report.cases.push({ name: "a later verification clears the status at the next read", details: recovered });
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  Date.now = realNow;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
