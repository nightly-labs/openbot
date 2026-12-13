import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { Effect } from "effect";
import {
  type AuthRetentionResult,
  authRetentionOperations,
  authRetentionSelect,
  pruneExpiredAuthData,
} from "../src/server/auth-data-retention";
import { HOST_D1_TABLES } from "../src/server/host-d1-tables";
import { REMOTE_AUTH_EVENT_DELIVERED, REMOTE_AUTH_EVENT_RETENTION_MS } from "../src/server/remote-control-plane";
import { SESSION_CHANGES_RETENTION_MS } from "../src/server/session-cache";
import { createWorkerHandler } from "../src/server/worker-handler";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "auth-retention-e2e");
const MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const NOW = Date.UTC(2026, 10, 28, 12, 35);
const HOST_TABLES: ReadonlySet<string> = new Set(HOST_D1_TABLES.map((table) => table.name));
const HOUR = 60 * 60_000;
const ROWS_PER_TABLE = 240;
const RUN_LIMIT = 10_000;
const BACKLOG = RUN_LIMIT + 700;

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

const releasedRules: { table: string; where: string; cutoff: number }[] = [
  { table: "email_login_challenges", where: "expires_at <= ?", cutoff: NOW },
  { table: "auth_sessions", where: "expires_at <= ? OR revoked_at IS NOT NULL", cutoff: NOW },
  { table: "credit_code_limits", where: "window_start <= ?", cutoff: NOW - HOUR },
  { table: "team_auth_tickets", where: "expires_at <= ? OR consumed_at IS NOT NULL", cutoff: NOW },
  {
    table: "remote_sessions",
    where: "expires_at <= ? OR (ended_at IS NOT NULL AND ended_at <= ?1)",
    cutoff: NOW - 10 * 60_000,
  },
  { table: "watch_sessions", where: "expires_at <= ? OR revoked_at IS NOT NULL", cutoff: NOW },
  {
    table: "remote_invites",
    where:
      "expires_at <= ? OR (used_at IS NOT NULL AND used_at <= ?1) OR (revoked_at IS NOT NULL AND revoked_at <= ?1)",
    cutoff: NOW - 24 * HOUR,
  },
  { table: "mobile_connect_links", where: "revoked_at IS NOT NULL AND revoked_at <= ?", cutoff: NOW },
  { table: "server_claims", where: "expires_at <= ? OR redeemed_at IS NOT NULL", cutoff: NOW },
  { table: "company_sign_in_flows", where: "expires_at <= ?", cutoff: NOW },
  { table: "company_sign_in_codes", where: "expires_at <= ? OR redeemed_at IS NOT NULL", cutoff: NOW },
  { table: "auth_session_changes", where: "changed_at <= ?", cutoff: NOW - SESSION_CHANGES_RETENTION_MS },
  {
    table: "remote_auth_events",
    where: `next_attempt_at = ${REMOTE_AUTH_EVENT_DELIVERED} AND created_at <= ?`,
    cutoff: NOW - REMOTE_AUTH_EVENT_RETENTION_MS,
  },
];

const timeColumns = new Set([
  "expires_at",
  "revoked_at",
  "consumed_at",
  "ended_at",
  "used_at",
  "redeemed_at",
  "window_start",
  "changed_at",
  "created_at",
]);

const fixedValues: Record<string, (index: number) => SQLInputValue> = {
  delivery_state: () => "sent",
  key_hash: (index) => index.toString(16).padStart(64, "0"),
  count: () => 1,
  public_key: (index) => `B${index.toString(16).padStart(86, "0")}`,
  role: () => "member",
  purpose: () => "sign_in",
  kind: () => "session",
};

async function migratedDatabase() {
  const database = new DatabaseSync(":memory:");
  for (const name of (await readdir(MIGRATIONS)).sort()) database.exec(await readFile(join(MIGRATIONS, name), "utf8"));
  database.exec("PRAGMA foreign_keys = OFF");
  return database;
}

function nextRandom(seed: { value: number }) {
  seed.value = (seed.value * 1_103_515_245 + 12_345) % 2_147_483_648;
  return seed.value / 2_147_483_648;
}

function timeValue(column: string, notNull: boolean, seed: { value: number }): SQLInputValue {
  const choices = [NOW - 48 * HOUR, NOW - 2 * HOUR, NOW - 5 * 60_000, NOW, NOW + 5 * 60_000, NOW + 48 * HOUR];
  const value = choices[Math.floor(nextRandom(seed) * choices.length)] ?? NOW;
  if (notNull || column === "expires_at" || column === "window_start" || column === "changed_at") return value;
  return nextRandom(seed) < 0.5 ? null : value;
}

function seedTable(database: DatabaseSync, table: string, count: number, seed: { value: number }) {
  const columns = database
    .prepare(`PRAGMA table_info(${table})`)
    .all()
    .map((row) => ({
      name: String(row.name),
      type: String(row.type),
      notnull: Number(row.notnull),
      hasDefault: row.dflt_value !== null,
      pk: Number(row.pk),
    }));
  const written = columns.filter(
    (column) =>
      !(column.pk === 1 && column.type.toUpperCase() === "INTEGER") &&
      ((column.notnull === 1 && !column.hasDefault) ||
        timeColumns.has(column.name) ||
        column.name === "next_attempt_at"),
  );
  const insert = database.prepare(
    `INSERT INTO ${table}(${written.map((column) => column.name).join(", ")}) VALUES (${written.map(() => "?").join(", ")})`,
  );
  for (let index = 0; index < count; index += 1) {
    insert.run(
      ...written.map((column): SQLInputValue => {
        if (column.name === "next_attempt_at") return nextRandom(seed) < 0.5 ? REMOTE_AUTH_EVENT_DELIVERED : NOW;
        const fixed = fixedValues[column.name];
        if (fixed) return fixed(index);
        if (timeColumns.has(column.name)) return timeValue(column.name, column.notnull === 1, seed);
        if (column.type.toUpperCase().includes("INT")) return index;
        return `${table}-${column.name}-${index}`;
      }),
    );
  }
}

function releasedMatches(database: DatabaseSync, rule: (typeof releasedRules)[number]) {
  return Number(
    database.prepare(`SELECT COUNT(*) AS count FROM ${rule.table} WHERE ${rule.where}`).get(rule.cutoff)?.count,
  );
}

function rowCount(database: DatabaseSync, table: string) {
  return Number(database.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get()?.count);
}

async function checkSameRowsAsReleasedRules() {
  const database = await migratedDatabase();
  const seed = { value: 20261128 };
  for (const rule of releasedRules) seedTable(database, rule.table, ROWS_PER_TABLE, seed);
  const expected = Object.fromEntries(
    releasedRules.map((rule) => [rule.table, rowCount(database, rule.table) - releasedMatches(database, rule)]),
  );
  const matched = Object.fromEntries(releasedRules.map((rule) => [rule.table, releasedMatches(database, rule)]));
  const deleted = await Effect.runPromise(pruneExpiredAuthData(sqliteD1(database), NOW));
  const left = Object.fromEntries(releasedRules.map((rule) => [rule.table, rowCount(database, rule.table)]));
  check(
    "each table keeps exactly the rows that the released single-batch rules kept",
    releasedRules.every((rule) => left[rule.table] === expected[rule.table]),
    { expected, left },
  );
  check(
    "each table had rows to delete and rows to keep, so the comparison is not empty",
    releasedRules.every((rule) => (matched[rule.table] ?? 0) > 0 && (expected[rule.table] ?? 0) > 0),
    matched,
  );
  const total = Object.values(deleted).reduce((sum, value) => sum + value, 0);
  check(
    "the reported counts add up to the deleted rows",
    total === Object.values(matched).reduce((sum, value) => sum + value, 0),
    deleted,
  );
}

async function checkIndexedPlans() {
  const database = await migratedDatabase();
  const plans = authRetentionOperations(NOW).map((operation) => ({
    table: operation.table,
    where: operation.where,
    plan: database
      .prepare(`EXPLAIN QUERY PLAN ${authRetentionSelect(operation)}`)
      .all(...operation.parameters, 500)
      .map((row) => String(row.detail)),
  }));
  check(
    "every retention delete finds its rows through an index and scans no table",
    plans.every(
      (entry) =>
        entry.plan.some((detail) => detail.includes("USING")) && !entry.plan.some((detail) => /^SCAN /.test(detail)),
    ),
    plans,
  );
}

async function checkBoundedRuns() {
  const database = await migratedDatabase();
  const insert = database.prepare(
    "INSERT INTO auth_session_changes(kind, subject_id, changed_at) VALUES ('session', ?, ?)",
  );
  database.exec("BEGIN");
  for (let index = 0; index < BACKLOG; index += 1)
    insert.run(`old-${index}`, NOW - SESSION_CHANGES_RETENTION_MS - HOUR);
  for (let index = 0; index < 50; index += 1) insert.run(`new-${index}`, NOW);
  database.exec("COMMIT");
  const d1 = sqliteD1(database);
  const statements: string[] = [];
  const batches: string[][] = [];
  const counted = sqliteD1(database);
  counted.prepare = (query: string) => {
    statements.push(query);
    return d1.prepare(query);
  };
  counted.batch = (batch) => {
    batches.push(statements.slice(-batch.length));
    return d1.batch(batch);
  };
  const first: AuthRetentionResult = await Effect.runPromise(pruneExpiredAuthData(counted, NOW));
  const afterFirst = rowCount(database, "auth_session_changes");
  const second = await Effect.runPromise(pruneExpiredAuthData(d1, NOW));
  check(
    "one run deletes at most 10,000 rows of a table, and the next run deletes the rest",
    first.sessionChanges === RUN_LIMIT &&
      afterFirst === BACKLOG - RUN_LIMIT + 50 &&
      second.sessionChanges === BACKLOG - RUN_LIMIT &&
      rowCount(database, "auth_session_changes") === 50,
    { first: first.sessionChanges, afterFirst, second: second.sessionChanges },
  );
  const operations = authRetentionOperations(NOW);
  const batched = new Set(batches.flat());
  const single = statements.filter((query) => !batched.has(query));
  const sessionOperations = operations.filter(
    (operation) => operation.table === "auth_sessions" || operation.table === "watch_sessions",
  );
  check(
    "each delete statement names one table and a row limit, with no batch, and a host table delete returns its rows",
    single.length === operations.length &&
      single.every((query) => {
        const table = /^DELETE FROM ([a-z_]+) /u.exec(query)?.[1] ?? "";
        return query.endsWith(HOST_TABLES.has(table) ? "LIMIT ?) RETURNING 1" : "LIMIT ?)");
      }) &&
      single.some((query) => query.endsWith("RETURNING 1")),
    { statements: single.length },
  );
  check(
    "a session chunk deletes its token directory rows and its session rows in one batch, each with the row limit",
    batches.length === sessionOperations.length &&
      batches.every((batch) => {
        const last = batch.at(-1) ?? "";
        return (
          /^DELETE FROM (auth_sessions|watch_sessions) /u.test(last) &&
          last.endsWith("LIMIT ?) RETURNING user_id") &&
          batch.slice(0, -1).every((query) => query.startsWith("DELETE FROM session_token_directory ")) &&
          batch.every((query) => query.includes("LIMIT ?)"))
        );
      }),
    { batches: batches.map((batch) => batch.length) },
  );
}

async function checkTokenDirectoryRows() {
  const database = await migratedDatabase();
  const signIn = database.prepare(
    "INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at) VALUES (?, 'user', ?, ?, 0, 0)",
  );
  const watch = database.prepare(
    "INSERT INTO watch_sessions(watch_session_id, user_id, auth_session_hash, token_hash, public_key, created_at, expires_at, last_used_at) VALUES (?, 'user', ?, ?, 'B' || printf('%086d', 0), 0, ?, 0)",
  );
  const entry = database.prepare(
    "INSERT INTO session_token_directory(token_hash, user_id, kind, session_id, created_at) VALUES (?, 'user', ?, ?, 0)",
  );
  signIn.run("expired", "expired-hash", NOW - HOUR);
  signIn.run("live", "live-hash", NOW + HOUR);
  watch.run("watch-of-expired", "expired-hash", "watch-expired-hash", NOW + HOUR);
  watch.run("watch-of-live", "live-hash", "watch-live-hash", NOW + HOUR);
  watch.run("watch-expired", "live-hash", "watch-own-expired-hash", NOW - HOUR);
  entry.run("expired-hash", "auth", "expired");
  entry.run("live-hash", "auth", "live");
  entry.run("watch-expired-hash", "watch", "watch-of-expired");
  entry.run("watch-live-hash", "watch", "watch-of-live");
  entry.run("watch-own-expired-hash", "watch", "watch-expired");
  entry.run("other-hash", "auth", "other");
  await Effect.runPromise(pruneExpiredAuthData(sqliteD1(database), NOW));
  const left = database
    .prepare("SELECT token_hash FROM session_token_directory ORDER BY token_hash")
    .all()
    .map((row) => String(row.token_hash));
  check(
    "the retention deletes the token directory rows of each deleted sign-in and watch session, and of the watch sessions of a deleted sign-in, and keeps the others",
    JSON.stringify(left) === JSON.stringify(["live-hash", "other-hash", "watch-live-hash"]),
    { left },
  );
}

async function checkHourlySchedule() {
  const database = await migratedDatabase();
  const runs: number[] = [];
  const handler = createWorkerHandler(
    () => new Response(null, { status: 404 }),
    (db, now) => {
      runs.push(now);
      return pruneExpiredAuthData(db, now);
    },
    () => undefined,
  );
  const times = [
    Date.UTC(2026, 10, 28, 0, 0),
    Date.UTC(2026, 10, 28, 0, 35),
    Date.UTC(2026, 10, 28, 1, 5),
    Date.UTC(2026, 10, 28, 1, 35),
  ];
  for (const scheduledTime of times) await handler.scheduled({ scheduledTime }, { DB: sqliteD1(database) });
  check(
    "the retention runs once each hour at minute 35, not at midnight",
    runs.length === 2 && runs[0] === times[1] && runs[1] === times[3],
    { runs: runs.map((time) => new Date(time).toISOString()) },
  );
}

async function checkRemoteSessionsEachTick() {
  const database = await migratedDatabase();
  const tick = Date.UTC(2026, 10, 28, 1, 5);
  const insert = database.prepare(
    "INSERT INTO remote_sessions(session_id, host_id, user_id, membership_id, started_at, ended_at, expires_at) VALUES (?1, 'host', ?1, 'membership', ?2, ?3, ?4)",
  );
  const ended = 1_200;
  database.exec("BEGIN");
  for (let index = 0; index < ended; index += 1)
    insert.run(`ended-${index}`, tick - HOUR, tick - 20 * 60_000, tick + HOUR);
  for (let index = 0; index < 30; index += 1) insert.run(`expired-${index}`, tick - HOUR, null, tick - 20 * 60_000);
  for (let index = 0; index < 20; index += 1)
    insert.run(`recent-${index}`, tick - HOUR, tick - 5 * 60_000, tick + HOUR);
  for (let index = 0; index < 20; index += 1) insert.run(`active-${index}`, tick - HOUR, null, tick + HOUR);
  database.exec("COMMIT");
  database.exec("INSERT INTO auth_session_changes(kind, subject_id, changed_at) VALUES ('session', 'old', 0)");
  const d1 = sqliteD1(database);
  const tables: string[] = [];
  const counted = sqliteD1(database);
  counted.prepare = (query: string) => {
    const match = /^DELETE FROM (\w+)/u.exec(query);
    if (match?.[1]) tables.push(match[1]);
    return d1.prepare(query);
  };
  const runs: number[] = [];
  const handler = createWorkerHandler(
    () => new Response(null, { status: 404 }),
    (db, now) => {
      runs.push(now);
      return pruneExpiredAuthData(db, now);
    },
    () => undefined,
  );
  await handler.scheduled({ scheduledTime: tick }, { DB: counted });
  const left = database
    .prepare("SELECT session_id FROM remote_sessions ORDER BY session_id")
    .all()
    .map((row) => String(row.session_id));
  check(
    "a five-minute tick that is not at minute 35 deletes the due remote sessions and keeps the others",
    runs.length === 0 && left.length === 40 && left.every((id) => id.startsWith("recent-") || id.startsWith("active-")),
    { runs: runs.length, left: left.length },
  );
  const hourlyTables = new Set(
    authRetentionOperations(tick)
      .map((operation) => operation.table)
      .filter((table) => table !== "remote_sessions"),
  );
  check(
    "the five-minute tick leaves the other hourly retention tables to minute 35",
    tables.includes("remote_sessions") &&
      !tables.some((table) => hourlyTables.has(table)) &&
      rowCount(database, "auth_session_changes") === 1,
    { tables: [...new Set(tables)] },
  );
}

await checkSameRowsAsReleasedRules();
await checkIndexedPlans();
await checkBoundedRuns();
await checkTokenDirectoryRows();
await checkHourlySchedule();
await checkRemoteSessionsEachTick();

await mkdir(OUT, { recursive: true });
const failed = checks.filter((item) => !item.passed);
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed: failed.length === 0, checks }, null, 2)}\n`);
for (const item of checks) process.stdout.write(`${item.passed ? "ok" : "FAILED"} ${item.name}\n`);
if (failed.length > 0) {
  process.stdout.write(`${failed.length} checks failed; see ${join(OUT, "report.json")}\n`);
  process.exit(1);
}
