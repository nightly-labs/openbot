// @vitest-environment node
import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import { migration as concurrencyMigration } from "./migrations/0080-workflow-concurrency";
import { LATEST_SCHEMA_VERSION, migrateOpenBotDatabase, NewerDatabaseError } from "./openbot-database-schema";

const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
  vi.doUnmock("./migrations/registry");
  vi.resetModules();
});

const SOURCES = [46, 68, 75, 79];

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

function migrateToConcurrency(db: DatabaseSync): void {
  if (LATEST_SCHEMA_VERSION > concurrencyMigration.version) migrateUpTo(db, concurrencyMigration.version);
  else migrateOpenBotDatabase(db);
}

function seed(db: DatabaseSync): void {
  db.exec(`
    INSERT INTO workflows (workflow_id, title, graph_revision, created_at, updated_at)
      VALUES ('workflow-1', 'Order triage', 2, '2026-04-01', '2026-04-02'),
             ('workflow-2', 'Weekly report', 0, '2026-04-03', '2026-04-03');
  `);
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

function columns(db: DatabaseSync): string[] {
  return db
    .prepare("PRAGMA table_info(workflows)")
    .all()
    .map((column) => String(column.name));
}

function expectHealthy(db: DatabaseSync, version = concurrencyMigration.version): void {
  expect(db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get()).toEqual({ version });
  expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
  expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  expect(db.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
}

describe("workflow concurrency migration", () => {
  it.each(SOURCES)("preserves rows from schema %i and defaults workflows to skip with limit 3", (version) => {
    const db = databaseAt(version);
    seed(db);
    if (version < 79) migrateUpTo(db, 79);
    const before = contents(db);
    migrateToConcurrency(db);
    expect(contents(db)).toEqual({
      ...before,
      workflows: (before.workflows ?? []).map((row) => ({
        ...row,
        concurrency_mode: "skip",
        concurrency_limit: 3,
      })),
      workflow_trigger_queue: [],
    });
    expectHealthy(db);
  });

  it("rolls back cleanly after a late failure and succeeds on retry", () => {
    const db = databaseAt(79);
    seed(db);
    const before = contents(db);
    const columnsBefore = columns(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=80
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 80 failed");
    expect(contents(db)).toEqual(before);
    expect(columns(db)).toEqual(columnsBefore);
    db.exec("DROP TRIGGER fail_marker");
    migrateToConcurrency(db);
    expectHealthy(db);
  });

  it("keeps pre-added columns and values if a dev build applied them before the marker", () => {
    const db = databaseAt(79);
    seed(db);
    db.exec(
      "ALTER TABLE workflows ADD COLUMN concurrency_mode TEXT NOT NULL DEFAULT 'skip' CHECK (concurrency_mode IN ('skip', 'queue', 'parallel'))",
    );
    db.exec(
      "ALTER TABLE workflows ADD COLUMN concurrency_limit INTEGER NOT NULL DEFAULT 3 CHECK (concurrency_limit BETWEEN 2 AND 10)",
    );
    db.exec("UPDATE workflows SET concurrency_mode='parallel', concurrency_limit=5 WHERE workflow_id='workflow-1'");
    migrateToConcurrency(db);
    expect(
      db.prepare("SELECT workflow_id, concurrency_mode, concurrency_limit FROM workflows ORDER BY workflow_id").all(),
    ).toEqual([
      { workflow_id: "workflow-1", concurrency_mode: "parallel", concurrency_limit: 5 },
      { workflow_id: "workflow-2", concurrency_mode: "skip", concurrency_limit: 3 },
    ]);
    expectHealthy(db);
  });

  it("enforces mode and limit check constraints and cascades queue rows on workflow delete", () => {
    const db = new DatabaseSync(":memory:");
    databases.push(db);
    migrateOpenBotDatabase(db);
    seed(db);
    expect(() => db.exec("UPDATE workflows SET concurrency_mode='invalid' WHERE workflow_id='workflow-1'")).toThrow(
      /CHECK constraint failed/u,
    );
    expect(() => db.exec("UPDATE workflows SET concurrency_limit=1 WHERE workflow_id='workflow-1'")).toThrow(
      /CHECK constraint failed/u,
    );
    expect(() => db.exec("UPDATE workflows SET concurrency_limit=11 WHERE workflow_id='workflow-1'")).toThrow(
      /CHECK constraint failed/u,
    );
    db.exec(`
      INSERT INTO workflow_trigger_queue (queue_id, workflow_id, node_id, source, item, dedup_key, payload, received_at)
        VALUES ('q-1', 'workflow-1', 'trigger', 'webhook', 'Order #1', 'd-1', '{}', '2026-04-04T00:00:00.000Z');
    `);
    db.exec("DELETE FROM workflows WHERE workflow_id='workflow-1'");
    expect(db.prepare("SELECT COUNT(*) AS count FROM workflow_trigger_queue").get()).toEqual({ count: 0 });
    expectHealthy(db, LATEST_SCHEMA_VERSION);
  });

  it("rejects newer schema versions", () => {
    const db = databaseAt(79);
    db.prepare("INSERT INTO schema_migrations VALUES(?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow(NewerDatabaseError);
  });
});
