import assert from "node:assert/strict";
import { type ChildProcess, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { Routine, RoutineSchedule } from "@openbot/contracts/ipc";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { redactText } from "@openbot/logging";
import { Deferred, Effect } from "effect";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { RoutineScheduler } from "../src/backend/agent/routine-scheduler";
import { AgentRoutineStore } from "../src/backend/agent-routine-store";
import { AgentStore } from "../src/backend/agent-store";
import { AgentWaitStore } from "../src/backend/agent-waits/agent-wait-store";
import { AgentWaits } from "../src/backend/agent-waits/agent-waits";
import { ChannelImages } from "../src/backend/channel-images";
import { ChannelRoutineScheduler } from "../src/backend/channel-routine-scheduler";
import { ChannelRoutineStore } from "../src/backend/channel-routine-store";
import { ChannelService } from "../src/backend/channel-service";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { RoutineTimer } from "../src/backend/routine-timer";
import { WorkflowStore } from "../src/backend/workflows/workflow-store";
import { WorkflowTriggers, workflowScheduleDueAt } from "../src/backend/workflows/workflow-triggers";
import { routineTestThreads } from "./routine-test-threads";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "routine-due-revalidation-e2e");
const DEADLINE_MS = 10_000;
const OUTPUT_BYTES = 256 * 1024;
const CRASH_EXIT = 86;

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

interface Seed {
  first: Routine;
  changed: Routine;
  last: Routine;
  now: Date;
  future: Date;
}

type ScheduleKind = "cron" | "once";
type Mutation = "pause" | "resume" | "delete" | "reschedule" | "replace" | "edit" | "skip" | "wait" | "unchanged";

const CASES = [
  { name: "cron pause", kind: "cron", mutation: "pause" },
  { name: "one-time pause", kind: "once", mutation: "pause" },
  { name: "cron pause and resume", kind: "cron", mutation: "resume" },
  { name: "cron delete", kind: "cron", mutation: "delete" },
  { name: "one-time delete", kind: "once", mutation: "delete" },
  { name: "cron future schedule", kind: "cron", mutation: "reschedule" },
  { name: "one-time future schedule", kind: "once", mutation: "reschedule" },
  { name: "cron replaced trigger at the same time", kind: "cron", mutation: "replace" },
  { name: "one-time replaced trigger at the same time", kind: "once", mutation: "replace" },
  { name: "cron current instruction and name", kind: "cron", mutation: "edit" },
  { name: "one-time current instruction and name", kind: "once", mutation: "edit" },
  { name: "cron current skip policy", kind: "cron", mutation: "skip" },
  { name: "cron current wait policy", kind: "cron", mutation: "wait" },
  { name: "cron unchanged and overlap", kind: "cron", mutation: "unchanged" },
  { name: "one-time unchanged and replay", kind: "once", mutation: "unchanged" },
] satisfies Array<{ name: string; kind: ScheduleKind; mutation: Mutation }>;

async function within<T>(operation: Promise<T>, name: string, milliseconds = DEADLINE_MS): Promise<T> {
  let deadline: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_done, fail) => {
        deadline = setTimeout(() => fail(new Error(`Fixture deadline: ${name}.`)), milliseconds);
      }),
    ]);
  } finally {
    if (deadline) clearTimeout(deadline);
  }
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
        routineThread: routineTestThreads(store, mailbox, conversation),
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

function schedule(kind: ScheduleKind, at: Date): RoutineSchedule {
  return kind === "once"
    ? { kind: "once", date: at.toISOString().slice(0, 10), time: at.toISOString().slice(11, 16) }
    : { kind: "custom", expression: `${at.getUTCMinutes()} ${at.getUTCHours()} * * *` };
}

function seed(fixture: Fixture, kind: ScheduleKind, mutation: Mutation): Seed {
  const base = Math.ceil(Date.now() / 60_000) * 60_000 + 10 * 60_000;
  const create = (name: string, at: Date, scheduleKind: ScheduleKind, limitPolicy: "wait" | "skip" = "wait") =>
    fixture.scheduler.create(
      {
        agentId: fixture.agentId,
        name,
        instruction: `Synthetic ${name}`,
        active: true,
        timezone: "UTC",
        schedule: schedule(scheduleKind, at),
        limitPolicy,
      },
      { recordConversationEvent: false },
    );
  return {
    first: create("First", new Date(base), "once"),
    changed: create("Changed", new Date(base + 60_000), kind, mutation === "wait" ? "skip" : "wait"),
    last: create("Last", new Date(base + 120_000), "once"),
    now: new Date(base + 180_000),
    future: new Date(base + 10 * 60_000),
  };
}

function deliveryCount(fixture: Fixture, routine: Routine): number {
  return fixture.mailbox
    .taskRoutineDeliveries(fixture.agentId)
    .filter((message) => message.sender.kind === "routine" && message.sender.routineId === routine.id).length;
}

function runCount(fixture: Fixture, routine: Routine): number {
  return fixture.runs.listRuns(fixture.agentId, routine.id, 50, true).length;
}

async function raceCase(fixture: Fixture, kind: ScheduleKind, mutation: Mutation): Promise<void> {
  const saved = seed(fixture, kind, mutation);
  const entered = Deferred.makeUnsafe<void>();
  const release = Deferred.makeUnsafe<void>();
  const original = fixture.mailbox.enqueue;
  let gateCalls = 0;
  fixture.mailbox.enqueue = Effect.fn("RoutineDueFixture.enqueueGate")(function* (
    input: Parameters<typeof original>[0],
  ) {
    if (input.sender.kind === "routine" && input.sender.routineId === saved.first.id) {
      gateCalls += 1;
      yield* Deferred.succeed(entered, undefined);
      yield* Deferred.await(release);
    }
    return yield* original.call(fixture.mailbox, input);
  });
  const pass = runCauseEffect(fixture.scheduler.processDue(saved.now));
  void pass.catch(() => {});
  try {
    await within(
      Promise.race([
        Effect.runPromise(Deferred.await(entered)),
        pass.then(() => {
          throw new Error("The pass ended before it reached the enqueue gate.");
        }),
      ]),
      "first enqueue gate",
    );
    assert.equal(runCount(fixture, saved.first), 1);
    assert.equal(runCount(fixture, saved.changed), 0);
    assert.equal(runCount(fixture, saved.last), 0);
    const update = (fields: Parameters<RoutineScheduler["update"]>[0]) =>
      fixture.scheduler.update(fields, { recordConversationEvent: false });
    const target = { agentId: fixture.agentId, routineId: saved.changed.id };
    if (mutation === "pause" || mutation === "resume") {
      update({ ...target, active: false });
      if (mutation === "resume") update({ ...target, active: true });
    } else if (mutation === "delete") {
      await runCauseEffect(fixture.scheduler.delete(target, { recordConversationEvent: false }));
    } else if (mutation === "reschedule" || mutation === "replace") {
      const at = mutation === "replace" ? new Date(saved.changed.trigger.nextRunAt) : saved.future;
      const current = update({ ...target, schedule: schedule(kind, at) });
      if (mutation === "reschedule") {
        assert.notDeepEqual(
          current.trigger.schedule,
          saved.changed.trigger.schedule,
          "The future schedule changes the stored clock time.",
        );
        assert.equal(
          current.trigger.nextRunAt,
          saved.future.toISOString(),
          "The stored next occurrence is the requested future time.",
        );
        assert.ok(
          current.trigger.nextRunAt > saved.now.toISOString(),
          "The replacement occurrence is later than this pass.",
        );
      }
    } else if (mutation === "edit") {
      update({ ...target, name: "Current name", instruction: "Current instruction" });
    } else if (mutation === "skip" || mutation === "wait") {
      update({ ...target, limitPolicy: mutation });
      fixture.limited.add(fixture.agentId);
    }
  } finally {
    await Effect.runPromise(Deferred.succeed(release, undefined));
    await within(pass, "scheduler pass");
    fixture.mailbox.enqueue = original;
  }
  assert.equal(gateCalls, 1);
  assert.deepEqual(fixture.errors, []);
  assert.equal(deliveryCount(fixture, saved.first), 1);
  assert.equal(deliveryCount(fixture, saved.last), 1, "An unchanged later routine still fires.");

  const skipped = ["pause", "delete", "reschedule", "replace", "skip"].includes(mutation);
  assert.equal(deliveryCount(fixture, saved.changed), skipped ? 0 : 1, "The pass honors the current routine.");
  assert.equal(
    runCount(fixture, saved.changed),
    skipped && mutation !== "skip" ? 0 : 1,
    "The current occurrence creates exactly the expected run rows.",
  );
  if (mutation === "skip") {
    const [run] = fixture.runs.listRuns(fixture.agentId, saved.changed.id, 50, true);
    assert.equal(run?.status, "cancelled");
    assert.equal(run.deliveryId, null);
    assert.equal(run.missed?.count, 1);
    assert.equal(run.error, sourceText("status.agent.routineSkippedUsageLimit"));
  }
  if (mutation === "edit") {
    const [run] = fixture.runs.listRuns(fixture.agentId, saved.changed.id);
    assert.equal(run?.instruction, "Current instruction");
    assert.equal(run?.routineName, "Current name");
    assert.equal(
      fixture.mailbox
        .taskRoutineDeliveries(fixture.agentId)
        .filter((message) => message.sender.kind === "routine" && message.sender.routineId === saved.changed.id)[0]
        ?.text,
      "Current instruction",
    );
  }
  if (mutation === "pause") {
    assert.equal(fixture.scheduler.list(fixture.agentId).find((row) => row.id === saved.changed.id)?.active, false);
    if (kind === "cron")
      fixture.scheduler.update(
        { agentId: fixture.agentId, routineId: saved.changed.id, active: true },
        { recordConversationEvent: false },
      );
    else
      fixture.scheduler.update(
        { agentId: fixture.agentId, routineId: saved.changed.id, active: true, schedule: schedule(kind, saved.future) },
        { recordConversationEvent: false },
      );
  }
  if (mutation === "delete") {
    assert.equal(
      fixture.scheduler.list(fixture.agentId).some((row) => row.id === saved.changed.id),
      false,
    );
    await runCauseEffect(fixture.scheduler.processDue(saved.now));
    assert.deepEqual(fixture.errors, []);
    return;
  }
  if (mutation === "replace") {
    assert.notEqual(fixture.runs.get(fixture.agentId, saved.changed.id)?.trigger.id, saved.changed.trigger.id);
    await runCauseEffect(fixture.scheduler.processDue(saved.now));
    assert.equal(deliveryCount(fixture, saved.changed), 1, "The next pass reads the replacement trigger.");
  } else if (mutation === "reschedule" || mutation === "pause") {
    await runCauseEffect(fixture.scheduler.processDue(saved.now));
    const current = fixture.runs.get(fixture.agentId, saved.changed.id);
    assert.ok(current);
    if (mutation === "reschedule" || kind === "once")
      assert.equal(
        deliveryCount(fixture, saved.changed),
        0,
        "Another pass before the changed due time queues no delivery.",
      );
    await runCauseEffect(fixture.scheduler.processDue(new Date(current.trigger.nextRunAt)));
    assert.equal(deliveryCount(fixture, saved.changed), 1, "The changed schedule fires at its current due time.");
  } else if (mutation === "skip") {
    fixture.limited.clear();
    const current = fixture.runs.get(fixture.agentId, saved.changed.id);
    assert.ok(current);
    await runCauseEffect(fixture.scheduler.processDue(new Date(current.trigger.nextRunAt)));
    assert.equal(deliveryCount(fixture, saved.changed), 1, "A skipped occurrence does not disable later work.");
  }
  const before = deliveryCount(fixture, saved.changed);
  await runCauseEffect(fixture.scheduler.processDue(saved.now));
  assert.equal(deliveryCount(fixture, saved.changed), before, "Repeated processing creates no duplicate delivery.");
  if (kind === "cron" && !["reschedule", "pause", "skip", "replace"].includes(mutation)) {
    const current = fixture.runs.get(fixture.agentId, saved.changed.id);
    assert.ok(current);
    await runCauseEffect(fixture.scheduler.processDue(new Date(current.trigger.nextRunAt)));
    assert.equal(deliveryCount(fixture, saved.changed), before, "An unfinished run prevents a second queued run.");
  }
  assert.deepEqual(fixture.errors, []);
}

async function clockCorrection(): Promise<void> {
  const root = await newRoot();
  const start = new Date("2026-09-11T00:00:00Z");
  const input = {
    name: "Hourly",
    instruction: "Report the time.",
    active: true,
    timezone: "UTC",
    schedule: { kind: "hourly", minute: 1 },
    missedPolicy: "skip",
  } as const;
  const first = await openFixture(root);
  const routine = first.runs.create({ ...input, agentId: first.agentId }, start);
  first.scheduler.skipMissed(new Date("2026-09-11T15:00:00Z"));
  const history = first.runs.listRuns(first.agentId, routine.id, 50, true);
  assert.equal(history[0]?.missed?.count, 15);
  first.close();
  const fixture = await openFixture(root);
  try {
    const { runs, agentId, scheduler } = fixture;
    scheduler.skipMissed(start);
    const other = runs.create(
      { ...input, agentId, name: "Another routine", schedule: { kind: "hourly", minute: 2 } },
      start,
    );
    const now = new Date("2026-09-11T00:02:00Z");
    await runCauseEffect(scheduler.processDue(now));
    assert.deepEqual(fixture.errors, []);
    assert.deepEqual(runs.listRuns(agentId, routine.id, 50, true), history);
    assert.equal(runs.get(agentId, routine.id)?.trigger.nextRunAt, "2026-09-11T01:01:00.000Z");
    assert.equal(deliveryCount(fixture, other), 1);
    await runCauseEffect(scheduler.processDue(new Date("2026-09-11T01:01:00Z")));
    assert.equal(deliveryCount(fixture, routine), 1);
    scheduler.skipMissed(start);
    await runCauseEffect(scheduler.processDue(new Date("2026-09-11T01:01:00Z")));
    assert.equal(deliveryCount(fixture, routine), 1);
    assert.equal(runs.get(agentId, routine.id)?.trigger.nextRunAt, "2026-09-11T02:01:00.000Z");
    assert.deepEqual(fixture.errors, []);
  } finally {
    fixture.close();
  }
}

async function reactivatedOnce(): Promise<void> {
  const fixture = await openFixture(await newRoot());
  try {
    const { runs, agentId, scheduler } = fixture;
    const { first } = seed(fixture, "once", "unchanged");
    const due = new Date(first.trigger.nextRunAt);
    await runCauseEffect(scheduler.processDue(due));
    const saved = runs.listRuns(agentId, first.id);
    assert.equal(saved.length, 1);
    const enabled = runs.update({ agentId, routineId: first.id, active: true }, new Date(due.getTime() - 60_000));
    assert.equal(enabled.trigger.id, first.trigger.id);
    await runCauseEffect(scheduler.processDue(due));
    assert.equal(runs.get(agentId, first.id)?.active, false);
    assert.deepEqual(runs.listRuns(agentId, first.id), saved);
    assert.equal(deliveryCount(fixture, first), 1);
    assert.deepEqual(fixture.errors, []);
  } finally {
    fixture.close();
  }
}

async function groupedSkips(missedPolicy: "skip" | "run-once"): Promise<void> {
  const fixture = await openFixture(await newRoot());
  try {
    const { runs, agentId, scheduler, limited } = fixture;
    const start = new Date("2026-09-11T00:00:00Z");
    const at = (hour: number) => new Date(start.getTime() + hour * 3_600_000 + 60_000);
    const routine = runs.create(
      {
        agentId,
        name: "Limited",
        instruction: "Confirm the scheduled run.",
        active: true,
        timezone: "UTC",
        schedule: { kind: "hourly", minute: 1 },
        limitPolicy: "skip",
        missedPolicy,
      },
      start,
    );
    limited.add(agentId);
    for (const hour of [0, 1, 2, 3]) await runCauseEffect(scheduler.processDue(at(hour)));
    const history = runs.listRuns(agentId, routine.id, 50, true);
    assert.equal(history[0]?.missed?.count, 4);
    scheduler.skipMissed(start);
    for (const hour of [0, 1, 2, 3]) {
      await runCauseEffect(scheduler.processDue(at(hour)));
      assert.equal(runs.get(agentId, routine.id)?.trigger.nextRunAt, at(hour + 1).toISOString());
      assert.deepEqual(runs.listRuns(agentId, routine.id, 50, true), history);
    }
    limited.clear();
    await runCauseEffect(scheduler.processDue(at(4)));
    assert.equal(deliveryCount(fixture, routine), 1);
    const [active] = runs.listRuns(agentId, routine.id);
    assert.ok(active);
    runs.updateRunStatus(active.id, "succeeded");
    scheduler.skipMissed(start);
    await runCauseEffect(scheduler.processDue(at(1)));
    assert.equal(deliveryCount(fixture, routine), 2);
    if (missedPolicy === "run-once") {
      const current = runs.activeRuns(agentId, routine.id);
      assert.equal(current.length, 1);
      assert.ok(current[0]);
      runs.updateRunStatus(current[0].id, "succeeded");
      scheduler.skipMissed(at(3));
    } else await runCauseEffect(scheduler.processDue(at(2)));
    const skips = runs.listRuns(agentId, routine.id, 50, true).filter((run) => run.missed);
    assert.deepEqual(skips, history);
    assert.equal(runs.get(agentId, routine.id)?.trigger.nextRunAt, at(3).toISOString());
    if (missedPolicy === "run-once") {
      await runCauseEffect(scheduler.processDue(at(3)));
      assert.equal(deliveryCount(fixture, routine), 3);
    }
    assert.deepEqual(fixture.errors, []);
  } finally {
    fixture.close();
  }
}

async function failedRunWrite(boundary: "insert" | "advance"): Promise<void> {
  const fixture = await openFixture(await newRoot());
  try {
    const saved = seed(fixture, "cron", "unchanged");
    const operation =
      boundary === "insert"
        ? "BEFORE INSERT ON projection_routine_runs WHEN NEW.routine_name = 'First'"
        : "BEFORE UPDATE OF active ON projection_agent_routines WHEN OLD.name = 'First'";
    fixture.database.connection.exec(
      `CREATE TEMP TRIGGER reject_first ${operation} BEGIN SELECT RAISE(ABORT, 'The fixture rejected one run.'); END`,
    );
    await runCauseEffect(fixture.scheduler.processDue(saved.now));
    assert.deepEqual(fixture.errors, ["routine_scheduler_failed"]);
    assert.equal(runCount(fixture, saved.first), 0);
    assert.equal(deliveryCount(fixture, saved.changed), 1);
    assert.equal(deliveryCount(fixture, saved.last), 1);
    fixture.database.connection.exec("DROP TRIGGER reject_first");
    await runCauseEffect(fixture.scheduler.processDue(saved.now));
    for (const routine of [saved.first, saved.changed, saved.last]) assert.equal(deliveryCount(fixture, routine), 1);
  } finally {
    fixture.close();
  }
}

async function blockedDelivery(recovery: boolean): Promise<void> {
  const root = await newRoot();
  const now = Math.floor(Date.now() / 60_000) * 60_000;
  const at = (before: number) => new Date(now - before * 60_000);
  const input = {
    name: "Slow delivery",
    instruction: "Confirm the scheduled run.",
    active: true,
    timezone: "UTC",
    schedule: { kind: "hourly", minute: at(4).getUTCMinutes() },
  } as const;
  if (recovery) {
    const previous = await openFixture(root);
    try {
      const routine = previous.runs.create({ ...input, agentId: previous.agentId }, at(5));
      assert.ok(previous.runs.recordDue(routine, at(4), null));
    } finally {
      previous.close();
    }
  }
  const fixture = await openFixture(root);
  const { database, mailbox, agentId, store, scheduler, runs, errors } = fixture;
  const other = await runCauseEffect(
    store.createAgent({ name: "Other", description: "Second owner", avatarSeed: "second", avatarHue: null }),
  );
  const channels = new ChannelService(database, mailbox, new ChannelImages(join(root, "images")), {
    agents: () => store.list(),
    generate: () => Effect.die(new Error("No routing model runs in this test.")),
    schedule: () => {},
    interrupt: () => Effect.void,
    busy: () => false,
    changed: () => {},
    error: () => errors.push("channel"),
  });
  const channelId = randomUUID();
  const channelStates: string[] = [];
  const channelRuns = new ChannelRoutineStore(database);
  const webhookIssues: Effect.Effect<void>[] = [];
  const channelScheduler = new ChannelRoutineScheduler({
    channels,
    hooks: {
      changed: (id) => {
        for (const routine of channelRuns.list(id)) {
          const [latest] = channelRuns.listRuns(id, routine.id);
          if (latest) channelStates.push(latest.status);
        }
      },
      emitError: (code) => errors.push(code),
      excludedChannels: () => new Set(),
      usageLimited: () => false,
      forkRun: (run) => {
        webhookIssues.push(run);
      },
    },
  });
  const workflows = new WorkflowStore({ database, nextDueAt: workflowScheduleDueAt(() => "UTC") });
  const starts: string[] = [];
  const workflowStarted = Deferred.makeUnsafe<void>();
  const triggers = new WorkflowTriggers({
    store: workflows,
    timezone: () => "UTC",
    start: ({ claim }) =>
      Effect.gen(function* () {
        const scheduledFor = claim();
        if (!scheduledFor) return;
        starts.push(scheduledFor);
        yield* Deferred.succeed(workflowStarted, undefined);
      }),
    changed: () => {},
  });
  const jobs: Promise<void>[] = [];
  const fork = (job: Effect.Effect<void>) => {
    jobs.push(Effect.runPromise(job));
  };
  const timer = new RoutineTimer(
    () => [scheduler, channelScheduler, triggers],
    () => true,
    (code) => errors.push(code),
    fork,
  );
  const release = Deferred.makeUnsafe<void>();
  const entered = Deferred.makeUnsafe<void>();
  const secondPass = Deferred.makeUnsafe<void>();
  let insertedId: string | undefined;
  const original = mailbox.enqueue;
  try {
    await runCauseEffect(
      channels.command(
        {
          type: "save",
          operationId: randomUUID(),
          channelId,
          draft: {
            name: "Scheduled checks",
            title: "Check the schedule",
            instructions: "",
            members: [{ agentId: other.id }],
            leadAgentId: other.id,
          },
        },
        { id: "owner", name: "Owner" },
      ),
    );
    const first = recovery ? runs.list(agentId)[0] : runs.create({ ...input, agentId }, at(5));
    assert.ok(first);
    const later = runs.create(
      { ...input, agentId: other.id, name: "Independent", schedule: schedule("once", at(3)) },
      at(5),
    );
    const channel = channelRuns.create({ ...input, channelId, schedule: schedule("once", at(2)) }, at(5));
    workflows.create(
      {
        title: "Independent workflow",
        graph: {
          nodes: [
            {
              id: "start",
              kind: "trigger",
              at: { x: 0, y: 0 },
              fields: { trigger: "schedule" },
              schedule: schedule("once", at(1)),
            },
            { id: "end", kind: "output", at: { x: 300, y: 0 }, fields: { target: "notify" } },
          ],
          edges: [{ id: "edge", from: "start", to: "end", type: "text" }],
          strokes: [],
        },
      },
      at(5),
    );
    let attempts = 0;
    mailbox.enqueue = Effect.fn("RoutineDueFixture.holdDelivery")(function* (input: Parameters<typeof original>[0]) {
      if (input.sender.kind === "routine" && input.sender.routineId === first.id) {
        attempts += 1;
        yield* Deferred.succeed(entered, undefined);
        yield* Deferred.await(release);
      }
      const receipt = yield* original.call(mailbox, input);
      if (input.sender.kind === "routine" && input.sender.routineId === insertedId)
        yield* Deferred.succeed(secondPass, undefined);
      return receipt;
    });
    if (recovery) {
      await within(runCauseEffect(scheduler.resumePendingRuns(fork)), "start recovery");
      await within(runCauseEffect(scheduler.resumePendingRuns(fork)), "repeat recovery");
    }
    timer.arm();
    await within(Effect.runPromise(Deferred.await(entered)), "blocked delivery");
    await within(Effect.runPromise(Deferred.await(workflowStarted)), "workflow start");
    await within(Promise.all(jobs.slice(1)), "independent deliveries");
    assert.deepEqual(errors, []);
    assert.equal(runs.listRuns(other.id, later.id).filter((run) => run.deliveryId).length, 1);
    assert.equal(channels.store.tasks(channelId).length, 1);
    assert.ok(channelRuns.listRuns(channelId, channel.id)[0]?.requestMessageId);
    assert.deepEqual(starts, [at(1).toISOString()]);
    assert.equal(deliveryCount(fixture, first), 0);
    const next = new Date(at(4).getTime() + 3_600_000);
    assert.equal(timer.nextDueAt(), next.toISOString());
    const inserted = runs.create({ ...input, agentId, name: "Added later", schedule: schedule("once", at(1)) }, at(5));
    insertedId = inserted.id;
    timer.arm();
    await within(Effect.runPromise(Deferred.await(secondPass)), "second timer pass");
    assert.equal(deliveryCount(fixture, inserted), 1);
    assert.equal(deliveryCount(fixture, first), 0);
    await runCauseEffect(scheduler.processDue(next, () => true, fork));
    assert.equal(runs.listRuns(agentId, first.id).length, 1, "The pending delivery excludes another run.");
    await Effect.runPromise(Deferred.succeed(release, undefined));
    await within(Promise.all(jobs), "the first delivery");
    assert.equal(attempts, 1);
    assert.equal(deliveryCount(fixture, first), 1);
    assert.deepEqual(errors, []);
    if (!recovery) {
      const hook = channelScheduler.saveRecord(channelId, undefined, {
        name: "Webhook check",
        instruction: "Read the event.",
        active: true,
        timezone: "UTC",
        trigger: { kind: "webhook", eventType: null, filters: [], secretCiphertext: "sealed" },
      });
      const tasksBefore = channels.store.tasks(channelId).length;
      const received = await runCauseEffect(
        channelScheduler.receiveWebhook(channelId, hook.id, {
          deliveryId: "channel-webhook-1",
          eventType: "check",
          data: null,
          occurredAt: at(5).toISOString(),
          receivedAt: at(5).toISOString(),
        }),
      );
      assert.equal(received.kind, "started", "The channel webhook run was not stored.");
      assert.equal(channels.store.tasks(channelId).length, tasksBefore, "The request went out before the answer.");
      const [webhookIssue] = webhookIssues.splice(0);
      assert.ok(webhookIssue, "The channel request was not queued after the answer.");
      await Effect.runPromise(webhookIssue);
      assert.ok(channelRuns.listRuns(channelId, hook.id)[0]?.requestMessageId);
      assert.equal(channels.store.tasks(channelId).length, tasksBefore + 1, "The channel request did not go out.");
      const rejected = channelRuns.create({ ...input, channelId, schedule: schedule("once", at(1)) }, at(5));
      const requests: Effect.Effect<void>[] = [];
      await runCauseEffect(
        channelScheduler.processDue(
          at(0),
          () => true,
          (job) => requests.push(job),
        ),
      );
      const [issue] = requests;
      assert.ok(issue);
      assert.equal(channelRuns.listRuns(channelId, rejected.id)[0]?.status, "queued");
      database.connection.exec(
        `CREATE TEMP TRIGGER reject_request BEFORE INSERT ON projection_channel_messages
         BEGIN SELECT RAISE(ABORT, 'The fixture rejected the channel request.'); END`,
      );
      await Effect.runPromise(issue);
      assert.equal(channelRuns.listRuns(channelId, rejected.id)[0]?.status, "failed");
      assert.ok(channelStates.includes("failed"), "A client can see the failure after it read the queued run.");
      assert.deepEqual(errors, ["channel_routine_fire_failed"]);
    }
  } finally {
    timer.dispose();
    await Effect.runPromise(Deferred.succeed(release, undefined));
    await within(Promise.allSettled(jobs), "delivery cleanup");
    mailbox.enqueue = original;
    await Effect.runPromise(channels.stop());
    fixture.close();
  }
}

async function crashChild(root: string, kind: ScheduleKind): Promise<never> {
  const fixture = await openFixture(root);
  const saved = seed(fixture, kind, "unchanged");
  await runCauseEffect(
    fixture.scheduler.delete(
      { agentId: fixture.agentId, routineId: saved.first.id },
      { recordConversationEvent: false },
    ),
  );
  await runCauseEffect(
    fixture.scheduler.delete(
      { agentId: fixture.agentId, routineId: saved.last.id },
      { recordConversationEvent: false },
    ),
  );
  await writeFile(
    join(root, "seed.json"),
    JSON.stringify({ agentId: fixture.agentId, routineId: saved.changed.id, due: saved.changed.trigger.nextRunAt }),
    { mode: 0o600 },
  );
  fixture.mailbox.enqueue = () => Effect.sync(() => process.exit(CRASH_EXIT));
  await runCauseEffect(fixture.scheduler.processDue(saved.now));
  throw new Error("The crash fixture did not reach the real enqueue boundary.");
}

const childFlag = process.argv.indexOf("--crash-child");
if (childFlag >= 0) {
  const root = process.argv[childFlag + 1];
  const kind = process.argv[childFlag + 2];
  assert.ok(root && (kind === "cron" || kind === "once"));
  await crashChild(root, kind);
  process.exit(1);
}

interface CaseResult {
  name: string;
  passed: boolean;
  error?: string;
}
const cases: CaseResult[] = [];
const ownedRoots: string[] = [];
const children = new Set<ChildProcess>();

function safe(value: string): string {
  let result = redactText(value);
  for (const root of [...ownedRoots, ROOT, homedir()]) {
    result = result.replaceAll(JSON.stringify(root).slice(1, -1), "[private-root]").replaceAll(root, "[private-root]");
  }
  return result;
}

async function newRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "openbot-routine-due-"));
  ownedRoots.push(root);
  return root;
}

async function recoverCrash(kind: ScheduleKind): Promise<void> {
  const root = await newRoot();
  const child = spawn(process.execPath, [import.meta.filename, "--crash-child", root, kind], {
    cwd: ROOT,
    env: { PATH: process.env.PATH, TMPDIR: tmpdir() },
    stdio: ["ignore", "pipe", "pipe"],
  });
  children.add(child);
  let output = "";
  const capture = (chunk: Buffer) => {
    output += chunk.toString("utf8");
    if (Buffer.byteLength(output, "utf8") > OUTPUT_BYTES) {
      child.kill("SIGKILL");
      output = "Crash child output exceeded its bound.";
    }
  };
  child.stdout?.on("data", capture);
  child.stderr?.on("data", capture);
  const code = await within(
    new Promise<number | null>((done, fail) => {
      child.once("error", fail);
      child.once("close", (exitCode) => {
        children.delete(child);
        done(exitCode);
      });
    }),
    "owned crash child",
  );
  assert.equal(code, CRASH_EXIT, safe(output).slice(0, 8192));
  const value = JSON.parse(await readFile(join(root, "seed.json"), "utf8"));
  assert.ok(isDynamicRecord(value) && isString(value.agentId) && isString(value.routineId) && isString(value.due));
  const fixture = await openFixture(root);
  try {
    const routine = fixture.runs.get(value.agentId, value.routineId);
    assert.ok(routine);
    assert.equal(fixture.runs.pendingRuns().length, 1);
    const [before] = fixture.runs.listRuns(value.agentId, value.routineId);
    assert.ok(before);
    assert.equal(before.deliveryId, null);
    assert.equal(before.scheduledFor, value.due);
    assert.equal(routine.active, kind === "cron");
    if (kind === "cron") assert.ok(routine.trigger.nextRunAt > value.due);
    fixture.scheduler.skipMissed(new Date(value.due));
    await runCauseEffect(fixture.scheduler.resumePendingRuns());
    await runCauseEffect(fixture.scheduler.resumePendingRuns());
    await runCauseEffect(fixture.scheduler.processDue(new Date(value.due)));
    assert.equal(fixture.runs.listRuns(value.agentId, value.routineId).length, 1);
    const [after] = fixture.runs.listRuns(value.agentId, value.routineId);
    assert.equal(after?.id, before.id);
    assert.ok(after?.deliveryId);
    assert.equal(fixture.scheduler.quietRunForDelivery(after.deliveryId), true);
    assert.equal(fixture.mailbox.queuedDeliveryIds(value.agentId).length, 1);
    assert.deepEqual(fixture.errors, []);
    assert.equal(fixture.database.connection.prepare("PRAGMA quick_check").get()?.quick_check, "ok");
  } finally {
    fixture.close();
  }
}

async function runCase(name: string, work: () => Promise<void>): Promise<void> {
  const row: CaseResult = { name, passed: false };
  cases.push(row);
  try {
    await work();
    row.passed = true;
  } catch (error) {
    row.error = safe(error instanceof Error ? error.message : String(error)).slice(0, 8192);
  }
  process.stdout.write(`${row.passed ? "PASS" : "FAIL"} ${name}${row.error ? `: ${row.error}` : ""}\n`);
}

try {
  await runCase("clock correction after a restart", clockCorrection);
  await runCase("a reactivated one-time trigger finishes at its recorded time", reactivatedOnce);
  await runCase("clock correction with grouped skips", () => groupedSkips("skip"));
  await runCase("one catch-up run after grouped skips", () => groupedSkips("run-once"));
  await runCase("a failed run write does not block later routines", () => failedRunWrite("insert"));
  await runCase("a failed trigger completion leaves the run ready to retry", () => failedRunWrite("advance"));
  await runCase("a blocked delivery allows another agent, a channel and a workflow to start", () =>
    blockedDelivery(false),
  );
  await runCase("a blocked recovery allows new work after a restart", () => blockedDelivery(true));
  for (const entry of CASES)
    await runCase(entry.name, async () => {
      const fixture = await openFixture(await newRoot());
      try {
        await raceCase(fixture, entry.kind, entry.mutation);
      } finally {
        fixture.close();
      }
    });
  for (const kind of ["cron", "once"] satisfies ScheduleKind[])
    await runCase(`${kind} crash and restart`, () => recoverCrash(kind));
} finally {
  for (const child of children) child.kill("SIGKILL");
  for (const root of ownedRoots) await rm(root, { recursive: true, force: true });
  const passed = cases.length === CASES.length + 10 && cases.every((row) => row.passed);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${safe(JSON.stringify({ passed, cases }, null, 2))}\n`);
  process.stdout.write(`${passed ? "PASS" : "FAIL"}: report in ${join(OUT, "report.json")}\n`);
  if (!passed) process.exitCode = 1;
}
