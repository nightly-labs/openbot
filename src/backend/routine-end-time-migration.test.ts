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
  type TableRows,
} from "./migration-harness";
import { LATEST_SCHEMA_VERSION, migrateOpenBotDatabase, NewerDatabaseError } from "./openbot-database-schema";

const VERSION = 87;
const END_COLUMNS = ["ends_at", "ended_at", "end_reason"];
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

function withNoEndTime(before: TableRows): TableRows {
  const expected: TableRows = new Map(before);
  const routines = before.get("projection_agent_routines");
  if (!routines) throw new Error("The fixture has no agent routine table.");
  expected.set("projection_agent_routines", {
    columns: [...routines.columns, ...END_COLUMNS],
    rows: routines.rows.map((row) => ({ ...row, ends_at: null, ended_at: null, end_reason: null })),
  });
  return expected;
}

function routineColumns(db: DatabaseSync, table = "projection_agent_routines"): string[] {
  return query(db, `PRAGMA table_info(${table})`).map((row) => String(row.name));
}

function expectHealthy(db: DatabaseSync): void {
  expect(latestAppliedVersion(db)).toBe(VERSION);
  expect(query(db, "PRAGMA foreign_keys")).toEqual([{ foreign_keys: 1 }]);
  expect(healthProblems(db)).toEqual([]);
}

describe("agent routine end time migration", () => {
  it.each([...SOURCES])("keeps all data from schema %i and gives no routine an end time", (version) => {
    const db = open(version);
    const before = readTableRows(db);
    expect(before.get("projection_agent_routines")?.rows.length).toBeGreaterThan(0);
    migrateOpenBotDatabase(db, { throughVersion: VERSION });
    expect(readTableRows(db)).toEqual(withNoEndTime(before));
    expect(routineColumns(db, "projection_channel_routines")).not.toContain("ends_at");
    expectHealthy(db);
  });

  it("rolls back the columns if the marker fails and permits a retry", () => {
    const db = open(VERSION - 1);
    const before = readTableRows(db);
    const columnsBefore = routineColumns(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=${VERSION}
      BEGIN SELECT RAISE(ABORT, 'fixture failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow(`migration to version ${VERSION} failed`);
    expect(latestAppliedVersion(db)).toBe(VERSION - 1);
    expect(routineColumns(db)).toEqual(columnsBefore);
    expect(readTableRows(db)).toEqual(before);
    expect(query(db, "PRAGMA foreign_keys")).toEqual([{ foreign_keys: 1 }]);
    db.exec("DROP TRIGGER fail_marker");
    migrateOpenBotDatabase(db, { throughVersion: VERSION });
    expect(readTableRows(db)).toEqual(withNoEndTime(before));
    expectHealthy(db);
  });

  it("keeps a column and its value that a development build added before the marker", () => {
    const db = open(VERSION - 1);
    db.exec("ALTER TABLE projection_agent_routines ADD COLUMN ends_at TEXT");
    db.exec("UPDATE projection_agent_routines SET ends_at = '2026-12-24T18:00:00.000Z'");
    migrateOpenBotDatabase(db, { throughVersion: VERSION });
    expect(routineColumns(db).filter((name) => END_COLUMNS.includes(name))).toEqual(END_COLUMNS);
    const ends = query(db, "SELECT DISTINCT ends_at, ended_at, end_reason FROM projection_agent_routines");
    expect(ends).toEqual([{ ends_at: "2026-12-24T18:00:00.000Z", ended_at: null, end_reason: null }]);
    expectHealthy(db);
  });

  it("refuses a downgrade and an incomplete history before it changes the database", () => {
    const db = open(VERSION - 1);
    const before = readTableRows(db);
    const columnsBefore = routineColumns(db);
    db.prepare("INSERT INTO schema_migrations VALUES (?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow(NewerDatabaseError);
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(LATEST_SCHEMA_VERSION + 1);
    db.exec("DELETE FROM schema_migrations WHERE version = 20");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 20");
    expect(readTableRows(db)).toEqual(before);
    expect(routineColumns(db)).toEqual(columnsBefore);
  });

  it("stores an end and refuses an unknown reason on a new install and when it runs again", () => {
    const db = open();
    migrateOpenBotDatabase(db, { throughVersion: VERSION });
    const stamp = "2026-12-19T09:00:00.000Z";
    db.prepare(
      `INSERT INTO projection_agent_routines (routine_id, agent_id, name, instruction, active, timezone, created_at,
         updated_at, last_event_sequence, ends_at, ended_at, end_reason)
       VALUES ('watch', 'chief', 'Watch the deploy', 'Tell me when it is live. 界', 0, 'UTC', ?, ?, 1, ?, ?, 'cutoff')`,
    ).run(stamp, stamp, "2026-12-19T18:00:00.000Z", "2026-12-19T18:00:00.000Z");
    expect(() =>
      db.exec("UPDATE projection_agent_routines SET end_reason = 'expired' WHERE routine_id = 'watch'"),
    ).toThrow("CHECK");
    const before = readTableRows(db);
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(VERSION);
    migrateOpenBotDatabase(db, { throughVersion: VERSION });
    expect(readTableRows(db)).toEqual(before);
    expectHealthy(db);
  });
});
