// @vitest-environment node
import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import { releasedDatabaseCases } from "./migration-harness";
import { migration as everyMessageMigration } from "./migrations/0076-messaging-group-every-message";
import type * as Registry from "./migrations/registry";
import { LATEST_SCHEMA_VERSION, migrateOpenBotDatabase, NewerDatabaseError } from "./openbot-database-schema";

const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
  vi.doUnmock("./migrations/registry");
  vi.resetModules();
});

const PREVIOUS = everyMessageMigration.version - 1;
const SOURCES = Array.from({ length: PREVIOUS - 50 }, (_, index) => index + 51);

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

function migrateToEveryMessage(db: DatabaseSync): void {
  if (LATEST_SCHEMA_VERSION > everyMessageMigration.version) migrateUpTo(db, everyMessageMigration.version);
  else migrateOpenBotDatabase(db);
}

function seed(db: DatabaseSync): void {
  db.exec(`
    INSERT INTO projection_messaging_connections
      (connection_id, platform, workspace_id, workspace_name, enabled, bot_user_id, app_id, orchestrator_agent_id,
       last_error_code, created_at, updated_at)
      VALUES ('connection-1', 'whatsapp', '48600100200', 'Number 界"\\', 1, '48600100200', '48600100200', 'chief',
        NULL, '2026-01-01', '2026-01-01');
    INSERT INTO projection_messaging_allowed_senders (connection_id, sender_id, kind, name, created_at)
      VALUES ('connection-1', '48600100300', 'contact', 'Ana', '2026-01-02'),
             ('connection-1', '120363000000000001@g.us', 'group', 'Branding 界', '2026-01-03'),
             ('connection-1', '120363000000000002@g.us', 'group', 'Family', '2026-01-04');
  `);
}

function markReadOnly(db: DatabaseSync, version: number): void {
  if (version >= 69)
    db.exec("UPDATE projection_messaging_allowed_senders SET mode='read' WHERE sender_id='120363000000000002@g.us'");
}

type Contents = Record<string, Record<string, SQLOutputValue>[]>;

function contents(db: DatabaseSync): Contents {
  const tables = db
    .prepare(
      `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name <> 'projection_channel_task_contexts' AND name <> 'projection_channel_task_contexts'
       AND name <> 'schema_migrations' AND name NOT LIKE 'agent_memory_search%' AND name NOT LIKE 'thread_message_search%' ORDER BY name`,
    )
    .all()
    .map((row) => String(row.name));
  return Object.fromEntries(tables.map((table) => [table, db.prepare(`SELECT * FROM "${table}"`).all()]));
}

function withMentionOnlyGroups(before: Contents): Contents {
  return {
    ...before,
    projection_messaging_allowed_senders: (before.projection_messaging_allowed_senders ?? []).map((row) => ({
      ...row,
      every_message: 0,
    })),
  };
}

function columns(db: DatabaseSync): string[] {
  return db
    .prepare("PRAGMA table_info(projection_messaging_allowed_senders)")
    .all()
    .map((column) => String(column.name));
}

function senders(db: DatabaseSync) {
  return db
    .prepare("SELECT sender_id, mode, every_message FROM projection_messaging_allowed_senders ORDER BY sender_id")
    .all();
}

function expectHealthy(db: DatabaseSync, version = everyMessageMigration.version): void {
  expect(db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get()).toEqual({ version });
  expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
  expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  expect(db.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
}

describe("messaging group every message migration", () => {
  it.each(SOURCES)("keeps every row from released schema %i, and every group still needs a mention", (version) => {
    const db = databaseAt(version);
    seed(db);
    markReadOnly(db, version);
    if (version < PREVIOUS) migrateUpTo(db, PREVIOUS);
    const before = contents(db);
    migrateToEveryMessage(db);
    expect(contents(db)).toEqual(withMentionOnlyGroups(before));
    expect(columns(db).at(-1)).toBe("every_message");
    expectHealthy(db);
  });

  it("rolls back the column and the marker after a late failure, then retries", () => {
    const db = databaseAt(PREVIOUS);
    seed(db);
    markReadOnly(db, PREVIOUS);
    const before = contents(db);
    const columnsBefore = columns(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations
      WHEN new.version=${everyMessageMigration.version}
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow(`migration to version ${everyMessageMigration.version} failed`);
    expect(contents(db)).toEqual(before);
    expect(columns(db)).toEqual(columnsBefore);
    expect(
      db.prepare("SELECT version FROM schema_migrations WHERE version=?").all(everyMessageMigration.version),
    ).toEqual([]);
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    db.exec("DROP TRIGGER fail_marker");
    migrateToEveryMessage(db);
    expect(contents(db)).toEqual(withMentionOnlyGroups(before));
    expectHealthy(db);
  });

  it("keeps a column and its value that a development build added before the marker", () => {
    const db = databaseAt(PREVIOUS);
    seed(db);
    db.exec("ALTER TABLE projection_messaging_allowed_senders ADD COLUMN every_message INTEGER NOT NULL DEFAULT 0");
    db.exec(
      "UPDATE projection_messaging_allowed_senders SET every_message=1 WHERE sender_id='120363000000000001@g.us'",
    );
    migrateToEveryMessage(db);
    expect(columns(db).filter((name) => name === "every_message")).toEqual(["every_message"]);
    expect(senders(db)).toEqual([
      { sender_id: "120363000000000001@g.us", mode: "reply", every_message: 1 },
      { sender_id: "120363000000000002@g.us", mode: "reply", every_message: 0 },
      { sender_id: "48600100300", mode: "reply", every_message: 0 },
    ]);
    expectHealthy(db);
  });

  it("rejects newer and incomplete migration histories before it adds the column", () => {
    const db = databaseAt(PREVIOUS);
    seed(db);
    const before = contents(db);
    const columnsBefore = columns(db);
    db.prepare("INSERT INTO schema_migrations VALUES(?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow(NewerDatabaseError);
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(LATEST_SCHEMA_VERSION + 1);
    db.exec("DELETE FROM schema_migrations WHERE version=51");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 51");
    expect(contents(db)).toEqual(before);
    expect(columns(db)).toEqual(columnsBefore);
  });

  it("makes a release before the every message mode refuse a database with such a group", async () => {
    const olderNewest = Math.max(
      ...releasedDatabaseCases()
        .filter((release) => !release.migrations.includes(everyMessageMigration.version))
        .flatMap((release) => release.migrations),
    );
    expect(everyMessageMigration.version).toBeGreaterThan(olderNewest);

    const db = databaseAt(PREVIOUS);
    seed(db);
    migrateOpenBotDatabase(db);
    db.exec(
      "UPDATE projection_messaging_allowed_senders SET every_message=1 WHERE sender_id='120363000000000001@g.us'",
    );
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

  it("refuses a value other than 0 or 1, in an upgraded and in a new database", () => {
    const upgraded = databaseAt(PREVIOUS);
    seed(upgraded);
    migrateOpenBotDatabase(upgraded);
    const created = new DatabaseSync(":memory:");
    databases.push(created);
    migrateOpenBotDatabase(created);
    seed(created);
    for (const db of [upgraded, created]) {
      expect(() =>
        db.exec("UPDATE projection_messaging_allowed_senders SET every_message=2 WHERE kind='group'"),
      ).toThrow(/CHECK constraint failed/u);
      expect(() =>
        db.exec("UPDATE projection_messaging_allowed_senders SET every_message=NULL WHERE kind='group'"),
      ).toThrow(/NOT NULL constraint failed/u);
      db.exec(
        "UPDATE projection_messaging_allowed_senders SET every_message=1 WHERE sender_id='120363000000000001@g.us'",
      );
      expect(senders(db)).toEqual([
        { sender_id: "120363000000000001@g.us", mode: "reply", every_message: 1 },
        { sender_id: "120363000000000002@g.us", mode: "reply", every_message: 0 },
        { sender_id: "48600100300", mode: "reply", every_message: 0 },
      ]);
      expectHealthy(db, LATEST_SCHEMA_VERSION);
    }
  });
});
