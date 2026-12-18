// @vitest-environment node

import type { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { runMessageSearch } from "./database/conversation-message-search";
import { indexPendingMessageSearchBatch } from "./database/message-search-indexer";
import {
  buildDatabaseAtVersion,
  healthProblems,
  latestAppliedVersion,
  openHarnessDatabase,
  query,
  readTableRows,
  releasedDatabaseCases,
  seedEveryTable,
} from "./migration-harness";
import { LATEST_SCHEMA_VERSION, migrateOpenBotDatabase, NewerDatabaseError } from "./openbot-database-schema";

const VERSION = 84;
const PENDING = "thread_message_search_pending";
const THREAD = "thread-search-fixture";
const SOURCES = new Set([VERSION - 1]);
for (const released of releasedDatabaseCases()) {
  const version = released.migrations.at(-1);
  if (version && version >= 18 && version < VERSION) SOURCES.add(version);
}

const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
});

function open(version: number): DatabaseSync {
  const db = openHarnessDatabase();
  databases.push(db);
  buildDatabaseAtVersion(db, version);
  seedEveryTable(db);
  migrateOpenBotDatabase(db, { throughVersion: VERSION - 1 });
  db.prepare(`INSERT INTO projection_threads
    (thread_id, agent_id, title, active_turn_id, created_at, updated_at, last_event_sequence)
    VALUES (?, 'search-agent', 'Search', NULL, '2026-01-01', '2026-01-01', 1)`).run(THREAD);
  addMessage(db, "message-before", "completed", "an older quokka note");
  return db;
}

function upgraded(): DatabaseSync {
  const db = open(VERSION - 1);
  migrateOpenBotDatabase(db, { throughVersion: VERSION });
  return db;
}

function addMessage(db: DatabaseSync, messageId: string, status: string, text: string): void {
  const createdAt = "2026-01-01T09:00:00.000Z";
  db.prepare(`INSERT INTO projection_thread_messages
    (thread_id, message_id, turn_id, author, status, item_type, created_at, ordinal, message_json, last_event_sequence)
    VALUES (?, ?, NULL, 'assistant', ?, NULL, ?, 0, ?, 1)`).run(
    THREAD,
    messageId,
    status,
    createdAt,
    JSON.stringify({ id: messageId, author: "assistant", status, text, createdAt }),
  );
}

function setMessage(db: DatabaseSync, messageId: string, status: string, text: string): void {
  db.prepare(
    `UPDATE projection_thread_messages SET status = ?1, message_json = json_set(message_json, '$.status', ?1, '$.text', ?2)
     WHERE thread_id = ?3 AND message_id = ?4`,
  ).run(status, text, THREAD, messageId);
}

function found(db: DatabaseSync, term: string): readonly string[] {
  const page = runMessageSearch(db, {
    normalized: term,
    agentId: "search-agent",
    limit: 20,
    offset: 0,
    includeSideThreads: false,
    excludedAgentIds: [],
    useIndex: true,
  });
  return page.results.map((result) => result.message.id).sort();
}

function indexed(db: DatabaseSync, term: string): readonly string[] {
  return query(
    db,
    `SELECT fts_map.message_id FROM thread_message_search
     JOIN thread_message_search_map fts_map ON fts_map.search_rowid = thread_message_search.rowid
     WHERE thread_message_search.text MATCH ? ORDER BY fts_map.message_id`,
    `"${term}"`,
  ).map((row) => String(row.message_id));
}

function pending(db: DatabaseSync): readonly string[] {
  return query(db, `SELECT message_id FROM ${PENDING} ORDER BY message_id`).map((row) => String(row.message_id));
}

function indexAll(db: DatabaseSync): void {
  while (indexPendingMessageSearchBatch(db).more);
}

function triggers(db: DatabaseSync): readonly string[] {
  return query(
    db,
    "SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name LIKE 'thread_message_search_%' ORDER BY name",
  ).map((row) => String(row.sql));
}

function withoutPending(rows: ReturnType<typeof readTableRows>): ReturnType<typeof readTableRows> {
  const copy = new Map(rows);
  copy.delete(PENDING);
  return copy;
}

function expectHealthy(db: DatabaseSync): void {
  expect(latestAppliedVersion(db)).toBe(VERSION);
  expect(query(db, "PRAGMA foreign_keys")).toEqual([{ foreign_keys: 1 }]);
  expect(healthProblems(db)).toEqual([]);
}

describe("deferred message search migration", () => {
  it.each([...SOURCES])("keeps all data and the search index from schema %i", (version) => {
    const db = open(version);
    const before = readTableRows(db);
    const triggersBefore = triggers(db);
    migrateOpenBotDatabase(db, { throughVersion: VERSION });
    expect(withoutPending(readTableRows(db))).toEqual(before);
    expect(pending(db)).toEqual([]);
    expect(triggers(db)).not.toEqual(triggersBefore);
    expect(indexed(db, "quokka")).toEqual(["message-before"]);
    expect(found(db, "quokka")).toEqual(["message-before"]);
    expectHealthy(db);
  });

  it("queues a new message, finds it before and after the index update, and empties the queue", () => {
    const db = upgraded();
    addMessage(db, "message-new", "completed", "a fresh wombat reply");
    expect(pending(db)).toEqual(["message-new"]);
    expect(indexed(db, "wombat")).toEqual([]);
    expect(found(db, "wombat")).toEqual(["message-new"]);
    indexAll(db);
    expect(pending(db)).toEqual([]);
    expect(indexed(db, "wombat")).toEqual(["message-new"]);
    expect(found(db, "wombat")).toEqual(["message-new"]);
    expectHealthy(db);
  });

  it("does not index or find a streaming message until it completes", () => {
    const db = upgraded();
    addMessage(db, "message-stream", "streaming", "a partial platypus");
    expect(found(db, "platypus")).toEqual([]);
    indexAll(db);
    expect(pending(db)).toEqual([]);
    expect(indexed(db, "platypus")).toEqual([]);
    setMessage(db, "message-stream", "streaming", "a longer partial platypus");
    expect(pending(db)).toEqual([]);
    setMessage(db, "message-stream", "completed", "the whole platypus answer");
    expect(pending(db)).toEqual(["message-stream"]);
    expect(found(db, "platypus")).toEqual(["message-stream"]);
    indexAll(db);
    expect(indexed(db, "platypus")).toEqual(["message-stream"]);
    expectHealthy(db);
  });

  it("replaces the indexed text when a message changes", () => {
    const db = upgraded();
    setMessage(db, "message-before", "completed", "now a numbat note");
    expect(pending(db)).toEqual(["message-before"]);
    expect(found(db, "quokka")).toEqual([]);
    expect(found(db, "numbat")).toEqual(["message-before"]);
    indexAll(db);
    expect(indexed(db, "quokka")).toEqual([]);
    expect(indexed(db, "numbat")).toEqual(["message-before"]);
    expectHealthy(db);
  });

  it("removes the queue entry and the index row of a deleted message", () => {
    const db = upgraded();
    addMessage(db, "message-gone", "completed", "a short echidna note");
    db.prepare("DELETE FROM projection_thread_messages WHERE thread_id = ? AND message_id IN (?, ?)").run(
      THREAD,
      "message-gone",
      "message-before",
    );
    expect(pending(db)).toEqual([]);
    expect(indexed(db, "quokka")).toEqual([]);
    indexAll(db);
    expect(indexed(db, "echidna")).toEqual([]);
    expectHealthy(db);
  });

  it("indexes a queue entry once when the message changes many times", () => {
    const db = upgraded();
    addMessage(db, "message-busy", "completed", "first koala");
    for (const word of ["second", "third", "fourth"]) setMessage(db, "message-busy", "completed", `${word} koala`);
    expect(pending(db)).toEqual(["message-busy"]);
    indexAll(db);
    expect(query(db, "SELECT COUNT(*) AS n FROM thread_message_search_map WHERE message_id = 'message-busy'")).toEqual([
      { n: 1 },
    ]);
    expect(found(db, "fourth")).toEqual(["message-busy"]);
    expect(found(db, "third")).toEqual([]);
    expectHealthy(db);
  });

  it("rolls back the queue and the triggers if the marker fails and permits a retry", () => {
    const db = open(VERSION - 1);
    const before = readTableRows(db);
    const triggersBefore = triggers(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=${VERSION}
      BEGIN SELECT RAISE(ABORT, 'fixture failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow(`migration to version ${VERSION} failed`);
    expect(latestAppliedVersion(db)).toBe(VERSION - 1);
    expect(query(db, "SELECT name FROM sqlite_master WHERE name = ?", PENDING)).toEqual([]);
    expect(triggers(db)).toEqual(triggersBefore);
    expect(readTableRows(db)).toEqual(before);
    db.exec("DROP TRIGGER fail_marker");
    migrateOpenBotDatabase(db, { throughVersion: VERSION });
    expect(withoutPending(readTableRows(db))).toEqual(before);
    addMessage(db, "message-after-retry", "completed", "a retry dingo");
    expect(pending(db)).toEqual(["message-after-retry"]);
    expectHealthy(db);
  });

  it("refuses a downgrade and an incomplete history before it changes the database", () => {
    const db = open(VERSION - 1);
    const before = readTableRows(db);
    db.prepare("INSERT INTO schema_migrations VALUES (?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow(NewerDatabaseError);
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(LATEST_SCHEMA_VERSION + 1);
    db.exec("DELETE FROM schema_migrations WHERE version = 20");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 20");
    expect(readTableRows(db)).toEqual(before);
    expect(query(db, "SELECT name FROM sqlite_master WHERE name = ?", PENDING)).toEqual([]);
  });

  it("keeps the queue and the data when it runs again", () => {
    const db = upgraded();
    addMessage(db, "message-queued", "completed", "a queued bilby");
    const before = readTableRows(db);
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(VERSION);
    migrateOpenBotDatabase(db, { throughVersion: VERSION });
    expect(readTableRows(db)).toEqual(before);
    expect(pending(db)).toEqual(["message-queued"]);
    expectHealthy(db);
  });
});
