import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sortConversationMessages } from "@openbot/contracts/conversation-order";
import {
  type AgentEvent,
  CONVERSATION_SNAPSHOT_MESSAGE_LIMIT,
  type ConversationMessage,
  type ConversationSnapshot,
} from "@openbot/contracts/ipc";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/conversation-live-window-order-e2e");
const UPDATES = 150;
const SENDS = 6;
const OLD_TURN = "turn-old";
const OLD_STEER = "turn-old-steer";
const IDLE_LATER_MS = 24 * 60 * 60 * 1000;

type CaseName =
  | "sends-after-old-steer"
  | "transaction-appends"
  | "idle-eviction"
  | "full-history-snapshot"
  | "old-turn-active-again";

interface Round {
  send: string;
  publishedCount: number;
  publishedTail: string[];
  savedTail: string[];
  oldSteerPublished: boolean;
}

interface CaseReport {
  name: CaseName;
  rounds: Round[];
  passed: boolean;
  error?: string;
}

const report: { cases: CaseReport[]; passed: boolean } = { cases: [], passed: false };

function minute(value: number): string {
  return new Date(Date.UTC(2026, 10, 29, 8, value)).toISOString();
}

function message(input: Partial<ConversationMessage> & { id: string; createdAt: string }): ConversationMessage {
  return { author: "assistant", text: input.id, status: "completed", ...input };
}

function seededMessages(): ConversationMessage[] {
  return [
    message({ id: "turn-old-user", turnId: OLD_TURN, author: "user", createdAt: minute(0) }),
    ...Array.from({ length: UPDATES }, (_, index) =>
      message({
        id: `update-${index + 1}`,
        createdAt: minute(1 + index),
        ...teammateExchange(index),
      }),
    ),
    message({
      id: OLD_STEER,
      turnId: OLD_TURN,
      author: "user",
      steered: true,
      delivery: { id: "delivery-old", status: "completed", position: null },
      createdAt: minute(UPDATES + 1),
    }),
    message({ id: "turn-old-reply", turnId: OLD_TURN, createdAt: minute(UPDATES + 2) }),
  ];
}

function teammateExchange(index: number): Pick<ConversationMessage, "exchange"> {
  if (index % 2 === 0) return {};
  return {
    exchange: {
      direction: "incoming",
      messageId: `update-${index + 1}`,
      senderAgentId: "helper",
      recipientAgentIds: ["lead"],
      replyToMessageId: null,
      deliveries: [],
      expectsReply: false,
    },
  };
}

function publishedIds(events: readonly AgentEvent[], from: number): string[] {
  const conversation = events
    .slice(from)
    .findLast((event): event is Extract<AgentEvent, { type: "conversation" }> => event.type === "conversation");
  assert.ok(conversation, "a send publishes the chat");
  return conversation.snapshot.messages.map((item) => item.id);
}

function assertContiguousSavedSuffix(published: readonly string[], saved: readonly string[]): void {
  const start = saved.indexOf(published[0] ?? "");
  assert.ok(start >= 0, "the first published message is saved");
  assert.deepEqual(published, saved.slice(start), "the published chat is the end of the saved chat, in saved order");
}

async function runCase(name: CaseName, result: CaseReport): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), "openbot-live-window-order-"));
  const database = new OpenBotDatabase(join(root, "state"));
  const store = new AgentStore(join(root, "state"), join(root, "home"), database);
  const events: AgentEvent[] = [];
  const conversation = new ConversationRuntime(
    store,
    (event) => events.push(event),
    () => store.list(),
  );
  try {
    await runCauseEffect(store.initialize());
    const agent = await runCauseEffect(
      store.createAgent({ name: "Lead", description: "Leads", avatarSeed: "live-window", avatarHue: null }),
    );
    const threadId = store.ensureThreadIdNow(agent.id);
    const seeded: ConversationSnapshot = {
      agentId: agent.id,
      threadId,
      activeTurnId: null,
      revision: 0,
      messages: seededMessages(),
    };
    conversation.emitConversation(seeded, "e2e.seeded", {});

    for (let send = 0; send < SENDS; send += 1) {
      const sendId = `send-${send}`;
      const turnId = `turn-send-${send}`;
      if (name === "idle-eviction" && send === 2) {
        conversation.evictIdleSnapshots(Date.now() + IDLE_LATER_MS);
        conversation.snapshotToUpdate(agent.id);
      }
      const before = events.length;
      if (name === "full-history-snapshot" && send === SENDS - 1) {
        const full = database.readConversation(agent.id, threadId);
        full.messages.push(message({ id: sendId, turnId, author: "user", createdAt: minute(300 + send) }));
        conversation.emitConversation(full, "e2e.full-history", {});
      } else if (name === "transaction-appends") {
        const appended = message({ id: sendId, turnId, author: "user", createdAt: minute(300 + send) });
        conversation.withConversationTransaction(agent.id, ({ threadId: transactionThreadId, snapshot }) => {
          snapshot.messages.push(appended);
          sortConversationMessages(snapshot.messages);
          snapshot.revision = database.appendConversationMessage({
            agentId: agent.id,
            threadId: transactionThreadId,
            activeTurnId: snapshot.activeTurnId,
            message: appended,
            eventType: "e2e.appended",
          });
          return { result: undefined, snapshot };
        });
      } else {
        const next = structuredClone(conversation.ensureSnapshot(agent.id, threadId));
        if (name === "old-turn-active-again" && send === SENDS - 1) {
          next.activeTurnId = OLD_TURN;
          next.messages.push(message({ id: sendId, turnId: OLD_TURN, createdAt: minute(300 + send) }));
        } else {
          next.messages.push(message({ id: sendId, turnId, author: "user", createdAt: minute(300 + send) }));
        }
        conversation.emitConversation(next, "e2e.sent", {});
      }
      const published = publishedIds(events, before);
      const saved = database.readConversation(agent.id, threadId).messages.map((item) => item.id);
      result.rounds.push({
        send: sendId,
        publishedCount: published.length,
        publishedTail: published.slice(-4),
        savedTail: saved.slice(-4),
        oldSteerPublished: published.includes(OLD_STEER),
      });
      const fullHistory = name === "full-history-snapshot" && send === SENDS - 1;
      const oldTurnActive = name === "old-turn-active-again" && send === SENDS - 1;
      if (oldTurnActive) {
        assert.ok(published.includes(sendId), "the new message of the running turn is published");
        assert.ok(published.includes(OLD_STEER), "the rows of the running turn are published");
      } else if (fullHistory) {
        assert.deepEqual(published, saved, "a full chat is published as saved");
      } else {
        assert.equal(published.at(-1), sendId, "the new message is last");
        assertContiguousSavedSuffix(published, saved);
        assert.ok(!published.includes(OLD_STEER), "the old steered message is not published near the end");
        assert.ok(
          published.length >= CONVERSATION_SNAPSHOT_MESSAGE_LIMIT,
          "the published chat keeps the full window of the newest messages",
        );
      }
    }
    result.passed = true;
  } finally {
    conversation.dispose();
    database.close();
    await rm(root, { recursive: true, force: true });
  }
}

for (const name of [
  "sends-after-old-steer",
  "transaction-appends",
  "idle-eviction",
  "full-history-snapshot",
  "old-turn-active-again",
] as const) {
  const result: CaseReport = { name, rounds: [], passed: false };
  report.cases.push(result);
  try {
    await runCase(name, result);
  } catch (error) {
    result.error = error instanceof Error ? error.message : String(error);
  }
}
report.passed = report.cases.every((result) => result.passed);
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
for (const result of report.cases)
  process.stdout.write(
    `${result.passed ? "PASS" : "FAIL"} ${result.name}: ${result.rounds.length} sends${result.error ? ` (${result.error})` : ""}\n`,
  );
process.stdout.write(`passed: ${report.passed}, report: ${join(OUT, "report.json")}\n`);
if (!report.passed) process.exit(1);
