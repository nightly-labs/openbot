import type { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { BILLING_D1_TABLES, billingD1InsertRows, billingD1RowJson } from "../src/server/billing-d1-tables";
import { migratedBillingDatabase, migratedDatabase, migration } from "./sqlite-d1";

const databases: DatabaseSync[] = [];

afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

function tracked(database: DatabaseSync): DatabaseSync {
  databases.push(database);
  return database;
}

const creditTables = (database: DatabaseSync) =>
  Object.fromEntries(
    BILLING_D1_TABLES.map((entry) => [
      entry.name,
      database.prepare(`SELECT * FROM ${entry.name} ORDER BY rowid`).all(),
    ]),
  );

const changes = (database: DatabaseSync) =>
  database
    .prepare("SELECT table_name, row_key FROM billing_d1_changes ORDER BY change_id")
    .all()
    .map((row) => `${String(row.table_name)} ${String(row.row_key)}`);

function seeded(): DatabaseSync {
  const database = tracked(migratedDatabase("0090_credit_balance_snapshots.sql"));
  database.exec(`
    INSERT INTO users(id, identity_key, email, name, avatar_url, created_at, updated_at)
    VALUES ('ana', 'email:ana', 'ana@example.test', NULL, NULL, 1, 1),
           ('ben', 'email:ben', 'ben@gmail.com', NULL, NULL, 1, 1);
    INSERT INTO credit_ledger(entry_id, user_id, server_id, amount_tenths, kind, actor_user_id, reference, created_at)
    VALUES ('a1', 'ana', NULL, 500, 'purchase', 'ana', 'checkout-1', 10),
           ('s1', NULL, 'host-1', 900, 'transfer', 'ana', 'transfer-1', 20);
    INSERT INTO credit_holds(job_id, user_id, server_id, actor_user_id, model_id, credits_tenths, created_at, check_at, expires_at)
    VALUES ('job-1', 'ana', NULL, 'ana', 'model-1', 30, 60, 70, 80);
    INSERT INTO credit_balance_snapshots(user_id, server_id, ledger_tenths) VALUES ('ana', NULL, 100);
  `);
  return database;
}

function migrated(database = seeded()): DatabaseSync {
  database.exec("BEGIN");
  database.exec(migration("0093_billing_d1_capture.sql"));
  database.exec("COMMIT");
  return database;
}

function enable(database: DatabaseSync): void {
  database.exec("UPDATE billing_d1_capture SET enabled = 1, epoch = epoch + 1 WHERE id = 1");
}

function columns(database: DatabaseSync, table: string) {
  return database.prepare(`SELECT name, type, "notnull", dflt_value, pk FROM pragma_table_info(?)`).all(table);
}

function indexes(database: DatabaseSync, table: string) {
  return database
    .prepare(
      `SELECT list.name, list."unique", list.partial,
              (SELECT group_concat(info.name, ',') FROM pragma_index_info(list.name) AS info) AS columns,
              (SELECT CASE WHEN instr(upper(sql), ' WHERE ') > 0 THEN substr(sql, instr(upper(sql), ' WHERE ') + 7) END
                 FROM sqlite_master WHERE type = 'index' AND name = list.name) AS condition
         FROM pragma_index_list(?) AS list
        WHERE list.origin <> 'pk' OR list.name NOT LIKE 'sqlite_autoindex_%'
        ORDER BY list.name`,
    )
    .all(table)
    .map((row) => ({
      ...row,
      condition: typeof row.condition === "string" ? row.condition.replace(/\s+/g, " ").trim() : null,
    }));
}

describe("billing D1 capture migration 0093", () => {
  it("keeps credit rows and starts with capture off", () => {
    const original = seeded();
    const before = creditTables(original);
    const database = migrated(original);
    expect(creditTables(database)).toEqual(before);
    expect(database.prepare("SELECT enabled, epoch, copy_failures FROM billing_d1_capture").all()).toEqual([
      { enabled: 0, epoch: 0, copy_failures: 0 },
    ]);
    database.exec(`
      INSERT INTO credit_ledger(entry_id, user_id, server_id, amount_tenths, kind, actor_user_id, reference, created_at)
      VALUES ('a2', 'ana', NULL, 20, 'grant', NULL, 'grant-1', 30);
      UPDATE credit_holds SET status = 'released', outcome = 'failed', settled_at = 90 WHERE job_id = 'job-1';
      DELETE FROM credit_ledger WHERE entry_id = 'a2';
    `);
    expect(changes(database)).toEqual([]);
    expect(database.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(database.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
  });

  it("captures inserts, updates, key changes, deletes and rows that triggers and cascades write", () => {
    const database = migrated();
    enable(database);
    database.exec(`
      INSERT INTO credit_ledger(entry_id, user_id, server_id, amount_tenths, kind, actor_user_id, reference, created_at)
      VALUES ('a2', 'ana', NULL, 20, 'grant', NULL, 'grant-1', 30);
    `);
    const auditId = database.prepare("SELECT audit_id FROM credit_audit WHERE reference = 'grant-1'").get()?.audit_id;
    expect(changes(database)).toEqual(['credit_ledger ["a2"]', `credit_audit ["${String(auditId)}"]`]);
    database.exec("DELETE FROM billing_d1_changes");

    database.exec(`
      INSERT INTO credit_media_models(model_id, upstream_id, kind, name, maker, updated_at)
      VALUES ('model-a', 'upstream-a', 'image', 'Model A', 'Maker', 1);
      INSERT INTO credit_media_prices(model_id, resolution, unit, credits, updated_at) VALUES ('model-a', '', 'item', 1.5, 1);
      DELETE FROM billing_d1_changes;
      UPDATE credit_media_models SET model_id = 'model-b' WHERE model_id = 'model-a';
    `);
    expect(changes(database)).toEqual([
      'credit_media_prices ["model-b",""]',
      'credit_media_prices ["model-a",""]',
      'credit_media_models ["model-b"]',
      'credit_media_models ["model-a"]',
    ]);
    database.exec("DELETE FROM billing_d1_changes");

    database.exec("UPDATE credit_balance_snapshots SET ledger_tenths = 150 WHERE user_id = 'ana'");
    database.exec("DELETE FROM users WHERE id = 'ana'");
    const captured = changes(database);
    expect(captured[0]).toBe('credit_balance_snapshots ["ana",null]');
    expect(captured).toEqual(
      expect.arrayContaining([
        'credit_ledger ["a1"]',
        'credit_ledger ["a2"]',
        'credit_holds ["job-1"]',
        'credit_balance_snapshots ["ana",null]',
      ]),
    );
    expect(database.prepare("SELECT count(*) AS left FROM credit_ledger WHERE user_id = 'ana'").get()).toEqual({
      left: 0,
    });
    expect(database.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  });

  it("stops capture when the gate is off again", () => {
    const database = migrated();
    enable(database);
    database.exec("UPDATE billing_d1_capture SET enabled = 0 WHERE id = 1");
    database.exec("UPDATE credit_holds SET check_at = 75 WHERE job_id = 'job-1'");
    expect(changes(database)).toEqual([]);
  });
});

describe("billing D1 schema 0001", () => {
  it("copies the credit tables and the audit triggers of the main D1 without foreign keys", () => {
    const main = tracked(migratedDatabase());
    const billing = tracked(migratedBillingDatabase());
    for (const entry of BILLING_D1_TABLES) {
      const mainColumns = columns(main, entry.name);
      expect(columns(billing, entry.name), entry.name).toEqual(mainColumns);
      expect(
        mainColumns.map((column) => column.name),
        entry.name,
      ).toEqual(entry.columns);
      expect(indexes(billing, entry.name), entry.name).toEqual(indexes(main, entry.name));
      expect(billing.prepare("SELECT * FROM pragma_foreign_key_list(?)").all(entry.name), entry.name).toEqual([]);
    }
    const triggers = billing
      .prepare("SELECT name FROM sqlite_master WHERE type = 'trigger'")
      .all()
      .map((row) => String(row.name));
    const mainAuditTriggers = main
      .prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND name LIKE 'credit_audit%' ORDER BY name")
      .all()
      .map((row) => String(row.name));
    expect(mainAuditTriggers.length).toBeGreaterThan(0);
    expect(triggers.filter((name) => !name.startsWith("billing_d1_")).sort()).toEqual(mainAuditTriggers);
    expect(billing.prepare("SELECT epoch, lease_until FROM billing_d1_state").all()).toEqual([
      { epoch: 0, lease_until: 0 },
    ]);
  });

  it("keeps every column value through the JSON row copy", () => {
    const main = tracked(migratedDatabase());
    main.exec(`
      INSERT INTO users(id, identity_key, email, name, avatar_url, created_at, updated_at)
      VALUES ('ana', 'email:ana', 'ana@example.test', NULL, NULL, 1, 1);
      INSERT INTO credit_media_models(model_id, upstream_id, kind, name, maker, specs, updated_at)
      VALUES ('model-a', 'upstream-a', 'video', 'Model A', 'Maker', '{"seconds":[5,10]}', 9007199254740993);
      INSERT INTO credit_media_prices(model_id, resolution, unit, credits, silent_credits, updated_at)
      VALUES ('model-a', '720p', 'second', 2.5, 2.0, 1);
      INSERT INTO credit_holds(job_id, user_id, server_id, actor_user_id, model_id, credits_tenths, created_at, check_at, expires_at, upstream_params)
      VALUES ('job-1', 'ana', NULL, NULL, 'model-a', 30, 60, 70, 80, '{"a":"b"}');
    `);
    const billing = tracked(migratedBillingDatabase());
    for (const entry of BILLING_D1_TABLES) {
      const rows = main
        .prepare(`SELECT ${billingD1RowJson(entry)} AS row FROM ${entry.name}`)
        .all()
        .map((row) => String(row.row));
      billing.prepare(billingD1InsertRows(entry)).run(`[${rows.join(",")}]`);
      const read = (database: DatabaseSync) =>
        database
          .prepare(
            `SELECT ${entry.columns.map((column) => `quote(${column}) AS ${column}`).join(", ")} FROM ${entry.name} ORDER BY rowid`,
          )
          .all();
      expect(read(billing), entry.name).toEqual(read(main));
    }
  });
});
