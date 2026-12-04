import type { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { migratedDatabase, migration } from "./sqlite-d1";

const databases: DatabaseSync[] = [];

afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

function before(): DatabaseSync {
  const database = migratedDatabase("0098_operator_host_self_prepare.sql");
  databases.push(database);
  database.exec(`
    INSERT INTO users(id, identity_key, email, name, avatar_url, created_at, updated_at)
      VALUES ('owner', 'email:owner@example.com', 'owner@example.com', 'Ada', NULL, 1, 2);
    INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at)
      VALUES ('session', 'owner', 'hash', 9, 5, 6);
    INSERT INTO auth_rate_limits(key_hash, window_start, attempts) VALUES ('ip', 1, 2);
  `);
  return database;
}

const SNAPSHOT = [
  "SELECT id, identity_key, email, name, created_at, updated_at FROM users ORDER BY id",
  "SELECT id, user_id, token_hash, expires_at, created_at, last_used_at, revoked_at FROM auth_sessions ORDER BY id",
  "SELECT key_hash, window_start, attempts FROM auth_rate_limits ORDER BY key_hash",
];

const REQUEST = `INSERT INTO extension_sign_in_requests(
  id, poll_token_hash, user_id, extension_id, client_challenge, match_number, choices, platform, status,
  created_at, expires_at
) VALUES (?, ?, ?, 'extension', 'challenge', ?, '12,47,83', 'macos', ?, 1, 2)`;

describe("extension sign-in migration", () => {
  it("keeps every account, session and rate limit", () => {
    const database = before();
    const earlier = SNAPSHOT.map((query) => database.prepare(query).all());
    database.exec(migration("0099_extension_sign_in_requests.sql"));
    expect(SNAPSHOT.map((query) => database.prepare(query).all())).toEqual(earlier);
    expect(database.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(database.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
  });

  it("accepts the writes of the Worker that runs before the deploy", () => {
    const database = before();
    database.exec(migration("0099_extension_sign_in_requests.sql"));
    database.exec(`
      INSERT INTO users(id, identity_key, email, name, avatar_url, created_at, updated_at)
        VALUES ('new', 'email:new@example.com', 'new@example.com', NULL, NULL, 10, 10);
      INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at)
        VALUES ('new-session', 'new', 'new-hash', 99, 10, 10);
      DELETE FROM users WHERE id = 'new';
    `);
    expect(database.prepare("SELECT count(*) AS count FROM auth_sessions").get()).toEqual({ count: 1 });
    expect(database.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  });

  it("keeps one poll token, valid numbers and statuses, and removes requests with their account", () => {
    const database = before();
    database.exec(migration("0099_extension_sign_in_requests.sql"));
    const insert = database.prepare(REQUEST);
    insert.run("request", "token", "owner", 47, "pending");
    insert.run("hidden", "hidden-token", null, 12, "pending");
    database.exec("INSERT INTO extension_sign_in_snoozes(user_id, snoozed_until) VALUES ('owner', 99)");
    expect(() => insert.run("again", "token", "owner", 47, "pending")).toThrow(/UNIQUE constraint failed/);
    expect(() => insert.run("small", "small-token", "owner", 9, "pending")).toThrow(/CHECK constraint failed/);
    expect(() => insert.run("status", "status-token", "owner", 47, "expired")).toThrow(/CHECK constraint failed/);
    database.exec("DELETE FROM users WHERE id = 'owner'");
    expect(database.prepare("SELECT id FROM extension_sign_in_requests").all()).toEqual([{ id: "hidden" }]);
    expect(database.prepare("SELECT count(*) AS count FROM extension_sign_in_snoozes").get()).toEqual({ count: 0 });
  });
});
