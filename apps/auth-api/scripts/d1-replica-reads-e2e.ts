import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { ACCOUNT_BOOKMARK_HEADER } from "@openbot/contracts/account-bookmark";
import { Effect } from "effect";
import { ownAccountReadsFor } from "../src/server/auth-service";
import { D1AuthRepository } from "../src/server/d1-auth-repository";
import { observedD1 } from "../src/server/observed-d1";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "d1-replica-reads-e2e");
const MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const NOW = Date.parse("2026-11-27T13:00:00Z");
const DAY_MS = 24 * 60 * 60 * 1000;
const ACTIVITY_INTERVAL_MS = 6 * 60 * 60_000;
const AFTER_ACTIVITY_INTERVAL = NOW + ACTIVITY_INTERVAL_MS + 60_000;
const OWN_BOOKMARK = `00000002-00000000-00000000-${"0".repeat(32)}`;

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

function addSession(database: DatabaseSync, id: string, userId: string, token: string): void {
  database
    .prepare(
      "INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(id, userId, tokenHash(token), NOW + DAY_MS, NOW, NOW);
}

function migratedDatabase(): DatabaseSync {
  const database = new DatabaseSync(":memory:");
  database.exec("PRAGMA foreign_keys = ON");
  for (const name of readdirSync(MIGRATIONS).sort()) database.exec(readFileSync(join(MIGRATIONS, name), "utf8"));
  database
    .prepare("INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)")
    .run("user", "email:user", "user@example.test", "Old name");
  addSession(database, "old-session", "user", "old-token");
  return database;
}

interface ReplicaCounts {
  replica: number;
  primary: number;
  activityWrites: number;
}

const ACTIVITY_WRITE = /^\s*UPDATE auth_sessions SET last_used_at\b/iu;

function laggingReplicaD1(primary: DatabaseSync, replica: DatabaseSync, counts: ReplicaCounts): D1Database {
  const primaryD1 = sqliteD1(primary);
  const replicaD1 = sqliteD1(replica);
  const countedPrepare =
    (target: D1Database, key: keyof ReplicaCounts) =>
    (query: string): D1PreparedStatement => {
      counts[key] += 1;
      if (ACTIVITY_WRITE.test(query)) counts.activityWrites += 1;
      return target.prepare(query);
    };
  const session: D1DatabaseSession = {
    prepare: (query: string) => {
      if (/^\s*SELECT\b/iu.test(query)) return countedPrepare(replicaD1, "replica")(query);
      if (ACTIVITY_WRITE.test(query)) counts.activityWrites += 1;
      return primaryD1.prepare(query);
    },
    batch: (statements) => primaryD1.batch(statements),
    getBookmark: () => null,
  };
  return {
    prepare: countedPrepare(primaryD1, "primary"),
    batch: (statements) => primaryD1.batch(statements),
    exec: (query) => primaryD1.exec(query),
    withSession: () => session,
    dump: () => primaryD1.dump(),
  };
}

async function main() {
  const primary = migratedDatabase();
  const replica = migratedDatabase();
  addSession(primary, "new-session", "user", "new-token");
  primary.prepare("UPDATE users SET name = 'New name' WHERE id = 'user'").run();

  const counts: ReplicaCounts = { replica: 0, primary: 0, activityWrites: 0 };
  const repository = new D1AuthRepository(observedD1(laggingReplicaD1(primary, replica, counts)));

  const other = await observedD1(laggingReplicaD1(primary, replica, counts))
    .prepare("SELECT name FROM users WHERE id = 'user'")
    .first<{ name: string }>();
  check(
    "a query outside the session lookup reads the primary only",
    other?.name === "New name" && counts.replica === 0,
    {
      name: other?.name ?? null,
      counts: { ...counts },
    },
  );

  const ownAccountReads = (method: string, bookmark: string | null) =>
    ownAccountReadsFor(
      new Request("https://openbot.test/v1/me", {
        method,
        headers: bookmark ? { [ACCOUNT_BOOKMARK_HEADER]: bookmark } : {},
      }),
    );
  const reads = Object.fromEntries(
    ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"].map((method) => [method, ownAccountReads(method, OWN_BOOKMARK)]),
  );
  const withoutBookmark = ownAccountReads("GET", null);
  check(
    "only a GET or HEAD of the own account with a bookmark picks the replica for its session lookup",
    reads.GET === "replica" &&
      reads.HEAD === "replica" &&
      withoutBookmark === "primary" &&
      ["POST", "PUT", "PATCH", "DELETE"].every((method) => reads[method] === "primary"),
    { ...reads, withoutBookmark },
  );

  const primaryRead = await Effect.runPromise(repository.authenticate("old-token", NOW + 60_000));
  const desktopRead = await Effect.runPromise(repository.authenticateDesktopSession("old-token", NOW + 120_000));
  check(
    "a session lookup that does not ask for the replica reads the primary",
    primaryRead?.name === "New name" && desktopRead?.name === "New name" && counts.replica === 0,
    { names: [primaryRead?.name ?? null, desktopRead?.name ?? null], counts: { ...counts } },
  );

  await Effect.runPromise(repository.authenticate("old-token", NOW + ACTIVITY_INTERVAL_MS - 60_000));
  const untouched = primary
    .prepare("SELECT last_used_at FROM auth_sessions WHERE id = 'old-session'")
    .get()?.last_used_at;
  check("a session lookup within 6 hours of the last activity does not write", untouched === NOW, { untouched });

  const replicaRead = await Effect.runPromise(repository.authenticate("old-token", AFTER_ACTIVITY_INTERVAL, "replica"));
  check(
    "a session lookup for a read request reads the replica through the Effect runtime",
    replicaRead?.name === "Old name" && counts.replica === 1,
    { name: replicaRead?.name ?? null, counts: { ...counts } },
  );

  const primaryBefore = counts.primary;
  const newSession = await Effect.runPromise(
    repository.authenticate("new-token", AFTER_ACTIVITY_INTERVAL + 20_000, "replica"),
  );
  check(
    "a session that the replica does not have yet is read from the primary, so a new sign-in is not refused",
    newSession?.id === "user" && counts.replica === 2 && counts.primary > primaryBefore,
    { user: newSession?.id ?? null, counts: { ...counts } },
  );

  const missing = await Effect.runPromise(
    repository.authenticate("no-token", AFTER_ACTIVITY_INTERVAL + 40_000, "replica"),
  );
  check("an unknown session is still refused after the primary read", missing === null, { counts: { ...counts } });

  const touched = primary
    .prepare("SELECT last_used_at FROM auth_sessions WHERE id = 'old-session'")
    .get()?.last_used_at;
  check("the activity update after a replica read writes to the primary", touched === AFTER_ACTIVITY_INTERVAL, {
    touched,
  });

  const writesBeforeBurst = counts.activityWrites;
  for (let request = 1; request <= 20; request += 1)
    await Effect.runPromise(repository.authenticate("old-token", AFTER_ACTIVITY_INTERVAL + request * 1_000, "replica"));
  check(
    "lookups while the replica still shows the old activity time do not write the activity again",
    counts.activityWrites === writesBeforeBurst,
    { writesBeforeBurst, writesAfterBurst: counts.activityWrites },
  );

  const nextInterval = AFTER_ACTIVITY_INTERVAL + ACTIVITY_INTERVAL_MS + 60_000;
  await Effect.runPromise(repository.authenticate("old-token", nextInterval, "replica"));
  const touchedAgain = primary
    .prepare("SELECT last_used_at FROM auth_sessions WHERE id = 'old-session'")
    .get()?.last_used_at;
  check(
    "the activity is written again after the next interval",
    counts.activityWrites === writesBeforeBurst + 1 && touchedAgain === nextInterval,
    { touchedAgain, writes: counts.activityWrites },
  );

  const passed = checks.every((entry) => entry.passed);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, checks }, null, 2)}\n`);
  for (const entry of checks) console.log(`${entry.passed ? "ok" : "FAIL"} ${entry.name}`);
  if (!passed) process.exit(1);
}

await main();
