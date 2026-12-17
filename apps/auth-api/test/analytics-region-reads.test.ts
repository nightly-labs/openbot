import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { Effect } from "effect";
import { afterEach, describe, expect, it } from "vitest";
import { sqliteD1 } from "../scripts/sqlite-d1";
import { AuthService } from "../src/server/auth-service";
import { sha256 } from "../src/server/crypto";
import { D1AuthRepository } from "../src/server/d1-auth-repository";
import { setReplicaRoute } from "../src/server/observed-d1";

const databases: DatabaseSync[] = [];
const NOW = 1_797_500_000_000;
const TOKEN = "session-token-analytics-region-test";

afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

function migratedDatabase(): DatabaseSync {
  const database = new DatabaseSync(":memory:");
  databases.push(database);
  database.exec("PRAGMA foreign_keys = ON");
  const migrations = new URL("../migrations/", import.meta.url);
  for (const name of readdirSync(migrations)
    .filter((file) => file.endsWith(".sql"))
    .sort()) {
    database.exec(readFileSync(new URL(name, migrations), "utf8"));
  }
  return database;
}

async function seedUser(database: DatabaseSync, userId: string, regionDefault: number | null) {
  const tokenHash = await Effect.runPromise(sha256(TOKEN));
  database
    .prepare(
      `INSERT INTO users(id, identity_key, email, name, avatar_url, analytics_enabled, analytics_region_default, created_at, updated_at)
       VALUES (?, ?, ?, 'Ada', NULL, NULL, ?, ?, ?)`,
    )
    .run(userId, `email:${userId}@example.com`, `${userId}@example.com`, regionDefault, NOW - 10_000, NOW - 10_000);
  database
    .prepare(
      `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at, revoked_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL)`,
    )
    .run(`session-${userId}`, userId, tokenHash, NOW + 86_400_000, NOW - 10_000, NOW - 1_000);
}

function makeHarness(primarySql: DatabaseSync, replicaSql: DatabaseSync) {
  const primaryQueries: string[] = [];
  const replicaQueries: string[] = [];
  const primary = sqliteD1(primarySql, async (query) => {
    primaryQueries.push(query.replace(/\s+/g, " ").trim());
  });
  const replica = sqliteD1(replicaSql, async (query) => {
    replicaQueries.push(query.replace(/\s+/g, " ").trim());
  });
  setReplicaRoute(primary, replica);
  const service = new AuthService({
    repository: new D1AuthRepository(primary),
    delivery: null,
    now: () => NOW,
  });
  return { service, primaryQueries, replicaQueries };
}

describe("AuthService.recordAnalyticsRegion", () => {
  it("skips primary reads and UPDATE when the replica already has the matching region default", async () => {
    const primarySql = migratedDatabase();
    const replicaSql = migratedDatabase();
    await seedUser(primarySql, "u-same", 1);
    await seedUser(replicaSql, "u-same", 1);
    const { service, primaryQueries, replicaQueries } = makeHarness(primarySql, replicaSql);

    const setting = await Effect.runPromise(service.recordAnalyticsRegion(TOKEN, true));

    expect(setting).toEqual({ enabled: null, regionDefault: true });
    expect(primaryQueries).toEqual([]);
    expect(replicaQueries.some((sql) => sql.includes("analytics_region_default FROM users"))).toBe(true);
    expect(replicaQueries.some((sql) => sql.includes("UPDATE users SET analytics_region_default"))).toBe(false);
  });

  it("writes the region default on primary when unset or changed", async () => {
    const primarySql = migratedDatabase();
    const replicaSql = migratedDatabase();
    await seedUser(primarySql, "u-change", null);
    await seedUser(replicaSql, "u-change", null);
    const { service, primaryQueries } = makeHarness(primarySql, replicaSql);

    const first = await Effect.runPromise(service.recordAnalyticsRegion(TOKEN, true));
    expect(first).toEqual({ enabled: null, regionDefault: true });
    expect(primaryQueries.filter((sql) => sql.includes("UPDATE users SET analytics_region_default"))).toHaveLength(1);

    replicaSql.prepare("UPDATE users SET analytics_region_default = 1 WHERE id = 'u-change'").run();
    primaryQueries.length = 0;

    const repeat = await Effect.runPromise(service.recordAnalyticsRegion(TOKEN, true));
    expect(repeat).toEqual({ enabled: null, regionDefault: true });
    expect(primaryQueries).toEqual([]);

    const changed = await Effect.runPromise(service.recordAnalyticsRegion(TOKEN, false));
    expect(changed).toEqual({ enabled: null, regionDefault: false });
    expect(primaryQueries.filter((sql) => sql.includes("UPDATE users SET analytics_region_default"))).toHaveLength(1);
    expect(primarySql.prepare("SELECT analytics_region_default FROM users WHERE id = 'u-change'").get()).toEqual({
      analytics_region_default: 0,
    });
  });

  it("skips primary when onByDefault is null", async () => {
    const primarySql = migratedDatabase();
    const replicaSql = migratedDatabase();
    await seedUser(primarySql, "u-unknown", 0);
    await seedUser(replicaSql, "u-unknown", 0);
    const { service, primaryQueries } = makeHarness(primarySql, replicaSql);

    const setting = await Effect.runPromise(service.recordAnalyticsRegion(TOKEN, null));
    expect(setting).toEqual({ enabled: null, regionDefault: false });
    expect(primaryQueries).toEqual([]);
  });

  it("falls back to primary when a brand-new user has not reached the replica yet", async () => {
    const primarySql = migratedDatabase();
    const replicaSql = migratedDatabase();
    await seedUser(primarySql, "u-fresh", null);
    const { service, primaryQueries } = makeHarness(primarySql, replicaSql);

    const setting = await Effect.runPromise(service.recordAnalyticsRegion(TOKEN, true));
    expect(setting).toEqual({ enabled: null, regionDefault: true });
    expect(primaryQueries.some((sql) => sql.includes("UPDATE users SET analytics_region_default"))).toBe(true);
  });
});
