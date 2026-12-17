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

const OUT = resolve(import.meta.dirname, "../.openbot-build/teammate-message-task-result-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-teammate-message-task-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");
const taskFile = join(root, "task-id.txt");
const releaseFile = join(root, "release");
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
const { appendFileSync, existsSync, readFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.175.0\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
const TASK = ${JSON.stringify(taskFile)};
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
const log = (entry) => appendFileSync(LOG, JSON.stringify(entry) + "\\n");
const decide = (text) => {
  if (text.includes(${JSON.stringify(THREAD_TITLE_MARKER)})) return { kind: "title", calls: [], reply: '{"title":"Work"}' };
  const named = /<<CALLS([\\s\\S]*?)CALLS>>/.exec(text);
  if (named) return { kind: "calls", calls: JSON.parse(named[1].replace("TASK-ID", existsSync(TASK) ? readFileSync(TASK, "utf8") : "none")), reply: "Asked." };
  const report = /Task report from OpenBot[\\s\\S]*QA done for ([a-z-]+)/.exec(text);
  if (report) return { kind: "report", mode: report[1], calls: [], reply: "FINAL-" + report[1] + " Status: done" };
  const slow = /QA-SLOW mode:([a-z-]+)/.exec(text);
  if (slow) return { kind: "task", mode: slow[1], calls: [], hold: true, reply: "QA done for " + slow[1] };
  const work = /QA-WORK mode:([a-z-]+)/.exec(text);
  if (work) return { kind: "task", mode: work[1], calls: [], reply: "QA done for " + work[1] };
  const request = /QA-REQUEST mode:([a-z-]+)/.exec(text);
  if (request) {
    const taskId = existsSync(TASK) ? readFileSync(TASK, "utf8") : "none";
    return { kind: "request", mode: request[1], calls: [{ tool: "message_task", arguments: { taskId, text: "QA-WORK mode:" + request[1] } }], reply: "Started." };
  }
  return { kind: "chat", calls: [], reply: "Noted." };
};
const finish = (turn) => {
  if (turn.hold && !existsSync(RELEASE)) return setTimeout(() => finish(turn), 20);
  const { threadId, turnId } = turn;
  write({ method: "item/completed", params: { threadId, turnId, item: { type: "agentMessage", id: "message-" + turnId, text: turn.reply, phase: "final_answer" } } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
};
const callNext = (turn) => {
  const call = turn.calls.shift();
  if (!call) return setTimeout(() => finish(turn), 20);
  const id = "tool-" + turn.turnId + "-" + turn.calls.length;
  waiting.set(id, { turn, tool: call.tool });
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
      if (turn.kind !== "title") log({ type: "turn", turnId, kind: turn.kind, mode: turn.mode ?? null });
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
        const { turn, tool } = waiting.get(message.id);
        waiting.delete(message.id);
        log({ type: "tool", tool, mode: turn.mode ?? null, result: JSON.stringify(message.result ?? message.error ?? null) });
        callNext(turn);
      }
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

interface FakeEntry {
  type: "turn" | "tool";
  kind?: string;
  tool?: string;
  mode: string | null;
  result?: string;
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

function fakeEntries(): FakeEntry[] {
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

const turnsOf = (kind: string, mode: string) =>
  fakeEntries().filter((entry) => entry.type === "turn" && entry.kind === kind && entry.mode === mode);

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

const calls = (list: unknown[]) => `<<CALLS${JSON.stringify(list)}CALLS>>`;
const fromTester = (messages: readonly ConversationMessage[], testerId: string) =>
  messages.filter((message) => message.senderAgentId === testerId).map((message) => message.text.trim());
const shownDirectly = (messages: readonly ConversationMessage[], mode: string) =>
  messages.filter((message) => message.id.startsWith("task-report:") && message.text.includes(`QA done for ${mode}`))
    .length;

try {
  await runCauseEffect(agents.initialize());
  const lead = await createAgent("Lead");
  const tester = await createAgent("Tester");

  await runCauseEffect(
    agents.sendMessage({
      agentId: tester.id,
      text: `Start a QA thread. ${calls([{ tool: "start_task", arguments: { title: "QA", brief: "QA-WORK mode:own" } }])}`,
    }),
  );
  const task = await waitFor("the tester's task", () => agents.listTasks(tester.id).tasks[0]);
  writeFileSync(taskFile, task.id);
  await waitFor("the own task answer", async () =>
    shownDirectly((await runCauseEffect(agents.readConversation(tester.id))).messages, "own"),
  );
  await waitFor("the agents to be idle after the own task", () => idle(lead.id) && idle(tester.id));
  const ownDetail = {
    shownDirectly: shownDirectly((await runCauseEffect(agents.readConversation(tester.id))).messages, "own"),
    reportTurns: turnsOf("report", "own").length,
  };
  assert.deepEqual(ownDetail, { shownDirectly: 1, reportTurns: 0 }, "A task with no waiting teammate changed.");
  report.checks.push({
    name: "a task that no teammate waits for still shows its answer directly with no report turn",
    passed: true,
    detail: ownDetail,
  });

  for (const mode of ["idle-task", "running-task"]) {
    const before = new Set(
      fromTester((await runCauseEffect(agents.readConversation(lead.id))).messages, tester.id).map(
        (text, index) => `${index}:${text}`,
      ),
    );
    if (mode === "running-task") {
      await runCauseEffect(
        agents.sendMessage({
          agentId: tester.id,
          text: `More work. ${calls([{ tool: "message_task", arguments: { taskId: "TASK-ID", text: "QA-SLOW mode:slow" } }])}`,
        }),
      );
      await waitFor("the slow task turn", () => turnsOf("task", "slow").length > 0);
    }
    await runCauseEffect(
      agents.sendMessage({
        agentId: lead.id,
        text: `Ask the tester. ${calls([
          {
            tool: "send_message",
            arguments: { recipientAgentIds: [tester.id], text: `QA-REQUEST mode:${mode}`, expectsReply: true },
          },
        ])}`,
      }),
    );
    await waitFor(`the ${mode} message_task call`, () =>
      fakeEntries().some((entry) => entry.type === "tool" && entry.tool === "message_task" && entry.mode === mode),
    );
    if (mode === "running-task") writeFileSync(releaseFile, "");
    await waitFor(`the ${mode} final result`, async () =>
      fromTester((await runCauseEffect(agents.readConversation(lead.id))).messages, tester.id).some((text) =>
        text.startsWith(`FINAL-${mode}`),
      ),
    );
    await waitFor(`the ${mode} agents to be idle`, () => idle(lead.id) && idle(tester.id), 60_000);
    const received = fromTester((await runCauseEffect(agents.readConversation(lead.id))).messages, tester.id).filter(
      (text, index) => !before.has(`${index}:${text}`),
    );
    const toolResult =
      fakeEntries().find((entry) => entry.type === "tool" && entry.tool === "message_task" && entry.mode === mode)
        ?.result ?? "";
    const detail = {
      received,
      reportTurns: turnsOf("report", mode).length,
      shownDirectly: shownDirectly((await runCauseEffect(agents.readConversation(tester.id))).messages, mode),
      toolNamesWaitingTeammate: toolResult.includes("Lead still wait for the result"),
    };
    assert.deepEqual(
      received,
      [`FINAL-${mode} Status: done`],
      `${mode}: the lead did not get exactly the final result: ${JSON.stringify(detail)}`,
    );
    assert.equal(detail.reportTurns, 1, `${mode}: the tester did not run one report turn: ${JSON.stringify(detail)}`);
    assert.equal(detail.shownDirectly, 0, `${mode}: the answer was shown directly: ${JSON.stringify(detail)}`);
    assert.equal(
      detail.toolNamesWaitingTeammate,
      true,
      `${mode}: message_task did not name the waiting teammate: ${JSON.stringify(detail)}`,
    );
    report.checks.push({
      name: `${mode}: a teammate request sent to an existing task with message_task gets the task's final result`,
      passed: true,
      detail,
    });
  }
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
