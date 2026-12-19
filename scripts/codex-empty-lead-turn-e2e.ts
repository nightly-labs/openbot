import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  AGENT_PROVIDERS,
  type AgentEvent,
  agentProviderDescriptor,
  type ConversationMessage,
  defaultProviderModel,
  type QueueDelivery,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { THREAD_TITLE_MARKER } from "../src/backend/agent/thread-title";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-empty-lead-turn-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-codex-empty-lead-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");
const countsFile = join(root, "empty-counts.json");
const releaseFile = join(root, "release-held-teammate");
const PRIMARY = defaultProviderModel("codex");
const BACKUP = `${PRIMARY}-backup`;
const NO_ANSWER = sourceText("error.provider.acpNoAnswer", { provider: agentProviderDescriptor("codex").displayName });
const CHANNEL_NO_ANSWER = sourceText("error.provider.channelNoAnswer", {
  provider: agentProviderDescriptor("codex").displayName,
});
const NO_ANSWER_AFTER_STEPS = sourceText("error.provider.stepsWithoutAnswer", {
  provider: agentProviderDescriptor("codex").displayName,
});
const REMOTE_MEMBER = { id: "remote-member-24570", name: "Remote member" };
const TEAMMATE_NO_ANSWER = sourceText("error.provider.teammateResultsNoAnswer", {
  provider: agentProviderDescriptor("codex").displayName,
});

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

interface FakeCall {
  tool: "send_message";
  arguments: { recipientAgentIds: string[]; text: string; expectsReply: boolean; replyToMessageId?: string };
}

const calls = (...items: FakeCall[]) => `<<CALLS${JSON.stringify(items)}CALLS>>`;

const FAKE_CODEX = `#!/usr/bin/env node
const { appendFileSync, existsSync, readFileSync, writeFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
const COUNTS = ${JSON.stringify(countsFile)};
const RELEASE = ${JSON.stringify(releaseFile)};
const PRIMARY = ${JSON.stringify(PRIMARY)};
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
const waiting = new Map();
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const nextRun = (mode) => {
  const counts = existsSync(COUNTS) ? JSON.parse(readFileSync(COUNTS, "utf8")) : {};
  const run = (counts[mode] ?? 0) + 1;
  counts[mode] = run;
  writeFileSync(COUNTS, JSON.stringify(counts));
  return run;
};
const narrate = (threadId, turnId, id, text) => {
  const item = { type: "agentMessage", id, text: "", phase: "commentary" };
  write({ method: "item/started", params: { threadId, turnId, item } });
  write({ method: "item/agentMessage/delta", params: { threadId, turnId, itemId: id, delta: text } });
  write({ method: "item/completed", params: { threadId, turnId, item: { ...item, text } } });
};
const finish = (turn) => {
  const { threadId, turnId } = turn;
  if (turn.hold && !existsSync(turn.hold)) return setTimeout(() => finish(turn), 25);
  if (turn.emptyError) {
    const error = { message: "The model returned an empty response." };
    write({ method: "error", params: { threadId, turnId, willRetry: false, causeCode: "empty_answer", error } });
    return write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "failed", error } } });
  }
  if (turn.kind === "narration") {
    const hex = Buffer.from(turnId).toString("hex");
    if (turn.only) {
      narrate(threadId, turnId, "msg_" + hex + "02", "The folder holds two files.");
      const answer = { type: "agentMessage", id: "msg_" + hex + "03", text: "", phase: "final_answer" };
      write({ method: "item/started", params: { threadId, turnId, item: answer } });
      write({ method: "item/completed", params: { threadId, turnId, item: answer } });
      write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
      return;
    }
    if (!turn.after) narrate(threadId, turnId, "msg_" + hex + "01", "Let me check the folder.");
    const command = { type: "commandExecution", id: "command-" + turnId, command: "ls", cwd: "/tmp", status: "inProgress" };
    write({ method: "item/started", params: { threadId, turnId, item: command } });
    write({ method: "item/completed", params: { threadId, turnId, item: { ...command, status: "completed", exitCode: 0 } } });
    if (turn.after) narrate(threadId, turnId, "msg_" + hex + "02", "The folder holds two files.");
    const answer = { type: "agentMessage", id: "msg_" + hex + "03", text: "", phase: "final_answer" };
    write({ method: "item/started", params: { threadId, turnId, item: answer } });
    write({ method: "item/completed", params: { threadId, turnId, item: answer } });
    write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
    return;
  }
  if (turn.step) {
    const item = { type: "commandExecution", id: "command-" + turnId, command: "ls", cwd: "/", status: "completed", aggregatedOutput: "", exitCode: 0 };
    write({ method: "item/completed", params: { threadId, turnId, item } });
  }
  if (turn.fail) {
    const error = { message: "The upstream service refused the call." };
    write({ method: "error", params: { threadId, turnId, willRetry: false, error } });
    return write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "failed", error } } });
  }
  if (turn.empty) {
    const item = { type: "reasoning", id: "reasoning-" + turnId, summary: ["Reading the results."], content: [] };
    write({ method: "item/completed", params: { threadId, turnId, item } });
  } else {
    const item = { type: "agentMessage", id: "message-" + turnId, text: turn.reply, phase: "final_answer" };
    write({ method: "item/completed", params: { threadId, turnId, item } });
  }
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
  if (turn.selfStart) setTimeout(() => startOwnTurn(threadId, turn.selfStart), 100);
};
const startOwnTurn = (threadId, mode) => {
  const turnId = "turn-" + process.pid + "-" + (++turns);
  appendFileSync(LOG, JSON.stringify({ turnId, model: PRIMARY, kind: "self-started", mode, empty: true }) + "\\n");
  write({ method: "turn/started", params: { threadId, unprompted: true, turn: { id: turnId } } });
  if (mode === "narration") finish({ threadId, turnId, kind: "narration", after: true, calls: [], empty: false, reply: "" });
  else finish({ threadId, turnId, kind: "step-empty", calls: [], empty: true, step: true, reply: "" });
};
const callNext = (turn) => {
  const call = turn.calls.shift();
  if (!call) return setTimeout(() => finish(turn), 20);
  const id = "tool-" + turn.turnId + "-" + turn.calls.length;
  waiting.set(id, turn);
  write({
    id,
    method: "item/tool/call",
    params: { threadId: turn.threadId, turnId: turn.turnId, callId: "call-" + id, namespace: "openbot", tool: call.tool, arguments: call.arguments || {} },
  });
};
const EMPTY_NOTE = "ended with no text and no step";
const decide = (text, model) => {
  if (text.includes(${JSON.stringify(THREAD_TITLE_MARKER)})) return { kind: "title", calls: [], empty: false, reply: '{"title":"Work"}' };
  const taskReport = /Task report from OpenBot[\\s\\S]*REPORT-SILENT mode:([a-z-]+)/.exec(text);
  if (taskReport) return { kind: "report", mode: taskReport[1], calls: [], empty: true, reply: "", hold: taskReport[1] === "report-answered" ? RELEASE + "-report-answered" : null, emptyError: taskReport[1] === "report-member-error" };
  const result = /TEAM-RESULT mode:([a-z-]+)/.exec(text);
  if (result) {
    const mode = result[1];
    const run = nextRun(mode);
    if (mode === "channel-narration-only" || mode === "channel-narration-after-step") return { kind: "narration", mode, after: true, only: mode === "channel-narration-only", calls: [], empty: false, reply: "" };
    if (mode === "late-quiet" || mode === "late-user" || mode === "thread-ack-quiet") return { kind: "result", mode, calls: [{ tool: "routine_no_update", arguments: {} }], empty: true, reply: "" };
    const empty = (mode === "empty-until-note" && !text.includes(EMPTY_NOTE)) || mode === "empty-always" || mode === "pending-empty" || mode === "repeat-new" || (mode === "repeat" && run > 1) || mode === "thread-empty-always" || mode === "chat-empty-always" || mode === "channel-empty-always" || ((mode === "empty-once" || mode === "thread-empty-once" || mode === "chat-empty-once" || mode === "channel-empty-once") && run === 1) || ((mode === "empty-on-primary" || mode === "channel-retry-backup") && model === PRIMARY) || (mode === "restart-replay" && run > 1);
    return { kind: "result", mode, calls: [], empty, crash: mode === "restart-replay" && run === 1, reply: "Team done." };
  }
  const named = /<<CALLS([\\s\\S]*?)CALLS>>/.exec(text);
  if (named) return { kind: "calls", calls: JSON.parse(named[1]), empty: false, reply: "Asked." };
  const question = /TEAM-QUESTION mode:([a-z-]+)/.exec(text);
  if (question) return { kind: "question", mode: question[1], calls: [], empty: false, hold: question[1] === "pending-hold" ? RELEASE : ["late-quiet", "late-user"].includes(question[1]) ? RELEASE + "-" + question[1] : null, reply: "TEAM-RESULT mode:" + question[1] };
  const narration = /NARRATION-(AFTER|BEFORE)-STEP/.exec(text);
  if (narration) return { kind: "narration", after: narration[1] === "AFTER", calls: [], empty: false, reply: "" };
  if (text.includes("ended its turn without a reply")) return { kind: "empty", calls: [], empty: true, reply: "" };
  if (text.includes("SELF-START-NARRATION")) return { kind: "chat", calls: [], empty: false, reply: "Started.", selfStart: "narration" };
  if (text.includes("SELF-START-THEN-EMPTY")) return { kind: "chat", calls: [], empty: false, reply: "Started.", selfStart: "empty" };
  const startTasks = /ASK-LEAD-TASKS mode:([a-z-]+)/.exec(text);
  if (startTasks) return { kind: "start", mode: startTasks[1], calls: ["first", "second"].map((name) => ({ tool: "start_task", arguments: { title: "REPORT-SILENT mode:" + startTasks[1] + " " + name, brief: "REPORT-SILENT mode:" + startTasks[1] } })), empty: false, hold: RELEASE + "-" + startTasks[1], reply: "Started." };
  const startTask = /ASK-LEAD-TASK mode:([a-z-]+)/.exec(text);
  if (startTask) return { kind: "start", mode: startTask[1], calls: [{ tool: "start_task", arguments: { title: "REPORT-SILENT mode:" + startTask[1], brief: "REPORT-SILENT mode:" + startTask[1] } }], empty: false, reply: "Started." };
  if (text.includes("STEP-THEN-FAIL")) return { kind: "step-fail", calls: [], empty: false, step: true, fail: true, reply: "" };
  if (text.includes("STEP-THEN-EMPTY")) return { kind: "step-empty", calls: [], empty: true, step: true, reply: "" };
  if (text.includes("EMPTY-TURN")) return { kind: "empty", calls: [], empty: true, reply: "" };
  return { kind: "chat", calls: [], empty: false, reply: "All good." };
};
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: PRIMARY, displayName: "Primary" }, { model: ${JSON.stringify(BACKUP)}, displayName: "Backup" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/start": return write({ id: message.id, result: { thread: { id: "thread-" + process.pid + "-" + (++threads), turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + process.pid + "-" + (++turns);
      const text = (params.input || []).map((item) => item.text || "").join("\\n");
      const turn = { threadId: params.threadId, turnId, ...decide(text, params.model) };
      if (turn.kind !== "title") appendFileSync(LOG, JSON.stringify({ turnId, model: params.model, kind: turn.kind, mode: turn.mode ?? null, empty: turn.empty, repeatFraming: text.includes("already sent you a result for it"), emptyNote: text.includes(EMPTY_NOTE) }) + "\\n");
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      if (turn.crash) {
        write({ method: "item/completed", params: { threadId: params.threadId, turnId, item: { type: "commandExecution", id: "command-" + turnId, command: "ls", cwd: "/", status: "completed", aggregatedOutput: "", exitCode: 0 } } });
        return setTimeout(() => process.exit(1), 50);
      }
      return callNext(turn);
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
        const turn = waiting.get(message.id);
        waiting.delete(message.id);
        callNext(turn);
      }
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

interface FakeTurn {
  turnId: string;
  model: string;
  kind:
    | "result"
    | "calls"
    | "question"
    | "empty"
    | "step-empty"
    | "step-fail"
    | "chat"
    | "narration"
    | "self-started"
    | "report"
    | "start";
  mode: string | null;
  empty: boolean;
  repeatFraming?: boolean;
  emptyNote?: boolean;
}

const report: {
  primary: string;
  backup: string;
  checks: { name: string; passed: boolean; detail?: unknown }[];
  passed: boolean;
  checkedAt?: string;
  error?: string;
} = { primary: PRIMARY, backup: BACKUP, checks: [], passed: false };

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

function fakeTurns(): FakeTurn[] {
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

const ended = (status: string | undefined) =>
  status === "completed" || status === "failed" || status === "interrupted" || status === "cancelled";

async function check(name: string, run: () => Promise<unknown>) {
  const detail = await run();
  report.checks.push({ name, passed: true, detail });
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
  channelRemotePerson: (personId) => personId === REMOTE_MEMBER.id,
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
});
const events: AgentEvent[] = [];
agents.on("event", (event) => events.push(event));

function errorsFor(agentId: string, since: number): string[] {
  return events
    .slice(since)
    .flatMap((event) => (event.type === "error" && event.agentId === agentId ? [event.message] : []));
}

async function createAgent(name: string) {
  const agent = await runCauseEffect(
    agents.createAgent({
      name,
      description: "Checks empty Codex turns.",
      avatarSeed: name.toLowerCase().replaceAll(" ", "-"),
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await waitFor(`${name}'s thread`, () => store.list().find((entry) => entry.id === agent.id)?.threadId);
  await waitFor(`${name}'s first turn`, () =>
    agents.listQueue(agent.id).deliveries.every((delivery) => ended(delivery.status)),
  );
  return agent;
}

function newResults(agentId: string, before: ReadonlySet<string>): QueueDelivery[] {
  return agents
    .listQueue(agentId)
    .deliveries.filter(
      (delivery) => !before.has(delivery.id) && delivery.sender.kind === "agent" && delivery.replyToMessageId !== null,
    );
}

async function askTeam(leadId: string, teammateIds: string[], mode: string) {
  const before = new Set(agents.listQueue(leadId).deliveries.map((delivery) => delivery.id));
  const since = events.length;
  await runCauseEffect(
    agents.sendMessage({
      agentId: leadId,
      text: `Ask the team. ${calls({
        tool: "send_message",
        arguments: { recipientAgentIds: teammateIds, text: `TEAM-QUESTION mode:${mode}`, expectsReply: true },
      })}`,
    }),
  );
  await waitFor(`the first ${mode} result turn`, () =>
    fakeTurns().some((turn) => turn.kind === "result" && turn.mode === mode),
  );
  const results = await waitFor(`the ${mode} results to end`, () => {
    const found = newResults(leadId, before);
    return found.length === teammateIds.length && found.every((delivery) => ended(delivery.status)) ? found : null;
  });
  await waitFor("the lead to be idle", () => agents.listQueue(leadId).deliveries.every((d) => ended(d.status)));
  return {
    results: results.map((delivery) => ({ id: delivery.id, status: delivery.status })),
    turns: fakeTurns().filter((turn) => turn.kind === "result" && turn.mode === mode),
    errors: errorsFor(leadId, since),
  };
}

async function askTeammateInThread(leadId: string, teammateId: string, mode: string) {
  const since = events.length;
  const task = await runCauseEffect(
    agents.startTask({
      agentId: leadId,
      text: `Ask the team. ${calls({
        tool: "send_message",
        arguments: { recipientAgentIds: [teammateId], text: `TEAM-QUESTION mode:${mode}`, expectsReply: true },
      })}`,
    }),
  );
  const turns = () => fakeTurns().filter((turn) => turn.kind === "result" && turn.mode === mode);
  await waitFor(`the thread's ${mode} result turn to end`, () => {
    const last = turns().at(-1);
    return events
      .slice(since)
      .some(
        (event) =>
          event.type === "thread-turn-completed" &&
          event.taskId === task.id &&
          event.turn.turnId === last?.turnId &&
          (event.turn.status === "completed" || event.turn.status === "failed"),
      );
  });
  const ended = await waitFor("the thread to be idle", () =>
    agents.listTasks(leadId).tasks.find((entry) => entry.id === task.id && entry.state === "idle"),
  );
  const answer = agents
    .readTask(leadId, task.id)
    .messages.findLast((message) => message.author === "assistant" && message.itemType !== "commentary")?.text;
  return { turns: turns(), outcome: ended.outcome, error: ended.error, answer, errors: errorsFor(leadId, since) };
}

async function lateResultInThread(leadId: string, firstId: string, lateId: string, mode: string) {
  const since = events.length;
  const task = await runCauseEffect(
    agents.startTask({
      agentId: leadId,
      text: `Ask the team. ${calls(
        {
          tool: "send_message",
          arguments: { recipientAgentIds: [firstId], text: `TEAM-QUESTION mode:${mode}-first`, expectsReply: true },
        },
        {
          tool: "send_message",
          arguments: { recipientAgentIds: [lateId], text: `TEAM-QUESTION mode:${mode}`, expectsReply: true },
        },
      )}`,
    }),
  );
  const firstTurn = await waitFor("the first result turn", () =>
    fakeTurns().find((turn) => turn.kind === "result" && turn.mode === `${mode}-first`),
  );
  await waitFor("the first result to be answered in the thread", () =>
    events
      .slice(since)
      .some(
        (event) =>
          event.type === "thread-turn-completed" &&
          event.taskId === task.id &&
          event.turn.turnId === firstTurn.turnId &&
          event.turn.status === "completed",
      ),
  );
  writeFileSync(`${releaseFile}-${mode}`, "");
  const lateTurns = () => fakeTurns().filter((turn) => turn.kind === "result" && turn.mode === mode);
  const late = await waitFor("the late result to complete", () => {
    const last = lateTurns().at(-1);
    const deliveries = last ? mailbox.completedDeliveriesOfTurn(leadId, last.turnId) : [];
    return deliveries.length > 0 ? deliveries : null;
  });
  const idle = await waitFor("the thread to be idle", () =>
    agents.listTasks(leadId).tasks.find((entry) => entry.id === task.id && entry.state === "idle"),
  );
  const answer = agents
    .readTask(leadId, task.id)
    .messages.findLast((message) => message.author === "assistant" && message.itemType !== "commentary")?.text;
  return {
    status: late.map(({ delivery }) => delivery.status),
    turns: lateTurns(),
    outcome: idle.outcome,
    error: idle.error,
    answer,
    errors: errorsFor(leadId, since),
  };
}

async function resultAfterUserAnswerInThread(leadId: string, lateId: string, mode: string) {
  const since = events.length;
  const task = await runCauseEffect(
    agents.startTask({
      agentId: leadId,
      text: `Ask the team. ${calls({
        tool: "send_message",
        arguments: { recipientAgentIds: [lateId], text: `TEAM-QUESTION mode:${mode}`, expectsReply: true },
      })}`,
    }),
  );
  const completedThreadTurns = () =>
    events
      .slice(since)
      .filter(
        (event) =>
          event.type === "thread-turn-completed" && event.taskId === task.id && event.turn.status === "completed",
      ).length;
  await waitFor("the request turn to end", () => completedThreadTurns() === 1);
  await runCauseEffect(agents.sendMessage({ agentId: leadId, taskId: task.id, text: "Any news?" }));
  await waitFor("the answer to the person to end", () => completedThreadTurns() === 2);
  writeFileSync(`${releaseFile}-${mode}`, "");
  const turns = () => fakeTurns().filter((turn) => turn.kind === "result" && turn.mode === mode);
  await waitFor("the result to run again and end", () => {
    const last = turns().at(-1);
    return (
      turns().length === 2 &&
      events
        .slice(since)
        .some(
          (event) =>
            event.type === "thread-turn-completed" &&
            event.taskId === task.id &&
            event.turn.turnId === last?.turnId &&
            event.turn.status === "failed",
        )
    );
  });
  const idle = await waitFor("the thread to be idle", () =>
    agents.listTasks(leadId).tasks.find((entry) => entry.id === task.id && entry.state === "idle"),
  );
  return { turns: turns(), outcome: idle.outcome, error: idle.error };
}

async function askTeammateFromWhatsApp(leadId: string, teammateId: string, mode: string) {
  const since = events.length;
  const ends: { status: string; followUp: boolean; answer: string | null }[] = [];
  const stopListening = agents.messaging.onActivity((activity) => {
    if (activity.type === "finished" && activity.link.platformChannelId === `${mode}@s.whatsapp.net`)
      ends.push({ status: activity.status, followUp: activity.followUp, answer: activity.answer });
  });
  try {
    const connection = agents.messaging.store.ensureConnection("whatsapp", "48100000000", "Phone");
    agents.messaging.store.updateConnection(connection.connectionId, { enabled: true });
    const received = await runCauseEffect(
      agents.messaging.receive({
        connectionId: connection.connectionId,
        agentId: leadId,
        platformChannelId: `${mode}@s.whatsapp.net`,
        threadKey: mode,
        isDirect: true,
        title: "Client",
        text: `Ask the team. ${calls({
          tool: "send_message",
          arguments: { recipientAgentIds: [teammateId], text: `TEAM-QUESTION mode:${mode}`, expectsReply: true },
        })}`,
        sourcePaths: [],
        origin: { authorId: "48200000000", authorName: "Client", platformMessageId: `${mode}-message` },
        idempotencyKey: `whatsapp:${mode}`,
      }),
    );
    assert.equal(received.status, "queued");
    const linkId = received.status === "queued" ? received.link.linkId : "";
    await waitFor(`the conversation's ${mode} result request to end`, () =>
      ends.some((end) => end.followUp && end.status !== "interrupted"),
    );
    await waitFor(
      "the conversation's requests to settle",
      () => mailbox.unresolvedMessagingDeliveries(linkId).length === 0,
    );
    return {
      turns: fakeTurns().filter((turn) => turn.kind === "result" && turn.mode === mode),
      ends,
      errors: errorsFor(leadId, since),
    };
  } finally {
    stopListening();
  }
}

async function askInChannel(leadId: string, mode: string) {
  const person = { id: "local", name: "Alex" };
  const channelId = randomUUID();
  await runCauseEffect(
    agents.channels.command(
      {
        type: "save",
        operationId: randomUUID(),
        channelId,
        draft: { name: mode, title: "", instructions: "", members: [{ agentId: leadId }], leadAgentId: leadId },
      },
      person,
    ),
  );
  if (mode === "channel-retry-backup") {
    await runCauseEffect(
      agents.channels.command({ type: "set-retry", channelId, rule: "backup", operationId: randomUUID() }, person),
    );
  }
  await runCauseEffect(
    agents.channels.command(
      {
        type: "send",
        operationId: randomUUID(),
        channelId,
        text: `TEAM-RESULT mode:${mode}`,
        recipientAgentId: leadId,
        replyToMessageId: null,
        attachmentDraftIds: [],
      },
      person,
    ),
  );
  if (mode === "channel-retry-backup") {
    for (const attempt of [1, 2, 3]) {
      const current = await waitFor("a scheduled channel retry", () =>
        agents.channels.store
          .tasks(channelId)
          .find((item) => item.retry?.attempt === attempt && item.retry.at !== null),
      );
      if (attempt === 1) continue;
      await runCauseEffect(
        agents.channels.command(
          { type: "retry-now", channelId, taskId: current.id, revision: current.revision, operationId: randomUUID() },
          person,
        ),
      );
    }
  }
  const task = await waitFor(`the ${mode} channel task to end`, () =>
    agents.channels.store
      .tasks(channelId)
      .find((item) => item.state === "completed" || item.state === "failed" || item.state === "paused"),
  );
  await waitFor("the lead to be idle", () => agents.listQueue(leadId).deliveries.every((d) => ended(d.status)));
  const reply = agents.channels.store
    .messages(channelId)
    .findLast((entry) => entry.author.kind === "agent" && entry.message.itemType !== "commentary");
  return {
    turns: fakeTurns().filter((turn) => turn.kind === "result" && turn.mode === mode),
    state: task.state,
    error: task.error,
    reply: reply?.message.text,
    channelId,
  };
}

async function taskReportTurn(leadId: string, mode: string, start: () => Promise<unknown>) {
  const since = events.length;
  await start();
  const reportTurns = () => fakeTurns().filter((turn) => turn.kind === "report" && turn.mode === mode);
  const completed = await waitFor(`the ${mode} task report turn to end`, () => {
    const last = reportTurns().at(-1);
    return events
      .slice(since)
      .find(
        (event): event is Extract<AgentEvent, { type: "turn-completed" }> =>
          event.type === "turn-completed" && event.agentId === leadId && event.turnId === last?.turnId,
      );
  });
  await waitFor("the lead to be idle", () => agents.listQueue(leadId).deliveries.every((d) => ended(d.status)));
  const snapshot = await runCauseEffect(agents.readConversation(leadId));
  return {
    turns: reportTurns(),
    completed,
    errors: errorsFor(leadId, since),
    rows: snapshot.messages
      .filter(
        (message) =>
          message.turnId === completed.turnId &&
          (message.author === "system" || (message.author === "assistant" && message.itemType !== "commentary")),
      )
      .map((message) => ({ author: message.author, itemType: message.itemType, text: message.text })),
  };
}

async function lastAnswer(agentId: string): Promise<string | undefined> {
  const snapshot = await runCauseEffect(agents.readConversation(agentId));
  return snapshot.messages.findLast((message) => message.author === "assistant" && message.itemType !== "commentary")
    ?.text;
}

try {
  await runCauseEffect(agents.initialize());
  const lead = await createAgent("Lead");
  const alpha = await createAgent("Anchor");
  const beta = await createAgent("Forge");

  await check("an empty lead turn after teammate results runs once more on the same model", async () => {
    const outcome = await askTeam(lead.id, [alpha.id, beta.id], "empty-once");
    assert.equal(outcome.turns.length, 2, `The empty lead turn runs again: ${JSON.stringify(outcome)}`);
    assert.deepEqual(
      outcome.turns.map((turn) => [turn.model, turn.empty]),
      [
        [PRIMARY, true],
        [PRIMARY, false],
      ],
    );
    assert.deepEqual(
      outcome.turns.map((turn) => turn.emptyNote === true),
      [false, true],
      "Only the second run tells the lead that its last turn had no answer.",
    );
    assert.deepEqual(
      outcome.results.map((result) => result.status),
      ["completed", "completed"],
    );
    assert.deepEqual(outcome.errors, [], "No error shows for the run that answered.");
    assert.equal(await lastAnswer(lead.id), "Team done.");
    return outcome;
  });

  await check("a second empty run of the same results shows a plain error", async () => {
    const outcome = await askTeam(lead.id, [alpha.id, beta.id], "empty-always");
    assert.equal(outcome.turns.length, 2, `The results run again only once: ${JSON.stringify(outcome)}`);
    assert.deepEqual(
      outcome.turns.map((turn) => turn.emptyNote === true),
      [false, true],
    );
    assert.deepEqual(
      outcome.results.map((result) => result.status),
      ["failed", "failed"],
    );
    assert.deepEqual(outcome.errors, [TEAMMATE_NO_ANSWER]);
    return outcome;
  });

  await check("a lead that answers only after the empty-turn note completes with no error", async () => {
    const outcome = await askTeam(lead.id, [alpha.id, beta.id], "empty-until-note");
    assert.deepEqual(
      outcome.turns.map((turn) => [turn.empty, turn.emptyNote === true]),
      [
        [true, false],
        [false, true],
      ],
      JSON.stringify(outcome),
    );
    assert.deepEqual(
      outcome.results.map((result) => result.status),
      ["completed", "completed"],
    );
    assert.deepEqual(outcome.errors, [], "No error shows when the noted run answers.");
    assert.equal(await lastAnswer(lead.id), "Team done.");
    return outcome;
  });

  await check("an empty lead turn for a teammate result ends quietly while another teammate still works", async () => {
    const before = new Set(agents.listQueue(lead.id).deliveries.map((delivery) => delivery.id));
    const since = events.length;
    await runCauseEffect(
      agents.sendMessage({
        agentId: lead.id,
        text: `Ask the team. ${calls(
          {
            tool: "send_message",
            arguments: { recipientAgentIds: [alpha.id], text: "TEAM-QUESTION mode:pending-empty", expectsReply: true },
          },
          {
            tool: "send_message",
            arguments: { recipientAgentIds: [beta.id], text: "TEAM-QUESTION mode:pending-hold", expectsReply: true },
          },
        )}`,
      }),
    );
    const [early] = await waitFor("the first result to end", () => {
      const found = newResults(lead.id, before);
      return found.length === 1 && found.every((delivery) => ended(delivery.status)) ? found : null;
    });
    await waitFor("the lead to be idle", () => agents.listQueue(lead.id).deliveries.every((d) => ended(d.status)));
    const emptyTurns = fakeTurns().filter((turn) => turn.kind === "result" && turn.mode === "pending-empty");
    assert.deepEqual(
      emptyTurns.map((turn) => turn.empty),
      [true],
      `The result does not run again: ${JSON.stringify(emptyTurns)}`,
    );
    assert.equal(early?.status, "completed");
    assert.deepEqual(errorsFor(lead.id, since), [], "No error shows while a teammate still works.");
    writeFileSync(releaseFile, "");
    const results = await waitFor("the held teammate's result to end", () => {
      const found = newResults(lead.id, before);
      return found.length === 2 && found.every((delivery) => ended(delivery.status)) ? found : null;
    });
    await waitFor("the lead to be idle", () => agents.listQueue(lead.id).deliveries.every((d) => ended(d.status)));
    assert.equal(await lastAnswer(lead.id), "Team done.", "The held teammate's result wakes the lead.");
    assert.deepEqual(errorsFor(lead.id, since), []);
    return { results: results.map((delivery) => delivery.status), emptyTurns };
  });

  async function resendResult(text: string) {
    const requestId = agents
      .listQueue(lead.id)
      .deliveries.findLast(
        (delivery) =>
          delivery.sender.kind === "agent" && delivery.sender.agentId === alpha.id && delivery.replyToMessageId,
      )?.replyToMessageId;
    assert.ok(requestId);
    const before = new Set(agents.listQueue(lead.id).deliveries.map((delivery) => delivery.id));
    const since = events.length;
    await runCauseEffect(
      agents.sendMessage({
        agentId: alpha.id,
        text: `Send the result again. ${calls({
          tool: "send_message",
          arguments: { recipientAgentIds: [lead.id], text, replyToMessageId: requestId, expectsReply: false },
        }).replace("TEAM-RESULT", "TEAM\\u002dRESULT")}`,
      }),
    );
    const [resent] = await waitFor("the resent result to end", () => {
      const found = newResults(lead.id, before);
      return found.length === 1 && found.every((delivery) => ended(delivery.status)) ? found : null;
    });
    await waitFor("the lead to be idle", () => agents.listQueue(lead.id).deliveries.every((d) => ended(d.status)));
    return { status: resent?.status, errors: errorsFor(lead.id, since) };
  }

  await check("an empty lead turn for a repeated teammate result ends quietly and does not run again", async () => {
    const first = await askTeam(lead.id, [alpha.id], "repeat");
    assert.deepEqual(first.errors, [], JSON.stringify(first));
    assert.equal(await lastAnswer(lead.id), "Team done.");
    const outcome = await resendResult("TEAM-RESULT mode:repeat");
    const turns = fakeTurns().filter((turn) => turn.kind === "result" && turn.mode === "repeat");
    assert.deepEqual(
      turns.map((turn) => turn.empty),
      [false, true],
      `The repeated result does not run again: ${JSON.stringify(turns)}`,
    );
    assert.deepEqual(
      turns.map((turn) => turn.repeatFraming === true),
      [false, true],
      `Only the repeated result tells the lead that it already has this result: ${JSON.stringify(turns)}`,
    );
    assert.equal(outcome.status, "completed");
    assert.deepEqual(outcome.errors, [], "No error shows for a result that the lead already took.");
    return { ...outcome, turns };
  });

  await check("an empty lead turn for a new result to a request that the lead already took ends quietly", async () => {
    const outcome = await resendResult("TEAM-RESULT mode:repeat-new");
    const turns = fakeTurns().filter((turn) => turn.kind === "result" && turn.mode === "repeat-new");
    assert.deepEqual(
      turns.map((turn) => turn.empty),
      [true],
      `The new result does not run again: ${JSON.stringify(turns)}`,
    );
    assert.equal(outcome.status, "completed");
    assert.deepEqual(outcome.errors, [], "No error shows for a result to a request that the lead already took.");
    return { ...outcome, turns };
  });

  await check("a person's message that gets an empty turn shows the error and does not run again", async () => {
    const since = events.length;
    const before = fakeTurns().filter((turn) => turn.kind === "empty").length;
    const receipt = await runCauseEffect(agents.sendMessage({ agentId: lead.id, text: "EMPTY-TURN" }));
    const deliveryId = receipt.deliveries[0]?.id;
    assert.ok(deliveryId);
    const delivery = await waitFor("the message to end", () => {
      const found = mailbox.getDelivery(deliveryId)?.delivery;
      return ended(found?.status) ? found : null;
    });
    assert.equal(delivery.status, "failed");
    assert.equal(fakeTurns().filter((turn) => turn.kind === "empty").length, before + 1);
    assert.deepEqual(errorsFor(lead.id, since), [NO_ANSWER]);
    return { status: delivery.status, error: delivery.error };
  });

  await check("a person's message that gets a step and no answer completes and shows a notice", async () => {
    const since = events.length;
    const before = fakeTurns().filter((turn) => turn.kind === "step-empty").length;
    const receipt = await runCauseEffect(agents.sendMessage({ agentId: lead.id, text: "STEP-THEN-EMPTY" }));
    const deliveryId = receipt.deliveries[0]?.id;
    assert.ok(deliveryId);
    const delivery = await waitFor("the message to end", () => {
      const found = mailbox.getDelivery(deliveryId)?.delivery;
      return ended(found?.status) ? found : null;
    });
    assert.equal(delivery.status, "completed", "The turn keeps its work.");
    assert.equal(fakeTurns().filter((turn) => turn.kind === "step-empty").length, before + 1, "It does not run again.");
    assert.deepEqual(errorsFor(lead.id, since), [NO_ANSWER_AFTER_STEPS]);
    return { status: delivery.status, errors: errorsFor(lead.id, since) };
  });

  const solo = await createAgent("Solo");

  await check("a turn that the agent starts itself, with a step and no answer, shows the notice", async () => {
    const since = events.length;
    await runCauseEffect(agents.sendMessage({ agentId: solo.id, text: "SELF-START-THEN-EMPTY" }));
    const turnId = await waitFor(
      "the self-started turn",
      () => fakeTurns().find((turn) => turn.kind === "self-started" && turn.mode === "empty")?.turnId,
    );
    await waitFor("the self-started turn to end", () =>
      events.slice(since).some((event) => event.type === "turn-completed" && event.turnId === turnId),
    );
    const snapshot = await runCauseEffect(agents.readConversation(solo.id));
    const row = snapshot.messages.find((message) => message.id === `${turnId}:no-answer`);
    assert.equal(row?.text, NO_ANSWER_AFTER_STEPS, "The notice shows below the turn.");
    assert.deepEqual(errorsFor(solo.id, since), [NO_ANSWER_AFTER_STEPS]);
    return { turnId, notice: row.text, errors: errorsFor(solo.id, since) };
  });

  await check(
    "a turn that the agent starts itself, with narration after its step, keeps it as the answer",
    async () => {
      const since = events.length;
      await runCauseEffect(agents.sendMessage({ agentId: solo.id, text: "SELF-START-NARRATION" }));
      const turnId = await waitFor(
        "the self-started turn",
        () => fakeTurns().find((turn) => turn.kind === "self-started" && turn.mode === "narration")?.turnId,
      );
      await waitFor("the self-started turn to end", () =>
        events.slice(since).some((event) => event.type === "turn-completed" && event.turnId === turnId),
      );
      const snapshot = await runCauseEffect(agents.readConversation(solo.id));
      const rows = snapshot.messages
        .filter((message) => message.turnId === turnId || message.id === `${turnId}:no-answer`)
        .map((message) => ({ id: message.id, itemType: message.itemType, text: message.text }));
      assert.equal(
        rows.some((row) => row.id === `${turnId}:no-answer`),
        false,
        `No notice shows: ${JSON.stringify(rows)}`,
      );
      assert.equal(
        rows.some((row) => row.itemType === "final_answer" && row.text === "The folder holds two files."),
        true,
        `The narration is the answer: ${JSON.stringify(rows)}`,
      );
      assert.deepEqual(errorsFor(solo.id, since), []);
      return { turnId, rows };
    },
  );

  await check("a task turn with a step and no answer shows the notice in the task only", async () => {
    const since = events.length;
    const before = fakeTurns().filter((turn) => turn.kind === "step-empty").length;
    const task = await runCauseEffect(agents.startTask({ agentId: solo.id, text: "STEP-THEN-EMPTY" }));
    const entry = await waitFor("the task to be idle", () => {
      const turnEnded = events
        .slice(since)
        .some((event) => event.type === "thread-turn-completed" && event.taskId === task.id);
      const found = agents.listTasks(solo.id).tasks.find((candidate) => candidate.id === task.id);
      return turnEnded && found?.state === "idle" ? found : null;
    });
    const notices = agents
      .readTask(solo.id, task.id)
      .messages.filter((message) => message.id.endsWith(":no-answer"))
      .map((message) => message.text);
    assert.equal(fakeTurns().filter((turn) => turn.kind === "step-empty").length, before + 1, "It does not run again.");
    assert.equal(entry.outcome, "completed");
    assert.deepEqual(notices, [NO_ANSWER_AFTER_STEPS]);
    assert.deepEqual(errorsFor(solo.id, since), [], "The task notice does not show in the agent's chat.");
    return { outcome: entry.outcome, notices };
  });

  await check("with backup models, an empty lead turn runs again on the backup model", async () => {
    const backupLead = await createAgent("Backup lead");
    await runCauseEffect(
      agents.updateAgent({
        agentId: backupLead.id,
        backupModels: {
          automatic: true,
          order: [
            { provider: "codex", model: PRIMARY },
            { provider: "codex", model: BACKUP },
          ],
        },
      }),
    );
    const outcome = await askTeam(backupLead.id, [alpha.id, beta.id], "empty-on-primary");
    assert.deepEqual(
      outcome.turns.map((turn) => [turn.model, turn.empty]),
      [
        [PRIMARY, true],
        [BACKUP, false],
      ],
      JSON.stringify(outcome),
    );
    assert.deepEqual(
      outcome.turns.map((turn) => turn.emptyNote === true),
      [false, true],
      "The run on the backup model also gets the empty-turn note.",
    );
    assert.deepEqual(
      outcome.results.map((result) => result.status),
      ["completed", "completed"],
    );
    assert.deepEqual(outcome.errors, []);
    assert.equal(await lastAnswer(backupLead.id), "Team done.");
    return outcome;
  });

  await check("a teammate update that wants no answer can end empty", async () => {
    const since = events.length;
    const before = new Set(agents.listQueue(alpha.id).deliveries.map((delivery) => delivery.id));
    const emptyBefore = fakeTurns().filter((turn) => turn.kind === "empty").length;
    await runCauseEffect(
      agents.sendMessage({
        agentId: lead.id,
        text: `Tell Anchor. ${calls({
          tool: "send_message",
          arguments: { recipientAgentIds: [alpha.id], text: "EMPTY-TURN update", expectsReply: false },
        })}`,
      }),
    );
    const update = await waitFor("the update to end", () =>
      agents.listQueue(alpha.id).deliveries.find((delivery) => !before.has(delivery.id) && ended(delivery.status)),
    );
    assert.equal(update.status, "completed");
    assert.equal(fakeTurns().filter((turn) => turn.kind === "empty").length, emptyBefore + 1);
    assert.deepEqual(errorsFor(alpha.id, since), []);
    return { status: update.status };
  });

  await check(
    "an empty turn on a teammate's unasked report ends quietly and the teammate is told not to resend",
    async () => {
      const since = events.length;
      const leadBefore = new Set(agents.listQueue(lead.id).deliveries.map((delivery) => delivery.id));
      const alphaBefore = new Set(agents.listQueue(alpha.id).deliveries.map((delivery) => delivery.id));
      await runCauseEffect(
        agents.sendMessage({
          agentId: alpha.id,
          text: `Report to the lead. ${calls({
            tool: "send_message",
            arguments: { recipientAgentIds: [lead.id], text: "EMPTY-TURN done report", expectsReply: true },
          })}`,
        }),
      );
      const report = await waitFor("the report to end", () =>
        agents
          .listQueue(lead.id)
          .deliveries.find(
            (delivery) => !leadBefore.has(delivery.id) && delivery.sender.kind === "agent" && ended(delivery.status),
          ),
      );
      const note = await waitFor("the note to the teammate to end", () =>
        agents
          .listQueue(alpha.id)
          .deliveries.find(
            (delivery) =>
              !alphaBefore.has(delivery.id) &&
              delivery.sender.kind === "agent" &&
              delivery.replyToMessageId === report.messageId &&
              ended(delivery.status),
          ),
      );
      await waitFor("both agents to be idle", () =>
        [lead.id, alpha.id].every((id) => agents.listQueue(id).deliveries.every((d) => ended(d.status))),
      );
      const notes = agents
        .listQueue(alpha.id)
        .deliveries.filter((delivery) => !alphaBefore.has(delivery.id) && delivery.sender.kind === "agent");
      assert.equal(report.status, "completed", "The report does not fail.");
      assert.deepEqual(errorsFor(lead.id, since), [], "The lead's chat shows no error.");
      assert.equal(notes.length, 1, `The teammate gets one note: ${JSON.stringify(notes.map((d) => d.text))}`);
      assert.match(note.text, /^Status: no reply/u);
      assert.match(note.text, /Do not send this message again\./u);
      assert.equal(note.status, "completed");
      assert.deepEqual(errorsFor(alpha.id, since), [], "The teammate's empty turn on the note shows no error.");
      return { report: report.status, note: note.status, text: note.text };
    },
  );

  await check("an empty turn on a second new request from the same teammate still fails", async () => {
    const since = events.length;
    const leadBefore = new Set(agents.listQueue(lead.id).deliveries.map((delivery) => delivery.id));
    await runCauseEffect(
      agents.sendMessage({
        agentId: alpha.id,
        text: `Ask the lead. ${calls({
          tool: "send_message",
          arguments: { recipientAgentIds: [lead.id], text: "EMPTY-TURN new question", expectsReply: true },
        })}`,
      }),
    );
    const request = await waitFor("the request to end", () =>
      agents
        .listQueue(lead.id)
        .deliveries.find(
          (delivery) => !leadBefore.has(delivery.id) && delivery.sender.kind === "agent" && ended(delivery.status),
        ),
    );
    await waitFor("both agents to be idle", () =>
      [lead.id, alpha.id].every((id) => agents.listQueue(id).deliveries.every((d) => ended(d.status))),
    );
    const note = agents
      .listQueue(alpha.id)
      .deliveries.find(
        (delivery) => delivery.sender.kind === "agent" && delivery.replyToMessageId === request.messageId,
      );
    assert.equal(request.status, "failed", "Only the first new message after a request ends quietly.");
    assert.deepEqual(errorsFor(lead.id, since), [NO_ANSWER]);
    assert.match(note?.text ?? "", /^Status: blocked/u);
    assert.match(note?.text ?? "", /Evidence: none/u, "A failed turn with no step keeps the note without evidence.");
    return { request: request.status, note: note?.text };
  });

  await check("an empty turn on a first request from a teammate that the agent never asked still fails", async () => {
    const since = events.length;
    const alphaBefore = new Set(agents.listQueue(alpha.id).deliveries.map((delivery) => delivery.id));
    const betaBefore = new Set(agents.listQueue(beta.id).deliveries.map((delivery) => delivery.id));
    await runCauseEffect(
      agents.sendMessage({
        agentId: beta.id,
        text: `Ask Anchor. ${calls({
          tool: "send_message",
          arguments: { recipientAgentIds: [alpha.id], text: "EMPTY-TURN first question", expectsReply: true },
        })}`,
      }),
    );
    const request = await waitFor("the request to end", () =>
      agents
        .listQueue(alpha.id)
        .deliveries.find(
          (delivery) => !alphaBefore.has(delivery.id) && delivery.sender.kind === "agent" && ended(delivery.status),
        ),
    );
    const note = await waitFor("the note to the asker to end", () =>
      agents
        .listQueue(beta.id)
        .deliveries.find(
          (delivery) =>
            !betaBefore.has(delivery.id) &&
            delivery.sender.kind === "agent" &&
            delivery.replyToMessageId === request.messageId &&
            ended(delivery.status),
        ),
    );
    await waitFor("both agents to be idle", () =>
      [alpha.id, beta.id].every((id) => agents.listQueue(id).deliveries.every((d) => ended(d.status))),
    );
    assert.equal(request.status, "failed", "The first request still fails.");
    assert.deepEqual(errorsFor(alpha.id, since), [NO_ANSWER]);
    assert.match(note.text, /^Status: blocked/u);
    return { request: request.status, note: note.text };
  });

  await check("in a thread, an empty lead turn after a teammate result runs once more", async () => {
    const outcome = await askTeammateInThread(lead.id, alpha.id, "thread-empty-once");
    assert.deepEqual(
      outcome.turns.map((turn) => [turn.model, turn.empty]),
      [
        [PRIMARY, true],
        [PRIMARY, false],
      ],
      JSON.stringify(outcome),
    );
    assert.equal(outcome.outcome, "completed");
    assert.equal(outcome.error, null, "The thread does not fail.");
    assert.equal(outcome.answer, "Team done.");
    assert.deepEqual(outcome.errors, []);
    return outcome;
  });

  await check("in a thread, a second empty run of the same result shows the error", async () => {
    const outcome = await askTeammateInThread(lead.id, alpha.id, "thread-empty-always");
    assert.equal(outcome.turns.length, 2, `The result runs again only once: ${JSON.stringify(outcome)}`);
    assert.equal(outcome.outcome, "failed");
    assert.equal(outcome.error, TEAMMATE_NO_ANSWER);
    return outcome;
  });

  await check(
    "in a thread, a late result that the agent ends with routine_no_update after its answer stays quiet",
    async () => {
      const outcome = await lateResultInThread(lead.id, alpha.id, beta.id, "late-quiet");
      assert.deepEqual(
        outcome.turns.map((turn) => turn.empty),
        [true],
        `The late result does not run again: ${JSON.stringify(outcome)}`,
      );
      assert.deepEqual(outcome.status, ["completed"]);
      assert.equal(outcome.outcome, "completed", "The thread does not fail.");
      assert.equal(outcome.error, null);
      assert.equal(outcome.answer, "Team done.", "The earlier answer stays the thread's answer.");
      assert.deepEqual(outcome.errors, []);
      return outcome;
    },
  );

  await check(
    "in a thread, routine_no_update after only an acknowledgment still runs once more and fails",
    async () => {
      const outcome = await askTeammateInThread(lead.id, alpha.id, "thread-ack-quiet");
      assert.equal(outcome.turns.length, 2, `The result runs again only once: ${JSON.stringify(outcome)}`);
      assert.equal(outcome.outcome, "failed");
      assert.equal(outcome.error, TEAMMATE_NO_ANSWER);
      return outcome;
    },
  );

  await check("in a thread, a first result after an answer to the person still runs once more and fails", async () => {
    const outcome = await resultAfterUserAnswerInThread(lead.id, beta.id, "late-user");
    assert.equal(outcome.turns.length, 2, `The result runs again only once: ${JSON.stringify(outcome)}`);
    assert.equal(outcome.outcome, "failed");
    assert.equal(outcome.error, TEAMMATE_NO_ANSWER);
    return outcome;
  });

  await check("in a WhatsApp conversation, an empty turn after a teammate result runs once more", async () => {
    const outcome = await askTeammateFromWhatsApp(lead.id, alpha.id, "chat-empty-once");
    assert.deepEqual(
      outcome.turns.map((turn) => [turn.model, turn.empty]),
      [
        [PRIMARY, true],
        [PRIMARY, false],
      ],
      JSON.stringify(outcome),
    );
    assert.deepEqual(
      outcome.ends.filter((end) => end.followUp),
      [{ status: "completed", followUp: true, answer: "Team done." }],
      "The conversation gets the answer, and no end of the empty run.",
    );
    assert.deepEqual(outcome.errors, []);
    return outcome;
  });

  await check("in a WhatsApp conversation, a second empty run of the same result fails the request", async () => {
    const outcome = await askTeammateFromWhatsApp(lead.id, alpha.id, "chat-empty-always");
    assert.equal(outcome.turns.length, 2, `The result runs again only once: ${JSON.stringify(outcome)}`);
    assert.deepEqual(
      outcome.ends.filter((end) => end.followUp),
      [{ status: "failed", followUp: true, answer: null }],
    );
    assert.deepEqual(outcome.errors, [TEAMMATE_NO_ANSWER]);
    return outcome;
  });

  const personInThread = async (text: string) => {
    const since = events.length;
    const before = fakeTurns().length;
    const task = await runCauseEffect(agents.startTask({ agentId: lead.id, text }));
    const ended = await waitFor("the thread's turn to end and the thread to be idle", () => {
      const turnEnded = events
        .slice(since)
        .some(
          (event) =>
            event.type === "thread-turn-completed" &&
            event.taskId === task.id &&
            (event.turn.status === "completed" || event.turn.status === "failed"),
        );
      const entry = agents.listTasks(lead.id).tasks.find((candidate) => candidate.id === task.id);
      return turnEnded && entry?.state === "idle" ? entry : null;
    });
    const assistant = agents.readTask(lead.id, task.id).messages.filter((message) => message.author === "assistant");
    return {
      runs: fakeTurns().length - before,
      outcome: ended.outcome,
      error: ended.error,
      rows: assistant.map((message) => ({ itemType: message.itemType, text: message.text })),
    };
  };

  await check("in a thread, narration after the last step becomes the answer of an empty turn", async () => {
    const outcome = await personInThread("NARRATION-AFTER-STEP");
    assert.equal(outcome.runs, 1, `The turn does not run again: ${JSON.stringify(outcome)}`);
    assert.equal(outcome.outcome, "completed");
    assert.equal(outcome.error, null);
    assert.deepEqual(outcome.rows, [{ itemType: "final_answer", text: "The folder holds two files." }]);
    return outcome;
  });

  await check("in a thread, an empty turn with narration only before its step ends as before", async () => {
    const outcome = await personInThread("NARRATION-BEFORE-STEP");
    assert.equal(outcome.runs, 1, `A turn that ran a step does not run again: ${JSON.stringify(outcome)}`);
    assert.equal(outcome.outcome, "completed");
    assert.equal(outcome.error, null);
    assert.equal(
      outcome.rows.some((row) => row.itemType !== "commentary" && row.text.trim() !== ""),
      false,
      "The narration before the step stays a step.",
    );
    return outcome;
  });

  await check("in the agent's own chat, narration after the last step becomes the stored answer", async () => {
    const since = events.length;
    const before = fakeTurns().length;
    const receipt = await runCauseEffect(agents.sendMessage({ agentId: lead.id, text: "NARRATION-AFTER-STEP" }));
    const deliveryId = receipt.deliveries[0]?.id;
    assert.ok(deliveryId);
    const delivery = await waitFor("the message to end", () => {
      const found = mailbox.getDelivery(deliveryId)?.delivery;
      return ended(found?.status) ? found : null;
    });
    const turnRows = (messages: readonly ConversationMessage[]) =>
      messages
        .filter((message) => message.author === "assistant" && message.turnId === delivery.turnId)
        .map((message) => ({ itemType: message.itemType, text: message.text }));
    const published = events
      .slice(since)
      .findLast((event) => event.type === "conversation" && event.snapshot.agentId === lead.id);
    const outcome = {
      runs: fakeTurns().length - before,
      status: delivery.status,
      errors: errorsFor(lead.id, since),
      published: published?.type === "conversation" ? turnRows(published.snapshot.messages) : null,
      stored: turnRows((await runCauseEffect(agents.readConversationPageFor(lead.id, "owner"))).messages),
    };
    const answer = [{ itemType: "final_answer", text: "The folder holds two files." }];
    assert.equal(outcome.runs, 1, `The turn does not run again: ${JSON.stringify(outcome)}`);
    assert.equal(outcome.status, "completed");
    assert.deepEqual(outcome.errors, []);
    assert.deepEqual(outcome.published, answer, "The chat shows the narration as the answer.");
    assert.deepEqual(outcome.stored, answer, "A reload shows the narration as the answer.");
    return outcome;
  });

  await check("a teammate's empty turn after a step still sends the note of its work", async () => {
    const before = new Set(agents.listQueue(lead.id).deliveries.map((delivery) => delivery.id));
    await runCauseEffect(
      agents.sendMessage({
        agentId: lead.id,
        text: `Ask the team. ${calls({
          tool: "send_message",
          arguments: { recipientAgentIds: [alpha.id], text: "NARRATION-BEFORE-STEP", expectsReply: true },
        })}`,
      }),
    );
    const result = await waitFor("the teammate's result to end", () => {
      const found = newResults(lead.id, before)[0];
      return found && ended(found.status) ? found : null;
    });
    await waitFor("the lead to be idle", () => agents.listQueue(lead.id).deliveries.every((d) => ended(d.status)));
    assert.match(result.text, /Status: blocked/u, `The lead gets the note: ${result.text}`);
    assert.match(result.text, /Tool steps in the turn: 1/u);
    return { status: result.status, text: result.text };
  });

  await check("a teammate turn that fails after a step sends the steps it did with the failure", async () => {
    const before = new Set(agents.listQueue(lead.id).deliveries.map((delivery) => delivery.id));
    const alphaBefore = new Set(agents.listQueue(alpha.id).deliveries.map((delivery) => delivery.id));
    await runCauseEffect(
      agents.sendMessage({
        agentId: lead.id,
        text: `Ask the team. ${calls({
          tool: "send_message",
          arguments: { recipientAgentIds: [alpha.id], text: "STEP-THEN-FAIL", expectsReply: true },
        })}`,
      }),
    );
    const result = await waitFor("the failure note to end", () => {
      const found = newResults(lead.id, before)[0];
      return found && ended(found.status) ? found : null;
    });
    await waitFor("the lead to be idle", () => agents.listQueue(lead.id).deliveries.every((d) => ended(d.status)));
    const request = agents
      .listQueue(alpha.id)
      .deliveries.find((delivery) => !alphaBefore.has(delivery.id) && delivery.sender.kind === "agent");
    assert.equal(request?.status, "failed", "The request stays failed.");
    assert.match(result.text, /^Status: blocked/u, `The lead gets the note: ${result.text}`);
    assert.match(result.text, /failed after it did work/u);
    assert.match(result.text, /The upstream service refused the call\./u);
    assert.match(result.text, /Tool steps in the turn: 1/u);
    assert.match(result.text, /Check the steps and files above first/u);
    assert.doesNotMatch(result.text, /The user must fix the cause/u);
    return { request: request?.status, text: result.text };
  });

  await check("in a channel, an empty lead turn runs once more and its answer completes the task", async () => {
    const outcome = await askInChannel(lead.id, "channel-empty-once");
    assert.deepEqual(
      outcome.turns.map((turn) => [turn.model, turn.empty]),
      [
        [PRIMARY, true],
        [PRIMARY, false],
      ],
      JSON.stringify(outcome),
    );
    assert.deepEqual(
      outcome.turns.map((turn) => turn.emptyNote === true),
      [false, false],
      "A channel task keeps its own second run, with no empty-turn note.",
    );
    assert.equal(outcome.state, "completed", JSON.stringify(outcome));
    assert.equal(outcome.error, null);
    assert.equal(outcome.reply, "Team done.");
    return outcome;
  });

  await check("in a channel, a second empty run fails the task with the channel's text", async () => {
    const outcome = await askInChannel(lead.id, "channel-empty-always");
    assert.equal(outcome.turns.length, 2, `The task runs again only once: ${JSON.stringify(outcome)}`);
    assert.equal(outcome.state, "failed");
    assert.equal(outcome.error, CHANNEL_NO_ANSWER);
    return outcome;
  });

  await check("an opted-in channel retries an empty turn three times before switching to the backup", async () => {
    const worker = await createAgent("Retry agent");
    await runCauseEffect(
      agents.updateAgent({
        agentId: worker.id,
        backupModels: {
          automatic: true,
          order: [
            { provider: "codex", model: PRIMARY },
            { provider: "codex", model: BACKUP },
          ],
        },
      }),
    );
    const outcome = await askInChannel(worker.id, "channel-retry-backup");
    assert.deepEqual(
      outcome.turns.map((turn) => turn.model),
      [PRIMARY, PRIMARY, PRIMARY, PRIMARY, BACKUP],
    );
    assert.equal(outcome.state, "completed");
    assert.equal(outcome.reply, "Team done.");
    return outcome;
  });

  const narrationInChannel = async (mode: string) => {
    const outcome = await askInChannel(lead.id, mode);
    const runs = fakeTurns().filter((turn) => turn.mode === mode).length;
    const notes = agents.channels.store
      .messages(outcome.channelId)
      .filter((entry) => entry.author.kind === "agent" && entry.message.text === "The folder holds two files.")
      .map((entry) => entry.message.itemType ?? null);
    return { ...outcome, runs, notes };
  };

  await check(
    "in a channel, a turn with only narration and no step completes with the narration as its result",
    async () => {
      const outcome = await narrationInChannel("channel-narration-only");
      assert.equal(outcome.runs, 1, `The task does not run again: ${JSON.stringify(outcome)}`);
      assert.equal(outcome.state, "completed", JSON.stringify(outcome));
      assert.equal(outcome.error, null);
      assert.equal(outcome.reply, "The folder holds two files.");
      assert.equal(outcome.notes.length, 1, `The channel shows the narration once: ${JSON.stringify(outcome)}`);
      return outcome;
    },
  );

  await check("in a channel, narration after a step stays a progress note", async () => {
    const outcome = await narrationInChannel("channel-narration-after-step");
    assert.equal(outcome.runs, 1, `The task does not run again: ${JSON.stringify(outcome)}`);
    assert.equal(outcome.state, "completed", JSON.stringify(outcome));
    assert.equal(outcome.error, null);
    assert.deepEqual(outcome.notes, ["commentary"], `The narration is not the result: ${JSON.stringify(outcome)}`);
    return outcome;
  });

  await check(
    "an empty turn for a teammate result that a restart gave again after its turn started ends quietly",
    async () => {
      const outcome = await askTeam(lead.id, [alpha.id], "restart-replay");
      assert.deepEqual(
        outcome.turns.map((turn) => turn.empty),
        [false, true],
        `The result runs again once after the restart and not after its empty turn: ${JSON.stringify(outcome)}`,
      );
      assert.deepEqual(
        outcome.results.map((result) => result.status),
        ["completed"],
      );
      assert.ok(
        !outcome.errors.includes(TEAMMATE_NO_ANSWER),
        `No error shows for the replayed result: ${JSON.stringify(outcome)}`,
      );
      return outcome;
    },
  );

  await check("the answer of the agent's own task shows in the main chat with no report turn", async () => {
    const mode = "report-quiet";
    const since = events.length;
    const taskAnswers = async () =>
      (await runCauseEffect(agents.readConversation(lead.id))).messages.filter((message) =>
        message.id.startsWith("task-report:"),
      );
    const before = new Set((await taskAnswers()).map((message) => message.id));
    await runCauseEffect(agents.sendMessage({ agentId: lead.id, text: `ASK-LEAD-TASK mode:${mode}` }));
    await waitFor("the task turn to end", () =>
      events
        .slice(since)
        .some(
          (event) =>
            event.type === "thread-turn-completed" &&
            event.turn.agentId === lead.id &&
            event.turn.status === "completed",
        ),
    );
    await waitFor("the lead to be idle", () => agents.listQueue(lead.id).deliveries.every((d) => ended(d.status)));
    const shown = (await taskAnswers()).filter((message) => !before.has(message.id));
    const outcome = {
      turns: fakeTurns().filter((turn) => turn.kind === "report" && turn.mode === mode),
      errors: errorsFor(lead.id, since),
      shown: shown.map((message) => message.text),
    };
    assert.deepEqual(outcome.shown, ["All good."], `The task answer shows once: ${JSON.stringify(outcome)}`);
    assert.equal(outcome.turns.length, 0, `No report turn runs: ${JSON.stringify(outcome)}`);
    assert.deepEqual(outcome.errors, [], `No error shows: ${JSON.stringify(outcome)}`);
    return outcome;
  });

  await check("an empty turn for a task report that a teammate waits for does not end quietly", async () => {
    const outcome = await taskReportTurn(lead.id, "report-held", () =>
      runCauseEffect(
        agents.sendMessage({
          agentId: alpha.id,
          text: `Ask the lead. ${calls({
            tool: "send_message",
            arguments: { recipientAgentIds: [lead.id], text: "ASK-LEAD-TASK mode:report-held", expectsReply: true },
          })}`,
        }),
      ),
    );
    assert.ok(
      outcome.completed.status === "failed" && outcome.completed.quiet !== true,
      `The report turn keeps its old end: ${JSON.stringify(outcome)}`,
    );
    assert.ok(outcome.errors.includes(NO_ANSWER), `The error still shows: ${JSON.stringify(outcome)}`);
    assert.ok(
      outcome.rows.some((row) => row.author === "system" && row.text.includes("OpenBot note")),
      `The waiting teammate gets the OpenBot note: ${JSON.stringify(outcome)}`,
    );
    const note = await waitFor("the OpenBot note in the teammate's queue", () =>
      agents
        .listQueue(alpha.id)
        .deliveries.find(
          (delivery) =>
            delivery.sender.kind === "agent" &&
            delivery.sender.agentId === lead.id &&
            delivery.text.includes("OpenBot note"),
        ),
    );
    return { ...outcome, teammateNote: note.text };
  });

  for (const [mode, form] of [
    ["report-member", "an empty completion"],
    ["report-member-error", "an empty_answer error"],
  ] as const)
    await check(`${form} for the report of a task that a remote member started ends quietly`, async () => {
      const outcome = await taskReportTurn(lead.id, mode, () =>
        runCauseEffect(agents.sendMessage({ agentId: lead.id, text: `ASK-LEAD-TASK mode:${mode}` }, REMOTE_MEMBER)),
      );
      const reportTurnId = outcome.turns[0]?.turnId ?? "";
      const reportMessage = [
        ...mailbox.completedDeliveriesOfTurn(lead.id, reportTurnId),
        ...mailbox.failedDeliveriesOfTurn(lead.id, reportTurnId),
      ].at(0)?.delivery.messageId;
      const requesterIds = reportMessage ? mailbox.requesterIds(reportMessage) : [];
      assert.ok(
        requesterIds.includes(REMOTE_MEMBER.id),
        `The report carries the remote member as requester: ${JSON.stringify(outcome)}`,
      );
      assert.deepEqual(outcome.errors, [], `No error shows: ${JSON.stringify(outcome)}`);
      assert.ok(
        outcome.completed.status === "completed" && outcome.completed.quiet === true,
        `The report turn completes quietly: ${JSON.stringify(outcome)}`,
      );
      assert.deepEqual(outcome.rows, [], `The main chat gets no new row: ${JSON.stringify(outcome)}`);
      return { ...outcome, requesterIds };
    });

  await check("an empty turn for a task report whose teammate already has its answer ends quietly", async () => {
    const reportStarted = () => fakeTurns().some((turn) => turn.kind === "report" && turn.mode === "report-answered");
    const outcome = await taskReportTurn(lead.id, "report-answered", async () => {
      try {
        await runCauseEffect(
          agents.sendMessage({
            agentId: alpha.id,
            text: `Ask the lead. ${calls({
              tool: "send_message",
              arguments: {
                recipientAgentIds: [lead.id],
                text: "ASK-LEAD-TASK mode:report-answered",
                expectsReply: true,
              },
            })}`,
          }),
        );
        await waitFor("the report turn to start", reportStarted);
        const request = agents
          .listQueue(lead.id)
          .deliveries.find(
            (delivery) =>
              delivery.sender.kind === "agent" &&
              delivery.sender.agentId === alpha.id &&
              delivery.text.includes("mode:report-answered"),
          );
        assert.ok(request, "The teammate's request is in the lead's queue.");
        const reportTurnId = fakeTurns().findLast((turn) => turn.kind === "report")?.turnId;
        const report = reportTurnId ? mailbox.findDeliveriesByTurn(lead.id, reportTurnId).at(0) : undefined;
        assert.ok(
          report && mailbox.heldRequestIdsOf(report.delivery.messageId).includes(request.messageId),
          "The report holds the teammate's request.",
        );
        await runCauseEffect(
          mailbox.enqueue({
            sender: { kind: "agent", agentId: lead.id },
            recipientAgentIds: [alpha.id],
            text: "Here is the answer.",
            replyToMessageId: request.messageId,
            expectsReply: false,
            idempotencyKey: "e2e-report-answered-reply",
          }),
        );
      } finally {
        await writeFile(`${releaseFile}-report-answered`, "");
      }
    });
    assert.ok(
      outcome.completed.status === "completed" && outcome.completed.quiet === true,
      `The report turn completes quietly: ${JSON.stringify(outcome)}`,
    );
    assert.deepEqual(outcome.errors, [], `No error shows: ${JSON.stringify(outcome)}`);
    assert.deepEqual(outcome.rows, [], `The main chat gets no new row: ${JSON.stringify(outcome)}`);
    return outcome;
  });

  await check("two task reports that wait for the busy lead start one quiet turn", async () => {
    const mode = "report-batch";
    const before = new Set(agents.listQueue(lead.id).deliveries.map((delivery) => delivery.id));
    const waitingReports = () =>
      agents
        .listQueue(lead.id)
        .deliveries.filter(
          (delivery) =>
            delivery.sender.kind === "agent" && delivery.sender.agentId === lead.id && !before.has(delivery.id),
        );
    const outcome = await taskReportTurn(lead.id, mode, async () => {
      await runCauseEffect(agents.sendMessage({ agentId: lead.id, text: `ASK-LEAD-TASKS mode:${mode}` }));
      await waitFor("both task reports to wait for the lead", () => {
        const reports = waitingReports();
        return reports.length === 2 && reports.every((delivery) => delivery.status === "queued");
      });
      writeFileSync(`${releaseFile}-${mode}`, "");
    });
    const reports = waitingReports();
    assert.equal(outcome.turns.length, 1, `One turn reads both reports: ${JSON.stringify(outcome)}`);
    assert.deepEqual(
      reports.map((delivery) => [delivery.status, delivery.turnId]),
      [
        ["completed", outcome.completed.turnId],
        ["completed", outcome.completed.turnId],
      ],
      `Both reports complete in that turn: ${JSON.stringify(reports)}`,
    );
    assert.ok(
      outcome.completed.status === "completed" && outcome.completed.quiet === true,
      `The report turn completes quietly: ${JSON.stringify(outcome)}`,
    );
    assert.deepEqual(outcome.errors, [], `No error shows: ${JSON.stringify(outcome)}`);
    assert.deepEqual(outcome.rows, [], `The main chat gets no new row: ${JSON.stringify(outcome)}`);
    return { ...outcome, reports: reports.map((delivery) => delivery.id) };
  });

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  report.checkedAt = new Date().toISOString();
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  for (const entry of report.checks) process.stdout.write(`PASS ${entry.name}\n`);
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
