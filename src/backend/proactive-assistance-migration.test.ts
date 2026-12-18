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

const VERSION = 86;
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

describe("proactive assistance migration", () => {
  it.each([...SOURCES])("keeps all data from schema %i and starts with no member enrolled", (version) => {
    const db = open(version);
    const expected = readTableRows(db);
    expected.set("proactive_assistance", { columns: ["member_id", "state_json"], rows: [] });
    expected.set("proactive_assistance_accounts", { columns: ["provider_key", "state_json"], rows: [] });
    migrateOpenBotDatabase(db, { throughVersion: VERSION });
    expect(readTableRows(db)).toEqual(expected);
    expectHealthy(db);
  });

  it("rolls back both tables if the marker fails and permits a retry", () => {
    const db = open(VERSION - 1);
    const before = readTableRows(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=${VERSION}
      BEGIN SELECT RAISE(ABORT, 'fixture failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow(`migration to version ${VERSION} failed`);
    expect(latestAppliedVersion(db)).toBe(VERSION - 1);
    expect(
      query(
        db,
        "SELECT name FROM sqlite_master WHERE tbl_name IN ('proactive_assistance','proactive_assistance_accounts')",
      ),
    ).toEqual([]);
    expect(readTableRows(db)).toEqual(before);
    expect(query(db, "PRAGMA foreign_keys")).toEqual([{ foreign_keys: 1 }]);
    db.exec("DROP TRIGGER fail_marker");
    migrateOpenBotDatabase(db, { throughVersion: VERSION });
    expect(query(db, "SELECT * FROM proactive_assistance")).toEqual([]);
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
    const insert = db.prepare("INSERT INTO proactive_assistance VALUES (?, ?)");
    insert.run("member-a", '{"title":"報告"}');
    insert.run("member-b", "{}");
    expect(() => insert.run("member-a", "{}")).toThrow("UNIQUE");
    expect(() => insert.run("member-c", "{")).toThrow("CHECK");
    db.prepare("INSERT INTO proactive_assistance_accounts VALUES (?, ?)").run("provider", '{"limit":50}');
    const before = readTableRows(db);
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(VERSION);
    migrateOpenBotDatabase(db, { throughVersion: VERSION });
    expect(readTableRows(db)).toEqual(before);
    expectHealthy(db);
  });
});
