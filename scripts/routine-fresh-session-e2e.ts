import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  AGENT_PROVIDERS,
  type AgentEvent,
  type BrowserTab,
  COMPUTER_USE_MCP_SERVER_ID,
  COMPUTER_USE_MCP_SERVER_NAME,
  decodeUsageTokens,
  parseRoutineRunConversationEventItemType,
  ROUTINE_REPORTED_ANSWER_ITEM_TYPE,
  routineCardMessageId,
  routineReportMessageId,
} from "@openbot/contracts/ipc";
import { isAgentTaskListed, routineRunDetails } from "@openbot/team-client/agent-tasks";
import { Effect } from "effect";
import {
  groupActivityRows,
  groupRoutineRunMarkers,
  projectChatMessages,
} from "../apps/mobile/src/features/chat/model/chat-messages";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { getRecord, getString } from "../src/backend/protocol";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/routine-fresh-session-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-routine-session-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");
const fakeHold = join(root, "hold");
const fakeInterruptFailure = join(root, "reject-interrupt");
const fakeMissing = join(root, "missing");
const fakeCompact = join(root, "compact");
const fakeChatHold = join(root, "hold-chat");
const fakeStartHold = join(root, "hold-start");
const fakeHistory = join(root, "history.json");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { SteerUnsupportedError } = await import("../src/backend/agent/queue-controls");
const { CURRENT_MESSAGE_SEPARATOR, HANDOFF_START } = await import("../src/backend/agent/delivery-content");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const BASE_TOKENS = 3_000;
const HISTORY_CHARACTERS = 45_000;
const ROUTINE_INPUT_LIMIT = 10_000;
const ROUTINE_MARK = "ROUTINE-CHECK";
const SECOND_MARK = "ROUTINE-SECOND";
const CARD_MARK = "CARD-CHECK";
const SIDE_MARK = "SIDE-WORK";
const QUIET_MARK = "QUIET-CHECK";
const SUBAGENT_MARK = "SUBAGENT-RUN";
const VAULT_ORIGIN = "https://routine.openbot.test";
const VAULT_LOGIN = "routine-login";
const PASSWORD = "fixture-routine-password";
const CODE = "739182";

const FAKE_CODEX = `#!/usr/bin/env node
const { appendFileSync, existsSync, readFileSync, watch, writeFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
const HOLD = ${JSON.stringify(fakeHold)};
const MISSING = ${JSON.stringify(fakeMissing)};
const COMPACT = ${JSON.stringify(fakeCompact)};
const CHAT_HOLD = ${JSON.stringify(fakeChatHold)};
const START_HOLD = ${JSON.stringify(fakeStartHold)};
const HISTORY = ${JSON.stringify(fakeHistory)};
const CONTEXT = ${JSON.stringify(join(root, "sessions.json"))};
const BASE = ${BASE_TOKENS};
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
let reports = 0;
let overflowCount = 0;
const waiting = new Map();
const interrupted = new Set();
const manualRuns = new Set();
const callNext = (turn) => {
  const call = turn.calls.shift();
  if (!call) return turn.finish();
  const id = "tool-" + turn.turnId + "-" + turn.calls.length;
  waiting.set(id, { turn, tool: call.arguments.name ?? call.tool });
  write({ id, method: "item/tool/call", params: {
    threadId: turn.threadId, turnId: turn.turnId, callId: id,
    namespace: "openbot", tool: call.tool, arguments: call.arguments,
  } });
};
const context = new Map(existsSync(CONTEXT) ? JSON.parse(readFileSync(CONTEXT, "utf8")) : []);
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const log = (entry) => appendFileSync(LOG, JSON.stringify(entry) + "\\n");
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const breakdown = (input, cached, output) => ({ totalTokens: input + output, inputTokens: input, cachedInputTokens: cached, cacheWriteInputTokens: 0, outputTokens: output, reasoningOutputTokens: 0 });
const answer = (message) => {
  const params = message.params || {};
  if (["turn/start", "thread/resume"].includes(message.method) && existsSync(MISSING) && readFileSync(MISSING, "utf8") === params.threadId) {
    log({ method: "missing/" + message.method, threadId: params.threadId });
    return write({ id: message.id, error: { code: -32600, message: "thread not found: " + params.threadId } });
  }
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-6-luna", displayName: "GPT-6 Luna" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/start": {
      const id = "thread-" + process.pid + "-" + (++threads);
      log({ method: "thread/start", threadId: id, ephemeral: params.ephemeral ?? null, persistSession: params.persistSession ?? null, instructions: params.developerInstructions, mcpServers: Object.entries((params.config && params.config.mcp_servers) || {}).filter(([, server]) => server.enabled !== false).map(([name]) => name) });
      return write({ id: message.id, result: { thread: { id, turns: [] } } });
    }
    case "thread/resume":
      log({ method: "thread/resume", threadId: params.threadId });
      return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/name/set": return write({ id: message.id, result: {} });
    case "thread/unsubscribe":
      log({ method: "thread/unsubscribe", threadId: params.threadId });
      return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/archive":
      log({ method: "thread/archive", threadId: params.threadId });
      return write({ id: message.id, result: {} });
    case "thread/turns/list":
    case "thread/items/list": {
      const history = existsSync(HISTORY) ? JSON.parse(readFileSync(HISTORY, "utf8")) : null;
      const turn = history?.threadId === params.threadId ? history.turn : null;
      const data = !turn ? [] : message.method === "thread/turns/list" ? [turn] :
        turn.items.map((item) => ({ turnId: turn.id, item }));
      if (turn && message.method === "thread/items/list") log({ method: "recovery/history", threadId: params.threadId });
      return write({ id: message.id, result: { data, nextCursor: null } });
    }
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      if (existsSync(START_HOLD)) {
        const start = () => {
          if (existsSync(START_HOLD)) return;
          watcher.close();
          answer(message);
        };
        const watcher = watch(START_HOLD, start);
        log({ method: "turn/start-held", threadId: params.threadId });
        return;
      }
      const turnId = "turn-" + process.pid + "-" + (++turns);
      const text = (params.input || []).map((item) => item.text || "").join("\\n");
      const state = context.get(params.threadId) ?? { characters: 0, prompt: 0, input: 0, cached: 0, output: 0 };
      state.characters += text.length;
      const prompt = BASE + Math.ceil(state.characters / 4);
      const cached = Math.min(state.prompt, prompt);
      Object.assign(state, { prompt, input: state.input + prompt, cached: state.cached + cached, output: state.output + 100 });
      context.set(params.threadId, state);
      log({ method: "turn/start", threadId: params.threadId, turnId, characters: text.length, prompt, text, previousAnswer: state.answer });
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      const tokenUsage = { total: breakdown(state.input, state.cached, state.output), last: breakdown(prompt, cached, 100), modelContextWindow: 1000000 };
      write({ method: "thread/tokenUsage/updated", params: { threadId: params.threadId, turnId, tokenUsage } });
      const current = text.split(${JSON.stringify(CURRENT_MESSAGE_SEPARATOR)}).at(-1);
      const mode = current.match(/SIMULATE-LIMIT-(once|twice|output)/)?.[1];
      if (mode && (mode !== "once" || !overflowCount++)) {
        const threadId = params.threadId;
        log({ method: "overflow-" + mode, threadId, turnId });
        if (mode === "output") {
          const item = { type: "agentMessage", id: "partial-" + turnId, text: "First part of the task is done.", phase: "commentary" };
          write({ method: "item/completed", params: { threadId, turnId, item } });
        }
        const error = { message: "Codex ran out of room in the model's context window.", codexErrorInfo: "contextWindowExceeded", additionalDetails: null };
        write({ method: "error", params: { threadId, turnId, error, willRetry: false } });
        write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "failed", error } } });
        return;
      }
      const side = current.includes(${JSON.stringify(SIDE_MARK)});
      const quiet = current.includes(${JSON.stringify(QUIET_MARK)});
      const card = current.includes(${JSON.stringify(CARD_MARK)});
      const second = current.includes(${JSON.stringify(SECOND_MARK)});
      const subagent = current.includes(${JSON.stringify(SUBAGENT_MARK)});
      const routine = !second && current.includes(${JSON.stringify(ROUTINE_MARK)});
      const file = current.match(/FILE-CHECK: <([^>]+)>/);
      const reply = file ? "Report ready. [Report](" + file[1] + ")" : quiet ? "[[no-update]]" : side ? "The side result is amber." : card ? "Card result: 42." : second ? "Second routine report: the docs are current." : routine ? "Routine report " + (++reports) + ": the build is green." : "Done.";
      const answerTurn = () => {
        if (existsSync(COMPACT) && readFileSync(COMPACT, "utf8") === params.threadId) {
          const item = { type: "contextCompaction", id: "compact-" + turnId };
          write({ method: "item/started", params: { threadId: params.threadId, turnId, item } });
          write({ method: "item/completed", params: { threadId: params.threadId, turnId, item } });
        }
        if (current.includes("ARCHIVE-FAILURE-CHECK")) {
          write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: turnId, status: "failed", error: { message: "The test run failed." } } } });
          return;
        }
        if (subagent) {
          const spawn = { type: "collabAgentToolCall", id: "spawn-" + turnId, tool: "spawnAgent", status: "completed", senderThreadId: params.threadId, receiverThreadIds: ["child-" + turnId], prompt: "Check the logs", model: "gpt-6-luna", agentsStates: { ["child-" + turnId]: { status: "running", message: null } } };
          write({ method: "item/completed", params: { threadId: params.threadId, turnId, item: spawn } });
          write({ method: "turn/started", params: { threadId: "child-" + turnId, turn: { id: "helper-" + turnId } } });
        }
        state.answer = reply;
        if (file) {
          const item = { type: "imageGeneration", id: "image-" + turnId, status: "completed", result: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==" };
          write({ method: "item/completed", params: { threadId: params.threadId, turnId, item } });
        }
        writeFileSync(CONTEXT, JSON.stringify([...context]));
        const item = { type: "agentMessage", id: "message-" + turnId, text: reply, phase: "final_answer" };
        write({ method: "item/completed", params: { threadId: params.threadId, turnId, item } });
        write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: turnId, status: "completed" } } });
      };
      const browserCall = (tool, args) => ({ tool: "tool_call", arguments: { name: "openbot_browser." + tool, arguments: args } });
      const secret = (method, withCode = false) => browserCall("submit_secret", {
        tabId: "routine-tab", loginId: ${JSON.stringify(VAULT_LOGIN)}, method, digits: 6,
        targets: [{ kind: "css", selector: "#secret" }, ...(withCode ? [{ kind: "css", selector: "#code" }] : [])],
        submission: "click",
        submitTarget: { kind: "css", selector: "#submit" },
      });
      let held = false;
      const finish = () => {
        if (interrupted.has(turnId)) return;
        if (!existsSync(routine || card || side || quiet ? HOLD : CHAT_HOLD)) return answerTurn();
        if (!held) log({ method: "turn/held", threadId: params.threadId, turnId });
        held = true;
        setTimeout(finish, 20);
      };
      if (current.includes("REVIEW-CHECK")) {
        const id = "review-" + turnId;
        waiting.set(id, { turn: { threadId: params.threadId, turnId, calls: [], finish }, tool: "review" });
        write({ id, method: "item/commandExecution/requestApproval", params: {
          threadId: params.threadId, turnId, itemId: id, command: "printf build", reason: "Check the build output.",
        } });
        return;
      }
      const launch = current.match(/RUN-FROM-HERE <([^>]+)>/);
      if (launch && !manualRuns.has(launch[1])) {
        manualRuns.add(launch[1]);
        return callNext({ threadId: params.threadId, turnId, calls: [{ tool: "test_routine", arguments: { routineId: launch[1] } }], finish });
      }
      const calls = routine ? [
        { tool: "tool_describe", arguments: { names: ["openbot_browser.list_logins"] } },
        browserCall("open", { url: ${JSON.stringify(VAULT_ORIGIN)} }),
        browserCall("list_logins", { tabId: "routine-tab" }),
        secret("password"), secret("authenticator"),
        secret("password", true),
      ] : second ? [
        { tool: "await_event", arguments: { note: "Report when the docs change." } },
      ] : [];
      callNext({ threadId: params.threadId, turnId, calls, finish });
      return;
    }
    case "turn/interrupt": {
      if (existsSync(${JSON.stringify(fakeInterruptFailure)})) {
        log({ method: "interrupt/rejected", turnId: params.turnId });
        return write({ id: message.id, error: { code: -32603, message: "Cannot interrupt this turn" } });
      }
      interrupted.add(params.turnId);
      log({ method: "turn/interrupt", threadId: params.threadId, turnId: params.turnId });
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
      else if (!message.method && waiting.has(message.id)) {
        const { turn, tool } = waiting.get(message.id);
        waiting.delete(message.id);
        log({ method: "tool-result", threadId: turn.threadId, turnId: turn.turnId, tool, result: message.result, error: message.error });
        callNext(turn);
      }
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

interface LogEntry {
  method: string;
  threadId: string;
  turnId?: string;
  ephemeral?: boolean | null;
  persistSession?: boolean | null;
  characters?: number;
  prompt?: number;
  previousAnswer?: string;
  text?: string;
  instructions?: string;
  mcpServers?: string[];
  tool?: string;
  result?: { success: boolean; contentItems: { type: string; text?: string }[] };
  error?: { message: string };
}

interface TurnReport {
  name: string;
  threadId: string;
  turnId: string;
  inputCharacters: number;
  handoffCharacters: number;
  recordedInputTokens: number;
  sessionId: string;
}

const report: {
  mainSession?: { before: string; after: string };
  threadStarts: Omit<LogEntry, "text">[];
  closedThreads: string[];
  archivedThreads: string[];
  subagentRunArchived?: boolean;
  turns: TurnReport[];
  routineAnswersInChat: string[];
  routineThreads: { routine: string; taskId: string; threadId: string; title: string; answers: string[] }[];
  whileHeld?: { chatTurn: string; secondRoutineRun: string; heldRunStatus: string };
  runStatuses?: string[];
  runMarkersInChat?: string[];
  waitInRoutineThread?: unknown[];
  digestInNextTurn?: { marker: boolean; answers: string[] };
  chatRoutine?: { threads: number; answersInChat: number; runStatus: string };
  checks: { name: string; passed: boolean }[];
  passed: boolean;
  error?: string;
} = {
  threadStarts: [],
  closedThreads: [],
  archivedThreads: [],
  turns: [],
  routineAnswersInChat: [],
  routineThreads: [],
  checks: [],
  passed: false,
};

const unused = () => Effect.die(new Error("Not used by this check."));
let tab: BrowserTab | undefined;
const fills: string[] = [];
let takeoverRequests = 0;
const browser: AgentBrowserHost = {
  listTabs: () => (tab ? [tab] : []),
  toolCanUseTab: (params, tabId) =>
    (tab ? [tab] : []).some(
      (candidate) =>
        candidate.id === tabId &&
        candidate.ownerAgentId === params.ownerAgentId &&
        candidate.ownerThreadId === params.threadId,
    ),
  prepareSecret: (params) =>
    Effect.sync(() => {
      assert.equal(params.ownerAgentId, tab?.ownerAgentId);
      assert.equal(params.threadId, tab?.ownerThreadId);
      const args = getRecord(params, "arguments");
      const method = getString(args, "method");
      assert.ok(method === "password" || method === "authenticator");
      const targets = args?.targets;
      const withCode = method === "password" && Array.isArray(targets) && targets.length > 1;
      return {
        request: { method, origin: VAULT_ORIGIN, digits: 6 },
        agentScriptedOrigin: false,
        agentScriptTabs: [],
        vaultFillable: true,
        withCode,
        submit: (value, vault, code) =>
          Effect.sync(() => {
            assert.equal(value, method === "password" ? PASSWORD : CODE);
            assert.equal(vault, true);
            assert.equal(code, withCode ? CODE : undefined);
            fills.push(withCode ? "password+code" : method);
            return "submitted" as const;
          }),
        pageAlerts: () => [],
        cancel: () => {},
      };
    }),
  beginTakeover: unused,
  endTakeover: () => {},
  resolveUploadTarget: unused,
  handleDynamicTool: (params) =>
    Effect.sync(() => {
      assert.equal(params.tool, "open");
      tab = {
        id: "routine-tab",
        title: "Sign in",
        url: VAULT_ORIGIN,
        loading: false,
        ownerThreadId: params.threadId,
        ownerAgentId: params.ownerAgentId ?? null,
      };
      return { success: true, contentItems: [{ type: "inputText" as const, text: JSON.stringify(tab) }] };
    }),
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

function fakeEntries(): LogEntry[] {
  let text = "";
  try {
    text = readFileSync(fakeLog, "utf8");
  } catch {
    return [];
  }
  return completeLines(text)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function pass(name: string, condition: boolean, detail?: string) {
  report.checks.push({ name, passed: condition });
  assert.ok(condition, detail ? `${name}: ${detail}` : name);
}

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
function openHost(profile = userData) {
  const database = new OpenBotDatabase(profile);
  const store = new AgentStore(profile, home, database);
  const mailbox = new MailboxStore(profile, store.sharedRoot, store.database);
  const agents = new AgentService({
    store,
    mailbox,
    browser,
    preferredProvider: "codex",
    passwordVault: {
      connected: () => true,
      loginsFor: (origin) => {
        assert.equal(origin, VAULT_ORIGIN);
        return Effect.succeed([
          { id: VAULT_LOGIN, title: "Routine", username: "routine@example.test", hasOneTimePassword: true },
        ]);
      },
      secretFor: (id, origin, kind) => {
        assert.equal(id, VAULT_LOGIN);
        assert.equal(origin, VAULT_ORIGIN);
        return Effect.succeed(kind === "password" ? PASSWORD : CODE);
      },
    },
    offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
    computerUseMcpServer: () => ({
      id: COMPUTER_USE_MCP_SERVER_ID,
      name: COMPUTER_USE_MCP_SERVER_NAME,
      transport: "stdio",
      enabled: true,
      command: fakeCodex,
      args: [],
      env: [],
      envPassthrough: [],
      workingDirectory: "",
      url: "",
      headers: [],
    }),
  });
  agents.on("event", (event: AgentEvent) => {
    if (event.type === "browser-takeover-requested") takeoverRequests += 1;
    if (event.type === "thread-turn-completed" && event.routine) routineNotices.push(event);
    if (event.type === "approval") reviewRequests.push(event);
  });
  return { database, store, mailbox, agents };
}
const routineNotices: Extract<AgentEvent, { type: "thread-turn-completed" }>[] = [];
const reviewRequests: Extract<AgentEvent, { type: "approval" }>[] = [];
let { database, store, mailbox, agents } = openHost();
let connection: DatabaseSync | null = null;
const sqlite = () => {
  connection ??= new DatabaseSync(database.path);
  return connection;
};
function closeReader() {
  connection?.close();
  connection = null;
}

function usageOf(turnId: string): { sessionId: string; input: number } | null {
  const rows = sqlite()
    .prepare("SELECT session_id, tokens_json FROM agent_usage_records WHERE turn_id = ?")
    .all(turnId)
    .map((row) => ({
      sessionId: String(row.session_id),
      tokens: decodeUsageTokens(JSON.parse(String(row.tokens_json))),
    }));
  const first = rows[0];
  if (!first) return null;
  const input = rows.reduce(
    (sum, row) =>
      sum + (row.tokens.uncachedInput ?? 0) + (row.tokens.cachedInput ?? 0) + (row.tokens.cacheCreation ?? 0),
    0,
  );
  return { sessionId: first.sessionId, input };
}

function activeSessions(threadId: string): string[] {
  return sqlite()
    .prepare("SELECT external_session_id FROM projection_provider_sessions WHERE thread_id = ? AND state = 'active'")
    .all(threadId)
    .map((row) => String(row.external_session_id));
}

async function settled(deliveryId: string, label: string, timeoutMs?: number) {
  const status = await waitFor(
    label,
    () => {
      const value = mailbox.getDelivery(deliveryId)?.delivery.status;
      return value === "completed" || value === "failed" || value === "interrupted" ? value : null;
    },
    timeoutMs,
  );
  assert.equal(status, "completed", `${label}: ${mailbox.getDelivery(deliveryId)?.delivery.error ?? status}`);
}

async function send(agentId: string, text: string, label: string, timeoutMs?: number) {
  const receipt = await runCauseEffect(agents.sendMessage({ agentId, text }));
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, `${label}: no delivery`);
  await settled(deliveryId, label, timeoutMs);
}

function routineThread(agentId: string, routineId: string, mark: string) {
  const tasks = agents.listTasks(agentId).tasks.filter((task) => task.routineId === routineId);
  assert.equal(tasks.length, 1, `routine ${routineId}: ${tasks.length} threads`);
  const [task] = tasks;
  assert.ok(task);
  const answers = agents
    .readTask(agentId, task.id)
    .messages.map((message) => message.text)
    .filter((text) => text.startsWith(mark));
  return { routine: routineId, taskId: task.id, threadId: task.threadId, title: task.title, answers };
}

function turnEntry(name: string, entry: LogEntry): TurnReport {
  assert.ok(entry.turnId);
  const usage = usageOf(entry.turnId);
  assert.ok(usage, `${name}: no usage records`);
  const start = entry.text?.indexOf(HANDOFF_START) ?? -1;
  const end = entry.text?.indexOf(CURRENT_MESSAGE_SEPARATOR, start) ?? -1;
  if (start >= 0) assert.ok(end > start, `${name}: missing end of handoff`);
  const result: TurnReport = {
    name,
    threadId: entry.threadId,
    turnId: entry.turnId,
    inputCharacters: entry.characters ?? 0,
    handoffCharacters: start < 0 ? 0 : end - start,
    recordedInputTokens: usage.input,
    sessionId: usage.sessionId,
  };
  report.turns.push(result);
  return result;
}

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Routines",
      description: "Checks routine sessions.",
      avatarSeed: "routines",
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  const chatThread = await waitFor(
    "the agent's own thread",
    () => store.list().find((a) => a.id === agent.id)?.threadId,
  );
  await waitFor("the first chat turn to end", () =>
    agents
      .listQueue(agent.id)
      .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status)),
  );
  for (let index = 1; index <= 4; index += 1) {
    const filler = `History message ${index}. ${"The quarterly numbers look stable this week. ".repeat(1_000)}`;
    await send(agent.id, filler.slice(0, HISTORY_CHARACTERS), `history message ${index}`);
  }
  const [mainBefore] = activeSessions(chatThread);
  assert.ok(mainBefore, "The chat has an active provider session.");
  const lastChatTurn = fakeEntries()
    .filter((entry) => entry.method === "turn/start" && entry.threadId === mainBefore)
    .at(-1);
  assert.ok(lastChatTurn);
  const chatTurn = turnEntry("last history turn", lastChatTurn);
  pass("The chat session holds about 45,000 tokens", chatTurn.recordedInputTokens >= 45_000);

  const routine = agents.createRoutine({
    agentId: agent.id,
    name: "Build check",
    instruction: `${ROUTINE_MARK}: check the build and report.`,
    active: false,
    timezone: "UTC",
    schedule: { kind: "daily", time: "09:00" },
    runIn: "thread",
  });
  const secondRoutine = agents.createRoutine({
    agentId: agent.id,
    name: "Docs check",
    instruction: `${SECOND_MARK}: check the docs and report.`,
    active: false,
    timezone: "UTC",
    schedule: { kind: "daily", time: "10:00" },
    runIn: "thread",
  });
  const buildTurns = () =>
    fakeEntries().filter(
      (item) => item.method === "turn/start" && item.text?.includes(ROUTINE_MARK) && !item.text.includes(SECOND_MARK),
    );
  const routineTurns: TurnReport[] = [];
  const branchUpdate = "The release branch is cedar.";
  for (const run of [1, 2]) {
    if (run === 2) {
      await send(agent.id, branchUpdate, "chat update between runs");
      await writeFile(fakeHold, "");
    }
    const queued = await runCauseEffect(agents.testRoutine({ agentId: agent.id, routineId: routine.id }));
    assert.ok(queued.deliveryId, `routine run ${run}: no delivery`);
    const runDeliveryId = queued.deliveryId;
    if (run === 2) {
      await waitFor("the held routine run", () =>
        fakeEntries().some((item) => item.method === "turn/held" && item.turnId === buildTurns()[1]?.turnId),
      );
      await send(agent.id, "Are you there?", "chat turn while a routine runs", 10_000);
      const other = await runCauseEffect(agents.testRoutine({ agentId: agent.id, routineId: secondRoutine.id }));
      assert.ok(other.deliveryId, "second routine: no delivery");
      await settled(other.deliveryId, "second routine run while the first runs", 10_000);
      report.whileHeld = {
        chatTurn: "completed",
        secondRoutineRun: "completed",
        heldRunStatus: mailbox.getDelivery(runDeliveryId)?.delivery.status ?? "missing",
      };
      pass("The held routine run still runs", report.whileHeld.heldRunStatus === "running");
      await waitFor("the second worker to archive while the first is running", () =>
        agents.listTasks(agent.id).tasks.some((task) => task.routineId === secondRoutine.id && task.state === "closed"),
      );
      const tasks = agents.listTasks(agent.id).tasks;
      pass(
        "Two routines archive independently",
        tasks.find((task) => task.routineId === secondRoutine.id)?.state === "closed" &&
          tasks.find((task) => task.routineId === routine.id)?.state === "running",
      );
      await rm(fakeHold);
    }
    await settled(runDeliveryId, `routine run ${run}`);
    const entry = await waitFor(`routine run ${run} turn`, () => buildTurns().at(run - 1));
    await waitFor(
      `routine run ${run} worker to close`,
      () => agents.listTasks(agent.id).tasks.find((task) => task.routineId === routine.id)?.state === "closed",
    );
    routineTurns.push(turnEntry(`routine run ${run}`, entry));
  }
  const buildThread = routineThread(agent.id, routine.id, "Routine report");
  const docsThread = routineThread(agent.id, secondRoutine.id, "Second routine report");
  report.routineThreads = [buildThread, docsThread];

  const entries = fakeEntries();
  report.threadStarts = entries
    .filter((entry) => entry.method === "thread/start")
    .map(({ text: _text, ...rest }) => rest);
  report.closedThreads = entries
    .filter((entry) => entry.method === "thread/unsubscribe")
    .map((entry) => entry.threadId);
  report.archivedThreads = entries.filter((entry) => entry.method === "thread/archive").map((entry) => entry.threadId);
  const routineStarts = report.threadStarts.filter((entry) => entry.threadId !== mainBefore);
  const toolResults = entries.filter((entry) => entry.method === "tool-result");
  const results = toolResults.filter((entry) => entry.tool !== "await_event");
  const waitResults = toolResults.filter((entry) => entry.tool === "await_event");
  report.waitInRoutineThread = waitResults.map((entry) => entry.result ?? entry.error ?? null);
  pass(
    "A run in a routine thread can open a wait",
    waitResults.length === 1 &&
      waitResults[0]?.result?.success === true &&
      waitResults[0].turnId ===
        entries.find((entry) => entry.method === "turn/start" && entry.text?.includes(SECOND_MARK))?.turnId,
  );
  pass(
    "Routine Vault tool calls succeed",
    results.length === 12 && results.every((entry) => entry.result?.success && !entry.error),
  );
  pass(
    "Each routine fills its saved password and authenticator code, also together in one form",
    fills.join() === "password,authenticator,password+code,password,authenticator,password+code",
  );
  const listed = results.filter((entry) => entry.tool === "openbot_browser.list_logins");
  pass(
    "Each routine can discover its saved login",
    listed.length === 2 &&
      listed.every((entry) => {
        const text = entry.result?.contentItems[0]?.text ?? "";
        return text.includes(VAULT_LOGIN) && text.includes("routine@example.test") && text.includes('"connected":true');
      }),
  );
  pass("Saved logins need no user takeover", takeoverRequests === 0);
  pass(
    "Routine browser tabs belong to the routine thread",
    tab?.ownerThreadId === buildThread.threadId && tab.ownerAgentId === agent.id,
  );
  pass(
    "Secrets stay outside provider input and tool results",
    [PASSWORD, CODE].every((value) => !JSON.stringify(entries).includes(value)),
  );
  const firstTurnText = (threadId: unknown) =>
    entries.find((entry) => entry.method === "turn/start" && entry.threadId === threadId)?.text ?? "";
  const routineRule = "In a routine run, first check saved logins with openbot_browser.list_logins";
  pass(
    "Routine sessions receive the saved-login rule",
    routineStarts.every(
      (entry) => firstTurnText(entry.threadId).includes(routineRule) && !entry.instructions?.includes(routineRule),
    ),
  );
  pass(
    "Discovered browser guidance reports only a sign-in that needs the user",
    results
      .filter((entry) => entry.tool === "tool_describe")
      .every((entry) => JSON.stringify(entry.result).includes("report a sign-in that needs the user, not a takeover")),
  );
  pass(
    "Routine guidance reports steps that need a person",
    routineStarts.every((entry) =>
      firstTurnText(entry.threadId).includes("do not call request_takeover or submit_secret without loginId"),
    ),
  );
  pass("Three runs of two routines start two sessions", routineStarts.length === 2);
  pass(
    "Each routine run gets Computer Use",
    routineStarts.every(
      (entry) =>
        entry.mcpServers?.includes(COMPUTER_USE_MCP_SERVER_NAME) &&
        entry.instructions?.includes(`Use ${COMPUTER_USE_MCP_SERVER_NAME} for every GUI task`),
    ),
  );
  pass(
    "Codex saves each routine session, so that a subagent can fork it",
    routineStarts.every((entry) => entry.ephemeral === false && entry.persistSession !== false),
  );
  pass(
    "The routine reuses its provider session across automatic archive and reopen",
    new Set(routineTurns.map((turn) => turn.threadId)).size === 1 &&
      activeSessions(buildThread.threadId).join() === routineTurns[0]?.threadId &&
      routineTurns.every((turn) => turn.threadId !== mainBefore),
  );
  pass(
    "The second routine has an independent session",
    activeSessions(docsThread.threadId).length === 1 &&
      activeSessions(docsThread.threadId)[0] !== routineTurns[0]?.threadId &&
      activeSessions(docsThread.threadId)[0] !== mainBefore,
  );
  pass(
    "Archiving a worker keeps the provider session available",
    routineTurns.every((turn) => !report.archivedThreads.includes(turn.threadId)),
  );
  pass(
    "The first routine request gets recent chat context without the full transcript",
    (routineTurns[0]?.recordedInputTokens ?? Infinity) <= ROUTINE_INPUT_LIMIT &&
      buildTurns()[0]?.text?.includes("History message 4.") === true &&
      !buildTurns()[0]?.text?.includes("History message 1."),
    routineTurns.map((turn) => turn.recordedInputTokens).join(", "),
  );
  pass(
    "Routine usage belongs to the routine session",
    routineTurns.every((turn) => turn.sessionId === database.activeProviderSession(buildThread.threadId, "codex")?.id),
  );
  pass(
    "The second run has the prior answer in its session and gets only the new source messages",
    buildTurns()[1]?.previousAnswer?.includes("Routine report 1") === true &&
      buildTurns()[1]?.text?.includes(branchUpdate) === true &&
      !buildTurns()[1]?.text?.includes("History message 4.") &&
      !buildTurns()[1]?.text?.includes("Routine report 1"),
  );
  const after = activeSessions(chatThread);
  report.mainSession = { before: mainBefore, after: after.join(",") };
  pass("The chat keeps its one provider session", after.length === 1 && after[0] === mainBefore);

  const conversation = await runCauseEffect(agents.readConversation(agent.id));
  report.routineAnswersInChat = conversation.messages
    .map((message) => message.text)
    .filter((text) => text.startsWith("Routine report") || text.startsWith("Second routine report"));
  pass("No routine answer shows in the chat", report.routineAnswersInChat.length === 0);
  const runStatuses = () =>
    [routine, secondRoutine].flatMap((item) =>
      agents.listRoutineRuns({ agentId: agent.id, routineId: item.id }).map((run) => run.status),
    );
  report.runStatuses = await waitFor("the routine runs to succeed", () => {
    const statuses = runStatuses();
    return statuses.length === 3 && statuses.every((status) => status === "succeeded") ? statuses : null;
  }).catch(() => runStatuses());
  pass(
    "Each routine run in a routine thread succeeds",
    report.runStatuses.every((status) => status === "succeeded"),
  );
  report.runMarkersInChat = (await runCauseEffect(agents.readConversation(agent.id))).messages.flatMap((message) => {
    const event = parseRoutineRunConversationEventItemType(message.itemType);
    return event ? [event.status] : [];
  });
  pass(
    "The chat shows each routine run as a marker",
    report.runMarkersInChat.filter((status) => status === "succeeded").length === 3,
  );
  pass(
    "Both runs of a routine answer in its one thread",
    buildThread.answers.length === 2 && buildThread.title === "Build check",
  );
  pass(
    "Each routine has its own thread",
    docsThread.answers.length === 1 &&
      docsThread.threadId !== buildThread.threadId &&
      docsThread.title === "Docs check",
  );
  const nextChatTurn = fakeEntries().find(
    (entry) => entry.method === "turn/start" && entry.threadId === mainBefore && entry.text?.includes(branchUpdate),
  );
  pass("The next chat turn reads the earlier run", nextChatTurn?.text?.includes("Routine report 1") === true);

  await send(agent.id, "What did the routine find?", "chat turn after the routines");
  const next = fakeEntries()
    .filter((entry) => entry.method === "turn/start" && entry.threadId === mainBefore)
    .at(-1);
  assert.ok(next?.text);
  const answers = ["Routine report 2", "Second routine report"].filter((answer) => next.text?.includes(answer));
  report.digestInNextTurn = { marker: next.text.includes("routine run in its own session"), answers };
  pass("The next chat turn reads the later routine answers", report.digestInNextTurn.marker && answers.length === 2);
  pass(
    "The chat did not resume or restart its session",
    !fakeEntries().some((entry) => entry.method === "thread/resume" && entry.threadId === mainBefore) &&
      report.threadStarts.filter((entry) => entry.threadId === mainBefore).length === 1,
  );

  const subagentRoutine = agents.createRoutine({
    agentId: agent.id,
    name: "Subagent check",
    instruction: `${SUBAGENT_MARK}: start a subagent and report.`,
    active: false,
    timezone: "UTC",
    schedule: { kind: "daily", time: "12:00" },
    runIn: "thread",
  });
  const subagentRun = await runCauseEffect(agents.testRoutine({ agentId: agent.id, routineId: subagentRoutine.id }));
  assert.ok(subagentRun.deliveryId, "subagent routine: no delivery");
  await settled(subagentRun.deliveryId, "subagent routine run");
  const subagentTurn = await waitFor("the subagent routine turn", () =>
    fakeEntries().find((item) => item.method === "turn/start" && item.text?.includes(SUBAGENT_MARK)),
  );

  const chatRoutine = agents.createRoutine({
    agentId: agent.id,
    name: "Chat check",
    instruction: `${CARD_MARK}: check the chat and report.`,
    active: false,
    timezone: "UTC",
    schedule: { kind: "daily", time: "11:00" },
  });
  await writeFile(fakeHold, "");
  const chatRun = await runCauseEffect(agents.testRoutine({ agentId: agent.id, routineId: chatRoutine.id }));
  assert.ok(chatRun.deliveryId, "chat routine: no delivery");
  const chatRunDeliveryId = chatRun.deliveryId;
  await waitFor("the background card run", () => mailbox.getDelivery(chatRunDeliveryId)?.delivery.status === "running");
  const cardMessages = async () =>
    (await runCauseEffect(agents.readConversation(agent.id))).messages.filter(
      (message) => message.id === routineCardMessageId(chatRun.id),
    );
  pass("The active card appears once", (await cardMessages()).length === 1);
  const phoneRows = async () =>
    groupActivityRows(
      groupRoutineRunMarkers(projectChatMessages((await runCauseEffect(agents.readConversation(agent.id))).messages)),
    );
  pass(
    "Mobile keeps the active run outside grouped activity",
    (await phoneRows()).some(
      (row) => row.kind === "routine" && row.card?.runId === chatRun.id && row.event === "running",
    ),
  );
  await send(agent.id, "Can I keep talking here?", "chat reply with a default routine still running");
  pass(
    "A default routine does not block the main chat",
    mailbox.getDelivery(chatRunDeliveryId)?.delivery.status === "running",
  );
  await rm(fakeHold);
  await settled(chatRunDeliveryId, "chat routine run");
  const chatRunStatus = await waitFor("the chat routine run to end", () => {
    const status = agents.listRoutineRuns({ agentId: agent.id, routineId: chatRoutine.id })[0]?.status;
    return status && status !== "running" && status !== "queued" ? status : null;
  });
  const finalCards = await cardMessages();
  pass(
    "The same card shows the completed run",
    finalCards.length === 1 &&
      parseRoutineRunConversationEventItemType(finalCards[0]?.itemType)?.status === "succeeded",
  );
  report.chatRoutine = {
    threads: agents.listTasks(agent.id).tasks.filter((task) => task.routineId === chatRoutine.id).length,
    answersInChat: (await runCauseEffect(agents.readConversation(agent.id))).messages.filter(
      (message) => message.id === routineReportMessageId(chatRun.id) && message.text === "Card result: 42.",
    ).length,
    runStatus: chatRunStatus,
  };
  report.subagentRunArchived = fakeEntries().some(
    (item) => item.method === "thread/archive" && item.threadId === subagentTurn.threadId,
  );
  pass("A routine session whose subagent still works is not archived", !report.subagentRunArchived);
  pass(
    "The background run reports once in the main chat",
    report.chatRoutine.threads === 1 && report.chatRoutine.answersInChat === 1 && chatRunStatus === "succeeded",
  );
  const ref = { agentId: agent.id, routineId: chatRoutine.id };
  const mainMessages = async () => (await runCauseEffect(agents.readConversation(agent.id))).messages;
  const workerFor = (routineId: string) => {
    const task = agents.listTasks(agent.id).tasks.find((item) => item.routineId === routineId);
    assert.ok(task);
    return task;
  };
  const workerUnread = (routineId: string) => {
    const task = workerFor(routineId);
    return agents.listTaskReads(agent.id, "routine-reader").find((read) => read.taskId === task.id)?.unreadCount;
  };
  const served = (await mainMessages()).find((message) => message.id === routineReportMessageId(chatRun.id));
  pass("A late answer refers to the correct card", served?.replyToMessageId === routineCardMessageId(chatRun.id));
  const phone = await phoneRows();
  pass(
    "Mobile shows the completed card and one answer",
    phone.some(
      (row) =>
        row.kind === "routine" &&
        row.card?.runId === chatRun.id &&
        row.event === "succeeded" &&
        row.id === served?.replyToMessageId,
    ) && phone.filter((row) => row.kind === "message" && row.id === served?.id).length === 1,
  );
  const details = routineRunDetails(agents.readTask(agent.id, workerFor(chatRoutine.id).id).messages, chatRun.id);
  pass(
    "Expanding a card shows its task without repeating the delivered report",
    details?.instruction.includes(CARD_MARK) === true && details.answer === undefined,
  );
  pass(
    "Expanding a thread-only card shows the report",
    routineRunDetails(
      agents.readTask(agent.id, buildThread.taskId).messages,
      agents.listRoutineRuns({ agentId: agent.id, routineId: routine.id }).find((run) => run.status === "succeeded")
        ?.id ?? "",
    )?.answer?.includes("Routine report") === true,
  );
  pass(
    "An unopened worker is archived when it finishes and has no unread entry",
    workerFor(chatRoutine.id).state === "closed" && workerUnread(chatRoutine.id) === undefined,
  );
  const listedThreads = (reader: string) =>
    agents
      .tasksForReader(agents.listTasks(agent.id), reader)
      .tasks.filter(isAgentTaskListed)
      .map((task) => task.id);
  const workerId = workerFor(chatRoutine.id).id;
  const worker = { agentId: agent.id, taskId: workerId };
  pass("Threads from a host without visibility data stay accessible", isAgentTaskListed(workerFor(chatRoutine.id)));
  const preview = agents.readTask(agent.id, workerId, "background", "routine-reader");
  const lastMessage = preview.messages.at(-1);
  assert.ok(lastMessage);
  agents.markTaskRead({ ...worker, throughMessageId: lastMessage.id }, "routine-reader");
  pass(
    "A card preview and a read receipt leave the thread hidden",
    !listedThreads("routine-reader").includes(workerId) && workerFor(chatRoutine.id).state === "closed",
  );
  agents.reopenTask(worker);
  agents.readTask(agent.id, workerId, "chat", "routine-reader");
  agents.readTask(agent.id, workerId, "chat", "routine-reader");
  pass(
    "Opening a finished card restores the same history",
    workerFor(chatRoutine.id).state !== "closed" &&
      agents.readTask(agent.id, workerId).messages.some((message) => message.id === lastMessage.id) &&
      workerUnread(chatRoutine.id) === 0,
  );
  pass(
    "Opening a routine thread lists only that thread for its reader",
    listedThreads("routine-reader").includes(workerId) &&
      !listedThreads("routine-reader").includes(buildThread.taskId) &&
      !listedThreads("other-reader").includes(workerId),
  );
  agents.adoptConversationReads("routine-reader", "new-member");
  agents.adoptConversationReads("routine-reader", "new-member");
  pass(
    "A local reader keeps opened threads after joining the server",
    listedThreads("new-member").includes(workerId) &&
      !listedThreads("new-member").includes(buildThread.taskId) &&
      !listedThreads("other-reader").includes(workerId),
  );
  await runCauseEffect(agents.closeTask(worker));
  const archive = agents.listArchivedTasks({ agentId: agent.id, before: null });
  const archivedFor = (reader: string) =>
    agents.tasksForReader(archive, reader).tasks.some((task) => task.id === workerId && isAgentTaskListed(task));
  pass(
    "The archive lists the routine only for its reader",
    archivedFor("routine-reader") && !archivedFor("other-reader"),
  );
  agents.reopenTask(worker);
  pass(
    "Restoring the thread keeps each member's visibility",
    listedThreads("routine-reader").includes(workerId) && !listedThreads("other-reader").includes(workerId),
  );
  pass(
    "Thread badges include only visible threads and keep the old client list",
    agents.listTaskReads(agent.id, "routine-reader").some((read) => read.taskId === workerId) &&
      !agents.listTaskReads(agent.id, "other-reader").some((read) => read.taskId === workerId) &&
      agents.listTaskReads(agent.id, "other-reader", undefined, true).some((read) => read.taskId === workerId),
  );
  const noticeFor = (routineId: string) => routineNotices.find((notice) => notice.taskId === workerFor(routineId).id);
  const chatTarget = noticeFor(chatRoutine.id)?.turn.routineReport;
  pass(
    "The report notification opens the chat",
    chatTarget?.threadId === store.get(agent.id)?.threadId && chatTarget?.taskId === null,
  );
  pass(
    "An explicit thread keeps its own notification",
    !!noticeFor(routine.id) && !noticeFor(routine.id)?.turn.routineReport,
  );
  const runStatus = (routineId: string, runId: string) =>
    agents.listRoutineRuns({ agentId: agent.id, routineId }).find((run) => run.id === runId)?.status;
  await writeFile(fakeHold, "");
  const held = await runCauseEffect(agents.testRoutine(ref));
  pass(
    "A later run keeps the same thread visible only to its reader",
    workerFor(ref.routineId).id === workerId &&
      listedThreads("routine-reader").includes(workerId) &&
      !listedThreads("other-reader").includes(workerId),
  );
  const heldDelivery = held.deliveryId;
  assert.ok(heldDelivery);
  const heldTurn = await waitFor(
    "a second run in the same worker",
    () => mailbox.getDelivery(heldDelivery)?.delivery.turnId,
  );
  await runCauseEffect(agents.stopRoutineRun({ ...ref, runId: chatRun.id }));
  pass(
    "Stop on an old card leaves the current run active",
    mailbox.getDelivery(heldDelivery)?.delivery.status === "running",
  );
  const queued = await runCauseEffect(agents.testRoutine(ref));
  const activeCards = (taskId: string) =>
    agents.tasksForReader(agents.listTasks(agent.id), "other-reader").tasks.find((task) => task.id === taskId)
      ?.activeRoutineCards ?? [];
  pass(
    "A new client can pin both the running and the queued card without loading older messages",
    activeCards(workerId).some(
      (card) => card.runId === held.id && card.status === "running" && card.sourceThreadId === null,
    ) &&
      activeCards(workerId).some(
        (card) => card.runId === queued.id && card.status === "queued" && card.sourceThreadId === null,
      ),
  );
  await runCauseEffect(agents.stopRoutineRun({ ...ref, runId: queued.id }));
  pass(
    "Stop on the queued card leaves its running neighbor active",
    runStatus(ref.routineId, queued.id) === "cancelled" &&
      mailbox.getDelivery(heldDelivery)?.delivery.status === "running",
  );
  await runCauseEffect(agents.stopRoutineRun({ ...ref, runId: held.id }));
  await waitFor("the worker to stop", () => mailbox.getDelivery(heldDelivery)?.delivery.status === "interrupted");
  pass("Closing both runs clears both pins", activeCards(workerId).length === 0);
  pass("A stopped worker stays open after a visit", workerFor(chatRoutine.id).state !== "closed");
  await rm(fakeHold);
  const stoppedCards = (await mainMessages()).filter((message) => message.id === routineCardMessageId(held.id));
  pass(
    "Stop reaches just the selected run and the card shows it",
    fakeEntries().some((entry) => entry.method === "turn/interrupt" && entry.turnId === heldTurn) &&
      stoppedCards.length === 1 &&
      parseRoutineRunConversationEventItemType(stoppedCards[0]?.itemType)?.status === "cancelled",
  );
  pass(
    "A stopped run returns no report",
    !(await mainMessages()).some((message) => message.id === routineReportMessageId(held.id)),
  );
  await writeFile(fakeHold, "");
  const refusing = await runCauseEffect(agents.testRoutine(ref));
  assert.ok(refusing.deliveryId);
  const refusingId = refusing.deliveryId;
  const refusingTurn = await waitFor("a provider turn to stop", () => mailbox.getDelivery(refusingId)?.delivery.turnId);
  await writeFile(fakeInterruptFailure, "");
  await runCauseEffect(agents.stopRoutineRun({ ...ref, runId: refusing.id }));
  await rm(fakeInterruptFailure);
  pass(
    "A provider error cannot leave a stopped run active",
    fakeEntries().some((entry) => entry.method === "interrupt/rejected" && entry.turnId === refusingTurn) &&
      runStatus(ref.routineId, refusing.id) === "cancelled" &&
      activeCards(workerId).length === 0,
  );
  await rm(fakeHold);
  await settled(refusingId, "a late answer after an interrupt failed");
  pass(
    "A late provider reply cannot reopen a stopped card or send a report",
    runStatus(ref.routineId, refusing.id) === "cancelled" &&
      !(await mainMessages()).some((message) => message.id === routineReportMessageId(refusing.id)),
  );
  await writeFile(fakeHold, "");
  const neighbor = await runCauseEffect(agents.testRoutine(ref));
  const neighborId = neighbor.deliveryId;
  assert.ok(neighborId);
  const neighborTurn = await waitFor("a live neighbor", () => mailbox.getDelivery(neighborId)?.delivery.turnId);
  const orphan = await runCauseEffect(agents.testRoutine(ref));
  assert.ok(orphan.deliveryId);
  await runCauseEffect(mailbox.markStarting(orphan.deliveryId));
  await runCauseEffect(mailbox.markRunning(orphan.deliveryId, "missing-provider-turn"));
  await runCauseEffect(agents.stopRoutineRun({ ...ref, runId: orphan.id }));
  pass(
    "Stopping an orphan ends its delivery and leaves the live provider turn alone",
    runStatus(ref.routineId, orphan.id) === "cancelled" &&
      mailbox.getDelivery(orphan.deliveryId)?.delivery.status === "interrupted" &&
      mailbox.getDelivery(neighborId)?.delivery.status === "running" &&
      agents.readTask(agent.id, workerId).activeTurnId === neighborTurn,
  );
  await rm(fakeHold);
  await settled(neighborId, "the live neighbor of an orphan");

  const side = await runCauseEffect(agents.startTask({ agentId: agent.id, text: "The project color is amber." }));
  pass(
    "A normal thread is listed immediately for both members",
    listedThreads("routine-reader").includes(side.id) && listedThreads("other-reader").includes(side.id),
  );
  const sideMessages = () => agents.readTask(agent.id, side.id).messages;
  await waitFor("the first side reply", () =>
    sideMessages().some((message) => message.author === "assistant" && message.status === "completed"),
  );
  const sideRoutine = agents.createRoutine(
    {
      agentId: agent.id,
      name: "Color check",
      instruction: `${SIDE_MARK}: check the project color.`,
      active: false,
      timezone: "UTC",
      schedule: { kind: "daily", time: "16:00" },
    },
    { sideThreadId: side.threadId },
  );
  const sideRef = { agentId: agent.id, routineId: sideRoutine.id };
  await writeFile(fakeHold, "");
  const firstSideRun = await runCauseEffect(agents.testRoutine(sideRef));
  assert.ok(firstSideRun.deliveryId);
  const firstSideDelivery = firstSideRun.deliveryId;
  await waitFor(
    "a running worker before cancellation",
    () => mailbox.getDelivery(firstSideDelivery)?.delivery.status === "running",
  );
  const sideWorkerId = workerFor(sideRoutine.id).id;
  pass(
    "The active card points only to its source thread",
    activeCards(sideWorkerId).some((card) => card.runId === firstSideRun.id && card.sourceThreadId === side.threadId),
  );
  const nextSideRun = await runCauseEffect(agents.testRoutine(sideRef));
  await runCauseEffect(agents.stopRoutineRun({ ...sideRef, runId: nextSideRun.id }));
  pass(
    "Cancelling a queued run cannot archive a thread with another live run",
    workerFor(sideRoutine.id).state === "running" && runStatus(sideRoutine.id, nextSideRun.id) === "cancelled",
  );
  await runCauseEffect(agents.stopRoutineRun({ ...sideRef, runId: firstSideRun.id }));
  await waitFor("the interrupted worker to archive", () => workerFor(sideRoutine.id).state === "closed");
  pass("Stopping the last run archives an unopened thread", runStatus(sideRoutine.id, firstSideRun.id) === "cancelled");
  const sideRun = await runCauseEffect(agents.testRoutine(sideRef));
  const sideDelivery = sideRun.deliveryId;
  assert.ok(sideDelivery);
  const workerTurnId = await waitFor(
    "the side routine to start",
    () => mailbox.getDelivery(sideDelivery)?.delivery.turnId,
  );
  pass(
    "A new run reopens the same worker after a stop",
    workerFor(sideRoutine.id).id === sideWorkerId && workerFor(sideRoutine.id).state !== "closed",
  );
  const workerPrompt = fakeEntries().find(
    (entry) => entry.turnId === workerTurnId && entry.method === "turn/start",
  )?.text;
  pass(
    "After a stop the next run refreshes context from the source thread only",
    !!workerPrompt?.includes("The project color is amber.") && !workerPrompt.includes("Can I keep talking here?"),
  );
  const sendSide = async (text: string) => {
    const sent = await runCauseEffect(agents.sendMessage({ agentId: agent.id, taskId: side.id, text }));
    const delivery = sent.deliveries[0]?.id;
    assert.ok(delivery);
    await settled(delivery, text);
  };
  await sendSide("Keep this side thread open.");
  pass("The source thread stays available", mailbox.getDelivery(sideDelivery)?.delivery.status === "running");
  await rm(fakeHold);
  await settled(sideDelivery, "side routine");
  await waitFor("the side report", () => runStatus(sideRoutine.id, sideRun.id) === "succeeded");
  const related = new Set([routineCardMessageId(sideRun.id), routineReportMessageId(sideRun.id)]);
  pass(
    "Only the source thread gets the card and the result",
    sideMessages().filter((message) => related.has(message.id)).length === 2 &&
      !(await mainMessages()).some((message) => related.has(message.id)),
  );
  const sideTarget = routineNotices.find((notice) => notice.turn.turnId === workerTurnId)?.turn.routineReport;
  pass(
    "A side report notification opens the source thread",
    sideTarget?.threadId === side.threadId && sideTarget.taskId === side.id,
  );
  await sendSide("Which color did you find?");
  const lastInput = fakeEntries()
    .filter((entry) => entry.method === "turn/start")
    .at(-1)?.text;
  pass("The next reply in the source thread remembers the answer", !!lastInput?.includes("The side result is amber."));
  const testFromChat = async (routineId: string, fromSide: boolean) => {
    const list = () => agents.listRoutineRuns({ agentId: agent.id, routineId });
    const earlier = new Set(list().map((run) => run.id));
    const text = `RUN-FROM-HERE <${routineId}>`;
    if (fromSide) await sendSide(text);
    else await send(agent.id, text, "test the side routine in the main chat");
    const run = await waitFor("the manual test to finish", () =>
      list().find((entry) => !earlier.has(entry.id) && entry.status === "succeeded"),
    );
    const ids = new Set([routineCardMessageId(run.id), routineReportMessageId(run.id)]);
    const inMain = (await mainMessages()).filter((message) => ids.has(message.id)).length;
    const inSide = sideMessages().filter((message) => ids.has(message.id)).length;
    pass(
      fromSide ? "A test in a side thread returns there" : "A test in the main chat returns there",
      fromSide ? inSide === 2 && inMain === 0 : inMain === 2 && inSide === 0,
    );
  };
  await testFromChat(chatRoutine.id, true);
  pass("A visit also protects later successful runs", workerFor(chatRoutine.id).state !== "closed");
  const sideWorker = workerFor(sideRoutine.id);
  pass(
    "The worker archives without closing the source thread",
    sideWorker.state === "closed" &&
      agents.listTasks(agent.id).tasks.some((task) => task.id === side.id && task.state !== "closed"),
  );
  await testFromChat(sideRoutine.id, false);
  pass(
    "The next run reuses the archived worker and archives it again",
    workerFor(sideRoutine.id).id === sideWorker.id && workerFor(sideRoutine.id).state === "closed",
  );
  const sideInput = { agentId: agent.id, taskId: side.id };
  await runCauseEffect(agents.closeTask(sideInput));
  const archivedRun = await runCauseEffect(agents.testRoutine(sideRef));
  assert.ok(archivedRun.deliveryId);
  await settled(archivedRun.deliveryId, "archived source");
  await waitFor("archived source completion", () => runStatus(sideRoutine.id, archivedRun.id) === "succeeded");
  agents.reopenTask(sideInput);
  pass(
    "Reopening an archived source shows the report in that thread",
    sideMessages().some((message) => message.id === routineReportMessageId(archivedRun.id)),
  );
  await writeFile(fakeHold, "");
  const orphaned = await runCauseEffect(agents.testRoutine(sideRef));
  const orphanDelivery = orphaned.deliveryId;
  assert.ok(orphanDelivery);
  await waitFor(
    "the worker before source deletion",
    () => mailbox.getDelivery(orphanDelivery)?.delivery.status === "running",
  );
  await runCauseEffect(agents.deleteTask(sideInput));
  await rm(fakeHold);
  await settled(orphanDelivery, "deleted source");
  await waitFor("completion after source deletion", () => runStatus(sideRoutine.id, orphaned.id) === "succeeded");
  pass(
    "Deleting a source does not send its reports to the main chat",
    !(await mainMessages()).some(
      (message) =>
        message.id === routineCardMessageId(orphaned.id) || message.id === routineReportMessageId(orphaned.id),
    ),
  );

  const quietRoutine = agents.createRoutine({
    agentId: agent.id,
    name: "Quiet check",
    instruction: `${QUIET_MARK}: say nothing if there is no change.`,
    active: false,
    timezone: "UTC",
    schedule: { kind: "daily", time: "17:00" },
  });
  await writeFile(fakeHold, "");
  const quietRun = await runCauseEffect(agents.testRoutine({ agentId: agent.id, routineId: quietRoutine.id }));
  assert.ok(quietRun.deliveryId);
  const quietDeliveryId = quietRun.deliveryId;
  await waitFor("the quiet run to start", () => mailbox.getDelivery(quietDeliveryId)?.delivery.status === "running");
  await runCauseEffect(agents.markConversationRead(agent.id, "quiet-reader", routineCardMessageId(quietRun.id)));
  await send(agent.id, "Check the next release date.", "a reply after the quiet card");
  const unreadAfterCard = () => agents.listConversationReads("quiet-reader")[agent.id]?.unreadCount;
  assert.equal(unreadAfterCard(), 1);
  await rm(fakeHold);
  await settled(quietRun.deliveryId, "quiet routine");
  await waitFor("quiet completion", () => runStatus(quietRoutine.id, quietRun.id) === "succeeded");
  pass("Removing a quiet card keeps a later reply unread", unreadAfterCard() === 1);
  pass(
    "A quiet run stays in History and leaves no card or answer",
    !(await mainMessages()).some(
      (message) =>
        message.id === routineCardMessageId(quietRun.id) || message.id === routineReportMessageId(quietRun.id),
    ),
  );
  pass(
    "Quiet runs archive their workers without an unread entry",
    workerFor(quietRoutine.id).state === "closed" && workerUnread(quietRoutine.id) === undefined,
  );
  pass("A quiet run sends no reply notification", noticeFor(quietRoutine.id) === undefined);
  await writeFile(fakeHold, "");
  const overlap = await runCauseEffect(agents.testRoutine({ agentId: agent.id, routineId: quietRoutine.id }));
  const overlapId = overlap.deliveryId;
  assert.ok(overlapId);
  await waitFor("the next quiet run to start", () => mailbox.getDelivery(overlapId)?.delivery.status === "running");
  await writeFile(fakeStartHold, "");
  const starting = await runCauseEffect(
    agents.sendMessage({ agentId: agent.id, text: "Check the release date again." }),
  );
  const startingId = starting.deliveries[0]?.id;
  assert.ok(startingId);
  await waitFor("chat startup", () =>
    fakeEntries().some((entry) => entry.method === "turn/start-held" && entry.threadId === mainBefore),
  );
  await rm(fakeHold);
  await waitFor("quiet completion during startup", () => runStatus(quietRoutine.id, overlap.id) === "succeeded");
  await rm(fakeStartHold);
  await settled(startingId, "chat startup after a quiet routine");
  pass(
    "Chat startup does not restore a removed card",
    !(await mainMessages()).some((message) => message.id === routineCardMessageId(overlap.id)),
  );
  const workspace = store.get(agent.id)?.workspacePath;
  assert.ok(workspace);
  const reportPath = join(workspace, "report.csv");
  await writeFile(reportPath, "build,status\n42,green\n");
  const fileRoutine = agents.createRoutine({
    agentId: agent.id,
    name: "File check",
    instruction: `FILE-CHECK: <${reportPath}>`,
    active: false,
    timezone: "UTC",
    schedule: { kind: "daily", time: "15:00" },
  });
  await writeFile(fakeChatHold, "");
  const fileRun = await runCauseEffect(agents.testRoutine({ agentId: agent.id, routineId: fileRoutine.id }));
  assert.ok(fileRun.deliveryId);
  const fileWorker = workerFor(fileRoutine.id);
  agents.readTask(agent.id, fileWorker.id, "chat", "routine-reader");
  await rm(fakeChatHold);
  await settled(fileRun.deliveryId, "file routine");
  await waitFor("file completion", () => runStatus(fileRoutine.id, fileRun.id) === "succeeded");
  const returnedFile = (await mainMessages()).find((message) => message.id === routineReportMessageId(fileRun.id))
    ?.attachments?.[0];
  const workerFiles = agents.readTask(agent.id, fileWorker.id).messages;
  const workerFile = workerFiles.find((message) => message.author === "assistant" && !message.imageGeneration)
    ?.attachments?.[0];
  const generated = workerFiles.find((message) => message.imageGeneration);
  const shown = (await mainMessages()).find(
    (message) => message.id.startsWith(routineReportMessageId(fileRun.id)) && message.imageGeneration,
  );
  pass(
    "The copied picture is readable and only the report counts as unread",
    !!generated?.attachments?.length &&
      !!shown?.attachments?.length &&
      generated.attachments[0]?.id !== shown.attachments[0]?.id &&
      generated.itemType === ROUTINE_REPORTED_ANSWER_ITEM_TYPE &&
      workerUnread(fileRoutine.id) === 0,
  );
  assert.ok(workerFile && returnedFile, "The file must be available in the worker and the source chat");
  const storedFile = await runCauseEffect(mailbox.resolveAttachment(returnedFile.id));
  pass(
    "The report contains its own readable copy of the file",
    returnedFile.id !== workerFile.id &&
      !!storedFile &&
      readFileSync(storedFile.path, "utf8") === readFileSync(reportPath, "utf8"),
  );
  const review = agents.createRoutine({
    agentId: agent.id,
    name: "Review check",
    instruction: "REVIEW-CHECK: Ask before you run the command.",
    active: false,
    timezone: "UTC",
    schedule: { kind: "daily", time: "16:00" },
  });
  const reviewedRun = await runCauseEffect(agents.testRoutine({ agentId: agent.id, routineId: review.id }));
  const reviewedDelivery = reviewedRun.deliveryId;
  assert.ok(reviewedDelivery);
  const reviewThread = workerFor(review.id).threadId;
  const request = await waitFor("the worker approval", () =>
    reviewRequests.find((event) => event.approval.threadId === reviewThread),
  );
  await waitFor("the card to ask for review", () => runStatus(review.id, reviewedRun.id) === "needs-attention");
  pass("A pending approval keeps the worker open", workerFor(review.id).state !== "closed");
  agents.readTask(agent.id, workerFor(review.id).id, "chat", "other-reader");
  const pendingCard = (await mainMessages()).find((message) => message.id === routineCardMessageId(reviewedRun.id));
  pass(
    "The source shows the request while the worker holds the approval",
    parseRoutineRunConversationEventItemType(pendingCard?.itemType)?.status === "needs-attention",
  );
  await send(agent.id, "Can we talk before the review?", "a chat turn during an approval");
  pass("Chat does not answer a worker approval", runStatus(review.id, reviewedRun.id) === "needs-attention");
  await runCauseEffect(agents.respondToApproval({ requestId: request.approval.requestId, decision: "decline" }));
  await settled(reviewedDelivery, "the declined review");
  await waitFor("the review to end", () => runStatus(review.id, reviewedRun.id) === "succeeded");
  pass(
    "Another member's visit during a run keeps the thread open and private to that member's list",
    workerFor(review.id).state !== "closed" &&
      listedThreads("other-reader").includes(workerFor(review.id).id) &&
      !listedThreads("routine-reader").includes(workerFor(review.id).id),
  );
  pass(
    "A decision lets the same run finish",
    (await mainMessages()).some((message) => message.id === routineReportMessageId(reviewedRun.id)),
  );
  await writeFile(fakeHold, "");
  const deletedRun = await runCauseEffect(agents.testRoutine(ref));
  const deletedDelivery = deletedRun.deliveryId;
  assert.ok(deletedDelivery);
  await waitFor("the run before deletion", () => mailbox.getDelivery(deletedDelivery)?.delivery.status === "running");
  await runCauseEffect(agents.deleteRoutine(ref));
  await rm(fakeHold);
  await waitFor(
    "the deleted routine to stop",
    () => mailbox.getDelivery(deletedDelivery)?.delivery.status === "interrupted",
  );
  const afterDelete = await mainMessages();
  const deletedCard = afterDelete.find((message) => message.id === routineCardMessageId(deletedRun.id));
  pass(
    "Deleting a running routine ends the card without a report",
    parseRoutineRunConversationEventItemType(deletedCard?.itemType)?.status === "cancelled" &&
      !afterDelete.some((message) => message.id === routineReportMessageId(deletedRun.id)),
  );
  const failing = agents.createRoutine({
    agentId: agent.id,
    name: "Failed check",
    instruction: "ARCHIVE-FAILURE-CHECK",
    active: false,
    timezone: "UTC",
    schedule: { kind: "daily", time: "15:00" },
  });
  const failed = await runCauseEffect(agents.testRoutine({ agentId: agent.id, routineId: failing.id }));
  await waitFor("the failed card", () => runStatus(failing.id, failed.id) === "failed");
  pass(
    "A failed run archives the unvisited thread and keeps the failed card",
    workerFor(failing.id).state === "closed" &&
      (await mainMessages()).some(
        (message) =>
          message.id === routineCardMessageId(failed.id) &&
          parseRoutineRunConversationEventItemType(message.itemType)?.status === "failed",
      ),
  );
  const continuity = agents.createRoutine({
    agentId: agent.id,
    name: "Stock check",
    instruction: `${CARD_MARK}: check stock in the warehouse.`,
    active: false,
    timezone: "UTC",
    schedule: { kind: "daily", time: "15:30" },
  });
  const runStockCheck = async (label: string) => {
    const run = await runCauseEffect(agents.testRoutine({ agentId: agent.id, routineId: continuity.id }));
    assert.ok(run.deliveryId);
    await settled(run.deliveryId, label);
    await waitFor(label, () => runStatus(continuity.id, run.id) === "succeeded");
    const turnId = mailbox.getDelivery(run.deliveryId)?.delivery.turnId;
    const entry = fakeEntries().find((item) => item.method === "turn/start" && item.turnId === turnId);
    assert.ok(entry?.text);
    turnEntry(label, entry);
    return entry;
  };
  const sourceNote = "Check the east warehouse first.";
  await writeFile(fakeChatHold, "");
  const activeChat = await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: sourceNote }));
  const activeChatId = activeChat.deliveries[0]?.id;
  assert.ok(activeChatId);
  await waitFor(
    "the pending warehouse request",
    () => mailbox.getDelivery(activeChatId)?.delivery.status === "running",
  );
  const initial = await runStockCheck("first stock check");
  const stockThread = workerFor(continuity.id);
  pass(
    "The first run receives the user's request while the chat is still busy",
    !!initial.text?.includes(sourceNote) && mailbox.getDelivery(activeChatId)?.delivery.status === "running",
  );
  const unchanged = await runStockCheck("stock check with no new messages");
  pass(
    "With no chat changes the next run sees its own answer once in session history",
    unchanged.threadId === initial.threadId &&
      unchanged.previousAnswer === "Card result: 42." &&
      !unchanged.text?.includes(sourceNote) &&
      !unchanged.text?.includes("Card result: 42.") &&
      !unchanged.text?.includes(CURRENT_MESSAGE_SEPARATOR),
  );
  await rm(fakeChatHold);
  await settled(activeChatId, "set the warehouse");
  pass("The worker waits for the running helper", workerFor(subagentRoutine.id).state !== "closed");
  await runCauseEffect(agents.stop());
  closeReader();
  database.close();
  ({ database, store, mailbox, agents } = openHost());
  await runCauseEffect(agents.initialize());
  pass("Startup archives a worker after its helper has stopped", workerFor(subagentRoutine.id).state === "closed");
  const resumed = await runStockCheck("stock check after host restart");
  pass(
    "The host resumes the archived worker after a restart",
    resumed.threadId === initial.threadId &&
      resumed.previousAnswer === "Card result: 42." &&
      workerFor(continuity.id).id === stockThread.id &&
      fakeEntries().some((item) => item.method === "thread/resume" && item.threadId === initial.threadId),
  );
  const stockTask = { agentId: agent.id, taskId: stockThread.id };
  agents.reopenTask(stockTask);
  agents.readTask(agent.id, stockThread.id, "chat", "stock-reader");
  await writeFile(fakeHold, "");
  const activeRun = await runCauseEffect(agents.testRoutine({ agentId: agent.id, routineId: continuity.id }));
  const activeDeliveryId = activeRun.deliveryId;
  assert.ok(activeDeliveryId);
  const activeTurn = await waitFor(
    "the stock check before the user reply",
    () => mailbox.getDelivery(activeDeliveryId)?.delivery.turnId,
  );
  const followup = "Use pallet 37 for the next stock check.";
  await writeFile(fakeChatHold, "");
  const reply = await runCauseEffect(agents.sendMessage({ ...stockTask, text: followup }));
  const followupId = reply.deliveries[0]?.id;
  assert.ok(followupId);
  await assert.rejects(
    runCauseEffect(
      agents.steerQueuedMessage({ agentId: agent.id, deliveryId: followupId, expectedTurnId: activeTurn }),
    ),
    SteerUnsupportedError,
  );
  pass(
    "A reply in an active routine thread waits for its own turn",
    mailbox.getDelivery(followupId)?.delivery.status === "queued" &&
      mailbox.getDelivery(activeDeliveryId)?.delivery.status === "running",
  );
  await rm(fakeHold);
  await settled(activeDeliveryId, "stock check before the user reply");
  const userTurn = await waitFor("the reply to start", () => mailbox.getDelivery(followupId)?.delivery.turnId);
  const pending = await runCauseEffect(agents.testRoutine({ agentId: agent.id, routineId: continuity.id }));
  const pendingId = pending.deliveryId;
  assert.ok(pendingId);
  await assert.rejects(
    runCauseEffect(agents.steerQueuedMessage({ agentId: agent.id, deliveryId: pendingId, expectedTurnId: userTurn })),
    SteerUnsupportedError,
  );
  await runCauseEffect(agents.stopRoutineRun({ agentId: agent.id, routineId: continuity.id, runId: pending.id }));
  pass(
    "Stopping a queued routine cannot stop the user turn it tried to steer",
    mailbox.getDelivery(followupId)?.delivery.status === "running" &&
      mailbox.getDelivery(pendingId)?.delivery.status === "cancelled",
  );
  await rm(fakeChatHold);
  await settled(followupId, "reply in the routine thread");
  const replyTurn = fakeEntries().find(
    (item) => item.method === "turn/start" && item.turnId === mailbox.getDelivery(followupId)?.delivery.turnId,
  );
  pass(
    "A reply in the routine thread continues the same session without an extra report",
    replyTurn?.threadId === initial.threadId &&
      replyTurn.previousAnswer === "Card result: 42." &&
      !!replyTurn.text?.includes(followup) &&
      !replyTurn.text?.includes("Card result: 42."),
  );
  const afterReply = await runStockCheck("stock check after a user reply");
  pass(
    "The routine continues after the user reply",
    afterReply.threadId === initial.threadId && afterReply.previousAnswer === "Done.",
  );
  const change = "Include the west warehouse as well.";
  await send(agent.id, change, "update the warehouse list");
  await writeFile(fakeMissing, initial.threadId);
  const recovered = await runStockCheck("stock check after the provider loses the session");
  pass(
    "A missing provider session recovers the user reply, the last result and fresh chat context",
    recovered.threadId !== initial.threadId &&
      recovered.threadId !== mainBefore &&
      !!recovered.text?.includes(followup) &&
      !!recovered.text?.includes("Card result: 42.") &&
      !!recovered.text?.includes(change) &&
      fakeEntries().some((item) => item.method === "missing/thread/resume" && item.threadId === initial.threadId) &&
      activeSessions(stockThread.threadId).join() === recovered.threadId,
  );
  const continued = await runStockCheck("stock check in the replacement session");
  pass(
    "The next run reuses the replacement and leaves the main session alone",
    continued.threadId === recovered.threadId &&
      continued.previousAnswer === "Card result: 42." &&
      !continued.text?.includes(change) &&
      !continued.text?.includes(followup) &&
      activeSessions(chatThread).join() === mainBefore &&
      workerFor(continuity.id).state !== "closed",
  );
  await writeFile(fakeCompact, recovered.threadId);
  await runStockCheck("stock check during provider compaction");
  await rm(fakeCompact);
  const compacted = await runStockCheck("stock check after provider compaction");
  pass(
    "After compaction the routine refreshes the source context in the same session",
    compacted.threadId === recovered.threadId &&
      !!compacted.text?.includes(change) &&
      !compacted.text?.includes("Card result: 42."),
  );
  const updatedInstruction = `${CARD_MARK}: count only sealed boxes.`;
  agents.updateRoutine({ agentId: agent.id, routineId: continuity.id, instruction: updatedInstruction });
  const edited = await runStockCheck("stock check after editing the task");
  pass(
    "Editing the task keeps the session and sends only the current instruction",
    edited.threadId === recovered.threadId &&
      !!edited.text?.includes(updatedInstruction) &&
      !edited.text?.includes(continuity.instruction) &&
      !edited.text?.includes(change),
  );
  pass(
    "The source excerpts and routine history fit in 8,000 characters, including after recovery",
    report.turns.some((turn) => turn.handoffCharacters > 0) &&
      report.turns.every((turn) => turn.handoffCharacters <= 8_000),
    report.turns.map((turn) => turn.handoffCharacters).join(", "),
  );
  const overflow = (mode: "once" | "twice" | "output") =>
    agents.updateRoutine({
      agentId: agent.id,
      routineId: continuity.id,
      instruction: `${CARD_MARK}: check stock. SIMULATE-LIMIT-${mode}`,
    });
  const attempts = (mode: string) => fakeEntries().filter((entry) => entry.method === `overflow-${mode}`);
  overflow("once");
  const afterFull = await runStockCheck("Recovered after one context overflow");
  pass(
    "One overflow starts a new provider session in the same routine thread",
    attempts("once").length === 1 &&
      afterFull.threadId !== edited.threadId &&
      workerFor(continuity.id).id === stockThread.id,
  );
  pass(
    "The retry receives the source chat and previous routine answer",
    !!afterFull.text?.includes(change) && !!afterFull.text?.includes("Card result: 42."),
  );
  const failedRun = async (mode: "twice" | "output") => {
    overflow(mode);
    const run = await runCauseEffect(agents.testRoutine({ agentId: agent.id, routineId: continuity.id }));
    await waitFor(`limit failure ${mode}`, () => runStatus(continuity.id, run.id) === "failed");
    return attempts(mode).length;
  };
  const failedAttempts = await failedRun("twice");
  pass("A repeated overflow fails the run after one retry", failedAttempts === 2, String(failedAttempts));
  const producedAttempts = await failedRun("output");
  pass("A context overflow after output has no automatic replay", producedAttempts === 1, String(producedAttempts));
  agents.updateRoutine({ agentId: agent.id, routineId: continuity.id, instruction: updatedInstruction });
  const later = await runStockCheck("Later run after hard overflow");
  pass(
    "The following run can continue in the same routine thread",
    later.threadId !== afterFull.threadId &&
      workerFor(continuity.id).id === stockThread.id &&
      activeSessions(chatThread).join() === mainBefore,
  );
  const oldClient = agents.createRoutine(
    {
      agentId: agent.id,
      name: "Older client",
      instruction: "Confirm the release.",
      active: false,
      timezone: "UTC",
      schedule: { kind: "daily", time: "15:30" },
      runIn: "chat",
    },
    { legacyChat: true },
  );
  const oldRef = { agentId: agent.id, routineId: oldClient.id };
  agents.updateRoutine({ ...oldRef, name: "Renamed by the user" });
  const inChat = await runCauseEffect(agents.testRoutine(oldRef));
  assert.ok(inChat.deliveryId);
  await settled(inChat.deliveryId, "older client");
  pass(
    "An older client's chat setting survives an unrelated edit",
    mailbox.taskIdForDelivery(inChat.deliveryId) === null && agents.mainChatRoutineIds(agent.id).has(oldClient.id),
  );
  agents.updateRoutine({ ...oldRef, runIn: "chat" });
  const withReport = await runCauseEffect(agents.testRoutine(oldRef));
  assert.ok(withReport.deliveryId);
  await settled(withReport.deliveryId, "background run");
  await waitFor("the new run to finish", () => runStatus(oldClient.id, withReport.id) === "succeeded");
  pass(
    "The new chat option returns a report from a separate thread",
    !agents.mainChatRoutineIds(agent.id).has(oldClient.id) &&
      mailbox.taskIdForDelivery(withReport.deliveryId) === workerFor(oldClient.id).id &&
      (await mainMessages()).some((message) => message.id === routineReportMessageId(withReport.id)),
  );
  const legacyReceipt = sqlite()
    .prepare("UPDATE orchestration_command_receipts SET result_json = 'null' WHERE command_id = ?")
    .run(`agent-thread:${buildThread.threadId}`);
  assert.equal(legacyReceipt.changes, 1);
  const legacyArchive = agents.listArchivedTasks({ agentId: agent.id, before: null });
  pass(
    "A routine thread that predates hidden threads stays in the archive list",
    agents
      .tasksForReader(legacyArchive, "other-reader")
      .tasks.some((task) => task.id === buildThread.taskId && isAgentTaskListed(task)),
  );
  const legacyRun = await runCauseEffect(agents.testRoutine({ agentId: agent.id, routineId: routine.id }));
  assert.ok(legacyRun.deliveryId);
  await settled(legacyRun.deliveryId, "new run in an older thread");
  await waitFor("the older thread result", () => runStatus(routine.id, legacyRun.id) === "succeeded");
  pass(
    "An older thread remains visible and open after the next run",
    workerFor(routine.id).state !== "closed" && listedThreads("other-reader").includes(buildThread.taskId),
  );
  await writeFile(fakeHold, "");
  const recoveryRun = await runCauseEffect(agents.testRoutine({ agentId: agent.id, routineId: continuity.id }));
  const recoveryId = recoveryRun.deliveryId;
  assert.ok(recoveryId);
  const turnId = await waitFor("a run before the restart", () => mailbox.getDelivery(recoveryId)?.delivery.turnId);
  const recoveryTurn = fakeEntries().find((entry) => entry.method === "turn/start" && entry.turnId === turnId);
  assert.ok(recoveryTurn?.threadId);
  const recoveredText = "The provider completed this check while the host was away.";
  const profile = join(root, "recovery");
  mkdirSync(profile);
  sqlite()
    .prepare("VACUUM INTO ?")
    .run(join(profile, basename(database.path)));
  await runCauseEffect(agents.stop());
  closeReader();
  database.close();
  await rm(fakeHold);
  await writeFile(
    fakeHistory,
    JSON.stringify({
      threadId: recoveryTurn.threadId,
      turn: {
        id: turnId,
        status: "completed",
        items: [
          {
            type: "userMessage",
            id: `request-${turnId}`,
            clientId: recoveryId,
            content: [{ type: "text", text: "Check the build." }],
          },
          { type: "agentMessage", id: `message-${turnId}`, text: recoveredText, phase: "final_answer" },
        ],
      },
    }),
  );
  ({ database, store, mailbox, agents } = openHost(profile));
  await runCauseEffect(agents.initialize());
  await waitFor("the recovered routine to finish", () => runStatus(continuity.id, recoveryRun.id) === "succeeded");
  const recoveredReplies = async () =>
    (await mainMessages()).filter((message) => message.id === routineReportMessageId(recoveryRun.id));
  const recoveredAnswers = await recoveredReplies();
  pass(
    "The host returns one confirmed answer after a restart",
    recoveredAnswers.length === 1 && recoveredAnswers[0]?.text === recoveredText,
  );
  const historyReads = () => fakeEntries().filter((entry) => entry.method === "recovery/history").length;
  await waitFor("the worker history after recovery", () => historyReads() >= 2);
  const reportedOnce = () => {
    const messages = agents
      .readTask(agent.id, stockThread.id)
      .messages.filter((message) => message.turnId === turnId && message.author === "assistant");
    return messages.length === 1 && messages[0]?.itemType === ROUTINE_REPORTED_ANSWER_ITEM_TYPE;
  };
  pass("The recovered answer is read in the worker", reportedOnce());
  await runCauseEffect(agents.stop());
  closeReader();
  database.close();
  ({ database, store, mailbox, agents } = openHost(profile));
  await runCauseEffect(agents.initialize());
  await waitFor("the worker history after the next restart", () => historyReads() >= 3);
  pass(
    "Importing the same history preserves the answer and its read status",
    (await recoveredReplies()).length === 1 && reportedOnce(),
  );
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
