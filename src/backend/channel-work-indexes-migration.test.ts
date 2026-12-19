// @vitest-environment node
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { LATEST_SCHEMA_VERSION, migrateOpenBotDatabase } from "./openbot-database-schema";

const NEW_INDEXES = [
  "attachments_owner_attachment",
  "channel_assignments_state",
  "channel_routine_runs_open",
  "channel_tasks_state",
];
const SEEDED_TABLES = [
  "projection_channels",
  "projection_channel_tasks",
  "projection_channel_assignments",
  "projection_channel_routines",
  "projection_channel_routine_runs",
  "projection_attachments",
];

const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
});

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

function seedChannelWork(db: DatabaseSync): void {
  db.exec(`INSERT INTO projection_channels (channel_id, channel_json) VALUES
      ('channel-a', '{"id":"channel-a","name":"Launch"}'),
      ('channel-b', '{"id":"channel-b","name":"Support"}');
    INSERT INTO projection_channel_tasks (task_id, channel_id, task_json) VALUES
      ('task-1', 'channel-a', '{"id":"task-1","channelId":"channel-a","state":"queued"}'),
      ('task-2', 'channel-a', '{"id":"task-2","channelId":"channel-a","state":"done"}'),
      ('task-3', 'channel-b', '{"id":"task-3","channelId":"channel-b","state":"running"}'),
      ('task-4', 'channel-b', '{"id":"task-4","channelId":"channel-b"}');
    INSERT INTO projection_channel_assignments (assignment_id, channel_id, task_id, delivery_id, assignment_json) VALUES
      ('assignment-1', 'channel-a', 'task-1', 'delivery-1', '{"id":"assignment-1","agentId":"agent-1","state":"queued"}'),
      ('assignment-2', 'channel-a', 'task-2', NULL, '{"id":"assignment-2","agentId":"agent-2","state":"completed"}'),
      ('assignment-3', 'channel-b', 'task-3', 'delivery-3', '{"id":"assignment-3","agentId":"agent-1","state":"running"}');
    INSERT INTO projection_channel_routines
      (routine_id, channel_id, name, instruction, active, timezone, created_at, updated_at, last_event_sequence)
    VALUES
      ('routine-1', 'channel-a', 'Daily check', 'Check the launch list.', 1, 'UTC',
        '2026-11-01T08:00:00.000Z', '2026-11-01T08:00:00.000Z', 10);
    INSERT INTO projection_channel_routine_runs
      (run_id, routine_id, channel_id, trigger_id, run_kind, scheduled_for, routine_name, instruction,
        request_message_id, status, error, created_at, updated_at, last_event_sequence)
    VALUES
      ('run-1', 'routine-1', 'channel-a', NULL, 'manual', '2026-11-02T08:00:00.000Z', 'Daily check',
        'Check the launch list.', NULL, 'succeeded', NULL, '2026-11-02T08:00:00.000Z', '2026-11-02T08:05:00.000Z', 11),
      ('run-2', 'routine-1', 'channel-a', NULL, 'manual', '2026-11-03T08:00:00.000Z', 'Daily check',
        'Check the launch list.', 'message-2', 'running', NULL, '2026-11-03T08:00:00.000Z', '2026-11-03T08:00:00.000Z', 12),
      ('run-3', 'routine-1', 'channel-a', NULL, 'manual', '2026-11-04T08:00:00.000Z', 'Daily check',
        'Check the launch list.', NULL, 'queued', NULL, '2026-11-04T08:00:00.000Z', '2026-11-04T08:00:00.000Z', 13);
    INSERT INTO projection_attachments
      (attachment_id, owner_kind, owner_id, name, path, metadata_json, created_at, last_event_sequence)
    VALUES
      ('thread-chief:message-2:file-2', 'thread-message', 'thread-chief:message-2', 'plot.png', '',
        '{"id":"file-2"}', '2026-11-01T10:01:00.000Z', 4),
      ('thread-chief:message-1:file-1', 'thread-message', 'thread-chief:message-1', 'notes.md', '',
        '{"id":"file-1"}', '2026-11-01T10:00:00.000Z', 3),
      ('draft-1', 'draft', 'agent-chief', 'draft.txt', '/drafts/draft.txt', '{"id":"draft-1"}',
        '2026-11-01T10:02:00.000Z', 5);`);
}

function rows(db: DatabaseSync) {
  return Object.fromEntries(
    SEEDED_TABLES.map((table) => [table, db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all()]),
  );
}

function keptRows(before: ReturnType<typeof rows>) {
  return Object.fromEntries(
    Object.entries(before).map(([table, tableRows]) => [table, tableRows.map((row) => expect.objectContaining(row))]),
  );
}

function newIndexes(db: DatabaseSync): string[] {
  return db
    .prepare(
      `SELECT name FROM sqlite_master WHERE type = 'index' AND name IN (${NEW_INDEXES.map(() => "?").join(", ")})
       ORDER BY name`,
    )
    .all(...NEW_INDEXES)
    .map((row) => String(row.name));
}

function channelWorkAnswers(db: DatabaseSync) {
  const all = (sql: string, ...params: string[]) => db.prepare(sql).all(...params);
  return {
    queuedTasks: all(
      `SELECT task_id FROM projection_channel_tasks
        WHERE channel_id = ? AND json_extract(task_json, '$.state') IN (?) ORDER BY rowid`,
      "channel-a",
      "queued",
    ),
    activeAssignments: all(
      `SELECT assignment_id FROM projection_channel_assignments
        WHERE channel_id = ? AND json_extract(assignment_json, '$.state') IN (?, ?, ?) ORDER BY rowid`,
      "channel-b",
      "starting",
      "running",
      "queued",
    ),
    busyTasks: all(
      `SELECT task_id FROM projection_channel_tasks
        WHERE json_extract(task_json, '$.state') IN (?, ?) ORDER BY rowid`,
      "queued",
      "running",
    ),
    openRuns: all(
      `SELECT run_id FROM projection_channel_routine_runs
        WHERE channel_id = ? AND status IN ('queued', 'running', 'needs-attention') ORDER BY created_at, run_id`,
      "channel-a",
    ),
    placements: all(
      `SELECT attachment_id FROM projection_attachments
        WHERE owner_kind = 'thread-message' AND attachment_id > ? ORDER BY attachment_id LIMIT 500`,
      "",
    ),
  };
}

function expectHealthy(db: DatabaseSync): void {
  expect(db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get()).toEqual({
    version: LATEST_SCHEMA_VERSION,
  });
  expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
  expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  expect(db.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
}

describe("channel work indexes migration", () => {
  it.each([19, 41, 73])("upgrades v%i, keeps every row and gives the same answers", (version) => {
    const db = databaseAt(version);
    seedChannelWork(db);
    const before = rows(db);
    const answersBefore = channelWorkAnswers(db);
    migrateOpenBotDatabase(db);
    expect(rows(db)).toEqual(keptRows(before));
    expect(channelWorkAnswers(db)).toEqual(answersBefore);
    expect(answersBefore.openRuns).toEqual([{ run_id: "run-2" }, { run_id: "run-3" }]);
    expect(newIndexes(db)).toEqual(NEW_INDEXES);
    expectHealthy(db);
  });

  it("rolls back the indexes and the marker after a failure, then retries", () => {
    const db = databaseAt(73);
    seedChannelWork(db);
    const before = rows(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version = 74
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 74 failed");
    expect(newIndexes(db)).toEqual([]);
    expect(rows(db)).toEqual(before);
    expect(db.prepare("SELECT version FROM schema_migrations WHERE version = 74").all()).toEqual([]);
    db.exec("DROP TRIGGER fail_marker");
    migrateOpenBotDatabase(db);
    expect(rows(db)).toEqual(before);
    expect(newIndexes(db)).toEqual(NEW_INDEXES);
    expectHealthy(db);
  });

  it("rolls back when an index name is taken, then retries", () => {
    const db = databaseAt(73);
    seedChannelWork(db);
    const before = rows(db);
    db.exec("CREATE TABLE channel_routine_runs_open (conflict TEXT)");
    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 74 failed");
    expect(db.prepare("SELECT version FROM schema_migrations WHERE version = 74").all()).toEqual([]);
    expect(newIndexes(db)).toEqual([]);
    expect(rows(db)).toEqual(before);
    db.exec("DROP TABLE channel_routine_runs_open");
    migrateOpenBotDatabase(db);
    expect(rows(db)).toEqual(before);
    expect(newIndexes(db)).toEqual(NEW_INDEXES);
    expectHealthy(db);
  });

  it("rejects newer and incomplete migration histories before it adds the indexes", () => {
    const db = databaseAt(73);
    seedChannelWork(db);
    const before = rows(db);
    db.prepare("INSERT INTO schema_migrations VALUES (?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow("newer than this application supports");
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(LATEST_SCHEMA_VERSION + 1);
    db.exec("DELETE FROM schema_migrations WHERE version = 20");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 20");
    expect(rows(db)).toEqual(before);
    expect(newIndexes(db)).toEqual([]);
  });
});
