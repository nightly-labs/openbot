import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type ConversationMessage } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/task-report-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-task-report-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const TASK_ONLY = "Only an open task that a chat started with start_task can report to that chat.";

interface FakeCall {
  tool: "start_task" | "report_to_agent";
  arguments: { title?: string; brief?: string; kind?: string; text?: string };
  callId?: string;
}

const calls = (...items: FakeCall[]) => `<<CALLS${JSON.stringify(items)}CALLS>>`;
const taskCalls = (...items: FakeCall[]) => `<<TASK${JSON.stringify(items)}TASK>>`;
const startTask = (title: string, brief: string): FakeCall => ({ tool: "start_task", arguments: { title, brief } });
const reportToAgent = (kind: string, text: string, callId?: string): FakeCall => ({
  tool: "report_to_agent",
  arguments: { kind, text },
  ...(callId ? { callId } : {}),
});

const FAKE_CODEX = `#!/usr/bin/env node
const { appendFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
const waiting = new Map();
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const log = (entry) => appendFileSync(LOG, JSON.stringify(entry) + "\\n");
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const last = (text, pattern) => {
  const found = [...text.matchAll(pattern)];
  return found.length ? JSON.parse(found[found.length - 1][1]) : null;
};
const finish = (turn) => {
  const item = { type: "agentMessage", id: "message-" + turn.turnId, text: "All good.", phase: "final_answer" };
  write({ method: "item/completed", params: { threadId: turn.threadId, turnId: turn.turnId, item } });
  write({ method: "turn/completed", params: { threadId: turn.threadId, turn: { id: turn.turnId, status: "completed" } } });
};
const callNext = (turn) => {
  const call = turn.calls.shift();
  if (!call) return setTimeout(() => finish(turn), 20);
  const id = "tool-" + turn.turnId + "-" + turn.calls.length;
  waiting.set(id, { turn, tool: call.tool });
  write({
    id,
    method: "item/tool/call",
    params: { threadId: turn.threadId, turnId: turn.turnId, callId: call.callId || "call-" + id, namespace: "openbot", tool: call.tool, arguments: call.arguments || {} },
  });
};
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-6-luna", displayName: "GPT-6 Luna" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/start": return write({ id: message.id, result: { thread: { id: "thread-" + (++threads), turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + (++turns);
      const text = (params.input || []).map((item) => item.text || "").join("\\n");
      log({ method: "turn/start", threadId: params.threadId, turnId, text });
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      const mainChat = last(text, /<<CALLS([\\s\\S]*?)CALLS>>/g);
      const taskBrief = mainChat ? null : last(text, /<<TASK([\\s\\S]*?)TASK>>/g);
      return callNext({ threadId: params.threadId, turnId, calls: mainChat || taskBrief || [] });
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
      else if (!message.method && waiting.has(message.id)) {
        const { turn, tool } = waiting.get(message.id);
        waiting.delete(message.id);
        log({ method: "tool-result", turnId: turn.turnId, threadId: turn.threadId, tool, result: message.result ?? null, error: message.error ?? null });
        callNext(turn);
      }
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

interface LogEntry {
  method: string;
  threadId?: string;
  turnId: string;
  text?: string;
  tool?: string;
  result?: { success: boolean; contentItems: { type: string; text: string }[] } | null;
}

const report: {
  checks: { name: string; passed: boolean }[];
  ownChat: string[];
  mainThreadInputs: string[];
  passed: boolean;
  error?: string;
} = { checks: [], ownChat: [], mainThreadInputs: [], passed: false };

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

async function waitFor<T>(
  label: string,
  read: () => T | null | undefined | false | Promise<T | null | undefined | false>,
  timeoutMs = 20_000,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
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

function pass(name: string, condition: boolean, detail?: unknown) {
  report.checks.push({ name, passed: condition });
  assert.ok(condition, detail === undefined ? name : `${name}: ${JSON.stringify(detail)}`);
}

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "codex",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
});

const ended = (status: string | undefined) =>
  status === "completed" || status === "failed" || status === "interrupted" || status === "cancelled";

const ownChat = async (agentId: string): Promise<ConversationMessage[]> =>
  (await runCauseEffect(agents.readConversation(agentId))).messages;
const header = (kind: string, title: string) => `Task ${kind} from "${title}"`;
const withHeader = (messages: ConversationMessage[], kind: string, title: string) =>
  messages.filter((message) => message.text.includes(header(kind, title)));
const findTask = (agentId: string, title: string) =>
  agents.listTasks(agentId).tasks.find((task) => task.title === title);
const quiet = (agentId: string) => agents.listQueue(agentId).deliveries.every((delivery) => ended(delivery.status));
const turnsOn = (threadId: string, text: string) =>
  fakeEntries().filter(
    (entry) => entry.method === "turn/start" && entry.threadId === threadId && entry.text?.includes(text),
  );
const taskTurn = (marker: string) =>
  fakeEntries().find(
    (entry) =>
      entry.method === "turn/start" &&
      entry.text?.includes("<<TASK") === true &&
      entry.text.includes(marker) &&
      !entry.text.includes("<<CALLS"),
  );
const toolResults = (turnId: string | undefined, tool: string) =>
  fakeEntries().filter((entry) => entry.method === "tool-result" && entry.turnId === turnId && entry.tool === tool);

async function startedTask(agentId: string, title: string, brief: string) {
  await runCauseEffect(agents.sendMessage({ agentId, text: `Start it. ${calls(startTask(title, brief))}` }));
  return waitFor(`task ${title}`, () => findTask(agentId, title));
}

async function endedTask(agentId: string, title: string) {
  return waitFor(`task ${title} to end`, () => {
    const task = findTask(agentId, title);
    return task?.outcome && task.activeTurnId === null ? task : null;
  });
}

async function quiescent(agentId: string, label: string, timeoutMs = 20_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let lastCount = -1;
  let stableSince = Date.now();
  for (;;) {
    const count = fakeEntries().length;
    if (quiet(agentId) && count === lastCount) {
      if (Date.now() - stableSince >= 500) return;
    } else {
      lastCount = count;
      stableSince = Date.now();
    }
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label} to settle.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

let agentId = "";
let mainThread: string | undefined;
try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Lead",
      description: "Starts tasks.",
      avatarSeed: "lead",
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  agentId = agent.id;
  await waitFor("first turn", () => quiet(agentId));
  const ownThread = await waitFor(
    "own chat thread",
    () => fakeEntries().find((entry) => entry.method === "turn/start")?.threadId,
  );
  mainThread = ownThread;

  const buildTask = await startedTask(
    agentId,
    "Build check",
    `Check the build. ${taskCalls(reportToAgent("result", "The build passed."))}`,
  );
  const resultMessage = await waitFor("result report", async () =>
    withHeader(await ownChat(agentId), "result", "Build check").at(0),
  );
  const resultTurn = await waitFor("result turn", () => turnsOn(ownThread, header("result", "Build check")).at(0));
  pass(
    "A task result comes to the own chat as a new turn",
    resultMessage.text.includes('Task result from "Build check"') &&
      resultMessage.text.includes("The build passed.") &&
      resultTurn.threadId === ownThread &&
      resultTurn.text?.includes(header("result", "Build check")) === true,
    { message: resultMessage.text, turn: resultTurn.text },
  );
  const resultTool = await waitFor("the result tool answer", () => {
    const turn = taskTurn("The build passed.");
    return turn ? toolResults(turn.turnId, "report_to_agent").at(0) : null;
  });
  pass(
    "The task gets a success answer from report_to_agent",
    resultTool.result?.success === true &&
      resultTool.result.contentItems.some((item) => item.text.includes('"kind":"result"')),
    resultTool.result,
  );
  await endedTask(agentId, "Build check");

  await startedTask(agentId, "Ask", `Ask. ${taskCalls(reportToAgent("question", "Which branch?"))}`);
  const questionMessage = await waitFor("question report", async () =>
    withHeader(await ownChat(agentId), "question", "Ask").at(0),
  );
  pass(
    "A task question comes to the own chat",
    questionMessage.text.includes('Task question from "Ask"') &&
      questionMessage.text.includes("Which branch?") &&
      withHeader(await ownChat(agentId), "question", "Ask").length === 1,
    questionMessage.text,
  );
  await endedTask(agentId, "Ask");

  await startedTask(
    agentId,
    "Blocked",
    `Try. ${taskCalls(reportToAgent("blocker", "No access.", "same-call"), reportToAgent("blocker", "No access.", "same-call"))}`,
  );
  await waitFor("blocker report", async () => withHeader(await ownChat(agentId), "blocker", "Blocked").at(0));
  const blockerCalls = await waitFor("both blocker calls", () => {
    const turn = taskTurn("No access.");
    const found = turn ? toolResults(turn.turnId, "report_to_agent") : [];
    return found.length === 2 ? found : null;
  });
  await endedTask(agentId, "Blocked");
  pass(
    "Two calls with the same callId send one report",
    withHeader(await ownChat(agentId), "blocker", "Blocked").length === 1 &&
      blockerCalls.every((entry) => entry.result?.success === true),
    blockerCalls.map((entry) => entry.result),
  );

  await runCauseEffect(
    agents.sendMessage({ agentId, text: `Report. ${calls(reportToAgent("result", "Not a task."))}` }),
  );
  const refusedTurn = await waitFor("the refused report turn", () =>
    fakeEntries().find(
      (entry) =>
        entry.method === "turn/start" && entry.text?.includes("Not a task.") === true && entry.text.includes("<<CALLS"),
    ),
  );
  const refused = await waitFor("refused report", () => toolResults(refusedTurn.turnId, "report_to_agent").at(0));
  const refusedText = refused.result?.contentItems.map((item) => item.text).join("\n") ?? "";
  pass(
    "The own chat cannot report",
    refused.result?.success === false && refusedText.includes(TASK_ONLY),
    refused.result,
  );

  await quiescent(agentId, "the agent");
  const finalMessages = await ownChat(agentId);
  const buildMessages = finalMessages.filter((message) => message.text.includes(buildTask.id));
  const buildTurns = fakeEntries().filter(
    (entry) =>
      entry.method === "turn/start" &&
      entry.threadId === ownThread &&
      entry.text?.includes(`(taskId ${buildTask.id})`) === true,
  );
  pass(
    "The task sends no second automatic report",
    buildTurns.length === 1 &&
      buildTurns[0]?.text?.includes(header("result", "Build check")) === true &&
      buildMessages.length === 1,
    { turns: buildTurns.map((entry) => entry.text), messages: buildMessages.map((message) => message.text) },
  );
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  if (agentId) {
    report.ownChat = (await ownChat(agentId).catch(() => [])).map((message) => message.text);
    report.mainThreadInputs = fakeEntries()
      .filter((entry) => entry.method === "turn/start" && entry.threadId === mainThread)
      .map((entry) => entry.text ?? "");
  }
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
