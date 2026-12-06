import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { AGENT_PROVIDERS, decodeUsageTokens, type UsageTokens } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-failed-turn-usage-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-opencode-failed-usage-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeOpenCode = join(root, "opencode");

process.env.HOME = home;
process.env.XDG_DATA_HOME = join(home, ".local/share");
delete process.env.OPENCODE_DB;
process.env.OPENBOT_OPENCODE_PATH = fakeOpenCode;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const FAKE_OPENCODE = `#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
const NL = String.fromCharCode(10);
if (process.argv.includes("--version")) { process.stdout.write("2.2.5" + NL); process.exit(0); }
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const MODEL = "opencode/big-pickle";
const setup = (sessionId) => ({ sessionId, models: { availableModels: [{ modelId: MODEL, name: "Big Pickle" }], currentModelId: MODEL } });
const dataHome = process.env.XDG_DATA_HOME || path.join(process.env.HOME, ".local/share");
const databasePath = path.join(dataHome, "opencode", process.env.OPENCODE_DB || "opencode.db");
let seq = 0;
let rowId = 0;
function store(sessionId, sessionCost, rows) {
  fs.mkdirSync(path.dirname(databasePath), { recursive: true });
  const { DatabaseSync } = require("node:sqlite");
  const database = new DatabaseSync(databasePath);
  database.exec("CREATE TABLE IF NOT EXISTS session_v2 (id TEXT PRIMARY KEY, cost REAL NOT NULL DEFAULT 0)");
  database.exec("CREATE TABLE IF NOT EXISTS session_message (id TEXT PRIMARY KEY, session_id TEXT NOT NULL, type TEXT NOT NULL, seq INTEGER NOT NULL, time_created INTEGER NOT NULL, time_updated INTEGER NOT NULL, data TEXT NOT NULL)");
  database.prepare("INSERT INTO session_v2 (id, cost) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET cost = excluded.cost").run(sessionId, sessionCost);
  const insert = database.prepare("INSERT INTO session_message VALUES (?, ?, ?, ?, ?, ?, ?)");
  for (const [type, data] of rows) {
    const now = Date.now();
    insert.run("msg-" + ++rowId, sessionId, type, ++seq, now, now, JSON.stringify(data));
  }
  database.close();
}
const tokens = (input, output, reasoning, read, written) => ({ input, output, reasoning, cache: { read, write: written } });
const step = (stepTokens) => ["assistant", { agent: "build", model: { id: "big-pickle", providerID: "opencode" }, content: [], tokens: stepTokens, cost: 0, time: { created: Date.now() } }];
let sessions = 0;
function handle(message) {
  const params = message.params ?? {};
  if (message.id === undefined) return;
  if (message.method === "initialize")
    return write({ id: message.id, result: { protocolVersion: 1, authMethods: [], agentCapabilities: { loadSession: true, sessionCapabilities: { list: {}, resume: {} } } } });
  if (message.method === "session/new") return write({ id: message.id, result: setup("ses-" + process.pid + "-" + ++sessions) });
  if (message.method === "session/list") return write({ id: message.id, result: { sessions: [] } });
  if (message.method === "session/resume" || message.method === "session/load") return write({ id: message.id, result: setup(params.sessionId) });
  if (message.method === "session/prompt") {
    const text = params.prompt.map((block) => block.text ?? "").join("");
    const sessionId = params.sessionId;
    const update = (update) => write({ method: "session/update", params: { sessionId, update } });
    if (text.includes("CASE-DONE")) {
      store(sessionId, 0.05, [["user", { text: "done" }], step(tokens(12000, 700, 100, 0, 0)), ["idle", { outcome: "succeeded" }]]);
      update({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Done." } });
      update({ sessionUpdate: "usage_update", used: 12800, size: 200000, cost: { amount: 0.05, currency: "USD" } });
      return write({ id: message.id, result: { stopReason: "end_turn", usage: { inputTokens: 12000, outputTokens: 700, thoughtTokens: 100, totalTokens: 12800 } } });
    }
    if (text.includes("CASE-FAIL-AFTER-STEPS")) {
      store(sessionId, 0.08, [
        ["user", { text: "fail" }],
        step(tokens(20000, 300, 50, 4000, 1000)),
        ["compaction", { status: "completed", reason: "auto", summary: "s", tokens: tokens(9000, 600, 0, 0, 0) }],
        step(tokens(3000, 0, 0, 2000, 0)),
        ["assistant", { agent: "build", model: { id: "big-pickle", providerID: "opencode" }, content: [], error: { type: "provider.unknown", message: "x" }, time: { created: Date.now() } }],
        ["idle", { outcome: "failed" }],
      ]);
      update({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Working" } });
      return write({ id: message.id, error: { code: -32603, message: "Internal error: The model server failed.", data: { errorName: "provider.unknown" } } });
    }
    if (text.includes("CASE-FAIL-AT-START")) {
      return write({ id: message.id, error: { code: -32603, message: "Internal error: The model server failed.", data: { errorName: "provider.unknown" } } });
    }
    if (text.includes("CASE-AFTER-FAILURE")) {
      store(sessionId, 0.1, [["user", { text: "after" }], step(tokens(1000, 200, 0, 9000, 0)), ["idle", { outcome: "succeeded" }]]);
      update({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Done." } });
      update({ sessionUpdate: "usage_update", used: 10200, size: 200000, cost: { amount: 0.1, currency: "USD" } });
      return write({ id: message.id, result: { stopReason: "end_turn", usage: { inputTokens: 1000, outputTokens: 200, cachedReadTokens: 9000, totalTokens: 10200 } } });
    }
    update({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Done." } });
    return write({ id: message.id, result: { stopReason: "end_turn" } });
  }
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

interface CaseReport {
  name: string;
  status: string;
  turnId: string;
  recorded: UsageTokens[];
  recordedCost: number | null;
  passed: boolean;
}

const report: {
  cases: CaseReport[];
  analytics?: { processedTokens: number; turns: number; missingUsageTurns: number };
  passed: boolean;
  error?: string;
} = { cases: [], passed: false };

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
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

await writeFile(fakeOpenCode, FAKE_OPENCODE, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "opencode",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "opencode"),
});
let connection: DatabaseSync | null = null;
const sqlite = () => {
  connection ??= new DatabaseSync(database.path);
  return connection;
};
const closeReader = () => connection?.close();

function records(turnId: string): UsageTokens[] {
  return sqlite()
    .prepare("SELECT tokens_json FROM agent_usage_records WHERE turn_id = ? ORDER BY recorded_at, rowid")
    .all(turnId)
    .map((row) => decodeUsageTokens(JSON.parse(String(row.tokens_json))));
}

function costOf(turnId: string): number | null {
  const value = sqlite()
    .prepare("SELECT estimated_cost_usd FROM agent_usage_records WHERE turn_id = ?")
    .get(turnId)?.estimated_cost_usd;
  return typeof value === "number" ? value : null;
}

function turnsOf(threadId: string): string[] {
  return sqlite()
    .prepare(
      `SELECT a.turn_id FROM agent_usage_activity a JOIN projection_provider_sessions s ON s.id = a.session_id
       WHERE a.kind = 'turn' AND s.thread_id = ? ORDER BY a.occurred_at, a.rowid`,
    )
    .all(threadId)
    .map((row) => String(row.turn_id));
}

const idle = (agentId: string) =>
  agents
    .listQueue(agentId)
    .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));

async function send(agentId: string, text: string, expected: "completed" | "failed"): Promise<string> {
  const receipt = await runCauseEffect(agents.sendMessage({ agentId, text }));
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, `${text}: no delivery`);
  const status = await waitFor(text, () => {
    const value = mailbox.getDelivery(deliveryId)?.delivery.status;
    return value === "completed" || value === "failed" || value === "interrupted" ? value : null;
  });
  assert.equal(status, expected, `${text}: ${mailbox.getDelivery(deliveryId)?.delivery.error ?? status}`);
  await waitFor(`${text}: the queue to be idle`, () => idle(agentId));
  return status;
}

function check(
  name: string,
  status: string,
  turnId: string,
  expected: UsageTokens | null,
  expectedCost: number | null,
): void {
  const recorded = records(turnId);
  const recordedCost = costOf(turnId);
  const result: CaseReport = { name, status, turnId, recorded, recordedCost, passed: false };
  report.cases.push(result);
  if (expected === null) assert.equal(recorded.length, 0, `${name}: no record`);
  else {
    assert.equal(recorded.length, 1, `${name}: one record for the turn`);
    assert.deepEqual(recorded[0], expected, `${name}: the turn's own tokens`);
  }
  if (expectedCost === null) assert.equal(recordedCost, null, `${name}: no cost`);
  else
    assert.ok(
      recordedCost !== null && Math.abs(recordedCost - expectedCost) < 1e-9,
      `${name}: cost ${recordedCost}, expected ${expectedCost}`,
    );
  result.passed = true;
}

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "OpenCode failed turn usage",
      description: "Checks the usage of failed OpenCode turns.",
      avatarSeed: "opencode-failed-usage",
      avatarHue: null,
      initialMessage: "CASE-DONE",
    }),
  );
  const threadId = await waitFor("the agent's own thread", () => store.list().find((a) => a.id === agent.id)?.threadId);
  const firstTurn = await waitFor("the first turn's usage", () => {
    const id = turnsOf(threadId)[0];
    return id && records(id).length > 0 && id;
  });
  await waitFor("the first turn to end", () => idle(agent.id));
  check(
    "finished turn",
    "completed",
    firstTurn,
    { uncachedInput: 12_000, cachedInput: 0, cacheCreation: 0, output: 800 },
    0.05,
  );

  const failed = await send(agent.id, "CASE-FAIL-AFTER-STEPS", "failed");
  check(
    "failed turn after model steps",
    failed,
    await waitFor("the failed turn's usage", () => {
      const id = turnsOf(threadId)[1];
      return id && records(id).length > 0 && id;
    }),
    { uncachedInput: 23_000, cachedInput: 6_000, cacheCreation: 1_000, output: 350 },
    0.03,
  );

  const failedAtStart = await send(agent.id, "CASE-FAIL-AT-START", "failed");
  const startTurn = await waitFor("the turn that failed at start", () => turnsOf(threadId)[2]);
  check("failed turn with no model step", failedAtStart, startTurn, null, null);

  const after = await send(agent.id, "CASE-AFTER-FAILURE", "completed");
  check(
    "finished turn after the failures",
    after,
    await waitFor("the last turn's usage", () => {
      const id = turnsOf(threadId)[3];
      return id && records(id).length > 0 && id;
    }),
    { uncachedInput: 1_000, cachedInput: 9_000, cacheCreation: 0, output: 200 },
    0.02,
  );

  const today = new Date().toISOString().slice(0, 10);
  const analytics = agents.getAnalytics({ agentId: agent.id, startDate: today, endDate: today, timeZone: "UTC" });
  report.analytics = {
    processedTokens: analytics.totals.processedTokens,
    turns: analytics.totals.turns,
    missingUsageTurns: analytics.totals.missingUsageTurns,
  };
  assert.equal(analytics.totals.turns, 4, "Analytics count every turn.");
  assert.equal(analytics.totals.missingUsageTurns, 1, "Only the turn with no model step has no usage.");
  assert.equal(analytics.totals.processedTokens, 12_800 + 30_350 + 10_200, "Analytics count each token once.");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  closeReader();
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
