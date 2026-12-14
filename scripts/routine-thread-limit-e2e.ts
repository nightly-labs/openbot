import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { RoutineScheduler } from "../src/backend/agent/routine-scheduler";
import { AgentStore } from "../src/backend/agent-store";
import { AgentTasks } from "../src/backend/agent-tasks/agent-tasks";
import { AgentThreadStore } from "../src/backend/agent-threads/agent-thread-store";
import { AgentWaitStore } from "../src/backend/agent-waits/agent-wait-store";
import { AgentWaits } from "../src/backend/agent-waits/agent-waits";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { RoutineTimer } from "../src/backend/routine-timer";
import { parseCreateRoutine } from "../src/main/ipc/agent-inputs";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "routine-thread-limit-e2e");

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

const root = await mkdtemp(join(tmpdir(), "openbot-routine-thread-limit-"));
const database = new OpenBotDatabase(join(root, "state"));
const store = new AgentStore(join(root, "state"), join(root, "home"), database);
const mailbox = new MailboxStore(join(root, "state"), store.sharedRoot, database);
const conversation = new ConversationRuntime(
  store,
  () => {},
  () => store.list(),
);
const threads = new AgentThreadStore(database);
const archivedHookCalls: string[][] = [];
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
    reportShown: () => Effect.void,
    turnActive: () => false,
    archived: (_agentId, archived) =>
      Effect.sync(() => {
        archivedHookCalls.push(archived.map((task) => task.taskId));
      }),
    turnAnswer: () => null,
    closeTask: () => Effect.void,
    fork: (work) => {
      Effect.runFork(work);
    },
  },
});
const waits = new AgentWaits({
  store: new AgentWaitStore({ database }),
  mailbox,
  hooks: {
    emit: () => {},
    ownsRoutine: () => true,
    hasRoutine: () => true,
    requireKnownAgent: (agentId) => {
      conversation.requireKnownAgent(agentId);
    },
    isSideThread: (agentId, taskId) => tasks.isSideThread(agentId, taskId),
  },
});
const timer = new RoutineTimer(
  () => [],
  () => false,
  () => {},
);
const scheduler = new RoutineScheduler({
  store,
  mailbox,
  conversation,
  timer,
  waits,
  timezone: () => "UTC",
  hooks: {
    emit: () => {},
    emitError: () => {},
    emitQueue: () => {},
    scheduleDrain: () => {},
    interrupt: () => Effect.void,
    awaitDrain: () => undefined,
    syncMailboxMessages: () => {},
    listAgents: () => store.list(),
    excludedAgents: () => new Set(),
    isRunning: () => false,
    usageLimited: () => false,
    routineThread: (agentId, routineId, routineName) => tasks.routineThread(agentId, routineId, routineName),
    waitThread: (agentId, taskId) => tasks.waitThread(agentId, taskId),
    queueHold: () => null,
    routineDeleted: () => Effect.void,
    checkScriptSkips: () => Effect.succeed(false),
    forkRun: (run) => {
      Effect.runFork(run);
    },
  },
});

let routineCount = 0;

async function runOneTimeRoutineInThread(agentId: string) {
  const at = new Date(Date.now() + 3_600_000);
  const routine = scheduler.create(
    parseCreateRoutine({
      agentId,
      name: `One-time check ${++routineCount}`,
      instruction: "Check the build and report the result.",
      active: true,
      timezone: "UTC",
      schedule: { kind: "once", date: at.toISOString().slice(0, 10), time: at.toISOString().slice(11, 16) },
      runIn: "thread",
    }),
    { recordConversationEvent: false },
  );
  await runCauseEffect(scheduler.processDue(new Date(routine.trigger.nextRunAt)));
  const run = scheduler.listRuns({ agentId, routineId: routine.id })[0];
  assert.ok(run, "The due one-time routine has a run.");
  const taskId = run.deliveryId ? mailbox.taskIdForDelivery(run.deliveryId) : null;
  return { routineId: routine.id, run, taskId, task: taskId ? threads.task(taskId) : null };
}

function fillWithUserThreads(agentId: string, count: number): void {
  for (let index = 0; index < count; index++)
    threads.create({ agentId, origin: "user", title: `User topic ${index + 1}`, titleSource: "auto" });
}

async function newAgent(name: string) {
  return runCauseEffect(
    store.createAgent({ name, description: name, avatarSeed: name.toLowerCase(), avatarHue: null }),
  );
}

try {
  await runCauseEffect(store.initialize());
  await runCauseEffect(mailbox.initialize());

  await step("Below the limit, a one-time routine runs in its own thread", async () => {
    const agent = await newAgent("Below");
    const result = await runOneTimeRoutineInThread(agent.id);
    assert.ok(result.taskId, "The run is queued in a thread, not in the main chat.");
    assert.equal(result.task?.routineId, result.routineId);
    return { status: result.run.status, taskId: result.taskId };
  });

  await step("At the limit, an idle routine thread is archived and the new run gets its own thread", async () => {
    const agent = await newAgent("Archive");
    const earlier = await runOneTimeRoutineInThread(agent.id);
    assert.ok(earlier.taskId && earlier.run.deliveryId, "The earlier run has its own thread.");
    await runCauseEffect(mailbox.cancel(agent.id, earlier.run.deliveryId));
    fillWithUserThreads(agent.id, INPUT_LIMITS.agentTasks - 1);
    assert.equal(threads.openTaskIds(agent.id).length, INPUT_LIMITS.agentTasks);
    const next = await runOneTimeRoutineInThread(agent.id);
    assert.ok(next.taskId, "The new run is queued in a thread, not in the main chat.");
    assert.equal(next.task?.routineId, next.routineId);
    assert.notEqual(threads.task(earlier.taskId)?.closedAt ?? null, null, "The idle routine thread is archived.");
    assert.equal(threads.openTaskIds(agent.id).length, INPUT_LIMITS.agentTasks);
    assert.deepEqual(archivedHookCalls.at(-1), [earlier.taskId], "Clients and drains hear about the archive.");
    const userThreadsOpen = threads
      .openTaskIds(agent.id)
      .flatMap((taskId) => threads.task(taskId) ?? [])
      .filter((task) => task.routineId === null).length;
    assert.equal(userThreadsOpen, INPUT_LIMITS.agentTasks - 1, "No thread of the user is archived.");
    return { archived: earlier.taskId, newThread: next.taskId };
  });

  await step(
    "At the limit with nothing to archive, the run fails with the limit notice and skips the main chat",
    async () => {
      const agent = await newAgent("Full");
      fillWithUserThreads(agent.id, INPUT_LIMITS.agentTasks);
      const result = await runOneTimeRoutineInThread(agent.id);
      assert.equal(result.run.status, "failed");
      assert.equal(result.run.deliveryId, null, "Nothing is queued, so the main chat stays free.");
      assert.equal(
        result.run.error,
        sourceText("error.backend.threadOpenLimitReached", { count: INPUT_LIMITS.agentTasks }),
      );
      assert.equal(threads.openTaskIds(agent.id).length, INPUT_LIMITS.agentTasks, "No thread of the user is archived.");
      return { status: result.run.status, error: result.run.error };
    },
  );

  report.passed = true;
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}

process.exit(report.passed ? 0 : 1);
