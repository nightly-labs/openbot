import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  AGENT_PROVIDERS,
  type AgentProviderId,
  defaultProviderModel,
  type McpServerConfig,
} from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { automaticApiReference } from "../src/backend/agent/api-reference";
import type { AgentClientFactory } from "../src/backend/agent/provider-runtime";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { ClaudeCliInfo } from "../src/backend/cli";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import type { ReadProviderHistory } from "../src/backend/provider-history";
import { completeLines } from "./complete-lines";
import { referenceTask, telegramPage } from "./provider-fakes/api-reference";

const OUT = resolve(import.meta.dirname, "../.openbot-build/provider-session-reuse-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-session-reuse-"));
const home = join(root, "home");
const claudeExecutable = join(root, "claude");
const claudeSpawns = join(root, "claude-spawns.jsonl");
const claudeMessages = join(root, "claude-messages.jsonl");
const fakeCodex = join(root, "codex");
const codexLog = join(root, "codex.jsonl");
const searchMode = join(root, "web-search");
const codexConfig = join(root, "codex-mcp-servers.json");
const mcpScript = join(root, "echo-mcp.js");
const agyInstall = join(root, "antigravity");
const fakeAgy = join(agyInstall, "1.5.4", "bin", "antigravity");
const agyLog = join(root, "agy.jsonl");
const groupSocket = join(root, "group.sock");
const CLAUDE_MODEL = defaultProviderModel("claude");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.GEMINI_HOME = join(home, ".gemini");
process.env.OPENBOT_CLAUDE_PATH = claudeExecutable;
process.env.OPENBOT_CODEX_PATH = fakeCodex;
process.env.OPENBOT_ANTIGRAVITY_PATH = fakeAgy;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { ClaudeAgentClient } = await import("../src/backend/claude-client");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { CODEX_PLACEHOLDER_COMMAND, codexMcpServerKey } = await import("../src/backend/mcp-provider-shapes");
const { CURRENT_MESSAGE_SEPARATOR, HANDOFF_START } = await import("../src/backend/agent/delivery-content");

const GROUP_CHILD = `const socket = require("node:net").connect(${JSON.stringify(groupSocket)});
socket.on("error", () => process.exit(1));
socket.write(String(process.pid));`;
const START_GROUP_CHILD = `if (require("node:fs").existsSync(${JSON.stringify(groupSocket)}))
  require("node:child_process").spawn(process.execPath, ["-e", ${JSON.stringify(GROUP_CHILD)}], { stdio: "ignore" });`;

const STAND_IN_CLAUDE = `#!${process.execPath}
const fs = require("node:fs");
const { randomUUID } = require("node:crypto");
const args = process.argv.slice(2);
if (args.includes("--version")) {
  process.stdout.write("2.1.302 (Claude Code)\\n");
  process.exit(0);
}
${START_GROUP_CHILD}
const option = (name) => {
  const index = args.findIndex((arg) => arg === name || arg.startsWith(name + "="));
  if (index < 0) return null;
  return args[index] === name ? (args[index + 1] ?? null) : args[index].slice(name.length + 1);
};
const resume = option("--resume");
const sessionId = resume ?? option("--session-id") ?? randomUUID();
fs.appendFileSync(${JSON.stringify(claudeSpawns)}, JSON.stringify({ pid: process.pid, resume, sessionId }) + "\\n");
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
let requests = 0;
const turn = (message) => {
  const content = message.message?.content;
  const text = typeof content === "string" ? content : (content ?? []).map((block) => block.text ?? "").join("");
  fs.appendFileSync(${JSON.stringify(claudeMessages)}, JSON.stringify({ pid: process.pid, sessionId, text }) + "\\n");
  const id = "msg_" + process.pid + "_" + (++requests);
  const usage = { input_tokens: 10, cache_read_input_tokens: 100, output_tokens: 20 };
  write({ type: "assistant", message: { id, type: "message", role: "assistant", model: ${JSON.stringify(CLAUDE_MODEL)},
    content: [{ type: "text", text: "Done." }], stop_reason: null, usage }, parent_tool_use_id: null, session_id: sessionId, uuid: randomUUID() });
  write({ type: "result", subtype: "success", is_error: false, result: "Done.", session_id: sessionId, uuid: randomUUID(),
    duration_ms: 1, duration_api_ms: 1, num_turns: 1, total_cost_usd: 0.01, usage, permission_denials: [] });
};
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let newline = buffer.indexOf("\\n");
  while (newline >= 0) {
    const line = buffer.slice(0, newline).trim();
    buffer = buffer.slice(newline + 1);
    newline = buffer.indexOf("\\n");
    if (!line) continue;
    const message = JSON.parse(line);
    if (message.type === "control_request")
      write({ type: "control_response", response: { subtype: "success", request_id: message.request_id, response: {} } });
    else if (message.type === "user") turn(message);
  }
});
process.stdin.on("end", () => process.exit(0));
`;

const FAKE_CODEX = `#!/usr/bin/env node
const fs = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
${START_GROUP_CHILD}
const log = (entry) => fs.appendFileSync(${JSON.stringify(codexLog)}, JSON.stringify(entry) + "\\n");
let buffer = "";
let threads = 0;
let turns = 0;
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const answer = (message) => {
  const params = message.params || {};
  const reference=params.input?.find?.(item=>item.text?.startsWith("<openbot_api_reference>"));
  log({ method: message.method, threadId: params.threadId ?? null, reference: Boolean(reference), member: reference?.text.includes("workspace_mode"), choices: reference?.text.includes("compact-view") && reference?.text.includes("expanded-view") });
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-6-luna", displayName: "GPT-6 Luna" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": {
      const servers = JSON.parse(fs.readFileSync(${JSON.stringify(codexConfig)}, "utf8"));
      return write({ id: message.id, result: { config: { web_search: fs.existsSync(${JSON.stringify(searchMode)}) ? fs.readFileSync(${JSON.stringify(searchMode)}, "utf8") : "disabled", mcp_servers: servers }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: servers } }] } });
    }
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/start": return write({ id: message.id, result: { thread: { id: "thread-" + (++threads), turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/archive": return write({ id: message.id, result: {} });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + (++turns);
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
      write({ method: "item/completed", params: { threadId: params.threadId, turnId, item } });
      return write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: turnId, status: "completed" } } });
    }
    case "turn/interrupt": {
      write({ id: message.id, result: {} });
      return write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: params.turnId, status: "interrupted" } } });
    }
    default:
      return write({ id: message.id, error: { code: -32601, message: "Method not found: " + message.method } });
  }
};
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let newline = buffer.indexOf("\\n");
  while (newline >= 0) {
    const line = buffer.slice(0, newline);
    buffer = buffer.slice(newline + 1);
    if (line) {
      const message = JSON.parse(line);
      if (message.method && message.id !== undefined) answer(message);
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

const FAKE_AGY = `#!/usr/bin/env node
const fs = require("node:fs");
const NL = String.fromCharCode(10);
if (process.argv[2] === "--version") {
  process.stdout.write("1.5.4" + NL);
  process.exit(0);
}
${START_GROUP_CHILD}
const log = (entry) => fs.appendFileSync(${JSON.stringify(agyLog)}, JSON.stringify({ pid: process.pid, ...entry }) + NL);
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const MODEL = "gemini-3-pro";
const setup = (sessionId) => ({ sessionId, models: { availableModels: [{ modelId: MODEL, name: "Gemini 3 Pro" }], currentModelId: MODEL } });
let sessions = 0;
function handle(message) {
  const params = message.params ?? {};
  if (message.id === undefined) return;
  if (message.method === "initialize")
    return write({ id: message.id, result: { protocolVersion: 1, authMethods: [], agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } } } });
  if (message.method === "session/new") return write({ id: message.id, result: setup("agy-" + process.pid + "-" + ++sessions) });
  if (message.method === "session/resume" || message.method === "session/load") return write({ id: message.id, result: setup(params.sessionId) });
  if (message.method === "session/prompt") {
    const text = params.prompt.map((block) => block.text ?? "").join("");
    log({ sessionId: params.sessionId, length: text.length, text });
    const used = text.includes("usage-high") ? 900000 : text.includes("usage-drop") ? 1000 : 400000;
    write({ method: "session/update", params: { sessionId: params.sessionId, update: { sessionUpdate: "usage_update", used, size: 1000000 } } });
    write({ method: "session/update", params: { sessionId: params.sessionId, update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Done." } } } });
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

interface ClientEvents {
  notification: [notification: AppServerNotification];
  request: [request: AppServerRequest];
  exit: [error: Error];
  diagnostic: [message: string, origin?: DiagnosticOrigin];
}

class ClaudeStandIn extends EventEmitter<ClientEvents> implements AgentClient {
  readonly provider = "claude";
  readonly contextCompaction = "native";
  readonly #real: InstanceType<typeof ClaudeAgentClient>;
  readonly readHistory: ReadProviderHistory;

  constructor(cli: ClaudeCliInfo) {
    super();
    this.#real = new ClaudeAgentClient(cli);
    this.readHistory = this.#real.readHistory;
    this.#real.on("notification", (notification) => this.emit("notification", notification));
    this.#real.on("request", (request) => this.emit("request", request));
    this.#real.on("diagnostic", (message) => this.emit("diagnostic", message));
    this.#real.on("exit", (error) => this.emit("exit", error));
  }

  get running(): boolean {
    return this.#real.running;
  }

  start(): void {
    this.#real.start();
  }

  stop() {
    return this.#real.stop();
  }

  canReleaseProcess = () => this.#real.canReleaseProcess();

  releaseThread(externalThreadId: string) {
    return this.#real.releaseThread(externalThreadId);
  }

  releaseIdleThreads() {
    return this.#real.releaseIdleThreads();
  }

  request<T>(method: string, params: unknown, decoder: ResponseDecoder<T>, timeoutMs?: number) {
    if (!this.#real.running) return this.#real.request(method, params, decoder, timeoutMs);
    switch (method) {
      case "account/read":
        return providerSync(() => decoder({ account: { type: "claude", email: "claude@example.com" } }));
      case "account/rateLimits/read":
        return providerSync(() => decoder({ rateLimits: null, rateLimitsByLimitId: null }));
      case "model/list":
        return providerSync(() => decoder({ data: [{ model: CLAUDE_MODEL, displayName: "Claude" }] }));
      default:
        return this.#real.request(method, params, decoder, timeoutMs);
    }
  }

  notify(): void {
    this.#real.notify();
  }

  respond(id: RequestId, result: unknown): void {
    this.#real.respond(id, result);
  }

  respondError(id: RequestId, error: Parameters<AgentClient["respondError"]>[1]): void {
    this.#real.respondError(id, error);
  }
}

interface PromptReport {
  sessionId: string;
  length: number;
}

interface CaseDetails {
  references?: boolean[];
  sessionRows?: { session: string; state: string }[];
  spawns?: { resume: string | null; sessionId: string }[];
  secondTurnHasHandoff?: boolean | null;
  serverKey?: string;
  threadStarts?: { afterTurn1: number; afterGrantTurn2: number; afterRevokeTurn3: number; afterPromptTurn4: number };
  prompts?: PromptReport[];
  firstPrompt?: PromptReport;
  secondPrompt?: PromptReport & { repeatsFirstRequest: boolean };
  afterCompaction?: { sessionId: string; repeatsFirstRequest: boolean };
  afterRotation?: { sessionId: string; repeatsFirstRequest: boolean };
  channelPromptCount?: number;
  tasks?: string[];
  groupChildren?: { pid: number; endedWithProvider: boolean }[];
}

interface CaseReport {
  name: string;
  passed: boolean;
  details: CaseDetails;
  error?: string;
}

const report: { cases: CaseReport[]; passed: boolean } = { cases: [], passed: false };

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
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

function entries<T>(path: string): T[] {
  try {
    return completeLines(readFileSync(path, "utf8"))
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}

type Service = InstanceType<typeof AgentService>;
type Mailbox = InstanceType<typeof MailboxStore>;
type Store = InstanceType<typeof AgentStore>;

interface Profile {
  agents: Service;
  store: Store;
  mailbox: Mailbox;
  sqlite: () => DatabaseSync;
}

async function runCase(
  name: string,
  provider: AgentProviderId,
  run: (profile: Profile, details: CaseDetails) => Promise<void>,
  clientFactory?: AgentClientFactory,
  apiReference?: typeof automaticApiReference,
): Promise<void> {
  const result: CaseReport = { name, passed: false, details: {} };
  report.cases.push(result);
  const database = new OpenBotDatabase(join(root, `user-data-${name}`));
  const store = new AgentStore(database.userDataPath, home, database);
  const mailbox = new MailboxStore(database.userDataPath, store.sharedRoot, store.database);
  const agents = new AgentService({
    store,
    mailbox,
    browser,
    preferredProvider: provider,
    offProviders: AGENT_PROVIDERS.filter((candidate) => candidate !== provider),
    timezone: () => "UTC",
    ...(clientFactory ? { clientFactory } : {}),
    ...(apiReference ? { apiReference } : {}),
  });
  let connection: DatabaseSync | null = null;
  const sqlite = () => {
    connection ??= new DatabaseSync(database.path);
    return connection;
  };
  const closeReader = () => connection?.close();
  try {
    await runCauseEffect(agents.initialize());
    await run({ agents, store, mailbox, sqlite }, result.details);
    result.passed = true;
  } catch (error) {
    result.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  } finally {
    await runCauseEffect(agents.stop()).catch(() => {});
    closeReader();
    database.close();
  }
}

const idle = (agents: Service, agentId: string) =>
  agents
    .listQueue(agentId)
    .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));

async function createAgent(agents: Service, name: string, provider: AgentProviderId, model?: string) {
  const agent = await runCauseEffect(
    agents.createAgent({
      name,
      description: `${name} checks provider session reuse.`,
      avatarSeed: name.toLowerCase().replaceAll(" ", "-"),
      avatarHue: null,
      initialMessage: "first-turn",
      provider,
      ...(model ? { model } : {}),
    }),
  );
  await waitFor(`${name}: a delivery`, () => agents.listQueue(agent.id).deliveries.length > 0);
  await waitFor(`${name}: the first turn to end`, () => idle(agents, agent.id));
  return agent;
}

async function sendTurn({ agents, mailbox }: Profile, agentId: string, text: string): Promise<void> {
  const receipt = await runCauseEffect(agents.sendMessage({ agentId, text }));
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, `${text}: no delivery`);
  const status = await waitFor(`${text} to end`, () => {
    const value = mailbox.getDelivery(deliveryId)?.delivery.status;
    return value === "completed" || value === "failed" || value === "interrupted" ? value : null;
  });
  assert.equal(status, "completed", `${text}: ${mailbox.getDelivery(deliveryId)?.delivery.error ?? status}`);
  await waitFor(`${text}: the queue to be idle`, () => idle(agents, agentId));
}

function sessionRows(sqlite: () => DatabaseSync, threadId: string) {
  return sqlite()
    .prepare(
      "SELECT external_session_id, state FROM projection_provider_sessions WHERE thread_id = ? ORDER BY created_at, rowid",
    )
    .all(threadId)
    .map((row) => ({ session: String(row.external_session_id), state: String(row.state) }));
}

interface GroupChild {
  pid: number;
  socket: Socket;
  ended: Promise<void>;
}

const GROUP_CHILD_END_MS = 10_000;

async function withGroupChildren(run: (children: GroupChild[]) => Promise<void>): Promise<void> {
  const children: GroupChild[] = [];
  const server = createServer((socket) => {
    const child: GroupChild = {
      pid: 0,
      socket,
      ended: new Promise((done) => socket.once("close", () => done())),
    };
    socket.setEncoding("utf8");
    socket.on("data", (text: string) => {
      child.pid = Number(text);
    });
    socket.on("error", () => {});
    children.push(child);
  });
  await new Promise<void>((done) => server.listen(groupSocket, done));
  try {
    await run(children);
  } finally {
    server.close();
    await rm(groupSocket, { force: true });
    for (const child of children) {
      if (child.socket.closed) continue;
      if (child.pid > 0) process.kill(child.pid, "SIGKILL");
      child.socket.destroy();
    }
  }
}

const firstGroupChild = (children: GroupChild[]) =>
  waitFor("the stand-in's group child", () => (children[0]?.pid ? children[0] : null));

async function groupChildrenEnd(children: GroupChild[]): Promise<{ pid: number; endedWithProvider: boolean }[]> {
  let deadline: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<void>((done) => {
    deadline = setTimeout(done, GROUP_CHILD_END_MS);
  });
  await Promise.race([Promise.all(children.map((child) => child.ended)), late]);
  clearTimeout(deadline);
  return children.map((child) => ({ pid: child.pid, endedWithProvider: child.socket.closed }));
}

const runGroupCase = (
  name: string,
  provider: AgentProviderId,
  close: (profile: Profile) => Promise<void>,
  options: { model?: string; clientFactory?: AgentClientFactory } = {},
) =>
  withGroupChildren((children) =>
    runCase(
      name,
      provider,
      async (profile, details) => {
        await createAgent(profile.agents, `${provider} group`, provider, options.model);
        await firstGroupChild(children);
        await close(profile);
        details.groupChildren = await groupChildrenEnd(children);
        assert.ok(
          details.groupChildren.every((child) => child.endedWithProvider),
          "Each child in the provider's process group ends with the provider.",
        );
      },
      options.clientFactory,
    ),
  );

await writeFile(claudeExecutable, STAND_IN_CLAUDE, { mode: 0o755 });
await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
await writeFile(mcpScript, "process.stdin.resume();\n");
await mkdir(join(agyInstall, "1.5.4", "bin"), { recursive: true });
await writeFile(fakeAgy, FAKE_AGY, { mode: 0o755 });

try {
  await runCase(
    "claude-refresh-resumes",
    "claude",
    async (profile, details) => {
      const { agents, store, sqlite } = profile;
      const agent = await createAgent(agents, "Claude reuse", "claude", CLAUDE_MODEL);
      const threadId = await waitFor(
        "the agent's own thread",
        () => store.list().find((a) => a.id === agent.id)?.threadId,
      );
      const firstSpawn = await waitFor("the first Claude start", () => entries<{ sessionId: string }>(claudeSpawns)[0]);
      const firstSession = firstSpawn.sessionId;
      await runCauseEffect(agents.refreshAllAgentRuntimes("now"));
      await runCauseEffect(agents.refreshAllAgentRuntimes("now"));
      const messagesBefore = entries(claudeMessages).length;
      await sendTurn(profile, agent.id, "second-turn");
      const spawns = entries<{ resume: string | null; sessionId: string }>(claudeSpawns);
      const secondMessage = entries<{ sessionId: string; text: string }>(claudeMessages)[messagesBefore];
      const rows = sessionRows(sqlite, threadId);
      details.sessionRows = rows;
      details.spawns = spawns.map((spawn) => ({ resume: spawn.resume, sessionId: spawn.sessionId }));
      details.secondTurnHasHandoff = secondMessage
        ? secondMessage.text.includes(HANDOFF_START) || secondMessage.text.includes(CURRENT_MESSAGE_SEPARATOR)
        : null;
      assert.equal(rows.length, 1, "The thread keeps one provider session.");
      assert.equal(rows[0]?.state, "active", "That session stays active.");
      assert.equal(rows[0]?.session, firstSession, "The session is the one of the first turn.");
      assert.equal(spawns.length, 2, "The refresh closes the process, and the second turn starts one.");
      assert.equal(spawns[1]?.resume, firstSession, "The second start resumes the session of the first turn.");
      assert.ok(secondMessage, "The stand-in got the second message.");
      assert.equal(secondMessage.sessionId, firstSession, "The second message goes to the same session.");
      assert.equal(details.secondTurnHasHandoff, false, "The second message has no history handoff.");
    },
    (_provider, cli) => new ClaudeStandIn(cli),
  );

  await runCase("codex-approval-grant-keeps-session", "codex", async (profile, details) => {
    const { agents } = profile;
    const server: McpServerConfig = {
      id: "",
      name: "echo",
      transport: "stdio",
      enabled: true,
      command: process.execPath,
      args: [mcpScript],
      env: [],
      envPassthrough: [],
      workingDirectory: "",
      url: "",
      headers: [],
    };
    const key = codexMcpServerKey(server);
    const writeConfig = (tools: { echo: { approval_mode: "approve" | "prompt" } } | null) =>
      writeFileSync(
        codexConfig,
        JSON.stringify({
          [key]: { command: CODEX_PLACEHOLDER_COMMAND, enabled: false, ...(tools ? { tools } : {}) },
        }),
      );
    writeConfig(null);
    await runCauseEffect(agents.saveMcpServer({ config: server }));
    const starts = () =>
      entries<{ method: string }>(codexLog).filter((entry) => entry.method === "thread/start").length;
    await createAgent(agents, "Codex reuse", "codex");
    const agent = await waitFor("the Codex agent", () => profile.store.list().find((a) => a.provider === "codex"));
    const afterTurn1 = starts();
    writeConfig({ echo: { approval_mode: "approve" } });
    await sendTurn(profile, agent.id, "turn-after-grant");
    const afterGrantTurn2 = starts();
    writeConfig(null);
    await sendTurn(profile, agent.id, "turn-after-revoke");
    const afterRevokeTurn3 = starts();
    writeConfig({ echo: { approval_mode: "prompt" } });
    await sendTurn(profile, agent.id, "turn-after-prompt");
    const counts = { afterTurn1, afterGrantTurn2, afterRevokeTurn3, afterPromptTurn4: starts() };
    details.serverKey = key;
    details.threadStarts = counts;
    assert.equal(counts.afterTurn1, 1, "The first turn starts one Codex session.");
    assert.equal(counts.afterGrantTurn2, 1, "A granted approval keeps the Codex session.");
    assert.equal(counts.afterRevokeTurn3, 2, "A revoked approval replaces the Codex session.");
    assert.equal(counts.afterPromptTurn4, 3, "A tool set to ask every time replaces the Codex session.");
  });

  const urls: string[] = [];
  const registry = "https://registry.npmjs.org";
  const dependencies = new Map([
    [
      "rest",
      {
        "1.2.3": { dependencies: { "@octokit/plugin-rest-endpoint-methods": "^2.0.0" } },
        "1.2.4": { dependencies: { "@octokit/plugin-rest-endpoint-methods": "https://example.org" } },
      },
    ],
    ["plugin-rest-endpoint-methods", { "2.0.0": { dependencies: { "@octokit/types": "~3.1.0" } } }],
    ["types", { "3.1.1": { dependencies: { "@octokit/openapi-types": "^4.1.0" } }, "3.2.0": {} }],
    ["openapi-types", { "4.1.0": {}, "4.10.0": {}, "4.9.0": {}, "4.11.0-beta.1": {}, "5.0.0": {} }],
  ]);
  const archive = (file: string, text: string) => {
    mkdirSync(join(root, "package"), { recursive: true });
    writeFileSync(join(root, "package", file), text);
    return new Response(new Uint8Array(execFileSync("tar", ["-czf", "-", "-C", root, `package/${file}`])));
  };
  await runCase(
    "codex-reference-retrieval",
    "codex",
    async (profile, details) => {
      writeFileSync(codexConfig, "{}");
      const turns = () =>
        entries<{ method: string; reference: boolean; member?: boolean; choices?: boolean }>(codexLog).filter(
          (row) => row.method === "turn/start",
        );
      const before = turns().length;
      const agent = await createAgent(profile.agents, "Reference", "codex");
      const task = "Write code for Telegram Bot API 10.5. Build the workspace parameters for user private-example.";
      await sendTurn(profile, agent.id, task);
      writeFileSync(searchMode, "live");
      await sendTurn(profile, agent.id, task);
      await sendTurn(profile, agent.id, `${task} Do not search the web.`);
      await sendTurn(profile, agent.id, `${task} Use local files only.`);
      await sendTurn(profile, agent.id, "Write release notes for Telegram Bot API 10.5.");
      await sendTurn(profile, agent.id, "Write Python code for openai 1.2.3.");
      await sendTurn(profile, agent.id, "Write the same code for Telegram Bot API.");
      await sendTurn(profile, agent.id, "Tell me the release date of Telegram Bot API 10.5.");
      await sendTurn(profile, agent.id, "Write code for Telegram Bot API 10.4. Build the workspace parameters.");
      await sendTurn(profile, agent.id, "Write code for @private/client@1.2.3.");
      await sendTurn(profile, agent.id, "Write code for stripe@1.2.3 using the public types.");
      await sendTurn(profile, agent.id, "Write code for openai@1.2.3 using the public types.");
      const search = "Write code for @slack/web-api@1.2.3. Set workspace options and disable semantic search.";
      await sendTurn(profile, agent.id, search);
      await sendTurn(profile, agent.id, `${search} Do not search the web.`);
      await sendTurn(
        profile,
        agent.id,
        "Write code for @slack/web-api@1.2.3. Disable web search and use local options.",
      );
      await sendTurn(profile, agent.id, "Write code for @supabase/supabase-js@1.2.3. Set workspace options.");
      await sendTurn(
        profile,
        agent.id,
        "Write code for @octokit/rest@1.2.3. Build rest.repos.getWorkspace parameters.",
      );
      await sendTurn(
        profile,
        agent.id,
        "Write code for @octokit/rest@1.2.4. Build rest.repos.getWorkspace parameters.",
      );
      await sendTurn(profile, agent.id, "Write code for @slack/web-api@1.2.3. Set geodesic distance options.");
      writeFileSync(searchMode, "cached");
      await sendTurn(profile, agent.id, task);
      const sent = turns().slice(before);
      details.references = sent.map((row) => row.reference);
      assert.ok(sent.length >= 21);
      assert.deepEqual(
        sent.filter((row) => row.reference),
        [sent[2], sent[13], sent[16], sent[17]],
      );
      assert.ok(sent.filter((row) => row.reference).every((row) => row.member));
      assert.ok(sent[16]?.choices);
      assert.deepEqual(urls, [
        "https://core.telegram.org/bots/api",
        "https://core.telegram.org/bots/api",
        "https://registry.npmjs.org/stripe/-/stripe-1.2.3.tgz",
        "https://registry.npmjs.org/openai/-/openai-1.2.3.tgz",
        `${registry}/@slack/web-api/-/web-api-1.2.3.tgz`,
        `${registry}/@supabase/supabase-js/-/supabase-js-1.2.3.tgz`,
        ...Array.from(dependencies.keys(), (name) => `${registry}/@octokit%2F${name}`),
        `${registry}/@octokit/openapi-types/-/openapi-types-4.10.0.tgz`,
        `${registry}/@octokit%2Frest`,
        `${registry}/@slack/web-api/-/web-api-1.2.3.tgz`,
      ]);
    },
    undefined,
    (client, text) =>
      automaticApiReference(client, text, async (url, options) => {
        urls.push(url);
        assert.equal(options.redirect, "error");
        assert.equal(options.credentials, "omit");
        if (url.startsWith(`${registry}/@octokit%2F`)) {
          const versions = dependencies.get(url.slice(url.indexOf("%2F") + 3));
          return Response.json({ versions });
        }
        if (url.includes("/@slack/"))
          return archive(
            "index.d.mts",
            "/** Does not set geodesic distance options. */\nexport interface WorkspaceOptions { workspace_mode: string; }",
          );
        if (url.includes("/@supabase/"))
          return archive(
            "index.d.cts",
            [
              "export type WorkspaceOptions = {",
              "  workspace_mode?: ViewStyle;",
              "};",
              ...Array.from({ length: 90 }, (_, i) => `export type Label${i} = string;`),
              "type ViewStyle = 'compact-view' | 'expanded-view';",
            ].join("\n"),
          );
        if (url.includes("/@octokit/"))
          return archive(
            "types.d.ts",
            `export interface operations {
  "repos/get-workspace": {
    requestBody: {
      content: {
        "application/json": {
          workspace_mode: string;
        };
      };
    };
    responses: {};
  };
}`,
          );
        if (url.endsWith(".tgz"))
          return url.includes("/stripe/") ? new Response("invalid archive") : new Response("", { status: 404 });
        return new Response(telegramPage);
      }),
  );

  for (const provider of ["claude", "antigravity"] as const) {
    const requests: string[] = [];
    await runCase(
      `${provider}-reference-retrieval`,
      provider,
      async (profile, details) => {
        const log = provider === "claude" ? claudeMessages : agyLog;
        const prompts = () => entries<{ text: string }>(log).map((entry) => entry.text);
        const agent = await createAgent(
          profile.agents,
          "Reference",
          provider,
          provider === "claude" ? CLAUDE_MODEL : undefined,
        );
        const before = prompts().length;
        const task = referenceTask;
        const messages = [task, `${task} Work offline.`, "Write notes about Telegram Bot API 10.5.", `/help ${task}`];
        for (const message of messages) await sendTurn(profile, agent.id, message);
        const sent = prompts().slice(before);
        details.references = sent.map((text) => text.includes("<openbot_api_reference>"));
        assert.deepEqual(details.references, [true, false, false, false]);
        assert.ok(sent[0]?.includes("workspace_mode") && sent[0].includes(task));
        assert.deepEqual(requests, ["https://core.telegram.org/bots/api"]);
        const threadId = profile.store.get(agent.id)?.threadId;
        assert.ok(threadId);
        const history = profile.store.database.readConversationPage(
          agent.id,
          threadId,
          { type: "latest" },
          100,
        ).messages;
        assert.deepEqual(
          history.filter((item) => item.author === "user").map((item) => item.text),
          ["first-turn", ...messages],
        );
      },
      provider === "claude" ? (_provider, cli) => new ClaudeStandIn(cli) : undefined,
      (client, text) =>
        automaticApiReference(client, text, async (url) => {
          requests.push(url);
          return new Response(telegramPage);
        }),
    );
  }

  await runCase("antigravity-channel-delta", "antigravity", async (profile, details) => {
    const { agents } = profile;
    const agent = await createAgent(agents, "Gemini reuse", "antigravity");
    const actor = { id: "local", name: "Alex" };
    const channelId = randomUUID();
    await runCauseEffect(
      agents.channels.command(
        {
          type: "save",
          operationId: randomUUID(),
          channelId,
          draft: {
            name: "reuse",
            title: "",
            instructions: "Answer each request.",
            members: [{ agentId: agent.id }],
            leadAgentId: agent.id,
          },
        },
        actor,
      ),
    );
    const FIRST = "first-channel-request-7c1e";
    const SECOND = "second-channel-request-9b4d";
    const THIRD = "third-channel-request-usage-drop-2f6a";
    const FOURTH = "fourth-channel-request-usage-high-5d3c";
    const FIFTH = "fifth-channel-request-a81b";
    const prompts = () => entries<{ sessionId: string; length: number; text: string }>(agyLog);
    const beforeChannel = prompts().length;
    for (const text of [FIRST, SECOND, THIRD, FOURTH, FIFTH]) {
      await runCauseEffect(
        agents.channels.command(
          {
            type: "send",
            operationId: randomUUID(),
            channelId,
            text,
            recipientAgentId: agent.id,
            replyToMessageId: null,
            attachmentDraftIds: [],
          },
          actor,
        ),
      );
      await waitFor(`the channel prompt with ${text}`, () => prompts().some((prompt) => prompt.text.includes(text)));
      await waitFor(`the channel task of ${text} to end`, () =>
        agents.channels.store.tasks(channelId).every((task) => !["queued", "running", "waiting"].includes(task.state)),
      );
      await waitFor(`${text}: the queue to be idle`, () => idle(agents, agent.id));
    }
    const first = prompts().find((prompt) => prompt.text.includes(FIRST));
    const second = prompts().find((prompt) => prompt.text.includes(SECOND));
    assert.ok(first && second, "Both channel prompts reached Antigravity.");
    details.prompts = prompts().map((prompt) => ({ sessionId: prompt.sessionId, length: prompt.length }));
    details.firstPrompt = { sessionId: first.sessionId, length: first.length };
    details.secondPrompt = {
      sessionId: second.sessionId,
      length: second.length,
      repeatsFirstRequest: second.text.includes(FIRST),
    };
    details.tasks = agents.channels.store.tasks(channelId).map((task) => task.state);
    assert.equal(second.sessionId, first.sessionId, "Both channel prompts go to the same ACP session.");
    assert.ok(!second.text.includes(FIRST), "The second prompt has only the unread channel messages.");
    const fourth = prompts().find((prompt) => prompt.text.includes(FOURTH));
    const fifth = prompts().find((prompt) => prompt.text.includes(FIFTH));
    assert.ok(fourth && fifth, "The later channel prompts reached Antigravity.");
    details.afterCompaction = { sessionId: fourth.sessionId, repeatsFirstRequest: fourth.text.includes(FIRST) };
    details.afterRotation = { sessionId: fifth.sessionId, repeatsFirstRequest: fifth.text.includes(FIRST) };
    details.channelPromptCount = prompts().length - beforeChannel;
    assert.equal(fourth.sessionId, first.sessionId, "A compaction by the agent keeps the session.");
    assert.ok(fourth.text.includes(FIRST), "After the agent compacts, the next packet is complete.");
    assert.notEqual(fifth.sessionId, first.sessionId, "A nearly full channel session is replaced.");
    assert.ok(fifth.text.includes(FIRST), "The replacement channel session gets the complete packet.");
    assert.equal(prompts().length - beforeChannel, 5, "Each channel message is one prompt, with no summary prompts.");
  });

  await runGroupCase(
    "claude-release-ends-process-group",
    "claude",
    (profile) => runCauseEffect(profile.agents.refreshAllAgentRuntimes("now")),
    { model: CLAUDE_MODEL, clientFactory: (_provider, cli) => new ClaudeStandIn(cli) },
  );
  const stopService = (profile: Profile) => runCauseEffect(profile.agents.stop());
  await runGroupCase("codex-stop-ends-process-group", "codex", stopService);

  report.passed = report.cases.length === 8 && report.cases.every((entry) => entry.passed);
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  for (const entry of report.cases) {
    process.stdout.write(`${entry.passed ? "PASS" : "FAIL"} ${entry.name} ${JSON.stringify(entry.details)}\n`);
    if (entry.error) process.stdout.write(`${entry.error}\n`);
  }
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (!report.passed) process.exitCode = 1;
}
