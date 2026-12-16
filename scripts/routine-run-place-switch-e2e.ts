import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type Routine, type RoutineRun, routineRunConversationEventItemType } from "@openbot/contracts/ipc";
import { redactText } from "@openbot/logging";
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

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "routine-run-place-switch-e2e");
const STEP = 5 * 60_000;
const ROUTINE_THREAD = { taskId: "routine-place-thread-task", threadId: "routine-place-thread" };

type PlaceChange = "update" | "update without chat event" | "save record";

interface Fixture {
  mailbox: MailboxStore;
  conversation: ConversationRuntime;
  scheduler: RoutineScheduler;
  runs: AgentRoutineStore;
  agentId: string;
  errors: string[];
  queue: { events: number };
  race: { whileQueuing: (() => void) | null };
  close(): void;
}

interface CaseDetails {
  oldRunStatus: string;
  oldDeliveryStatus: string | null;
  cancelledNotes: number;
  nextRunPlace: "chat" | "thread" | "none";
}

interface CaseResult {
  name: string;
  passed: boolean;
  details?: CaseDetails;
  error?: string;
}

const ownedRoots: string[] = [];
const cases: CaseResult[] = [];

async function openFixture(): Promise<Fixture> {
  const root = await mkdtemp(join(tmpdir(), "openbot-routine-place-switch-"));
  ownedRoots.push(root);
  const database = new OpenBotDatabase(join(root, "state"));
  const store = new AgentStore(join(root, "state"), join(root, "home"), database);
  const mailbox = new MailboxStore(join(root, "state"), store.sharedRoot, database);
  await runCauseEffect(store.initialize());
  await runCauseEffect(mailbox.initialize());
  const agent = await runCauseEffect(
    store.createAgent({
      name: "Run place fixture",
      description: "Synthetic routine fixture",
      avatarSeed: "routine-place-switch",
      avatarHue: null,
    }),
  );
  const errors: string[] = [];
  const conversation = new ConversationRuntime(
    store,
    () => {},
    () => store.list(),
  );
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
  const queue = { events: 0 };
  const race: Fixture["race"] = { whileQueuing: null };
  const scheduler = new RoutineScheduler({
    store,
    mailbox,
    conversation,
    timer,
    waits,
    timezone: () => "UTC",
    hooks: {
      emit: () => {},
      emitError: (code) => errors.push(code),
      emitQueue: () => {
        queue.events += 1;
      },
      scheduleDrain: () => {},
      interrupt: () => Effect.void,
      awaitDrain: () => undefined,
      syncMailboxMessages: () => {},
      listAgents: () => store.list(),
      excludedAgents: () => new Set(),
      isRunning: () => false,
      usageLimited: () => false,
      routineThread: () => {
        const change = race.whileQueuing;
        race.whileQueuing = null;
        change?.();
        return ROUTINE_THREAD;
      },
      waitThread: () => null,
      queueHold: () => null,
      routineDeleted: () => Effect.void,
    },
  });
  return {
    mailbox,
    conversation,
    scheduler,
    runs: new AgentRoutineStore(database),
    agentId: agent.id,
    errors,
    queue,
    race,
    close() {
      timer.dispose();
      conversation.dispose();
      database.close();
    },
  };
}

function everyFiveMinutes(fixture: Fixture, runIn: "chat" | "thread"): Routine {
  return fixture.scheduler.create(
    {
      agentId: fixture.agentId,
      name: "Check the build queue",
      instruction: "Check the build queue. Report only when something changed.",
      active: true,
      timezone: "UTC",
      schedule: { kind: "custom", expression: "*/5 * * * *" },
      limitPolicy: "wait",
      runIn,
    },
    { recordConversationEvent: false },
  );
}

function deliveredRuns(fixture: Fixture, routine: Routine): RoutineRun[] {
  return fixture.runs
    .listRuns(fixture.agentId, routine.id, 50, false)
    .filter((run) => run.deliveryId !== null)
    .reverse();
}

function placeOf(fixture: Fixture, run: RoutineRun | undefined): "chat" | "thread" | "none" {
  if (!run?.deliveryId) return "none";
  return fixture.mailbox.taskIdForDelivery(run.deliveryId) === null ? "chat" : "thread";
}

function changePlace(fixture: Fixture, routine: Routine, runIn: "chat" | "thread", how: PlaceChange): void {
  if (how === "update") {
    fixture.scheduler.update({ agentId: fixture.agentId, routineId: routine.id, runIn });
    return;
  }
  if (how === "update without chat event") {
    fixture.scheduler.update(
      { agentId: fixture.agentId, routineId: routine.id, runIn },
      { recordConversationEvent: false },
    );
    return;
  }
  const record = fixture.scheduler.getRecord(fixture.agentId, routine.id);
  assert.ok(record && record.trigger.kind === "schedule");
  fixture.scheduler.saveRecord(fixture.agentId, routine.id, {
    name: record.name,
    instruction: record.instruction,
    active: record.active,
    timezone: record.timezone,
    runIn,
    trigger: { kind: "schedule", schedule: record.trigger.schedule },
  });
}

function cancelledNotes(fixture: Fixture, run: RoutineRun): number {
  const itemType = routineRunConversationEventItemType("cancelled", run.routineId, run.id);
  return (fixture.conversation.snapshot(fixture.agentId)?.messages ?? []).filter(
    (message) => message.itemType === itemType,
  ).length;
}

async function waitingRunLeavesOldPlace(
  from: "chat" | "thread",
  to: "chat" | "thread",
  how: PlaceChange,
): Promise<CaseDetails> {
  const fixture = await openFixture();
  try {
    const routine = everyFiveMinutes(fixture, from);
    const start = new Date(routine.trigger.nextRunAt);
    await runCauseEffect(fixture.scheduler.processDue(start));
    const [waiting] = deliveredRuns(fixture, routine);
    assert.ok(waiting?.deliveryId, "The first occurrence queues a run.");
    assert.equal(placeOf(fixture, waiting), from, "The first run waits in the old place.");
    await runCauseEffect(fixture.scheduler.processDue(new Date(start.getTime() + STEP)));
    assert.equal(deliveredRuns(fixture, routine).length, 1, "A slot is skipped while the first run waits.");

    const queueEventsBefore = fixture.queue.events;
    changePlace(fixture, routine, to, how);
    const oldRun = fixture.runs.run(waiting.id);
    const oldDelivery = fixture.mailbox.getDelivery(waiting.deliveryId)?.delivery.status ?? null;
    assert.equal(oldRun?.status, "cancelled", "The run left in the old place is cancelled.");
    assert.equal(oldDelivery, "cancelled", "Its queued delivery is cancelled.");
    const notes = cancelledNotes(fixture, waiting);
    assert.equal(notes, 1, "The chat shows one cancelled run note.");
    assert.ok(fixture.queue.events > queueEventsBefore, "The queue view is told about the change.");

    await runCauseEffect(fixture.scheduler.processDue(new Date(start.getTime() + 2 * STEP)));
    const next = deliveredRuns(fixture, routine)[1];
    assert.ok(next?.deliveryId, "The next slot queues a run instead of a skip.");
    assert.equal(placeOf(fixture, next), to, "The next run goes to the new place.");
    assert.deepEqual(fixture.errors, []);
    return {
      oldRunStatus: oldRun?.status ?? "missing",
      oldDeliveryStatus: oldDelivery,
      cancelledNotes: notes,
      nextRunPlace: placeOf(fixture, next),
    };
  } finally {
    fixture.close();
  }
}

async function placeChangeWhileQueuing(): Promise<CaseDetails> {
  const fixture = await openFixture();
  try {
    const routine = everyFiveMinutes(fixture, "thread");
    const start = new Date(routine.trigger.nextRunAt);
    fixture.race.whileQueuing = () => changePlace(fixture, routine, "chat", "update");
    await runCauseEffect(fixture.scheduler.processDue(start));
    const [run] = fixture.runs.listRuns(fixture.agentId, routine.id, 50, false);
    assert.ok(run, "The first occurrence makes a run.");
    assert.equal(run.status, "cancelled", "A run queued for the old place during the change is cancelled.");
    assert.equal(run.deliveryId, null, "The run keeps no delivery in the old place.");
    const routineDeliveries = fixture.mailbox
      .queuedDeliveryIds(fixture.agentId)
      .filter((id) => fixture.mailbox.getDelivery(id)?.delivery.sender.kind === "routine");
    assert.deepEqual(routineDeliveries, [], "No routine delivery waits in the queue.");
    const notes = cancelledNotes(fixture, run);
    assert.equal(notes, 1, "The chat shows one cancelled run note.");
    await runCauseEffect(fixture.scheduler.processDue(new Date(start.getTime() + STEP)));
    const next = deliveredRuns(fixture, routine)[0];
    assert.ok(next?.deliveryId, "The next slot queues a run instead of a skip.");
    assert.equal(placeOf(fixture, next), "chat", "The next run goes to the new place.");
    assert.deepEqual(fixture.errors, []);
    return {
      oldRunStatus: run.status,
      oldDeliveryStatus: null,
      cancelledNotes: notes,
      nextRunPlace: placeOf(fixture, next),
    };
  } finally {
    fixture.close();
  }
}

async function samePlaceKeepsWaitingRun(): Promise<CaseDetails> {
  const fixture = await openFixture();
  try {
    const routine = everyFiveMinutes(fixture, "chat");
    const start = new Date(routine.trigger.nextRunAt);
    await runCauseEffect(fixture.scheduler.processDue(start));
    const [waiting] = deliveredRuns(fixture, routine);
    assert.ok(waiting?.deliveryId);
    fixture.scheduler.update({ agentId: fixture.agentId, routineId: routine.id, runIn: "chat", name: "Renamed" });
    fixture.scheduler.update({ agentId: fixture.agentId, routineId: routine.id, active: true });
    const oldRun = fixture.runs.run(waiting.id);
    const oldDelivery = fixture.mailbox.getDelivery(waiting.deliveryId)?.delivery.status ?? null;
    assert.equal(oldRun?.status, "queued", "An edit that keeps the place keeps the waiting run.");
    assert.equal(oldDelivery, "queued");
    assert.equal(cancelledNotes(fixture, waiting), 0);
    await runCauseEffect(fixture.scheduler.processDue(new Date(start.getTime() + STEP)));
    assert.equal(deliveredRuns(fixture, routine).length, 1, "The overlap rule still skips the slot.");
    assert.deepEqual(fixture.errors, []);
    return { oldRunStatus: "queued", oldDeliveryStatus: oldDelivery, cancelledNotes: 0, nextRunPlace: "none" };
  } finally {
    fixture.close();
  }
}

function safe(value: string): string {
  let result = redactText(value);
  for (const root of [...ownedRoots, ROOT, homedir()]) result = result.replaceAll(root, "[private-root]");
  return result;
}

async function runCase(name: string, work: () => Promise<CaseDetails>): Promise<void> {
  const row: CaseResult = { name, passed: false };
  cases.push(row);
  try {
    row.details = await work();
    row.passed = true;
  } catch (error) {
    row.error = safe(error instanceof Error ? (error.stack ?? error.message) : String(error)).slice(0, 8192);
  }
  process.stdout.write(`${row.passed ? "PASS" : "FAIL"} ${name}${row.error ? `: ${row.error}` : ""}\n`);
}

const CASES: [string, () => Promise<CaseDetails>][] = [
  ["chat to thread with update", () => waitingRunLeavesOldPlace("chat", "thread", "update")],
  [
    "chat to thread with update without chat event (Team API route)",
    () => waitingRunLeavesOldPlace("chat", "thread", "update without chat event"),
  ],
  ["chat to thread with save record (routine editor)", () => waitingRunLeavesOldPlace("chat", "thread", "save record")],
  ["thread to chat with update", () => waitingRunLeavesOldPlace("thread", "chat", "update")],
  ["a place change while a run is being queued", placeChangeWhileQueuing],
  ["an edit that keeps the place keeps the waiting run", samePlaceKeepsWaitingRun],
];

try {
  for (const [name, work] of CASES) await runCase(name, work);
} finally {
  for (const root of ownedRoots) await rm(root, { recursive: true, force: true });
  const passed = cases.length === CASES.length && cases.every((row) => row.passed);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${safe(JSON.stringify({ passed, cases }, null, 2))}\n`);
  process.stdout.write(`${passed ? "PASS" : "FAIL"}: report in ${join(OUT, "report.json")}\n`);
  if (!passed) process.exitCode = 1;
}
