import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  AGENT_PROVIDERS,
  type AgentEvent,
  type ConversationMessage,
  NO_ANSWER_NOTICE_ITEM_TYPE,
  PLAN_CONTINUATION_ITEM_TYPE,
  routineReportMessageId,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n";
import { createVisibleMessageSearch } from "@openbot/team-client/conversation-visibility";
import { userErrorMessage } from "@openbot/user-errors";
import { Effect } from "effect";
import { THREAD_TITLE_MARKER } from "../src/backend/agent/thread-title";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { VaultItems } from "../src/backend/vault-items";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/plan-continuation-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-plan-continuation-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");
const NOTE_MARKER = "OpenBot note, not a message from the user";
const CHECK_MARKER = "OpenBot finish check";
const CUT_OFF = "Incomplete response returned, reason: max_messages";
const STREAM_DROPPED = "stream disconnected before completion: Connection reset by peer (os error 54)";

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { projectChatMessages } = await import("../apps/mobile/src/features/chat/model/chat-messages");
const desktopProjection = "../src/renderer/src/app-message-projection";
const { toAgentMessages }: { toAgentMessages(messages: readonly ConversationMessage[]): { id: string }[] } =
  await import(desktopProjection);
const { AgentApiKeys } = await import("../src/backend/agent-api-keys");
const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { VaultService } = await import("../src/main/vault-service");
const { VaultStore } = await import("../src/main/vault-store");

type StepStatus = "pending" | "inProgress" | "completed";

interface FakeTurn {
  steps: [string, StepStatus][];
  planUpdate?: "cleared" | "untracked";
  answer?: string;
  noAnswer?: boolean;
  cutOff?: string;
  dropsBeforeOutput?: boolean;
  delayMs?: number;
  holdUntil?: string;
  background?: string;
  subagent?: string;
  later?: string;
  commands?: string[];
  screenshots?: string[];
  calls?: { namespace?: string; tool: string; arguments: Record<string, string | string[] | boolean> }[];
}

const plan = (...turns: FakeTurn[]) =>
  `<<PLAN${JSON.stringify(turns).replaceAll("<", "\\u003c").replaceAll(">", "\\u003e")}PLAN>>`;

type Verdict =
  | { verdict: "done" | "continue" | "user" | "blocked" | "waiting"; missing?: string; delayMs?: number }
  | string;

const verdicts = (...answers: Verdict[]) => `<<VERDICT${JSON.stringify(answers)}VERDICT>>`;

const FAKE_CODEX = `#!/usr/bin/env node
const fs = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
const NOTE = ${JSON.stringify(NOTE_MARKER)};
const CHECK = ${JSON.stringify(CHECK_MARKER)};
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
const waiting = new Map();
const timers = new Map();
const scripts = new Map();
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const log = (entry) => fs.appendFileSync(LOG, JSON.stringify(entry) + "\\n");
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const finish = (turn) => {
  timers.delete(turn.turnId);
  const plan = (turn.script.steps || []).map(([step, status]) => ({ step, status }));
  if (plan.length > 0 || turn.script.planUpdate === "cleared") write({ method: "turn/plan/updated", params: { threadId: turn.threadId, turnId: turn.turnId, plan } });
  if (turn.script.planUpdate === "untracked") write({ method: "turn/plan/updated", params: { threadId: turn.threadId, turnId: turn.turnId, untracked: true } });
  (turn.script.commands || []).forEach((command, index) => {
    const step = { type: "commandExecution", id: "command-" + turn.turnId + "-" + index, command, cwd: "/tmp", status: "completed", aggregatedOutput: "", exitCode: 0 };
    write({ method: "item/completed", params: { threadId: turn.threadId, turnId: turn.turnId, item: step } });
  });
  (turn.script.screenshots || []).forEach((imageUrl, index) => {
    const step = { type: "dynamicToolCall", id: "screenshot-" + turn.turnId + "-" + index, tool: "browser", arguments: { action: "screenshot" }, status: "completed", success: true, contentItems: [{ type: "inputText", text: "Took a screenshot." }, { type: "inputImage", imageUrl }] };
    write({ method: "item/completed", params: { threadId: turn.threadId, turnId: turn.turnId, item: step } });
  });
  const item = { type: "agentMessage", id: "message-" + turn.turnId, text: turn.script.answer || "Done.", phase: "final_answer" };
  if (turn.script.cutOff) {
    if (!turn.script.dropsBeforeOutput) write({ method: "item/agentMessage/delta", params: { threadId: turn.threadId, turnId: turn.turnId, itemId: item.id, delta: "First part" } });
    write({ method: "error", params: { threadId: turn.threadId, turnId: turn.turnId, willRetry: false, error: { message: turn.script.cutOff, codexErrorInfo: "other" } } });
    return write({ method: "turn/completed", params: { threadId: turn.threadId, turn: { id: turn.turnId, status: "failed", error: { message: turn.script.cutOff } } } });
  }
  if (turn.script.background) write({ method: "openbot/background-work", params: { threadId: turn.threadId, running: true } });
  if (turn.script.subagent) {
    turn.helper = { id: "subagent-" + turn.turnId, title: turn.script.subagent, agentType: null, prompt: null, status: "running", startedAt: new Date().toISOString(), endedAt: null, steps: [], error: null, background: true };
    write({ method: "turn/subagents/updated", params: { threadId: turn.threadId, turnId: turn.turnId, subagents: [turn.helper] } });
  }
  if (!turn.script.noAnswer) write({ method: "item/completed", params: { threadId: turn.threadId, turnId: turn.turnId, item } });
  write({ method: "turn/completed", params: { threadId: turn.threadId, turn: { id: turn.turnId, status: "completed" } } });
  if (turn.script.background) finishBackground(turn);
};
const finishBackground = (turn) => {
  const { threadId, script, helper } = turn;
  if (!fs.existsSync(script.background)) return setTimeout(() => finishBackground(turn), 25);
  if (helper) write({ method: "turn/subagents/updated", params: { threadId, turnId: turn.turnId, subagents: [{ ...helper, status: "completed", endedAt: new Date().toISOString() }] } });
  const turnId = "turn-" + process.pid + "-" + (++turns);
  write({ method: "turn/started", params: { threadId, turn: { id: turnId }, unprompted: true, continues: [turn.turnId] } });
  write({ method: "item/completed", params: { threadId, turnId, item: { type: "agentMessage", id: "message-" + turnId, text: script.later || "Done.", phase: "final_answer" } } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
  write({ method: "openbot/background-work", params: { threadId, running: false } });
};
const callNext = (turn) => {
  const call = turn.calls.shift();
  if (!call) {
    const end = () => timers.set(turn.turnId, setTimeout(() => finish(turn), turn.script.delayMs || 5));
    const hold = turn.script.holdUntil;
    const wait = () => (fs.existsSync(hold) ? end() : timers.set(turn.turnId, setTimeout(wait, 25)));
    return hold ? wait() : end();
  }
  const id = "tool-" + turn.turnId + "-" + turn.calls.length;
  waiting.set(id, turn);
  write({ id, method: "item/tool/call", params: { threadId: turn.threadId, turnId: turn.turnId, callId: "call-" + id, namespace: call.namespace || "openbot", tool: call.tool, arguments: call.arguments } });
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
      const turnId = "turn-" + process.pid + "-" + (++turns);
      const text = (params.input || []).map((item) => item.text || "").join("\\n");
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      if (text.includes(${JSON.stringify(THREAD_TITLE_MARKER)})) {
        return finish({ threadId: params.threadId, turnId, script: { steps: [], answer: '{"title":"Work"}' } });
      }
      if (text.includes(CHECK)) {
        const named = /<<VERDICT([\\s\\S]*?)VERDICT>>/.exec(text);
        const key = named ? named[1] : "";
        const earlier = fs.existsSync(LOG)
          ? fs.readFileSync(LOG, "utf8").split("\\n").filter(Boolean).map((line) => JSON.parse(line)).filter((entry) => entry.method === "check" && entry.key === key).length
          : 0;
        const answers = named ? JSON.parse(named[1]) : [];
        const chosen = answers[earlier] ?? { verdict: "done" };
        log({ method: "check", key, text });
        const { delayMs, ...verdict } = typeof chosen === "string" ? {} : chosen;
        const answer = typeof chosen === "string" ? chosen : JSON.stringify(verdict);
        const checked = { threadId: params.threadId, turnId, script: { steps: [], answer } };
        return delayMs ? timers.set(turnId, setTimeout(() => finish(checked), delayMs)) : finish(checked);
      }
      const note = text.includes(NOTE);
      if (!note) {
        const named = /<<PLAN([\\s\\S]*?)PLAN>>/.exec(text.split("--- current message ---").at(-1).split("--- collaborator message ---").at(-1));
        scripts.set(params.threadId, named ? JSON.parse(named[1]) : []);
      }
      const script = (scripts.get(params.threadId) || []).shift() || { steps: [] };
      log({ method: "turn", threadId: params.threadId, turnId, note, text });
      const turn = { threadId: params.threadId, turnId, script, calls: [...(script.calls || [])] };
      return callNext(turn);
    }
    case "turn/interrupt": {
      clearTimeout(timers.get(params.turnId));
      timers.delete(params.turnId);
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
        log({ method: "toolResult", result: message.result });
        callNext(turn);
      }
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

const report: {
  checks: { name: string; passed: boolean; detail?: unknown }[];
  notChecked: string[];
  passed: boolean;
  checkedAt?: string;
  error?: string;
} = {
  checks: [],
  notChecked: ["a message sent in the short gap before a continuation starts (check 7 covers the same rule)"],
  passed: false,
};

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

interface LoggedTurn {
  method: string;
  threadId: string;
  turnId: string;
  note: boolean;
  text: string;
}

function loggedTurns(): LoggedTurn[] {
  let text = "";
  try {
    text = readFileSync(fakeLog, "utf8");
  } catch {
    return [];
  }
  return completeLines(text)
    .filter(Boolean)
    .map((line): LoggedTurn => JSON.parse(line))
    .filter((entry) => entry.method === "turn");
}

function loggedChecks(): { text: string }[] {
  let text = "";
  try {
    text = readFileSync(fakeLog, "utf8");
  } catch {
    return [];
  }
  return completeLines(text)
    .filter(Boolean)
    .map((line): { method: string; text: string } => JSON.parse(line))
    .filter((entry) => entry.method === "check");
}

async function check(name: string, run: () => Promise<unknown>) {
  const detail = await run();
  report.checks.push({ name, passed: true, detail });
}

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });

function openService(dataPath = userData, vaultItems: VaultItems | null = null) {
  const database = new OpenBotDatabase(dataPath);
  const store = new AgentStore(dataPath, home, database);
  const mailbox = new MailboxStore(dataPath, store.sharedRoot, store.database);
  const service = new AgentService({
    store,
    mailbox,
    browser,
    preferredProvider: "codex",
    offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
    finishCheck: true,
    vaultItems,
    agentApiKeys: new AgentApiKeys(join(root, "agent-api-keys")),
  });
  const events: AgentEvent[] = [];
  service.on("event", (event) => events.push(event));
  return { database, store, mailbox, service, events };
}

let current = openService();

const ended = (status: string | undefined) =>
  status === "completed" || status === "failed" || status === "interrupted" || status === "cancelled";

async function createAgent(name: string) {
  const { service } = current;
  const agent = await runCauseEffect(
    service.createAgent({
      name,
      description: "Checks the automatic plan continuation.",
      avatarSeed: name.toLowerCase(),
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await waitFor(`${name}'s first turn`, () =>
    service.listQueue(agent.id).deliveries.every((delivery) => ended(delivery.status)),
  );
  return agent;
}

async function send(agentId: string, text: string, taskId?: string): Promise<string> {
  const receipt = await runCauseEffect(
    current.service.sendMessage({ agentId, text, attachmentDraftIds: [], ...(taskId ? { taskId } : {}) }),
  );
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, "The message has a delivery.");
  return deliveryId;
}

const turnEvent = (type: "turn-started" | "turn-completed", turnId: string) =>
  current.events.some((event) => event.type === type && event.turnId === turnId);

function settled(deliveryId: string, timeoutMs?: number) {
  return waitFor(
    `delivery ${deliveryId} to end`,
    () => {
      const delivery = current.mailbox.getDelivery(deliveryId)?.delivery;
      if (!ended(delivery?.status)) return null;
      const turnId = delivery?.turnId;
      const turnOpen = turnId && turnEvent("turn-started", turnId) && !turnEvent("turn-completed", turnId);
      return turnOpen ? null : delivery?.status;
    },
    timeoutMs,
  );
}

function chatMessages(agentId: string, sideThreadId?: string) {
  const threadId = sideThreadId ?? current.store.list().find((agent) => agent.id === agentId)?.threadId ?? null;
  return current.database.readConversation(agentId, threadId).messages;
}

function continuationLines(agentId: string, sideThreadId?: string) {
  return chatMessages(agentId, sideThreadId).filter(
    (message) => message.itemType === PLAN_CONTINUATION_ITEM_TYPE && !message.id.endsWith(":plan-stopped"),
  );
}

function stopLines(agentId: string) {
  return chatMessages(agentId).filter(
    (message) => message.itemType === PLAN_CONTINUATION_ITEM_TYPE && message.id.endsWith(":plan-stopped"),
  );
}

function checkContinuationRows(agentId: string, visible: boolean) {
  const messages = chatMessages(agentId);
  const notices = messages.filter((message) => message.itemType === PLAN_CONTINUATION_ITEM_TYPE);
  for (const notice of notices) {
    const page = current.database.searchConversationMessages(notice.text, agentId);
    assert.equal(
      page.results.some(({ message }) => message.id === notice.id),
      visible,
      notice.text,
    );
  }
  for (const rows of [toAgentMessages(messages), projectChatMessages(messages)]) {
    const ids = new Set(rows.map((row) => row.id));
    for (const notice of notices) assert.equal(ids.has(notice.id), visible, notice.text);
  }
}

function errorsFor(agentId: string, since: number) {
  return current.events.slice(since).filter((event) => event.type === "error" && event.agentId === agentId);
}

const turnsSince = (mark: number) => loggedTurns().slice(mark);

const waitsInBackground = (agentId: string) =>
  current.service.getRuntimeSnapshot().backgroundWork?.some((work) => work.agentId === agentId) === true;

const subagentStatus = (agentId: string, title: string, threadId?: string) =>
  chatMessages(agentId, threadId)
    .flatMap((message) => message.subagents ?? [])
    .find((subagent) => subagent.title === title)?.status;

async function startChannelRequest(leadAgentId: string, text: string, ...others: string[]) {
  const actor = { id: "member-e2e", name: "Owner" };
  const channelId = randomUUID();
  const { channels } = current.service;
  await runCauseEffect(
    channels.command(
      {
        type: "save",
        operationId: randomUUID(),
        channelId,
        draft: {
          name: "Corrections",
          title: "Check the output",
          instructions: "",
          members: [leadAgentId, ...others].map((agentId) => ({ agentId })),
          leadAgentId,
        },
      },
      actor,
    ),
  );
  await runCauseEffect(
    channels.command(
      {
        type: "send",
        operationId: randomUUID(),
        channelId,
        text,
        recipientAgentId: leadAgentId,
        replyToMessageId: null,
        attachmentDraftIds: [],
      },
      actor,
    ),
  );
  return { actor, channelId, channels };
}

try {
  await runCauseEffect(current.service.initialize());

  await check("an unfinished channel correction pauses until the user continues it", async () => {
    const worker = await createAgent("Editor");
    const checks = loggedChecks().length;
    const mark = loggedTurns().length;
    const request = "Correct the date and add the heading Results to the report.";
    const text = `${request} ${verdicts({ verdict: "continue", missing: "Add the missing report heading." }, { verdict: "done" })} ${plan(
      {
        steps: [],
        commands: ["read report.md"],
        answer: "I corrected the date. The report still has the old heading.",
      },
    )}`;
    const { actor, channelId, channels } = await startChannelRequest(worker.id, text);
    const task = await waitFor("the channel correction to settle", () =>
      channels.store.tasks(channelId).find((item) => item.state === "completed" || item.state === "paused"),
    );
    assert.equal(task.state, "paused");
    assert.match(task.error ?? "", /unfinished/);
    assert.equal(turnsSince(mark).length, 1);
    const first = loggedChecks().slice(checks);
    assert.equal(first.length, 1);
    assert.ok(first[0]?.text.includes(request));
    assert.ok(first[0]?.text.includes("<answer>\nI corrected the date. The report still has the old heading."));
    assert.ok(first[0]?.text.includes("read report.md"));
    await runCauseEffect(
      channels.command(
        {
          type: "resume",
          operationId: randomUUID(),
          channelId,
          taskId: task.id,
          recipientAgentId: null,
        },
        actor,
      ),
    );
    const resumed = await waitFor("the new channel assignment to settle", () => {
      const item = channels.store.task(channelId, task.id);
      return item && item.revision > task.revision && (item.state === "completed" || item.state === "paused") && item;
    });
    assert.equal(resumed.state, "completed");
    assert.equal(resumed.error, null);
    assert.equal(loggedChecks().length - checks, 2);
    assert.ok(loggedChecks().at(-1)?.text.includes("<earlier-answers>\n--- answer 1 ---\nI corrected the date."));
    assert.equal(turnsSince(mark).length, 2);
    await runCauseEffect(current.service.deleteAgent(worker.id));
    return { before: task.state, after: resumed.state, checks: 2 };
  });

  await check("an unreadable finish verdict does not stop or repeat a channel task", async () => {
    const worker = await createAgent("Reviewer");
    const checks = loggedChecks().length;
    const mark = loggedTurns().length;
    const { channelId, channels } = await startChannelRequest(
      worker.id,
      `Read the title. ${verdicts("invalid verdict")} ${plan({ steps: [], commands: ["read title"], answer: "Final." })}`,
    );
    const task = await waitFor("the channel check to end", () =>
      channels.store.tasks(channelId).find((item) => item.state === "completed" || item.state === "paused"),
    );
    assert.equal(task.state, "completed");
    assert.equal(loggedChecks().length - checks, 1);
    assert.equal(turnsSince(mark).length, 1);
    await runCauseEffect(current.service.deleteAgent(worker.id));
    return { state: task.state };
  });

  await check("an unfinished channel result keeps the lead waiting for the editor", async () => {
    const lead = await createAgent("Coordinator");
    const worker = await createAgent("Writer");
    const checks = loggedChecks().length;
    const release = join(root, "handoff-sent");
    const { channelId, channels } = await startChannelRequest(
      lead.id,
      `Ask the writer to correct the title. ${plan({ steps: [], holdUntil: release, answer: "Waiting for the writer." })}`,
      worker.id,
    );
    const assignment = await waitFor("the assignment of the lead", () =>
      channels.store.assignments(channelId).find((item) => item.state === "running" && item.turnId),
    );
    assert.ok(assignment.turnId && assignment.requestMessageId);
    const result = "The title still says Draft.";
    const expectedResult = "The title must say Final.";
    const task = `Correct the title. ${verdicts({ verdict: "continue", missing: "Replace Draft with Final." })} ${plan({
      steps: [],
      calls: [{ tool: "channel_result", arguments: { text: result } }],
      noAnswer: true,
    })}`;
    await runCauseEffect(
      channels.tool(channelId, lead.id, assignment.turnId, randomUUID(), "channel_assign", {
        recipientAgentId: worker.id,
        task,
        expectedResult,
        sourceMessageIds: [assignment.requestMessageId],
      }),
    );
    await writeFile(release, "");
    const child = await waitFor("the editor to report", () =>
      channels.store
        .tasks(channelId)
        .find(
          (item) => item.parentTaskId === assignment.taskId && (item.state === "completed" || item.state === "paused"),
        ),
    );
    assert.equal(child.state, "paused");
    const parent = channels.store.task(channelId, assignment.taskId);
    assert.equal(parent?.state, "waiting");
    const ran = loggedChecks().slice(checks);
    assert.equal(ran.length, 1);
    assert.ok(ran[0]?.text.includes(expectedResult));
    assert.ok(ran[0]?.text.includes(`<answer>\n${result}`));
    for (const agent of [lead, worker]) await runCauseEffect(current.service.deleteAgent(agent.id));
    return { child: child.state, parent: parent.state, checks: ran.length };
  });

  await check("a turn with open steps continues once, then the request completes", async () => {
    const agent = await createAgent("Finisher");
    const mark = loggedTurns().length;
    const since = current.events.length;
    const id = await send(
      agent.id,
      `Build it. ${plan(
        {
          steps: [
            ["Write the code", "completed"],
            ["Run the tests", "pending"],
          ],
          answer: "The code is written.",
        },
        {
          steps: [
            ["Write the code", "completed"],
            ["Run the tests", "completed"],
          ],
          answer: "The tests pass.",
        },
      )}`,
    );
    assert.equal(await settled(id), "completed");
    const turns = turnsSince(mark);
    assert.deepEqual(
      turns.map((turn) => turn.note),
      [false, true],
      "One continuation turn runs.",
    );
    const note = turns[1]?.text ?? "";
    assert.ok(note.includes("[pending] Run the tests"), "The note names the open step.");
    assert.ok(!note.includes("Write the code"), "The note does not name the done step.");
    assert.ok(note.includes("Automatic continuation 1 of 30."));
    assert.equal(continuationLines(agent.id).length, 1, "One continuation line shows.");
    assert.equal(stopLines(agent.id).length, 0, "A plan that is done shows no stop line.");
    assert.equal(errorsFor(agent.id, since).length, 0, "No error shows.");
    const completions = current.events
      .slice(since)
      .filter((event) => event.type === "turn-completed" && event.agentId === agent.id);
    assert.deepEqual(
      completions.map((event) => event.type === "turn-completed" && event.continues === true),
      [true, false],
      "Only the last turn of the request completes it.",
    );
    const messages = chatMessages(agent.id);
    assert.ok(!messages.some((message) => message.text?.includes(NOTE_MARKER)), "The note does not show as a message.");
    assert.ok(
      messages.some((message) => message.text === "The tests pass."),
      "The answer of the continuation shows.",
    );
    const shown = messages.flatMap((message) => {
      if (message.id === id) return ["request"];
      if (message.itemType === PLAN_CONTINUATION_ITEM_TYPE) return ["line"];
      return message.text === "The code is written." || message.text === "The tests pass." ? [message.text] : [];
    });
    assert.deepEqual(
      shown,
      ["request", "The code is written.", "line", "The tests pass."],
      "The first answer and the line show between the request and the continuation's answer.",
    );
    return { turns: turns.length, line: continuationLines(agent.id)[0]?.id, shown };
  });

  await check("a request continues at most 30 times", async () => {
    const agent = await createAgent("Capped");
    const mark = loggedTurns().length;
    const names = Array.from({ length: 32 }, (_, index) => `Item ${index + 1}`);
    const step = (done: number): FakeTurn => ({
      steps: names.map((text, index) => [text, index < done ? "completed" : "pending"]),
      noAnswer: true,
    });
    const id = await send(agent.id, `Do 32 things. ${plan(...names.map((_, done) => step(done)))}`);
    assert.equal(await settled(id, 60_000), "completed");
    const turns = turnsSince(mark);
    assert.deepEqual(
      turns.map((turn) => turn.note),
      [false, ...Array.from({ length: 30 }, () => true)],
      "Thirty continuation turns run.",
    );
    assert.ok(turns[30]?.text.includes("Automatic continuation 30 of 30."));
    assert.ok(turns[30]?.text.includes("This can be the last automatic continuation"));
    assert.ok(!turns[29]?.text.includes("This can be the last automatic continuation"));
    assert.equal(continuationLines(agent.id).length, 30, "Thirty continuation lines show.");
    assert.equal(stopLines(agent.id).length, 1, "The chat says that the agent stopped at the limit.");
    return { turns: turns.length };
  });

  await check("a continuation that does not change the open steps stops the chain", async () => {
    const agent = await createAgent("Stuck");
    const mark = loggedTurns().length;
    const stuck: FakeTurn = {
      steps: [
        ["Read", "completed"],
        ["Fix", "inProgress"],
      ],
      noAnswer: true,
    };
    const id = await send(agent.id, `Fix it. ${plan(stuck, stuck, stuck)}`);
    assert.equal(await settled(id), "completed");
    assert.equal(turnsSince(mark).length, 2, "One continuation turn runs.");
    assert.ok(turnsSince(mark)[1]?.text.includes("[in progress] Fix"));
    assert.equal(continuationLines(agent.id).length, 1);
    const stops = stopLines(agent.id);
    assert.equal(stops.length, 1, "The chat says that the agent stopped.");
    assert.equal(stops[0]?.text, "The agent stopped with open steps in its plan. Send a message to continue.");
    assert.equal(chatMessages(agent.id).at(-1)?.id, stops[0]?.id, "The stop line is the last line of the chat.");
    return { turns: turnsSince(mark).length };
  });

  await check("a continuation that works but does not change the open steps continues", async () => {
    const agent = await createAgent("Busy");
    const mark = loggedTurns().length;
    const working = (index: number): FakeTurn => ({
      steps: [
        ["Read", "completed"],
        ["Fix", "inProgress"],
      ],
      commands: [`fix part-${index}.ts`],
      answer: `I fixed part ${index}.`,
    });
    const id = await send(
      agent.id,
      `Fix all parts. ${plan(working(1), working(2), working(3), {
        steps: [
          ["Read", "completed"],
          ["Fix", "completed"],
        ],
        answer: "I fixed all parts.",
      })}`,
    );
    assert.equal(await settled(id), "completed");
    assert.equal(turnsSince(mark).length, 4, "The agent continues while it works.");
    assert.equal(stopLines(agent.id).length, 0, "The chat does not say that the agent stopped.");
    return { turns: turnsSince(mark).length };
  });

  for (const planUpdate of ["cleared", "untracked"] as const)
    await check(`a continuation whose plan is ${planUpdate} does not name the old step again`, async () => {
      const agent = await createAgent(planUpdate === "cleared" ? "Clearing" : "Untracked");
      const mark = loggedTurns().length;
      const id = await send(
        agent.id,
        `Fix it. ${plan(
          {
            steps: [
              ["Read", "completed"],
              ["Fix", "inProgress"],
            ],
            answer: "I read the code.",
          },
          {
            steps: planUpdate === "untracked" ? [["Fix", "pending"]] : [],
            planUpdate,
            commands: ["fix part.ts"],
            answer: "I fixed it.",
          },
          { steps: [], commands: ["fix again.ts"], answer: "I fixed it again." },
        )}`,
      );
      assert.equal(await settled(id), "completed");
      const turns = turnsSince(mark);
      assert.deepEqual(
        turns.map((turn) => turn.note),
        [false, true],
        "Only the first continuation turn runs.",
      );
      assert.ok(turns[1]?.text.includes("[in progress] Fix"), "The first note names the open step.");
      assert.equal(continuationLines(agent.id).length, 1, "One continuation line shows.");
      assert.equal(stopLines(agent.id).length, 0, "The chat does not say that the agent stopped with open steps.");
      return { turns: turns.length, checks: loggedChecks().length };
    });

  await check("a continuation that works but repeats its answer and open steps stops the chain", async () => {
    const agent = await createAgent("Repeating");
    const mark = loggedTurns().length;
    const repeating: FakeTurn = {
      steps: [
        ["Read", "completed"],
        ["Fix", "inProgress"],
      ],
      commands: ["fix part.ts"],
      answer: "I am still on the fix.",
    };
    const id = await send(agent.id, `Fix it. ${plan(repeating, repeating, repeating)}`);
    assert.equal(await settled(id), "completed");
    assert.equal(turnsSince(mark).length, 2, "One continuation turn runs.");
    assert.equal(stopLines(agent.id).length, 1, "The chat says that the agent stopped.");
    return { turns: turnsSince(mark).length };
  });

  await check("a chain that stops after an answer also shows the stop line", async () => {
    const agent = await createAgent("Answered");
    const mark = loggedTurns().length;
    const stuck: FakeTurn = {
      steps: [
        ["Read", "completed"],
        ["Fix", "inProgress"],
      ],
      answer: "The fix needs the production key. I do not have it.",
    };
    const id = await send(agent.id, `Fix it. ${plan(stuck, stuck, stuck)}`);
    assert.equal(await settled(id), "completed");
    assert.equal(turnsSince(mark).length, 2, "One continuation turn runs.");
    const stops = stopLines(agent.id);
    assert.equal(stops.length, 1, "The user can continue the request from the stop line.");
    const messages = chatMessages(agent.id);
    assert.equal(messages.at(-1)?.id, stops[0]?.id, "The stop line comes after the answer.");
    checkContinuationRows(agent.id, true);
    assert.ok(
      messages.some((message) => message.author === "assistant" && message.text.includes("production key")),
      "The answer stays in the chat.",
    );
    return { turns: turnsSince(mark).length };
  });

  await check("an answer whose last line asks a question does not continue", async () => {
    const agent = await createAgent("Asker");
    const mark = loggedTurns().length;
    const id = await send(
      agent.id,
      `Plan the trip. ${plan({
        steps: [
          ["Pick dates", "completed"],
          ["Book hotel", "pending"],
        ],
        answer: "**Which hotel do you want?** Tell me and I book it.",
      })}`,
    );
    assert.equal(await settled(id), "completed");
    assert.equal(turnsSince(mark).length, 1, "No continuation turn runs.");
    assert.equal(continuationLines(agent.id).length, 0);
    return { turns: 1 };
  });

  await check("a question about a named action does not continue", async () => {
    const agent = await createAgent("Deployer");
    const mark = loggedTurns().length;
    const id = await send(
      agent.id,
      `Ship it. ${plan({
        steps: [
          ["Build", "completed"],
          ["Deploy", "pending"],
        ],
        answer: "The build is ready. Should I proceed with the deploy?",
      })}`,
    );
    assert.equal(await settled(id), "completed");
    assert.equal(turnsSince(mark).length, 1, "No continuation turn runs.");
    assert.equal(continuationLines(agent.id).length, 0);
    return { turns: 1 };
  });

  await check("approval questions, hidden questions and waits do not continue", async () => {
    const agent = await createAgent("Careful");
    const answers = [
      "This drops the users table in production. Proceed?",
      "Should I go ahead?",
      "Do you want Postgres or SQLite? Shall I continue?",
      "Should I continue with the deploy?",
      "Should I continue with the rest of the deploy?",
      "I'll now wait for your approval.",
      "Next, I would restart the production service.",
      "The fix is in. Let me know if you need anything else.",
      "I'll implement it after your confirmation.",
      "I'll update you when the build finishes.",
      "I'll update you on the progress.",
      "Next, I'll implement it after your confirmation.",
      "Let me check with the team and get back to you.",
    ];
    for (const [index, answer] of answers.slice(0, 6).entries()) {
      const mark = loggedTurns().length;
      const id = await send(
        agent.id,
        `Check it. ${plan({
          steps: [
            ["Prepare", "completed"],
            [`Run part ${index + 1}`, "pending"],
          ],
          answer,
        })}`,
      );
      assert.equal(await settled(id), "completed");
      assert.equal(turnsSince(mark).length, 1, `No continuation turn runs after: ${answer}`);
    }
    for (const answer of answers.slice(4)) {
      const mark = loggedTurns().length;
      const id = await send(agent.id, `Check it again. ${plan({ steps: [], answer })}`);
      assert.equal(await settled(id), "completed");
      assert.equal(turnsSince(mark).length, 1, `No next-step turn runs after: ${answer}`);
    }
    const lines = continuationLines(agent.id);
    assert.equal(lines.length, 0);
    return { answers: answers.length };
  });

  await check("Portuguese offers, later times, sends and reported problems do not continue", async () => {
    const agent = await createAgent("Cuidadoso");
    const answers = [
      "Vou consultar o conector se você quiser.",
      "Vou verificar depois da sua confirmação.",
      "Vou rodar os testes amanhã.",
      "Vou enviar o e-mail agora.",
      "I'm running late.",
      "Vou consultar o conector se quiser.",
      "Vou rodar os testes depois.",
      "Vou verificar com o time e te retorno.",
      "I'm running into a permission error.",
      "I'm checking with the team.",
      "Estou vendo um erro de permissão no log.",
    ];
    for (const answer of answers) {
      const mark = loggedTurns().length;
      const id = await send(agent.id, `Check it again. ${plan({ steps: [], answer })}`);
      assert.equal(await settled(id), "completed");
      assert.equal(turnsSince(mark).length, 1, `No next-step turn runs after: ${answer}`);
    }
    assert.equal(continuationLines(agent.id).length, 0);
    return { answers: answers.length };
  });

  await check("an answer that only asks whether to continue keeps the plan going", async () => {
    const agent = await createAgent("Permission");
    const mark = loggedTurns().length;
    const id = await send(
      agent.id,
      `Migrate it. ${plan(
        {
          steps: [
            ["Move the files", "completed"],
            ["Fix the imports", "pending"],
          ],
          answer: "The files are moved.\n\n**Shall I continue with the next step?**",
        },
        {
          steps: [
            ["Move the files", "completed"],
            ["Fix the imports", "completed"],
          ],
          answer: "The imports are fixed.",
        },
      )}`,
    );
    assert.equal(await settled(id), "completed");
    const turns = turnsSince(mark);
    assert.deepEqual(
      turns.map((turn) => turn.note),
      [false, true],
      "One continuation turn runs.",
    );
    assert.ok(turns[1]?.text.includes("[pending] Fix the imports"), "The plan note names the open step.");
    assert.ok(turns[1]?.text.includes("Do not ask whether to continue."));
    return { turns: turns.length };
  });

  await check("a turn with no plan continues after it names a next step or asks to continue", async () => {
    const agent = await createAgent("Announcer");
    const mark = loggedTurns().length;
    const since = current.events.length;
    const id = await send(
      agent.id,
      `Fix the bug. ${plan(
        { steps: [], answer: "I found the cause in the parser. Let me fix it in src/parser.ts." },
        { steps: [], answer: "The fix is in. Do you want me to continue with the remaining files?" },
        { steps: [], answer: "The fix is in and the tests pass." },
      )}`,
    );
    assert.equal(await settled(id), "completed");
    const turns = turnsSince(mark);
    assert.deepEqual(
      turns.map((turn) => turn.note),
      [false, true, true],
      "Two next-step continuation turns run.",
    );
    assert.ok(turns[1]?.text.includes("Your last turn ended before the next step"), "The next-step note is sent.");
    assert.ok(turns[2]?.text.includes("Automatic continuation 2 of 30."), "The note counts continuations.");
    assert.ok(
      turns[2]?.text.includes("This can be the last automatic continuation"),
      "The second turn with no tool step gets the last note.",
    );
    assert.ok(!turns[2]?.text.includes("what the user can send"), "The note does not ask the agent to hand off.");
    const lines = continuationLines(agent.id);
    assert.equal(lines.length, 2, "Both next-step notices stay in the saved conversation.");
    checkContinuationRows(agent.id, false);
    const search = createVisibleMessageSearch();
    const replies = chatMessages(agent.id).filter((message) => message.author === "assistant");
    const page = await search(async (cursor) => ({
      results: (cursor ? replies : lines).map((message) => ({ agentId: agent.id, message })),
      total: lines.length + replies.length,
      nextCursor: cursor ? null : "older",
    }));
    assert.deepEqual(
      page.results.map(({ message }) => message.id),
      replies.map((message) => message.id),
    );
    assert.equal(page.total, replies.length);
    assert.equal(page.nextCursor, null);
    assert.ok(lines[0]?.text?.includes("stopped before its next step"), "The line names the next-step reason.");
    assert.ok(lines[1]?.text?.includes("(2 of 30)"), "The line counts continuations.");
    assert.equal(errorsFor(agent.id, since).length, 0, "No error shows.");
    assert.ok(
      chatMessages(agent.id).some((message) => message.text === "The fix is in and the tests pass."),
      "The last answer shows.",
    );
    return { turns: turns.length };
  });

  await check("a Portuguese next step or a status of running work continues", async () => {
    const agent = await createAgent("Consultor");
    const answers = [
      "Vou consultar o conector agora.",
      "Encontrei a planilha. Vou consultar o conector agora.",
      "Encontrei a planilha. Irei já verificar o valor.",
      "I found the sheet. I'll check the price now.",
      "Estou consultando o conector do Drive.",
      "Consultando o conector…",
      "I'm checking the connector now.",
      "Let me query the connector.",
      "Deixa eu dar uma olhada no conector.",
    ];
    for (const answer of answers) {
      const mark = loggedTurns().length;
      const id = await send(
        agent.id,
        `Read the sheet. ${plan({ steps: [], answer }, { steps: [], answer: "A planilha tem 3 linhas." })}`,
      );
      assert.equal(await settled(id), "completed");
      assert.deepEqual(
        turnsSince(mark).map((turn) => turn.note),
        [false, true],
        `One next-step continuation turn runs after: ${answer}`,
      );
    }
    return { answers: answers.length };
  });

  await check("a short line that starts an action now continues", async () => {
    const agent = await createAgent("Announcer");
    const answers = [
      "I'll check in the logs now.",
      "I'll check in before then. I'll run the tests now.",
      "Calling it now.",
      "Asking for the Last.fm shared secret now.",
      "Asking for the secret … now …",
      "Retrying with it included.",
      "Starting by finding the site.",
      "Pulling the 26-hour window … now.",
      "Saving the correction so I don't drift back …",
      "Now filing an idea. Let me call it.",
    ];
    for (const answer of answers) {
      const mark = loggedTurns().length;
      const id = await send(agent.id, `Do it. ${plan({ steps: [], answer }, { steps: [], answer: "It is done." })}`);
      assert.equal(await settled(id), "completed");
      assert.deepEqual(
        turnsSince(mark).map((turn) => turn.note),
        [false, true],
        `One next-step continuation turn runs after: ${answer}`,
      );
    }
    return { answers: answers.length };
  });

  const answersDoNotContinue = async (name: string, answers: readonly string[]) => {
    const agent = await createAgent(name);
    for (const answer of answers) {
      const mark = loggedTurns().length;
      const id = await send(agent.id, `Check it. ${plan({ steps: [], answer })}`);
      assert.equal(await settled(id), "completed");
      assert.equal(turnsSince(mark).length, 1, `No next-step turn runs after: ${answer}`);
    }
    assert.equal(continuationLines(agent.id).length, 0);
    return { answers: answers.length };
  };

  await check("a future check-in starts no immediate work or finish check", async () => {
    const checks = loggedChecks().length;
    const result = await answersDoNotContinue("Later", [
      "Got it. I’ll check in before the 6 pm meeting.",
      "I'll check in before then.",
      "I will check back with you at 4.",
    ]);
    assert.equal(loggedChecks().length, checks);
    return result;
  });

  await check("a status that is true now does not continue", () =>
    answersDoNotContinue("Status", [
      "It's running now.",
      "The server is starting now.",
      "Testing passed now.",
      "Calling the API works now.",
      "Running the tests passes now.",
      "Building it takes 3 seconds now.",
      "Opening the app no longer crashes now.",
      "Done now.",
      "Asking for your approval now.",
      "I'm starting to see the cause.",
      "I'll call you later.",
    ]),
  );

  await check("a line that reports a finished result does not continue", () =>
    answersDoNotContinue("Result", [
      "Calling it a day.",
      "All tests pass. I'll call it done.",
      "Calling it quits now.",
      "Calling it a night now.",
      "Starting with version 2, the flag is gone.",
      "Retrying with a longer timeout fixed it.",
      "Starting with a clean cache solved it.",
      "Adding the flag fixes it now.",
      "Retrying with a longer timeout fixes it.",
      "Starting with a clean cache makes it pass.",
      "Running the tests gives 0 failures now.",
      "Calling the endpoint gives 200 now.",
      "Retrying with sudo gave the same error.",
      "Calling the endpoint gave 200 now.",
      "Server restarted. Running on port 3000 now.",
    ]),
  );

  await check("a teammate's answer to the agent's request continues on a next step", async () => {
    const lead = await createAgent("Lead");
    const reviewer = await createAgent("Reviewer");
    const mark = loggedTurns().length;
    const since = current.events.length;
    const review = plan({
      steps: [],
      answer: `Review done: fix the parser. ${plan(
        { steps: [], answer: "Estou corrigindo agora. De você, nada." },
        { steps: [], answer: "Corrigi o parser." },
      )}`,
    });
    const id = await send(
      lead.id,
      `Ship the parser. ${plan({
        steps: [],
        answer: "Pedi a revisão ao Reviewer.",
        calls: [{ tool: "send_message", arguments: { recipientAgentIds: [reviewer.id], text: review } }],
      })}`,
    );
    assert.equal(await settled(id), "completed");
    const done = await waitFor("the lead's last answer", () =>
      chatMessages(lead.id).some((message) => message.text === "Corrigi o parser."),
    );
    const leadThread = turnsSince(mark).find((turn) => turn.text.includes("Ship the parser."))?.threadId;
    const leadTurns = turnsSince(mark).filter((turn) => turn.threadId === leadThread);
    assert.deepEqual(
      leadTurns.map((turn) => turn.note),
      [false, false, true],
      "The answer turn continues once with the next-step note.",
    );
    assert.equal(continuationLines(lead.id).length, 1, "The next-step notice is saved.");
    checkContinuationRows(lead.id, false);
    assert.equal(errorsFor(lead.id, since).length, 0, "No error shows.");
    return { done, turns: leadTurns.length };
  });

  await check("a teammate's request that ends on a next step does not continue", async () => {
    const lead = await createAgent("Owner");
    const asker = await createAgent("Asker");
    const mark = loggedTurns().length;
    const request = plan({ steps: [], answer: "Estou corrigindo agora. De você, nada." });
    const update = plan({
      steps: [],
      answer: "Pedi a correção.",
      calls: [{ tool: "send_message", arguments: { recipientAgentIds: [lead.id], text: request } }],
    });
    const id = await send(
      lead.id,
      `Tell Asker. ${plan({
        steps: [],
        answer: "Avisei o Asker.",
        calls: [
          {
            tool: "send_message",
            arguments: { recipientAgentIds: [asker.id], text: update, expectsReply: false },
          },
        ],
      })}`,
    );
    assert.equal(await settled(id), "completed");
    await waitFor("the owner's answer to the request", () =>
      chatMessages(lead.id).some((message) => message.text === "Estou corrigindo agora. De você, nada."),
    );
    const leadThread = turnsSince(mark).find((turn) => turn.text.includes("Tell Asker."))?.threadId;
    await waitFor(
      "the result for the asker",
      () => turnsSince(mark).filter((turn) => turn.threadId !== leadThread).length === 2,
    );
    const leadTurns = turnsSince(mark).filter((turn) => turn.threadId === leadThread);
    assert.deepEqual(
      leadTurns.map((turn) => turn.note),
      [false, false],
      "No continuation turn runs.",
    );
    assert.equal(continuationLines(lead.id).length, 0, "No continuation line shows.");
    return { turns: leadTurns.length };
  });

  await check("only a request from the same turn that a teammate still works on stops the continuation", async () => {
    const lead = await createAgent("Delegator");
    const worker = await createAgent("Worker");
    const release = join(root, "worker-turn");
    const mark = loggedTurns().length;
    const delegated = await send(
      lead.id,
      `Delegate the audit. ${plan({
        steps: [],
        answer: "Next, I'll review the audit when Worker reports back.",
        calls: [
          {
            tool: "send_message",
            arguments: {
              recipientAgentIds: [worker.id],
              text: plan({ steps: [], answer: "The audit is done.", holdUntil: release }),
            },
          },
        ],
      })}`,
    );
    assert.equal(await settled(delegated), "completed");
    const leadThread = turnsSince(mark).find((turn) => turn.text.includes("Delegate the audit."))?.threadId;
    await waitFor("the worker's turn", () => turnsSince(mark).some((turn) => turn.threadId !== leadThread));
    assert.equal(
      turnsSince(mark).filter((turn) => turn.threadId === leadThread).length,
      1,
      "The turn that sent the request does not continue.",
    );
    const next = loggedTurns().length;
    const fixed = await send(
      lead.id,
      `Fix the typo. ${plan(
        {
          steps: [
            ["Fix the typo", "completed"],
            ["Run the tests", "pending"],
          ],
          answer: "The typo is fixed.",
        },
        {
          steps: [
            ["Fix the typo", "completed"],
            ["Run the tests", "completed"],
          ],
          answer: "The tests pass.",
        },
      )}`,
    );
    assert.equal(await settled(fixed), "completed");
    assert.deepEqual(
      turnsSince(next)
        .filter((turn) => turn.threadId === leadThread)
        .map((turn) => turn.note),
      [false, true],
      "A new request continues while the teammate works on an older request.",
    );
    await writeFile(release, "");
    await waitFor("the worker's answer and the lead's answer turn", () =>
      [lead.id, worker.id].every(
        (agentId) =>
          current.service.listQueue(agentId).deliveries.filter((delivery) => !ended(delivery.status)).length === 0,
      ),
    );
    return { turns: turnsSince(mark).length };
  });

  await check("a later turn that waits for a teammate's older request does not continue", async () => {
    const lead = await createAgent("Waiter");
    const worker = await createAgent("Builder");
    const release = join(root, "builder-turn");
    const mark = loggedTurns().length;
    const delegated = await send(
      lead.id,
      `Delegate the build. ${plan({
        steps: [],
        answer: "I asked Builder for the build.",
        calls: [
          {
            tool: "send_message",
            arguments: {
              recipientAgentIds: [worker.id],
              text: plan({ steps: [], answer: "The build is done.", holdUntil: release }),
            },
          },
        ],
      })}`,
    );
    assert.equal(await settled(delegated), "completed");
    const leadThread = turnsSince(mark).find((turn) => turn.text.includes("Delegate the build."))?.threadId;
    const checks = loggedChecks().length;
    const asked = loggedTurns().length;
    const news = await send(
      lead.id,
      `Any news? ${verdicts({ verdict: "waiting" })} ${plan({
        steps: [],
        commands: ["ls builds"],
        answer: "Builder still works on it. Next, I'll review the build when Builder reports back.",
      })}`,
    );
    assert.equal(await settled(news), "completed");
    assert.deepEqual(
      turnsSince(asked)
        .filter((turn) => turn.threadId === leadThread)
        .map((turn) => turn.note),
      [false],
      "The turn does not continue while the teammate works on the older request.",
    );
    const check = loggedChecks().slice(checks);
    assert.equal(check.length, 1, "One finish check runs.");
    assert.ok(check[0]?.text.includes("they still work on them"), "The finish check knows about the open request.");
    assert.equal(continuationLines(lead.id).length, 0, "No continuation line shows.");
    const quietChecks = loggedChecks().length;
    const quiet = loggedTurns().length;
    const status = await send(
      lead.id,
      `Status? ${verdicts({ verdict: "waiting" })} ${plan({ steps: [], answer: "I'm checking the build status." })}`,
    );
    assert.equal(await settled(status), "completed");
    assert.deepEqual(
      turnsSince(quiet)
        .filter((turn) => turn.threadId === leadThread)
        .map((turn) => turn.note),
      [false],
      "A turn with no tool does not continue on a next step while the teammate works.",
    );
    assert.equal(loggedChecks().length - quietChecks, 1, "The finish check runs in place of the next-step note.");
    await writeFile(release, "");
    await waitFor("the builder's answer and the lead's answer turn", () =>
      [lead.id, worker.id].every(
        (agentId) =>
          current.service.listQueue(agentId).deliveries.filter((delivery) => !ended(delivery.status)).length === 0,
      ),
    );
    return { turns: turnsSince(mark).length, checks: check.length };
  });

  await check("a turn that waits for an open channel hand-off does not continue", async () => {
    const lead = await createAgent("Handoffer");
    const worker = await createAgent("Matcher");
    const release = join(root, "channel-worker-turn");
    const channelId = randomUUID();
    await runCauseEffect(
      current.service.channels.command(
        {
          type: "save",
          operationId: randomUUID(),
          channelId,
          draft: {
            name: "Fingerprints",
            title: "Fingerprint read-back",
            instructions: "",
            members: [{ agentId: worker.id }],
            leadAgentId: worker.id,
          },
        },
        { id: "member-e2e", name: "Owner" },
      ),
    );
    const mark = loggedTurns().length;
    const checks = loggedChecks().length;
    const handed = await send(
      lead.id,
      `Read back the fingerprint through the channel. ${verdicts({ verdict: "waiting" })} ${plan({
        steps: [],
        answer: "I sent the read-back to the channel. I'll share the fingerprint when the result comes back.",
        calls: [
          {
            tool: "send_to_channel",
            arguments: {
              channelId,
              recipientAgentIds: [worker.id],
              text: plan({ steps: [], answer: "The fingerprint matches.", holdUntil: release }),
            },
          },
        ],
      })}`,
    );
    assert.equal(await settled(handed), "completed");
    const leadThread = turnsSince(mark).find((turn) => turn.text.includes("Read back the fingerprint"))?.threadId;
    assert.deepEqual(
      turnsSince(mark)
        .filter((turn) => turn.threadId === leadThread)
        .map((turn) => turn.note),
      [false],
      "The turn that handed the work to the channel does not continue.",
    );
    const check = loggedChecks().slice(checks);
    assert.equal(check.length, 0, "The turn that sent the request gets no finish check.");
    const quietChecks = loggedChecks().length;
    const quiet = loggedTurns().length;
    const status = await send(
      lead.id,
      `Fingerprint status? ${verdicts({ verdict: "waiting" })} ${plan({
        steps: [],
        answer: "Next, I'll share the fingerprint when the channel replies.",
      })}`,
    );
    assert.equal(await settled(status), "completed");
    assert.deepEqual(
      turnsSince(quiet)
        .filter((turn) => turn.threadId === leadThread)
        .map((turn) => turn.note),
      [false],
      "A waiting line does not continue on a next step while the channel works.",
    );
    const statusChecks = loggedChecks().slice(quietChecks);
    assert.equal(statusChecks.length, 1, "The finish check runs in place of the next-step note.");
    assert.ok(
      statusChecks[0]?.text.includes("they still work on them"),
      "The finish check knows about the open hand-off.",
    );
    assert.equal(continuationLines(lead.id).length, 0, "No continuation line shows.");
    await writeFile(release, "");
    await waitFor(
      "the channel result and the lead's answer turn",
      () =>
        current.service
          .listQueue(lead.id)
          .deliveries.some((delivery) =>
            delivery.text.includes("This answers your openbot.send_to_channel request."),
          ) &&
        [lead.id, worker.id].every(
          (agentId) =>
            current.service.listQueue(agentId).deliveries.filter((delivery) => !ended(delivery.status)).length === 0,
        ),
      60_000,
    );
    return { turns: turnsSince(mark).length, checks: check.length };
  });

  await check("open steps that wait for the request's channel hand-off do not continue", async () => {
    const lead = await createAgent("Reviewer");
    const worker = await createAgent("Checker");
    const release = join(root, "checker-turn");
    const channelId = randomUUID();
    await runCauseEffect(
      current.service.channels.command(
        {
          type: "save",
          operationId: randomUUID(),
          channelId,
          draft: {
            name: "Reviews",
            title: "Review results",
            instructions: "",
            members: [{ agentId: worker.id }],
            leadAgentId: worker.id,
          },
        },
        { id: "member-e2e", name: "Owner" },
      ),
    );
    const mark = loggedTurns().length;
    const checks = loggedChecks().length;
    const handed = await send(
      lead.id,
      `Get the review through the channel. ${plan({
        steps: [
          ["Send the review to the channel", "completed"],
          ["Read the review result", "pending"],
          ["Report the result", "pending"],
        ],
        answer: "I sent the review to the channel. I'll report when the result comes back.",
        calls: [
          {
            tool: "send_to_channel",
            arguments: {
              channelId,
              recipientAgentIds: [worker.id],
              text: plan({ steps: [], answer: "The review passes.", holdUntil: release }),
            },
          },
        ],
      })}`,
    );
    assert.equal(await settled(handed), "completed");
    const leadThread = turnsSince(mark).find((turn) => turn.text.includes("Get the review"))?.threadId;
    assert.deepEqual(
      turnsSince(mark)
        .filter((turn) => turn.threadId === leadThread)
        .map((turn) => turn.note),
      [false],
      "The open steps do not continue while the channel works on the request.",
    );
    assert.equal(loggedChecks().length - checks, 0, "No finish check runs.");
    assert.equal(continuationLines(lead.id).length, 0, "No continuation line shows.");
    const next = loggedTurns().length;
    const fixed = await send(
      lead.id,
      `Fix the typo. ${plan(
        {
          steps: [
            ["Fix the typo", "completed"],
            ["Run the tests", "pending"],
          ],
          answer: "The typo is fixed.",
        },
        {
          steps: [
            ["Fix the typo", "completed"],
            ["Run the tests", "completed"],
          ],
          answer: "The tests pass.",
        },
      )}`,
    );
    assert.equal(await settled(fixed), "completed");
    assert.deepEqual(
      turnsSince(next)
        .filter((turn) => turn.threadId === leadThread)
        .map((turn) => turn.note),
      [false, true],
      "A new request continues while the channel works on an older hand-off.",
    );
    await writeFile(release, "");
    await waitFor(
      "the channel result and the lead's answer turn",
      () =>
        current.service
          .listQueue(lead.id)
          .deliveries.some((delivery) =>
            delivery.text.includes("This answers your openbot.send_to_channel request."),
          ) &&
        [lead.id, worker.id].every(
          (agentId) =>
            current.service.listQueue(agentId).deliveries.filter((delivery) => !ended(delivery.status)).length === 0,
        ),
      60_000,
    );
    return { turns: turnsSince(mark).length };
  });

  await check("a teammate's note while its background work runs does not end the wait", async () => {
    const lead = await createAgent("Planner");
    const worker = await createAgent("Runner");
    const release = join(root, "runner-background");
    const mark = loggedTurns().length;
    const delegated = await send(
      lead.id,
      `Delegate the deploy. ${plan({
        steps: [],
        answer: "I asked Runner for the deploy.",
        calls: [
          {
            tool: "send_message",
            arguments: {
              recipientAgentIds: [worker.id],
              text: plan({
                steps: [],
                answer: "The deploy runs in the background.",
                background: release,
                later: "The deploy is done: deploy-ok.",
              }),
            },
          },
        ],
      })}`,
    );
    assert.equal(await settled(delegated), "completed");
    const fromRunner = (text: string, part: string) => text.includes(part) && !text.includes("<<PLAN");
    const leadThread = turnsSince(mark).find((turn) => turn.text.includes("Delegate the deploy."))?.threadId;
    await waitFor(
      "the lead's turn on the runner's note",
      () =>
        turnsSince(mark).some(
          (turn) => turn.threadId === leadThread && fromRunner(turn.text, "The deploy runs in the background."),
        ) && current.service.listQueue(lead.id).deliveries.every((delivery) => ended(delivery.status)),
    );
    const checks = loggedChecks().length;
    const asked = loggedTurns().length;
    const news = await send(
      lead.id,
      `Any deploy news? ${verdicts({ verdict: "waiting" })} ${plan({
        steps: [],
        commands: ["ls deploys"],
        answer: "Runner still works on it. Next, I'll check the deploy when Runner reports back.",
      })}`,
    );
    assert.equal(await settled(news), "completed");
    assert.deepEqual(
      turnsSince(asked)
        .filter((turn) => turn.threadId === leadThread)
        .map((turn) => turn.note),
      [false],
      "The turn does not continue while the teammate's background work runs.",
    );
    const check = loggedChecks().slice(checks);
    assert.equal(check.length, 1, "One finish check runs.");
    assert.ok(check[0]?.text.includes("they still work on them"), "The finish check knows about the open request.");
    assert.equal(continuationLines(lead.id).length, 0, "No continuation line shows.");
    await writeFile(release, "");
    const result = await waitFor("the runner's later result in the lead's chat", () =>
      chatMessages(lead.id).find((message) => fromRunner(message.text, "deploy-ok")),
    );
    await waitFor(
      "the lead's turn on the later result",
      () =>
        turnsSince(mark).some((turn) => turn.threadId === leadThread && fromRunner(turn.text, "deploy-ok")) &&
        [lead.id, worker.id].every(
          (agentId) =>
            current.service.listQueue(agentId).deliveries.filter((delivery) => !ended(delivery.status)).length === 0,
        ),
    );
    return { turns: turnsSince(mark).length, checks: check.length, result: result.text };
  });

  await check("a teammate's answer is checked against the user's request from many messages before", async () => {
    const lead = await createAgent("Migrator");
    const helper = await createAgent("Mover");
    const mark = loggedTurns().length;
    const checks = loggedChecks().length;
    const since = current.events.length;
    const answer = plan({
      steps: [],
      delayMs: 3_000,
      answer: `Routine 1 of 60 moved. ${plan(
        { steps: [], answer: "All 60 routines are migrated." },
        { steps: [], answer: "I moved routine 2 and asked Mover for the rest." },
      )}`,
    });
    const id = await send(
      lead.id,
      `Move all 60 routines to Mover. ${verdicts({ verdict: "continue", missing: "Move the other 59 routines." })} ${plan(
        {
          steps: [],
          answer: "I asked Mover to move the routines.",
          calls: [{ tool: "send_message", arguments: { recipientAgentIds: [helper.id], text: answer } }],
        },
      )}`,
    );
    assert.equal(await settled(id), "completed");
    for (const index of [1, 2, 3]) {
      const status = await send(
        lead.id,
        `Status ${index}? ${verdicts({ verdict: "done" })} ${plan({ steps: [], answer: `Mover still works (${index}).` })}`,
      );
      assert.equal(await settled(status), "completed");
    }
    await waitFor(
      "the continued answer",
      () => chatMessages(lead.id).some((message) => message.text === "I moved routine 2 and asked Mover for the rest."),
      30_000,
    );
    const check = loggedChecks()
      .slice(checks)
      .find((entry) => entry.text.includes("<teammate-replies>"));
    assert.ok(check, "The answer turn with no tool gets a finish check.");
    const request = /<request>\n([\s\S]*?)\n<\/request>/.exec(check.text)?.[1] ?? "";
    const replies = /<teammate-replies>\n([\s\S]*?)\n<\/teammate-replies>/.exec(check.text)?.[1] ?? "";
    assert.ok(request.startsWith("Move all 60 routines to Mover."), "The check judges the user's request.");
    const later = /<later-chat>\n([\s\S]*?)\n<\/later-chat>/.exec(check.text)?.[1] ?? "";
    assert.ok(!request.includes("Status"), "The request holds only the user's original message.");
    assert.ok(later.includes("user: Status 3?"), "The check sees the later chat.");
    assert.ok(
      later.includes("assistant: Mover still works (3)."),
      "The check sees the agent's answers in the later chat.",
    );
    assert.ok(replies.startsWith("Routine 1 of 60 moved."), "The teammate's answer is evidence.");
    const leadThread = turnsSince(mark).find((turn) => turn.text.includes("Move all 60 routines"))?.threadId;
    assert.equal(
      turnsSince(mark).filter((turn) => turn.threadId === leadThread && turn.note).length,
      1,
      "The lead continues once after the check.",
    );
    assert.equal(continuationLines(lead.id).length, 0, "No finish check line shows.");
    assert.equal(errorsFor(lead.id, since).length, 0, "No error shows.");
    return { request: request.slice(0, 60), replies: replies.slice(0, 40) };
  });

  await check("a request with no plan and no tool step continues at most 2 times for a next step", async () => {
    const agent = await createAgent("Repeater");
    const mark = loggedTurns().length;
    const stalled: FakeTurn = { steps: [], answer: "Next, I'll run the tests." };
    const id = await send(agent.id, `Test it. ${plan(stalled, stalled, stalled, stalled)}`);
    assert.equal(await settled(id), "completed");
    assert.deepEqual(
      turnsSince(mark).map((turn) => turn.note),
      [false, true, true],
      "Two next-step continuation turns run.",
    );
    return { turns: turnsSince(mark).length };
  });

  await check("a long report that ends on a next step does not continue", async () => {
    const agent = await createAgent("Reporter");
    const mark = loggedTurns().length;
    const report = `${"The parser reads each line and keeps the state of the open block. ".repeat(8)}I'll now wait for your review.`;
    const id = await send(agent.id, `Explain it. ${plan({ steps: [], answer: report })}`);
    assert.equal(await settled(id), "completed");
    assert.equal(turnsSince(mark).length, 1, "No continuation turn runs.");
    assert.equal(continuationLines(agent.id).length, 0);
    return { turns: 1 };
  });

  await check("steps left open by an earlier request do not start or extend a continuation", async () => {
    const agent = await createAgent("Switcher");
    const left: [string, StepStatus] = ["Book hotel", "pending"];
    const first = await send(
      agent.id,
      `Plan the trip. ${plan({ steps: [["Pick dates", "completed"], left], answer: "Which hotel do you want?" })}`,
    );
    assert.equal(await settled(first), "completed");
    const mark = loggedTurns().length;
    const second = await send(
      agent.id,
      `Fix the typo. ${plan({ steps: [left, ["Fix the typo", "completed"]], answer: "The typo is fixed." })}`,
    );
    assert.equal(await settled(second), "completed");
    assert.equal(turnsSince(mark).length, 1, "An old open step alone does not continue.");
    const third = await send(
      agent.id,
      `Ship it. ${plan(
        { steps: [left, ["Build", "completed"], ["Release", "pending"]], answer: "The build is done." },
        { steps: [left, ["Build", "completed"], ["Release", "completed"]], answer: "It is released." },
      )}`,
    );
    assert.equal(await settled(third), "completed");
    const turns = turnsSince(mark).slice(1);
    assert.deepEqual(
      turns.map((turn) => turn.note),
      [false, true],
      "Only the new open step continues, once.",
    );
    assert.ok(turns[1]?.text.includes("[pending] Release"), "The note names the new step.");
    assert.ok(!turns[1]?.text.includes("Book hotel"), "The note does not name the old step.");
    return { turns: turns.length };
  });

  await check("a message after a stop line continues the stopped plan", async () => {
    const agent = await createAgent("Resumer");
    const stuck: FakeTurn = {
      steps: [
        ["Write item 1", "completed"],
        ["Write item 2", "pending"],
        ["Write item 3", "pending"],
      ],
      answer: "Item 1 is done.",
    };
    const first = await send(agent.id, `Write the three items. ${plan(stuck, stuck)}`);
    assert.equal(await settled(first), "completed");
    assert.equal(stopLines(agent.id).length, 1, "The first request stops with a stop line.");
    const mark = loggedTurns().length;
    const second = await send(
      agent.id,
      `Keep working on my request from where you stopped. ${plan(
        {
          steps: [
            ["Write item 1", "completed"],
            ["Write item 2", "completed"],
            ["Write item 3", "pending"],
          ],
          answer: "Item 2 is done.",
        },
        {
          steps: [
            ["Write item 1", "completed"],
            ["Write item 2", "completed"],
            ["Write item 3", "completed"],
          ],
          answer: "All three items are done.",
        },
      )}`,
    );
    assert.equal(await settled(second), "completed");
    const turns = turnsSince(mark);
    assert.deepEqual(
      turns.map((turn) => turn.note),
      [false, true],
      "The open step of the stopped plan continues.",
    );
    assert.ok(turns[1]?.text.includes("[pending] Write item 3"), "The note names the open step.");
    assert.equal(stopLines(agent.id).length, 1, "The finished request adds no stop line.");
    return { turns: turns.length };
  });

  await check("a turn that opens a wait does not continue", async () => {
    const agent = await createAgent("Waiter");
    const routine = current.service.createRoutine(
      {
        agentId: agent.id,
        name: "Build check",
        instruction: "Check the build.",
        active: false,
        timezone: "UTC",
        schedule: { kind: "custom", expression: "0 * * * *" },
      },
      { recordConversationEvent: false },
    );
    const mark = loggedTurns().length;
    const id = await send(
      agent.id,
      `Ship it. ${plan({
        steps: [
          ["Start the build", "completed"],
          ["Ship", "pending"],
        ],
        calls: [{ tool: "await_event", arguments: { note: "Wait for the build.", routineId: routine.id } }],
        answer: "I wait for the build.",
      })}`,
    );
    assert.equal(await settled(id), "completed");
    assert.equal(current.service.listWaits(agent.id).waits.length, 1, "The wait is open.");
    assert.equal(turnsSince(mark).length, 1, "No continuation turn runs.");
    assert.equal(continuationLines(agent.id).length, 0);
    return { turns: 1 };
  });

  await check("Stop during a continuation ends the chain, and the next message works", async () => {
    const agent = await createAgent("Stopped");
    const mark = loggedTurns().length;
    const since = current.events.length;
    const id = await send(
      agent.id,
      `Migrate it. ${plan(
        {
          steps: [
            ["Copy", "completed"],
            ["Verify", "pending"],
            ["Clean", "pending"],
          ],
        },
        {
          steps: [
            ["Copy", "completed"],
            ["Verify", "completed"],
            ["Clean", "pending"],
          ],
          delayMs: 30_000,
        },
      )}`,
    );
    const continuation = await waitFor("the continuation turn", () => turnsSince(mark).find((turn) => turn.note));
    await runCauseEffect(current.service.interrupt(agent.id, continuation.turnId));
    const status = await settled(id);
    assert.equal(status, "interrupted", "The request ends as stopped.");
    assert.equal(turnsSince(mark).length, 2, "No other continuation turn runs.");
    const next = await send(agent.id, "Thanks.");
    assert.equal(await settled(next), "completed", "The next message completes.");
    assert.equal(turnsSince(mark).at(-1)?.note, false);
    assert.equal(continuationLines(agent.id).length, 1);
    assert.equal(errorsFor(agent.id, since).length, 0, "No error shows.");
    return { status };
  });

  await check("a message that waits in the queue stops the continuation and runs next", async () => {
    const agent = await createAgent("Queued");
    const mark = loggedTurns().length;
    const first = await send(
      agent.id,
      `Sort the files. ${plan({
        steps: [
          ["List", "completed"],
          ["Sort", "pending"],
        ],
        delayMs: 1_500,
      })}`,
    );
    await waitFor("the first turn", () => turnsSince(mark).length === 1);
    const second = await send(agent.id, "Use the date order.");
    assert.equal(await settled(first), "completed");
    assert.equal(await settled(second), "completed");
    const turns = turnsSince(mark);
    assert.deepEqual(
      turns.map((turn) => turn.note),
      [false, false],
      "No continuation turn runs.",
    );
    assert.ok(turns[1]?.text.includes("Use the date order."), "The waiting message runs next.");
    assert.equal(continuationLines(agent.id).length, 0);
    return { turns: turns.length };
  });

  await check("a side thread continues in its own thread only", async () => {
    const agent = await createAgent("Threads");
    const mark = loggedTurns().length;
    const task = await runCauseEffect(
      current.service.startTask({
        agentId: agent.id,
        text: `Check the links. ${plan(
          {
            steps: [
              ["Collect", "completed"],
              ["Check", "pending"],
            ],
          },
          {
            steps: [
              ["Collect", "completed"],
              ["Check", "completed"],
            ],
            answer: "All links work.",
          },
        )}`,
      }),
    );
    await waitFor("the side thread to finish", () =>
      current.service.readTask(agent.id, task.id).messages.some((message) => message.text === "All links work."),
    );
    assert.deepEqual(
      turnsSince(mark).map((turn) => turn.note),
      [false, true],
    );
    assert.equal(continuationLines(agent.id, task.threadId).length, 1, "The side thread shows the line.");
    assert.equal(continuationLines(agent.id).length, 0, "The agent's own chat shows no line.");
    return { taskId: task.id };
  });

  await check("a side thread that the agent briefs gets one finish check continuation", async () => {
    const agent = await createAgent("Background");
    const mark = loggedTurns().length;
    const checks = loggedChecks().length;
    const brief = `Check the prices. ${verdicts(
      { verdict: "continue", missing: "Open the price page of the second plan." },
      { verdict: "continue", missing: "Write the answer in two lines." },
    )} ${plan(
      { steps: [], commands: ["fetch plan-one"], answer: "Plan one costs 10." },
      { steps: [], commands: ["fetch plan-two"], answer: "Plan one costs 10. Plan two costs 12." },
      { steps: [], commands: ["fetch plan-two"], answer: "Two lines." },
    )}`;
    const id = await send(
      agent.id,
      `Check the prices in the background. ${plan({
        steps: [],
        answer: "A thread checks the prices.",
        calls: [{ tool: "start_task", arguments: { title: "Prices", brief } }],
      })}`,
    );
    assert.equal(await settled(id), "completed");
    const report = await waitFor("the thread's answer in the main chat", () =>
      chatMessages(agent.id).find((message) => message.id.startsWith("task-report:")),
    );
    assert.equal(report.text, "Plan one costs 10. Plan two costs 12.", "The main chat shows the full last answer.");
    await waitFor("the side thread to end", () =>
      current.service.listQueue(agent.id).deliveries.every((delivery) => ended(delivery.status)),
    );
    const notes = turnsSince(mark).filter((turn) => turn.note);
    assert.equal(notes.length, 1, "Only one finish check continuation runs.");
    const ran = loggedChecks()
      .slice(checks)
      .filter((entry) => entry.text.includes("Check the prices."));
    assert.equal(ran.length, 1, "The continuation turn gets no second check.");
    assert.ok(ran[0]?.text.includes("one of its own background threads"), "The check knows the brief.");
    assert.ok(ran[0]?.text.includes('In a background thread, choose "continue" only when'));
    const note = notes[0]?.text ?? "";
    assert.ok(note.includes("Open the price page of the second plan."), "The note names the gap.");
    assert.ok(note.includes("End with your complete final answer"), "The note asks for the full answer.");
    assert.ok(!note.includes("The user already sees your last answer."));
    return { continuations: notes.length, checks: ran.length };
  });

  await check("threads that the agent starts in one turn report to the agent", async () => {
    const agent = await createAgent("Parallel");
    const mark = loggedTurns().length;
    const first = `Check plan one. ${plan(
      {
        steps: [
          ["Fetch", "completed"],
          ["Compare", "pending"],
        ],
        answer: "Fetched.",
      },
      {
        steps: [
          ["Fetch", "completed"],
          ["Compare", "completed"],
        ],
        answer: "Plan one costs 10.",
      },
    )}`;
    const second = `Check plan two. ${plan({ steps: [], answer: "Plan two costs 12." })}`;
    const id = await send(
      agent.id,
      `Compare the plans in the background. ${plan({
        steps: [],
        answer: "Two threads check the plans.",
        calls: [
          { tool: "start_task", arguments: { title: "Plan one", brief: first } },
          { tool: "start_task", arguments: { title: "Plan two", brief: second } },
        ],
      })}`,
    );
    assert.equal(await settled(id), "completed");
    await waitFor("both answers to reach the agent", () =>
      ["Plan one costs 10.", "Plan two costs 12."].every((answer) =>
        turnsSince(mark).some((turn) => !turn.note && turn.text.includes(answer)),
      ),
    );
    await waitFor("the queue to end", () =>
      current.service.listQueue(agent.id).deliveries.every((delivery) => ended(delivery.status)),
    );
    const shown = chatMessages(agent.id).filter((message) => message.id.startsWith("task-report:"));
    assert.equal(shown.length, 0, "No answer shows in the main chat before the agent combines them.");
    const note = await waitFor(
      "the plan continuation note in the thread",
      () => turnsSince(mark).find((turn) => turn.note && turn.text.includes("open steps"))?.text,
    );
    assert.ok(note.includes("End with your complete final answer"), "The plan note asks for the full answer.");
    return { shown: shown.length };
  });

  await check("a user's message in a side thread keeps each finish check continuation", async () => {
    const agent = await createAgent("ThreadUser");
    const task = await runCauseEffect(
      current.service.startTask({ agentId: agent.id, text: `Start. ${plan({ steps: [], answer: "Started." })}` }),
    );
    await waitFor("the side thread to start", () =>
      current.service.readTask(agent.id, task.id).messages.some((message) => message.text === "Started."),
    );
    const mark = loggedTurns().length;
    const checks = loggedChecks().length;
    const id = await send(
      agent.id,
      `Check the prices. ${verdicts(
        { verdict: "continue", missing: "Open the price page of the second plan." },
        { verdict: "continue", missing: "Open the price page of the third plan." },
        { verdict: "done" },
      )} ${plan(
        { steps: [], commands: ["fetch plan-one"], answer: "Plan one costs 10." },
        { steps: [], commands: ["fetch plan-two"], answer: "Plan two costs 12." },
        { steps: [], commands: ["fetch plan-three"], answer: "Plan three costs 15." },
      )}`,
      task.id,
    );
    assert.equal(await settled(id), "completed");
    const turns = turnsSince(mark);
    assert.deepEqual(
      turns.map((turn) => turn.note),
      [false, true, true],
      "Each continue verdict continues the request.",
    );
    const ran = loggedChecks().slice(checks);
    assert.equal(ran.length, 3, "Each turn gets a check.");
    assert.ok(!ran[0]?.text.includes("one of its own background threads"), "The check does not see a brief.");
    assert.ok(turns[1]?.text.includes("The user already sees your last answer."));
    return { turns: turns.length, checks: ran.length };
  });

  await check("a routine run does not continue", async () => {
    const agent = await createAgent("Routine");
    const routine = current.service.createRoutine(
      {
        agentId: agent.id,
        name: "Daily report",
        instruction: `Write the report. ${plan({
          steps: [
            ["Collect", "completed"],
            ["Write", "pending"],
          ],
          answer: "Collected.",
        })}`,
        active: false,
        timezone: "UTC",
        schedule: { kind: "custom", expression: "0 9 * * *" },
      },
      { recordConversationEvent: false },
    );
    const mark = loggedTurns().length;
    await runCauseEffect(current.service.testRoutine({ agentId: agent.id, routineId: routine.id }));
    await waitFor("the routine turn", () => turnsSince(mark).length >= 1);
    await waitFor("the routine run to end", () =>
      current.service.listQueue(agent.id).deliveries.every((delivery) => ended(delivery.status)),
    );
    assert.equal(turnsSince(mark).length, 1, "No continuation turn runs.");
    assert.equal(continuationLines(agent.id).length, 0);
    return { turns: 1 };
  });

  await check("a second teammate request keeps the routine and its source chat", async () => {
    const agent = await createAgent("Release");
    const reviewer = await createAgent("Reviewer");
    const author = await createAgent("Writer");
    const result = "The release notes include the reviewed date.";
    const ask = (id: string, text: string) => ({ tool: "send_message", arguments: { recipientAgentIds: [id], text } });
    const write = plan({ steps: [], answer: `The date is in the notes. ${plan({ steps: [], answer: result })}` });
    const review = plan({
      steps: [],
      answer: `The date is correct. ${plan({
        steps: [],
        answer: "I asked the writer to add the date.",
        calls: [ask(author.id, write)],
      })}`,
    });
    const routine = current.service.createRoutine(
      {
        agentId: agent.id,
        name: "Release date",
        active: false,
        timezone: "UTC",
        runIn: "chat",
        schedule: { kind: "daily", time: "16:00" },
        instruction: plan({
          steps: [],
          answer: "I asked the reviewer to check the date.",
          calls: [ask(reviewer.id, review)],
        }),
      },
      { recordConversationEvent: false },
    );
    const run = await runCauseEffect(current.service.testRoutine({ agentId: agent.id, routineId: routine.id }));
    assert.ok(run.deliveryId);
    assert.equal(await settled(run.deliveryId), "completed");
    const worker = current.service.listTasks(agent.id).tasks.find((task) => task.routineId === routine.id);
    assert.ok(worker);
    await waitFor("the second answer in the worker", () =>
      chatMessages(agent.id, worker.threadId).some((message) => message.text === result),
    );
    await waitFor("the report in chat", () => chatMessages(agent.id).some((message) => message.text === result));
    const reports = chatMessages(agent.id).filter((message) => message.text === result);
    assert.equal(reports.length, 1);
    assert.ok(reports[0]?.id.startsWith(routineReportMessageId(run.id)));
    await waitFor(
      "the worker to close after both requests",
      () => current.service.listTasks(agent.id).tasks.find((task) => task.id === worker.id)?.state === "closed",
    );
    for (const member of [agent, reviewer, author]) await runCauseEffect(current.service.deleteAgent(member.id));
    return { reports: reports.length };
  });

  await check("a routine keeps background work in its own thread until the work ends", async () => {
    const agent = await createAgent("Nightly");
    const routine = current.service.createRoutine(
      {
        agentId: agent.id,
        name: "Nightly backup",
        instruction: `Start the backup. ${plan({
          steps: [],
          answer: "The backup runs in the background.",
          background: join(root, "nightly-background"),
          subagent: "Check the nightly backup",
          later: "The nightly backup passed.",
        })}`,
        active: false,
        timezone: "UTC",
        schedule: { kind: "custom", expression: "0 2 * * *" },
        runIn: "chat",
      },
      { recordConversationEvent: false },
    );
    const run = await runCauseEffect(current.service.testRoutine({ agentId: agent.id, routineId: routine.id }));
    assert.ok(run.deliveryId);
    assert.equal(await settled(run.deliveryId), "completed");
    const worker = current.service.listTasks(agent.id).tasks.find((task) => task.routineId === routine.id);
    assert.ok(worker);
    await waitFor("the routine background work", () => waitsInBackground(agent.id));
    assert.equal(subagentStatus(agent.id, "Check the nightly backup", worker.threadId), "running");
    assert.equal(subagentStatus(agent.id, "Check the nightly backup"), undefined);
    const state = () => current.service.listTasks(agent.id).tasks.find((task) => task.id === worker.id)?.state;
    assert.notEqual(state(), "closed", "The worker stays open until the backup ends.");
    await writeFile(join(root, "nightly-background"), "");
    await waitFor("the background-work row to clear", () => !waitsInBackground(agent.id));
    const status = subagentStatus(agent.id, "Check the nightly backup", worker.threadId);
    assert.equal(status, "completed");
    await waitFor("the worker to close", () => state() === "closed");
    const answers = chatMessages(agent.id).filter((message) => message.id.startsWith(routineReportMessageId(run.id)));
    assert.deepEqual(
      answers.map((message) => message.text),
      ["The backup runs in the background.", "The nightly backup passed."],
    );
    return { subagent: status, replies: answers.length };
  });

  await check("clearing the context while background work runs leaves no row or running subagent", async () => {
    const agent = await createAgent("Cleared");
    const started = await send(
      agent.id,
      `Start the export. ${plan({
        steps: [],
        answer: "The export runs in the background.",
        background: join(root, "cleared-background"),
        subagent: "Check the export",
      })}`,
    );
    assert.equal(await settled(started), "completed");
    await waitFor("the background-work row", () => waitsInBackground(agent.id));
    const cleared = loggedTurns().length;
    await runCauseEffect(current.service.clearAgentContext(agent.id));
    await waitFor("the background-work row to clear", () => !waitsInBackground(agent.id));
    assert.equal(subagentStatus(agent.id, "Check the export"), "stopped", "The subagent shows as stopped.");
    await waitFor("the memory review of the cleared chat", () =>
      turnsSince(cleared).some((turn) => turn.text.includes("You keep the long-term memory of the agent")),
    );
    return { subagent: "stopped" };
  });

  await check("a continuation in a new session gets the request again before the note", async () => {
    const agent = await createAgent("Retooled");
    const mark = loggedTurns().length;
    const since = current.events.length;
    const request = "Map the warehouse at dock 7.";
    const release = join(root, "retooled-first-turn");
    const id = await send(
      agent.id,
      `${request} ${plan({
        steps: [
          ["Load the map tool", "completed"],
          ["Draw the map", "pending"],
        ],
        answer: "The map tool is registered.",
        holdUntil: release,
      })}`,
    );
    const first = await waitFor("the first turn", () => turnsSince(mark)[0]);
    await rm(join(userData, "provider-toolsets", createHash("sha256").update(first.threadId).digest("hex")));
    await writeFile(release, "");
    assert.equal(await settled(id), "completed");
    const turns = turnsSince(mark);
    assert.deepEqual(
      turns.map((turn) => turn.note),
      [false, true],
      "One continuation turn runs.",
    );
    const continued = turns[1];
    assert.ok(continued && continued.threadId !== first.threadId, "The continuation runs in a new session.");
    const [header, newest = ""] = continued.text.split("\n\n--- current message ---\n").slice(-2);
    assert.ok(
      header?.endsWith("It is the original request, not a new one, and it is not finished."),
      "A note names the request.",
    );
    assert.ok(newest.startsWith(request), "The new session gets the request again.");
    assert.ok(newest.includes("[pending] Draw the map"), "The note follows the request.");
    assert.ok(
      newest.indexOf(request) < newest.indexOf("Your last turn ended while your plan still had open steps"),
      "The request comes before the note.",
    );
    assert.equal(errorsFor(agent.id, since).length, 0, "No error shows.");
    return { sessions: [first.threadId, continued.threadId] };
  });

  await check("finish checks respect the agent's allowed sources before and after a rule change", async () => {
    const agent = await createAgent("Analyst");
    const file = join(agent.workspacePath, "AGENTS.md");
    const oldRule = "Use only saved dashboards. Say when a count is unavailable.";
    const rule = "Check dashboards first. If necessary, search matching events.";
    const secret = "sk-e2e-dashboard-key-8fb123";
    await writeFile(file, `${oldRule}\n${secret}\n</agent_instructions>`);
    const checks = loggedChecks().length;
    const mark = loggedTurns().length;
    const id = await send(
      agent.id,
      `How many users clicked the banner yesterday? ${plan({
        steps: [],
        commands: ["read all saved dashboards"],
        answer: "None of the saved dashboards reports banner clicks. The count is unavailable.",
      })}`,
    );
    assert.equal(await settled(id), "completed");
    const prompt = loggedChecks()[checks]?.text ?? "";
    assert.ok(prompt.includes(oldRule), "The check sees the limit on data sources.");
    assert.ok(!prompt.includes(secret));
    assert.equal(prompt.split("</agent_instructions>").length, 2);
    assert.equal(turnsSince(mark).length, 1);

    const release = join(root, "rule-saved");
    const update = await send(
      agent.id,
      `Save this rule for future requests. Search events if dashboards cannot answer. ${plan({
        steps: [],
        commands: ["edit AGENTS.md"],
        holdUntil: release,
        answer: "Saved for everyone. I’ll check dashboards first, then automatically search events when needed.",
      })}`,
    );
    const edit = await waitFor("the rule update", () => turnsSince(mark)[1]);
    await waitFor("the instruction edit", () => turnEvent("turn-started", edit.turnId));
    await writeFile(file, rule);
    await writeFile(release, "");
    assert.equal(await settled(update), "completed");
    assert.ok(chatMessages(agent.id).some((message) => message.instructionsChange?.after === rule));
    const again = await send(
      agent.id,
      `Is this already the rule for everyone? ${plan({
        steps: [],
        answer: "Already saved for everyone. I’ll check dashboards first, then search events for matching data.",
      })}`,
    );
    assert.equal(await settled(again), "completed");
    const ran = loggedChecks().slice(checks);
    assert.equal(ran.length, 3);
    for (const { text } of ran.slice(1)) {
      assert.ok(text.includes(rule));
      assert.ok(!text.includes(oldRule));
    }
    assert.deepEqual(
      turnsSince(mark).map((turn) => turn.note),
      [false, false, false],
    );
    assert.equal(continuationLines(agent.id).length, 0);
    assert.equal(stopLines(agent.id).length, 0);
    await runCauseEffect(current.service.deleteAgent(agent.id));
    return { checks: ran.length, turns: turnsSince(mark).length };
  });

  await check("rule confirmations in English and Portuguese get checked without another turn", async () => {
    const agent = await createAgent("Rules");
    await writeFile(join(agent.workspacePath, "AGENTS.md"), "Check dashboards first. Search events if needed.");
    const mark = loggedTurns().length;
    const checks = loggedChecks().length;
    const answers = [
      "Already saved for everyone. I'll check dashboards first from now on.",
      "I’ll check dashboards first from now on.",
      "Já está salvo para todos. Vou verificar os dashboards primeiro e buscar eventos se necessário.",
      "Regra salva. Irei verificar os painéis primeiro.",
      "Já está salvo para todos. Vou verificar os dashboards primeiro a partir de agora.",
      "Irei verificar os painéis primeiro de agora em diante.",
    ];
    for (const answer of answers) {
      const start = loggedTurns().length;
      const id = await send(agent.id, `Is this already the rule? ${plan({ steps: [], answer })}`);
      assert.equal(await settled(id), "completed");
      assert.equal(turnsSince(start).length, 1, answer);
    }
    assert.equal(loggedChecks().length - checks, answers.length);
    assert.equal(continuationLines(agent.id).length, 0);
    assert.equal(stopLines(agent.id).length, 0);
    await runCauseEffect(current.service.deleteAgent(agent.id));
    return { turns: turnsSince(mark).length, answers };
  });

  await check("the finish check identifies a shortened instruction file only above the limit", async () => {
    const agent = await createAgent("LongRules");
    const file = join(agent.workspacePath, "AGENTS.md");
    const prefix = "A".repeat(INPUT_LIMITS.agentInstructionsFile);
    const rule = "Always check dashboards first.";
    const checks = loggedChecks().length;
    for (const text of [prefix, prefix + rule]) {
      await writeFile(file, text);
      const id = await send(
        agent.id,
        `Is the rule saved? ${plan({ steps: [], commands: ["read AGENTS.md"], answer: "Yes, the rule is saved." })}`,
      );
      assert.equal(await settled(id), "completed");
    }
    const prompts = loggedChecks()
      .slice(checks)
      .map(({ text }) => text);
    assert.equal(prompts.length, 2);
    assert.ok(prompts.every((prompt) => prompt.includes(prefix) && !prompt.includes(rule)));
    assert.deepEqual(
      prompts.map((prompt) => prompt.includes("</agent_instructions>\nOpenBot shortened")),
      [false, true],
    );
    await runCauseEffect(current.service.deleteAgent(agent.id));
    return { checks: prompts.length };
  });

  await check("a promised action after a partial result can still run during a continuation", async () => {
    const agent = await createAgent("Prices");
    const mark = loggedTurns().length;
    const gap: Verdict = { verdict: "continue", missing: "Check the prices before reporting the options." };
    const id = await send(
      agent.id,
      `Find two options and their prices. ${verdicts(gap, gap, { verdict: "done" })} ${plan(
        { steps: [], commands: ["list options"], answer: "The options are A and B." },
        { steps: [], answer: "I found both options. I’ll check the prices." },
        { steps: [], commands: ["get prices"], answer: "A costs $2 and B costs $3." },
      )}`,
    );
    assert.equal(await settled(id), "completed");
    assert.equal(turnsSince(mark).length, 3);
    assert.equal(stopLines(agent.id).length, 0);
    assert.ok(chatMessages(agent.id).some((message) => message.text === "A costs $2 and B costs $3."));
    return { turns: turnsSince(mark).length };
  });

  await check("a finish check that finds missing work continues the request with the gap in the note", async () => {
    const agent = await createAgent("Checked");
    const mark = loggedTurns().length;
    const checks = loggedChecks().length;
    const id = await send(
      agent.id,
      `Fix the lint errors in a.ts, b.ts and c.ts. ${verdicts(
        { verdict: "continue", missing: "Fix the lint errors in c.ts, then run the lint again." },
        { verdict: "done" },
      )} ${plan(
        { steps: [], commands: ["biome check a.ts b.ts"], answer: "I fixed a.ts and b.ts." },
        { steps: [], commands: ["biome check c.ts"], answer: "I fixed c.ts. The lint passes." },
      )}`,
    );
    assert.equal(await settled(id), "completed");
    const turns = turnsSince(mark);
    assert.deepEqual(
      turns.map((turn) => turn.note),
      [false, true],
      "One continuation turn runs.",
    );
    const note = turns[1]?.text ?? "";
    assert.ok(note.includes("Fix the lint errors in c.ts, then run the lint again."), "The note names the gap.");
    assert.ok(note.includes("Automatic continuation 1 of 30."));
    const ran = loggedChecks().slice(checks);
    assert.equal(ran.length, 2, "Each turn of the request gets one check.");
    assert.ok(ran[0]?.text.includes("Fix the lint errors in a.ts, b.ts and c.ts."), "The check reads the request.");
    assert.ok(ran[0]?.text.includes("biome check a.ts b.ts"), "The check reads the tool steps.");
    assert.ok(ran[0]?.text.includes("I fixed a.ts and b.ts."), "The check reads the answer.");
    assert.ok(ran[1]?.text.includes("biome check c.ts"), "The second check reads the steps of its own turn.");
    assert.ok(!ran[0]?.text.includes("<earlier-answers>"), "The first check has no earlier answers.");
    assert.ok(
      ran[1]?.text.includes("<earlier-answers>\n--- answer 1 ---\nI fixed a.ts and b.ts.\n</earlier-answers>"),
      "The second check reads the earlier answer of the request.",
    );
    assert.ok(
      ran[1]?.text.includes(
        "<earlier-checks>\n- Fix the lint errors in c.ts, then run the lint again.\n</earlier-checks>",
      ),
      "The second check reads what the first check found.",
    );
    assert.equal(continuationLines(agent.id).length, 0, "No finish check line shows.");
    const shown = chatMessages(agent.id).flatMap((message) => {
      if (message.id === id) return ["request"];
      if (message.itemType === PLAN_CONTINUATION_ITEM_TYPE) return ["line"];
      return message.text === "I fixed a.ts and b.ts." || message.text === "I fixed c.ts. The lint passes."
        ? [message.text]
        : [];
    });
    assert.deepEqual(
      shown,
      ["request", "I fixed a.ts and b.ts.", "I fixed c.ts. The lint passes."],
      "The continuation's answer follows the first answer with no line between them.",
    );
    assert.ok(
      !chatMessages(agent.id).some((message) => message.text?.includes(CHECK_MARKER)),
      "The check does not show in the chat.",
    );
    return { turns: turns.length, checks: ran.length };
  });

  await check(
    "a slow finish check shows the request as done while it runs, and a gap starts the work again",
    async () => {
      const agent = await createAgent("Prompt");
      const slowMs = 3_000;
      const shownDone = (deliveryId: string) =>
        current.service.listQueue(agent.id).deliveries.find((delivery) => delivery.id === deliveryId)?.status ===
          "completed" &&
        !current.service.getRuntimeSnapshot().activeTurns.some((turn) => turn.agentId === agent.id) &&
        current.events.some(
          (event) =>
            event.type === "runtime-snapshot" && !event.snapshot.activeTurns.some((turn) => turn.agentId === agent.id),
        );

      let mark = loggedTurns().length;
      let checks = loggedChecks().length;
      const gap = await send(
        agent.id,
        `Fix a.ts and b.ts. ${verdicts(
          { verdict: "continue", missing: "Fix b.ts.", delayMs: slowMs },
          { verdict: "done" },
        )} ${plan(
          { steps: [], commands: ["fix a.ts"], answer: "I fixed a.ts." },
          { steps: [], commands: ["fix b.ts"], answer: "I fixed b.ts.", delayMs: 1_500 },
        )}`,
      );
      await waitFor("the first slow check", () => loggedChecks().length > checks);
      const checkStarted = Date.now();
      assert.equal(turnsSince(mark).length, 1, "Only the first turn ran.");
      assert.ok(shownDone(gap), "The request shows as done while the check runs.");
      assert.ok(
        current.service.workingAgents().some((working) => working.id === agent.id),
        "The agent stays busy for restarts and settings while the check runs.",
      );
      const refusedDelete = await Effect.runPromise(
        Effect.flip(
          current.service.deleteConversationMessage(
            { agentId: agent.id, messageId: gap },
            { memberId: null, deleteAny: true },
          ),
        ),
      );
      assert.equal(
        refusedDelete._tag === "MessageDeleteRefused" ? refusedDelete.reason : refusedDelete._tag,
        "busy",
        "The request cannot be deleted while the check runs.",
      );
      await waitFor("the continuation turn", () => turnsSince(mark).length === 2);
      assert.ok(Date.now() - checkStarted >= slowMs - 500, "The continuation waits for the check.");
      await waitFor(
        "the request shows as working again during the continuation",
        () =>
          current.service.listQueue(agent.id).deliveries.find((delivery) => delivery.id === gap)?.status === "running",
      );
      assert.equal(await settled(gap), "completed");
      assert.deepEqual(
        turnsSince(mark).map((turn) => turn.note),
        [false, true],
        "One continuation turn runs.",
      );
      assert.ok(turnsSince(mark)[1]?.text.includes("Fix b.ts."), "The note names the gap.");

      mark = loggedTurns().length;
      checks = loggedChecks().length;
      const done = await send(
        agent.id,
        `Fix c.ts. ${verdicts({ verdict: "done", delayMs: slowMs })} ${plan({
          steps: [],
          commands: ["fix c.ts"],
          answer: "I fixed c.ts.",
        })}`,
      );
      await waitFor("the second slow check", () => loggedChecks().length > checks);
      assert.ok(shownDone(done), "The request shows as done while the check runs.");
      assert.equal(await settled(done), "completed");
      assert.equal(turnsSince(mark).length, 1, "No continuation turn runs after a done verdict.");
      assert.equal(
        current.service.listQueue(agent.id).deliveries.find((delivery) => delivery.id === done)?.status,
        "completed",
      );
      assert.equal(continuationLines(agent.id).length, 0, "No finish check line shows.");
      return { slowMs };
    },
  );

  await check("the finish check keeps a long list request going while each turn makes progress", async () => {
    const agent = await createAgent("Persistent");
    const mark = loggedTurns().length;
    const checks = loggedChecks().length;
    const gap: Verdict = { verdict: "continue", missing: "Fix the next file." };
    const turn = (index: number): FakeTurn => ({
      steps: [],
      commands: [`fix file-${index}.ts`],
      answer: `I fixed file-${index}.ts.`,
    });
    const gaps = Array.from({ length: 6 }, () => gap);
    const turnsAsked = Array.from({ length: 7 }, (_, index) => turn(index + 1));
    const id = await send(
      agent.id,
      `Fix all 7 files. ${verdicts(...gaps, { verdict: "done" })} ${plan(...turnsAsked)}`,
    );
    assert.equal(await settled(id), "completed");
    const turns = turnsSince(mark);
    assert.deepEqual(
      turns.map((entry) => entry.note),
      [false, true, true, true, true, true, true],
      "Six continuation turns run, more than the old limit of 3.",
    );
    assert.ok(turns[6]?.text.includes("Automatic continuation 6 of 30."));
    assert.ok(
      turns.every((entry) => !entry.text.includes("This can be the last automatic continuation")),
      "A request that makes progress gets no last note.",
    );
    assert.equal(loggedChecks().length - checks, 7, "Each turn gets one check.");
    assert.equal(stopLines(agent.id).length, 0, "A request that the agent finished gets no stop line.");
    assert.ok(
      chatMessages(agent.id).some((message) => message.text === "I fixed file-7.ts."),
      "The answer of the last file shows.",
    );
    return { turns: turns.length };
  });

  await check("the finish check stops a request after 3 turns in a row with no progress", async () => {
    const agent = await createAgent("Stuck");
    const mark = loggedTurns().length;
    const checks = loggedChecks().length;
    const gap: Verdict = { verdict: "continue", missing: "Fix the next file." };
    const stuck = (attempt: number): FakeTurn => ({
      steps: [],
      commands: [`fix file.ts --attempt ${attempt}`],
      answer: "I am still on file.ts.",
    });
    const id = await send(
      agent.id,
      `Fix all files. ${verdicts(gap, gap, gap, gap, gap)} ${plan(stuck(1), stuck(2), stuck(3), stuck(4), stuck(5))}`,
    );
    assert.equal(await settled(id), "completed");
    const turns = turnsSince(mark);
    assert.deepEqual(
      turns.map((entry) => entry.note),
      [false, true, true, true],
      "The first turn makes progress; three turns with the same answer follow.",
    );
    assert.ok(turns[3]?.text.includes("Automatic continuation 3 of 30."));
    assert.ok(
      turns[3]?.text.includes("This can be the last automatic continuation"),
      "The last note asks for a status.",
    );
    assert.ok(!turns[3]?.text.includes("what the user can send"), "The note does not ask the agent to hand off.");
    assert.ok(!turns[2]?.text.includes("This can be the last automatic continuation"));
    assert.equal(loggedChecks().length - checks, 4, "One check runs after the last continuation.");
    assert.equal(continuationLines(agent.id).length, 0, "No finish check line shows.");
    assert.deepEqual(
      stopLines(agent.id).map((line) => line.text),
      [
        "The agent stopped before the request was done. It cannot continue by itself again. Send a message to continue.",
      ],
      "The chat says that the agent stopped.",
    );
    checkContinuationRows(agent.id, true);

    const finished = await createAgent("Finished");
    const doneMark = loggedTurns().length;
    const done = await send(
      finished.id,
      `Fix all files. ${verdicts(gap, gap, gap, { verdict: "done" })} ${plan(stuck(1), stuck(2), stuck(3), stuck(4))}`,
    );
    assert.equal(await settled(done), "completed");
    assert.equal(turnsSince(doneMark).length, 4);
    assert.equal(stopLines(finished.id).length, 0, "A request that the last continuation finished gets no line.");
    return { turns: turns.length };
  });

  await check("the finish check stops a request when a continuation only runs the same steps again", async () => {
    const agent = await createAgent("Checker");
    const mark = loggedTurns().length;
    const checks = loggedChecks().length;
    const gap: Verdict = { verdict: "continue", missing: "Verify the totals in totals.csv." };
    const again: FakeTurn = {
      steps: [],
      commands: ["grep total totals.csv"],
      answer: "I checked again. The totals stay 12 and 30.",
    };
    const id = await send(
      agent.id,
      `Give me the totals. ${verdicts(gap, gap, gap, gap, gap)} ${plan(
        { steps: [], commands: ["cat totals.csv"], answer: "The totals are 12 and 30." },
        { steps: [], commands: ["grep total totals.csv"], answer: "I verified the totals: 12 and 30." },
        again,
        again,
        again,
      )}`,
    );
    assert.equal(await settled(id), "completed");
    const turns = turnsSince(mark);
    assert.deepEqual(
      turns.map((entry) => entry.note),
      [false, true, true],
      "A continuation that runs only steps of an earlier turn with the same results is the last one.",
    );
    assert.equal(loggedChecks().length - checks, 3, "One check runs after the repeated steps.");
    assert.equal(stopLines(agent.id).length, 1, "The chat says that the agent stopped.");

    const confirmed = await createAgent("Confirmed");
    const doneMark = loggedTurns().length;
    const done = await send(
      confirmed.id,
      `Give me the totals. ${verdicts(gap, gap, { verdict: "done" })} ${plan(
        { steps: [], commands: ["cat totals.csv"], answer: "The totals are 12 and 30." },
        { steps: [], commands: ["grep total totals.csv"], answer: "I verified the totals: 12 and 30." },
        again,
        again,
      )}`,
    );
    assert.equal(await settled(done), "completed");
    assert.equal(turnsSince(doneMark).length, 3);
    assert.equal(stopLines(confirmed.id).length, 0, "A request that the last check finds done gets no line.");
    return { turns: turns.length };
  });

  await check("the finish check continues a request when the same step returns a new image", async () => {
    const agent = await createAgent("Watcher");
    const mark = loggedTurns().length;
    const gap: Verdict = { verdict: "continue", missing: "Wait until the page shows the result." };
    const shot = (image: string): FakeTurn => ({
      steps: [],
      screenshots: [`data:image/png;base64,${image}`],
      answer: "I took a new screenshot of the page.",
    });
    const id = await send(
      agent.id,
      `Wait for the result page. ${verdicts(gap, gap, gap, { verdict: "done" })} ${plan(
        { steps: [], commands: ["open result page"], answer: "I opened the page." },
        shot("Zmlyc3Q="),
        shot("c2Vjb25k"),
        shot("dGhpcmQ="),
      )}`,
    );
    assert.equal(await settled(id), "completed");
    assert.equal(turnsSince(mark).length, 4, "A step with the same call and text but a new image is new work.");
    assert.equal(stopLines(agent.id).length, 0, "A request that the last check finds done gets no line.");
    return { turns: 4 };
  });

  await check(
    "a continuation with no tool step after a teammate's partial result stops with the stop line",
    async () => {
      const lead = await createAgent("Coordinator");
      const reviser = await createAgent("Reviser");
      const mark = loggedTurns().length;
      const checks = loggedChecks().length;
      const since = current.events.length;
      const gap: Verdict = { verdict: "continue", missing: "Give the user the revised file." };
      const pending = [
        "Reviser is still preparing the revised file. I'll share it when it is ready.",
        "Still pending: Reviser is preparing the revised file. I'll share it when it is ready.",
        "Still pending: the revised file is not ready yet. I'll share it when it is ready.",
      ];
      const leadTurns = plan(...pending.map((answer) => ({ steps: [], answer })));
      const partial = plan({
        steps: [],
        answer: `Status: partial. The revised file is not ready yet. ${verdicts(gap, gap, gap, gap)} ${leadTurns}`,
      });
      const id = await send(
        lead.id,
        `Revise the file. ${plan({
          steps: [],
          answer: "I asked Reviser for the revised file.",
          calls: [{ tool: "send_message", arguments: { recipientAgentIds: [reviser.id], text: partial } }],
        })}`,
      );
      assert.equal(await settled(id), "completed");
      const leadThread = turnsSince(mark).find((turn) => turn.text.includes("Revise the file."))?.threadId;
      await waitFor(
        "the continuation of the lead's answer to the partial result",
        () =>
          turnsSince(mark).filter((turn) => turn.threadId === leadThread && turn.note).length === 1 &&
          [lead.id, reviser.id].every((agentId) =>
            current.service.listQueue(agentId).deliveries.every((delivery) => ended(delivery.status)),
          ),
      );
      assert.deepEqual(
        turnsSince(mark)
          .filter((turn) => turn.threadId === leadThread)
          .map((turn) => turn.note),
        [false, false, true],
        "One continuation runs, and a continuation with no tool step does not continue again.",
      );
      assert.equal(
        loggedChecks().length - checks,
        2,
        "Only the final check runs after the continuation with no tool step.",
      );
      const shows = (text: string | undefined) => chatMessages(lead.id).some((message) => message.text === text);
      assert.ok(shows(pending[1]), "The continuation's answer shows.");
      assert.ok(!shows(pending[2]), "No third pending message shows.");
      assert.deepEqual(
        stopLines(lead.id).map((line) => line.text),
        [
          "The agent stopped before the request was done. It cannot continue by itself again. Send a message to continue.",
        ],
        "The chat says that the agent stopped.",
      );
      assert.equal(continuationLines(lead.id).length, 0, "No continuation line shows.");
      assert.equal(errorsFor(lead.id, since).length, 0, "No error shows.");
      return { turns: turnsSince(mark).length };
    },
  );

  await check("a gap that asks for a routine-only tool in a user's request ends the request", async () => {
    const results = [];
    for (const missing of [
      "Call openbot.routine_no_update as the routine instructs.",
      "The reminder is off. Also call mcp__openbot__routine_report_failure.",
    ]) {
      const keeper = await createAgent("Keeper");
      const mark = loggedTurns().length;
      const checks = loggedChecks().length;
      const id = await send(
        keeper.id,
        `Yes, I sent the invoice to Anna. ${verdicts({ verdict: "continue", missing }, { verdict: "done" })} ${plan(
          { steps: [], commands: ["update_routine r1 active false"], answer: "Good. I turned off the reminder." },
          { steps: [], commands: ["routine_no_update"], answer: "Good. I turned off the reminder." },
        )}`,
      );
      assert.equal(await settled(id), "completed");
      assert.deepEqual(
        turnsSince(mark).map((turn) => turn.note),
        [false],
        "No continuation runs for a routine-only tool.",
      );
      assert.equal(loggedChecks().length - checks, 1, "The finish check runs once.");
      assert.equal(stopLines(keeper.id).length, 0, "No stop line shows.");
      assert.equal(continuationLines(keeper.id).length, 0, "No continuation line shows.");
      results.push(turnsSince(mark).length);
    }

    const worker = await createAgent("Worker");
    const mark = loggedTurns().length;
    const id = await send(
      worker.id,
      `Move the reminders. ${verdicts({ verdict: "continue", missing: "Move the second reminder too." }, { verdict: "done" })} ${plan(
        { steps: [], commands: ["move reminder 1"], answer: "I moved the first reminder." },
        { steps: [], commands: ["move reminder 2"], answer: "I moved the second reminder." },
      )}`,
    );
    assert.equal(await settled(id), "completed");
    assert.deepEqual(
      turnsSince(mark).map((turn) => turn.note),
      [false, true],
      "A gap with no routine-only tool still continues.",
    );
    return { turns: [...results, turnsSince(mark).length] };
  });

  await check(
    "a continuation with no tool step that names its next step, or with no answer, keeps its behavior",
    async () => {
      const writer = await createAgent("Writer");
      const mark = loggedTurns().length;
      const id = await send(
        writer.id,
        `Write the report. ${verdicts({ verdict: "continue", missing: "Write the report file." }, { verdict: "done" })} ${plan(
          { steps: [], commands: ["ls notes"], answer: "I read the notes." },
          { steps: [], answer: "Next, I'll write the report file." },
          { steps: [], commands: ["write report.md"], answer: "The report file is written." },
        )}`,
      );
      assert.equal(await settled(id), "completed");
      assert.deepEqual(
        turnsSince(mark).map((turn) => turn.note),
        [false, true, true],
        "A continuation that names its next step continues once more.",
      );

      const silent = await createAgent("Silent");
      const quietMark = loggedTurns().length;
      const empty = await send(
        silent.id,
        `Sort the notes. ${verdicts({ verdict: "continue", missing: "Sort the rest of the notes." })} ${plan(
          { steps: [], commands: ["sort notes"], answer: "I sorted half of the notes." },
          { steps: [], noAnswer: true },
        )}`,
      );
      assert.equal(await settled(empty), "completed");
      assert.deepEqual(
        turnsSince(quietMark).map((turn) => turn.note),
        [false, true],
        "One continuation runs.",
      );
      assert.equal(stopLines(silent.id).length, 0, "An empty continuation shows no stop line.");
      return { turns: turnsSince(mark).length };
    },
  );

  await check("a Stop or a new message during a slow finish check ends the check at once", async () => {
    const slow = (missing: string): Verdict => ({ verdict: "continue", missing, delayMs: 20_000 });
    const quick = 8_000;
    const stopped = await createAgent("Halted");
    let mark = loggedTurns().length;
    let checks = loggedChecks().length;
    const first = await send(
      stopped.id,
      `Fix the stopped files. ${verdicts(slow("Fix the stopped rest."))} ${plan({ steps: [], commands: ["fix a.ts"], answer: "I fixed a.ts." })}`,
    );
    await waitFor("the slow check", () => loggedChecks().length > checks);
    const turnId = turnsSince(mark)[0]?.turnId;
    assert.ok(turnId, "The request ran a turn.");
    await runCauseEffect(current.service.interrupt(stopped.id, turnId));
    assert.ok(ended(await settled(first, quick)), "The Stop ends the request before the check answers.");
    assert.equal(turnsSince(mark).length, 1, "No continuation turn runs after the Stop.");
    assert.equal(continuationLines(stopped.id).length, 0);

    const queued = await createAgent("Overtaken");
    mark = loggedTurns().length;
    checks = loggedChecks().length;
    const second = await send(
      queued.id,
      `Fix the queued files. ${verdicts(slow("Fix the queued rest."))} ${plan({ steps: [], commands: ["fix b.ts"], answer: "I fixed b.ts." })}`,
    );
    await waitFor("the slow check", () => loggedChecks().length > checks);
    const next = await send(queued.id, "Use tabs.");
    assert.equal(await settled(second, quick), "completed", "The new message ends the check before it answers.");
    assert.equal(await settled(next, quick), "completed");
    const turns = turnsSince(mark);
    assert.deepEqual(
      turns.map((turn) => turn.note),
      [false, false],
      "No continuation turn runs, and the new message runs next.",
    );
    assert.ok(turns[1]?.text.includes("Use tabs."));
    assert.equal(continuationLines(queued.id).length, 0);

    const sided = await createAgent("Sided");
    mark = loggedTurns().length;
    checks = loggedChecks().length;
    const task = await runCauseEffect(
      current.service.startTask({
        agentId: sided.id,
        text: `Fix the thread files. ${verdicts(slow("Fix the thread rest."))} ${plan({ steps: [], commands: ["fix c.ts"], answer: "I fixed c.ts." })}`,
      }),
    );
    await waitFor("the slow check", () => loggedChecks().length > checks);
    const taskDelivery = current.service
      .readTask(sided.id, task.id)
      .messages.find((message) => message.delivery !== undefined)?.delivery?.id;
    assert.ok(taskDelivery, "The side thread holds the request's delivery.");
    await runCauseEffect(current.service.stopTask({ agentId: sided.id, taskId: task.id }));
    assert.ok(ended(await settled(taskDelivery, quick)), "The Stop ends the request before the check answers.");
    assert.equal(turnsSince(mark).length, 1, "No continuation turn runs after the Stop.");
    assert.equal(continuationLines(sided.id, task.threadId).length, 0);
    return { checks: loggedChecks().length - checks };
  });

  await check("a done or user verdict, a bad answer, or a turn with no tool ends the request", async () => {
    const agent = await createAgent("Settled");
    const cases: { name: string; verdict: Verdict; commands: string[]; checks: number }[] = [
      { name: "no tool", verdict: { verdict: "continue", missing: "Do more." }, commands: [], checks: 0 },
      { name: "done", verdict: { verdict: "done" }, commands: ["bun test"], checks: 1 },
      {
        name: "user",
        verdict: { verdict: "user", missing: "Ask which account to use." },
        commands: ["gh auth status"],
        checks: 1,
      },
      { name: "blocked", verdict: { verdict: "blocked" }, commands: ["curl https://example.com"], checks: 1 },
      { name: "no JSON", verdict: "The request looks finished to me.", commands: ["ls"], checks: 1 },
      { name: "continue with no gap", verdict: { verdict: "continue" }, commands: ["ls"], checks: 1 },
    ];
    const results = [];
    for (const item of cases) {
      const mark = loggedTurns().length;
      const checks = loggedChecks().length;
      const lines = continuationLines(agent.id).length;
      const id = await send(
        agent.id,
        `Case ${item.name}. ${verdicts(item.verdict)} ${plan({ steps: [], commands: item.commands, answer: "Here it is." })}`,
      );
      assert.equal(await settled(id), "completed");
      assert.equal(turnsSince(mark).length, 1, `${item.name}: no continuation runs.`);
      assert.equal(loggedChecks().length - checks, item.checks, `${item.name}: the check count.`);
      assert.equal(continuationLines(agent.id).length, lines, `${item.name}: no line shows.`);
      results.push(item.name);
    }
    return { cases: results };
  });

  await check(
    "a turn with tool steps and no answer gets a finish check, and the notice shows only at the end",
    async () => {
      const agent = await createAgent("Silent");
      const noticesOf = () =>
        chatMessages(agent.id).filter((message) => message.itemType === NO_ANSWER_NOTICE_ITEM_TYPE);
      const cases = [
        {
          name: "continue, then an answer",
          verdicts: [{ verdict: "continue", missing: "Fix c.ts, then tell the user the result." }],
          turns: [
            { steps: [], commands: ["edit a.ts"], noAnswer: true },
            { steps: [], commands: ["edit c.ts"], answer: "I fixed a.ts and c.ts." },
          ],
          expected: { turns: 2, checks: 2, notices: 0 },
        },
        {
          name: "done",
          verdicts: [{ verdict: "done" }],
          turns: [{ steps: [], commands: ["edit a.ts"], noAnswer: true }],
          expected: { turns: 1, checks: 1, notices: 1 },
        },
        {
          name: "continue, then no answer again",
          verdicts: [{ verdict: "continue", missing: "Fix c.ts." }, { verdict: "user" }],
          turns: [
            { steps: [], commands: ["edit a.ts"], noAnswer: true },
            { steps: [], commands: ["edit c.ts"], noAnswer: true },
          ],
          expected: { turns: 2, checks: 2, notices: 1 },
        },
        {
          name: "continue, an answer, continue, then no answer",
          verdicts: [
            { verdict: "continue", missing: "Fix c.ts." },
            { verdict: "continue", missing: "Run the tests." },
          ],
          turns: [
            { steps: [], commands: ["edit a.ts"], noAnswer: true },
            { steps: [], commands: ["edit c.ts"], answer: "I fixed a.ts and c.ts." },
            { steps: [], commands: ["bun test"], noAnswer: true },
          ],
          expected: { turns: 3, checks: 2, notices: 0 },
        },
      ] satisfies { name: string; verdicts: Verdict[]; turns: FakeTurn[]; expected: Record<string, number> }[];
      const results = [];
      for (const item of cases) {
        const mark = loggedTurns().length;
        const checks = loggedChecks().length;
        const notices = noticesOf().length;
        const since = current.events.length;
        const id = await send(agent.id, `Fix a.ts and c.ts. ${verdicts(...item.verdicts)} ${plan(...item.turns)}`);
        assert.equal(await settled(id), "completed");
        const turns = turnsSince(mark);
        if (item.expected.notices > 0)
          await waitFor(`${item.name}: the notice`, () => noticesOf().length - notices >= item.expected.notices);
        const ran = loggedChecks().slice(checks);
        const shown = noticesOf().slice(notices);
        const result = { name: item.name, turns: turns.length, checks: ran.length, notices: shown.length };
        assert.deepEqual(result, { name: item.name, ...item.expected }, `${item.name}: turns, checks and notices.`);
        assert.ok(ran[0]?.text.includes("no answer to the user"), `${item.name}: the check knows there is no answer.`);
        assert.ok(!ran[0]?.text.includes("<answer>"), `${item.name}: the check shows no empty answer.`);
        const warnings = errorsFor(agent.id, since).filter(
          (event) => event.type === "error" && event.message === shown[0]?.text,
        );
        assert.equal(warnings.length, shown.length, `${item.name}: the warning shows with the notice only.`);
        if (shown.length === 0) assert.equal(errorsFor(agent.id, since).length, 0, `${item.name}: no warning shows.`);
        else
          assert.equal(
            shown[0]?.id,
            `${turns.at(-1)?.turnId}:no-answer`,
            `${item.name}: the notice belongs to the last turn.`,
          );
        results.push(result);
      }
      const mark = loggedTurns().length;
      const checks = loggedChecks().length;
      const notices = noticesOf().length;
      const since = current.events.length;
      const stopped = await send(
        agent.id,
        `Fix b.ts. ${verdicts({ verdict: "continue", missing: "Fix d.ts.", delayMs: 20_000 })} ${plan({ steps: [], commands: ["edit b.ts"], noAnswer: true })}`,
      );
      await waitFor("the slow check", () => loggedChecks().length > checks);
      const stoppedTurn = turnsSince(mark)[0]?.turnId;
      assert.ok(stoppedTurn, "The stopped request ran a turn.");
      await runCauseEffect(current.service.interrupt(agent.id, stoppedTurn));
      assert.ok(ended(await settled(stopped, 8_000)), "The Stop ends the request before the check answers.");
      assert.equal(turnsSince(mark).length, 1, "No continuation turn runs after the Stop.");
      assert.equal(noticesOf().length, notices, "Stop during the check: no notice shows.");
      assert.equal(errorsFor(agent.id, since).length, 0, "Stop during the check: no warning shows.");
      results.push({ name: "Stop during the check", turns: 1, checks: 1, notices: 0 });
      return { results };
    },
  );

  await check("a turn with no tool that ends on a promise gets a finish check", async () => {
    const cases = [
      { answer: "Sure, I'll research the three options now.", verdict: { verdict: "continue", missing: "Do it." } },
      { answer: "Pode deixar, vou pesquisar isso agora.", verdict: { verdict: "continue", missing: "Faça." } },
      { answer: "Sure, I'll research the three options now.", verdict: { verdict: "done" } },
      {
        answer: "I found the options. I’ll check the prices.",
        verdict: { verdict: "continue", missing: "Check the prices of the three options." },
      },
      { answer: "Let me know if you need anything else.", verdict: { verdict: "continue", missing: "Do more." } },
      { answer: "I will not delete the files.", verdict: { verdict: "continue", missing: "Do more." } },
      { answer: "Não vou apagar isso.", verdict: { verdict: "continue", missing: "Do more." } },
      { answer: "You are right. I did not apply the fix yet.", verdict: { verdict: "continue", missing: "Apply it." } },
      { answer: "Ainda não apliquei a correção.", verdict: { verdict: "continue", missing: "Aplique." } },
      {
        answer: "I will apply the fix now. The audit found two problems.",
        verdict: { verdict: "continue", missing: "Fix both problems." },
      },
      {
        answer: "Next I will:\n- fix the build path\n- add the release check",
        verdict: { verdict: "continue", missing: "Fix the build path." },
      },
      {
        answer: `${"The audit found a wrong path in the build step and a missing check in the release script. ".repeat(5)}I will apply the fix now.`,
        verdict: { verdict: "continue", missing: "Fix the release script." },
      },
      {
        answer: "I fixed the build path and added the release check.",
        verdict: { verdict: "continue", missing: "Do more." },
      },
      { answer: "I did not find any problem in the audit.", verdict: { verdict: "continue", missing: "Do more." } },
      {
        answer: "The parser reads tokens. I didn't make any changes.",
        verdict: { verdict: "continue", missing: "Do more." },
      },
      {
        answer: "Next I will:\n* fix the build path\n* add the release check",
        verdict: { verdict: "continue", missing: "Add the release check." },
      },
      {
        answer: "Let me explain how this works. The parser reads tokens and builds a tree.",
        verdict: { verdict: "continue", missing: "Do more." },
      },
    ] satisfies { answer: string; verdict: Verdict }[];
    const results = [];
    for (const [index, item] of cases.entries()) {
      const agent = await createAgent(`Promiser${index}`);
      const mark = loggedTurns().length;
      const checks = loggedChecks().length;
      const id = await send(
        agent.id,
        `Research the options. ${verdicts(item.verdict)} ${plan(
          { steps: [], commands: [], answer: item.answer },
          { steps: [], commands: ["search"], answer: "Here are the results." },
        )}`,
      );
      assert.equal(await settled(id), "completed");
      results.push({
        answer: item.answer,
        turns: turnsSince(mark).length,
        checks: loggedChecks().length - checks,
      });
    }
    assert.deepEqual(
      results.map(({ turns, checks }) => [turns, checks]),
      [
        [2, 2],
        [2, 2],
        [1, 1],
        [2, 2],
        [1, 0],
        [1, 0],
        [1, 0],
        [2, 2],
        [2, 2],
        [2, 2],
        [2, 2],
        [2, 2],
        [1, 0],
        [1, 0],
        [1, 0],
        [2, 2],
        [1, 0],
      ],
      "A promise or an admission of undone work continues on a continue verdict, ends on done, and a closing, a refusal or a report gets no check.",
    );
    const agent = await createAgent("Admitter");
    const mark = loggedTurns().length;
    const checks = loggedChecks().length;
    const id = await send(
      agent.id,
      `Fix the problem from the audit. ${verdicts(
        { verdict: "continue", missing: "Apply the fix." },
        { verdict: "done" },
      )} ${plan(
        { steps: [], commands: [], answer: "I will apply the fix now." },
        { steps: [], commands: [], answer: "I have not applied the fix yet." },
        { steps: [], commands: ["edit"], answer: "I applied the fix." },
      )}`,
    );
    assert.equal(await settled(id), "completed");
    assert.deepEqual(
      [turnsSince(mark).length, loggedChecks().length - checks],
      [3, 2],
      "An admission after a continuation gets a check and continues again.",
    );
    return { results };
  });

  await check("a text-only reply after tool work in this or the previous request gets a finish check", async () => {
    const agent = await createAgent("Corrector");
    const ask = async (text: string) => {
      const mark = loggedTurns().length;
      const checks = loggedChecks().length;
      assert.equal(await settled(await send(agent.id, text)), "completed");
      return [turnsSince(mark).length, loggedChecks().length - checks];
    };
    const results = [
      await ask(
        `Make the header green. ${verdicts({ verdict: "done" })} ${plan({ steps: [], commands: ["edit theme.css"], answer: "The header is green now." })}`,
      ),
      await ask(
        `The header is still blue. ${verdicts({ verdict: "continue", missing: "Fix the color in header.css." }, { verdict: "done" })} ${plan(
          {
            steps: [],
            answer:
              "You are right. I changed the color in theme.css, but the header keeps its own value in header.css. That was my mistake.",
          },
          { steps: [], commands: ["edit header.css"], answer: "The header is green now." },
        )}`,
      ),
      await ask(`Thanks. ${verdicts({ verdict: "done" })} ${plan({ steps: [], answer: "Glad it works now." })}`),
      await ask(
        `Make it brighter. ${verdicts({ verdict: "continue", missing: "Do more." })} ${plan({ steps: [], answer: "Which green do you want: lime or mint?" })}`,
      ),
      await ask(
        `Lime. ${verdicts({ verdict: "continue", missing: "Do more." })} ${plan({ steps: [], answer: "Lime is a good choice for a header." })}`,
      ),
    ];
    assert.deepEqual(
      results,
      [
        [1, 1],
        [2, 2],
        [1, 1],
        [1, 0],
        [1, 0],
      ],
      "A text-only correction after tool work continues; a closing after tool work gets one check; a question and a reply two requests after the tool work get no check.",
    );
    return { results };
  });

  await check("a reported block without tool use gets checked before the agent stops", async () => {
    const agent = await createAgent("Blocked");
    const cases = [
      {
        answer: "I'm blocked. The export failed.",
        verdict: { verdict: "continue", missing: "Check the export options." },
      },
      {
        answer: "Can you take over and sign in?",
        verdict: { verdict: "continue", missing: "Check saved logins on the sign-in tab." },
      },
      {
        answer: "I cannot sign in. Please approve the passkey.",
        verdict: { verdict: "user", missing: "Passkey required." },
      },
      {
        answer: "Status: blocked. The service is offline.",
        verdict: { verdict: "blocked", missing: "Service unavailable." },
      },
    ] satisfies { answer: string; verdict: Verdict }[];
    for (const { answer, verdict } of cases) {
      const mark = loggedTurns().length;
      const checks = loggedChecks().length;
      const id = await send(
        agent.id,
        `Export the report. ${verdicts(verdict)} ${plan(
          { steps: [], answer },
          { steps: [], commands: ["export report"], answer: "I exported the report." },
        )}`,
      );
      assert.equal(await settled(id), "completed");
      const turns = turnsSince(mark);
      const resume = verdict.verdict === "continue";
      assert.equal(loggedChecks().length - checks, resume ? 2 : 1, answer);
      assert.equal(turns.length, resume ? 2 : 1, answer);
      if (resume) assert.ok(turns[1]?.text.includes(verdict.missing));
    }
    return { cases };
  });

  await check("an offer question continues only on a continue verdict", async () => {
    const agent = await createAgent("Offering");
    const offer = "I fixed a.ts. Do you want me to fix b.ts too?";
    const mark = loggedTurns().length;
    const id = await send(
      agent.id,
      `Fix a.ts and b.ts. ${verdicts({ verdict: "continue", missing: "Fix b.ts: the request asked for it." })} ${plan(
        { steps: [], commands: ["edit a.ts"], answer: offer },
        { steps: [], commands: ["edit b.ts"], answer: "I fixed b.ts." },
      )}`,
    );
    assert.equal(await settled(id), "completed");
    assert.deepEqual(
      turnsSince(mark).map((turn) => turn.note),
      [false, true],
      "The offer of work that the request asked for continues.",
    );
    const asked = loggedTurns().length;
    const question = await send(
      agent.id,
      `Clean the cache. ${verdicts({ verdict: "user" })} ${plan({
        steps: [],
        commands: ["du -sh cache"],
        answer: "The cache holds 4 GB. Do you want me to delete it?",
      })}`,
    );
    assert.equal(await settled(question), "completed");
    assert.equal(turnsSince(asked).length, 1, "A question that needs the user does not continue.");
    return { offer: 2, question: 1 };
  });

  await check("a key saved in an earlier turn of the request shows to each later check", async () => {
    const agent = await createAgent("KeyForm");
    const mark = loggedTurns().length;
    const checks = loggedChecks().length;
    const secret = "sk-e2e-form-value-4f7a9c2d1b";
    const id = await send(
      agent.id,
      `Connect the service and give me a secure field for its key. ${verdicts({ verdict: "continue", missing: "Test the connection." })} ${plan(
        {
          steps: [],
          calls: [{ tool: "request_api_key", arguments: { name: "SERVICE_API_KEY", title: "Service key" } }],
          commands: ["service setup"],
          answer: "The service is set up.",
        },
        { steps: [], commands: ["service test"], answer: "The service works." },
      )}`,
    );
    const prompt = await waitFor("the API key form", () =>
      current.service.pendingPrompts().find((pending) => pending.agentId === agent.id),
    );
    await runCauseEffect(current.service.respondToPrompt({ requestId: prompt.requestId, answers: { key: [secret] } }));
    assert.equal(await settled(id), "completed");
    assert.deepEqual(
      turnsSince(mark).map((turn) => turn.note),
      [false, true],
      "One continuation turn runs.",
    );
    const ran = loggedChecks().slice(checks);
    assert.equal(ran.length, 2, "Each turn gets one check.");
    const form = 'answered: secure form "Service key" (SERVICE_API_KEY)';
    for (const [index, entry] of ran.entries()) {
      assert.ok(
        entry.text.includes(`<completed-forms>\n- ${form}\n</completed-forms>`),
        `Check ${index + 1} sees the form.`,
      );
      assert.ok(entry.text.includes("A form in <completed-forms> is done."), `Check ${index + 1} has the rule.`);
      assert.ok(!entry.text.includes(secret), `Check ${index + 1} does not hold the key.`);
    }
    return { checks: ran.length, form };
  });

  await check(
    "a file that the agent attached in an earlier turn of the request shows to each later check",
    async () => {
      const agent = await createAgent("Picture");
      const picture = join(agent.workspacePath, "fox.png");
      await writeFile(picture, "picture");
      const mark = loggedTurns().length;
      const checks = loggedChecks().length;
      const id = await send(
        agent.id,
        `Make me a picture of a fox. ${verdicts({ verdict: "continue", missing: "Check the picture size." })} ${plan(
          {
            steps: [],
            calls: [{ tool: "attach_files_to_response", arguments: { paths: [picture] } }],
            commands: ["make picture"],
            answer: "Here is your fox.",
          },
          { steps: [], commands: ["picture size"], answer: "The picture is 512 by 512." },
        )}`,
      );
      assert.equal(await settled(id), "completed");
      assert.deepEqual(
        turnsSince(mark).map((turn) => turn.note),
        [false, true],
        "One continuation turn runs.",
      );
      const ran = loggedChecks().slice(checks);
      assert.equal(ran.length, 2, "Each turn gets one check.");
      for (const [index, entry] of ran.entries()) {
        assert.ok(entry.text.includes("<shown-files>\n- fox.png\n</shown-files>"), `Check ${index + 1} sees the file.`);
        assert.ok(
          entry.text.includes("The user already has each file in <shown-files>"),
          `Check ${index + 1} has the rule.`,
        );
      }
      return { checks: ran.length };
    },
  );

  await check("an answer that the provider cuts off continues once with no error", async () => {
    const agent = await createAgent("Cutoff");
    const mark = loggedTurns().length;
    const since = current.events.length;
    const id = await send(
      agent.id,
      `Explain it. ${plan({ steps: [], cutOff: CUT_OFF }, { steps: [], answer: "The complete answer." })}`,
    );
    assert.equal(await settled(id), "completed");
    const turns = turnsSince(mark);
    assert.deepEqual(
      turns.map((turn) => turn.note),
      [false, true],
      "One continuation turn runs.",
    );
    assert.ok(turns[1]?.text.includes("Your last turn stopped before you finished your answer"));
    assert.deepEqual(
      continuationLines(agent.id).map((line) => line.text),
      [sourceText("status.agent.providerExitContinues")],
      "The continuation line shows.",
    );
    checkContinuationRows(agent.id, true);
    assert.equal(errorsFor(agent.id, since).length, 0, "No error shows.");
    assert.ok(chatMessages(agent.id).some((message) => message.text === "The complete answer."));
    return { turns: turns.length };
  });

  await check("an answer that the provider cuts off again shows one error and does not continue again", async () => {
    const agent = await createAgent("Recutoff");
    const mark = loggedTurns().length;
    const since = current.events.length;
    const id = await send(
      agent.id,
      `Explain it. ${plan({ steps: [], cutOff: CUT_OFF }, { steps: [], cutOff: CUT_OFF })}`,
    );
    assert.equal(await settled(id), "failed");
    assert.deepEqual(
      turnsSince(mark).map((turn) => turn.note),
      [false, true],
      "Only one continuation turn runs.",
    );
    const errors = errorsFor(agent.id, since);
    assert.deepEqual(
      errors.map((event) => event.type === "error" && event.message),
      [CUT_OFF],
      "One error shows, with the provider text that the app shows as the cut-off text.",
    );
    assert.equal(userErrorMessage(CUT_OFF, ""), sourceText("error.agent.answerCutOff"));
    return { errors: errors.length };
  });

  await check("an answer whose stream drops continues once with no error", async () => {
    const agent = await createAgent("Dropped");
    const mark = loggedTurns().length;
    const since = current.events.length;
    const id = await send(
      agent.id,
      `Explain it. ${plan({ steps: [], cutOff: STREAM_DROPPED }, { steps: [], answer: "The complete answer." })}`,
    );
    assert.equal(await settled(id), "completed", "The message is not marked as not delivered.");
    const turns = turnsSince(mark);
    assert.deepEqual(
      turns.map((turn) => turn.note),
      [false, true],
      "One continuation turn runs.",
    );
    assert.deepEqual(
      continuationLines(agent.id).map((line) => line.text),
      [sourceText("status.agent.providerExitContinues")],
      "The continuation line shows.",
    );
    checkContinuationRows(agent.id, true);
    assert.equal(errorsFor(agent.id, since).length, 0, "No error shows.");
    assert.ok(chatMessages(agent.id).some((message) => message.text === "The complete answer."));
    return { turns: turns.length };
  });

  await check("an answer whose stream drops again shows one error and does not continue again", async () => {
    const agent = await createAgent("Redropped");
    const mark = loggedTurns().length;
    const since = current.events.length;
    const id = await send(
      agent.id,
      `Explain it. ${plan({ steps: [], cutOff: STREAM_DROPPED }, { steps: [], cutOff: STREAM_DROPPED })}`,
    );
    assert.equal(await settled(id), "failed");
    assert.deepEqual(
      turnsSince(mark).map((turn) => turn.note),
      [false, true],
      "Only one continuation turn runs.",
    );
    const errors = errorsFor(agent.id, since);
    assert.deepEqual(
      errors.map((event) => event.type === "error" && event.message),
      [STREAM_DROPPED],
      "One error shows, with the provider text that the app shows as the interrupted text.",
    );
    assert.equal(userErrorMessage(STREAM_DROPPED, ""), sourceText("error.kind.interrupted"));
    return { errors: errors.length };
  });

  await check("a stream that drops before any output shows the error at once and does not continue", async () => {
    const agent = await createAgent("Silentdrop");
    const mark = loggedTurns().length;
    const since = current.events.length;
    const id = await send(
      agent.id,
      `Explain it. ${plan({ steps: [], cutOff: STREAM_DROPPED, dropsBeforeOutput: true }, { steps: [], answer: "Unused." })}`,
    );
    assert.equal(await settled(id), "failed");
    assert.deepEqual(
      turnsSince(mark).map((turn) => turn.note),
      [false],
      "No continuation turn runs.",
    );
    assert.deepEqual(
      errorsFor(agent.id, since).map((event) => event.type === "error" && event.message),
      [STREAM_DROPPED],
      "The error shows one time.",
    );
    return { turns: 1 };
  });

  await check("a restart while a continuation waits completes the request with no new turn", async () => {
    const agent = await createAgent("Restart");
    const mark = loggedTurns().length;
    let stopping: Promise<void> | null = null;
    const stopAtContinuation = (event: AgentEvent) => {
      if (stopping || event.type !== "turn-completed" || event.agentId !== agent.id || !event.continues) return;
      stopping = runCauseEffect(current.service.stop());
    };
    current.service.on("event", stopAtContinuation);
    const id = await send(
      agent.id,
      `Index it. ${plan(
        {
          steps: [
            ["Scan", "completed"],
            ["Index", "pending"],
          ],
        },
        {
          steps: [
            ["Scan", "completed"],
            ["Index", "completed"],
          ],
        },
      )}`,
    );
    await waitFor("the app to stop at the continuation", () => stopping);
    await stopping;
    current.service.off("event", stopAtContinuation);
    assert.equal(turnsSince(mark).length, 1, "Only the first turn runs before the stop.");
    assert.equal(
      current.mailbox.getDelivery(id)?.planContinuation?.queued,
      true,
      "The request waits for its continuation.",
    );
    current.database.close();
    current = openService();
    const since = current.events.length;
    await runCauseEffect(current.service.initialize());
    assert.equal(await settled(id), "completed", "The request completes.");
    assert.equal(turnsSince(mark).length, 1, "No continuation turn runs after the restart.");
    assert.equal(
      current.service.listQueue(agent.id).deliveries.filter((delivery) => !ended(delivery.status)).length,
      0,
      "Nothing waits in the queue.",
    );
    assert.equal(errorsFor(agent.id, since).length, 0, "No error shows.");
    return { turns: 1 };
  });

  await check("a skipped Vault form stays dismissed across checks of the same request", async () => {
    await runCauseEffect(current.service.stop());
    current.database.close();
    const vault = new VaultService({
      store: new VaultStore(join(root, "vault.json"), {
        encrypt: (value) => Buffer.from(value).reverse(),
        decrypt: (value) => Buffer.from(value).reverse().toString(),
      }),
      canPersist: () => true,
    });
    await runCauseEffect(vault.load());
    current = openService(join(root, "vault-user-data"), vault.items);
    await runCauseEffect(current.service.initialize());
    const agent = await createAgent("SkipCard");
    const checks = loggedChecks().length;
    const id = await send(
      agent.id,
      `Show the card form and check the fare. ${verdicts({ verdict: "continue", missing: "Check the fare." })} ${plan(
        {
          steps: [],
          calls: [
            {
              namespace: "openbot_browser",
              tool: "request_vault_item",
              arguments: { kind: "card", title: "Flight card" },
            },
          ],
          commands: ["list fares"],
          answer: "The form closed without saving.",
        },
        { steps: [], commands: ["check fare"], answer: "The fare is $50." },
      )}`,
    );
    const prompt = await waitFor("the Vault card form", () =>
      current.service.pendingPrompts().find((pending) => pending.agentId === agent.id),
    );
    const answers = Object.fromEntries(prompt.questions.map((question) => [question.id, []]));
    await runCauseEffect(current.service.respondToPrompt({ requestId: prompt.requestId, answers }));
    assert.equal(await settled(id), "completed");
    const toolResults = completeLines(readFileSync(fakeLog, "utf8"))
      .filter(Boolean)
      .map((line): { method: string; result?: { contentItems: { text: string }[] } } => JSON.parse(line))
      .filter((entry) => entry.method === "toolResult");
    const result = JSON.parse(toolResults.at(-1)?.result?.contentItems[0]?.text ?? "{}");
    assert.equal(result.status, "skipped");
    assert.match(result.next, /Do not call request_vault_item for this item again unless the user asks/);
    const ran = loggedChecks().slice(checks);
    assert.equal(ran.length, 2);
    for (const entry of ran) {
      assert.ok(entry.text.includes('<skipped-forms>\n- Vault card form "Flight card"\n</skipped-forms>'));
      assert.ok(entry.text.includes("Do not tell the agent to show it again"));
      assert.ok(!entry.text.includes("<completed-forms>"));
    }
    const next = await send(
      agent.id,
      `Check the flight time. ${plan({ steps: [], commands: ["check time"], answer: "It leaves at noon." })}`,
    );
    assert.equal(await settled(next), "completed");
    const later = loggedChecks().slice(checks + ran.length);
    assert.equal(later.length, 1);
    assert.ok(!later[0]?.text.includes("<skipped-forms>"));
    return { checks: ran.length, laterChecks: later.length };
  });

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(current.service.stop()).catch(() => {});
  report.checkedAt = new Date().toISOString();
  current.database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  for (const entry of report.checks) process.stdout.write(`PASS ${entry.name}\n`);
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
