import type { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { authRetentionOperations, authRetentionSelect } from "../src/server/auth-data-retention";
import { RECORD_DELIVERY_EVENT_SQL } from "../src/server/mail-delivery-record";
import {
  ACCOUNT_ADDRESS_SQL,
  COUNT_RECIPIENT_SEND_SQL,
  HUMAN_CHECKS_TODAY_SQL,
  NEW_ADDRESS_SENDS_SQL,
  RECORD_HUMAN_CHECK_SQL,
  SUPPRESS_SQL,
  SUPPRESSION_SQL,
} from "../src/server/mail-guard";
import { MAIL_DELIVERY_COUNTS_SQL } from "../src/server/mail-reputation-alert";
import { migratedDatabase, migration } from "./sqlite-d1";

const databases: DatabaseSync[] = [];

afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

const MIGRATION = "0106_mail_guard.sql";
const HUMAN_CHECKS_MIGRATION = "0109_mail_human_checks.sql";
const RELEASED_COUNT_RECIPIENT_SEND_SQL = `INSERT INTO mail_recipient_days(address_hash, day, sends) VALUES (?1, ?2, 1)
  ON CONFLICT(address_hash, day) DO UPDATE SET sends = sends + 1 WHERE sends < ?3
  RETURNING sends`;

function before(): DatabaseSync {
  const database = migratedDatabase("0105~");
  databases.push(database);
  return database;
}

function after(): DatabaseSync {
  const database = migratedDatabase("0109~");
  databases.push(database);
  return database;
}

function beforeHumanChecks(): DatabaseSync {
  const database = migratedDatabase("0108~");
  databases.push(database);
  return database;
}

function plan(database: DatabaseSync, sql: string): string {
  const parameters = Array.from(new Set(Array.from(sql.matchAll(/\?\d*/g), (match) => match[0])), () => null);
  return database
    .prepare(`EXPLAIN QUERY PLAN ${sql}`)
    .all(...parameters)
    .map((row) => String(row.detail))
    .join("\n");
}

describe("mail guard migration", () => {
  it("keeps every account and challenge, and runs again with no change", () => {
    const database = before();
    database.exec(`
      INSERT INTO users(id, identity_key, email, name, avatar_url, created_at, updated_at)
        VALUES ('ada', 'email:ada', 'ada@example.com', 'Ada', NULL, 1, 2),
               ('bo', 'email:bo', 'bo@example.com', NULL, NULL, 3, 4);
    `);
    const users = () => database.prepare("SELECT * FROM users ORDER BY id").all();
    const kept = users();
    database.exec(migration(MIGRATION));
    database.exec(
      SUPPRESS_SQL.replace("?1", "'hash'").replace("?2", "'bounce'").replaceAll("?3", "10").replace("?4", "'event'"),
    );
    database.exec(migration(MIGRATION));
    expect(users()).toEqual(kept);
    expect(database.prepare("SELECT address_hash, reason FROM mail_suppressions").all()).toEqual([
      { address_hash: "hash", reason: "bounce" },
    ]);
  });

  it("keeps a complaint when a bounce arrives later", () => {
    const database = after();
    const suppress = database.prepare(SUPPRESS_SQL);
    const read = () => database.prepare(SUPPRESSION_SQL).get("hash");
    suppress.run("hash", "bounce", 10, "e1");
    expect(read()).toEqual({ reason: "bounce", updated_at: 10 });
    suppress.run("hash", "complaint", 20, "e2");
    expect(read()).toEqual({ reason: "complaint", updated_at: 20 });
    suppress.run("hash", "bounce", 30, "e3");
    expect(read()).toEqual({ reason: "complaint", updated_at: 30 });
    database.prepare(RECORD_DELIVERY_EVENT_SQL).run("e3", "bounced", 30);
    suppress.run("hash", "bounce", 90, "e3");
    expect(read()).toEqual({ reason: "complaint", updated_at: 30 });
    expect(() => suppress.run("other", "spam", 40, "e4")).toThrow();
  });

  it("counts mail for each address and day up to the daily limit", () => {
    const database = after();
    const count = database.prepare(COUNT_RECIPIENT_SEND_SQL);
    expect(count.get("hash", 100, 2)).toEqual({ sends: 1 });
    expect(count.get("hash", 100, 2)).toEqual({ sends: 2 });
    expect(count.get("hash", 100, 2)).toBeUndefined();
    expect(count.get("hash", 101, 2)).toEqual({ sends: 1 });
    expect(count.get("other", 100, 2)).toEqual({ sends: 1 });
    expect(database.prepare(NEW_ADDRESS_SENDS_SQL).get("hash", 99)).toEqual({
      sends: 3,
      human_checks: 0,
      first_day: 100,
    });
    expect(database.prepare(NEW_ADDRESS_SENDS_SQL).get("hash", 100)).toEqual({
      sends: 1,
      human_checks: 0,
      first_day: 101,
    });
  });

  it("keeps each counted day when it adds human checks, and the released Worker still counts", () => {
    const database = beforeHumanChecks();
    const released = () => database.prepare(RELEASED_COUNT_RECIPIENT_SEND_SQL);
    released().get("hash", 100, 2);
    released().get("hash", 100, 2);
    released().get("other", 101, 2);
    database.exec(migration(HUMAN_CHECKS_MIGRATION));
    expect(
      database.prepare("SELECT address_hash, day, sends, human_checks FROM mail_recipient_days ORDER BY day").all(),
    ).toEqual([
      { address_hash: "hash", day: 100, sends: 2, human_checks: 0 },
      { address_hash: "other", day: 101, sends: 1, human_checks: 0 },
    ]);
    expect(released().get("hash", 100, 2)).toBeUndefined();
    expect(released().get("other", 101, 2)).toEqual({ sends: 2 });
    expect(released().get("new", 102, 2)).toEqual({ sends: 1 });
  });

  it("allows one more send for each human check, up to the daily limit of checks", () => {
    const database = after();
    const count = () => database.prepare(COUNT_RECIPIENT_SEND_SQL).get("hash", 100, 2);
    const check = () => database.prepare(RECORD_HUMAN_CHECK_SQL).get("hash", 100, 3);
    count();
    count();
    expect(count()).toBeUndefined();
    expect(check()).toEqual({ human_checks: 1 });
    expect(count()).toEqual({ sends: 3 });
    expect(count()).toBeUndefined();
    expect(check()).toEqual({ human_checks: 2 });
    expect(check()).toEqual({ human_checks: 3 });
    expect(check()).toBeUndefined();
    expect(database.prepare(HUMAN_CHECKS_TODAY_SQL).get("hash", 100)).toEqual({ human_checks: 3 });
    expect(database.prepare(RECORD_HUMAN_CHECK_SQL).get("fresh", 100, 3)).toEqual({ human_checks: 1 });
    expect(database.prepare(NEW_ADDRESS_SENDS_SQL).get("fresh", 99)).toEqual({
      sends: 0,
      human_checks: 1,
      first_day: null,
    });
    expect(database.prepare(NEW_ADDRESS_SENDS_SQL).get("hash", 99)).toEqual({
      sends: 3,
      human_checks: 3,
      first_day: 100,
    });
  });

  it("records each delivery event once", () => {
    const database = after();
    const record = database.prepare(RECORD_DELIVERY_EVENT_SQL);
    expect(record.run("event-1", "sent", 10).changes).toBe(1);
    expect(record.run("event-1", "bounced", 20).changes).toBe(0);
    record.run("event-2", "bounced", 20);
    expect(database.prepare(MAIL_DELIVERY_COUNTS_SQL).all(0)).toEqual(
      expect.arrayContaining([
        { kind: "sent", events: 1 },
        { kind: "bounced", events: 1 },
      ]),
    );
    expect(() => record.run("event-3", "opened", 30)).toThrow();
  });

  it("uses an index for each read and each retention delete", () => {
    const database = after();
    expect(plan(database, SUPPRESSION_SQL)).toMatch(/USING INDEX sqlite_autoindex_mail_suppressions_1/);
    expect(plan(database, ACCOUNT_ADDRESS_SQL)).toMatch(/USING COVERING INDEX sqlite_autoindex_users_/);
    expect(plan(database, NEW_ADDRESS_SENDS_SQL)).toMatch(
      /USING (COVERING )?INDEX sqlite_autoindex_mail_recipient_days_1/,
    );
    expect(plan(database, HUMAN_CHECKS_TODAY_SQL)).toMatch(/USING INDEX sqlite_autoindex_mail_recipient_days_1/);
    expect(plan(database, MAIL_DELIVERY_COUNTS_SQL)).toMatch(/USING COVERING INDEX mail_delivery_events_occurred/);
    const mailOperations = authRetentionOperations(Date.now()).filter((operation) => operation.name === "mailGuard");
    expect(mailOperations.map((operation) => plan(database, authRetentionSelect(operation)))).toEqual([
      expect.stringMatching(/USING COVERING INDEX mail_recipient_days_day/),
      expect.stringMatching(/USING COVERING INDEX mail_delivery_events_occurred/),
      expect.stringMatching(/USING COVERING INDEX mail_suppressions_bounce_updated/),
    ]);
  });

  it("removes only the old rows in retention", () => {
    const database = after();
    const now = 40 * 24 * 60 * 60_000;
    const today = 40;
    const suppress = database.prepare(SUPPRESS_SQL);
    suppress.run("old-bounce", "bounce", 1);
    suppress.run("old-complaint", "complaint", 1);
    suppress.run("new-bounce", "bounce", now - 1);
    const count = database.prepare(COUNT_RECIPIENT_SEND_SQL);
    count.get("hash", today - 7, 10);
    count.get("hash", today - 6, 10);
    const record = database.prepare(RECORD_DELIVERY_EVENT_SQL);
    record.run("old", "sent", 1);
    record.run("new", "sent", now - 1);
    for (const operation of authRetentionOperations(now).filter((entry) => entry.name === "mailGuard")) {
      database
        .prepare(`DELETE FROM ${operation.table} WHERE rowid IN (${authRetentionSelect(operation)})`)
        .run(...operation.parameters, 500);
    }
    expect(database.prepare("SELECT address_hash FROM mail_suppressions ORDER BY address_hash").all()).toEqual([
      { address_hash: "new-bounce" },
      { address_hash: "old-complaint" },
    ]);
    expect(database.prepare("SELECT day FROM mail_recipient_days").all()).toEqual([{ day: today - 6 }]);
    expect(database.prepare("SELECT event_id FROM mail_delivery_events").all()).toEqual([{ event_id: "new" }]);
  });
});
