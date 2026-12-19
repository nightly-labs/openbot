// @vitest-environment node
import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { LATEST_SCHEMA_VERSION, migrateOpenBotDatabase } from "./openbot-database-schema";

const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
});

const SOURCES = Array.from({ length: 30 }, (_, index) => index + 47);

function databaseAt(version: number): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  databases.push(db);
  db.exec(`CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);
    CREATE TEMP TRIGGER stop_at_version BEFORE INSERT ON schema_migrations WHEN new.version > ${version}
    BEGIN SELECT RAISE(ABORT, 'fixture stop'); END;`);
  expect(() => migrateOpenBotDatabase(db)).toThrow(`migration to version ${version + 1} failed`);
  db.exec("DROP TRIGGER stop_at_version");
  return db;
}

function insertConversation(db: DatabaseSync, threadId: string, agentId: string, title: string, stamp: string): void {
  db.prepare(
    `INSERT INTO projection_threads (thread_id, agent_id, title, active_turn_id, created_at, updated_at,
       last_event_sequence) VALUES (?, ?, ?, NULL, ?, ?, 1)`,
  ).run(threadId, agentId, title, stamp, stamp);
}

function seed(db: DatabaseSync, version: number): void {
  insertConversation(db, "openbot-thread-chief", "chief", 'Chief 界"\\', "2026-10-01T07:00:00.000Z");
  insertConversation(db, "openbot-thread-open", "chief", "Billing export", "2026-10-01T08:00:00.000Z");
  insertConversation(db, "openbot-thread-closed", "chief", "Release notes", "2026-10-01T09:00:00.000Z");
  db.exec(`INSERT INTO projection_agent_threads
    (thread_id, agent_id, legacy_task_id, origin, title, title_source, outcome, error, created_at, updated_at,
     archived_at, last_event_sequence)
    VALUES ('openbot-thread-open', 'chief', NULL, 'user', 'Billing export 界"\\', 'user', NULL, NULL,
        '2026-10-01T08:00:00.000Z', '2026-10-02T08:00:00.000Z', NULL, 4),
      ('openbot-thread-closed', 'chief', 'agent-task-closed', 'agent', 'Release notes', 'agent', 'failed',
        'Provider said no', '2026-10-01T09:00:00.000Z', '2026-10-02T09:00:00.000Z', '2026-10-03T09:00:00.000Z', 7)`);
  if (version < 54) return;
  insertConversation(db, "openbot-thread-routine", "chief", "Daily report", "2026-10-01T10:00:00.000Z");
  db.exec(`INSERT INTO projection_agent_threads
    (thread_id, agent_id, legacy_task_id, origin, title, title_source, outcome, error, created_at, updated_at,
     archived_at, last_event_sequence, routine_id)
    VALUES ('openbot-thread-routine', 'chief', NULL, 'agent', 'Daily report', 'agent', NULL, NULL,
        '2026-10-01T10:00:00.000Z', '2026-10-01T10:00:00.000Z', NULL, 2, 'routine-daily')`);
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

function expectThreadsKept(before: Contents, after: Contents): void {
  expect(after.projection_agent_threads).toEqual(
    (before.projection_agent_threads ?? []).map((row) => ({
      branch_source_thread_id: null,
      branch_source_message_id: null,
      branch_through_message_id: null,
      routine_id: null,
      ...row,
      workflow_id: null,
    })),
  );
  expect(after.projection_threads).toEqual(before.projection_threads);
}

function threadColumns(db: DatabaseSync): string[] {
  return db
    .prepare("PRAGMA table_info(projection_agent_threads)")
    .all()
    .map((column) => String(column.name));
}

function workflowIndex(db: DatabaseSync): SQLOutputValue | undefined {
  return db.prepare("SELECT sql FROM sqlite_master WHERE type='index' AND name='agent_threads_workflow'").get()?.sql;
}

function expectHealthy(db: DatabaseSync): void {
  expect(db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get()).toEqual({
    version: LATEST_SCHEMA_VERSION,
  });
  expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
  expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  expect(db.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
}

function insertWorkflowThread(db: DatabaseSync, threadId: string, agentId: string, workflowId: string): void {
  insertConversation(db, threadId, agentId, "Lead form", "2026-12-01T08:00:00.000Z");
  db.prepare(
    `INSERT INTO projection_agent_threads
      (thread_id, agent_id, legacy_task_id, origin, title, title_source, outcome, error, created_at, updated_at,
       archived_at, last_event_sequence, workflow_id)
      VALUES (?, ?, NULL, 'user', 'Lead form', 'user', NULL, NULL, '2026-12-01T08:00:00.000Z',
        '2026-12-01T08:00:00.000Z', NULL, 1, ?)`,
  ).run(threadId, agentId, workflowId);
}

describe("agent thread workflow migration", () => {
  for (const source of SOURCES) {
    it(`keeps every row from released schema ${source}, and no old thread belongs to a workflow`, () => {
      const db = databaseAt(source);
      seed(db, source);
      const before = contents(db);
      migrateOpenBotDatabase(db);
      expectThreadsKept(before, contents(db));
      expect(threadColumns(db).at(-1)).toBe("workflow_id");
      expect(workflowIndex(db)).toContain("WHERE workflow_id IS NOT NULL");
      expectHealthy(db);
    });
  }

  it("keeps every other table unchanged from released schema 76", () => {
    const db = databaseAt(76);
    seed(db, 76);
    const before = contents(db);
    migrateOpenBotDatabase(db);
    const after = contents(db);
    for (const [table, rows] of Object.entries(before)) {
      if (table !== "projection_agent_threads") expect(after[table], table).toEqual(rows);
    }
    const addedTables = [
      "thread_file_history",
      "workflow_trigger_queue",
      "proactive_follow_ups",
      "proactive_assistance",
      "proactive_assistance_accounts",
    ];
    expect(Object.keys(after).filter((table) => !addedTables.includes(table))).toEqual(Object.keys(before));
    for (const table of addedTables) expect(after[table], table).toEqual([]);
    expectThreadsKept(before, after);
  });

  it("rolls back the column, the index and the marker after a late failure, then retries", () => {
    const db = databaseAt(76);
    seed(db, 76);
    const before = contents(db);
    const columnsBefore = threadColumns(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=77
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 77 failed");
    expect(contents(db)).toEqual(before);
    expect(threadColumns(db)).toEqual(columnsBefore);
    expect(workflowIndex(db)).toBeUndefined();
    expect(db.prepare("SELECT version FROM schema_migrations WHERE version=77").all()).toEqual([]);
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    db.exec("DROP TRIGGER fail_marker");
    migrateOpenBotDatabase(db);
    expectThreadsKept(before, contents(db));
    expectHealthy(db);
  });

  it("keeps a column and its value that a development build added before the marker", () => {
    const db = databaseAt(76);
    seed(db, 76);
    db.exec("ALTER TABLE projection_agent_threads ADD COLUMN workflow_id TEXT");
    db.exec("UPDATE projection_agent_threads SET workflow_id='workflow-leads' WHERE thread_id='openbot-thread-open'");
    migrateOpenBotDatabase(db);
    expect(threadColumns(db).filter((name) => name === "workflow_id")).toEqual(["workflow_id"]);
    expect(db.prepare("SELECT thread_id, workflow_id FROM projection_agent_threads ORDER BY thread_id").all()).toEqual([
      { thread_id: "openbot-thread-closed", workflow_id: null },
      { thread_id: "openbot-thread-open", workflow_id: "workflow-leads" },
      { thread_id: "openbot-thread-routine", workflow_id: null },
    ]);
    expect(workflowIndex(db)).toContain("WHERE workflow_id IS NOT NULL");
    expectHealthy(db);
  });

  it("rejects newer and incomplete migration histories before it adds the column", () => {
    const db = databaseAt(76);
    seed(db, 76);
    const before = contents(db);
    const columnsBefore = threadColumns(db);
    db.prepare("INSERT INTO schema_migrations VALUES (?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow("newer than this application supports");
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(LATEST_SCHEMA_VERSION + 1);
    db.exec("DELETE FROM schema_migrations WHERE version = 54");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 54");
    expect(contents(db)).toEqual(before);
    expect(threadColumns(db)).toEqual(columnsBefore);
    expect(workflowIndex(db)).toBeUndefined();
  });

  it("refuses to open a version 77 database in an older application", () => {
    const db = databaseAt(76);
    seed(db, 76);
    migrateOpenBotDatabase(db);
    const after = contents(db);
    db.prepare("INSERT INTO schema_migrations VALUES (?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow("newer than this application supports");
    expect(contents(db)).toEqual(after);
  });

  it("gives an agent one thread per workflow, also when it is archived, and keeps other agents apart", () => {
    const db = databaseAt(76);
    seed(db, 76);
    migrateOpenBotDatabase(db);
    insertWorkflowThread(db, "openbot-thread-workflow", "openbot-workflow-builder", "workflow-leads");
    db.exec("UPDATE projection_agent_threads SET archived_at='2026-12-02T08:00:00.000Z' WHERE workflow_id IS NOT NULL");
    expect(() =>
      insertWorkflowThread(db, "openbot-thread-workflow-2", "openbot-workflow-builder", "workflow-leads"),
    ).toThrow("UNIQUE constraint failed");
    insertWorkflowThread(db, "openbot-thread-workflow-3", "openbot-workflow-builder", "workflow-invoices");
    insertWorkflowThread(db, "openbot-thread-workflow-4", "chief", "workflow-leads");
    expect(
      db.prepare("SELECT COUNT(*) AS count FROM projection_agent_threads WHERE workflow_id IS NULL").get(),
    ).toEqual({ count: 3 });
    db.exec("DELETE FROM projection_threads WHERE thread_id='openbot-thread-workflow'");
    insertWorkflowThread(db, "openbot-thread-workflow-5", "openbot-workflow-builder", "workflow-leads");
    expectHealthy(db);
  });
});
