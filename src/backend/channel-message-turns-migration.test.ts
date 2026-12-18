// @vitest-environment node

import type { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { CHANNEL_MESSAGES_OF_TURNS_SQL } from "./channel-store";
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

const VERSION = 83;
const INDEX = "channel_messages_turn";
const SOURCES = new Set([VERSION - 1]);
for (const released of releasedDatabaseCases()) {
  const version = released.migrations.at(-1);
  if (version && version >= 18 && version < VERSION) SOURCES.add(version);
}

const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
});

function open(version: number): DatabaseSync {
  const db = openHarnessDatabase();
  databases.push(db);
  buildDatabaseAtVersion(db, version);
  seedEveryTable(db);
  seedTurns(db);
  migrateOpenBotDatabase(db, { throughVersion: VERSION - 1 });
  return db;
}

function channelId(db: DatabaseSync): string {
  const [row] = query(db, "SELECT channel_id FROM projection_channels ORDER BY channel_id LIMIT 1");
  if (typeof row?.channel_id !== "string") throw new Error("The fixture has no channel.");
  return row.channel_id;
}

type SeedMessage = {
  readonly text: string;
  readonly turnId?: string;
  readonly itemType?: string;
  readonly author?: string;
};

function seedTurns(db: DatabaseSync): void {
  const channel = channelId(db);
  const insert = db.prepare(
    "INSERT INTO projection_channel_messages (channel_id, message_id, sequence, message_json) VALUES (?, ?, ?, ?)",
  );
  const message = (id: string, sequence: number, body: SeedMessage) =>
    insert.run(channel, id, sequence, JSON.stringify({ id, channelId: channel, sequence, message: body }));
  message("turn-work", 9001, { turnId: "turn-a", itemType: "commentary", text: "working" });
  message("turn-answer", 9002, { turnId: "turn-a", author: "assistant", text: "done" });
  message("turn-mention", 9003, { text: "see turn-b and turn-a" });
  message("turn-deleted", 9004, { turnId: "turn-b", text: "gone" });
  db.prepare(
    "UPDATE projection_channel_messages SET message_json = json_set(message_json, '$.deleted', 1) WHERE message_id = ?",
  ).run("turn-deleted");
  message("turn-other", 9005, { turnId: "turn-c", text: "other" });
  message("turn-early", 10, { turnId: "turn-a", text: "before the reset" });
}

function turnMessages(db: DatabaseSync, turns: readonly string[]): readonly string[] {
  return query(db, CHANNEL_MESSAGES_OF_TURNS_SQL, JSON.stringify(turns), channelId(db), 9000).map((row) =>
    String(row.message_json),
  );
}

function indexes(db: DatabaseSync): readonly unknown[] {
  return query(db, "SELECT name FROM sqlite_master WHERE type = 'index' AND name = ?", INDEX);
}

function expectHealthy(db: DatabaseSync): void {
  expect(latestAppliedVersion(db)).toBe(VERSION);
  expect(query(db, "PRAGMA foreign_keys")).toEqual([{ foreign_keys: 1 }]);
  expect(healthProblems(db)).toEqual([]);
}

describe("channel message turns migration", () => {
  it.each([...SOURCES])("keeps all data from schema %i and gives the same turn answers", (version) => {
    const db = open(version);
    const before = readTableRows(db);
    const answers = turnMessages(db, ["turn-a", "turn-b", "turn-a"]);
    migrateOpenBotDatabase(db, { throughVersion: VERSION });
    expect(readTableRows(db)).toEqual(before);
    expect(turnMessages(db, ["turn-a", "turn-b", "turn-a"])).toEqual(answers);
    expect(answers.map((json) => JSON.parse(json).id)).toEqual(["turn-work", "turn-answer"]);
    expect(indexes(db)).toEqual([{ name: INDEX }]);
    expectHealthy(db);
  });

  it("finds turn messages through the new index", () => {
    const db = open(VERSION - 1);
    migrateOpenBotDatabase(db, { throughVersion: VERSION });
    const plan = query(db, `EXPLAIN QUERY PLAN ${CHANNEL_MESSAGES_OF_TURNS_SQL}`, "[]", "channel", 0)
      .map((row) => String(row.detail))
      .join("\n");
    expect(plan).toContain(`USING INDEX ${INDEX}`);
  });

  it("rolls back the index if the marker fails and permits a retry", () => {
    const db = open(VERSION - 1);
    const before = readTableRows(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=${VERSION}
      BEGIN SELECT RAISE(ABORT, 'fixture failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow(`migration to version ${VERSION} failed`);
    expect(latestAppliedVersion(db)).toBe(VERSION - 1);
    expect(indexes(db)).toEqual([]);
    expect(readTableRows(db)).toEqual(before);
    db.exec("DROP TRIGGER fail_marker");
    migrateOpenBotDatabase(db, { throughVersion: VERSION });
    expect(readTableRows(db)).toEqual(before);
    expect(indexes(db)).toEqual([{ name: INDEX }]);
    expectHealthy(db);
  });

  it("rolls back when the index name is taken, then retries", () => {
    const db = open(VERSION - 1);
    const before = readTableRows(db);
    db.exec(`CREATE TABLE ${INDEX} (conflict TEXT)`);
    expect(() => migrateOpenBotDatabase(db)).toThrow(`migration to version ${VERSION} failed`);
    expect(latestAppliedVersion(db)).toBe(VERSION - 1);
    expect(indexes(db)).toEqual([]);
    db.exec(`DROP TABLE ${INDEX}`);
    migrateOpenBotDatabase(db, { throughVersion: VERSION });
    expect(readTableRows(db)).toEqual(before);
    expect(indexes(db)).toEqual([{ name: INDEX }]);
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
    expect(indexes(db)).toEqual([]);
  });

  it("keeps the data when it runs again", () => {
    const db = open(VERSION - 1);
    migrateOpenBotDatabase(db, { throughVersion: VERSION });
    const before = readTableRows(db);
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(VERSION);
    migrateOpenBotDatabase(db, { throughVersion: VERSION });
    expect(readTableRows(db)).toEqual(before);
    expect(indexes(db)).toEqual([{ name: INDEX }]);
    expectHealthy(db);
  });
});
