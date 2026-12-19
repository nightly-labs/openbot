// @vitest-environment node
import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { CRM_TABLES_AFTER_MIGRATION } from "./crm/crm-schema";
import { THREAD_EVENT_COMPACTION_TABLES_AFTER_MIGRATION } from "./migrations/0065-thread-event-compaction";
import { LATEST_SCHEMA_VERSION, migrateOpenBotDatabase } from "./openbot-database-schema";

const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
});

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

function seedConnection(db: DatabaseSync): void {
  db.prepare(`INSERT INTO projection_messaging_connections
    (connection_id, platform, workspace_id, workspace_name, enabled, bot_user_id, app_id, orchestrator_agent_id,
     last_error_code, created_at, updated_at)
    VALUES ('connection-1', 'telegram', '-100200', 'Chat 界"\\', 1, '200', '200', 'chief', NULL,
      '2026-01-01', '2026-01-01')`).run();
}

function seed(db: DatabaseSync, version: number): void {
  db.prepare(`INSERT INTO projection_agent_memories
    (memory_id, agent_id, text, normalized_text, origin, source_turn_id, created_at, updated_at, last_event_sequence)
    VALUES ('memory-1', 'chief', 'The build runs at night.', 'the build runs at night.', 'manual', NULL,
      '2026-01-01', '2026-01-01', 2)`).run();
  if (version >= 25) seedConnection(db);
  if (version >= 36)
    db.prepare(`INSERT INTO projection_messaging_memories
      (memory_id, connection_id, text, normalized_text, origin, source_turn_id, created_at, updated_at,
       last_event_sequence)
      VALUES ('fact-1', 'connection-1', 'Ana owns the release.', 'ana owns the release.', 'manual', NULL,
        '2026-01-02', '2026-01-02', 3)`).run();
  if (version >= 44)
    db.prepare(`INSERT INTO projection_messaging_allowed_roles (connection_id, role_id, role_name, created_at)
      VALUES ('connection-1', '400', 'Maintainers', '2026-01-03')`).run();
}

type Contents = Record<string, Record<string, SQLOutputValue>[]>;

function contents(db: DatabaseSync): Contents {
  const tables = db
    .prepare(
      `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'
       AND name <> 'schema_migrations' AND name NOT LIKE 'agent_memory_search%' AND name NOT LIKE 'thread_message_search%'
       AND name NOT IN ('projection_agent_tasks', 'projection_agent_threads') ORDER BY name`,
    )
    .all()
    .map((row) => String(row.name));
  return Object.fromEntries(tables.map((table) => [table, db.prepare(`SELECT * FROM "${table}"`).all()]));
}

function withNoMemorySite(before: Contents): Contents {
  return {
    ...before,
    projection_agent_memories: (before.projection_agent_memories ?? []).map((row) => ({
      ...row,
      site: null,
      archived_at: null,
      last_used_at: null,
    })),
  };
}

function senderTables(db: DatabaseSync) {
  return db.prepare("SELECT name FROM sqlite_master WHERE name LIKE '%messaging_allowed_senders%' ORDER BY name").all();
}

function expectHealthy(db: DatabaseSync): void {
  expect(db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get()).toEqual({
    version: LATEST_SCHEMA_VERSION,
  });
  expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
  expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  expect(db.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
}

describe("messaging allowed senders migration", () => {
  it.each(Array.from({ length: 43 }, (_, index) => index + 8))(
    "preserves every row from released schema %i",
    (version) => {
      const db = databaseAt(version);
      seed(db, version);
      if (version < 50) migrateUpTo(db, 50);
      if (version < 25) seedConnection(db);
      const before = contents(db);
      migrateOpenBotDatabase(db);
      expect(contents(db)).toEqual({
        ...withNoMemorySite(before),
        projection_messaging_allowed_senders: [],
        projection_deleted_thread_messages: [],
        browser_proxies: [],
        browser_profile_proxies: [],
        agent_usage_skill_loads: [],
        projection_messaging_pings: [],
        projection_messaging_history: [],
        ...CRM_TABLES_AFTER_MIGRATION,
        ...THREAD_EVENT_COMPACTION_TABLES_AFTER_MIGRATION,
        thread_file_history: [],
        proactive_follow_ups: [],
        proactive_assistance: [],
        proactive_assistance_accounts: [],
        projection_pinned_thread_messages: [],
        sync_message_changes: [],

        projection_mailbox_idempotency: [],

        workflow_trigger_queue: [],
      });
      expectHealthy(db);
    },
  );

  it("rolls back the table and the marker after a late failure, then retries", () => {
    const db = databaseAt(50);
    seed(db, 50);
    const before = contents(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=51
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 51 failed");
    expect(contents(db)).toEqual(before);
    expect(senderTables(db)).toEqual([]);
    expect(db.prepare("SELECT version FROM schema_migrations WHERE version=51").all()).toEqual([]);
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    db.exec("DROP TRIGGER fail_marker");
    migrateOpenBotDatabase(db);
    expect(contents(db)).toEqual({
      ...withNoMemorySite(before),
      projection_messaging_allowed_senders: [],
      projection_deleted_thread_messages: [],
      browser_proxies: [],
      browser_profile_proxies: [],
      agent_usage_skill_loads: [],
      projection_messaging_pings: [],
      projection_messaging_history: [],
      ...CRM_TABLES_AFTER_MIGRATION,
      ...THREAD_EVENT_COMPACTION_TABLES_AFTER_MIGRATION,
      thread_file_history: [],
      proactive_follow_ups: [],
      proactive_assistance: [],
      proactive_assistance_accounts: [],
      projection_pinned_thread_messages: [],
      sync_message_changes: [],

      projection_mailbox_idempotency: [],

      workflow_trigger_queue: [],
    });
    expectHealthy(db);
  });

  it("rejects newer and incomplete migration histories before it creates the table", () => {
    const db = databaseAt(50);
    seed(db, 50);
    const before = contents(db);
    db.prepare("INSERT INTO schema_migrations VALUES (?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow("newer than this application supports");
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(LATEST_SCHEMA_VERSION + 1);
    db.exec("DELETE FROM schema_migrations WHERE version = 20");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 20");
    expect(contents(db)).toEqual(before);
    expect(senderTables(db)).toEqual([]);
  });

  it("refuses a sender of no connection or of another kind, and keeps a connection that has senders", () => {
    const db = databaseAt(50);
    seed(db, 50);
    migrateOpenBotDatabase(db);
    const insert = db.prepare(`INSERT INTO projection_messaging_allowed_senders
      (connection_id, sender_id, kind, name, created_at) VALUES (?, '48600100200', ?, 'Ana', '2026-01-04')`);
    expect(() => insert.run("connection-unknown", "contact")).toThrow("FOREIGN KEY constraint failed");
    expect(() => insert.run("connection-1", "channel")).toThrow("CHECK constraint failed");
    insert.run("connection-1", "contact");
    expect(() => insert.run("connection-1", "group")).toThrow("UNIQUE constraint failed");
    expect(() =>
      db.prepare("DELETE FROM projection_messaging_connections WHERE connection_id='connection-1'").run(),
    ).toThrow("FOREIGN KEY constraint failed");
    expect(db.prepare("SELECT sender_id, kind, name FROM projection_messaging_allowed_senders").all()).toEqual([
      { sender_id: "48600100200", kind: "contact", name: "Ana" },
    ]);
  });
});
