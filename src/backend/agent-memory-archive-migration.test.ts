// @vitest-environment node
import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { LATEST_SCHEMA_VERSION, migrateOpenBotDatabase } from "./openbot-database-schema";

const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
});

const SOURCES = Array.from({ length: 77 }, (_, index) => index + 8);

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

function seed(db: DatabaseSync): void {
  const insert = db.prepare(`INSERT INTO projection_agent_memories
    (memory_id, agent_id, text, normalized_text, origin, source_turn_id, created_at, updated_at, last_event_sequence)
    VALUES (?, ?, ?, ?, ?, ?, '2026-01-01T00:00:00.000Z', '2026-01-02T00:00:00.000Z', ?)`);
  insert.run("memory-1", "chief", 'Use the client VPN 界"\\', 'Use the client VPN 界"\\', "manual", null, 2);
  insert.run(
    "memory-2",
    "research",
    "The report is due on Fridays.",
    "The report is due on Fridays.",
    "automatic",
    "turn-1",
    3,
  );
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

function withActiveMemories(before: Contents): Contents {
  return {
    ...before,
    proactive_assistance: [],
    proactive_assistance_accounts: [],
    projection_agent_memories: (before.projection_agent_memories ?? []).map((row) => ({
      ...row,
      archived_at: null,
      last_used_at: null,
    })),
  };
}

function columns(db: DatabaseSync): string[] {
  return db
    .prepare("PRAGMA table_info(projection_agent_memories)")
    .all()
    .map((column) => String(column.name));
}

function expectHealthy(db: DatabaseSync): void {
  expect(db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get()).toEqual({
    version: LATEST_SCHEMA_VERSION,
  });
  expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
  expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  expect(db.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
}

describe("agent memory archive migration", () => {
  for (const source of SOURCES) {
    it(`keeps every row from released schema ${source}, and each memory stays active`, () => {
      const db = databaseAt(source);
      seed(db);
      if (source < 84) migrateUpTo(db, 84);
      const before = contents(db);
      migrateOpenBotDatabase(db);
      expect(contents(db)).toEqual(withActiveMemories(before));
      expect(columns(db)).toEqual(expect.arrayContaining(["archived_at", "last_used_at"]));
      expect(
        db
          .prepare(
            `SELECT m.memory_id FROM agent_memory_search JOIN projection_agent_memories m
             ON m.rowid = agent_memory_search.rowid WHERE agent_memory_search MATCH '"Fridays"'`,
          )
          .all(),
      ).toEqual([{ memory_id: "memory-2" }]);
      expectHealthy(db);
    });
  }

  it("rolls back both columns and the marker after a late failure, then retries", () => {
    const db = databaseAt(84);
    seed(db);
    const before = contents(db);
    const columnsBefore = columns(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=85
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 85 failed");
    expect(contents(db)).toEqual(before);
    expect(columns(db)).toEqual(columnsBefore);
    expect(db.prepare("SELECT version FROM schema_migrations WHERE version=85").all()).toEqual([]);
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    db.exec("DROP TRIGGER fail_marker");
    migrateOpenBotDatabase(db);
    expect(contents(db)).toEqual(withActiveMemories(before));
    expectHealthy(db);
  });

  it("keeps a column and its value that a development build added before the marker", () => {
    const db = databaseAt(84);
    seed(db);
    db.exec("ALTER TABLE projection_agent_memories ADD COLUMN archived_at TEXT");
    db.exec("UPDATE projection_agent_memories SET archived_at='2026-12-01T00:00:00.000Z' WHERE memory_id='memory-2'");
    migrateOpenBotDatabase(db);
    expect(columns(db).filter((name) => name === "archived_at" || name === "last_used_at")).toEqual([
      "archived_at",
      "last_used_at",
    ]);
    expect(
      db.prepare("SELECT memory_id, archived_at, last_used_at FROM projection_agent_memories ORDER BY memory_id").all(),
    ).toEqual([
      { memory_id: "memory-1", archived_at: null, last_used_at: null },
      { memory_id: "memory-2", archived_at: "2026-12-01T00:00:00.000Z", last_used_at: null },
    ]);
    expectHealthy(db);
  });

  it("rejects newer and incomplete migration histories before it adds the columns", () => {
    const db = databaseAt(84);
    seed(db);
    const before = contents(db);
    const columnsBefore = columns(db);
    db.prepare("INSERT INTO schema_migrations VALUES (?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow("newer than this application supports");
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(LATEST_SCHEMA_VERSION + 1);
    db.exec("DELETE FROM schema_migrations WHERE version = 60");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 60");
    expect(contents(db)).toEqual(before);
    expect(columns(db)).toEqual(columnsBefore);
  });

  it("refuses to open a newer database after the archive migration", () => {
    const db = databaseAt(84);
    seed(db);
    migrateOpenBotDatabase(db);
    const after = contents(db);
    db.prepare("INSERT INTO schema_migrations VALUES (?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow("newer than this application supports");
    expect(contents(db)).toEqual(after);
  });

  it("gives a new database the same columns as an upgraded one", () => {
    const upgraded = databaseAt(84);
    migrateOpenBotDatabase(upgraded);
    const created = new DatabaseSync(":memory:");
    databases.push(created);
    migrateOpenBotDatabase(created);
    expect(columns(created)).toEqual(columns(upgraded));
  });

  it("keeps selection revisions unchanged when only archive or use metadata updates", () => {
    const db = databaseAt(84);
    seed(db);
    migrateOpenBotDatabase(db);
    const revisionOf = (memoryId: string) =>
      Number(db.prepare("SELECT revision FROM agent_memory_selections WHERE memory_id=?").get(memoryId)?.revision);
    const before = revisionOf("memory-2");
    db.prepare("UPDATE projection_agent_memories SET last_used_at=? WHERE memory_id='memory-2'").run(
      "2026-12-18T00:00:00.000Z",
    );
    db.prepare("UPDATE projection_agent_memories SET archived_at=? WHERE memory_id='memory-2'").run(
      "2026-12-18T01:00:00.000Z",
    );
    expect(revisionOf("memory-2")).toBe(before);
    db.prepare("UPDATE projection_agent_memories SET text=? WHERE memory_id='memory-2'").run(
      "The report is due on Mondays.",
    );
    expect(revisionOf("memory-2")).toBe(before + 1);
    expect(
      db
        .prepare(
          `SELECT m.memory_id FROM agent_memory_search JOIN projection_agent_memories m
           ON m.rowid = agent_memory_search.rowid WHERE agent_memory_search MATCH '"Mondays"'`,
        )
        .all(),
    ).toEqual([{ memory_id: "memory-2" }]);
  });
});
