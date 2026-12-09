import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type ConversationMessage, isConversationMessage } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { AgentHistoryTransfer, type TransferHistoryNote } from "../src/backend/agent-history-transfer";
import { AgentStore } from "../src/backend/agent-store";
import { AgentThreadStore } from "../src/backend/agent-threads/agent-thread-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { exportHistory, type HistoryEntry } from "../src/main/instance-transfer-history";

const OUT = resolve(import.meta.dirname, "../.openbot-build/transfer-invalid-message-e2e");

function exportedMessages(bytes: Uint8Array): ConversationMessage[] {
  const parsed = JSON.parse(new TextDecoder().decode(bytes));
  if (!Array.isArray(parsed) || !parsed.every(isConversationMessage)) throw new Error("The export part is not a chat.");
  return parsed;
}
const LONG_ITEM_TYPE = "x".repeat(200);

const report: {
  passed: boolean;
  exportedTexts: string[];
  warnings: string[];
  storedItemTypeLength: number;
  error?: string;
} = { passed: false, exportedTexts: [], warnings: [], storedItemTypeLength: 0 };

const root = await mkdtemp(join(tmpdir(), "openbot-transfer-invalid-message-"));
const database = new OpenBotDatabase(join(root, "state"));
try {
  const store = new AgentStore(join(root, "state"), join(root, "home"), database);
  await runCauseEffect(store.initialize());
  const agent = await runCauseEffect(
    store.createAgent({ name: "Writer", description: "Answers", avatarSeed: "transfer-invalid", avatarHue: null }),
  );
  const threadId = store.ensureThreadIdNow(agent.id);
  database.persistConversationChanges({
    agentId: agent.id,
    threadId,
    activeTurnId: null,
    changedMessages: [
      {
        id: "ok-1",
        author: "user",
        text: "Hello",
        createdAt: "2026-01-01T00:00:00.000Z",
        status: "completed",
      },
    ],
    eventType: "e2e.seed",
  });
  const insert = database.connection.prepare(
    `INSERT INTO projection_thread_messages (
       thread_id, message_id, turn_id, author, status, item_type, created_at,
       ordinal, message_json, last_event_sequence
     ) VALUES (?, ?, NULL, 'assistant', 'completed', NULL, ?, ?, ?, 1)`,
  );
  insert.run(
    threadId,
    "kept-1",
    "2026-01-01T00:00:01.000Z",
    1,
    JSON.stringify({
      id: "kept-1",
      author: "assistant",
      text: "Original answer",
      createdAt: "2026-01-01T00:00:01.000Z",
      status: "completed",
      itemType: LONG_ITEM_TYPE,
    }),
  );
  insert.run(
    threadId,
    "gone-1",
    "2026-01-01T00:00:02.000Z",
    2,
    JSON.stringify({ id: "gone-1", text: "Cannot read this" }),
  );
  const threads = new AgentThreadStore(database);
  const side = threads.create({
    agentId: agent.id,
    origin: "user",
    title: "Budget notes",
    titleSource: "agent",
  });
  insert.run(side.threadId, "gone-2", "2026-01-01T00:00:03.000Z", 0, JSON.stringify({ nope: true }));

  const transfer = new AgentHistoryTransfer({
    database,
    threads,
    mailbox: new MailboxStore(root, join(root, "shared"), database),
    mainThread: () => threadId,
    registerTaskThread: () => {},
  });
  const notes: TransferHistoryNote[] = [];
  const read = transfer.readThreads(agent.id, threadId, notes);
  assert.deepEqual(
    read.map((thread) => thread.messages.map((message) => message.text)),
    [["Hello", "Original answer"]],
  );
  assert.equal(notes.length, 2);

  const warnings: string[] = [];
  const entries: HistoryEntry[] = [];
  const exported = await Effect.runPromise(
    exportHistory(
      {
        readTransferHistory: (id, collected) => transfer.readThreads(id, threadId, collected),
        resolveTransferFile: () => Effect.succeed(null),
        importTransferHistory: () => Effect.void,
      },
      agent.id,
      agent.name,
      "agent-1/",
      new Map([[agent.id, "agent-1"]]),
      entries,
      warnings,
    ),
  );
  assert.equal(exported.index, "agent-1/history/index.json");
  const part = entries.find((entry) => entry.name.endsWith("chat-1-1.json"));
  assert.ok(part);
  const messages = exportedMessages(await part.read());
  report.exportedTexts = messages.map((message) => message.text);
  report.warnings = warnings;
  assert.deepEqual(report.exportedTexts, ["Hello", "Original answer"]);
  assert.equal(
    messages.some((message) => message.text === "Cannot read this"),
    false,
  );
  assert.equal(
    warnings.some((warning) => warning.includes("Writer") && warning.includes("Main chat")),
    true,
  );
  assert.equal(
    warnings.some((warning) => warning.includes("Budget notes")),
    true,
  );
  const stored = database.connection
    .prepare("SELECT message_json FROM projection_thread_messages WHERE message_id = ?")
    .get("kept-1");
  assert.ok(stored);
  const itemType = JSON.parse(String(stored.message_json)).itemType;
  assert.equal(typeof itemType, "string");
  report.storedItemTypeLength = itemType.length;
  assert.equal(report.storedItemTypeLength, LONG_ITEM_TYPE.length);
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
} finally {
  database.close();
  await rm(root, { recursive: true, force: true });
}

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(
  `${report.passed ? "PASS" : "FAIL"} transfer-invalid-message${report.error ? ` (${report.error})` : ""}\n`,
);
process.stdout.write(`report: ${join(OUT, "report.json")}\n`);
if (!report.passed) process.exit(1);
