import type { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { migratedDatabase, migration } from "./sqlite-d1";

const databases: DatabaseSync[] = [];

afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

function seeded(): DatabaseSync {
  const database = migratedDatabase("0083_auth_session_changes.sql");
  databases.push(database);
  database.exec(`
    INSERT INTO users(id, identity_key, email, created_at, updated_at)
    VALUES ('user-1', 'email:one@example.test', 'one@example.test', 1, 1);
    INSERT INTO billing_subscriptions(
      stripe_subscription_id, user_id, stripe_customer_id, server_id, plan, interval, currency, amount, status,
      current_period_end, cancel_at_period_end, updated_at
    ) VALUES ('sub_1', 'user-1', 'cus_1', NULL, 'standard', 'month', 'eur', 1000, 'active', 100, 0, 1);
    INSERT INTO licenses(
      stripe_subscription_id, user_id, stripe_customer_id, users, currency, status, current_period_end,
      cancel_at_period_end, updated_at
    ) VALUES ('sub_license', 'user-1', 'cus_1', 3, 'eur', 'active', NULL, 0, 1);
    INSERT INTO billing_analytics_events(source_key, profile_id, event_name, properties_json, event_timestamp, created_at, updated_at)
    VALUES ('billing_snapshot:2026-11-27', NULL, 'billing_snapshot', '{}', 1, 1, 1);
  `);
  return database;
}

const snapshot = (database: DatabaseSync) => ({
  subscriptions: database.prepare("SELECT * FROM billing_subscriptions ORDER BY stripe_subscription_id").all(),
  licenses: database.prepare("SELECT * FROM licenses ORDER BY stripe_subscription_id").all(),
  events: database.prepare("SELECT * FROM billing_analytics_events ORDER BY source_key").all(),
});

describe("billing snapshot progress migration", () => {
  it("keeps every subscription, license and analytics event, and starts with no progress", () => {
    const database = seeded();
    const before = snapshot(database);

    database.exec(migration("0084_billing_snapshot_progress.sql"));

    expect(snapshot(database)).toEqual(before);
    expect(database.prepare("SELECT COUNT(*) AS count FROM billing_snapshot_rows").get()).toEqual({ count: 0 });
    expect(
      database
        .prepare("SELECT 1 AS present FROM billing_analytics_events WHERE source_key = ?")
        .get("billing_snapshot:2026-11-27"),
    ).toEqual({ present: 1 });
  });

  it("can run again without a change", () => {
    const database = seeded();
    database.exec(migration("0084_billing_snapshot_progress.sql"));
    database.exec(migration("0084_billing_snapshot_progress.sql"));
    expect(database.prepare("SELECT COUNT(*) AS count FROM billing_snapshot_rows").get()).toEqual({ count: 0 });
  });

  it("refuses a counted row with no sample and an unknown outcome", () => {
    const database = seeded();
    database.exec(migration("0084_billing_snapshot_progress.sql"));
    database.exec(`
      INSERT INTO billing_snapshot_rows(
        snapshot_day, product, stripe_subscription_id, outcome, status, amount_minor, currency, interval, quantity,
        cancel_at_period_end, updated_at
      ) VALUES ('2026-11-28', 'server', 'sub_1', 'counted', 'active', 1000, 'eur', 'month', 1, 0, 1);
      INSERT INTO billing_snapshot_rows(snapshot_day, product, stripe_subscription_id, outcome, error_code, attempts, updated_at)
      VALUES ('2026-11-28', 'license', 'sub_license', 'retry', 'stripe', 1, 1);
    `);
    expect(() =>
      database.exec(`
        INSERT INTO billing_snapshot_rows(snapshot_day, product, stripe_subscription_id, outcome, updated_at)
        VALUES ('2026-11-28', 'server', 'sub_2', 'counted', 1)
      `),
    ).toThrow();
    expect(() =>
      database.exec(`
        INSERT INTO billing_snapshot_rows(snapshot_day, product, stripe_subscription_id, outcome, updated_at)
        VALUES ('2026-11-28', 'server', 'sub_3', 'pending', 1)
      `),
    ).toThrow();
    expect(database.prepare("SELECT COUNT(*) AS count FROM billing_snapshot_rows").get()).toEqual({ count: 2 });
  });
});
