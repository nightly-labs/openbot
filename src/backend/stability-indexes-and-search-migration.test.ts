// @vitest-environment node
import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HARNESS_APPLIED_AT, healthProblems, releasedDatabaseCases } from "./migration-harness";
import { migration as stabilitySearchMigration } from "./migrations/0073-stability-indexes-and-search";
import type * as Registry from "./migrations/registry";
import { LATEST_SCHEMA_VERSION, migrateOpenBotDatabase, NewerDatabaseError } from "./openbot-database-schema";

const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
  vi.doUnmock("./migrations/registry");
  vi.resetModules();
});

const PREVIOUS = stabilitySearchMigration.version - 1;
const SOURCES = [8, 17, 18, 39, 40, 41, 66, 67, 71, PREVIOUS];
const EXPECTED_INDEXES = [
  "projection_deliveries_message",
  "projection_deliveries_recipient",
  "projection_thread_summaries_thread",
  "projection_turns_provider_session",
  "projection_turns_running",
  "projection_turns_thread",
];
const EXPECTED_TRIGGERS = [
  "thread_message_search_delete",
  "thread_message_search_insert",
  "thread_message_search_update",
];

function databaseAt(version: number): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  databases.push(db);
  db.exec("PRAGMA foreign_keys = ON");
  db.exec("CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)");
  migrateUpTo(db, version);
  return db;
}

function migrateUpTo(db: DatabaseSync, version: number): void {
  db.exec(`CREATE TEMP TRIGGER stop_at_version BEFORE INSERT ON schema_migrations WHEN new.version > ${version}
    BEGIN SELECT RAISE(ABORT, 'fixture stop'); END;`);
  expect(() => migrateOpenBotDatabase(db, { appliedAt: HARNESS_APPLIED_AT })).toThrow(
    `migration to version ${version + 1} failed`,
  );
  db.exec("DROP TRIGGER stop_at_version");
}

function migrateToStabilitySearch(db: DatabaseSync): void {
  if (LATEST_SCHEMA_VERSION > stabilitySearchMigration.version) {
    migrateUpTo(db, stabilitySearchMigration.version);
  } else {
    migrateOpenBotDatabase(db, { appliedAt: HARNESS_APPLIED_AT });
  }
}

function seedThreadMessages(db: DatabaseSync): void {
  db.prepare(
    `INSERT INTO projection_threads (thread_id, agent_id, title, active_turn_id, created_at, updated_at, last_event_sequence)
     VALUES ('thread-1', 'agent-1', 'Main 界', NULL, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', 1)`,
  ).run();
  db.prepare(
    `INSERT INTO projection_thread_messages
       (thread_id, message_id, turn_id, author, status, item_type, created_at, ordinal, message_json, last_event_sequence)
     VALUES ('thread-1', 'msg-existing', 'turn-1', 'assistant', 'completed', NULL, '2026-01-01T00:00:01.000Z', 1, ?, 1)`,
  ).run(
    JSON.stringify({
      id: "msg-existing",
      turnId: "turn-1",
      author: "assistant",
      text: "Quantum entanglement explained clearly",
      createdAt: "2026-01-01T00:00:01.000Z",
      status: "completed",
    }),
  );
}

type Contents = Record<string, Record<string, SQLOutputValue>[]>;

function contents(db: DatabaseSync): Contents {
  const tables = db
    .prepare(
      `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name <> 'projection_channel_task_contexts' AND name <> 'projection_channel_task_contexts'
       AND name NOT IN ('schema_migrations') AND name NOT LIKE 'agent_memory_search%' AND name NOT LIKE 'thread_message_search%'
       ORDER BY name`,
    )
    .all()
    .map((row) => String(row.name));
  return Object.fromEntries(tables.map((table) => [table, db.prepare(`SELECT * FROM "${table}"`).all()]));
}

function searchObjects(db: DatabaseSync): string[] {
  return db
    .prepare(
      `SELECT type || ' ' || name AS object FROM sqlite_master
       WHERE name LIKE 'thread_message_search%'
          OR name IN (${EXPECTED_INDEXES.map((name) => `'${name}'`).join(", ")})
       ORDER BY 1`,
    )
    .all()
    .map((row) => String(row.object));
}

function expectHealthy(db: DatabaseSync, version = stabilitySearchMigration.version): void {
  expect(db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get()).toEqual({ version });
  expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
  expect(healthProblems(db)).toEqual([]);
}

function verifySearchTriggers(db: DatabaseSync): void {
  db.prepare(
    `INSERT INTO projection_thread_messages
       (thread_id, message_id, turn_id, author, status, item_type, created_at, ordinal, message_json, last_event_sequence)
     VALUES ('thread-1', 'msg-new', 'turn-2', 'assistant', 'completed', NULL, '2026-01-02T00:00:01.000Z', 2, ?, 2)`,
  ).run(
    JSON.stringify({
      id: "msg-new",
      author: "assistant",
      text: "Deploying PostgreSQL cluster safely",
      createdAt: "2026-01-02T00:00:01.000Z",
      status: "completed",
    }),
  );
  expect(db.prepare("SELECT rowid FROM thread_message_search WHERE text MATCH ?").all('"postgresql"')).toHaveLength(1);

  db.prepare(
    `UPDATE projection_thread_messages SET message_json = ? WHERE thread_id = 'thread-1' AND message_id = 'msg-new'`,
  ).run(
    JSON.stringify({
      id: "msg-new",
      author: "assistant",
      text: "Migrated to ClickHouse cluster",
      createdAt: "2026-01-02T00:00:01.000Z",
      status: "completed",
    }),
  );
  expect(db.prepare("SELECT rowid FROM thread_message_search WHERE text MATCH ?").all('"postgresql"')).toHaveLength(0);
  expect(db.prepare("SELECT rowid FROM thread_message_search WHERE text MATCH ?").all('"clickhouse"')).toHaveLength(1);

  db.prepare(
    `INSERT OR REPLACE INTO projection_thread_messages
       (thread_id, message_id, turn_id, author, status, item_type, created_at, ordinal, message_json, last_event_sequence)
     VALUES ('thread-1', 'msg-new', 'turn-2', 'assistant', 'completed', NULL, '2026-01-02T00:00:01.000Z', 2, ?, 3)`,
  ).run(
    JSON.stringify({
      id: "msg-new",
      author: "assistant",
      text: "Replaced with Redis sentinel cluster",
      createdAt: "2026-01-02T00:00:01.000Z",
      status: "completed",
    }),
  );
  expect(db.prepare("SELECT rowid FROM thread_message_search WHERE text MATCH ?").all('"clickhouse"')).toHaveLength(0);
  expect(db.prepare("SELECT rowid FROM thread_message_search WHERE text MATCH ?").all('"sentinel"')).toHaveLength(1);

  db.exec("VACUUM");
  expect(db.prepare("SELECT rowid FROM thread_message_search WHERE text MATCH ?").all('"sentinel"')).toHaveLength(1);

  db.prepare("DELETE FROM projection_thread_messages WHERE thread_id = 'thread-1' AND message_id = 'msg-new'").run();
  expect(db.prepare("SELECT rowid FROM thread_message_search WHERE text MATCH ?").all('"sentinel"')).toHaveLength(0);
  expect(
    db
      .prepare("SELECT search_rowid FROM thread_message_search_map WHERE thread_id = 'thread-1' AND message_id = ?")
      .all("msg-new"),
  ).toEqual([]);
}

function insertMessage(db: DatabaseSync, messageId: string, status: string, text: string, sequence: number): void {
  db.prepare(
    `INSERT OR REPLACE INTO projection_thread_messages
       (thread_id, message_id, turn_id, author, status, item_type, created_at, ordinal, message_json, last_event_sequence)
     VALUES ('thread-1', ?, 'turn-3', 'assistant', ?, NULL, '2026-01-03T00:00:01.000Z', ?, ?, ?)`,
  ).run(messageId, status, sequence, JSON.stringify({ id: messageId, author: "assistant", text, status }), sequence);
}

function updateMessage(db: DatabaseSync, messageId: string, status: string, text: string): void {
  db.prepare(
    `UPDATE projection_thread_messages SET status = ?, message_json = ? WHERE thread_id = 'thread-1' AND message_id = ?`,
  ).run(status, JSON.stringify({ id: messageId, author: "assistant", text, status }), messageId);
}

function searchHits(db: DatabaseSync, word: string): number {
  return db.prepare("SELECT rowid FROM thread_message_search WHERE text MATCH ?").all(`"${word}"`).length;
}

function expectSearchIndexIntact(db: DatabaseSync): void {
  expect(() =>
    db.exec("INSERT INTO thread_message_search(thread_message_search) VALUES ('integrity-check')"),
  ).not.toThrow();
}

function verifyStreamingRowsWaitForTheirEnd(db: DatabaseSync): void {
  insertMessage(db, "msg-streamed", "streaming", "Kubernetes rollout", 10);
  updateMessage(db, "msg-streamed", "streaming", "Kubernetes rollout plan for Grafana");
  expect(searchHits(db, "kubernetes")).toBe(0);
  expect(
    db
      .prepare("SELECT search_rowid FROM thread_message_search_map WHERE thread_id = 'thread-1' AND message_id = ?")
      .all("msg-streamed"),
  ).toHaveLength(1);

  updateMessage(db, "msg-streamed", "completed", "Kubernetes rollout plan for Grafana");
  expect(searchHits(db, "grafana")).toBe(1);

  insertMessage(db, "msg-stopped", "streaming", "Terraform module review", 11);
  db.prepare(
    "UPDATE projection_thread_messages SET status = 'interrupted' WHERE thread_id = 'thread-1' AND message_id = ?",
  ).run("msg-stopped");
  expect(searchHits(db, "terraform")).toBe(1);

  insertMessage(db, "msg-stopped", "streaming", "Ansible playbook draft", 12);
  expect(searchHits(db, "terraform")).toBe(0);
  expect(searchHits(db, "ansible")).toBe(0);
  updateMessage(db, "msg-stopped", "streaming", "Ansible playbook draft, longer");
  expect(searchHits(db, "ansible")).toBe(0);
  updateMessage(db, "msg-stopped", "failed", "Ansible playbook draft, longer");
  expect(searchHits(db, "ansible")).toBe(1);

  insertMessage(db, "msg-dropped", "streaming", "Prometheus alert wording", 13);
  db.prepare("DELETE FROM projection_thread_messages WHERE thread_id = 'thread-1' AND message_id = ?").run(
    "msg-dropped",
  );
  expect(searchHits(db, "prometheus")).toBe(0);
  expectSearchIndexIntact(db);
}

describe("stability indexes and search migration", () => {
  it.each(SOURCES)(
    "creates indexes and contentless FTS5 search from released schema %i without backfilling inline",
    (version) => {
      const db = databaseAt(version);
      seedThreadMessages(db);
      if (version < PREVIOUS) migrateUpTo(db, PREVIOUS);
      const before = contents(db);

      migrateToStabilitySearch(db);

      expect(contents(db)).toEqual(before);
      const indexNames = db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'index'")
        .all()
        .map((row) => String(row.name));
      expect(indexNames).toEqual(expect.arrayContaining(EXPECTED_INDEXES));
      const triggerNames = db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND name LIKE 'thread_message_search%'")
        .all()
        .map((row) => String(row.name))
        .sort();
      expect(triggerNames).toEqual(EXPECTED_TRIGGERS);
      const contentShadowTable = db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'thread_message_search_content'")
        .get();
      expect(contentShadowTable).toBeUndefined();
      expect(db.prepare("SELECT rowid FROM thread_message_search WHERE text MATCH ?").all('"entangle"')).toHaveLength(
        0,
      );
      expectHealthy(db);
    },
  );

  it("matches a fresh database and maintains contentless FTS5 rows across insert, update, replace, vacuum, delete, and streaming", () => {
    const upgraded = databaseAt(PREVIOUS);
    seedThreadMessages(upgraded);
    migrateOpenBotDatabase(upgraded, { appliedAt: HARNESS_APPLIED_AT });

    const created = new DatabaseSync(":memory:");
    databases.push(created);
    created.exec("PRAGMA foreign_keys = ON");
    migrateOpenBotDatabase(created, { appliedAt: HARNESS_APPLIED_AT });
    seedThreadMessages(created);

    for (const db of [upgraded, created]) {
      verifySearchTriggers(db);
      verifyStreamingRowsWaitForTheirEnd(db);
      expectHealthy(db, LATEST_SCHEMA_VERSION);
    }
    expect(searchObjects(created)).toEqual(searchObjects(upgraded));
  });

  it("rolls back indexes, search tables, triggers, and marker after a late failure, then retries", () => {
    const db = databaseAt(PREVIOUS);
    seedThreadMessages(db);
    const before = contents(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=${stabilitySearchMigration.version}
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);

    expect(() => migrateOpenBotDatabase(db, { appliedAt: HARNESS_APPLIED_AT })).toThrow(
      `migration to version ${stabilitySearchMigration.version} failed`,
    );
    expect(contents(db)).toEqual(before);
    expect(searchObjects(db)).toEqual([]);
    expect(
      db.prepare("SELECT version FROM schema_migrations WHERE version = ?").all(stabilitySearchMigration.version),
    ).toEqual([]);
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });

    db.exec("DROP TRIGGER fail_marker");
    migrateToStabilitySearch(db);
    expect(contents(db)).toEqual(before);
    expect(searchObjects(db).length).toBeGreaterThan(0);
    expectHealthy(db);
  });

  it("rolls back when an index name is taken, then retries", () => {
    const db = databaseAt(PREVIOUS);
    seedThreadMessages(db);
    const before = contents(db);
    db.exec("CREATE TABLE projection_turns_thread (conflict TEXT)");

    expect(() => migrateOpenBotDatabase(db, { appliedAt: HARNESS_APPLIED_AT })).toThrow(
      `migration to version ${stabilitySearchMigration.version} failed`,
    );
    expect(
      db.prepare("SELECT version FROM schema_migrations WHERE version = ?").all(stabilitySearchMigration.version),
    ).toEqual([]);
    expect(searchObjects(db)).toEqual(["table projection_turns_thread"]);

    db.exec("DROP TABLE projection_turns_thread");
    expect(contents(db)).toEqual(before);
    migrateToStabilitySearch(db);
    expect(contents(db)).toEqual(before);
    expectHealthy(db);
  });

  it("rejects newer and incomplete migration histories before adding objects", () => {
    const db = databaseAt(PREVIOUS);
    seedThreadMessages(db);
    const before = contents(db);

    db.prepare("INSERT INTO schema_migrations VALUES(?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow(NewerDatabaseError);
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(LATEST_SCHEMA_VERSION + 1);

    db.exec("DELETE FROM schema_migrations WHERE version = 20");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 20");
    expect(contents(db)).toEqual(before);
    expect(searchObjects(db)).toEqual([]);
  });

  it("makes a release before version 73 refuse the upgraded database and keep its rows", async () => {
    const olderNewest = Math.max(
      ...releasedDatabaseCases()
        .filter((release) => !release.migrations.includes(stabilitySearchMigration.version))
        .flatMap((release) => release.migrations),
    );
    expect(stabilitySearchMigration.version).toBeGreaterThan(olderNewest);

    const db = databaseAt(PREVIOUS);
    seedThreadMessages(db);
    migrateOpenBotDatabase(db, { appliedAt: HARNESS_APPLIED_AT });
    const after = contents(db);

    vi.resetModules();
    vi.doMock("./migrations/registry", async (importOriginal) => {
      const registry = await importOriginal<typeof Registry>();
      return { ...registry, MIGRATIONS: registry.MIGRATIONS.filter((entry) => entry.version <= olderNewest) };
    });
    const older = await import("./openbot-database-schema");
    expect(older.LATEST_SCHEMA_VERSION).toBe(olderNewest);
    expect(() => older.migrateOpenBotDatabase(db)).toThrow(older.NewerDatabaseError);
    expect(contents(db)).toEqual(after);
  });
});
