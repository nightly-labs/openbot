import type { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { migratedDatabase, migration } from "./sqlite-d1";

const databases: DatabaseSync[] = [];

afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

const MIGRATION = "0095_billing_scheduled_plan.sql";

function beforeMigration(): DatabaseSync {
  const database = migratedDatabase("0094_hosted_server_move.sql");
  databases.push(database);
  database.exec(`
    INSERT INTO users(id, identity_key, email, name, avatar_url, created_at, updated_at)
    VALUES ('owner', 'email:owner@example.test', 'owner@example.test', 'Owner', NULL, 1, 1);
    INSERT INTO billing_customers(user_id, stripe_customer_id, created_at, updated_at)
    VALUES ('owner', 'cus_1', 1, 1);
    INSERT INTO billing_subscriptions(
      stripe_subscription_id, user_id, stripe_customer_id, server_id, plan, interval, currency, amount, status,
      current_period_end, cancel_at_period_end, updated_at
    ) VALUES
      ('sub_month', 'owner', 'cus_1', 'boat', 'standard', 'month', 'eur', 5000, 'active', 10, 0, 2),
      ('sub_year', 'owner', 'cus_1', 'vps', 'pro', 'year', 'usd', NULL, 'past_due', 20, 1, 3),
      ('sub_ended', 'owner', 'cus_1', NULL, 'starter', 'month', 'pln', 3000, 'canceled', NULL, 0, 4);
  `);
  return database;
}

const rows = (database: DatabaseSync) =>
  database.prepare("SELECT * FROM billing_subscriptions ORDER BY stripe_subscription_id").all();

describe("billing scheduled plan migration", () => {
  it("keeps every subscription, with no plan scheduled", () => {
    const database = beforeMigration();
    const before = rows(database);

    database.exec("BEGIN");
    database.exec(migration(MIGRATION));
    database.exec("COMMIT");

    expect(rows(database)).toEqual(before.map((row) => ({ ...row, scheduled_plan: null })));
    expect(database.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(database.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
  });

  it("accepts the writes of the Worker that runs before the deploy", () => {
    const database = beforeMigration();
    database.exec(migration(MIGRATION));
    database.exec(`
      INSERT INTO billing_subscriptions(
        stripe_subscription_id, user_id, stripe_customer_id, server_id, plan, interval, currency, amount, status,
        current_period_end, cancel_at_period_end, updated_at
      ) VALUES ('sub_new', 'owner', 'cus_1', 'new', 'pro', 'month', 'eur', 10000, 'active', 30, 0, 5)
      ON CONFLICT(stripe_subscription_id) DO UPDATE SET plan = excluded.plan;
      UPDATE billing_subscriptions SET plan = 'pro', amount = 10000, updated_at = 6 WHERE stripe_subscription_id = 'sub_month';
    `);
    expect(
      database
        .prepare("SELECT stripe_subscription_id, plan, scheduled_plan FROM billing_subscriptions ORDER BY 1")
        .all(),
    ).toEqual([
      { stripe_subscription_id: "sub_ended", plan: "starter", scheduled_plan: null },
      { stripe_subscription_id: "sub_month", plan: "pro", scheduled_plan: null },
      { stripe_subscription_id: "sub_new", plan: "pro", scheduled_plan: null },
      { stripe_subscription_id: "sub_year", plan: "pro", scheduled_plan: null },
    ]);
  });

  it("stores and clears a scheduled plan", () => {
    const database = beforeMigration();
    database.exec(migration(MIGRATION));
    database.exec(
      "UPDATE billing_subscriptions SET scheduled_plan = 'starter' WHERE stripe_subscription_id = 'sub_month'",
    );
    expect(
      database
        .prepare("SELECT scheduled_plan FROM billing_subscriptions WHERE stripe_subscription_id = 'sub_month'")
        .get(),
    ).toEqual({ scheduled_plan: "starter" });
    database.exec("UPDATE billing_subscriptions SET scheduled_plan = NULL WHERE stripe_subscription_id = 'sub_month'");
    expect(
      database.prepare("SELECT count(*) AS n FROM billing_subscriptions WHERE scheduled_plan IS NOT NULL").get(),
    ).toEqual({ n: 0 });
  });
});
