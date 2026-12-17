// @vitest-environment node

import type { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildDatabaseAtVersion,
  healthProblems,
  latestAppliedVersion,
  openHarnessDatabase,
  query,
  readTableRows,
  releasedDatabaseCases,
  seedEveryTable,
} from "./migration-harness";
import { LATEST_SCHEMA_VERSION, migrateOpenBotDatabase, NewerDatabaseError } from "./openbot-database-schema";

const VERSION = 82;
const SOURCES = new Set([VERSION - 1]);
for (const released of releasedDatabaseCases()) {
  const version = released.migrations.at(-1);
  if (version && version >= 8 && version < VERSION) SOURCES.add(version);
}

const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
});

function open(version?: number): DatabaseSync {
  const db = openHarnessDatabase();
  databases.push(db);
  if (version !== undefined) {
    buildDatabaseAtVersion(db, version);
    seedEveryTable(db);
    migrateOpenBotDatabase(db, { throughVersion: VERSION - 1 });
  }
  return db;
}

function expectHealthy(db: DatabaseSync): void {
  expect(latestAppliedVersion(db)).toBe(VERSION);
  expect(query(db, "PRAGMA foreign_keys")).toEqual([{ foreign_keys: 1 }]);
  expect(healthProblems(db)).toEqual([]);
}

describe("proactive follow-up migration", () => {
  it.each([...SOURCES])("keeps all data from schema %i and starts with no member enrolled", (version) => {
    const db = open(version);
    const expected = readTableRows(db);
    expected.set("proactive_follow_ups", { columns: ["member_id", "state_json", "next_due_at"], rows: [] });
    migrateOpenBotDatabase(db, { throughVersion: VERSION });
    expect(readTableRows(db)).toEqual(expected);
    expectHealthy(db);
  });

  it("rolls back the table and index if the marker fails and permits a retry", () => {
    const db = open(VERSION - 1);
    const before = readTableRows(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=${VERSION}
      BEGIN SELECT RAISE(ABORT, 'fixture failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow(`migration to version ${VERSION} failed`);
    expect(latestAppliedVersion(db)).toBe(VERSION - 1);
    expect(query(db, "SELECT name FROM sqlite_master WHERE tbl_name = 'proactive_follow_ups'")).toEqual([]);
    expect(readTableRows(db)).toEqual(before);
    expect(query(db, "PRAGMA foreign_keys")).toEqual([{ foreign_keys: 1 }]);
    db.exec("DROP TRIGGER fail_marker");
    migrateOpenBotDatabase(db, { throughVersion: VERSION });
    expect(query(db, "SELECT * FROM proactive_follow_ups")).toEqual([]);
    expectHealthy(db);
  });

  it("refuses a downgrade and an incomplete history before it changes the database", () => {
    const db = open(VERSION - 1);
    const before = readTableRows(db);
    db.prepare("INSERT INTO schema_migrations VALUES (?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow(NewerDatabaseError);
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(LATEST_SCHEMA_VERSION + 1);
    db.exec("DELETE FROM schema_migrations WHERE version = 20");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 20");
    expect(readTableRows(db)).toEqual(before);
  });

  it("keeps separate member records on a new install and when it runs again", () => {
    const db = open();
    migrateOpenBotDatabase(db, { throughVersion: VERSION });
    const insert = db.prepare("INSERT INTO proactive_follow_ups VALUES (?, ?, ?)");
    insert.run("member-a", '{"title":"報告"}', "2026-12-15T10:00:00.000Z");
    insert.run("member-b", "{}", null);
    expect(() => insert.run("member-a", "{}", null)).toThrow("UNIQUE");
    expect(() => insert.run("member-c", "{", null)).toThrow("CHECK");
    const before = readTableRows(db);
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(VERSION);
    migrateOpenBotDatabase(db, { throughVersion: VERSION });
    expect(readTableRows(db)).toEqual(before);
    expectHealthy(db);
  });
});
