import type { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { migratedDatabase, migration } from "./sqlite-d1";

const databases: DatabaseSync[] = [];

afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

const MIGRATION = "0097_operator_host_contabo.sql";

function beforeMigration(): DatabaseSync {
  const database = migratedDatabase("0096_hosted_server_move_request.sql");
  databases.push(database);
  database.exec(`
    INSERT INTO users(id, identity_key, email, name, avatar_url, created_at, updated_at)
    VALUES ('owner', 'email:owner@example.test', 'owner@example.test', 'Owner', NULL, 1, 1);
    INSERT INTO operator_hosts(host_id, location, product, added_at, removed_at, assign_token_hash, seen_at) VALUES
      ('leaseweb:12728110', 'AMS-01', 'VPS02', 10, NULL, NULL, NULL),
      ('leaseweb:12728111', 'WDC-02', 'VPS03', 11, NULL, 'hash-ready', 40),
      ('leaseweb:12728112', 'AMS-01', 'VPS01', 12, 20, NULL, NULL);
    INSERT INTO hosted_servers(
      server_id, owner_user_id, name, provider_sandbox_id, provider_template, operator_host, retired_sandbox_id, size,
      plan, billing_interval, currency, desired_state, observed_state, observed_error, provider_event_at,
      last_wake_reason, last_active_at, start_requested_at, idempotency_key, created_at, updated_at, plan_ended_at
    ) VALUES
      ('moved', 'owner', 'Lab', NULL, 'tpl_1', 'leaseweb:12728110', 'sbx_2', 'default', 'standard', 'year', 'pln',
       'running', 'running', NULL, 3, 'schedule', 3, NULL, 'key-2', 2, 3, NULL);
  `);
  return database;
}

const all = (database: DatabaseSync, table: string, key: string) =>
  database.prepare(`SELECT * FROM ${table} ORDER BY ${key}`).all();

const insertHost = (database: DatabaseSync, hostId: string) =>
  database
    .prepare("INSERT INTO operator_hosts(host_id, location, product, added_at, removed_at) VALUES (?, ?, ?, ?, NULL)")
    .run(hostId, "CEU-01", "VPS01", 50);

describe("operator host Contabo migration", () => {
  it("keeps every pool machine, its offer and every hosted server", () => {
    const database = beforeMigration();
    const machines = all(database, "operator_hosts", "host_id");
    const servers = all(database, "hosted_servers", "server_id");

    database.exec("BEGIN");
    database.exec(migration(MIGRATION));
    database.exec("COMMIT");

    expect(all(database, "operator_hosts", "host_id")).toEqual(machines);
    expect(all(database, "hosted_servers", "server_id")).toEqual(servers);
    expect(database.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(database.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
  });

  it("accepts a Contabo machine and still refuses a host ID of no provider", () => {
    const database = beforeMigration();
    expect(() => insertHost(database, "contabo:202512345")).toThrow(/CHECK constraint failed/u);
    database.exec(migration(MIGRATION));

    insertHost(database, "contabo:202512345");
    insertHost(database, "leaseweb:12728113");
    for (const hostId of ["contabo:", "contabo:12a", "hetzner:1", "leaseweb:1 2", `contabo:${"1".repeat(60)}`]) {
      expect(() => insertHost(database, hostId)).toThrow(/CHECK constraint failed/u);
    }
    expect(database.prepare("SELECT host_id FROM operator_hosts WHERE added_at = 50 ORDER BY host_id").all()).toEqual([
      { host_id: "contabo:202512345" },
      { host_id: "leaseweb:12728113" },
    ]);
  });

  it("accepts the writes of the pool script and the reads of the Worker that run before the deploy", () => {
    const database = beforeMigration();
    database.exec(migration(MIGRATION));
    database.exec(`
      INSERT INTO operator_hosts(host_id, location, product, added_at, removed_at)
      VALUES ('leaseweb:12728112', 'AMS-01', 'VPS01', 30, NULL)
      ON CONFLICT(host_id) DO UPDATE SET location = excluded.location, product = excluded.product, removed_at = NULL;
      UPDATE operator_hosts SET assign_token_hash = 'hash-new', seen_at = NULL WHERE host_id = 'leaseweb:12728112'
        AND removed_at IS NULL AND NOT EXISTS(SELECT 1 FROM hosted_servers WHERE operator_host = 'leaseweb:12728112');
    `);
    expect(
      database
        .prepare(
          `SELECT o.host_id, o.location FROM operator_hosts o
           WHERE o.removed_at IS NULL AND o.product = ? AND o.assign_token_hash IS NOT NULL
             AND NOT EXISTS(SELECT 1 FROM hosted_servers h WHERE h.operator_host = o.host_id)
           ORDER BY o.added_at, o.host_id`,
        )
        .all("VPS01"),
    ).toEqual([{ host_id: "leaseweb:12728112", location: "AMS-01" }]);
  });
});
