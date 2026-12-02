import type { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { migratedDatabase, migration } from "./sqlite-d1";

const databases: DatabaseSync[] = [];

afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

const MIGRATION = "0096_hosted_server_move_request.sql";

function beforeMigration(): DatabaseSync {
  const database = migratedDatabase("0095_billing_scheduled_plan.sql");
  databases.push(database);
  database.exec(`
    INSERT INTO users(id, identity_key, email, name, avatar_url, created_at, updated_at)
    VALUES ('owner', 'email:owner@example.test', 'owner@example.test', 'Owner', NULL, 1, 1);
    INSERT INTO hosted_servers(
      server_id, owner_user_id, name, provider_sandbox_id, provider_template, size, pending_size, plan,
      billing_interval, currency, desired_state, observed_state, observed_error, operator_host, retired_sandbox_id,
      plan_ended_at, storage_tier, idempotency_key, created_at, updated_at
    ) VALUES
      ('boat', 'owner', 'Studio', 'sbx_1', 'tpl_1', 'default', NULL, 'starter', 'month', 'eur', 'idle',
       'stopped', NULL, NULL, NULL, NULL, 0, 'key-1', 1, 5),
      ('vps', 'owner', 'Lab', NULL, NULL, 'default', NULL, 'pro', 'year', 'usd', 'running', 'running', NULL,
       'leaseweb:12728110', 'sbx_2', NULL, 2, 'key-2', 2, 3),
      ('ended', 'owner', 'Old', NULL, NULL, 'large', NULL, 'pro', 'month', 'usd', 'stopped', 'stopped', 'plan_ended',
       NULL, NULL, 4, 0, 'key-3', 3, 4),
      ('gone', 'owner', 'Gone', NULL, NULL, 'small', NULL, 'starter', 'month', 'pln', 'deleted', 'deleted', NULL,
       NULL, NULL, NULL, 1, 'key-4', 4, 4);
    INSERT INTO hosted_server_archives(object_key, server_id, region, bucket, version_id, size_bytes, sha256,
      wrapped_key, plan_ended_at, delete_after, created_at)
    VALUES ('eu/ended/4.tar.age', 'ended', 'eu', 'openbot-pool-archive-eu', 'v1', 10, '${"a".repeat(64)}',
      'v1.iv.sealed', 4, 100, 5);
  `);
  return database;
}

const rows = (database: DatabaseSync) => database.prepare("SELECT * FROM hosted_servers ORDER BY server_id").all();
const archives = (database: DatabaseSync) => database.prepare("SELECT * FROM hosted_server_archives").all();

describe("hosted server move request migration", () => {
  it("keeps every hosted server and archive, with no move requested", () => {
    const database = beforeMigration();
    const before = rows(database);
    const archivesBefore = archives(database);

    database.exec("BEGIN");
    database.exec(migration(MIGRATION));
    database.exec("COMMIT");

    expect(rows(database)).toEqual(before.map((row) => ({ ...row, move_requested_at: null })));
    expect(archives(database)).toEqual(archivesBefore);
    expect(database.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(database.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
  });

  it("accepts the writes of the Worker that runs before the deploy", () => {
    const database = beforeMigration();
    database.exec(migration(MIGRATION));
    database.exec(`
      INSERT INTO hosted_servers(
        server_id, owner_user_id, name, size, plan, billing_interval, currency, desired_state, observed_state,
        idempotency_key, created_at, updated_at
      ) VALUES ('old-worker', 'owner', 'Old Worker', 'small', 'starter', 'month', 'eur', 'running',
        'awaiting_payment', 'key-5', 6, 6);
      UPDATE hosted_servers SET plan = 'standard', size = 'default', updated_at = 7 WHERE server_id = 'vps';
      UPDATE hosted_servers SET move_started_at = 7, observed_state = 'stopping' WHERE server_id = 'vps';
      UPDATE hosted_servers SET observed_state = 'running', updated_at = 8 WHERE server_id = 'boat';
    `);
    expect(
      database
        .prepare("SELECT server_id, plan, move_started_at, move_requested_at FROM hosted_servers ORDER BY server_id")
        .all(),
    ).toEqual([
      { server_id: "boat", plan: "starter", move_started_at: null, move_requested_at: null },
      { server_id: "ended", plan: "pro", move_started_at: null, move_requested_at: null },
      { server_id: "gone", plan: "starter", move_started_at: null, move_requested_at: null },
      { server_id: "old-worker", plan: "starter", move_started_at: null, move_requested_at: null },
      { server_id: "vps", plan: "standard", move_started_at: 7, move_requested_at: null },
    ]);
  });

  it("stores a move request and clears it when the move starts", () => {
    const database = beforeMigration();
    database.exec(migration(MIGRATION));

    database.exec("UPDATE hosted_servers SET move_requested_at = 9 WHERE server_id = 'vps'");
    expect(
      database.prepare("SELECT move_started_at, move_requested_at FROM hosted_servers WHERE server_id = 'vps'").get(),
    ).toEqual({ move_started_at: null, move_requested_at: 9 });
    database.exec("UPDATE hosted_servers SET move_started_at = 10, move_requested_at = NULL WHERE server_id = 'vps'");
    expect(
      database.prepare("SELECT move_started_at, move_requested_at FROM hosted_servers WHERE server_id = 'vps'").get(),
    ).toEqual({ move_started_at: 10, move_requested_at: null });
  });
});
