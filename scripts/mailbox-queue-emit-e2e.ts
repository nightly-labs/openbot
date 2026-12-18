import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentEvent, ConversationMessage, ConversationSnapshot } from "@openbot/contracts/ipc";
import { Effect, Exit, Scope } from "effect";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { conversationContentSignature } from "../src/backend/agent/delivery-content";
import { MailboxSync } from "../src/backend/agent/mailbox-sync";
import { RoutineScheduler } from "../src/backend/agent/routine-scheduler";
import { AgentStore } from "../src/backend/agent-store";
import { AgentWaitStore } from "../src/backend/agent-waits/agent-wait-store";
import { AgentWaits } from "../src/backend/agent-waits/agent-waits";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { RoutineTimer } from "../src/backend/routine-timer";

const OUT = resolve(import.meta.dirname, "../.openbot-build/mailbox-queue-emit-e2e");
const SEEDED_ANSWERS = 2_000;

interface StepReport {
  name: string;
  contentChanged: boolean;
  chatSent: boolean;
  emitQueueMs: number;
}

function answer(index: number, createdAt: string): ConversationMessage {
  return {
    id: `turn-${index}-answer`,
    turnId: `turn-${index}`,
    author: "assistant",
    text: `Answer ${index}`,
    createdAt,
    status: "completed",
    reactions: [],
    reaction: null,
  };
}

async function startRuntime() {
  const root = await mkdtemp(join(tmpdir(), "openbot-mailbox-queue-emit-"));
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
  return { store, mailbox, conversation, sync, events, close };
}

async function main(): Promise<void> {
  const { store, mailbox, conversation, sync, events, close } = await startRuntime();
  const steps: StepReport[] = [];
  try {
    const writer = await runCauseEffect(
      store.createAgent({ name: "Writer", description: "Gets work", avatarSeed: "queue-emit-a", avatarHue: null }),
    );
    const reviewer = await runCauseEffect(
      store.createAgent({ name: "Reviewer", description: "Reviews", avatarSeed: "queue-emit-b", avatarHue: null }),
    );
    const createdAt = new Date(Date.now() - 60_000).toISOString();
    const seeded: ConversationSnapshot = {
      agentId: writer.id,
      threadId: store.ensureThreadIdNow(writer.id),
      activeTurnId: null,
      revision: 0,
      messages: Array.from({ length: SEEDED_ANSWERS }, (_, index) => answer(index + 1, createdAt)),
    };
    conversation.emitConversation(seeded, "e2e.seeded", {});
    sync.emitQueue(writer.id);

    const step = async (name: string, change: () => Promise<void>, expectChanged: boolean): Promise<void> => {
      await change();
      const snapshot = conversation.snapshotToUpdate(writer.id);
      assert.ok(snapshot, `${name}: the writer has a chat`);
      const before = conversationContentSignature(snapshot);
      const firstEvent = events.length;
      const started = performance.now();
      sync.emitQueue(writer.id);
      const emitQueueMs = performance.now() - started;
      const after = conversation.snapshotToUpdate(writer.id);
      assert.ok(after, `${name}: the writer still has a chat`);
      const contentChanged = conversationContentSignature(after) !== before;
      const chatSent = events.slice(firstEvent).some((event) => event.type === "conversation");
      steps.push({ name, contentChanged, chatSent, emitQueueMs: Math.round(emitQueueMs * 100) / 100 });
      assert.equal(contentChanged, expectChanged, `${name}: the chat content ${expectChanged ? "changes" : "stays"}`);
      assert.equal(chatSent, contentChanged, `${name}: the chat is sent only when its content changed`);
    };

    await step("no change", async () => {}, false);
    await step(
      "reaction added",
      () => runCauseEffect(mailbox.setReaction(writer.id, "turn-1995-answer", { kind: "user" }, "👍")),
      true,
    );
    assert.equal(
      conversation.snapshotToUpdate(writer.id)?.messages.find((message) => message.id === "turn-1995-answer")?.reaction,
      "👍",
      "The chat shows the new reaction.",
    );
    await step("same reaction", async () => {}, false);
    await step(
      "reaction changed",
      () => runCauseEffect(mailbox.setReaction(writer.id, "turn-1995-answer", { kind: "user" }, "🎉")),
      true,
    );
    await step(
      "reaction removed",
      () => runCauseEffect(mailbox.setReaction(writer.id, "turn-1995-answer", { kind: "user" }, null)),
      true,
    );
    let queuedDeliveryId = "";
    await step(
      "new request",
      async () => {
        const queued = await runCauseEffect(
          mailbox.enqueue({ sender: { kind: "user" }, recipientAgentIds: [writer.id], text: "Queued request" }),
        );
        queuedDeliveryId = queued.deliveries[0]?.id ?? "";
      },
      true,
    );
    assert.ok(
      conversation.snapshotToUpdate(writer.id)?.messages.some((message) => message.id === queuedDeliveryId),
      "The chat shows the new request.",
    );
    await step("request unchanged", async () => {}, false);
    let sentDeliveryId = "";
    await step(
      "request sent to a teammate",
      async () => {
        const sent = await runCauseEffect(
          mailbox.enqueue({
            sender: { kind: "agent", agentId: writer.id },
            recipientAgentIds: [reviewer.id],
            text: "Please review",
            idempotencyKey: `send:e2e:${crypto.randomUUID()}`,
          }),
        );
        sentDeliveryId = sent.deliveries[0]?.id ?? "";
      },
      true,
    );
    await step(
      "teammate starts the request",
      async () => {
        await runCauseEffect(mailbox.markStarting(sentDeliveryId));
        await runCauseEffect(mailbox.markRunning(sentDeliveryId, "reviewer-turn"));
      },
      true,
    );
    await step(
      "teammate completes the request",
      () => runCauseEffect(mailbox.markTerminal(sentDeliveryId, "completed")),
      true,
    );
    await step("all unchanged", async () => {}, false);

    const report = { passed: true, seededAnswers: SEEDED_ANSWERS, steps };
    mkdirSync(OUT, { recursive: true });
    writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
    for (const item of steps)
      process.stdout.write(
        `${item.name}: changed=${item.contentChanged} sent=${item.chatSent} emitQueue=${item.emitQueueMs} ms\n`,
      );
    process.stdout.write(`passed: true, report: ${join(OUT, "report.json")}\n`);
  } finally {
    await close();
  }
}

await main();
