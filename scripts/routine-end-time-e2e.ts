import { setSystemTime } from "bun:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type {
  AgentEvent,
  ConversationMessage,
  Routine,
  RoutineSchedule,
  UpdateRoutineInput,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { RoutineScheduler } from "../src/backend/agent/routine-scheduler";
import { COMPLETE_ROUTINE_TOOL } from "../src/backend/agent/routine-tools";
import { AgentStore } from "../src/backend/agent-store";
import { AgentWaitStore } from "../src/backend/agent-waits/agent-wait-store";
import { AgentWaits } from "../src/backend/agent-waits/agent-waits";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { RoutineTimer } from "../src/backend/routine-timer";
import { parseLocalCreateRoutine, parseLocalUpdateRoutine } from "../src/main/ipc/agent-inputs";
import { routineTestThreads } from "./routine-test-threads";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "routine-end-time-e2e");
const STEP_DEADLINE_MS = 15_000;
const DAY = "2031-03-03";
const at = (time: string) => new Date(`${DAY}T${time}:00.000Z`);

interface Fixture {
  database: OpenBotDatabase;
  mailbox: MailboxStore;
  scheduler: RoutineScheduler;
  agentId: string;
  threadId: string;
  endNotices(): ConversationMessage[];
  events: AgentEvent[];
  errors: string[];
  shownNotices: string[];
  close(): void;
}

let usageLimited = false;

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
          name: "End time fixture",
          description: "Synthetic end time fixture",
          avatarSeed: "routine-end-time",
          avatarHue: null,
        }),
      ));
    const events: AgentEvent[] = [];
    const errors: string[] = [];
    const shownNotices: string[] = [];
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
        emit: (event) => events.push(event),
        emitError: (code) => errors.push(code),
        emitQueue: () => {},
        scheduleDrain: () => {},
        interrupt: () => Effect.void,
        awaitDrain: () => undefined,
        syncMailboxMessages: () => {},
        listAgents: () => store.list(),
        excludedAgents: () => new Set(),
        isRunning: () => false,
        usageLimited: () => usageLimited,
        routineThread: routineTestThreads(store, mailbox, runtime),
        waitThread: () => null,
        queueHold: () => null,
        routineDeleted: () => Effect.void,
        checkScriptSkips: () => Effect.succeed(false),
        endNoticeShown: (report) => Effect.sync(() => shownNotices.push(report.messageId)),
        forkRun: (run) => {
          Effect.runFork(run);
        },
      },
    });
    const threadId = store.get(agent.id)?.threadId ?? "";
    return {
      database,
      mailbox,
      scheduler,
      agentId: agent.id,
      threadId,
      endNotices: () =>
        database
          .readConversation(agent.id, store.get(agent.id)?.threadId ?? null)
          .messages.filter((message) => message.id.startsWith("routine-end:")),
      events,
      errors,
      shownNotices,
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

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

const report: { passed: boolean; steps: Step[] } = { passed: false, steps: [] };

async function step<T>(name: string, run: () => Promise<T>): Promise<T> {
  process.stdout.write(`- ${name}\n`);
  let deadline: ReturnType<typeof setTimeout> | undefined;
  try {
    const value = await Promise.race([
      run(),
      new Promise<never>((_, reject) => {
        deadline = setTimeout(() => reject(new Error(`No result within ${STEP_DEADLINE_MS} ms.`)), STEP_DEADLINE_MS);
      }),
    ]);
    report.steps.push({ name, passed: true, detail: value });
    return value;
  } catch (error) {
    report.steps.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
    throw error;
  } finally {
    clearTimeout(deadline);
  }
}

const root = await mkdtemp(join(tmpdir(), "openbot-routine-end-time-"));
let fixture: Fixture | undefined;

function current(): Fixture {
  assert.ok(fixture, "The fixture is open.");
  return fixture;
}

function routine(id: string): Routine {
  const found = current()
    .scheduler.list(current().agentId)
    .find((row) => row.id === id);
  assert.ok(found, "The routine exists.");
  return found;
}

function deliveries(id: string): number {
  return current()
    .mailbox.taskRoutineDeliveries(current().agentId)
    .filter((message) => message.sender.kind === "routine" && message.sender.routineId === id).length;
}

function queuedOf(id: string): number {
  const { mailbox, agentId } = current();
  return mailbox.queuedDeliveryIds(agentId).filter((deliveryId) => {
    const sender = mailbox.getDelivery(deliveryId)?.delivery.sender;
    return sender?.kind === "routine" && sender.routineId === id;
  }).length;
}

function create(name: string, endsAt?: string, schedule?: RoutineSchedule): Routine {
  return current().scheduler.create(
    parseLocalCreateRoutine({
      agentId: current().agentId,
      name,
      instruction: `Watch for the reply to ${name}.`,
      active: true,
      timezone: "UTC",
      schedule: schedule ?? { kind: "custom", expression: "*/15 * * * *" },
      ...(endsAt ? { endsAt } : {}),
    }),
    { recordConversationEvent: false },
  );
}

function personUpdate(fields: Omit<UpdateRoutineInput, "agentId">): Routine {
  return current().scheduler.update(parseLocalUpdateRoutine({ agentId: current().agentId, ...fields }), {
    recordConversationEvent: false,
  });
}

interface ToolArguments {
  routineId: string;
  endsAt?: string | null;
  active?: boolean;
}

async function agentTool(tool: string, args: ToolArguments): Promise<{ success: boolean; text: string }> {
  const result = await runCauseEffect(
    current().scheduler.handleTool(
      {
        threadId: current().threadId,
        turnId: `turn-${tool}`,
        callId: `call-${tool}`,
        namespace: null,
        tool,
        arguments: args,
      },
      current().agentId,
      () => false,
    ),
  );
  assert.ok(result, `The scheduler handles ${tool}.`);
  const item = result.contentItems[0];
  return { success: result.success, text: item?.type === "inputText" ? item.text : "" };
}

async function cancelQueued(): Promise<void> {
  const { mailbox, agentId } = current();
  for (const deliveryId of mailbox.queuedDeliveryIds(agentId))
    await runCauseEffect(mailbox.cancel(agentId, deliveryId));
}

async function pass(now: Date): Promise<void> {
  setSystemTime(now);
  await runCauseEffect(current().scheduler.processDue(now));
}

try {
  let followUpId = "";
  let doneId = "";

  await step("A follow-up with an end time runs until the end time", async () => {
    setSystemTime(at("10:01"));
    fixture = await openFixture(root);
    const created = create("Invoice follow-up", at("11:00").toISOString());
    followUpId = created.id;
    assert.equal(created.endsAt, at("11:00").toISOString());
    assert.equal(current().scheduler.nextDueAt(), at("10:15").toISOString());
    await pass(at("10:15"));
    assert.equal(deliveries(followUpId), 1);
    await cancelQueued();
    return { endsAt: routine(followUpId).endsAt, deliveries: deliveries(followUpId) };
  });

  await step("The agent cannot move the end time later or remove it, but can move it earlier", async () => {
    const later = await agentTool("update_routine", { routineId: followUpId, endsAt: at("13:00").toISOString() });
    const removed = await agentTool("update_routine", { routineId: followUpId, endsAt: null });
    assert.equal(later.success, false);
    assert.equal(removed.success, false);
    assert.match(later.text, /Only a person's message/);
    assert.equal(routine(followUpId).endsAt, at("11:00").toISOString());
    const earlier = await agentTool("update_routine", { routineId: followUpId, endsAt: at("10:50").toISOString() });
    assert.equal(earlier.success, true);
    assert.equal(routine(followUpId).endsAt, at("10:50").toISOString());
    return { later: later.success, removed: removed.success, earlier: routine(followUpId).endsAt };
  });

  await step("At the end time the scheduler posts one notice with no model run, also at the usage limit", async () => {
    usageLimited = true;
    await pass(at("10:45"));
    assert.equal(deliveries(followUpId), 2);
    assert.equal(queuedOf(followUpId), 1);
    await pass(at("10:50"));
    assert.equal(queuedOf(followUpId), 0, "The end cancels the run that waits in the queue.");
    const ended = routine(followUpId);
    assert.equal(ended.active, false);
    assert.deepEqual(ended.ended, { at: at("10:50").toISOString(), reason: "cutoff" });
    const notices = current().endNotices();
    assert.equal(notices.length, 1);
    assert.match(notices[0]?.text ?? "", /Invoice follow-up/);
    assert.deepEqual(current().shownNotices, [notices[0]?.id]);
    assert.equal(deliveries(followUpId), 2, "The end time queues no model turn.");
    return { ended: ended.ended, notice: notices[0]?.text, deliveries: deliveries(followUpId) };
  });

  await step("A late or repeated pass does not repeat the notice or run the routine", async () => {
    await pass(at("10:50"));
    await pass(at("11:00"));
    await pass(at("12:00"));
    assert.equal(current().endNotices().length, 1);
    assert.equal(current().shownNotices.length, 1);
    assert.equal(deliveries(followUpId), 2);
    assert.equal(current().scheduler.nextDueAt(), null);
    return { notices: current().endNotices().length, deliveries: deliveries(followUpId) };
  });

  await step("A restart keeps the end and does not repeat the notice", async () => {
    current().close();
    fixture = undefined;
    fixture = await openFixture(root);
    current().scheduler.skipMissed(new Date());
    await runCauseEffect(current().scheduler.resumePendingRuns());
    await pass(at("12:15"));
    assert.equal(routine(followUpId).active, false);
    assert.equal(routine(followUpId).ended?.reason, "cutoff");
    assert.equal(current().endNotices().length, 1);
    assert.equal(deliveries(followUpId), 2);
    return { ended: routine(followUpId).ended, notices: current().endNotices().length };
  });

  await step("Only a person can resume the ended follow-up, with an end time in the future", async () => {
    const byAgent = await agentTool("update_routine", { routineId: followUpId, active: true });
    assert.equal(byAgent.success, false);
    assert.equal(routine(followUpId).active, false);
    assert.throws(
      () => personUpdate({ routineId: followUpId, active: true }),
      (error: unknown) => error instanceof Error && error.message === sourceText("error.backend.routineEndTimePassed"),
    );
    const resumed = personUpdate({ routineId: followUpId, active: true, endsAt: at("14:00").toISOString() });
    assert.equal(resumed.active, true);
    assert.equal(resumed.ended, undefined);
    assert.equal(resumed.endsAt, at("14:00").toISOString());
    usageLimited = false;
    await pass(at("12:30"));
    assert.equal(deliveries(followUpId), 3);
    await cancelQueued();
    return { active: resumed.active, endsAt: resumed.endsAt, deliveries: deliveries(followUpId) };
  });

  await step("complete_routine ends the follow-up once, and its end time then posts no notice", async () => {
    const noEnd = create("Open-ended report");
    const refused = await agentTool(COMPLETE_ROUTINE_TOOL, { routineId: noEnd.id });
    assert.equal(refused.success, false);
    assert.equal(routine(noEnd.id).active, true);
    doneId = create("Reply watch", at("13:30").toISOString()).id;
    const first = await agentTool(COMPLETE_ROUTINE_TOOL, { routineId: doneId });
    const second = await agentTool(COMPLETE_ROUTINE_TOOL, { routineId: doneId });
    assert.equal(first.success, true);
    assert.equal(JSON.parse(first.text).completed, true);
    assert.equal(JSON.parse(second.text).completed, false);
    assert.equal(routine(doneId).ended?.reason, "done");
    assert.equal(routine(doneId).active, false);
    const noticesBefore = current().endNotices().length;
    await pass(at("13:30"));
    assert.equal(current().endNotices().length, noticesBefore);
    assert.equal(routine(doneId).ended?.reason, "done");
    assert.equal(deliveries(doneId), 0);
    await cancelQueued();
    return { first: JSON.parse(first.text), second: JSON.parse(second.text), notices: current().endNotices().length };
  });

  await step("A person removes the end time and the follow-up keeps running", async () => {
    const removed = personUpdate({ routineId: followUpId, endsAt: null });
    assert.equal(removed.endsAt, undefined);
    await pass(at("14:00"));
    await pass(at("14:15"));
    assert.equal(routine(followUpId).active, true);
    assert.equal(routine(followUpId).ended, undefined);
    assert.deepEqual(current().errors, []);
    await cancelQueued();
    return { active: routine(followUpId).active, deliveries: deliveries(followUpId) };
  });

  await step("A paused follow-up ends at its end time with no notice", async () => {
    const paused = create("Paused watch", at("15:00").toISOString());
    personUpdate({ routineId: paused.id, active: false });
    const notices = current().endNotices().length;
    const shown = current().shownNotices.length;
    await pass(at("15:00"));
    assert.deepEqual(routine(paused.id).ended, { at: at("15:00").toISOString(), reason: "cutoff" });
    assert.equal(current().endNotices().length, notices);
    assert.equal(current().shownNotices.length, shown);
    assert.equal(deliveries(paused.id), 0);
    return { ended: routine(paused.id).ended, notices: current().endNotices().length };
  });

  await step("A once routine keeps no end time", async () => {
    const once = create("One reminder", at("17:00").toISOString(), { kind: "once", date: DAY, time: "16:00" });
    assert.equal(once.endsAt, undefined);
    const withEnd = create("Later once", at("17:00").toISOString());
    assert.equal(withEnd.endsAt, at("17:00").toISOString());
    const changed = personUpdate({ routineId: withEnd.id, schedule: { kind: "once", date: DAY, time: "16:30" } });
    assert.equal(changed.endsAt, undefined);
    assert.deepEqual(current().errors, []);
    return { created: once.endsAt ?? null, changed: changed.endsAt ?? null };
  });

  report.passed = true;
} finally {
  setSystemTime();
  fixture?.close();
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
}
