import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sortConversationMessages } from "@openbot/contracts/conversation-order";
import type { AgentEvent, ConversationMessage, ConversationSnapshot } from "@openbot/contracts/ipc";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { turnStoppedNotice } from "../src/backend/agent/turn-lifecycle";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/stopped-notice-order-e2e");
const STOPPED = "turn-stopped";
const NEXT = "turn-next";

interface Case {
  name: string;
  stoppedTurn: ConversationMessage[];
  expected: string[];
}

interface CaseReport {
  name: string;
  live?: string[];
  published?: string[];
  reloaded?: string[];
  withoutTurnId?: string[];
  passed: boolean;
  error?: string;
}

function minute(value: number): string {
  return new Date(Date.UTC(2026, 11, 14, 7, value)).toISOString();
}

function message(input: Partial<ConversationMessage> & { id: string; createdAt: string }): ConversationMessage {
  return { author: "assistant", source: "assistant", text: input.id, status: "completed", ...input };
}

function stopNotice(): ConversationMessage {
  return { ...turnStoppedNotice(STOPPED), createdAt: minute(30) };
}

function nextTurn(): ConversationMessage[] {
  return [
    message({
      id: "next-user-sent-while-working",
      turnId: NEXT,
      author: "user",
      source: "user",
      createdAt: minute(20),
    }),
    message({ id: "next-reply", turnId: NEXT, createdAt: minute(44) }),
  ];
}

const NEXT_IDS = ["next-user-sent-while-working", "next-reply"];

const cases: Case[] = [
  {
    name: "stop after a partial reply",
    stoppedTurn: [
      message({ id: "stopped-user", turnId: STOPPED, author: "user", source: "user", createdAt: minute(0) }),
      message({ id: "stopped-partial-reply", turnId: STOPPED, createdAt: minute(10) }),
    ],
    expected: ["stopped-user", "stopped-partial-reply", `${STOPPED}:stopped`, ...NEXT_IDS],
  },
  {
    name: "stop before any reply",
    stoppedTurn: [
      message({ id: "stopped-user", turnId: STOPPED, author: "user", source: "user", createdAt: minute(0) }),
      message({ id: "stopped-progress", turnId: STOPPED, itemType: "commentary", createdAt: minute(5) }),
    ],
    expected: ["stopped-user", "stopped-progress", `${STOPPED}:stopped`, ...NEXT_IDS],
  },
  {
    name: "stop after a steered message",
    stoppedTurn: [
      message({ id: "stopped-user", turnId: STOPPED, author: "user", source: "user", createdAt: minute(0) }),
      message({ id: "stopped-first-reply", turnId: STOPPED, createdAt: minute(4) }),
      message({
        id: "stopped-steer",
        turnId: STOPPED,
        author: "user",
        source: "user",
        steered: true,
        createdAt: minute(8),
      }),
      message({ id: "stopped-partial-reply", turnId: STOPPED, createdAt: minute(12) }),
    ],
    expected: [
      "stopped-user",
      "stopped-first-reply",
      "stopped-steer",
      "stopped-partial-reply",
      `${STOPPED}:stopped`,
      ...NEXT_IDS,
    ],
  },
];

function ids(messages: readonly ConversationMessage[]): string[] {
  return messages.map((item) => item.id);
}

async function runCase(item: Case, result: CaseReport): Promise<void> {
  const notice = stopNotice();
  assert.equal(notice.turnId, STOPPED, "the stop notice belongs to the turn that stopped");
  const rows = [...item.stoppedTurn, ...nextTurn(), notice];

  result.live = ids(sortConversationMessages(structuredClone(rows)));
  assert.deepEqual(result.live, item.expected, "the live chat keeps the stop notice with the turn that stopped");

  const { turnId: _turnId, ...noticeWithoutTurn } = notice;
  result.withoutTurnId = ids(sortConversationMessages([...structuredClone(rows.slice(0, -1)), noticeWithoutTurn]));
  assert.notDeepEqual(result.withoutTurnId, item.expected, "the case shows the reported order without a turn");

  const root = await mkdtemp(join(tmpdir(), "openbot-stopped-notice-order-"));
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
      store.createAgent({ name: "Lead", description: "Leads", avatarSeed: "stop-order", avatarHue: null }),
    );
    const threadId = store.ensureThreadIdNow(agent.id);
    const snapshot: ConversationSnapshot = {
      agentId: agent.id,
      threadId,
      activeTurnId: null,
      revision: 0,
      messages: structuredClone(rows),
    };
    conversation.emitConversation(snapshot, "e2e.stopped", {});
    const published = events.findLast(
      (event): event is Extract<AgentEvent, { type: "conversation" }> => event.type === "conversation",
    );
    assert.ok(published, "the chat is published");
    result.published = ids(published.snapshot.messages);
    assert.deepEqual(result.published, item.expected, "the published chat keeps the stop notice with its turn");

    result.reloaded = ids(database.readConversation(agent.id, threadId).messages);
    assert.deepEqual(result.reloaded, item.expected, "the saved chat keeps the stop notice with its turn");
    result.passed = true;
  } finally {
    conversation.dispose();
    database.close();
    await rm(root, { recursive: true, force: true });
  }
}

const report: { cases: CaseReport[]; passed: boolean } = { cases: [], passed: false };
for (const item of cases) {
  const result: CaseReport = { name: item.name, passed: false };
  report.cases.push(result);
  try {
    await runCase(item, result);
  } catch (error) {
    result.error = error instanceof Error ? error.message : String(error);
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
