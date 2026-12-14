import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { Effect } from "effect";
import { databaseRow, requiredNumberColumn } from "../src/backend/database/database-rows";
import { withTransaction } from "../src/backend/database/sqlite-transaction";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { StorageUsageScanner } from "../src/backend/storage-usage";

const output = resolve(".openbot-build/storage-chat-size");
const createdAt = "2026-12-01T00:00:00.000Z";
const longChatMessages = 1_201;

function seed(database: OpenBotDatabase) {
  const db = database.connection;
  const thread = db.prepare(
    "INSERT INTO projection_threads (thread_id, agent_id, title, created_at, updated_at, last_event_sequence) VALUES (?, 'agent', ?, ?, ?, 0)",
  );
  const message = db.prepare(
    "INSERT INTO projection_thread_messages (thread_id, message_id, author, status, created_at, ordinal, message_json, last_event_sequence) VALUES (?, ?, 'agent', 'complete', ?, ?, ?, 0)",
  );
  withTransaction(db, () => {
    thread.run("long", "Long chat", createdAt, createdAt);
    thread.run("empty", "Empty chat", createdAt, createdAt);
    message.run("long", "", createdAt, -1, JSON.stringify({ text: "first" }));
    for (let index = 0; index < longChatMessages - 1; index++) {
      const text = index % 50 === 0 ? "x".repeat(120_000) : `Größe 💡 ${"é".repeat(index % 300)}`;
      message.run("long", `m-${String(index).padStart(5, "0")}`, createdAt, index, JSON.stringify({ text }));
    }
  });
}

function expectedSize(database: OpenBotDatabase, threadId: string) {
  const row = databaseRow(
    database.connection
      .prepare(
        "SELECT COUNT(*) AS message_count, COALESCE(SUM(length(CAST(message_json AS BLOB))), 0) AS bytes FROM projection_thread_messages WHERE thread_id = ?",
      )
      .get(threadId),
  );
  assert.ok(row);
  return { messageCount: requiredNumberColumn(row, "message_count"), bytes: requiredNumberColumn(row, "bytes") };
}

let loopTicks = 0;
const sizeReadTicks: number[] = [];

function countSizeReads(connection: DatabaseSync): DatabaseSync {
  const prepare = connection.prepare.bind(connection);
  connection.prepare = (sql: string) => {
    if (sql.includes("octet_length")) sizeReadTicks.push(loopTicks);
    return prepare(sql);
  };
  return connection;
}

async function scanWithLoopTicks(scanner: StorageUsageScanner, conversationId: string) {
  sizeReadTicks.length = 0;
  let longestGapMs = 0;
  let last = performance.now();
  let running = true;
  const tick = () => {
    if (!running) return;
    const now = performance.now();
    longestGapMs = Math.max(longestGapMs, now - last);
    last = now;
    loopTicks += 1;
    setImmediate(tick);
  };
  setImmediate(tick);
  const started = performance.now();
  const scan = await runCauseEffect(scanner.scan({ scope: "conversation", agentId: "agent", conversationId }));
  const scanMs = performance.now() - started;
  running = false;
  return { scan, sizeReads: [...sizeReadTicks], longestGapMs, scanMs };
}

await mkdir(output, { recursive: true });
const root = await mkdtemp(join(output, "run-"));
const database = new OpenBotDatabase(root);
try {
  await runCauseEffect(database.initialize());
  seed(database);
  const connection = countSizeReads(database.connection);
  const scanner = new StorageUsageScanner({
    roots: { database: database.path, downloads: root, caches: [], logs: [], runtimes: null, data: root },
    database: () => connection,
    mailbox: { listStoredFiles: () => [], deleteStoredFile: () => Effect.die("unused") },
    agents: () => [],
  });

  const long = await scanWithLoopTicks(scanner, "long");
  const longRow = long.scan.usage.conversations[0];
  const longExpected = expectedSize(database, "long");
  assert.equal(longExpected.messageCount, longChatMessages);
  assert.deepEqual({ messageCount: longRow?.messageCount, bytes: longRow?.bytes }, longExpected);
  assert.ok(long.sizeReads.length >= 3, `one long chat was measured in ${long.sizeReads.length} reads`);
  for (let index = 1; index < long.sizeReads.length; index++)
    assert.ok(
      (long.sizeReads[index] ?? 0) > (long.sizeReads[index - 1] ?? 0),
      "the event loop must run between two size reads of one chat",
    );

  const empty = await scanWithLoopTicks(scanner, "empty");
  const emptyRow = empty.scan.usage.conversations[0];
  assert.deepEqual({ messageCount: emptyRow?.messageCount, bytes: emptyRow?.bytes }, { messageCount: 0, bytes: 0 });

  const report = {
    longChat: {
      ...longExpected,
      sizeReads: long.sizeReads.length,
      longestLoopGapMs: long.longestGapMs,
      scanMs: long.scanMs,
    },
    emptyChat: { messageCount: 0, bytes: 0 },
  };
  await writeFile(join(output, "report.json"), JSON.stringify(report, null, 2));
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
} finally {
  database.close();
  await rm(root, { recursive: true, force: true });
}
