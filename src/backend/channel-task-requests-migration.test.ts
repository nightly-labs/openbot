// @vitest-environment node
import type { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import {
  actualRows,
  buildDatabaseAtVersion,
  expectedRowsAfterUpgrade,
  healthProblems,
  latestAppliedVersion,
  openHarnessDatabase,
  readTableRows,
  seedEveryTable,
  sortedRows,
} from "./migration-harness";
import { LATEST_SCHEMA_VERSION, migrateOpenBotDatabase } from "./openbot-database-schema";

const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

function legacyDatabase(): DatabaseSync {
  const database = openHarnessDatabase();
  databases.push(database);
  buildDatabaseAtVersion(database, 74);
  seedEveryTable(database);
  return database;
}

describe("channel task request migration", () => {
  it("backfills a held reply follow-up separately from the original reply message", () => {
    const db = legacyDatabase();
    migrateOpenBotDatabase(db);

    expect(
      db
        .prepare(
          "SELECT message_id, is_origin FROM projection_channel_task_requests WHERE task_id = ? ORDER BY message_id",
        )
        .all("task_id-0"),
    ).toEqual([
      { message_id: "channel-reply-original", is_origin: 1 },
      { message_id: "earlier-follow-up", is_origin: 0 },
      { message_id: "held-reply-follow-up", is_origin: 0 },
      { message_id: "latest-request", is_origin: 0 },
    ]);
  });

  it("rolls back the projection, backfill and marker when the migration fails, then retries", () => {
    const db = legacyDatabase();
    const before = readTableRows(db);
    const expected = expectedRowsAfterUpgrade(before, 74, 75);
    db.exec(`CREATE TEMP TRIGGER fail_channel_request_marker AFTER INSERT ON schema_migrations WHEN new.version = 75
      BEGIN SELECT RAISE(ABORT, 'backfill marker failed'); END;`);

    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 75 failed");
    expect(latestAppliedVersion(db)).toBe(74);
    expect(readTableRows(db)).toEqual(before);
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    expect(healthProblems(db)).toEqual([]);

    db.exec("DROP TRIGGER fail_channel_request_marker");
    migrateOpenBotDatabase(db);
    expect(latestAppliedVersion(db)).toBe(LATEST_SCHEMA_VERSION);
    expect(actualRows(db, expected)).toEqual(sortedRows(expected));
    expect(healthProblems(db)).toEqual([]);
  });
});
