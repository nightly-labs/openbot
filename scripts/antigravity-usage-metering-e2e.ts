import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { AGENT_PROVIDERS, decodeUsageTokens, type UsageTokens } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-usage-metering-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-antigravity-metering-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const install = join(root, "antigravity", "1.5.4");
const fakeAgy = join(install, "bin", "antigravity");
const logPath = join(root, "agy.jsonl");
const geminiHome = join(home, ".gemini");
const ACCESS_TOKEN = "fake-metering-access-token";

process.env.HOME = home;
process.env.GEMINI_HOME = geminiHome;
process.env.OPENBOT_ANTIGRAVITY_PATH = fakeAgy;
process.env.FAKE_AGY_LOG = logPath;
mkdirSync(home, { recursive: true });

const googleRequests: string[] = [];
const sendRequest = globalThis.fetch;
globalThis.fetch = Object.assign(
  (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (!url.hostname.endsWith("googleapis.com")) return sendRequest(input, init);
    googleRequests.push(url.origin + url.pathname);
    return Promise.reject(new Error("This check sends nothing to Google."));
  },
  { preconnect: sendRequest.preconnect },
);

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const FAKE_AGY = `#!/usr/bin/env node
if (process.argv[2] === "--version") {
  process.stdout.write("1.5.4\\n");
  process.exit(0);
}
if (process.argv[2] === "-p") process.exit(0);
const fs = require("node:fs");
const NL = String.fromCharCode(10);
const log = (entry) => fs.appendFileSync(process.env.FAKE_AGY_LOG, JSON.stringify({ pid: process.pid, ...entry }) + NL);
log({ start: true });
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const MODEL = "gemini-3-pro";
const setup = (sessionId) => ({ sessionId, models: { availableModels: [{ modelId: MODEL, name: "Gemini 3 Pro" }], currentModelId: MODEL } });
let sessions = 0;
function handle(message) {
  const params = message.params ?? {};
  if (message.method) log({ method: message.method, sessionId: params.sessionId ?? null });
  if (message.id === undefined) return;
  if (message.method === "initialize")
    return write({ id: message.id, result: { protocolVersion: 1, authMethods: [], agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } } } });
  if (message.method === "session/new") return write({ id: message.id, result: setup("agy-" + process.pid + "-" + ++sessions) });
  if (message.method === "session/resume" || message.method === "session/load") return write({ id: message.id, result: setup(params.sessionId) });
  if (message.method === "session/prompt") {
    const text = params.prompt.map((block) => block.text ?? "").join("");
    log({ prompt: text });
    const match = /tokens=(\\d+),(\\d+),(\\d+),(\\d+)/.exec(text);
    write({ method: "session/update", params: { sessionId: params.sessionId, update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Done." } } } });
    if (!match) return write({ id: message.id, result: { stopReason: "end_turn" } });
    const [input, cached, output, thought] = match.slice(1).map(Number);
    return write({ id: message.id, result: { stopReason: "end_turn", usage: {
      inputTokens: input, outputTokens: output, cachedReadTokens: cached, cachedWriteTokens: 0,
      thoughtTokens: thought, totalTokens: input + cached + output,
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

interface Turn {
  input: number;
  cached: number;
  output: number;
  thought: number;
}

interface CaseReport {
  name: string;
  turnId: string;
  sent: Turn;
  recorded: UsageTokens[];
  passed: boolean;
}

const report: {
  model?: string;
  cases: CaseReport[];
  analytics?: { processedTokens: number; turns: number; missingUsageTurns: number };
  planUsage?: { windows: number; googleRequests: string[]; prompts: number };
  externalToolFallback?: boolean;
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

interface LogEntry {
  pid: number;
  start?: boolean;
  method?: string;
  sessionId?: string | null;
  prompt?: string;
}

function protocol(): LogEntry[] {
  let text = "";
  try {
    text = readFileSync(logPath, "utf8");
  } catch {
    return [];
  }
  return completeLines(text)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

await mkdir(join(install, "bin"), { recursive: true });
await writeFile(fakeAgy, FAKE_AGY, { mode: 0o755 });
await mkdir(join(geminiHome, "antigravity-acp"), { recursive: true });
await writeFile(
  join(geminiHome, "antigravity-acp", "antigravity-oauth-token"),
  JSON.stringify({
    token: {
      access_token: ACCESS_TOKEN,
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

function records(turnId: string): UsageTokens[] {
  return sqlite()
    .prepare("SELECT tokens_json FROM agent_usage_records WHERE turn_id = ? ORDER BY recorded_at, rowid")
    .all(turnId)
    .map((row) => decodeUsageTokens(JSON.parse(String(row.tokens_json))));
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

const message = (turn: Turn) => `tokens=${turn.input},${turn.cached},${turn.output},${turn.thought}`;

async function check(name: string, threadId: string, index: number, sent: Turn): Promise<void> {
  const turnId = await waitFor(`${name}: usage`, () => {
    const id = turnsOf(threadId)[index];
    return id && records(id).length > 0 && id;
  });
  const recorded = records(turnId);
  const result: CaseReport = { name, turnId, sent, recorded, passed: false };
  report.cases.push(result);
  assert.equal(recorded.length, 1, `${name}: one record for the turn`);
  assert.deepEqual(
    recorded[0],
    {
      uncachedInput: sent.input,
      cachedInput: sent.cached,
      cacheCreation: 0,
      output: sent.output,
    },
    `${name}: the turn's own tokens, with thinking only inside the output`,
  );
  result.passed = true;
}

async function send(agentId: string, turn: Turn, label: string): Promise<void> {
  const receipt = await runCauseEffect(agents.sendMessage({ agentId, text: message(turn) }));
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, `${label}: no delivery`);
  const status = await waitFor(label, () => {
    const value = mailbox.getDelivery(deliveryId)?.delivery.status;
    return value === "completed" || value === "failed" || value === "interrupted" ? value : null;
  });
  assert.equal(status, "completed", `${label}: ${mailbox.getDelivery(deliveryId)?.delivery.error ?? status}`);
}

const idle = (agentId: string) =>
  agents
    .listQueue(agentId)
    .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));

try {
  await runCauseEffect(agents.initialize());
  await runCauseEffect(
    agents.saveMcpServer({
      config: {
        id: "",
        name: "notes",
        transport: "http",
        enabled: true,
        url: "http://127.0.0.1:1/mcp",
        headers: [],
        command: "",
        args: [],
        env: [],
        envPassthrough: [],
        workingDirectory: "",
      },
    }),
  );
  const first: Turn = { input: 12_000, cached: 4_000, output: 800, thought: 300 };
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Gemini metering",
      description: "Checks Gemini usage metering.",
      avatarSeed: "gemini-metering",
      avatarHue: null,
      initialMessage: message(first),
    }),
  );
  report.model = agent.model;
  const threadId = await waitFor("the agent's own thread", () => store.list().find((a) => a.id === agent.id)?.threadId);
  await check("first turn", threadId, 0, first);
  await waitFor("the first turn to end", () => idle(agent.id));

  await send(agent.id, { input: 6_000, cached: 5_000, output: 200, thought: 0 }, "smaller second turn");
  await check("smaller second turn", threadId, 1, { input: 6_000, cached: 5_000, output: 200, thought: 0 });

  await send(agent.id, { input: 15_000, cached: 6_000, output: 29_306, thought: 12_172 }, "larger third turn");
  await check("larger third turn", threadId, 2, { input: 15_000, cached: 6_000, output: 29_306, thought: 12_172 });

  const cacheRead: Turn = { input: 3_165, cached: 100_717, output: 700, thought: 120 };
  await send(agent.id, cacheRead, "turn with more cache reads than input");
  await check("turn with more cache reads than input", threadId, 3, cacheRead);

  const session = store.activeProviderSession(agent.id)?.externalSessionId;
  assert.ok(session, "the agent has a provider session");
  const killedPid = protocol().find((entry) => entry.start)?.pid ?? 0;
  assert.ok(killedPid, "the fake server logged its start");
  const startsBefore = protocol().filter((entry) => entry.start).length;
  process.kill(killedPid, "SIGTERM");
  await waitFor("Antigravity to start again", () => protocol().filter((entry) => entry.start).length > startsBefore);
  await waitFor("the provider to be ready again", () => agents.getStatus().phase === "ready");
  await send(agent.id, { input: 7_000, cached: 6_500, output: 100, thought: 50 }, "turn after a restart");
  await check("turn after a restart", threadId, 4, { input: 7_000, cached: 6_500, output: 100, thought: 50 });
  assert.equal(
    store.activeProviderSession(agent.id)?.externalSessionId,
    session,
    "the turn after a restart resumes the session",
  );

  const promptsBefore = protocol().filter((entry) => entry.prompt !== undefined).length;
  const plan = await runCauseEffect(agents.getUsage(agent.id));
  const prompts = protocol().flatMap((entry) => (entry.prompt === undefined ? [] : [entry.prompt]));
  const firstPrompt = prompts[0] ?? "";
  report.externalToolFallback =
    firstPrompt.includes("Your MCP servers: notes") &&
    firstPrompt.includes('openbot.tool_call: {"name":"<server>.<tool>"') &&
    !firstPrompt.includes("for built-ins only");
  assert.ok(report.externalToolFallback, "The agent can use tool_call for a missing tool on the notes server.");
  report.planUsage = {
    windows: plan.limits.filter((limit) => limit.primary || limit.secondary).length,
    googleRequests: [...googleRequests],
    prompts: prompts.length,
  };
  assert.equal(report.planUsage.windows, 0, "Gemini shows no plan usage");
  assert.deepEqual(report.planUsage.googleRequests, [], "the usage read sends nothing to Google");
  assert.equal(prompts.length, promptsBefore, "the usage read sends no prompt");
  assert.ok(
    prompts.every((prompt) => !prompt.startsWith("/usage")),
    "no prompt is `/usage`",
  );

  const today = new Date().toISOString().slice(0, 10);
  const analytics = agents.getAnalytics({ agentId: agent.id, startDate: today, endDate: today, timeZone: "UTC" });
  report.analytics = {
    processedTokens: analytics.totals.processedTokens,
    turns: analytics.totals.turns,
    missingUsageTurns: analytics.totals.missingUsageTurns,
  };
  const sent = report.cases.reduce((sum, entry) => sum + entry.sent.input + entry.sent.cached + entry.sent.output, 0);
  assert.equal(analytics.totals.turns, 5, "Analytics count every turn.");
  assert.equal(analytics.totals.missingUsageTurns, 0, "Every turn has usage.");
  assert.equal(analytics.totals.processedTokens, sent, "Analytics count every turn's tokens once.");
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
