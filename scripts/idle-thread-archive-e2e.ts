import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { Effect } from "effect";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { AgentStore } from "../src/backend/agent-store";
import { AgentTasks, AgentThreadLimitError, IDLE_THREAD_ARCHIVE_MS } from "../src/backend/agent-tasks/agent-tasks";
import { type AgentThreadRecord, AgentThreadStore } from "../src/backend/agent-threads/agent-thread-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "idle-thread-archive-e2e");
const DAY_MS = 24 * 60 * 60_000;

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

const root = await mkdtemp(join(tmpdir(), "openbot-idle-thread-archive-"));
const database = new OpenBotDatabase(join(root, "state"));
const store = new AgentStore(join(root, "state"), join(root, "home"), database);
const mailbox = new MailboxStore(join(root, "state"), store.sharedRoot, database);
const conversation = new ConversationRuntime(
  store,
  () => {},
  () => store.list(),
);
const threads = new AgentThreadStore(database);
const busyThreads = new Set<string>();
const backgroundThreads = new Set<string>();
const threadsWaitingForUser = new Set<string>();
const archivedByHook: string[] = [];
const tasks = new AgentTasks({
  store: threads,
  mailbox,
  conversation,
  hooks: {
    emit: () => {},
    agent: (agentId) => store.list().find((agent) => agent.id === agentId),
    defaultTaskLimit: () => 4,
    hold: () => null,
    queued: () => {},
    messagedTask: () => {},
    reportShown: () => Effect.void,
    turnActive: (_agentId, threadId) => busyThreads.has(threadId),
    backgroundWork: (_agentId, threadId) => backgroundThreads.has(threadId),
    waitsForUser: (_agentId, threadId) => threadsWaitingForUser.has(threadId),
    activeRoutineIds: () => new Set(),
    archived: (_agentId, archived) =>
      Effect.sync(() => {
        archivedByHook.push(...archived.map((task) => task.taskId));
      }),
    turnAnswer: () => null,
    closeTask: () => Effect.void,
    fork: (work) => {
      Effect.runFork(work);
    },
  },
});

function lastActivity(task: AgentThreadRecord, at: number): void {
  database.connection
    .prepare("UPDATE projection_agent_threads SET updated_at = ? WHERE thread_id = ?")
    .run(new Date(at).toISOString(), task.threadId);
}

function isOpen(task: AgentThreadRecord): boolean {
  return threads.task(task.taskId)?.closedAt === null;
}

function openOrdinary(agentId: string): number {
  return threads.openTaskIds(agentId, "ordinary").length;
}

async function newAgent(name: string) {
  return runCauseEffect(
    store.createAgent({ name, description: "Keeps many threads", avatarSeed: name.toLowerCase(), avatarHue: null }),
  );
}

try {
  await runCauseEffect(store.initialize());
  await runCauseEffect(mailbox.initialize());
  const now = Date.now();
  const longAgo = now - IDLE_THREAD_ARCHIVE_MS - DAY_MS;

  await step("The sweep archives only finished threads with no activity for 14 days", async () => {
    const agent = await newAgent("Sweeper");
    const oldIdle = tasks.create(agent.id, "Old finished question", "user");
    const oldAgentStarted = tasks.create(agent.id, "Old finished job", "agent");
    const recent = tasks.create(agent.id, "Recent question", "user");
    const almostOld = tasks.create(agent.id, "Thirteen days quiet", "user");
    const oldWaiting = tasks.create(agent.id, "Old question waiting for me", "user");
    const oldRunning = tasks.create(agent.id, "Old long job", "user");
    const oldBackground = tasks.create(agent.id, "Old job with a background shell", "user");
    const routine = tasks.routineThread(agent.id, "daily-report", "Daily report");
    assert.ok(routine);
    for (const task of [oldIdle, oldAgentStarted, oldWaiting, oldRunning, oldBackground, routine])
      lastActivity(task, longAgo);
    lastActivity(almostOld, now - IDLE_THREAD_ARCHIVE_MS + DAY_MS);
    threadsWaitingForUser.add(oldWaiting.threadId);
    busyThreads.add(oldRunning.threadId);
    backgroundThreads.add(oldBackground.threadId);

    tasks.archiveIdleThreads([agent.id], now);

    assert.equal(isOpen(oldIdle), false, "An old finished user thread is archived.");
    assert.equal(isOpen(oldAgentStarted), false, "An old finished agent thread is archived.");
    assert.equal(isOpen(recent), true, "A recent thread stays open.");
    assert.equal(isOpen(almostOld), true, "A thread quiet for 13 days stays open.");
    assert.equal(isOpen(oldWaiting), true, "A thread that waits for the user stays open.");
    assert.equal(isOpen(oldRunning), true, "A running thread stays open.");
    assert.equal(isOpen(oldBackground), true, "A thread with background work stays open.");
    assert.equal(isOpen(routine), true, "A routine thread is not part of the sweep.");
    assert.deepEqual(archivedByHook.sort(), [oldIdle.taskId, oldAgentStarted.taskId].sort());
    const snapshot = tasks.snapshot(agent.id);
    assert.equal(snapshot.tasks.find((task) => task.id === oldIdle.taskId)?.state, "closed");

    tasks.reopen(threads.task(oldIdle.taskId) ?? oldIdle);
    assert.equal(isOpen(oldIdle), true, "An archived thread can be restored.");
    tasks.archiveIdleThreads([agent.id], Date.now());
    assert.equal(isOpen(oldIdle), true, "A restored thread counts as new activity.");
    threadsWaitingForUser.clear();
    busyThreads.clear();
    backgroundThreads.clear();
    return { archived: archivedByHook.length };
  });

  await step("A new thread at the limit archives the oldest finished thread", async () => {
    archivedByHook.length = 0;
    const agent = await newAgent("Busy");
    const open = Array.from({ length: INPUT_LIMITS.agentTasks }, (_, index) => {
      const task = tasks.create(agent.id, `Topic ${index}`, "user");
      lastActivity(task, now - (INPUT_LIMITS.agentTasks - index) * 60_000);
      return task;
    });
    const [oldest, secondOldest, thirdOldest] = open;
    assert.ok(oldest && secondOldest && thirdOldest);
    threadsWaitingForUser.add(oldest.threadId);
    busyThreads.add(secondOldest.threadId);

    const created = tasks.create(agent.id, "One more topic", "user");

    assert.equal(isOpen(created), true);
    assert.equal(openOrdinary(agent.id), INPUT_LIMITS.agentTasks, "The agent keeps the limit.");
    assert.equal(isOpen(oldest), true, "A thread that waits for the user is not archived.");
    assert.equal(isOpen(secondOldest), true, "A running thread is not archived.");
    assert.equal(isOpen(thirdOldest), false, "The oldest finished thread is archived.");
    assert.deepEqual(archivedByHook, [thirdOldest.taskId]);

    const fourthOldest = open[3];
    assert.ok(fourthOldest);
    tasks.restore(threads.task(thirdOldest.taskId) ?? thirdOldest);
    assert.equal(isOpen(thirdOldest), true, "The user can restore an archived thread at the limit.");
    assert.equal(isOpen(fourthOldest), false, "Restore archives the next oldest finished thread.");
    assert.equal(openOrdinary(agent.id), INPUT_LIMITS.agentTasks, "The agent keeps the limit after a restore.");
    busyThreads.clear();
    threadsWaitingForUser.clear();
    return { archived: thirdOldest.title, archivedOnRestore: fourthOldest.title };
  });

  await step("A new thread still fails when no open thread is finished", async () => {
    const agent = await newAgent("Waiting");
    const open = Array.from({ length: INPUT_LIMITS.agentTasks }, (_, index) =>
      tasks.create(agent.id, `Question ${index}`, "user"),
    );
    for (const task of open) threadsWaitingForUser.add(task.threadId);
    assert.throws(() => tasks.create(agent.id, "No room", "user"), AgentThreadLimitError);
    assert.ok(open.every(isOpen), "No thread that waits for the user is archived.");
    threadsWaitingForUser.clear();
    return { open: openOrdinary(agent.id) };
  });

  report.passed = true;
} finally {
  conversation.dispose();
  database.close();
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
}
