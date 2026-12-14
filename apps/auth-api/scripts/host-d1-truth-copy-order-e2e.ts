import { readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Schema } from "effect";
import type { HostTruthOutboxRow } from "../src/server/host-truth-object";
import { copyHostTruthGroups, flushHostTruthOutbox, type OutboxFlush } from "../src/server/host-truth-outbox";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "host-d1-truth-copy-order");
const MAIN_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const HOST_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations-hosts");
const NOW = 1_800_000_000_000;
const RETRY = NOW + 2_000;
const LATER = NOW + 86_400_000;
const QUEUED = NOW - 1_000;

const decodeEventIds = Schema.decodeUnknownSync(Schema.Array(Schema.Struct({ event_id: Schema.String })));

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function migrated(directory: string): DatabaseSync {
  const database = new DatabaseSync(":memory:");
  database.exec("PRAGMA foreign_keys = ON");
  for (const name of readdirSync(directory).sort()) database.exec(readFileSync(join(directory, name), "utf8"));
  return database;
}

function rows(database: DatabaseSync, sql: string): unknown[] {
  return JSON.parse(JSON.stringify(database.prepare(sql).all()));
}

function same(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function failInserts(database: DatabaseSync, table: string): () => void {
  const trigger = `fail_${table}`;
  database.exec(`CREATE TRIGGER ${trigger} BEFORE INSERT ON ${table} BEGIN SELECT RAISE(ABORT, 'write failed'); END`);
  return () => database.exec(`DROP TRIGGER ${trigger}`);
}

function failingQuery(database: D1Database, marker: string): D1Database {
  const failed = new WeakSet<D1PreparedStatement>();
  const refused = (): D1PreparedStatement => {
    const statement: D1PreparedStatement = {
      bind: () => statement,
      first: () => Promise.reject(new Error("read failed")),
      all: () => Promise.reject(new Error("read failed")),
      run: () => Promise.reject(new Error("read failed")),
      raw: () => {
        throw new Error("read failed");
      },
    };
    failed.add(statement);
    return statement;
  };
  const prepare = (query: string) => (query.includes(marker) ? refused() : database.prepare(query));
  const batch = <T>(statements: D1PreparedStatement[]) =>
    statements.some((statement) => failed.has(statement))
      ? Promise.reject(new Error("read failed"))
      : database.batch<T>(statements);
  return {
    prepare,
    batch,
    exec: (query) => database.exec(query),
    dump: () => database.dump(),
    withSession: () => ({ prepare, batch, getBookmark: () => null }),
  };
}

function session(
  id: string,
  userId: string,
  membershipId: string,
  hash: string | null,
  endedAt: number | null = null,
): HostTruthOutboxRow {
  return {
    session_id: id,
    host_id: "host",
    user_id: userId,
    membership_id: membershipId,
    auth_session_hash: hash,
    started_at: QUEUED - 1_000,
    expires_at: LATER,
    ended_at: endedAt,
    queued_at: QUEUED,
    version: 1,
  };
}

const OWNER_ROWS = [
  session("s-live", "user", "m-user", "live-hash"),
  session("s-revoked", "user", "m-user", "revoked-hash"),
  session("s-plain", "user", "m-user", null),
  session("s-ended", "user", "m-user", null, QUEUED + 500),
  session("s-dup", "user", "m-user", "dup-hash"),
  session("s-no-member", "user", "m-missing", null),
];
const OTHER_ROWS = [
  session("s-other", "other", "m-other", "other-hash"),
  session("s-ghost", "ghost", "m-user", null),
  session("s-wrong-owner", "user", "m-user", "other-hash"),
];
const GROUPS = [OWNER_ROWS, OTHER_ROWS];
const NOT_COPIED = new Set(["s-ghost", "s-no-member"]);

interface Pair {
  readonly main: DatabaseSync;
  readonly host: DatabaseSync;
  readonly ordered: boolean;
}

function hostRows(database: DatabaseSync, userActive: boolean, otherActive: boolean) {
  database.exec(`
    INSERT INTO remote_hosts(host_id, owner_user_id, name, created_at, updated_at) VALUES ('host', 'user', 'Host', 1, 1);
    INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
      VALUES ('m-user', 'host', 'user', 'owner', '${userActive ? "active" : "revoked"}', 1, 1);
    INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
      VALUES ('m-other', 'host', 'other', 'member', '${otherActive ? "active" : "revoked"}', 1, 1);
  `);
}

function pair(ordered: boolean): Pair {
  const main = migrated(MAIN_MIGRATIONS);
  const host = ordered ? migrated(HOST_MIGRATIONS) : main;
  main.exec(`
    INSERT INTO users(id, identity_key, email, created_at, updated_at) VALUES ('user', 'email:user', 'user@example.test', 1, 1);
    INSERT INTO users(id, identity_key, email, created_at, updated_at) VALUES ('other', 'email:other', 'other@example.test', 1, 1);
    INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at)
      VALUES ('a-live', 'user', 'live-hash', ${LATER}, 1, 1);
    INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at, revoked_at)
      VALUES ('a-revoked', 'user', 'revoked-hash', ${LATER}, 1, 1, ${QUEUED});
    INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at)
      VALUES ('a-dup', 'user', 'dup-hash', ${LATER}, 1, 1);
    INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at)
      VALUES ('a-other', 'other', 'other-hash', ${LATER}, 1, 1);
  `);
  hostRows(host, true, false);
  if (ordered) hostRows(main, false, true);
  host.exec(`
    INSERT INTO remote_sessions(session_id, host_id, user_id, membership_id, started_at, expires_at, auth_session_hash)
      VALUES ('s-dup-old', 'host', 'user', 'm-user', 1, ${LATER}, 'dup-hash');
  `);
  return { main, host, ordered };
}

function copyGroups(target: Pair, now = NOW): Promise<OutboxFlush[]> {
  return target.ordered
    ? copyHostTruthGroups(sqliteD1(target.main), GROUPS, now, sqliteD1(target.host))
    : copyHostTruthGroups(sqliteD1(target.main), GROUPS, now);
}

function state(target: Pair) {
  return {
    sessions: rows(
      target.host,
      "SELECT session_id, host_id, user_id, membership_id, started_at, expires_at, ended_at, auth_session_hash FROM remote_sessions ORDER BY session_id",
    ),
    events: rows(
      target.main,
      "SELECT event_id, payload, created_at, attempts, next_attempt_at FROM remote_auth_events ORDER BY event_id",
    ),
  };
}

function mainSessions(target: Pair): unknown[] {
  return target.ordered ? rows(target.main, "SELECT session_id FROM remote_sessions") : [];
}

function eventsAt(events: readonly unknown[], sessionIds: ReadonlySet<string>, from: number, to: number) {
  return JSON.parse(
    JSON.stringify(events).replaceAll(
      new RegExp(`session-ended:(${[...sessionIds].join("|")}):${from}`, "g"),
      (_match, id: string) => `session-ended:${id}:${to}`,
    ),
  );
}

function onHost(flushes: readonly OutboxFlush[]): OutboxFlush[] {
  return flushes.map((flush) => (flush.copied ? { ...flush, database: "host" } : flush));
}

async function batchReference() {
  const target = pair(false);
  const flushed = await copyGroups(target);
  return { flushed, ...state(target) };
}

async function sameRowsAsBatch(reference: Awaited<ReturnType<typeof batchReference>>) {
  const target = pair(true);
  const flushed = await copyGroups(target);
  const ordered = state(target);
  const single = pair(true);
  const flushedOnce = await flushHostTruthOutbox(
    sqliteD1(single.main),
    GROUPS.flat(),
    NOW,
    false,
    sqliteD1(single.host),
  );
  const singleState = state(single);
  check(
    "with the host truth on HOST_DB, the truth copy gives the same sessions, end events and flush results as the batch path, and each flush result names HOST_DB",
    same(flushed, onHost(reference.flushed)) &&
      same(ordered.sessions, reference.sessions) &&
      same(ordered.events, reference.events) &&
      reference.events.length === 6,
    { reference, ordered: { flushed, ...ordered } },
  );
  check(
    "flushHostTruthOutbox with the host truth on HOST_DB gives the same sessions and end events as the batch copy",
    flushedOnce.copied && same(singleState.sessions, reference.sessions) && same(singleState.events, reference.events),
    { flushedOnce, singleState },
  );
  check(
    "the ordered copy reads the memberships on HOST_DB and the account sessions on the main D1, and writes no session on the main D1",
    mainSessions(target).length === 0 && mainSessions(single).length === 0,
    { main: mainSessions(target), single: mainSessions(single) },
  );
}

async function authReadFails(reference: Awaited<ReturnType<typeof batchReference>>) {
  const target = pair(true);
  const before = state(target);
  const failed = await copyHostTruthGroups(
    failingQuery(sqliteD1(target.main), "LEFT JOIN auth_sessions"),
    GROUPS,
    NOW,
    sqliteD1(target.host),
  );
  const after = state(target);
  const retried = await copyGroups(target);
  const retriedState = state(target);
  check(
    "when the account read on the main D1 fails or the Worker stops after it, the copy is not done and no row changes on either database",
    failed.every((flush) => !flush.copied) && same(before, after),
    { failed, before, after },
  );
  check(
    "a retry after the failed account read gives the same rows as the batch path",
    same(retried, onHost(reference.flushed)) &&
      same(retriedState, { sessions: reference.sessions, events: reference.events }),
    { retried, retriedState },
  );
}

async function hostCopyFails(reference: Awaited<ReturnType<typeof batchReference>>) {
  const target = pair(true);
  const before = state(target);
  const restore = failInserts(target.host, "remote_sessions");
  const failed = await copyGroups(target);
  const after = state(target);
  restore();
  const retried = await copyGroups(target);
  const retriedState = state(target);
  check(
    "when the copy on HOST_DB fails, the copy is not done and no row changes on either database",
    failed.every((flush) => !flush.copied) && same(before, after),
    { failed, before, after },
  );
  check(
    "a retry after the failed copy on HOST_DB gives the same rows as the batch path",
    same(retried, onHost(reference.flushed)) &&
      same(retriedState, { sessions: reference.sessions, events: reference.events }),
    { retried, retriedState },
  );
}

async function eventWriteFails(reference: Awaited<ReturnType<typeof batchReference>>) {
  const target = pair(true);
  const restore = failInserts(target.main, "remote_auth_events");
  const failed = await copyGroups(target);
  const after = state(target);
  restore();
  const retried = await copyGroups(target);
  const retriedState = state(target);
  check(
    "when the end events on the main D1 fail, the copy is not done: the sessions are on HOST_DB and no end event is written",
    failed.every((flush) => !flush.copied) && same(after.sessions, reference.sessions) && after.events.length === 0,
    { failed, after },
  );
  check(
    "a retry after the failed end events writes each end event once, with the same rows as the batch path",
    same(retried, onHost(reference.flushed)) &&
      same(retriedState, { sessions: reference.sessions, events: reference.events }),
    { retried, retriedState },
  );
}

async function stopAfterHostCopy(reference: Awaited<ReturnType<typeof batchReference>>) {
  const target = pair(true);
  const stopped = await copyHostTruthGroups(
    failingQuery(sqliteD1(target.main), "INSERT INTO remote_auth_events"),
    GROUPS,
    NOW,
    sqliteD1(target.host),
  );
  const afterStop = state(target);
  const retried = await copyGroups(target, RETRY);
  const retriedState = state(target);
  const expectedEvents = eventsAt(reference.events, NOT_COPIED, NOW, RETRY);
  const eventsMatch =
    retriedState.events.length === reference.events.length &&
    same(
      decodeEventIds(retriedState.events).map((event) => event.event_id),
      decodeEventIds(expectedEvents).map((event) => event.event_id),
    );
  check(
    "after a stop between the copy on HOST_DB and the end events, a later retry ends each session at the time of the first copy and writes each end event once",
    stopped.every((flush) => !flush.copied) &&
      same(afterStop.sessions, reference.sessions) &&
      afterStop.events.length === 0 &&
      retried.every((flush) => flush.copied) &&
      same(retriedState.sessions, reference.sessions) &&
      eventsMatch,
    { stopped, afterStop, retried, retriedState, expectedEvents },
  );
  const again = await copyGroups(target, RETRY + 1_000);
  const againState = state(target);
  check(
    "a second retry changes no session and adds no end event for a session that the copy ended",
    again.every((flush) => flush.copied) &&
      same(againState.sessions, retriedState.sessions) &&
      againState.events.length === retriedState.events.length + NOT_COPIED.size,
    { again, againState },
  );
}

const reference = await batchReference();
await sameRowsAsBatch(reference);
await authReadFails(reference);
await hostCopyFails(reference);
await eventWriteFails(reference);
await stopAfterHostCopy(reference);

await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ checks }, null, 2)}\n`);
for (const entry of checks) console.log(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}`);
const failed = checks.filter((entry) => !entry.passed);
if (failed.length > 0) {
  console.error(JSON.stringify(failed, null, 2));
  process.exit(1);
}
