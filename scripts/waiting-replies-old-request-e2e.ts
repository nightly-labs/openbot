import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentSummary, ConversationMessage, ConversationSnapshot } from "@openbot/contracts/ipc";
import { Effect, Scope } from "effect";
import { ConversationReader } from "../src/backend/agent/conversation-reader";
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

const OUT = resolve(import.meta.dirname, "../.openbot-build/waiting-replies-old-request-e2e");
const LATER_MESSAGES = 150;

interface CaseResult {
  name: string;
  storedStatus: string;
  aroundPageStatus: string;
  storedStatusAfterRead: string;
  syncChangeMovedByRead: boolean;
  olderPageStatus: string;
}

interface Report {
  cases: CaseResult[];
  passed: boolean;
  error?: string;
}

const report: Report = { cases: [], passed: false };

async function nextMillisecond(): Promise<void> {
  const start = new Date().toISOString();
  while (new Date().toISOString() === start) await new Promise((done) => setImmediate(done));
}

interface Runtime {
  conversation: ConversationRuntime;
  reader: ConversationReader;
  dispose: () => void;
}

function startRuntime(
  store: AgentStore,
  database: OpenBotDatabase,
  mailbox: MailboxStore,
  scope: Scope.Scope,
): Runtime {
  const conversation = new ConversationRuntime(
    store,
    () => {},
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
      routineThread: () => Effect.fail(new Error("This test runs no routine in its own thread.")),
      waitThread: () => null,
      queueHold: () => null,
      routineDeleted: () => Effect.void,
      checkScriptSkips: () => Effect.succeed(false),
      forkRun: (run) => {
        Effect.runFork(run);
      },
    },
  });
  const sync = new MailboxSync({
    database,
    mailbox,
    conversation,
    routines,
    scope: () => scope,
    hooks: { emit: () => {}, emitError: () => {}, queueHold: () => null, threadRequestsChanged: () => {} },
  });
  const reader = new ConversationReader({
    store,
    conversation,
    mailboxSync: sync,
    hooks: { emit: () => {}, listAgents: () => store.list(), saveStreamedText: () => {} },
  });
  return {
    conversation,
    reader,
    dispose: () => {
      timer.dispose();
      conversation.dispose();
    },
  };
}

function exchangeStatus(messages: readonly ConversationMessage[], messageId: string): string {
  const exchange = messages.find((message) => message.id === messageId)?.exchange;
  return exchange ? exchange.deliveries.map((delivery) => delivery.status).join(",") : "not on page";
}

async function answeredOldRequest(name: string, expectsAnswer: boolean): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), "openbot-waiting-replies-old-request-"));
  const scope = Scope.makeUnsafe();
  const database = new OpenBotDatabase(join(root, "state"));
  let runtime: Runtime | null = null;
  try {
    const store = new AgentStore(join(root, "state"), join(root, "home"), database);
    await runCauseEffect(store.initialize());
    const create = (agentName: string): Promise<AgentSummary> =>
      runCauseEffect(
        store.createAgent({
          name: agentName,
          description: "E2E",
          avatarSeed: `e2e-${agentName.toLowerCase()}`,
          avatarHue: null,
        }),
      );
    const lead = await create("Lead");
    const teammate = await create("Teammate");
    const mailbox = new MailboxStore(join(root, "state"), store.sharedRoot, database);
    await runCauseEffect(mailbox.initialize());
    runtime = startRuntime(store, database, mailbox, scope);
    const threadId = store.ensureThreadIdNow(lead.id);

    await nextMillisecond();
    const request = await runCauseEffect(
      mailbox.enqueue({
        sender: { kind: "agent", agentId: lead.id },
        recipientAgentIds: [teammate.id],
        text: "Check the report",
        idempotencyKey: `${name}:request`,
      }),
    );
    const requestDelivery = request.deliveries[0]?.id;
    assert.ok(requestDelivery, "The request has a delivery.");
    await runCauseEffect(mailbox.markStarting(requestDelivery));
    await runCauseEffect(mailbox.markRunning(requestDelivery, "teammate-turn"));

    const snapshot: ConversationSnapshot = {
      agentId: lead.id,
      threadId,
      activeTurnId: null,
      revision: 0,
      messages: mailbox.conversationMessages(lead.id).map((message) => ({ ...message, reactions: [], reaction: null })),
    };
    for (let index = 0; index < LATER_MESSAGES; index++) {
      await nextMillisecond();
      snapshot.messages.push({
        id: `${name}-later-${index}`,
        turnId: `lead-turn-${index}`,
        author: "assistant",
        text: `Step ${index}`,
        createdAt: new Date().toISOString(),
        status: "completed",
        reactions: [],
        reaction: null,
      });
    }
    runtime.conversation.emitConversation(snapshot, "e2e.seeded", {});
    runtime.dispose();
    runtime = startRuntime(store, database, mailbox, scope);

    await nextMillisecond();
    if (expectsAnswer) {
      const reply = await runCauseEffect(
        mailbox.enqueue({
          sender: { kind: "agent", agentId: teammate.id },
          recipientAgentIds: [lead.id],
          text: "Done",
          replyToMessageId: request.messageId,
          expectsReply: false,
        }),
      );
      await runCauseEffect(mailbox.markTerminal(requestDelivery, "completed"));
      const replyDelivery = reply.deliveries[0]?.id;
      assert.ok(replyDelivery, "The reply has a delivery.");
      await runCauseEffect(mailbox.markStarting(replyDelivery));
      await runCauseEffect(mailbox.markRunning(replyDelivery, "lead-reads-reply"));
      await runCauseEffect(mailbox.markTerminal(replyDelivery, "completed"));
    }

    const outboxId = `outbox-${request.messageId}`;
    const storedRow = () =>
      database.readConversationPage(lead.id, threadId, { type: "around", messageId: outboxId }, 1);
    const syncChanges = () =>
      Number(
        database.connection
          .prepare(
            "SELECT MAX(sequence) AS sequence FROM sync_message_changes WHERE scope = 'thread' AND message_id = ?",
          )
          .get(outboxId)?.sequence ?? 0,
      );
    const stored = storedRow();
    const changesBefore = syncChanges();
    const around = await runCauseEffect(
      runtime.reader.readPageFor(lead.id, "member-1", { type: "around", messageId: outboxId }, 1),
    );
    const storedAfterRead = storedRow();
    const syncChangeMovedByRead = syncChanges() > changesBefore;
    const latest = await runCauseEffect(runtime.reader.readPageFor(lead.id, "member-1", { type: "latest" }, 50));
    assert.equal(exchangeStatus(latest.messages, outboxId), "not on page", "The request is outside the newest page.");
    let olderPageStatus = "not on page";
    let cursor = latest.pageInfo.olderCursor;
    while (cursor && olderPageStatus === "not on page") {
      const older = await runCauseEffect(
        runtime.reader.readPageFor(lead.id, "member-1", { type: "before", cursor }, 50),
      );
      olderPageStatus = exchangeStatus(older.messages, outboxId);
      cursor = older.pageInfo.hasOlder ? older.pageInfo.olderCursor : null;
    }
    const result: CaseResult = {
      name,
      storedStatus: exchangeStatus(stored.messages, outboxId),
      aroundPageStatus: exchangeStatus(around.messages, outboxId),
      storedStatusAfterRead: exchangeStatus(storedAfterRead.messages, outboxId),
      syncChangeMovedByRead,
      olderPageStatus,
    };
    report.cases.push(result);
    const expected = expectsAnswer ? "completed" : "running";
    assert.equal(result.aroundPageStatus, expected, `${name}: the page around the request shows ${expected}.`);
    assert.equal(result.storedStatusAfterRead, expected, `${name}: the saved row shows ${expected} after the read.`);
    assert.equal(
      result.syncChangeMovedByRead,
      expectsAnswer,
      `${name}: the read records a sync change only for a corrected row.`,
    );
    assert.equal(result.olderPageStatus, expected, `${name}: an older page shows ${expected}.`);
  } finally {
    runtime?.dispose();
    database.close();
    await rm(root, { recursive: true, force: true });
  }
}

try {
  await answeredOldRequest("answered request outside the newest 100 rows", true);
  await answeredOldRequest("open request outside the newest 100 rows", false);
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}
process.stdout.write(
  `${report.passed ? "PASS" : "FAIL"}: ${report.cases.length} cases. Report: ${join(OUT, "report.json")}\n`,
);
if (!report.passed) process.exitCode = 1;
