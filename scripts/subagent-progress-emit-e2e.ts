import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentEvent, ConversationMessage, ConversationSnapshot } from "@openbot/contracts/ipc";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/subagent-progress-emit-e2e");
const SEEDED_MESSAGES = 150;
const PROGRESS_UPDATES = 200;
const STEADY_UPDATES = 6;
const ACTIVE_TURN = "turn-active";
const PROGRESS_ID = `${ACTIVE_TURN}:subagents`;

type CaseName = "burst" | "full-emit-during-wait" | "publish-during-wait" | "steady";

interface CaseReport {
  name: CaseName;
  updates: number;
  publishesDuringBurst: number;
  publishesAfterWait: number;
  streamingWrites: number;
  storedText: string | null;
  publishedText: string | null;
  passed: boolean;
  error?: string;
}

const report: { cases: CaseReport[]; passed: boolean } = { cases: [], passed: false };

function answer(index: number): ConversationMessage {
  return {
    id: `answer-${index}`,
    turnId: `turn-${index}`,
    author: "assistant",
    text: `Answer ${index}`,
    createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, 0, index)).toISOString(),
    status: "completed",
  };
}

function progressMessage(): ConversationMessage {
  return {
    id: PROGRESS_ID,
    turnId: ACTIVE_TURN,
    author: "assistant",
    text: "progress 0",
    createdAt: new Date(Date.UTC(2026, 0, 2)).toISOString(),
    status: "streaming",
  };
}

function shownText(event: AgentEvent): string | null {
  if (event.type !== "conversation") return null;
  return event.snapshot.messages.find((message) => message.id === PROGRESS_ID)?.text ?? null;
}

async function runCase(name: CaseName, result: CaseReport): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), "openbot-subagent-progress-"));
  const database = new OpenBotDatabase(join(root, "state"));
  const store = new AgentStore(join(root, "state"), join(root, "home"), database);
  const published: string[] = [];
  const waiters: Array<{ text: string; resolve: () => void }> = [];
  const conversation = new ConversationRuntime(
    store,
    (event) => {
      const text = shownText(event);
      if (text === null) return;
      published.push(text);
      for (const waiter of waiters.splice(0)) {
        if (waiter.text === text) waiter.resolve();
        else waiters.push(waiter);
      }
    },
    () => store.list(),
  );
  const publishedWith = (text: string): Promise<void> =>
    published.includes(text) ? Promise.resolve() : new Promise((resolve) => waiters.push({ text, resolve }));
  try {
    await runCauseEffect(store.initialize());
    const persistStreamingMessage = database.persistStreamingMessage.bind(database);
    database.persistStreamingMessage = (input) => {
      result.streamingWrites += 1;
      return persistStreamingMessage(input);
    };
    const agent = await runCauseEffect(
      store.createAgent({ name: "Lead", description: "Runs helpers", avatarSeed: "progress", avatarHue: null }),
    );
    const threadId = store.ensureThreadIdNow(agent.id);
    const seeded: ConversationSnapshot = {
      agentId: agent.id,
      threadId,
      activeTurnId: ACTIVE_TURN,
      revision: 0,
      messages: [...Array.from({ length: SEEDED_MESSAGES }, (_, index) => answer(index)), progressMessage()],
    };
    conversation.emitConversation(seeded, "e2e.seeded", {});
    const snapshot = conversation.ensureSnapshot(agent.id, threadId);
    const progress = snapshot.messages.find((message) => message.id === PROGRESS_ID);
    assert.ok(progress, "the progress message is held");

    const before = published.length;
    let finalText = "";
    if (name === "steady") {
      for (let update = 1; update <= STEADY_UPDATES; update += 1) {
        finalText = `progress ${update}`;
        progress.text = finalText;
        const shownBefore = published.length;
        conversation.emitReplacedMessage(snapshot, PROGRESS_ID, "turn.subagents-updated");
        result.updates += 1;
        result.publishesDuringBurst += published.length - shownBefore;
        await publishedWith(finalText);
      }
    } else {
      for (let update = 1; update <= PROGRESS_UPDATES; update += 1) {
        finalText = `progress ${update}`;
        progress.text = finalText;
        conversation.emitReplacedMessage(snapshot, PROGRESS_ID, "turn.subagents-updated");
        result.updates += 1;
      }
      result.publishesDuringBurst = published.length - before;
    }

    if (name === "burst") await publishedWith(finalText);
    else if (name === "full-emit-during-wait") conversation.emitConversation(snapshot);
    else if (name === "publish-during-wait") conversation.publishConversation(snapshot);
    result.publishesAfterWait = published.length - before;

    const row = database.connection
      .prepare("SELECT message_json FROM projection_thread_messages WHERE thread_id = ? AND message_id = ?")
      .get(threadId, PROGRESS_ID);
    result.storedText = row ? String(JSON.parse(String(row.message_json)).text) : null;
    result.publishedText = published.at(-1) ?? null;

    assert.equal(result.publishesDuringBurst, 1, "only the first progress update publishes at once");
    if (name === "steady") {
      assert.equal(result.publishesAfterWait, STEADY_UPDATES, "each window publishes one steady update");
    } else {
      assert.ok(result.publishesAfterWait <= 3, "the waiting update publishes at most once more");
    }
    assert.equal(result.storedText, finalText, "the last progress text is stored");
    assert.equal(result.publishedText, finalText, "the last progress text is shown");
    result.passed = true;
  } finally {
    conversation.dispose();
    database.close();
    await rm(root, { recursive: true, force: true });
  }
}

for (const name of ["burst", "full-emit-during-wait", "publish-during-wait", "steady"] as const) {
  const result: CaseReport = {
    name,
    updates: 0,
    publishesDuringBurst: 0,
    publishesAfterWait: 0,
    streamingWrites: 0,
    storedText: null,
    publishedText: null,
    passed: false,
  };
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
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (!report.passed) process.exitCode = 1;
