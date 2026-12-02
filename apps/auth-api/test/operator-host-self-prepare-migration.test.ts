import type { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { migratedDatabase, migration } from "./sqlite-d1";

const databases: DatabaseSync[] = [];

afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

const MIGRATION = "0098_operator_host_self_prepare.sql";

function beforeMigration(): DatabaseSync {
  const database = migratedDatabase("0097_operator_host_contabo.sql");
  databases.push(database);
  database.exec(`
    INSERT INTO operator_hosts(host_id, location, product, added_at, removed_at, assign_token_hash, seen_at) VALUES
      ('leaseweb:12728110', 'AMS-01', 'VPS02', 10, NULL, NULL, NULL),
      ('contabo:203809804', 'CEU-01', 'VPS01', 11, NULL, 'hash-ready', 40),
      ('leaseweb:12728112', 'AMS-01', 'VPS01', 12, 20, NULL, NULL);
  `);
  return database;
}

const all = (database: DatabaseSync) => database.prepare("SELECT * FROM operator_hosts ORDER BY host_id").all();

describe("operator host self-prepare migration", () => {
  it("keeps every pool machine and its offer, and marks none for a self-prepare", () => {
    const database = beforeMigration();
    const machines = all(database);

    database.exec("BEGIN");
    database.exec(migration(MIGRATION));
    database.exec("COMMIT");

    expect(all(database)).toEqual(machines.map((row) => ({ ...row, prepare_requested_at: null })));
    expect(database.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
  });

  it("adds a lease table that holds one refill run at a time", () => {
    const database = beforeMigration();
    database.exec(migration(MIGRATION));
    const take = database.prepare(
      `INSERT INTO hosted_pool_refill_lease(id, holder, expires_at) VALUES (1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET holder = excluded.holder, expires_at = excluded.expires_at
       WHERE hosted_pool_refill_lease.expires_at <= ?`,
    );
    expect(take.run("first", 100, 10).changes).toBe(1);
    expect(take.run("second", 200, 50).changes).toBe(0);
    expect(take.run("third", 300, 100).changes).toBe(1);
    expect(() =>
      database.exec("INSERT INTO hosted_pool_refill_lease(id, holder, expires_at) VALUES (2, 'x', 1)"),
    ).toThrow(/CHECK constraint failed/u);
    expect(database.prepare("SELECT holder FROM hosted_pool_refill_lease").all()).toEqual([{ holder: "third" }]);
  });

  it("accepts the writes of the old pool script and Worker that run before the deploy", () => {
    const database = beforeMigration();
    database.exec(migration(MIGRATION));
    database.exec(`
      INSERT INTO operator_hosts(host_id, location, product, added_at, removed_at)
      VALUES ('contabo:203809805', 'CEU-01', 'VPS03', 30, NULL)
      ON CONFLICT(host_id) DO UPDATE SET location = excluded.location, product = excluded.product, removed_at = NULL;
      UPDATE operator_hosts SET assign_token_hash = NULL, seen_at = NULL WHERE host_id = 'contabo:203809804';
    `);
    expect(
      database
        .prepare("SELECT host_id, assign_token_hash, prepare_requested_at FROM operator_hosts ORDER BY host_id")
        .all(),
    ).toEqual([
      { host_id: "contabo:203809804", assign_token_hash: null, prepare_requested_at: null },
      { host_id: "contabo:203809805", assign_token_hash: null, prepare_requested_at: null },
      { host_id: "leaseweb:12728110", assign_token_hash: null, prepare_requested_at: null },
      { host_id: "leaseweb:12728112", assign_token_hash: null, prepare_requested_at: null },
    ]);
  });
});
