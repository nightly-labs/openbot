import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { migratedDatabase, migration } from "./sqlite-d1";

const sql = migration("0114_custom_server_ready_emails.sql");
let database: ReturnType<typeof migratedDatabase>;

beforeEach(() => {
  database = migratedDatabase("0113_license_reminder.sql");
  database.exec(`
    INSERT INTO users(id, identity_key, email, created_at, updated_at)
    VALUES ('owner', 'email:owner@example.test', 'owner@example.test', 1, 1);
    INSERT INTO hosted_servers(
      server_id, owner_user_id, name, size, plan, billing_interval, currency, desired_state, observed_state,
      idempotency_key, created_at, updated_at, claim_redeemed_at, configuration
    ) VALUES ('server', 'owner', 'Studio', 'large', 'pro', 'month', 'usd', 'running', 'running',
      'order', 1, 2, 2, 'LON-01.24.500.usd');
    INSERT INTO billing_subscriptions(
      stripe_subscription_id, user_id, stripe_customer_id, server_id, plan, interval, currency, status, updated_at
    ) VALUES ('sub', 'owner', 'customer', 'server', 'pro', 'month', 'usd', 'active', 1);
  `);
});

afterEach(() => database.close());

function order() {
  return {
    server: database.prepare("SELECT * FROM hosted_servers").get(),
    subscription: database.prepare("SELECT * FROM billing_subscriptions").get(),
    owner: database.prepare("SELECT * FROM users").get(),
  };
}

describe("custom server ready email migration", () => {
  it("keeps a paid order and lets the old Worker update it without sending a notice", () => {
    const before = order();
    database.exec(sql);
    expect(order()).toEqual(before);
    database.exec("UPDATE hosted_servers SET last_active_at = 3 WHERE server_id = 'server'");
    expect(order().server?.last_active_at).toBe(3);
    expect(database.prepare("SELECT * FROM custom_server_ready_emails").all()).toEqual([]);
    expect(database.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(database.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
  });

  it("can roll back and retry a failed migration without losing the order", () => {
    const before = order();
    database.exec("BEGIN");
    database.exec("CREATE INDEX custom_server_ready_emails_due ON users(updated_at)");
    expect(() => database.exec(sql)).toThrow(/already exists/u);
    database.exec("ROLLBACK");
    expect(order()).toEqual(before);
    database.exec(sql);
    expect(order()).toEqual(before);
    expect(database.prepare("SELECT * FROM custom_server_ready_emails").all()).toEqual([]);
  });
});
