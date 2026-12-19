import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentEvent } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { AgentStore } from "../src/backend/agent-store";
import { AgentTasks } from "../src/backend/agent-tasks/agent-tasks";
import { AgentThreadStore } from "../src/backend/agent-threads/agent-thread-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "agent-thread-time-e2e");
const EARLIER = "2026-01-01T00:00:00.000Z";

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

const report: { passed: boolean; steps: Step[] } = { passed: false, steps: [] };

async function step<T>(name: string, run: () => Promise<T>): Promise<T> {
  process.stdout.write(`- ${name}\n`);
  try {
    const value = await run();
    report.steps.push({ name, passed: true, detail: value });
    return value;
  } catch (error) {
    report.steps.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
}

const root = await mkdtemp(join(tmpdir(), "openbot-agent-thread-time-"));
const database = new OpenBotDatabase(join(root, "state"));
const store = new AgentStore(join(root, "state"), join(root, "home"), database);
const mailbox = new MailboxStore(join(root, "state"), store.sharedRoot, database);
const conversation = new ConversationRuntime(
  store,
  () => {},
  () => store.list(),
);
const threads = new AgentThreadStore(database);
const events: AgentEvent[] = [];
const tasks = new AgentTasks({
  store: threads,
  mailbox,
  conversation,
  hooks: {
    emit: (event) => events.push(event),
    agent: (agentId) => store.list().find((agent) => agent.id === agentId),
    defaultTaskLimit: () => 4,
    hold: () => null,
    queued: () => {},
    turnActive: () => false,
    archived: () => Effect.void,
    turnAnswer: () => null,
    closeTask: () => Effect.void,
    fork: (work) => {
      Effect.runFork(work);
    },
  },
});

function setEarlierTime(taskId: string): void {
  database.connection
    .prepare(
      "UPDATE projection_agent_threads SET updated_at = ? WHERE legacy_task_id = ? OR (legacy_task_id IS NULL AND thread_id = ?)",
    )
    .run(EARLIER, taskId, taskId);
}

function thread(taskId: string) {
  const record = threads.task(taskId);
  assert.ok(record, "The thread is stored.");
  return { outcome: record.outcome, updatedAt: record.updatedAt };
}

function tasksChanged(agentId: string): number {
  return events.filter((event) => event.type === "agent-tasks-changed" && event.snapshot.agentId === agentId).length;
}

let turn = 0;

function endTurn(agentId: string, threadId: string, status: "completed" | "failed" | "interrupted"): void {
  const handled = tasks.event({
    type: "turn-completed",
    agentId,
    threadId,
    turnId: `thread-time-turn-${++turn}`,
    status,
    origin: "user",
    quiet: true,
  });
  assert.equal(handled, true, "The task list handles the turn end of its thread.");
}

try {
  await runCauseEffect(store.initialize());
  await runCauseEffect(mailbox.initialize());
  const requester = await runCauseEffect(
    store.createAgent({ name: "Lead", description: "Asks for work", avatarSeed: "thread-time-lead", avatarHue: null }),
  );
  const worker = await runCauseEffect(
    store.createAgent({
      name: "Worker",
      description: "Does the work",
      avatarSeed: "thread-time-worker",
      avatarHue: null,
    }),
  );
  const task = threads.create({ agentId: worker.id, origin: "user", title: "Ticket 3", titleSource: "agent" });
  conversation.registerTaskThread(worker.id, task.threadId);

  await step("the thread holds an open request of another agent, as before a host restart", async () => {
    const request = await runCauseEffect(
      mailbox.enqueue({
        sender: { kind: "agent", agentId: requester.id },
        recipientAgentIds: [worker.id],
        text: "Please do ticket 3.",
        expectsReply: true,
      }),
    );
    await runCauseEffect(
      mailbox.enqueue({
        sender: { kind: "agent", agentId: worker.id },
        senderTaskId: task.taskId,
        heldRequestIds: [request.messageId],
        recipientAgentIds: [requester.id],
        text: "I work on ticket 3.",
        expectsReply: false,
      }),
    );
    const left = mailbox.requestsLeftByTask(worker.id, task.taskId);
    assert.deepEqual(left, [request.messageId], "The host start releases this request.");
    return { requestsLeft: left.length };
  });

  await step("releasing the lost work at host start keeps the thread time", async () => {
    setEarlierTime(task.taskId);
    const changedBefore = tasksChanged(worker.id);
    await runCauseEffect(tasks.releaseAfterLostWork(task.taskId));
    const after = thread(task.taskId);
    assert.equal(after.outcome, "interrupted", "The thread shows that its work stopped.");
    assert.equal(after.updatedAt, EARLIER, "A host start does not move the thread up.");
    assert.ok(tasksChanged(worker.id) > changedBefore, "Clients get the new outcome.");
    return after;
  });

  await step("a failed turn keeps the time of its start", async () => {
    setEarlierTime(task.taskId);
    endTurn(worker.id, task.threadId, "failed");
    const after = thread(task.taskId);
    assert.equal(after.outcome, "failed");
    assert.equal(after.updatedAt, EARLIER);
    return after;
  });

  await step("an interrupted turn keeps the time of its start", async () => {
    setEarlierTime(task.taskId);
    endTurn(worker.id, task.threadId, "interrupted");
    const after = thread(task.taskId);
    assert.equal(after.outcome, "interrupted");
    assert.equal(after.updatedAt, EARLIER);
    return after;
  });

  await step("a completed turn still moves the thread up", async () => {
    setEarlierTime(task.taskId);
    endTurn(worker.id, task.threadId, "completed");
    const after = thread(task.taskId);
    assert.equal(after.outcome, "completed");
    assert.ok(after.updatedAt > EARLIER, "The answer moves the thread up.");
    return after;
  });

  await step("a started turn still moves the thread up", async () => {
    setEarlierTime(task.taskId);
    const handled = tasks.event({
      type: "turn-started",
      agentId: worker.id,
      threadId: task.threadId,
      turnId: `thread-time-turn-${++turn}`,
      origin: "user",
    });
    assert.equal(handled, true);
    const after = thread(task.taskId);
    assert.ok(after.updatedAt > EARLIER, "A new turn moves the thread up.");
    return after;
  });

  report.passed = true;
} finally {
  tasks.dispose();
  conversation.dispose();
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (!report.passed) process.exitCode = 1;
