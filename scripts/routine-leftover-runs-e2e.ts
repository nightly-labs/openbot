import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { Routine, RoutineMissedPolicy, RoutineSchedule } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { RoutineScheduler } from "../src/backend/agent/routine-scheduler";
import { AgentRoutineStore } from "../src/backend/agent-routine-store";
import { AgentStore } from "../src/backend/agent-store";
import { AgentWaitStore } from "../src/backend/agent-waits/agent-wait-store";
import { AgentWaits } from "../src/backend/agent-waits/agent-waits";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { RoutineTimer } from "../src/backend/routine-timer";
import { StoredStateFailure } from "../src/backend/stored-state-effects";

const OUT = resolve(import.meta.dirname, "..", ".openbot-build", "routine-leftover-runs-e2e");
const LEFTOVERS = 41;

interface CaseResult {
  name: string;
  sent: Array<{ text: string; scheduledFor: string | null }>;
  unsentQueued: number;
  statuses: Record<string, number>;
}

interface Report {
  passed: boolean;
  error?: string;
  failedSends?: { unsentQueued: number; statuses: Record<string, number>; errors: Array<string | null> };
  turnedOff?: CaseResult;
  skip?: CaseResult;
  runOnce?: CaseResult;
  oneTime?: CaseResult;
  testRun?: CaseResult;
}
const MINUTE = 60_000;

interface Fixture {
  database: OpenBotDatabase;
  store: AgentStore;
  mailbox: MailboxStore;
  conversation: ConversationRuntime;
  timer: RoutineTimer;
  scheduler: RoutineScheduler;
  runs: AgentRoutineStore;
  agentId: string;
  errors: string[];
  limited: Set<string>;
  close(): void;
}

async function openFixture(root: string): Promise<Fixture> {
  const database = new OpenBotDatabase(join(root, "state"));
  const store = new AgentStore(join(root, "state"), join(root, "home"), database);
  const mailbox = new MailboxStore(join(root, "state"), store.sharedRoot, database);
  let conversation: ConversationRuntime | undefined;
  try {
    await runCauseEffect(store.initialize());
    await runCauseEffect(mailbox.initialize());
    const agent =
      store.list()[0] ??
      (await runCauseEffect(
        store.createAgent({
          name: "Schedule fixture",
          description: "Synthetic schedule fixture",
          avatarSeed: "routine-due",
          avatarHue: null,
        }),
      ));
    const errors: string[] = [];
    const limited = new Set<string>();
    conversation = new ConversationRuntime(
      store,
      () => {},
      () => store.list(),
    );
    const runtime = conversation;
    const timer = new RoutineTimer(
      () => [],
      () => false,
      (code) => errors.push(code),
    );
    const waits = new AgentWaits({
      store: new AgentWaitStore({ database }),
      mailbox,
      hooks: {
        emit: () => {},
        ownsRoutine: () => true,
        hasRoutine: () => true,
        requireKnownAgent: () => {},
        isSideThread: () => false,
      },
    });
    const scheduler = new RoutineScheduler({
      store,
      mailbox,
      conversation: runtime,
      timer,
      waits,
      timezone: () => "UTC",
      hooks: {
        emit: () => {},
        emitError: (code) => errors.push(code),
        emitQueue: () => {},
        scheduleDrain: () => {},
        interrupt: () => Effect.void,
        awaitDrain: () => undefined,
        syncMailboxMessages: () => {},
        listAgents: () => store.list(),
        excludedAgents: () => new Set(),
        isRunning: () => false,
        usageLimited: (agentId) => limited.has(agentId),
        routineThread: () => null,
        waitThread: () => null,
        queueHold: () => null,
        routineDeleted: () => Effect.void,
        checkScriptSkips: () => Effect.succeed(false),
        forkRun: (run) => {
          Effect.runFork(run);
        },
      },
    });
    return {
      database,
      store,
      mailbox,
      conversation: runtime,
      timer,
      scheduler,
      runs: new AgentRoutineStore(database),
      agentId: agent.id,
      errors,
      limited,
      close() {
        timer.dispose();
        runtime.dispose();
        database.close();
      },
    };
  } catch (error) {
    conversation?.dispose();
    database.close();
    throw error;
  }
}

function createRoutine(
  fixture: Fixture,
  name: string,
  schedule: RoutineSchedule,
  missedPolicy: RoutineMissedPolicy,
): Routine {
  return fixture.scheduler.create(
    {
      agentId: fixture.agentId,
      name,
      instruction: `${name} old instruction`,
      active: true,
      timezone: "UTC",
      schedule,
      limitPolicy: "wait",
      missedPolicy,
    },
    { recordConversationEvent: false },
  );
}

function everyThreeMinutes(): RoutineSchedule {
  const anchor = new Date(Math.ceil(Date.now() / MINUTE) * MINUTE + 30 * MINUTE);
  return { kind: "interval", amount: 3, unit: "minutes", anchorAt: anchor.toISOString() };
}

function seedLeftovers(fixture: Fixture, routine: Routine, count: number): string[] {
  const first = Date.now() - (count + 1) * 3 * MINUTE;
  return Array.from({ length: count }, (_, index) => {
    const scheduledFor = new Date(first + index * 3 * MINUTE).toISOString();
    fixture.runs.createRun(routine, routine.trigger.id, "scheduled", scheduledFor);
    return scheduledFor;
  });
}

function sent(fixture: Fixture, routine: Routine) {
  return fixture.mailbox
    .conversationMessages(fixture.agentId)
    .filter((message) => message.routine?.routineId === routine.id)
    .map((message) => ({ text: message.text, scheduledFor: message.routine?.scheduledFor ?? null }));
}

function statuses(fixture: Fixture, routine: Routine): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const run of fixture.runs.listRuns(fixture.agentId, routine.id, 100)) {
    counts[run.status] = (counts[run.status] ?? 0) + 1;
  }
  return counts;
}

function unsentQueued(fixture: Fixture, routine: Routine): number {
  return fixture.runs.pendingRuns().filter((run) => run.routineId === routine.id).length;
}

async function failedSendsDoNotPileUp(fixture: Fixture) {
  const routine = createRoutine(fixture, "Failing sends", everyThreeMinutes(), "skip");
  const original = fixture.store.getOrCreate;
  fixture.store.getOrCreate = () => Effect.fail(new StoredStateFailure({ cause: new Error("workspace unavailable") }));
  try {
    let at = Date.parse(routine.trigger.nextRunAt);
    for (let tick = 0; tick < 5; tick += 1) {
      await runCauseEffect(fixture.scheduler.processDue(new Date(at + 1_000)));
      at += 3 * MINUTE;
    }
  } finally {
    fixture.store.getOrCreate = original;
  }
  const errors = [...new Set(fixture.runs.listRuns(fixture.agentId, routine.id, 100).map((run) => run.error))];
  const result = { unsentQueued: unsentQueued(fixture, routine), statuses: statuses(fixture, routine), errors };
  assert.equal(result.unsentQueued, 0);
  assert.equal(result.statuses.failed, 5);
  assert.deepEqual(errors, [sourceText("error.backend.routineRunNotStarted")]);
  fixture.scheduler.update(
    { agentId: fixture.agentId, routineId: routine.id, active: false },
    { recordConversationEvent: false },
  );
  return result;
}

async function resumeCase(fixture: Fixture, name: string, setup: () => Routine, expectSent: number) {
  const routine = setup();
  await runCauseEffect(fixture.scheduler.resumePendingRuns());
  const result: CaseResult = {
    name,
    sent: sent(fixture, routine),
    unsentQueued: unsentQueued(fixture, routine),
    statuses: statuses(fixture, routine),
  };
  assert.equal(result.sent.length, expectSent, name);
  assert.equal(result.unsentQueued, 0, name);
  return { routine, result };
}

const root = await mkdtemp(join(tmpdir(), "openbot-routine-leftover-runs-"));
const fixture = await openFixture(root);
const report: Report = { passed: false };
try {
  report.failedSends = await failedSendsDoNotPileUp(fixture);

  const disabled = await resumeCase(
    fixture,
    "turned off after its instruction changed",
    () => {
      const routine = createRoutine(fixture, "Turned off", everyThreeMinutes(), "skip");
      seedLeftovers(fixture, routine, LEFTOVERS);
      fixture.scheduler.update(
        { agentId: fixture.agentId, routineId: routine.id, instruction: "Turned off new instruction" },
        { recordConversationEvent: false },
      );
      fixture.scheduler.update(
        { agentId: fixture.agentId, routineId: routine.id, active: false },
        { recordConversationEvent: false },
      );
      return routine;
    },
    0,
  );
  assert.equal(disabled.result.statuses.cancelled, LEFTOVERS);
  report.turnedOff = disabled.result;

  const skip = await resumeCase(
    fixture,
    "on with Skip",
    () => {
      const routine = createRoutine(fixture, "Skip", everyThreeMinutes(), "skip");
      seedLeftovers(fixture, routine, LEFTOVERS);
      return routine;
    },
    0,
  );
  report.skip = skip.result;

  let newest = "";
  const runOnce = await resumeCase(
    fixture,
    "on with Run once",
    () => {
      const routine = createRoutine(fixture, "Run once", everyThreeMinutes(), "run-once");
      newest = seedLeftovers(fixture, routine, LEFTOVERS).at(-1) ?? "";
      fixture.scheduler.update(
        { agentId: fixture.agentId, routineId: routine.id, instruction: "Run once new instruction" },
        { recordConversationEvent: false },
      );
      return routine;
    },
    1,
  );
  assert.equal(runOnce.result.sent[0]?.scheduledFor, newest);
  assert.equal(runOnce.result.sent[0]?.text, "Run once new instruction");
  assert.equal(runOnce.result.statuses.cancelled, LEFTOVERS - 1);
  report.runOnce = runOnce.result;

  const once = await resumeCase(
    fixture,
    "one-time reminder made before a stop",
    () => {
      const at = new Date(Math.ceil(Date.now() / MINUTE) * MINUTE + 30 * MINUTE);
      const routine = createRoutine(
        fixture,
        "One time",
        { kind: "once", date: at.toISOString().slice(0, 10), time: at.toISOString().slice(11, 16) },
        "run-once",
      );
      fixture.runs.createRun(routine, routine.trigger.id, "scheduled", routine.trigger.nextRunAt);
      fixture.runs.completeTrigger(routine.id, routine.trigger.id, new Date(Date.now() - 1_000));
      return routine;
    },
    1,
  );
  report.oneTime = once.result;

  const manual = await resumeCase(
    fixture,
    "test run of a routine that is off",
    () => {
      const routine = createRoutine(fixture, "Test run", everyThreeMinutes(), "skip");
      fixture.runs.createRun(routine, null, "test", new Date().toISOString());
      fixture.scheduler.update(
        { agentId: fixture.agentId, routineId: routine.id, active: false },
        { recordConversationEvent: false },
      );
      return routine;
    },
    1,
  );
  report.testRun = manual.result;
  report.passed = true;
} catch (error) {
  report.passed = false;
  report.error = error instanceof Error ? error.message : String(error);
  process.exitCode = 1;
} finally {
  fixture.close();
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"}: report in ${join(OUT, "report.json")}\n`);
}
