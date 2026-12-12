// @vitest-environment node
import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import {
  agentThreadFileHistory,
  saveThreadFileHistory,
  THREAD_FILE_HISTORY_THREAD_LIMIT,
} from "./database/thread-file-history";
import { LATEST_SCHEMA_VERSION, migrateOpenBotDatabase, NewerDatabaseError } from "./openbot-database-schema";

const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
});

const VERSION = 78;
const NOW = "2026-12-12T10:00:00.000Z";

function databaseAt(version: number): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  databases.push(db);
  db.exec("CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)");
  migrateUpTo(db, version);
  return db;
}

function migrateUpTo(db: DatabaseSync, version: number): void {
  db.exec(`CREATE TEMP TRIGGER stop_at_version BEFORE INSERT ON schema_migrations WHEN new.version > ${version}
    BEGIN SELECT RAISE(ABORT, 'fixture stop'); END;`);
  expect(() => migrateOpenBotDatabase(db)).toThrow(`migration to version ${version + 1} failed`);
  db.exec("DROP TRIGGER stop_at_version");
}

function migrateToHistoryTable(db: DatabaseSync): void {
  if (LATEST_SCHEMA_VERSION > VERSION) migrateUpTo(db, VERSION);
  else migrateOpenBotDatabase(db);
}

function seed(db: DatabaseSync, version: number): void {
  db.prepare(`INSERT INTO projection_agent_memories
    (memory_id, agent_id, text, normalized_text, origin, source_turn_id, created_at, updated_at, last_event_sequence)
    VALUES ('memory-1', 'chief', 'Bill Acme 界"\\', 'bill acme 界"\\', 'manual', NULL, '2026-01-01', '2026-01-01', 2)`).run();
  if (version < 29) return;
  db.prepare(`INSERT INTO projection_threads
    (thread_id, agent_id, title, active_turn_id, created_at, updated_at, last_event_sequence)
    VALUES ('thread-1', 'chief', 'Chief', NULL, ?, ?, 1)`).run(NOW, NOW);
}

type Contents = Record<string, Record<string, SQLOutputValue>[]>;

function contents(db: DatabaseSync): Contents {
  const tables = db
    .prepare(
      `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'
       AND name <> 'schema_migrations' AND name NOT LIKE 'agent_memory_search%' AND name NOT LIKE 'thread_message_search%' ORDER BY name`,
    )
    .all()
    .map((row) => String(row.name));
  return Object.fromEntries(tables.map((table) => [table, db.prepare(`SELECT * FROM "${table}"`).all()]));
}

function schema(db: DatabaseSync) {
  return db
    .prepare("SELECT type, name, sql FROM sqlite_master WHERE tbl_name <> 'thread_file_history' ORDER BY type, name")
    .all();
}

function historyObjects(db: DatabaseSync) {
  return db.prepare("SELECT type, name FROM sqlite_master WHERE tbl_name = 'thread_file_history' ORDER BY name").all();
}

function expectHealthy(db: DatabaseSync, version = VERSION): void {
  expect(db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get()).toEqual({ version });
  expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
  expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  expect(db.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
}

const HISTORY_OBJECTS = [
  { type: "index", name: "sqlite_autoindex_thread_file_history_1" },
  { type: "table", name: "thread_file_history" },
  { type: "index", name: "thread_file_history_agent" },
];

describe("thread file history migration", () => {
  it.each(Array.from({ length: VERSION - 8 }, (_, index) => index + 8))(
    "preserves every row and the schema from released schema %i",
    (version) => {
      const db = databaseAt(version);
      seed(db, version);
      if (version < VERSION - 1) migrateUpTo(db, VERSION - 1);
      const before = contents(db);
      const schemaBefore = schema(db);
      migrateToHistoryTable(db);
      expect(contents(db)).toEqual({ ...before, thread_file_history: [] });
      expect(schema(db)).toEqual(schemaBefore);
      expect(historyObjects(db)).toEqual(HISTORY_OBJECTS);
      expectHealthy(db);
    },
  );

  it("rolls back the table and the marker after a late failure, then retries", () => {
    const db = databaseAt(VERSION - 1);
    seed(db, VERSION - 1);
    const before = contents(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=${VERSION}
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow(`migration to version ${VERSION} failed`);
    expect(contents(db)).toEqual(before);
    expect(historyObjects(db)).toEqual([]);
    expect(db.prepare("SELECT version FROM schema_migrations WHERE version=?").all(VERSION)).toEqual([]);
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    db.exec("DROP TRIGGER fail_marker");
    migrateToHistoryTable(db);
    expect(contents(db)).toEqual({ ...before, thread_file_history: [] });
    expectHealthy(db);
  });

  it("rejects newer and incomplete migration histories before it adds the table", () => {
    const db = databaseAt(VERSION - 1);
    seed(db, VERSION - 1);
    const before = contents(db);
    db.prepare("INSERT INTO schema_migrations VALUES(?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow(NewerDatabaseError);
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(LATEST_SCHEMA_VERSION + 1);
    db.exec("DELETE FROM schema_migrations WHERE version=20");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 20");
    expect(contents(db)).toEqual(before);
    expect(historyObjects(db)).toEqual([]);
  });

  it("keeps the saved file history of a chat after the database opens again", () => {
    const db = databaseAt(VERSION - 1);
    seed(db, VERSION - 1);
    migrateToHistoryTable(db);
    const paths = ["C:\\Users\\Ola\\game\\terrain_preview.py", '/home/ola/game/界 "q".py'];
    saveThreadFileHistory(db, { threadId: "thread-1", agentId: "chief", paths, folders: ["/home/ola/game"] }, NOW);
    saveThreadFileHistory(db, { threadId: "thread-2", agentId: "other", paths: ["/tmp/a.py"], folders: [] }, NOW);
    migrateOpenBotDatabase(db);
    expect(agentThreadFileHistory(db, "chief")).toEqual([
      { threadId: "thread-1", agentId: "chief", paths, folders: ["/home/ola/game"] },
    ]);
    expectHealthy(db, LATEST_SCHEMA_VERSION);
  });

  it("keeps only the newest chats of an agent", () => {
    const db = new DatabaseSync(":memory:");
    databases.push(db);
    migrateOpenBotDatabase(db);
    const savedAt = (index: number) => new Date(Date.parse(NOW) + index * 1000).toISOString();
    for (let index = 0; index < THREAD_FILE_HISTORY_THREAD_LIMIT + 2; index += 1) {
      saveThreadFileHistory(
        db,
        { threadId: `thread-${index}`, agentId: "chief", paths: [`/tmp/${index}.py`], folders: [] },
        savedAt(index),
      );
    }
    saveThreadFileHistory(db, { threadId: "other-thread", agentId: "other", paths: ["/tmp/a.py"], folders: [] }, NOW);
    const kept = agentThreadFileHistory(db, "chief").map((history) => history.threadId);
    expect(kept).toHaveLength(THREAD_FILE_HISTORY_THREAD_LIMIT);
    expect(kept[0]).toBe("thread-2");
    expect(kept.at(-1)).toBe(`thread-${THREAD_FILE_HISTORY_THREAD_LIMIT + 1}`);
    expect(agentThreadFileHistory(db, "other").map((history) => history.threadId)).toEqual(["other-thread"]);
  });

  it("adds the empty table to a new database", () => {
    const db = new DatabaseSync(":memory:");
    databases.push(db);
    migrateOpenBotDatabase(db);
    expect(historyObjects(db)).toEqual(HISTORY_OBJECTS);
    expect(db.prepare("SELECT * FROM thread_file_history").all()).toEqual([]);
    expectHealthy(db, LATEST_SCHEMA_VERSION);
  });
});
