import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { AGENT_PROVIDERS, decodeUsageTokens, type UsageTokens } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-subagent-usage-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-antigravity-subagents-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const install = join(root, "antigravity", "1.5.4");
const fakeAgy = join(install, "bin", "antigravity");
const geminiHome = join(home, ".gemini");
const appData = join(geminiHome, "antigravity-acp");

process.env.HOME = home;
process.env.GEMINI_HOME = geminiHome;
process.env.OPENBOT_ANTIGRAVITY_PATH = fakeAgy;
process.env.FAKE_AGY_PIDS = join(root, "agy-pids.txt");
mkdirSync(home, { recursive: true });

const sendRequest = globalThis.fetch;
globalThis.fetch = Object.assign(
  (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (!url.hostname.endsWith("googleapis.com")) return sendRequest(input, init);
    return Promise.reject(new Error("This check sends nothing to Google."));
  },
  { preconnect: sendRequest.preconnect },
);

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { estimateUsageCost } = await import("../src/backend/agent/usage-pricing");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const MAIN = { input: 1_000, cached: 500, output: 100 };

const FAKE_AGY = `#!/usr/bin/env node
if (process.argv[2] === "--version") {
  process.stdout.write("1.5.4\\n");
  process.exit(0);
}
if (process.argv[2] === "-p") process.exit(0);
const { randomUUID } = require("node:crypto");
require("node:fs").appendFileSync(process.env.FAKE_AGY_PIDS, process.pid + String.fromCharCode(10));
const NL = String.fromCharCode(10);
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const MODEL = "gemini-3-pro";
const setup = (sessionId) => ({ sessionId, models: { availableModels: [{ modelId: MODEL, name: "Gemini 3 Pro" }], currentModelId: MODEL } });
function handle(message) {
  const params = message.params ?? {};
  if (message.id === undefined) return;
  if (message.method === "initialize")
    return write({ id: message.id, result: { protocolVersion: 1, authMethods: [], agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } } } });
  if (message.method === "session/new") return write({ id: message.id, result: setup(randomUUID()) });
  if (message.method === "session/resume" || message.method === "session/load") return write({ id: message.id, result: setup(params.sessionId) });
  if (message.method === "session/prompt") {
    write({ method: "session/update", params: { sessionId: params.sessionId, update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Done." } } } });
    return write({ id: message.id, result: { stopReason: "end_turn", usage: {
      inputTokens: ${MAIN.input}, outputTokens: ${MAIN.output}, cachedReadTokens: ${MAIN.cached}, cachedWriteTokens: 0,
      totalTokens: ${MAIN.input + MAIN.cached + MAIN.output},
    } } });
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

function varint(value: number): number[] {
  const bytes: number[] = [];
  let rest = value;
  while (rest >= 128) {
    bytes.push((rest % 128) | 128);
    rest = Math.floor(rest / 128);
  }
  bytes.push(rest);
  return bytes;
}

const numberField = (field: number, value: number) => [...varint(field * 8), ...varint(value)];
const bytesField = (field: number, value: number[] | string) => {
  const bytes = typeof value === "string" ? [...new TextEncoder().encode(value)] : value;
  return [...varint(field * 8 + 2), ...varint(bytes.length), ...bytes];
};

interface Call {
  id: string;
  uncached: number;
  cached: number;
  output: number;
  thinking: number;
}

const usageMessage = (call: Call) => [
  ...numberField(1, 1318),
  ...numberField(2, call.uncached),
  ...numberField(3, call.output),
  ...numberField(5, call.cached),
  ...numberField(9, call.thinking),
  ...bytesField(11, call.id),
];

function generation(label: string, call: Call, retries: Call[]): Uint8Array {
  const body = [
    ...numberField(3, 1318),
    ...bytesField(4, usageMessage(call)),
    ...retries.flatMap((retry) => bytesField(17, bytesField(2, usageMessage(retry)))),
    ...bytesField(19, "internal-model-id"),
    ...bytesField(21, label),
  ];
  return Uint8Array.from(bytesField(1, body));
}

interface Child {
  id: string;
  parent: string;
  modifiedAt: string;
  running: boolean;
  generations: Uint8Array[];
}

function writeChildren(children: Child[]): void {
  mkdirSync(join(appData, "conversations"), { recursive: true });
  const summaries = new DatabaseSync(join(appData, "conversation_summaries.db"));
  summaries.exec(`CREATE TABLE IF NOT EXISTS conversation_summaries (conversation_id text PRIMARY KEY,
    last_modified_time datetime NOT NULL, status text NOT NULL DEFAULT "", parent_conversation_id text,
    nesting_depth integer, not_fully_idle numeric, killed numeric)`);
  for (const child of children) {
    summaries
      .prepare("INSERT OR REPLACE INTO conversation_summaries VALUES (?, ?, ?, ?, 1, ?, 0)")
      .run(
        child.id,
        child.modifiedAt,
        child.running ? "CASCADE_RUN_STATUS_RUNNING" : "CASCADE_RUN_STATUS_IDLE",
        child.parent,
        child.running ? 1 : 0,
      );
    const conversation = new DatabaseSync(join(appData, "conversations", `${child.id}.db`));
    conversation.exec("CREATE TABLE IF NOT EXISTS gen_metadata (idx integer PRIMARY KEY, data blob, size integer)");
    conversation.exec("DELETE FROM gen_metadata");
    for (const [index, data] of child.generations.entries())
      conversation.prepare("INSERT INTO gen_metadata VALUES (?, ?, ?)").run(index, data, data.length);
    conversation.close();
  }
  summaries.close();
}

const agyTime = (date: Date) => `${date.toISOString().replace("T", " ").replace("Z", "")}123456+00:00`;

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

interface UsageRow {
  model: string;
  tokens: UsageTokens;
  cost: number | null;
}

interface TurnReport {
  name: string;
  turnId: string;
  records: UsageRow[];
  passed: boolean;
}

const report: { turns: TurnReport[]; orchestratorCost?: number | null; passed: boolean; error?: string } = {
  turns: [],
  passed: false,
};

await mkdir(join(install, "bin"), { recursive: true });
await writeFile(fakeAgy, FAKE_AGY, { mode: 0o755 });
await mkdir(appData, { recursive: true });
await writeFile(
  join(appData, "antigravity-oauth-token"),
  JSON.stringify({
    token: {
      access_token: "fake-subagent-access-token",
      token_type: "Bearer",
      refresh_token: "fake-refresh",
      expiry: new Date(Date.now() + 3_600_000).toISOString(),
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
let connection: DatabaseSync | null = null;
const sqlite = () => {
  connection ??= new DatabaseSync(database.path);
  return connection;
};
const closeReader = () => connection?.close();

function records(turnId: string): UsageRow[] {
  return sqlite()
    .prepare(
      "SELECT model, tokens_json, estimated_cost_usd FROM agent_usage_records WHERE turn_id = ? ORDER BY model, rowid",
    )
    .all(turnId)
    .map((row) => ({
      model: String(row.model),
      tokens: decodeUsageTokens(JSON.parse(String(row.tokens_json))),
      cost: typeof row.estimated_cost_usd === "number" ? row.estimated_cost_usd : null,
    }));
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

async function turn(name: string, agentId: string, threadId: string, index: number, send: boolean) {
  if (send) {
    const receipt = await runCauseEffect(agents.sendMessage({ agentId, text: name }));
    assert.ok(receipt.deliveries[0]?.id, `${name}: no delivery`);
  }
  const turnId = await waitFor(`${name}: usage`, () => {
    const id = turnsOf(threadId)[index];
    return id && records(id).length > 0 && id;
  });
  await waitFor(`${name}: the turn to end`, () => idle(agentId));
  const entry: TurnReport = { name, turnId, records: records(turnId), passed: false };
  report.turns.push(entry);
  return entry;
}

const tokens = (uncachedInput: number, cachedInput: number, output: number): UsageTokens => ({
  uncachedInput,
  cachedInput,
  cacheCreation: 0,
  output,
});

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Gemini subagents",
      description: "Checks Gemini subagent usage.",
      avatarSeed: "gemini-subagents",
      avatarHue: null,
      initialMessage: "first turn",
    }),
  );
  const threadId = await waitFor("the agent's own thread", () => store.list().find((a) => a.id === agent.id)?.threadId);
  const first = await turn("first turn", agent.id, threadId, 0, false);
  assert.equal(first.records.length, 1, "first turn: only the main conversation");
  first.passed = true;

  const session = store.activeProviderSession(agent.id)?.externalSessionId;
  assert.ok(session, "the agent has a provider session");
  const now = agyTime(new Date());
  const call = (id: string, uncached: number, cached: number, output: number, thinking: number): Call => ({
    id,
    uncached,
    cached,
    output,
    thinking,
  });
  const worker = { id: randomUUID(), parent: session, modifiedAt: now, running: false };
  const nested = { id: randomUUID(), parent: worker.id, modifiedAt: now, running: false };
  const running = { id: randomUUID(), parent: session, modifiedAt: now, running: true };
  const older = {
    id: randomUUID(),
    parent: session,
    modifiedAt: agyTime(new Date(Date.UTC(2020, 0, 1))),
    running: false,
  };
  const otherSession = { id: randomUUID(), parent: randomUUID(), modifiedAt: now, running: false };
  const flash = "Gemini 3.8 Flash (High)";
  const retried = call("call-2", 300, 700, 40, 30);
  writeChildren([
    {
      ...worker,
      generations: [
        generation(flash, call("call-1", 2_000, 0, 120, 100), [call("call-1", 2_000, 0, 120, 100)]),
        generation(flash, retried, [call("call-2-failed", 900, 0, 0, 0), retried]),
      ],
    },
    { ...nested, generations: [generation("Gemini 4 Neon", call("call-3", 50, 10, 5, 0), [])] },
    { ...running, generations: [generation("Gemini 4 Neon", call("call-4", 7, 0, 1, 0), [])] },
    { ...older, generations: [generation("Gemini 4 Neon", call("call-5", 9_999, 0, 9, 0), [])] },
    { ...otherSession, generations: [generation("Gemini 4 Neon", call("call-6", 8_888, 0, 8, 0), [])] },
  ]);

  const second = await turn("turn after subagents ran", agent.id, threadId, 1, true);
  assert.deepEqual(
    second.records.map(({ model, tokens }) => ({ model, tokens })),
    [
      { model: "gemini-3-pro", tokens: tokens(MAIN.input, MAIN.cached, MAIN.output) },
      { model: "gemini-3.8-flash-high", tokens: tokens(2_000 + 300 + 900, 700, 120 + 40) },
      { model: "gemini-4-neon", tokens: tokens(50, 10, 5) },
    ],
    "the main conversation, each finished child of this session once per model, and no running, older or foreign child",
  );
  assert.ok(
    second.records.filter((row) => row.model !== "gemini-3-pro").every((row) => row.cost !== null && row.cost > 0),
    "child calls are priced by their own model",
  );
  second.passed = true;

  writeChildren([
    {
      ...running,
      running: false,
      modifiedAt: agyTime(new Date()),
      generations: [generation("Gemini 4 Neon", call("call-4", 7, 0, 1, 0), [])],
    },
  ]);
  const third = await turn("turn after the running child ended", agent.id, threadId, 2, true);
  assert.deepEqual(
    third.records.map(({ model, tokens }) => ({ model, tokens })),
    [
      { model: "gemini-3-pro", tokens: tokens(MAIN.input, MAIN.cached, MAIN.output) },
      { model: "gemini-4-neon", tokens: tokens(7, 0, 1) },
    ],
    "the child that ended late counts once, and the children already counted do not count again",
  );
  third.passed = true;

  const startedPids = () => readFileSync(join(root, "agy-pids.txt"), "utf8").split("\n").filter(Boolean).map(Number);
  const pidsBefore = startedPids();
  const whileClosed = { id: randomUUID(), parent: session, modifiedAt: agyTime(new Date()), running: false };
  writeChildren([{ ...whileClosed, generations: [generation(flash, call("call-7", 400, 0, 20, 0), [])] }]);
  for (const pid of pidsBefore) {
    try {
      process.kill(pid, "SIGTERM");
    } catch {}
  }
  await waitFor("Antigravity to start again", () => startedPids().length > pidsBefore.length);
  await waitFor("the provider to be ready again", () => agents.getStatus().phase === "ready");
  const fourth = await turn("turn after a child ended while Antigravity restarted", agent.id, threadId, 3, true);
  assert.deepEqual(
    fourth.records.map(({ model, tokens }) => ({ model, tokens })),
    [
      { model: "gemini-3-pro", tokens: tokens(MAIN.input, MAIN.cached, MAIN.output) },
      { model: "gemini-3.8-flash-high", tokens: tokens(400, 0, 20) },
    ],
    "a child that ended before Antigravity started again still counts, and the others do not count again",
  );
  fourth.passed = true;

  report.orchestratorCost = estimateUsageCost(
    "antigravity",
    "gemini-pro-orchestrator-neon",
    tokens(1_000_000, 0, 0),
    null,
  ).cost;
  assert.equal(report.orchestratorCost, 3, "the orchestrator model is priced at the Gemini 4 Neon rate");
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
