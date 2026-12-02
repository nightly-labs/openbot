import type { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { migratedDatabase, migration } from "./sqlite-d1";

const databases: DatabaseSync[] = [];

afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

const snapshot = (database: DatabaseSync) => ({
  users: database.prepare("SELECT * FROM users ORDER BY id").all(),
  ledger: database.prepare("SELECT * FROM credit_ledger ORDER BY entry_id").all(),
  holds: database.prepare("SELECT * FROM credit_holds ORDER BY job_id").all(),
  grants: database.prepare("SELECT * FROM credit_grants ORDER BY grant_id").all(),
});

const balances = (database: DatabaseSync) =>
  database
    .prepare(
      `SELECT COALESCE(user_id, server_id) AS wallet, SUM(amount_tenths) AS tenths
         FROM credit_ledger GROUP BY COALESCE(user_id, server_id) ORDER BY wallet`,
    )
    .all();

function user(id: string): string {
  return `INSERT INTO users(id, identity_key, email, name, avatar_url, created_at, updated_at)
          VALUES ('${id}', 'email:${id}@example.test', '${id}@example.test', NULL, NULL, 1, 1);`;
}

function entry(id: string, wallet: { user: string } | { server: string }, tenths: number, at: number): string {
  const userId = "user" in wallet ? `'${wallet.user}'` : "NULL";
  const serverId = "server" in wallet ? `'${wallet.server}'` : "NULL";
  return `INSERT INTO credit_ledger(entry_id, user_id, server_id, amount_tenths, kind, actor_user_id, reference, created_at)
          VALUES ('${id}', ${userId}, ${serverId}, ${tenths}, 'grant', NULL, '${id}', ${at});`;
}

function seeded(): DatabaseSync {
  const database = migratedDatabase("0089_billing_sales_line_facts.sql");
  databases.push(database);
  database.exec(`
    ${user("ana")}
    ${user("ben")}
    ${entry("a1", { user: "ana" }, 500, 10)}
    ${entry("a2", { user: "ana" }, -120, 20)}
    ${entry("b1", { user: "ben" }, 40, 30)}
    ${entry("s1", { server: "host-1" }, 900, 40)}
    ${entry("s2", { server: "host-1" }, -300, 50)}
    INSERT INTO credit_holds(job_id, user_id, server_id, actor_user_id, model_id, credits_tenths, created_at, check_at, expires_at)
    VALUES ('job-1', 'ana', NULL, 'ana', 'model-1', 30, 60, 70, 80);
  `);
  return database;
}

function migrated(): DatabaseSync {
  const database = seeded();
  database.exec("BEGIN");
  database.exec(migration("0090_credit_balance_snapshots.sql"));
  database.exec("COMMIT");
  return database;
}

describe("credit balance snapshots migration", () => {
  it("keeps every ledger row, hold and balance, and starts with no snapshot", () => {
    const database = seeded();
    const before = snapshot(database);
    const beforeBalances = balances(database);

    database.exec("BEGIN");
    database.exec(migration("0090_credit_balance_snapshots.sql"));
    database.exec("COMMIT");

    expect(snapshot(database)).toEqual(before);
    expect(balances(database)).toEqual(beforeBalances);
    expect(database.prepare("SELECT COUNT(*) AS count FROM credit_balance_snapshots").get()).toEqual({ count: 0 });
    expect(database.prepare("SELECT COUNT(*) AS count FROM credit_balance_snapshot_state").get()).toEqual({
      count: 0,
    });
    expect(database.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(database.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
  });

  it("accepts the ledger writes of the old Worker after the migration", () => {
    const database = migrated();
    database.exec(entry("a3", { user: "ana" }, 70, 90));
    database.exec(entry("s3", { server: "host-1" }, -100, 95));
    expect(balances(database)).toEqual([
      { wallet: "ana", tenths: 450 },
      { wallet: "ben", tenths: 40 },
      { wallet: "host-1", tenths: 500 },
    ]);
  });

  it("keeps one snapshot row per wallet and deletes it with its user", () => {
    const database = migrated();
    database.exec(`
      INSERT INTO credit_balance_snapshots(user_id, server_id, ledger_tenths) VALUES ('ana', NULL, 380);
      INSERT INTO credit_balance_snapshots(user_id, server_id, ledger_tenths) VALUES (NULL, 'host-1', 600);
    `);
    expect(() =>
      database.exec("INSERT INTO credit_balance_snapshots(user_id, server_id, ledger_tenths) VALUES ('ana', NULL, 1)"),
    ).toThrow();
    expect(() =>
      database.exec(
        "INSERT INTO credit_balance_snapshots(user_id, server_id, ledger_tenths) VALUES ('ana', 'host-1', 1)",
      ),
    ).toThrow();
    database.exec("DELETE FROM users WHERE id = 'ana'");
    expect(database.prepare("SELECT user_id, server_id, ledger_tenths FROM credit_balance_snapshots").all()).toEqual([
      { user_id: null, server_id: "host-1", ledger_tenths: 600 },
    ]);
  });
});
