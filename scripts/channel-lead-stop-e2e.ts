import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type ChannelMessage, isChannelChangeMarker } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/channel-lead-stop-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-channel-lead-stop-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");
const inputLog = join(root, "inputs.jsonl");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const CALL_MARK = "CHANNEL-CALL";
const HOLD_MARK = "HOLD-TURN\nNOW";
const PERSON = { id: "local", name: "Alex" };

const FAKE_CODEX = `#!/usr/bin/env node
const { appendFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
const INPUTS = ${JSON.stringify(inputLog)};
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
const finish = (threadId, turnId) => {
  const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
  write({ method: "item/completed", params: { threadId, turnId, item } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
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
      appendFileSync(INPUTS, JSON.stringify({ text }) + "\\n");
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      if (text.includes(${JSON.stringify(HOLD_MARK)})) return;
      const calls = text.includes(${JSON.stringify(CALL_MARK)}) ? [...text.matchAll(/<<ARGS([\\s\\S]*?)ARGS>>/g)] : [];
      const match = calls.at(-1);
      if (!match) return setTimeout(() => finish(params.threadId, turnId), 20);
      const id = "tool-" + turnId;
      waiting.set(id, { threadId: params.threadId, turnId });
      const { __tool, ...args } = JSON.parse(match[1].replace(/\\\\"/g, '"'));
      if (args.taskId === "$CURRENT_TASK") args.taskId = (text.match(/"task":\\{[^}]*?"id":"([^"]+)"/) || [])[1];
      return write({
        id,
        method: "item/tool/call",
        params: {
          threadId: params.threadId,
          turnId,
          callId: "call-" + turnId,
          namespace: "openbot",
          tool: "tool_call",
          arguments: { name: "openbot." + __tool, arguments: args },
        },
      });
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
        log({ turnId: turn.turnId, result: message.result ?? null, error: message.error ?? null });
        finish(turn.threadId, turn.turnId);
      }
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

interface InterruptArgs {
  agentId: string;
  reason?: string;
  taskId?: string;
}

interface ToolLog {
  turnId: string;
  result: { success: boolean; contentItems: { type: string; text: string }[] } | null;
  error: unknown;
}

const report: {
  calls: { name: string; turnId: string; success: boolean | null; text: string }[];
  notes: string[];
  checks: { name: string; passed: boolean }[];
  passed: boolean;
  error?: string;
} = { calls: [], notes: [], checks: [], passed: false };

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

function jsonLines<T>(path: string): T[] {
  let text = "";
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return [];
  }
  return text
    .split("\n")
    .slice(0, -1)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

const toolLogs = () => jsonLines<ToolLog>(fakeLog);
const turnInputs = () => jsonLines<{ text: string }>(inputLog).map((entry) => entry.text);

function pass(name: string, condition: boolean, detail?: string) {
  report.checks.push({ name, passed: condition });
  assert.ok(condition, detail ? `${name}: ${detail}` : name);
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
  timezone: () => "UTC",
  channelPersonAgentLevel: () => "manage",
  channelRemotePerson: () => false,
});

const channels = () => agents.channels;
const notes = (channelId: string): ChannelMessage[] =>
  channels()
    .store.messages(channelId)
    .filter((entry) => isChannelChangeMarker(entry.message));
const tasksOf = (channelId: string) => channels().store.tasks(channelId);
const task = (channelId: string, taskId: string) => tasksOf(channelId).find((item) => item.id === taskId);
const taskState = (channelId: string, taskId: string) => task(channelId, taskId)?.state;
const activeAssignments = (channelId: string, taskId: string) =>
  channels()
    .store.assignments(channelId)
    .filter((item) => item.taskId === taskId && ["starting", "running", "queued"].includes(item.state));

function send(channelId: string, text: string, recipientAgentId: string) {
  return runCauseEffect(
    channels().command(
      {
        type: "send",
        operationId: randomUUID(),
        channelId,
        text,
        recipientAgentId,
        replyToMessageId: null,
        attachmentDraftIds: [],
      },
      PERSON,
    ),
  );
}

async function interrupt(name: string, callerId: string, args: InterruptArgs) {
  const before = toolLogs().length;
  await runCauseEffect(
    agents.sendMessage({
      agentId: callerId,
      text: `${CALL_MARK} <<ARGS${JSON.stringify({ __tool: "interrupt_agent", ...args })}ARGS>>`,
    }),
  );
  const entry = await waitFor(`${name} tool result`, () => toolLogs()[before]);
  await waitFor(`the ${name} turn to end`, () =>
    agents
      .listQueue(callerId)
      .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status)),
  );
  const text = entry.result?.contentItems.map((item) => item.text).join("\n") ?? JSON.stringify(entry.error);
  report.calls.push({ name, turnId: entry.turnId, success: entry.result?.success ?? null, text });
  return { success: entry.result?.success === true, text };
}

async function heldTask(channelId: string, text: string, ownerAgentId: string, state: "running" | "queued") {
  const before = new Set(tasksOf(channelId).map((item) => item.id));
  await send(channelId, text, ownerAgentId);
  return waitFor(`a ${state} task of ${text}`, () =>
    tasksOf(channelId).find(
      (item) =>
        !before.has(item.id) &&
        item.ownerAgentId === ownerAgentId &&
        item.state === state &&
        (state === "queued" || activeAssignments(channelId, item.id).some((assignment) => assignment.turnId)),
    ),
  );
}

try {
  await runCauseEffect(agents.initialize());
  const create = async (name: string) => {
    const agent = await runCauseEffect(
      agents.createAgent({
        name,
        description: `${name} works in the team channels.`,
        avatarSeed: name.toLowerCase(),
        avatarHue: null,
        initialMessage: "Hello.",
      }),
    );
    await waitFor(`the first chat turn of ${name} to end`, () =>
      agents
        .listQueue(agent.id)
        .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status)),
    );
    return agent;
  };
  const lead = await create("Lead");
  const writer = await create("Writer");
  const tester = await create("Tester");
  const other = await create("Other");
  const save = (name: string, memberIds: string[], leadAgentId: string) => {
    const channelId = randomUUID();
    return runCauseEffect(
      channels().command(
        {
          type: "save",
          operationId: randomUUID(),
          channelId,
          draft: { name, title: "", instructions: "", members: memberIds.map((agentId) => ({ agentId })), leadAgentId },
        },
        PERSON,
      ),
    ).then(() => channelId);
  };
  const team = await save("team", [lead.id, writer.id, tester.id], lead.id);
  const side = await save("side", [other.id, writer.id, tester.id], other.id);

  const notesWrite = await heldTask(team, `Write the notes. ${HOLD_MARK}`, writer.id, "running");
  const testRun = await heldTask(side, `Test the build. ${HOLD_MARK}`, tester.id, "running");
  const testAgain = await heldTask(team, `Test the build again. ${HOLD_MARK}`, tester.id, "queued");

  const noTaskId = await interrupt("lead call without taskId", lead.id, {
    agentId: writer.id,
    reason: "Duplicate of an earlier request.",
  });
  pass(
    "Without taskId, a lead stops no channel task and gets the taskIds that it can stop",
    noTaskId.success &&
      noTaskId.text.includes('"runningChannelTask":true') &&
      noTaskId.text.includes(`"stoppableTaskIds":["${notesWrite.id}"]`) &&
      taskState(team, notesWrite.id) === "running",
    noTaskId.text,
  );
  const noReason = await interrupt("lead stop without a reason", lead.id, {
    agentId: writer.id,
    taskId: notesWrite.id,
  });
  pass(
    "A lead stop needs a reason, and the task keeps running",
    !noReason.success && noReason.text.includes("Give a short reason") && taskState(team, notesWrite.id) === "running",
    noReason.text,
  );
  const notLead = await interrupt("stop by the lead of another channel", other.id, {
    agentId: writer.id,
    taskId: notesWrite.id,
    reason: "Not my channel.",
  });
  pass(
    "The lead of another channel cannot stop a task of this channel by its taskId",
    !notLead.success &&
      notLead.text.includes("in a channel that you lead") &&
      taskState(team, notesWrite.id) === "running",
    notLead.text,
  );
  const unchanged = await interrupt("turn stop by the lead of another channel", other.id, {
    agentId: writer.id,
    reason: "Not my channel.",
  });
  pass(
    "Without taskId, the lead of another channel gets the earlier answer, and the task keeps running",
    unchanged.success &&
      unchanged.text.includes('"runningChannelTask":true') &&
      !unchanged.text.includes("stoppableTaskIds") &&
      unchanged.text.includes("Use the task controls in the channel.") &&
      taskState(team, notesWrite.id) === "running",
    unchanged.text,
  );
  const otherChannel = await interrupt("stop a task of a channel that the lead does not lead", lead.id, {
    agentId: tester.id,
    taskId: testRun.id,
    reason: "Not my channel.",
  });
  pass(
    "A lead cannot stop a task of a channel that it does not lead, even of a member of its own channel",
    !otherChannel.success &&
      otherChannel.text.includes("in a channel that you lead") &&
      taskState(side, testRun.id) === "running",
    otherChannel.text,
  );
  const wrongAgent = await interrupt("stop a task of another agent", lead.id, {
    agentId: tester.id,
    taskId: notesWrite.id,
    reason: "Wrong agent.",
  });
  pass(
    "A taskId of another member is refused",
    !wrongAgent.success &&
      wrongAgent.text.includes("not a task of this agent") &&
      taskState(team, notesWrite.id) === "running",
    wrongAgent.text,
  );
  pass("No refusal writes a note", notes(team).length === 0 && notes(side).length === 0);

  const running = await interrupt("lead stops a running task", lead.id, {
    agentId: writer.id,
    taskId: notesWrite.id,
    reason: "Duplicate of an earlier request.",
  });
  pass(
    "The lead stops the running task of a member of its channel",
    running.success && running.text.includes(notesWrite.id) && taskState(team, notesWrite.id) === "paused",
    running.text,
  );
  await waitFor("the turn of Writer to stop", () => activeAssignments(team, notesWrite.id).length === 0);
  const stopNote = notes(team).at(-1);
  pass(
    "A note in the channel names the lead, the member, the task and the reason",
    stopNote?.author.kind === "agent" &&
      stopNote.author.id === lead.id &&
      stopNote.message.source === "system" &&
      stopNote.message.text ===
        `Lead, the channel lead, stopped the task “Write the notes. HOLD-TURN” of Writer. Reason: Duplicate of an earlier request.`,
    stopNote?.message.text,
  );
  pass(
    "The stopped task says who stopped it",
    task(team, notesWrite.id)?.error === "Lead stopped this task. Continue, reassign or cancel it.",
    task(team, notesWrite.id)?.error ?? "",
  );
  pass(
    "The member gets no notice in its own chat",
    !agents
      .listQueue(writer.id)
      .deliveries.some((delivery) => delivery.sender.kind === "agent" && delivery.sender.agentId === lead.id),
  );

  const queued = await interrupt("lead stops a queued task", lead.id, {
    agentId: tester.id,
    taskId: testAgain.id,
    reason: "The request was dropped.",
  });
  pass(
    "The lead stops a queued task of a member by its taskId",
    queued.success && taskState(team, testAgain.id) === "paused" && activeAssignments(team, testAgain.id).length === 0,
    queued.text,
  );
  pass("The running task of the same member in the other channel goes on", taskState(side, testRun.id) === "running");
  const again = await interrupt("stop a stopped task", lead.id, {
    agentId: tester.id,
    taskId: testAgain.id,
    reason: "Again.",
  });
  pass(
    "A stopped task is not stopped twice",
    !again.success && again.text.includes("already stopped or ended") && notes(team).length === 2,
    again.text,
  );

  const inputsBefore = turnInputs().length;
  await runCauseEffect(agents.sendMessage({ agentId: writer.id, text: "Any news?" }));
  await send(team, "Say hello.", writer.id);
  await waitFor(
    "the new turns of Writer to end",
    () =>
      tasksOf(team).every((item) => item.ownerAgentId !== writer.id || !["queued", "running"].includes(item.state)) &&
      agents
        .listQueue(writer.id)
        .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status)),
  );
  pass(
    "Queued and new messages do not start the stopped task again",
    taskState(team, notesWrite.id) === "paused" && activeAssignments(team, notesWrite.id).length === 0,
    taskState(team, notesWrite.id),
  );
  const writerPacket = turnInputs()
    .slice(inputsBefore)
    .flatMap((text) => text.split("\n\n"))
    .find((part) => part.startsWith("{") && part.includes(`"agentId":${JSON.stringify(writer.id)}`));
  const stopped: { id: string; state: string }[] = writerPacket ? (JSON.parse(writerPacket).stoppedTasks ?? []) : [];
  pass(
    "The next packet of the member lists the stopped task as paused",
    stopped.some((item) => item.id === notesWrite.id && item.state === "paused"),
    JSON.stringify(stopped),
  );

  const retry = await heldTask(team, `Write the summary. ${HOLD_MARK}`, writer.id, "running");
  const notesBefore = notes(team).length;
  const retried = await Promise.all(
    [0, 1].map(() =>
      runCauseEffect(
        channels().leadStop({
          leadAgentId: lead.id,
          agentId: writer.id,
          taskId: retry.id,
          reason: "Retried.",
          operationId: "interrupt:retry",
        }),
      ),
    ),
  );
  pass(
    "A retried stop is stopped once and writes one note",
    retried.every((outcome) => outcome.kind === "stopped") &&
      taskState(team, retry.id) === "paused" &&
      notes(team).length === notesBefore + 1,
    JSON.stringify(retried),
  );

  await runCauseEffect(
    channels().command(
      { type: "cancel", operationId: randomUUID(), channelId: team, taskId: notesWrite.id, recipientAgentId: null },
      PERSON,
    ),
  );
  pass("A person cancels the stopped task with the channel controls", taskState(team, notesWrite.id) === "cancelled");
  report.notes.push(...notes(team).map((entry) => entry.message.text));
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
