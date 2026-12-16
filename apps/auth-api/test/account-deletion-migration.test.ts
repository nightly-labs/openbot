import type { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import {
  ACCOUNT_DELETION_DUE_SQL,
  ACCOUNT_DELETION_MAX_ATTEMPTS,
  ACCOUNT_DELETION_PAID_PLANS_SQL,
  ACCOUNT_DELETION_PAID_SERVERS_SQL,
  ACCOUNT_DELETION_SHARED_SERVERS_SQL,
} from "../src/server/account-deletion";
import {
  CLEAR_CLOSED_ACCOUNT_EVENTS_SQL,
  CLOSE_ACCOUNT_USER_SQL,
  deletedAccountEmail,
  STOP_CLOSED_ACCOUNT_EVENTS_SQL,
} from "../src/server/d1-auth-repository";
import { migratedDatabase, migration } from "./sqlite-d1";

const databases: DatabaseSync[] = [];

afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

const MIGRATION = "0105_account_deletion.sql";

function before(): DatabaseSync {
  const database = migratedDatabase("0104~");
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

function seed(database: DatabaseSync) {
  database.exec(`
    INSERT INTO users(id, identity_key, email, name, avatar_url, created_at, updated_at, analytics_enabled, chat_color)
      VALUES ('owner', 'email:owner', 'owner@example.com', 'Ada', 'https://example.com/a.png', 1, 2, 1, '#3366ff'),
             ('member', 'email:member', 'member@example.com', NULL, NULL, 3, 4, NULL, NULL),
             ('payer', 'email:payer', 'payer@example.com', 'Bo', NULL, 5, 6, 0, NULL),
             ('custom', 'email:custom', 'custom@example.com', NULL, NULL, 7, 8, NULL, NULL);
    INSERT INTO remote_hosts(host_id, owner_user_id, name, auth_epoch, created_at, updated_at)
      VALUES ('office', 'owner', 'Office', 1, 10, 10),
             ('laptop', 'owner', 'Laptop', 1, 10, 10),
             ('rack', 'custom', 'Rack', 1, 10, 10),
             ('old-rack', 'owner', 'Old rack', 1, 10, 10);
    INSERT INTO custom_server_offers(host_id, plan_name, amount, currency, billing_interval, vcpu, memory_gb, storage_gb, personalized_support, subscription_status, created_at, updated_at)
      VALUES ('rack', 'Rack', 5000, 'usd', 'month', 4, 8, 100, 0, 'active', 10, 10),
             ('old-rack', 'Old rack', 5000, 'usd', 'month', 4, 8, 100, 0, 'canceled', 10, 10);
    INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
      VALUES ('office-owner', 'office', 'owner', 'owner', 'active', 10, 10),
             ('office-member', 'office', 'member', 'member', 'active', 10, 10),
             ('laptop-owner', 'laptop', 'owner', 'owner', 'active', 10, 10);
    INSERT INTO billing_subscriptions(stripe_subscription_id, user_id, stripe_customer_id, plan, interval, currency, status, updated_at)
      VALUES ('sub-open', 'payer', 'cus-payer', 'pro', 'month', 'usd', 'active', 20),
             ('sub-ended', 'owner', 'cus-owner', 'pro', 'month', 'usd', 'canceled', 20);
    INSERT INTO billing_analytics_events(source_key, profile_id, event_name, properties_json, event_timestamp, status, next_attempt_at, created_at, updated_at)
      VALUES ('member-pending', 'member', 'billing_history', '{}', 30, 'pending', 0, 30, 30),
             ('member-sent', 'member', 'billing_history', '{}', 31, 'sent', 0, 31, 31),
             ('owner-pending', 'owner', 'billing_history', '{}', 32, 'pending', 0, 32, 32);
  `);
}

function users(database: DatabaseSync) {
  return database
    .prepare(
      "SELECT id, identity_key, email, name, avatar_url, created_at, updated_at, analytics_enabled, chat_color FROM users ORDER BY id",
    )
    .all();
}

describe("account deletion migration", () => {
  it("keeps every account and starts each one with no deletion", () => {
    const database = before();
    seed(database);
    const kept = users(database);

    database.exec(migration(MIGRATION));

    expect(users(database)).toEqual(kept);
    expect(
      database
        .prepare(
          "SELECT id, deletion_scheduled_at, deletion_lease_until, deletion_attempts, deleted_at FROM users ORDER BY id",
        )
        .all(),
    ).toEqual(
      ["custom", "member", "owner", "payer"].map((id) => ({
        id,
        deletion_scheduled_at: null,
        deletion_lease_until: null,
        deletion_attempts: 0,
        deleted_at: null,
      })),
    );
  });

  it("lets the deletion queries use an index and count the blockers", () => {
    const database = before();
    seed(database);
    database.exec(migration(MIGRATION));

    const due = plan(database, ACCOUNT_DELETION_DUE_SQL);
    expect(due).toContain("users_deletion_scheduled");
    const paid = plan(database, ACCOUNT_DELETION_PAID_PLANS_SQL);
    expect(paid).toContain("billing_subscriptions_user");
    expect(paid).toContain("licenses_user");
    const paidServers = plan(database, ACCOUNT_DELETION_PAID_SERVERS_SQL);
    expect(paidServers).toContain("hosted_servers_owner");
    const shared = plan(database, ACCOUNT_DELETION_SHARED_SERVERS_SQL);
    expect(shared).toContain("remote_hosts_owner_user_id");
    for (const scan of [due, paid, paidServers, shared])
      expect(scan).not.toMatch(
        /SCAN (users|billing_subscriptions|licenses|hosted_servers|remote_hosts|remote_memberships|custom_server_offers)\b(?! USING)/,
      );

    const count = (sql: string, userId: string) => ({ count: Number(database.prepare(sql).get(userId)?.count) });
    const paidCount = (userId: string) =>
      count(ACCOUNT_DELETION_PAID_PLANS_SQL, userId).count + count(ACCOUNT_DELETION_PAID_SERVERS_SQL, userId).count;
    expect(paidCount("payer")).toBe(1);
    expect(paidCount("owner")).toBe(0);
    expect(paidCount("custom")).toBe(1);
    expect(count(ACCOUNT_DELETION_SHARED_SERVERS_SQL, "owner").count).toBe(1);
    expect(count(ACCOUNT_DELETION_SHARED_SERVERS_SQL, "member").count).toBe(0);

    database.exec("UPDATE users SET deletion_scheduled_at = 100 WHERE id IN ('member', 'owner')");
    database.exec("UPDATE users SET deletion_scheduled_at = 90, deletion_lease_until = 500 WHERE id = 'owner'");
    const dueAt = (now: number) =>
      database.prepare(ACCOUNT_DELETION_DUE_SQL).all(now, 20, ACCOUNT_DELETION_MAX_ATTEMPTS);
    expect(dueAt(200)).toEqual([{ id: "member" }]);
    expect(dueAt(600)).toEqual([{ id: "owner" }, { id: "member" }]);
    expect(dueAt(50)).toEqual([]);
    database.prepare("UPDATE users SET deletion_attempts = ? WHERE id = 'owner'").run(ACCOUNT_DELETION_MAX_ATTEMPTS);
    expect(dueAt(600)).toEqual([{ id: "member" }]);
  });

  it("closes an account once and frees its email and identity", () => {
    const database = before();
    seed(database);
    database.exec(migration(MIGRATION));
    database.exec(migration("0108_user_analytics_region.sql"));
    database.exec("UPDATE users SET analytics_region_default = 1 WHERE id = 'member'");
    database.exec("UPDATE users SET deletion_scheduled_at = 100, deletion_lease_until = 200 WHERE id = 'member'");

    const close = database.prepare(CLOSE_ACCOUNT_USER_SQL);
    expect(close.run("owner", 150, deletedAccountEmail("owner"), "deleted:owner").changes).toBe(0);
    database.prepare(STOP_CLOSED_ACCOUNT_EVENTS_SQL).run("member", 150);
    database.prepare(CLEAR_CLOSED_ACCOUNT_EVENTS_SQL).run("member");
    expect(close.run("member", 150, deletedAccountEmail("member"), "deleted:member").changes).toBe(1);
    expect(close.run("member", 160, deletedAccountEmail("member"), "deleted:member").changes).toBe(0);

    expect(
      database
        .prepare(
          "SELECT identity_key, email, name, avatar_url, analytics_enabled, analytics_region_default, chat_color, deletion_scheduled_at, deletion_lease_until, deleted_at, created_at, updated_at FROM users WHERE id = 'member'",
        )
        .get(),
    ).toEqual({
      identity_key: "deleted:member",
      email: "deleted-member@deleted.openbot.invalid",
      name: null,
      avatar_url: null,
      analytics_enabled: 0,
      analytics_region_default: null,
      chat_color: null,
      deletion_scheduled_at: null,
      deletion_lease_until: null,
      deleted_at: 150,
      created_at: 3,
      updated_at: 150,
    });
    expect(() =>
      database.exec(
        "INSERT INTO users(id, identity_key, email, created_at, updated_at) VALUES ('again', 'email:member', 'member@example.com', 300, 300)",
      ),
    ).not.toThrow();
    expect(database.prepare("SELECT COUNT(*) AS count FROM billing_subscriptions").get()).toEqual({ count: 2 });
    expect(
      database
        .prepare(
          "SELECT source_key, profile_id, status, next_attempt_at, last_error FROM billing_analytics_events ORDER BY source_key",
        )
        .all(),
    ).toEqual([
      {
        source_key: "member-pending",
        profile_id: null,
        status: "rejected",
        next_attempt_at: 0,
        last_error: "profile_deleted",
      },
      { source_key: "member-sent", profile_id: null, status: "sent", next_attempt_at: 0, last_error: null },
      { source_key: "owner-pending", profile_id: "owner", status: "pending", next_attempt_at: 0, last_error: null },
    ]);
  });
});
