// @vitest-environment node
import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { OLDER_EXTENT_SQL } from "./channel-store";
import { LATEST_SCHEMA_VERSION, migrateOpenBotDatabase, NewerDatabaseError } from "./openbot-database-schema";

const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
});

const VERSION = 79;
const FIRST_CHANNEL_VERSION = 18;
const INDEX = "channel_messages_shown_sequence";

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

function migrateToIndex(db: DatabaseSync): void {
  if (LATEST_SCHEMA_VERSION > VERSION) migrateUpTo(db, VERSION);
  else migrateOpenBotDatabase(db);
}

function message(id: string, sequence: number, extra: { deleted?: boolean }, text = `Answer ${sequence}`) {
  return JSON.stringify({
    id,
    channelId: "channel-a",
    sequence,
    author: { kind: "agent", id: "agent-1", name: "Writer" },
    ...extra,
    message: { id, author: "assistant", text, createdAt: `2026-11-0${sequence}T10:00:00.000Z` },
  });
}

function seed(db: DatabaseSync, version: number): void {
  if (version < FIRST_CHANNEL_VERSION) return;
  db.exec(`INSERT INTO projection_channels (channel_id, channel_json) VALUES
    ('channel-a', '{"id":"channel-a","name":"Launch"}'),
    ('channel-b', '{"id":"channel-b","name":"Support"}')`);
  const insert = db.prepare(
    "INSERT INTO projection_channel_messages (channel_id, message_id, sequence, message_json) VALUES (?, ?, ?, ?)",
  );
  insert.run("channel-a", "m1", 1, message("m1", 1, { deleted: true }));
  insert.run("channel-a", "m2", 2, message("m2", 2, {}, 'The word "deleted" is in this text.'));
  insert.run("channel-a", "m3", 3, message("m3", 3, { deleted: false }));
  insert.run("channel-a", "m4", 4, message("m4", 4, {}));
  insert.run("channel-a", "m5", 5, message("m5", 5, { deleted: true }));
  insert.run("channel-a", "m6", 6, message("m6", 6, {}));
  insert.run("channel-b", "m1", 1, message("m1", 1, {}));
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
  return db.prepare("SELECT type, name, sql FROM sqlite_master WHERE name <> ? ORDER BY type, name").all(INDEX);
}

function hasIndex(db: DatabaseSync): boolean {
  return db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'index' AND name = ?").get(INDEX) !== undefined;
}

function olderExtent(db: DatabaseSync, before: number) {
  return db.prepare(OLDER_EXTENT_SQL).get("channel-a", "channel-a", before);
}

function olderExtentPlan(db: DatabaseSync): string[] {
  return db
    .prepare(`EXPLAIN QUERY PLAN ${OLDER_EXTENT_SQL}`)
    .all("channel-a", "channel-a", 6)
    .map((row) => String(row.detail));
}

function expectHealthy(db: DatabaseSync, version = VERSION): void {
  expect(db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get()).toEqual({ version });
  expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
  expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  expect(db.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
}

describe("channel shown messages index migration", () => {
  it.each(Array.from({ length: VERSION - 8 }, (_, index) => index + 8))(
    "preserves every row and the schema from released schema %i",
    (version) => {
      const db = databaseAt(version);
      seed(db, version);
      if (version < VERSION - 1) migrateUpTo(db, VERSION - 1);
      const before = contents(db);
      const schemaBefore = schema(db);
      const extentBefore = version < FIRST_CHANNEL_VERSION ? undefined : olderExtent(db, 6);
      migrateToIndex(db);
      expect(contents(db)).toEqual(before);
      expect(schema(db)).toEqual(schemaBefore);
      expect(hasIndex(db)).toBe(true);
      if (extentBefore !== undefined) expect(olderExtent(db, 6)).toEqual(extentBefore);
      expectHealthy(db);
    },
  );

  it("counts the same shown messages with the index and reads the count through it", () => {
    const db = databaseAt(VERSION - 1);
    seed(db, VERSION - 1);
    const before = [olderExtent(db, 6), olderExtent(db, 4), olderExtent(db, 2)];
    expect(before).toEqual([
      { older_count: 3, oldest_at: "2026-11-02T10:00:00.000Z" },
      { older_count: 2, oldest_at: "2026-11-02T10:00:00.000Z" },
      { older_count: 0, oldest_at: "2026-11-02T10:00:00.000Z" },
    ]);
    expect(olderExtentPlan(db).some((detail) => detail.includes(INDEX))).toBe(false);
    migrateToIndex(db);
    expect([olderExtent(db, 6), olderExtent(db, 4), olderExtent(db, 2)]).toEqual(before);
    expect(
      olderExtentPlan(db).filter((detail) => /USING (COVERING )?INDEX channel_messages_shown_sequence\b/.test(detail)),
    ).toHaveLength(2);
  });

  it("rolls back the index and the marker after a late failure, then retries", () => {
    const db = databaseAt(VERSION - 1);
    seed(db, VERSION - 1);
    const before = contents(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=${VERSION}
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow(`migration to version ${VERSION} failed`);
    expect(contents(db)).toEqual(before);
    expect(hasIndex(db)).toBe(false);
    expect(db.prepare("SELECT version FROM schema_migrations WHERE version=?").all(VERSION)).toEqual([]);
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    db.exec("DROP TRIGGER fail_marker");
    migrateToIndex(db);
    expect(contents(db)).toEqual(before);
    expect(hasIndex(db)).toBe(true);
    expectHealthy(db);
  });

  it("rolls back when the index name is taken, then retries", () => {
    const db = databaseAt(VERSION - 1);
    seed(db, VERSION - 1);
    const before = contents(db);
    db.exec(`CREATE TABLE ${INDEX} (conflict TEXT)`);
    expect(() => migrateOpenBotDatabase(db)).toThrow(`migration to version ${VERSION} failed`);
    expect(db.prepare("SELECT version FROM schema_migrations WHERE version=?").all(VERSION)).toEqual([]);
    expect(hasIndex(db)).toBe(false);
    db.exec(`DROP TABLE ${INDEX}`);
    expect(contents(db)).toEqual(before);
    migrateToIndex(db);
    expect(contents(db)).toEqual(before);
    expect(hasIndex(db)).toBe(true);
    expectHealthy(db);
  });

  it("rejects newer and incomplete migration histories before it adds the index", () => {
    const db = databaseAt(VERSION - 1);
    seed(db, VERSION - 1);
    const before = contents(db);
    db.prepare("INSERT INTO schema_migrations VALUES(?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow(NewerDatabaseError);
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(LATEST_SCHEMA_VERSION + 1);
    db.exec("DELETE FROM schema_migrations WHERE version=20");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 20");
    expect(contents(db)).toEqual(before);
    expect(hasIndex(db)).toBe(false);
  });

  it("adds the index to a new database", () => {
    const db = new DatabaseSync(":memory:");
    databases.push(db);
    migrateOpenBotDatabase(db);
    expect(hasIndex(db)).toBe(true);
    expectHealthy(db, LATEST_SCHEMA_VERSION);
  });
});
