import type { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { migratedDatabase, migration } from "./sqlite-d1";

const databases: DatabaseSync[] = [];

afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

const MIGRATION = "0088_billing_history_events.sql";

function beforeMigration(): DatabaseSync {
  const database = migratedDatabase("0087_ingress_signal_home.sql");
  databases.push(database);
  database.exec(`
    INSERT INTO users(id, identity_key, email, created_at, updated_at) VALUES
      ('owner', 'email:owner@example.test', 'owner@example.test', 1, 1),
      ('other', 'email:other@example.test', 'other@example.test', 1, 1);
    INSERT INTO billing_analytics_events(
      source_key, profile_id, event_name, properties_json, event_timestamp, status, attempts, next_attempt_at,
      claimed_at, claim_token, last_status, last_error, created_at, updated_at
    ) VALUES
      ('billing:invoice:in_1:paid', 'owner', 'billing_action', '{"action":"payment_succeeded"}', 10, 'pending',
       0, 0, NULL, NULL, NULL, NULL, 10, 10),
      ('revenue:invoice:in_1:paid', 'owner', 'revenue', '{"amount_usd":2000}', 10, 'sending', 1, 20, 15,
       'claim_1', NULL, NULL, 10, 15),
      ('billing:invoice:in_2:paid', 'owner', 'billing_action', '{"action":"payment_succeeded"}', 11, 'sent', 1,
       0, NULL, NULL, 200, NULL, 11, 12),
      ('revenue:invoice:in_3:paid', 'owner', 'revenue', '{"amount_usd":900}', 12, 'uncertain', 3, 40, NULL,
       NULL, 503, 'timeout', 12, 30),
      ('billing:refund:re_1:succeeded', 'owner', 'billing_action', '{"action":"payment_refunded"}', 13,
       'rejected', 5, 90, NULL, NULL, 400, 'invalid_event', 13, 50),
      ('snapshot:2026-11-29', NULL, 'billing_snapshot', '{"mrr":100}', 14, 'sent', 1, 0, NULL, NULL, 200, NULL,
       14, 14),
      ('billing:invoice:in_4:paid', 'other', 'billing_action', '{"action":"payment_succeeded"}', 15, 'pending',
       2, 60, NULL, NULL, 429, 'rate_limited', 15, 16);
  `);
  return database;
}

const events = (database: DatabaseSync) =>
  database.prepare("SELECT * FROM billing_analytics_events ORDER BY source_key").all();
const columns = (database: DatabaseSync) => database.prepare("PRAGMA table_info(billing_analytics_events)").all();
const indexes = (database: DatabaseSync) =>
  database
    .prepare(
      `SELECT name, sql FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL
       AND tbl_name = 'billing_analytics_events' ORDER BY name`,
    )
    .all()
    .map((index) => ({
      name: index.name,
      sql: String(index.sql).replace("IF NOT EXISTS ", "").replace(/\s+/gu, " "),
    }));
const triggers = (database: DatabaseSync) =>
  database
    .prepare(
      "SELECT name, tbl_name FROM sqlite_master WHERE type = 'trigger' AND sql LIKE '%billing_analytics_events%'",
    )
    .all();

function insertEvent(database: DatabaseSync, sourceKey: string, eventName: string): void {
  database
    .prepare(
      `INSERT INTO billing_analytics_events(
         source_key, profile_id, event_name, properties_json, event_timestamp, created_at, updated_at
       ) VALUES (?, 'owner', ?, '{}', 20, 20, 20)`,
    )
    .run(sourceKey, eventName);
}

describe("billing history events migration", () => {
  it("keeps every outbox row with its status, attempts and times, and the same columns and indexes", () => {
    const database = beforeMigration();
    const before = { events: events(database), columns: columns(database), indexes: indexes(database) };

    database.exec("BEGIN");
    database.exec(migration(MIGRATION));
    database.exec("COMMIT");

    expect(events(database)).toEqual(before.events);
    expect(columns(database)).toEqual(before.columns);
    expect(indexes(database)).toEqual(before.indexes);
    expect(before.indexes.map((index) => index.name)).toEqual([
      "billing_analytics_events_profile",
      "billing_analytics_events_ready",
      "billing_analytics_events_sending",
    ]);
    expect(triggers(database)).toEqual([{ name: "billing_analytics_events_user_deleted", tbl_name: "users" }]);
    expect(database.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(database.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
  });

  it("accepts billing_history and the writes of the old Worker, and refuses an unknown event", () => {
    const database = beforeMigration();
    database.exec(migration(MIGRATION));

    insertEvent(database, "history:invoice:in_1:paid", "billing_history");
    insertEvent(database, "billing:invoice:in_5:paid", "billing_action");
    insertEvent(database, "revenue:invoice:in_5:paid", "revenue");
    insertEvent(database, "snapshot:2026-11-30", "billing_snapshot");

    expect(
      database
        .prepare(
          `SELECT event_name, status, attempts, next_attempt_at FROM billing_analytics_events
           WHERE source_key = 'history:invoice:in_1:paid'`,
        )
        .get(),
    ).toEqual({ event_name: "billing_history", status: "pending", attempts: 0, next_attempt_at: 0 });
    expect(() => insertEvent(database, "other:1", "billing_other")).toThrow(/CHECK constraint failed/u);
    expect(() =>
      database.exec("UPDATE billing_analytics_events SET status = 'lost' WHERE source_key = 'snapshot:2026-11-30'"),
    ).toThrow(/CHECK constraint failed/u);
    expect(() =>
      database.exec("UPDATE billing_analytics_events SET attempts = -1 WHERE source_key = 'snapshot:2026-11-30'"),
    ).toThrow(/CHECK constraint failed/u);
    expect(() => insertEvent(database, "history:invoice:in_1:paid", "billing_history")).toThrow(
      /UNIQUE constraint failed/u,
    );
  });

  it("still rejects the unsent events of a deleted account and clears its profile", () => {
    const database = beforeMigration();
    database.exec(migration(MIGRATION));
    insertEvent(database, "history:invoice:in_1:paid", "billing_history");

    database.exec("DELETE FROM users WHERE id = 'owner'");

    expect(
      database
        .prepare(
          `SELECT source_key, profile_id, status, claimed_at, claim_token, last_error FROM billing_analytics_events
           WHERE source_key <> 'snapshot:2026-11-29' ORDER BY source_key`,
        )
        .all(),
    ).toEqual([
      {
        source_key: "billing:invoice:in_1:paid",
        profile_id: null,
        status: "rejected",
        claimed_at: null,
        claim_token: null,
        last_error: "profile_deleted",
      },
      {
        source_key: "billing:invoice:in_2:paid",
        profile_id: null,
        status: "sent",
        claimed_at: null,
        claim_token: null,
        last_error: null,
      },
      {
        source_key: "billing:invoice:in_4:paid",
        profile_id: "other",
        status: "pending",
        claimed_at: null,
        claim_token: null,
        last_error: "rate_limited",
      },
      {
        source_key: "billing:refund:re_1:succeeded",
        profile_id: null,
        status: "rejected",
        claimed_at: null,
        claim_token: null,
        last_error: "profile_deleted",
      },
      {
        source_key: "history:invoice:in_1:paid",
        profile_id: null,
        status: "rejected",
        claimed_at: null,
        claim_token: null,
        last_error: "profile_deleted",
      },
      {
        source_key: "revenue:invoice:in_1:paid",
        profile_id: null,
        status: "rejected",
        claimed_at: null,
        claim_token: null,
        last_error: "profile_deleted",
      },
      {
        source_key: "revenue:invoice:in_3:paid",
        profile_id: null,
        status: "rejected",
        claimed_at: null,
        claim_token: null,
        last_error: "profile_deleted",
      },
    ]);
  });
});
