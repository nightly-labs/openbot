import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sortConversationMessages } from "@openbot/contracts/conversation-order";
import type { AgentEvent, ConversationMessage, ConversationSnapshot } from "@openbot/contracts/ipc";
import { Effect, Exit, Scope } from "effect";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { MailboxSync } from "../src/backend/agent/mailbox-sync";
import { RoutineScheduler } from "../src/backend/agent/routine-scheduler";
import { AgentStore } from "../src/backend/agent-store";
import { AgentWaitStore } from "../src/backend/agent-waits/agent-wait-store";
import { AgentWaits } from "../src/backend/agent-waits/agent-waits";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { RoutineTimer } from "../src/backend/routine-timer";

const OUT = resolve(import.meta.dirname, "../.openbot-build/queued-turn-start-order-e2e");

type Checks = Record<string, string | string[]>;

interface CaseReport {
  name: string;
  checks: Checks;
  passed: boolean;
  error?: string;
}

type Runtime = Awaited<ReturnType<typeof startRuntime>>;

async function nextMillisecond(): Promise<void> {
  const now = Date.now();
  while (Date.now() === now) await Promise.resolve();
}

function ids(messages: readonly ConversationMessage[], shown: readonly string[]): string[] {
  return messages.map((message) => message.id).filter((id) => shown.includes(id));
}

async function startRuntime() {
  const root = await mkdtemp(join(tmpdir(), "openbot-queued-turn-start-order-"));
  const database = new OpenBotDatabase(join(root, "state"));
  const store = new AgentStore(join(root, "state"), join(root, "home"), database);
  const mailbox = new MailboxStore(join(root, "state"), store.sharedRoot, database);
  const events: AgentEvent[] = [];
  const conversation = new ConversationRuntime(
    store,
    (event) => events.push(event),
    () => store.list(),
  );
  const timer = new RoutineTimer(
    () => [],
    () => false,
    () => {},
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
  const routines = new RoutineScheduler({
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
  const scope = Scope.makeUnsafe();
  const sync = new MailboxSync({
    database,
    mailbox,
    conversation,
    routines,
    scope: () => scope,
    hooks: { emit: () => {}, emitError: () => {}, queueHold: () => null, threadRequestsChanged: () => {} },
  });
  const close = async (): Promise<void> => {
    timer.dispose();
    conversation.dispose();
    await Effect.runPromise(Scope.close(scope, Exit.void));
    database.close();
    await rm(root, { recursive: true, force: true });
  };
  try {
    await runCauseEffect(store.initialize());
    await runCauseEffect(mailbox.initialize());
  } catch (error) {
    await close();
    throw error;
  }
  const agent = await runCauseEffect(
    store.createAgent({ name: "Lead", description: "Works with teammates", avatarSeed: "queued", avatarHue: null }),
  );
  const threadId = store.ensureThreadIdNow(agent.id);
  return { database, mailbox, conversation, sync, events, close, agentId: agent.id, threadId };
}

async function send(runtime: Runtime, text: string): Promise<string> {
  await nextMillisecond();
  const receipt = await runCauseEffect(
    runtime.mailbox.enqueue({ sender: { kind: "user" }, recipientAgentIds: [runtime.agentId], text }),
  );
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, `${text} has a delivery`);
  return deliveryId;
}

async function runTurn(runtime: Runtime, deliveryIds: readonly string[], turnId: string): Promise<void> {
  await nextMillisecond();
  const takenAt = new Date().toISOString();
  for (const deliveryId of deliveryIds) await runCauseEffect(runtime.mailbox.markStarting(deliveryId, takenAt));
  await nextMillisecond();
  const startedAt = new Date().toISOString();
  for (const deliveryId of deliveryIds)
    await runCauseEffect(runtime.mailbox.markRunning(deliveryId, turnId, startedAt));
}

function rowTime(runtime: Runtime, deliveryId: string): string {
  const row = runtime.mailbox.conversationMessages(runtime.agentId).find((message) => message.id === deliveryId);
  assert.ok(row, `the chat has the row of ${deliveryId}`);
  return row.createdAt;
}

function liveRowTime(snapshot: ConversationSnapshot, deliveryId: string): string {
  const row = snapshot.messages.find((message) => message.id === deliveryId);
  assert.ok(row, `the live chat has the row of ${deliveryId}`);
  return row.createdAt;
}

function publishedIds(runtime: Runtime, shown: readonly string[]): string[] {
  const published = runtime.events.findLast(
    (event): event is Extract<AgentEvent, { type: "conversation" }> => event.type === "conversation",
  );
  assert.ok(published, "the chat is published");
  return ids(published.snapshot.messages, shown);
}

async function waitedMessageAndSteer(runtime: Runtime, checks: Checks): Promise<void> {
  const snapshot: ConversationSnapshot = runtime.conversation.ensureSnapshot(runtime.agentId, runtime.threadId);
  const waited = await send(runtime, "Waited teammate work");
  const other = await send(runtime, "Other request");
  runtime.sync.syncMailboxMessages(snapshot);
  const sentAt = rowTime(runtime, waited);

  await runTurn(runtime, [other], "turn-other");
  await runCauseEffect(runtime.mailbox.markTerminal(other, "completed"));
  runtime.sync.syncMailboxMessages(snapshot);
  runtime.conversation.emitConversation(snapshot, "e2e.other-turn", {});

  await runTurn(runtime, [waited], "turn-waited");
  runtime.sync.syncDeliveryMessage(snapshot, waited);
  runtime.conversation.emitConversation(snapshot, "e2e.waited-turn", {});
  const shownBeforeSteer = [other, waited];
  checks.liveAfterStart = publishedIds(runtime, shownBeforeSteer);
  assert.deepEqual(checks.liveAfterStart, shownBeforeSteer, "the live chat shows the waited turn after the other turn");
  checks.waitedSentAt = sentAt;
  checks.waitedShownAt = rowTime(runtime, waited);
  assert.ok(rowTime(runtime, waited) > rowTime(runtime, other), "the waited row shows when the agent took it");

  const steer = await send(runtime, "Steer while it works");
  await nextMillisecond();
  await runCauseEffect(runtime.mailbox.markSteering(steer, "turn-waited"));
  await runCauseEffect(runtime.mailbox.markRunning(steer, "turn-waited"));
  runtime.sync.syncMailboxMessages(snapshot);
  runtime.conversation.emitConversation(snapshot, "e2e.steered", {});

  const expected = [other, waited, steer];
  checks.mailbox = ids(sortConversationMessages(runtime.mailbox.conversationMessages(runtime.agentId)), expected);
  assert.deepEqual(checks.mailbox, expected, "the mailbox rows put the steer at the bottom");
  checks.live = publishedIds(runtime, expected);
  assert.deepEqual(checks.live, expected, "the live chat puts the steer at the bottom");
  checks.reloaded = ids(runtime.database.readConversation(runtime.agentId, runtime.threadId).messages, expected);
  assert.deepEqual(checks.reloaded, expected, "the saved chat puts the steer at the bottom");
  const published = runtime.events.findLast(
    (event): event is Extract<AgentEvent, { type: "conversation" }> => event.type === "conversation",
  );
  assert.ok(published);
  checks.releasedClientSort = ids(sortConversationMessages(structuredClone(published.snapshot.messages)), expected);
  assert.deepEqual(checks.releasedClientSort, expected, "a client that sorts by message time keeps the order");
}

async function batchKeepsSendOrder(runtime: Runtime, checks: Checks): Promise<void> {
  const first = await send(runtime, "First waited message");
  const second = await send(runtime, "Second waited message");
  const other = await send(runtime, "Other request");
  await runTurn(runtime, [other], "turn-other");
  await runCauseEffect(runtime.mailbox.markTerminal(other, "completed"));
  await runTurn(runtime, [first, second], "turn-batch");
  const expected = [other, first, second];
  checks.mailbox = ids(sortConversationMessages(runtime.mailbox.conversationMessages(runtime.agentId)), expected);
  assert.deepEqual(checks.mailbox, expected, "a batch shows after the other turn, in send order");
}

async function startBackToQueue(runtime: Runtime, checks: Checks): Promise<void> {
  const snapshot: ConversationSnapshot = runtime.conversation.ensureSnapshot(runtime.agentId, runtime.threadId);
  const waited = await send(runtime, "Start that fails");
  runtime.sync.syncMailboxMessages(snapshot);
  const sentAt = rowTime(runtime, waited);
  await nextMillisecond();
  await runCauseEffect(runtime.mailbox.markStarting(waited));
  runtime.sync.syncDeliveryMessage(snapshot, waited);
  const firstTakenAt = rowTime(runtime, waited);
  assert.ok(firstTakenAt > sentAt, "a started row shows when the agent took it");
  assert.equal(liveRowTime(snapshot, waited), firstTakenAt, "the live row shows when the agent took it");
  await runCauseEffect(runtime.mailbox.restoreQueued(waited));
  runtime.sync.syncDeliveryMessage(snapshot, waited);
  checks.queuedAgainAt = rowTime(runtime, waited);
  assert.equal(checks.queuedAgainAt, sentAt, "a row back in the queue shows its send time");
  checks.liveQueuedAgainAt = liveRowTime(snapshot, waited);
  assert.equal(checks.liveQueuedAgainAt, sentAt, "the live row back in the queue shows its send time");
  await runTurn(runtime, [waited], "turn-retry");
  checks.retriedAt = rowTime(runtime, waited);
  assert.ok(rowTime(runtime, waited) > firstTakenAt, "the next start gives the row a new time");
}

async function planContinuationKeepsFirstStart(runtime: Runtime, checks: Checks): Promise<void> {
  const planned = await send(runtime, "Long plan");
  await runTurn(runtime, [planned], "turn-plan-1");
  const firstTakenAt = rowTime(runtime, planned);
  await runCauseEffect(runtime.mailbox.requeueForPlan(planned, "turn-plan-1"));
  checks.requeuedAt = rowTime(runtime, planned);
  assert.equal(checks.requeuedAt, firstTakenAt, "a plan continuation keeps its first start time while it waits");
  await runTurn(runtime, [planned], "turn-plan-2");
  checks.continuedAt = rowTime(runtime, planned);
  assert.equal(checks.continuedAt, firstTakenAt, "a plan continuation keeps its first start time");
}

const cases: Array<[string, (runtime: Runtime, checks: Checks) => Promise<void>]> = [
  ["a waited message and a steer into its turn", waitedMessageAndSteer],
  ["a batch keeps its send order", batchKeepsSendOrder],
  ["a start that goes back to the queue", startBackToQueue],
  ["a plan continuation keeps its first start", planContinuationKeepsFirstStart],
];

const report: { cases: CaseReport[]; passed: boolean } = { cases: [], passed: false };
for (const [name, run] of cases) {
  const result: CaseReport = { name, checks: {}, passed: false };
  report.cases.push(result);
  const runtime = await startRuntime();
  try {
    await run(runtime, result.checks);
    result.passed = true;
  } catch (error) {
    result.error = error instanceof Error ? error.message : String(error);
  } finally {
    await runtime.close();
  }
}
report.passed = report.cases.every((result) => result.passed);
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
for (const result of report.cases)
  process.stdout.write(
    `${result.passed ? "PASS" : "FAIL"} ${result.name}${result.error ? ` (${result.error})` : ""}\n`,
  );
process.stdout.write(`passed: ${report.passed}, report: ${join(OUT, "report.json")}\n`);
if (!report.passed) process.exit(1);
