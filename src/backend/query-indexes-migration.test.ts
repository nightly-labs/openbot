// @vitest-environment node
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { LATEST_SCHEMA_VERSION, migrateOpenBotDatabase } from "./openbot-database-schema";

const NEW_INDEXES = [
  "channel_messages_unread",
  "messaging_history_files",
  "workflow_runs_open_by_workflow",
  "workflow_steps_node_latest",
];
const DROPPED_INDEXES = ["thread_messages_order", "workflow_runs_open"];
const SEEDED_TABLES = [
  "workflows",
  "workflow_runs",
  "workflow_steps",
  "projection_channels",
  "projection_channel_messages",
  "projection_messaging_connections",
  "projection_messaging_history",
  "projection_threads",
  "projection_thread_messages",
];
const SHOWN = "(instr(message_json, '\"deleted\"') = 0 OR json_extract(message_json, '$.deleted') IS NOT 1)";
const LATEST_DONE_BEFORE = `SELECT node_id, step_id FROM workflow_steps
  WHERE workflow_id = ? AND status = 'done'
    AND (run_id IS NULL OR request_id <> run_id || ':' || node_id || ':reused')
  ORDER BY created_at, attempt, step_id`;
const LATEST_DONE_AFTER = `SELECT node_id, step_id FROM workflow_steps WHERE rowid IN (
  SELECT (
    SELECT step.rowid FROM workflow_steps AS step
    WHERE step.workflow_id = node.workflow_id AND step.node_id = node.node_id AND step.status IN ('done')
      AND (step.run_id IS NULL OR step.request_id <> step.run_id || ':' || step.node_id || ':reused')
    ORDER BY step.created_at DESC, step.attempt DESC, step.step_id DESC LIMIT 1
  )
  FROM (SELECT DISTINCT workflow_id, node_id FROM workflow_steps WHERE workflow_id = ?) AS node
)`;
const OLDER_EXTENT = `SELECT COUNT(*) AS older FROM projection_channel_messages
  WHERE channel_id = ? AND sequence < ? AND ${SHOWN}`;
const UNREAD = `SELECT COUNT(*) AS unread FROM projection_channel_messages AS m
  WHERE m.channel_id = ? AND m.sequence > ?
    AND ${SHOWN.replaceAll("message_json", "m.message_json")}
    AND json_extract(m.message_json, '$.author.id') IS NOT ?
    AND COALESCE(json_extract(m.message_json, '$.message.itemType'), '') != 'plan'`;
const SAVED_FILES = `SELECT seq FROM projection_messaging_history
  WHERE connection_id = ? AND files_json LIKE '%"path":%' ORDER BY seq`;
const OPEN_RUNS = `SELECT run_id FROM workflow_runs
  WHERE status IN ('running', 'approval', 'stopping') ORDER BY started_at, run_id`;
const OPEN_RUN_COUNT = `SELECT COUNT(*) AS open FROM workflow_runs
  WHERE workflow_id = ? AND status IN ('running', 'approval', 'stopping')`;
const THREAD_PAGE = `SELECT message_id FROM projection_thread_messages
  WHERE thread_id = ? ORDER BY created_at, ordinal, message_id`;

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

function seed(db: DatabaseSync): void {
  const at = (minute: number) => `2026-11-01T10:${String(minute).padStart(2, "0")}:00.000Z`;
  db.exec(`INSERT INTO workflows (workflow_id, title, created_at, updated_at) VALUES
      ('flow-a', 'Inbox', '${at(0)}', '${at(0)}'),
      ('flow-b', 'Reports', '${at(0)}', '${at(0)}');
    INSERT INTO workflow_runs
      (run_id, workflow_id, number, trigger_node_id, source, idempotency_key, graph_revision, graph_json, status,
        started_at, ended_at, updated_at)
    VALUES
      ('run-1', 'flow-a', 1, 'trigger', 'manual', 'key-1', 1, '{}', 'done', '${at(1)}', '${at(2)}', '${at(2)}'),
      ('run-2', 'flow-a', 2, 'trigger', 'manual', 'key-2', 1, '{}', 'running', '${at(3)}', NULL, '${at(3)}'),
      ('run-3', 'flow-a', 3, 'trigger', 'manual', 'key-3', 1, '{}', 'approval', '${at(4)}', NULL, '${at(4)}'),
      ('run-4', 'flow-b', 1, 'trigger', 'manual', 'key-4', 1, '{}', 'stopping', '${at(5)}', NULL, '${at(5)}'),
      ('run-5', 'flow-b', 2, 'trigger', 'manual', 'key-5', 1, '{}', 'failed', '${at(6)}', '${at(7)}', '${at(7)}');
    INSERT INTO workflow_steps
      (step_id, workflow_id, run_id, node_id, attempt, request_id, kind, status, output, created_at, updated_at)
    VALUES
      ('step-1', 'flow-a', 'run-1', 'ask', 1, 'run-1:ask:1', 'llm', 'done', 'first', '${at(1)}', '${at(1)}'),
      ('step-2', 'flow-a', 'run-2', 'ask', 1, 'run-2:ask:1', 'llm', 'failed', NULL, '${at(3)}', '${at(3)}'),
      ('step-3', 'flow-a', 'run-2', 'ask', 2, 'run-2:ask:2', 'llm', 'done', 'second', '${at(3)}', '${at(3)}'),
      ('step-4', 'flow-a', 'run-3', 'ask', 1, 'run-3:ask:reused', 'llm', 'done', 'second', '${at(4)}', '${at(4)}'),
      ('step-5', 'flow-a', NULL, 'write', 1, 'solo-1', 'agent', 'done', 'draft', '${at(5)}', '${at(5)}'),
      ('step-6', 'flow-a', 'run-3', 'write', 1, 'run-3:write:1', 'agent', 'running', NULL, '${at(6)}', '${at(6)}'),
      ('step-7', 'flow-b', 'run-4', 'ask', 1, 'run-4:ask:1', 'llm', 'done', 'other', '${at(5)}', '${at(5)}');
    INSERT INTO projection_channels (channel_id, channel_json) VALUES
      ('channel-a', '{"id":"channel-a","name":"Launch"}');
    INSERT INTO projection_channel_messages (channel_id, message_id, sequence, message_json) VALUES
      ('channel-a', 'message-1', 1, '{"author":{"id":"member-1"},"message":{"itemType":"text"}}'),
      ('channel-a', 'message-2', 2, '{"author":{"id":"agent-1"},"deleted":true,"message":{}}'),
      ('channel-a', 'message-3', 3, '{"author":{"id":"agent-1"},"message":{"itemType":"plan"}}'),
      ('channel-a', 'message-4', 4, '{"author":{"id":"agent-1"},"message":{"text":"\\"deleted\\" word"}}'),
      ('channel-a', 'message-5', 5, '{"author":{"id":"member-1"},"message":{}}');
    INSERT INTO projection_messaging_connections
      (connection_id, platform, workspace_id, workspace_name, enabled, created_at, updated_at)
    VALUES ('connection-a', 'whatsapp', 'workspace-a', 'Phone', 1, '${at(0)}', '${at(0)}');
    INSERT INTO projection_messaging_history
      (connection_id, platform_channel_id, message_id, thread_key, author_id, author_name, text, sent_at, files_json,
        saved_at)
    VALUES
      ('connection-a', 'chat-1', 'wa-1', 'chat-1', 'contact-1', 'Ana', 'photo', '${at(1)}',
        '[{"name":"a.jpg","path":"/files/a.jpg","size":10}]', '${at(1)}'),
      ('connection-a', 'chat-1', 'wa-2', 'chat-1', 'contact-1', 'Ana', 'text', '${at(2)}', '[]', '${at(2)}'),
      ('connection-a', 'chat-1', 'wa-3', 'chat-1', 'contact-1', 'Ana', 'trimmed', '${at(3)}',
        '[{"name":"b.jpg","size":20}]', '${at(3)}'),
      ('connection-a', 'chat-1', 'wa-4', 'chat-1', 'contact-1', 'Ana', 'video', '${at(4)}',
        '[{"name":"c.mp4","path":"/files/c.mp4","size":30}]', '${at(4)}');
    INSERT INTO projection_threads (thread_id, agent_id, title, created_at, updated_at, last_event_sequence) VALUES
      ('thread-a', 'agent-a', 'Chat', '${at(0)}', '${at(0)}', 1);
    INSERT INTO projection_thread_messages
      (thread_id, message_id, author, status, created_at, ordinal, message_json, last_event_sequence)
    VALUES
      ('thread-a', 'chat-2', 'assistant', 'completed', '${at(1)}', 2, '{"id":"chat-2"}', 2),
      ('thread-a', 'chat-1', 'user', 'completed', '${at(1)}', 1, '{"id":"chat-1"}', 1),
      ('thread-a', 'chat-3', 'user', 'completed', '${at(2)}', 0, '{"id":"chat-3"}', 3);`);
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

function answers(db: DatabaseSync) {
  return {
    latestDone: Object.fromEntries(
      db
        .prepare(LATEST_DONE_BEFORE)
        .all("flow-a")
        .map((row) => [String(row.node_id), String(row.step_id)]),
    ),
    olderExtent: db.prepare(OLDER_EXTENT).get("channel-a", 5),
    unread: db.prepare(UNREAD).get("channel-a", 0, "member-1"),
    savedFiles: db.prepare(SAVED_FILES).all("connection-a"),
    openRuns: db.prepare(OPEN_RUNS).all(),
    openRunCount: db.prepare(OPEN_RUN_COUNT).get("flow-a"),
    threadPage: db.prepare(THREAD_PAGE).all("thread-a"),
  };
}

function rewrittenLatestDone(db: DatabaseSync) {
  return Object.fromEntries(
    db
      .prepare(LATEST_DONE_AFTER)
      .all("flow-a")
      .map((row) => [String(row.node_id), String(row.step_id)]),
  );
}

function indexes(db: DatabaseSync, names: readonly string[]): string[] {
  return db
    .prepare(
      `SELECT name FROM sqlite_master WHERE type = 'index' AND name IN (${names.map(() => "?").join(", ")})
       ORDER BY name`,
    )
    .all(...names)
    .map((row) => String(row.name));
}

function plan(db: DatabaseSync, sql: string): string {
  return db
    .prepare(`EXPLAIN QUERY PLAN ${sql}`)
    .all(...Array.from(sql.matchAll(/\?/g), () => "x"))
    .map((row) => String(row.detail))
    .join("\n");
}

function expectHealthy(db: DatabaseSync): void {
  expect(db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get()).toEqual({
    version: LATEST_SCHEMA_VERSION,
  });
  expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
  expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  expect(db.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
}

describe("query indexes migration", () => {
  it.each([62, 79, 80])("upgrades v%i, keeps every row and gives the same answers", (version) => {
    const db = databaseAt(version);
    seed(db);
    const before = rows(db);
    const answersBefore = answers(db);
    migrateOpenBotDatabase(db);
    expect(rows(db)).toEqual(keptRows(before));
    expect(answers(db)).toEqual(answersBefore);
    expect(answersBefore.latestDone).toEqual({ ask: "step-3", write: "step-5" });
    expect(answersBefore.olderExtent).toEqual({ older: 3 });
    expect(answersBefore.unread).toEqual({ unread: 1 });
    expect(answersBefore.savedFiles).toEqual([{ seq: 1 }, { seq: 4 }]);
    expect(rewrittenLatestDone(db)).toEqual(answersBefore.latestDone);
    expect(indexes(db, NEW_INDEXES)).toEqual(NEW_INDEXES);
    expect(indexes(db, DROPPED_INDEXES)).toEqual([]);
    expectHealthy(db);
  });

  it("lets the planner use the new indexes", () => {
    const db = databaseAt(80);
    migrateOpenBotDatabase(db);
    expect(plan(db, OPEN_RUNS)).toContain("workflow_runs_open_by_workflow");
    expect(plan(db, OPEN_RUN_COUNT)).toContain("USING COVERING INDEX workflow_runs_open_by_workflow");
    expect(plan(db, LATEST_DONE_AFTER)).toContain("workflow_steps_node_latest");
    expect(plan(db, OLDER_EXTENT)).toContain("USING INDEX channel_messages_unread");
    expect(plan(db, UNREAD)).toContain("USING INDEX channel_messages_unread");
    expect(plan(db, SAVED_FILES)).toContain("messaging_history_files");
    expect(plan(db, THREAD_PAGE)).toContain("thread_messages_page_order");
  });

  it("rolls back the index changes and the marker after a failure, then retries", () => {
    const db = databaseAt(80);
    seed(db);
    const before = rows(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version = 81
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 81 failed");
    expect(indexes(db, NEW_INDEXES)).toEqual([]);
    expect(indexes(db, DROPPED_INDEXES)).toEqual(DROPPED_INDEXES);
    expect(rows(db)).toEqual(before);
    expect(db.prepare("SELECT version FROM schema_migrations WHERE version = 81").all()).toEqual([]);
    db.exec("DROP TRIGGER fail_marker");
    migrateOpenBotDatabase(db);
    expect(rows(db)).toEqual(before);
    expect(indexes(db, NEW_INDEXES)).toEqual(NEW_INDEXES);
    expect(indexes(db, DROPPED_INDEXES)).toEqual([]);
    expectHealthy(db);
  });

  it("rolls back when an index name is taken, then retries", () => {
    const db = databaseAt(80);
    seed(db);
    const before = rows(db);
    db.exec("CREATE TABLE channel_messages_unread (conflict TEXT)");
    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 81 failed");
    expect(db.prepare("SELECT version FROM schema_migrations WHERE version = 81").all()).toEqual([]);
    expect(indexes(db, NEW_INDEXES)).toEqual([]);
    expect(indexes(db, DROPPED_INDEXES)).toEqual(DROPPED_INDEXES);
    expect(rows(db)).toEqual(before);
    db.exec("DROP TABLE channel_messages_unread");
    migrateOpenBotDatabase(db);
    expect(rows(db)).toEqual(before);
    expect(indexes(db, NEW_INDEXES)).toEqual(NEW_INDEXES);
    expectHealthy(db);
  });

  it("rejects newer and incomplete migration histories before it changes the indexes", () => {
    const db = databaseAt(80);
    seed(db);
    const before = rows(db);
    db.prepare("INSERT INTO schema_migrations VALUES (?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow("newer than this application supports");
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(LATEST_SCHEMA_VERSION + 1);
    db.exec("DELETE FROM schema_migrations WHERE version = 62");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 62");
    expect(rows(db)).toEqual(before);
    expect(indexes(db, NEW_INDEXES)).toEqual([]);
    expect(indexes(db, DROPPED_INDEXES)).toEqual(DROPPED_INDEXES);
  });
});
