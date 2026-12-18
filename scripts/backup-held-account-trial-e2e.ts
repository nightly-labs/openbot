import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { THREAD_TITLE_MARKER } from "../src/backend/agent/thread-title";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/backup-held-account-trial-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-backup-held-account-trial-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const install = join(root, "antigravity", "1.5.20", "bin");
const fakeAgy = join(install, "antigravity");
const logPath = join(root, "agy.jsonl");
const secondLimited = `${logPath}.second-limited`;
const accountRoot = join(root, "accounts");
const HELD = "gemini-neon";
const LOWER = "gemini-flash";
const HELD_TRIAL_MS = 5 * 60_000;
const DEFAULT_LIMIT =
  "Usage Limit Reached\n\nYou have reached your current quota for this period. Your limit will reset in 6 days, 22 hours.";
const SECOND_429 =
  "Agent execution error: agent executor error: generating and executing: RESOURCE_EXHAUSTED (code 429): Individual quota reached. Please upgrade your subscription to increase your limits. Resets in 1h0m0s.";
const CONTINUATION = "The previous provider stopped after starting this task";

process.env.HOME = home;
process.env.GEMINI_HOME = join(home, ".gemini");
process.env.OPENBOT_ANTIGRAVITY_PATH = fakeAgy;
mkdirSync(home, { recursive: true });
mkdirSync(install, { recursive: true });

const realNow = Date.now.bind(Date);
let clockOffset = 0;
Date.now = () => realNow() + clockOffset;

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { ProviderAccountStore } = await import("../src/backend/agent/provider-account-store");

const FAKE_AGY = `#!/usr/bin/env node
const LOG = ${JSON.stringify(logPath)};
const ACCOUNTS = ${JSON.stringify(accountRoot)};
const SECOND_LIMITED = ${JSON.stringify(secondLimited)};
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const NL = String.fromCharCode(10);
if (process.argv[2] === "--version") {
  process.stdout.write("1.5.20" + NL);
  process.exit(0);
}
const flag = (name) => {
  const value = process.argv.find((arg) => arg.startsWith("--" + name + "="));
  return value === undefined ? null : value.slice(name.length + 3);
};
const dir = flag("gemini-dir");
const where = dir && path.resolve(os.homedir(), dir).startsWith(ACCOUNTS) ? "second" : "default";
const log = (entry) => fs.appendFileSync(LOG, JSON.stringify({ where, ...entry }) + NL);
if (process.argv[2] === "-p") {
  const bucket = { id: "gemini-weekly", window: "weekly", remaining_fraction: 0.5, reset_time: "2099-01-01T00:00:00Z" };
  process.stdout.write(JSON.stringify({ status: "SUCCESS", num_turns: 0, conversation_id: "", command: { name: "usage", data: { groups: [{ name: "Gemini Models", buckets: [bucket] }] } } }) + NL);
  process.exit(0);
}
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const MODELS = ["gemini-main-a", "gemini-main-b", "gemini-main-c", "gemini-main-d", "gemini-main-e", "gemini-main-f", "gemini-main-g", ${JSON.stringify(HELD)}, ${JSON.stringify(LOWER)}];
const current = new Map();
const setup = (sessionId) => ({ sessionId, models: { availableModels: MODELS.map((modelId) => ({ modelId, name: modelId })), currentModelId: current.get(sessionId) ?? MODELS[0] } });
const update = (sessionId, value) => write({ method: "session/update", params: { sessionId, update: value } });
let sessions = 0;
function handle(message) {
  const params = message.params ?? {};
  if (message.id === undefined) return;
  switch (message.method) {
    case "initialize":
      return write({ id: message.id, result: { protocolVersion: 1, agentCapabilities: { loadSession: true, auth: { logout: {} }, sessionCapabilities: { resume: {} } }, authMethods: [{ id: "oauth-personal", name: "Google" }] } });
    case "session/new":
      return write({ id: message.id, result: setup("s-" + process.pid + "-" + ++sessions) });
    case "session/resume":
    case "session/load":
      return write({ id: message.id, result: setup(params.sessionId) });
    case "session/set_model":
      current.set(params.sessionId, params.modelId);
      return write({ id: message.id, result: {} });
    case "session/prompt": {
      const text = params.prompt.map((block) => block.text ?? "").join("");
      const model = current.get(params.sessionId) ?? MODELS[0];
      if (text.includes(${JSON.stringify(THREAD_TITLE_MARKER)})) {
        update(params.sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: '{"title":"Work"}' } });
        return write({ id: message.id, result: { stopReason: "end_turn" } });
      }
      const failure =
        where === "default" && model.startsWith("gemini-main-") && text.includes("QUOTA-NOW")
          ? ${JSON.stringify(DEFAULT_LIMIT)}
          : where === "second" && model === ${JSON.stringify(HELD)} && (text.includes("QUOTA-SECOND") || fs.existsSync(SECOND_LIMITED))
            ? ${JSON.stringify(SECOND_429)}
            : null;
      log({ event: "prompt", model, failed: failure !== null, continuation: text.includes(${JSON.stringify(CONTINUATION)}) });
      if (failure) {
        if (text.includes("ACT-FIRST"))
          update(params.sessionId, { sessionUpdate: "tool_call", toolCallId: "read-" + Date.now(), title: "Read notes.txt", kind: "read", status: "completed", rawInput: { path: "notes.txt" } });
        update(params.sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: NL + "\\u26A0 " + failure } });
        return write({ id: message.id, result: { stopReason: "end_turn" } });
      }
      update(params.sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Done." } });
      return write({ id: message.id, result: { stopReason: "end_turn" } });
    }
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
setInterval(() => {}, 1000);
`;
writeFileSync(fakeAgy, FAKE_AGY, { mode: 0o755 });

interface Prompt {
  where: "default" | "second";
  event: string;
  model: string;
  failed: boolean;
  continuation: boolean;
}

interface CaseReport {
  name: string;
  agent: string;
  status: string;
  nowOn: string;
  prompts: string[];
  notes: string[];
  errors: number;
  passed: boolean;
}

const report: { cases: CaseReport[]; passed: boolean; error?: string } = { cases: [], passed: false };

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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 30_000): Promise<T> {
  const deadline = realNow() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (realNow() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

function prompts(): Prompt[] {
  if (!existsSync(logPath)) return [];
  return completeLines(readFileSync(logPath, "utf8"))
    .filter(Boolean)
    .map((line): Prompt => JSON.parse(line))
    .filter((entry) => entry.event === "prompt");
}

const accounts = new ProviderAccountStore(join(userData, "openbot-provider-accounts-v1.json"), accountRoot);
await runCauseEffect(accounts.load());
const second = await runCauseEffect(accounts.create("antigravity"));
assert.ok(second, "The second Antigravity account exists.");
const secondId = second.id;
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const service = new AgentService({
  store,
  mailbox,
  browser,
  providerAccounts: accounts,
  preferredProvider: "antigravity",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "antigravity"),
});
const events: AgentEvent[] = [];
service.on("event", (event) => events.push(event));

const order = [
  { provider: "antigravity" as const, model: HELD, providerAccountId: secondId },
  { provider: "antigravity" as const, model: LOWER },
];

const idle = (agentId: string) =>
  service
    .listQueue(agentId)
    .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));

function agentOf(agentId: string) {
  const agent = store.list().find((candidate) => candidate.id === agentId);
  assert.ok(agent, `Agent ${agentId} exists.`);
  return agent;
}

function placeOf(agentId: string): string {
  const agent = agentOf(agentId);
  return `${agent.providerAccountId === secondId ? "second" : "default"}/${agent.model}`;
}

async function createAgent(name: string, model: string, onSecond = false) {
  const agent = await runCauseEffect(
    service.createAgent({
      name,
      description: "Checks a held backup account.",
      avatarSeed: model,
      avatarHue: null,
      provider: "antigravity",
      model,
      initialMessage: "Hello.",
    }),
  );
  await waitFor(`${name}: the first turn`, () => idle(agent.id));
  if (onSecond) await runCauseEffect(service.updateAgent({ agentId: agent.id, providerAccountId: secondId }));
  await runCauseEffect(service.updateAgent({ agentId: agent.id, backupModels: { automatic: true, order } }));
  return agent;
}

async function send(name: string, agentIds: string[], text: string): Promise<CaseReport[]> {
  const before = prompts().length;
  const since = events.length;
  const receipts = await Promise.all(agentIds.map((agentId) => runCauseEffect(service.sendMessage({ agentId, text }))));
  for (const receipt of receipts) {
    const deliveryId = receipt.deliveries[0]?.id;
    assert.ok(deliveryId, `${name}: the message has a delivery`);
    await waitFor(`${name}: the message to end`, () => {
      const status = mailbox.getDelivery(deliveryId)?.delivery.status;
      return status === "completed" || status === "failed" || status === "interrupted";
    });
  }
  await waitFor(`${name}: the queues to settle`, () => agentIds.every(idle));
  const ran = prompts().slice(before);
  const results: CaseReport[] = [];
  for (const [index, agentId] of agentIds.entries()) {
    const conversation = await runCauseEffect(service.readConversation(agentId));
    const notes = JSON.stringify(conversation).match(/(Usage limit reached|Provider error)[^"\\]*/g) ?? [];
    const deliveryId = receipts[index]?.deliveries[0]?.id ?? "";
    results.push({
      name: agentIds.length > 1 ? `${name} (${index + 1})` : name,
      agent: agentOf(agentId).name,
      status: mailbox.getDelivery(deliveryId)?.delivery.status ?? "missing",
      nowOn: placeOf(agentId),
      prompts: ran.map(
        (prompt) =>
          `${prompt.where}/${prompt.model} ${prompt.failed ? "failed" : "ok"}${prompt.continuation ? " continuation" : ""}`,
      ),
      notes: [...new Set(notes)],
      errors: events.slice(since).filter((event) => event.type === "error" && event.agentId === agentId).length,
      passed: false,
    });
  }
  report.cases.push(...results);
  return results;
}

function passTime(ms: number): void {
  clockOffset += ms;
}

try {
  await runCauseEffect(service.initialize());
  await waitFor("the second account to connect", () =>
    service
      .getStatus()
      .providers?.find((row) => row.id === "antigravity")
      ?.accounts?.some((account) => account.id === secondId && account.state === "connected"),
  );

  const holder = await createAgent("Holder", HELD, true);
  const [held] = await send("the second account gets a 429 with a late reset time", [holder.id], "QUOTA-SECOND");
  assert.deepEqual(held?.prompts, [`second/${HELD} failed`, `default/${LOWER} ok`]);
  held.passed = true;

  const early = await createAgent("Early", "gemini-main-a");
  const [skipped] = await send(
    "a failover soon after the 429 skips the held backup",
    [early.id],
    "ACT-FIRST QUOTA-NOW",
  );
  assert.equal(skipped?.status, "completed");
  assert.deepEqual(skipped.prompts, ["default/gemini-main-a failed", `default/${LOWER} ok continuation`]);
  assert.equal(skipped.nowOn, `default/${LOWER}`);
  skipped.passed = true;

  passTime(HELD_TRIAL_MS + 60_000);
  const recovered = await createAgent("Recovered", "gemini-main-b");
  const [tried] = await send(
    "after the try interval, the held backup gets one real try and keeps the order",
    [recovered.id],
    "ACT-FIRST QUOTA-NOW",
  );
  assert.equal(tried?.status, "completed");
  assert.deepEqual(tried.prompts, ["default/gemini-main-b failed", `second/${HELD} ok continuation`]);
  assert.equal(tried.nowOn, `second/${HELD}`);
  assert.equal(tried.errors, 0);
  tried.passed = true;

  const released = await createAgent("Released", "gemini-main-c");
  const [used] = await send("the working try ends the hold for every agent", [released.id], "QUOTA-NOW");
  assert.deepEqual(used?.prompts, ["default/gemini-main-c failed", `second/${HELD} ok`]);
  assert.equal(used.nowOn, `second/${HELD}`);
  used.passed = true;

  writeFileSync(secondLimited, "");
  const [heldAgain] = await send("the second account reaches its limit again", [released.id], "More work.");
  assert.deepEqual(heldAgain?.prompts, [`second/${HELD} failed`, `default/${LOWER} ok`]);
  heldAgain.passed = true;

  passTime(HELD_TRIAL_MS + 60_000);
  const limited = await createAgent("Limited", "gemini-main-d");
  const [secondFailure] = await send(
    "a try that gets a second 429 goes on down the order",
    [limited.id],
    "ACT-FIRST QUOTA-NOW",
  );
  assert.equal(secondFailure?.status, "completed");
  assert.deepEqual(secondFailure.prompts, [
    "default/gemini-main-d failed",
    `second/${HELD} failed continuation`,
    `default/${LOWER} ok continuation`,
  ]);
  assert.equal(secondFailure.nowOn, `default/${LOWER}`);
  secondFailure.passed = true;

  const next = await createAgent("Next", "gemini-main-e");
  const [noRepeat] = await send("a failed try is not repeated inside the interval", [next.id], "QUOTA-NOW");
  assert.deepEqual(noRepeat?.prompts, ["default/gemini-main-e failed", `default/${LOWER} ok`]);
  noRepeat.passed = true;

  passTime(HELD_TRIAL_MS + 60_000);
  const first = await createAgent("First", "gemini-main-f");
  const other = await createAgent("Other", "gemini-main-g");
  const together = await send("two failovers at the same time share one try", [first.id, other.id], "QUOTA-NOW");
  const trials = together[0]?.prompts.filter((prompt) => prompt.startsWith(`second/${HELD}`)) ?? [];
  assert.equal(trials.length, 1, `One try reaches the held account: ${JSON.stringify(together[0]?.prompts)}`);
  for (const result of together) {
    assert.equal(result.status, "completed");
    assert.equal(result.nowOn, `default/${LOWER}`);
    result.passed = true;
  }

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await runCauseEffect(service.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  rmSync(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
  process.exit(report.passed ? 0 : 1);
}
