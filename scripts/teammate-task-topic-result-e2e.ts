import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type ConversationMessage, defaultProviderModel } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { THREAD_TITLE_MARKER } from "../src/backend/agent/thread-title";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/teammate-task-topic-result-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-teammate-task-topic-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");
const requestsFile = join(root, "requests.json");
const PRIMARY = defaultProviderModel("codex");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const FAKE_CODEX = `#!/usr/bin/env node
const { appendFileSync, existsSync, readFileSync, writeFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.175.0\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
const REQUESTS = ${JSON.stringify(requestsFile)};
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
const requests = () => (existsSync(REQUESTS) ? JSON.parse(readFileSync(REQUESTS, "utf8")) : {});
const decide = (text) => {
  if (text.includes(${JSON.stringify(THREAD_TITLE_MARKER)})) return { kind: "title", calls: [], reply: '{"title":"Work"}' };
  const report = /Task report from OpenBot[\\s\\S]*QA done for ([a-z-]+)/.exec(text);
  if (report) {
    const mode = report[1];
    const told = text.includes("wait for the result of the request that you started this task for");
    if (mode !== "manual") return { kind: "report", mode, told, calls: [], reply: "FINAL-" + mode + " Status: done" };
    const request = requests()[mode];
    return { kind: "report", mode, told, calls: [{ tool: "send_message", arguments: { recipientAgentIds: [request.from], text: "FINAL-" + mode + " Status: done", expectsReply: false } }], reply: "Sent." };
  }
  const work = /QA-WORK mode:([a-z-]+)/.exec(text);
  if (work && work[1] === "task-note") {
    const request = requests()[work[1]];
    return { kind: "task", mode: work[1], calls: [{ tool: "send_message", arguments: { recipientAgentIds: [request.from], text: "NOTE-task-note Status: partial", expectsReply: false } }], reply: "QA done for " + work[1] };
  }
  if (work) return { kind: "task", mode: work[1], calls: [], reply: "QA done for " + work[1] };
  const request = /QA-REQUEST mode:([a-z-]+)/.exec(text);
  const id = /Message ID: (\\S+)/.exec(text);
  const from = /Message from OpenBot teammate [^\\n]*\\(([^)\\s]+)\\)\\./.exec(text);
  if (request && id && from && !text.includes("<<CALLS")) {
    const mode = request[1];
    const stored = requests();
    stored[mode] = { id: id[1], from: from[1] };
    writeFileSync(REQUESTS, JSON.stringify(stored));
    const ack = { tool: "send_message", arguments: { recipientAgentIds: [from[1]], text: "ACK-" + mode + " Status: partial", replyToMessageId: id[1], expectsReply: false } };
    const start = { tool: "start_task", arguments: { title: "QA " + mode, brief: "QA-WORK mode:" + mode } };
    const calls = mode === "no-ack" ? [start] : mode === "task-then-ack" ? [start, ack] : [ack, start];
    return { kind: "request", mode, calls, reply: "Started." };
  }
  const named = /<<CALLS([\\s\\S]*?)CALLS>>/.exec(text);
  if (named) return { kind: "calls", calls: JSON.parse(named[1]), reply: "Asked." };
  return { kind: "chat", calls: [], reply: "Noted." };
};
const finish = (turn) => {
  const { threadId, turnId } = turn;
  write({ method: "item/completed", params: { threadId, turnId, item: { type: "agentMessage", id: "message-" + turnId, text: turn.reply, phase: "final_answer" } } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
};
const callNext = (turn) => {
  const call = turn.calls.shift();
  if (!call) return setTimeout(() => finish(turn), 20);
  const id = "tool-" + turn.turnId + "-" + turn.calls.length;
  waiting.set(id, turn);
  write({ id, method: "item/tool/call", params: { threadId: turn.threadId, turnId: turn.turnId, callId: "call-" + id, namespace: "openbot", tool: call.tool, arguments: call.arguments || {} } });
};
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: PRIMARY, displayName: "Primary" }] } });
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
      const turn = { threadId: params.threadId, turnId, ...decide(text) };
      if (turn.kind !== "title") appendFileSync(LOG, JSON.stringify({ turnId, kind: turn.kind, mode: turn.mode ?? null, told: turn.told ?? null }) + "\\n");
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      return callNext(turn);
    }
    case "turn/interrupt":
      write({ id: message.id, result: {} });
      return write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: params.turnId, status: "interrupted" } } });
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
  kind: string;
  mode: string | null;
  told: boolean | null;
}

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

const report: {
  checks: { name: string; passed: boolean; detail?: unknown }[];
  passed: boolean;
  checkedAt?: string;
  error?: string;
} = { checks: [], passed: false };

async function waitFor<T>(
  label: string,
  read: () => T | null | undefined | false | Promise<T | null | undefined | false>,
  timeoutMs = 30_000,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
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

const idle = (agentId: string) => agents.listQueue(agentId).deliveries.every((delivery) => ended(delivery.status));

async function createAgent(name: string) {
  const agent = await runCauseEffect(
    agents.createAgent({
      name,
      description: "Checks where a teammate's task result arrives.",
      avatarSeed: name.toLowerCase(),
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await waitFor(`${name}'s thread`, () => store.list().find((entry) => entry.id === agent.id)?.threadId);
  await waitFor(`${name}'s first turn`, () => idle(agent.id));
  return agent;
}

const count = (messages: readonly ConversationMessage[], senderAgentId: string, word: string) =>
  messages.filter((message) => message.senderAgentId === senderAgentId && message.text.includes(word)).length;

try {
  await runCauseEffect(agents.initialize());
  const lead = await createAgent("Lead");
  const tester = await createAgent("Tester");

  for (const mode of ["ack-then-task", "task-then-ack", "manual", "no-ack", "task-note"]) {
    const topic = await runCauseEffect(
      agents.startTask({
        agentId: lead.id,
        text: `Ask the tester. <<CALLS${JSON.stringify([
          {
            tool: "send_message",
            arguments: { recipientAgentIds: [tester.id], text: `QA-REQUEST mode:${mode}`, expectsReply: true },
          },
        ])}CALLS>>`,
      }),
    );
    const finalWord = `FINAL-${mode}`;
    const reportTurn = await waitFor(`the ${mode} task report turn`, () =>
      fakeTurns().find((turn) => turn.kind === "report" && turn.mode === mode),
    );
    await waitFor(`the ${mode} final report`, async () => {
      const main = await runCauseEffect(agents.readConversation(lead.id));
      const side = agents.readTask(lead.id, topic.id);
      return count(main.messages, tester.id, finalWord) + count(side.messages, tester.id, finalWord) > 0;
    });
    await waitFor(`the ${mode} agents to be idle`, () => idle(lead.id) && idle(tester.id));
    const main = await runCauseEffect(agents.readConversation(lead.id));
    const side = agents.readTask(lead.id, topic.id);
    const detail = {
      ackInTopic: count(side.messages, tester.id, `ACK-${mode}`),
      ackInMain: count(main.messages, tester.id, `ACK-${mode}`),
      finalInTopic: count(side.messages, tester.id, finalWord),
      finalInMain: count(main.messages, tester.id, finalWord),
      reportTurnToldOpenBotSends: reportTurn.told,
    };
    assert.equal(detail.finalInMain, 0, `${mode}: the final report reached the lead's main chat.`);
    assert.equal(detail.finalInTopic, 1, `${mode}: the topic did not get the final report exactly once.`);
    assert.equal(detail.ackInMain, 0, `${mode}: the acknowledgement reached the lead's main chat.`);
    assert.equal(detail.ackInTopic, mode === "no-ack" ? 0 : 1, `${mode}: the topic did not get the acknowledgement.`);
    assert.equal(
      detail.reportTurnToldOpenBotSends,
      true,
      `${mode}: the report turn was not told that OpenBot sends it.`,
    );
    report.checks.push({ name: `${mode}: the final report reaches the requesting topic`, passed: true, detail });
  }

  const testerTask = agents.listTasks(tester.id).tasks.find((task) => task.title === "QA manual");
  assert.ok(testerTask, "The tester's manual task is missing.");
  const stillOpen = mailbox.openRequestsHeldByTask(tester.id, testerTask.id);
  assert.deepEqual(stillOpen, [], "The report that the teammate sent itself left its request open for a second relay.");
  report.checks.push({
    name: "manual: the report that the teammate sends itself closes the request that its task holds",
    passed: true,
    detail: { openRequestsHeldByTask: stillOpen.length },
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
  for (const entry of report.checks) process.stdout.write(`PASS ${entry.name} ${JSON.stringify(entry.detail)}\n`);
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
