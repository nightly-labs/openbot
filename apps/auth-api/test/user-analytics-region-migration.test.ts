import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";

const databases: DatabaseSync[] = [];

afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

function migratedTo(lastExclusive: string): DatabaseSync {
  const database = new DatabaseSync(":memory:");
  databases.push(database);
  database.exec("PRAGMA foreign_keys = ON");
  const migrations = new URL("../migrations/", import.meta.url);
  for (const name of readdirSync(migrations)
    .filter((name) => name.endsWith(".sql") && name < lastExclusive)
    .sort()) {
    database.exec(readFileSync(new URL(name, migrations), "utf8"));
  }
  return database;
}

const migration = readFileSync(new URL("../migrations/0108_user_analytics_region.sql", import.meta.url), "utf8");

describe("user analytics region migration", () => {
  it("keeps every account and its analytics answer, and starts each one with no region default", () => {
    const database = migratedTo("0108");
    database.exec(`
      INSERT INTO users(id, identity_key, email, name, avatar_url, created_at, updated_at, analytics_enabled,
                        analytics_answered_at, chat_color)
        VALUES ('on', 'on', 'on@example.com', 'Ada', 'https://example.com/a.png', 1, 2, 1, 5, '#3b82f6'),
               ('off', 'off', 'off@example.com', NULL, NULL, 3, 4, 0, 6, NULL),
               ('unset', 'unset', 'unset@example.com', NULL, NULL, 7, 8, NULL, NULL, NULL);
    `);
    const columns =
      "id, email, name, avatar_url, created_at, updated_at, analytics_enabled, analytics_answered_at, chat_color";
    const before = database.prepare(`SELECT ${columns} FROM users ORDER BY id`).all();
    const changesBefore = database.prepare("SELECT COUNT(*) AS count FROM auth_session_changes").get();
    database.exec(migration);
    expect(database.prepare(`SELECT ${columns} FROM users ORDER BY id`).all()).toEqual(before);
    expect(database.prepare("SELECT id, analytics_region_default FROM users ORDER BY id").all()).toEqual([
      { id: "off", analytics_region_default: null },
      { id: "on", analytics_region_default: null },
      { id: "unset", analytics_region_default: null },
    ]);
    database.exec("UPDATE users SET analytics_region_default = 1 WHERE id = 'unset'");
    expect(database.prepare("SELECT COUNT(*) AS count FROM auth_session_changes").get()).toEqual(changesBefore);
    expect(database.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(database.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
  });

  it("accepts the insert of the Worker that runs before the deploy, and only 0, 1 or NULL", () => {
    const database = migratedTo("0108");
    database.exec(migration);
    database.exec(`INSERT INTO users(id, identity_key, email, name, avatar_url, created_at, updated_at)
      VALUES ('old-worker', 'old-worker', 'old@example.com', NULL, NULL, 1, 1)`);
    expect(database.prepare("SELECT analytics_region_default FROM users WHERE id = 'old-worker'").get()).toEqual({
      analytics_region_default: null,
    });
    database.exec("UPDATE users SET analytics_region_default = 0 WHERE id = 'old-worker'");
    database.exec("UPDATE users SET analytics_region_default = NULL WHERE id = 'old-worker'");
    for (const invalid of [2, -1, "on"]) {
      expect(() =>
        database.prepare("UPDATE users SET analytics_region_default = ? WHERE id = 'old-worker'").run(invalid),
      ).toThrow(/CHECK constraint failed/);
    }
  });
});
