import { readdirSync, readFileSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync, type SQLInputValue, type SQLOutputValue } from "node:sqlite";
import { Effect, Exit, Schema } from "effect";
import {
  listedRemoteSessions,
  REMOTE_AUTH_EVENT_DELIVERED,
  REVOKED_ACCOUNT_SESSIONS_SQL,
  revokedAccountRemoteSessions,
} from "../src/server/auth-event-push";
import { sha256 } from "../src/server/crypto";
import { D1AuthRepository } from "../src/server/d1-auth-repository";
import {
  deliverDueRemoteAuthEvents,
  RemoteControlPlane,
  type RemoteFailure,
  remoteSessionEndPush,
} from "../src/server/remote-control-plane";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "host-d1-account-revoke-sweep");
const UNSET_FIXTURE = join(import.meta.dirname, "host-d1-account-revoke-sweep.unset.json");
const MAIN_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const HOST_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations-hosts");
const SIGNAL_URL = "https://signal.test/internal/auth-events";
const SECRET = "webhook-secret";
const NOW = 1_800_000_000_000;
const LATER = NOW + 86_400_000;
const HOST = "host-1";
const SWEEP_LIMIT = 50;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gu;
const decodeStatements = Schema.decodeUnknownSync(
  Schema.Record(Schema.String, Schema.Array(Schema.Struct({ db: Schema.String, sql: Schema.String }))),
);

type Row = Record<string, SQLOutputValue>;
type Push = "off" | "on";
type Mode = "unset" | "write";
interface Logged {
  readonly db: "main" | "host";
  readonly sql: string;
}

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function migrate(database: DatabaseSync, directory: string) {
  for (const name of readdirSync(directory).sort()) database.exec(readFileSync(join(directory, name), "utf8"));
}

function rows(database: DatabaseSync, sql: string, ...values: SQLInputValue[]): Row[] {
  return database.prepare(sql).all(...values);
}

function same(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function hash(value: string): Promise<string> {
  return Effect.runPromise(sha256(value));
}

function failOn(database: DatabaseSync, table: string, action: "INSERT" | "UPDATE"): () => void {
  const trigger = `fail_${table}_${action.toLowerCase()}`;
  database.exec(
    `CREATE TRIGGER ${trigger} BEFORE ${action} ON ${table} BEGIN SELECT RAISE(ABORT, 'host write failed'); END`,
  );
  return () => database.exec(`DROP TRIGGER ${trigger}`);
}

const ticketKeys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const TICKET_BINDINGS = {
  REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({
    ...(await crypto.subtle.exportKey("jwk", ticketKeys.privateKey)),
    kid: "ticket-1",
  }),
  REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({
    keys: [{ ...(await crypto.subtle.exportKey("jwk", ticketKeys.publicKey)), kid: "ticket-1" }],
  }),
  REMOTE_TICKET_KEY_ID: "ticket-1",
};

function fakeSignal() {
  const sent: string[] = [];
  const fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url === SIGNAL_URL) sent.push(String(init?.body));
    return new Response(null, { status: 204 });
  };
  return { sent, fetch };
}

function seedUser(main: DatabaseSync, userId: string) {
  main
    .prepare("INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)")
    .run(userId, `email:${userId}@example.test`, `${userId}@example.test`, userId);
}

function seedHost(database: DatabaseSync, members: readonly string[]) {
  database
    .prepare(
      "INSERT INTO remote_hosts(host_id, owner_user_id, name, created_at, updated_at) VALUES (?, ?, 'Host', 1, 1)",
    )
    .run(HOST, members[0] ?? "owner");
  for (const member of members) {
    database
      .prepare(
        `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, 1)`,
      )
      .run(`m-${member}`, HOST, member, member === members[0] ? "owner" : "member");
  }
}

function seedAuthSession(main: DatabaseSync, id: string, userId: string, tokenHash: string, mobile = false) {
  main
    .prepare(
      `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at)
       VALUES (?, ?, ?, ?, 1, 1)`,
    )
    .run(id, userId, tokenHash, LATER);
  if (mobile) {
    main
      .prepare(
        `INSERT INTO mobile_auth_sessions(session_id, user_id, device_id, device_name, platform, created_at)
         VALUES (?, ?, ?, 'Phone', 'ios', 1)`,
      )
      .run(id, userId, `device-${id}`);
  }
}

function seedRemoteSession(
  databases: readonly DatabaseSync[],
  sessionId: string,
  userId: string,
  authSessionHash: string | null,
) {
  for (const database of databases) {
    database
      .prepare(
        `INSERT INTO remote_sessions(session_id, host_id, user_id, membership_id, started_at, expires_at, auth_session_hash)
         VALUES (?, ?, ?, ?, 1, ?, ?)`,
      )
      .run(sessionId, HOST, userId, `m-${userId}`, LATER, authSessionHash);
  }
}

function openSessions(database: DatabaseSync): string[] {
  return rows(database, "SELECT session_id FROM remote_sessions WHERE ended_at IS NULL ORDER BY session_id").map(
    (row) => String(row.session_id),
  );
}

function hostEvents(host: DatabaseSync): string[] {
  return rows(host, "SELECT payload FROM host_auth_events ORDER BY payload").map((row) => String(row.payload));
}

function undeliveredHostEvents(host: DatabaseSync): number {
  return rows(host, "SELECT event_id FROM host_auth_events WHERE next_attempt_at <> ?", REMOTE_AUTH_EVENT_DELIVERED)
    .length;
}

const SentEvent = Schema.Struct({ type: Schema.String, sessionId: Schema.optional(Schema.String) });

const decodeSentBody = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Union([SentEvent, Schema.Array(SentEvent)])),
);

function endedIds(bodies: readonly string[]): string[] {
  return bodies
    .flatMap((body) => {
      const sent = decodeSentBody(body);
      const events = "type" in sent ? [sent] : sent;
      return events.flatMap((event) =>
        event.type === "remote-session-ended" && event.sessionId !== undefined ? [event.sessionId] : [],
      );
    })
    .filter((id, index, ids) => ids.indexOf(id) === index)
    .sort();
}

function normalizedSql(sql: string): string {
  return sql.replace(/\s+/gu, " ").replace(UUID, "<uuid>").trim();
}

const USER = "user-a";
const OTHER = "user-b";
const TOKEN = "token-a";
const SECOND_TOKEN = "token-a2";
const OTHER_TOKEN = "token-b";

async function world(mode: Mode, push: Push) {
  const main = new DatabaseSync(":memory:");
  migrate(main, MAIN_MIGRATIONS);
  const host = new DatabaseSync(":memory:");
  migrate(host, HOST_MIGRATIONS);
  for (const userId of [USER, OTHER]) seedUser(main, userId);
  seedHost(main, [USER, OTHER]);
  seedHost(host, [USER, OTHER]);
  const tokenHash = await hash(TOKEN);
  const secondHash = await hash(SECOND_TOKEN);
  const otherHash = await hash(OTHER_TOKEN);
  seedAuthSession(main, "as-a", USER, tokenHash, true);
  seedAuthSession(main, "as-a2", USER, secondHash);
  seedAuthSession(main, "as-b", OTHER, otherHash);
  const sessionCopies = mode === "unset" ? [main, host] : [host];
  seedRemoteSession(sessionCopies, "rs-a", USER, tokenHash);
  seedRemoteSession(sessionCopies, "rs-a-legacy", USER, null);
  seedRemoteSession(sessionCopies, "rs-a2", USER, secondHash);
  seedRemoteSession(sessionCopies, "rs-b", OTHER, otherHash);
  const log: Logged[] = [];
  const mainD1 = sqliteD1(main, async (sql) => {
    log.push({ db: "main", sql: normalizedSql(sql) });
  });
  const hostD1 = sqliteD1(host, async (sql) => {
    log.push({ db: "host", sql: normalizedSql(sql) });
  });
  const signal = fakeSignal();
  const scheduled: Effect.Effect<void, RemoteFailure>[] = [];
  const schedule = (work: Effect.Effect<void, RemoteFailure>) => {
    scheduled.push(work);
  };
  const bindings = {
    DB: mainD1,
    REMOTE_AUTH_WEBHOOK_URL: SIGNAL_URL,
    REMOTE_AUTH_WEBHOOK_SECRET: SECRET,
    ...(push === "on" ? { AUTH_EVENT_PUSH: "on" } : {}),
  };
  const hostTruth = mode === "write" ? hostD1 : null;
  const repository = new D1AuthRepository(mainD1, {
    remoteSessionEnds: remoteSessionEndPush(bindings, schedule, signal.fetch),
    ...(hostTruth ? { hostTruth } : {}),
  });
  const plane = new RemoteControlPlane(
    { ...bindings, ...TICKET_BINDINGS },
    { now: () => NOW, fetch: signal.fetch, schedule, ...(hostTruth ? { hostTruthDatabase: hostTruth } : {}) },
  );
  const settle = async () => {
    while (scheduled.length > 0) {
      const work = scheduled.shift();
      if (work) await Effect.runPromiseExit(work);
    }
  };
  return { main, host, mainD1, hostD1, log, signal, bindings, repository, plane, settle, tokenHash };
}

type World = Awaited<ReturnType<typeof world>>;

async function run<A, E>(operation: Effect.Effect<A, E>): Promise<A> {
  const exit = await Effect.runPromiseExit(operation);
  if (Exit.isSuccess(exit)) return exit.value;
  throw new Error(`Operation failed: ${JSON.stringify(exit.cause)}`);
}

interface Revoke {
  readonly name: string;
  readonly ended: readonly string[];
  readonly act: (state: World) => Effect.Effect<unknown, unknown>;
}

const REVOKES: readonly Revoke[] = [
  {
    name: "D1AuthRepository.revokeSession",
    ended: ["rs-a", "rs-a-legacy"],
    act: (state) => state.repository.revokeSession(TOKEN, NOW),
  },
  {
    name: "D1AuthRepository.revokeMobileSession",
    ended: ["rs-a", "rs-a-legacy"],
    act: (state) => state.repository.revokeMobileSession(TOKEN, NOW),
  },
  {
    name: "D1AuthRepository.revokeAccountSession",
    ended: ["rs-a", "rs-a-legacy"],
    act: (state) => state.repository.revokeAccountSession(USER, "as-a", NOW),
  },
  {
    name: "D1AuthRepository.revokeMobileAuthDevice",
    ended: ["rs-a", "rs-a-legacy"],
    act: (state) => state.repository.revokeMobileAuthDevice(USER, "as-a", NOW),
  },
  {
    name: "D1AuthRepository.closeAccount",
    ended: ["rs-a", "rs-a-legacy", "rs-a2"],
    act: (state) => state.repository.closeAccount(USER, NOW),
  },
  {
    name: "RemoteControlPlane.endAccountSession",
    ended: ["rs-a", "rs-a-legacy"],
    act: (state) => state.plane.endAccountSession(USER, state.tokenHash),
  },
];

function allOpen(): string[] {
  return ["rs-a", "rs-a-legacy", "rs-a2", "rs-b"];
}

function stillOpen(ended: readonly string[]): string[] {
  return allOpen().filter((id) => !ended.includes(id));
}

async function unsetStatements(): Promise<Record<string, Logged[]>> {
  const statements: Record<string, Logged[]> = {};
  for (const push of ["off", "on"] as const) {
    for (const revoke of REVOKES) {
      const state = await world("unset", push);
      await run(revoke.act(state));
      await state.settle();
      statements[`${revoke.name} push=${push}`] = state.log;
      check(
        `option unset, push ${push}: ${revoke.name} sends no statement to HOST_DB and ends the sessions on the main D1 as before`,
        state.log.every((entry) => entry.db === "main") &&
          same(openSessions(state.main), stillOpen(revoke.ended)) &&
          same(openSessions(state.host), allOpen()),
        { mainOpen: openSessions(state.main), hostOpen: openSessions(state.host) },
      );
    }
  }
  return statements;
}

async function sameStatementsWhenUnset() {
  const statements = await unsetStatements();
  if (process.env.RECORD_UNSET_STATEMENTS === "1") {
    await writeFile(UNSET_FIXTURE, `${JSON.stringify(statements, null, 2)}\n`);
  }
  const expected = decodeStatements(JSON.parse(readFileSync(UNSET_FIXTURE, "utf8")));
  const differences = Object.keys({ ...expected, ...statements }).filter(
    (key) => !same(expected[key], statements[key]),
  );
  check(
    "option unset: every revoke path sends the same SQL statements, in the same order, as origin/main (recorded fixture)",
    differences.length === 0,
    { differences, cases: Object.keys(statements).length },
  );
}

function revokeIndex(log: readonly Logged[]): number {
  return log.findIndex((entry) => entry.db === "main" && entry.sql.startsWith("UPDATE auth_sessions SET revoked_at"));
}

function firstHostEnd(log: readonly Logged[]): number {
  return log.findIndex((entry) => entry.db === "host" && entry.sql.includes("UPDATE remote_sessions SET ended_at"));
}

async function mainRevokeThenHostEnd() {
  for (const push of ["off", "on"] as const) {
    for (const revoke of REVOKES) {
      const state = await world("write", push);
      await run(revoke.act(state));
      await state.settle();
      const revoked = revokeIndex(state.log);
      const hostEnd = firstHostEnd(state.log);
      const hostBeforeRevoke = state.log
        .slice(0, Math.max(revoked, 0))
        .filter((entry) => entry.db === "host" && /remote_sessions|host_auth_events/u.test(entry.sql));
      const events = push === "on" ? endedIds(state.signal.sent) : endedIds(hostEvents(state.host));
      const pending = undeliveredHostEvents(state.host);
      check(
        `option set, push ${push}: ${revoke.name} revokes on the main D1 first, then ends the remote sessions on HOST_DB with their events`,
        revoked >= 0 &&
          hostEnd > revoked &&
          hostBeforeRevoke.length === 0 &&
          same(openSessions(state.host), stillOpen(revoke.ended)) &&
          same(events, [...revoke.ended].sort()) &&
          (push === "off" || pending === 0),
        {
          revoked,
          hostEnd,
          hostBeforeRevoke,
          hostOpen: openSessions(state.host),
          events,
          pending,
        },
      );
    }
  }
}

async function crashRepairedBySweep() {
  for (const push of ["off", "on"] as const) {
    for (const revoke of REVOKES) {
      const state = await world("write", push);
      const restore = failOn(state.host, "remote_sessions", "UPDATE");
      const exit = await Effect.runPromiseExit(revoke.act(state));
      await state.settle();
      restore();
      const revokedOnMain = rows(state.main, "SELECT id FROM auth_sessions WHERE revoked_at IS NOT NULL").length > 0;
      const openAfterCrash = openSessions(state.host);
      await run(deliverDueRemoteAuthEvents(state.bindings, NOW + 60_000, state.signal.fetch, state.hostD1));
      const swept = revoke.ended.filter((id) => id !== "rs-a-legacy");
      check(
        `crash between the main revoke and the host end (push ${push}, ${revoke.name}) is repaired by the next sweep tick`,
        Exit.isSuccess(exit) &&
          revokedOnMain &&
          same(openAfterCrash, allOpen()) &&
          same(openSessions(state.host), stillOpen(swept)) &&
          endedIds(state.signal.sent).every((id) => revoke.ended.includes(id)) &&
          swept.every((id) => endedIds(state.signal.sent).includes(id)),
        {
          exit: Exit.isSuccess(exit),
          revokedOnMain,
          openAfterCrash,
          openAfterSweep: openSessions(state.host),
          delivered: endedIds(state.signal.sent),
        },
      );
    }
  }
}

async function sweepKeepsValidSessions() {
  const state = await world("write", "off");
  const goneHash = await hash("token-gone");
  seedRemoteSession([state.host], "rs-gone", USER, goneHash);
  seedRemoteSession([state.host], "rs-wrong-user", OTHER, state.tokenHash);
  const expiredHash = await hash("token-expired");
  seedAuthSession(state.main, "as-expired", USER, expiredHash);
  state.main.prepare("UPDATE auth_sessions SET expires_at = ? WHERE id = 'as-expired'").run(NOW - 1);
  seedRemoteSession([state.host], "rs-expired", USER, expiredHash);
  state.main.prepare("UPDATE auth_sessions SET revoked_at = ? WHERE id = 'as-a2'").run(NOW);
  await run(deliverDueRemoteAuthEvents(state.bindings, NOW, state.signal.fetch, state.hostD1));
  check(
    "the sweep ends only sessions whose account session is revoked, expired, gone or of another user, and keeps valid and legacy sessions open",
    same(openSessions(state.host), ["rs-a", "rs-a-legacy", "rs-b"]) &&
      same(endedIds(state.signal.sent), ["rs-a2", "rs-expired", "rs-gone", "rs-wrong-user"]),
    { open: openSessions(state.host), delivered: endedIds(state.signal.sent) },
  );
}

async function sweepRunsOnlyWithOption() {
  const state = await world("unset", "off");
  state.main.prepare("UPDATE auth_sessions SET revoked_at = ? WHERE id = 'as-a2'").run(NOW);
  await run(deliverDueRemoteAuthEvents(state.bindings, NOW, state.signal.fetch));
  check(
    "option unset: the cron path does not sweep HOST_DB",
    same(openSessions(state.host), allOpen()) && state.log.every((entry) => entry.db === "main"),
    { open: openSessions(state.host), hostStatements: state.log.filter((entry) => entry.db === "host").length },
  );
}

async function sweepLimitHolds() {
  const state = await world("write", "off");
  state.host.exec("DELETE FROM remote_sessions");
  for (let index = 0; index < 120; index += 1) {
    const id = String(index).padStart(3, "0");
    seedRemoteSession([state.host], `rs-${id}`, USER, await hash(`token-gone-${id}`));
  }
  const ticks: { open: number; cursor: string }[] = [];
  for (let tick = 0; tick < 3; tick += 1) {
    await run(deliverDueRemoteAuthEvents(state.bindings, NOW + tick, state.signal.fetch, state.hostD1));
    ticks.push({
      open: openSessions(state.host).length,
      cursor: String(rows(state.host, "SELECT cursor FROM host_account_revoke_sweep WHERE id = 1")[0]?.cursor),
    });
  }
  const sweepReads = state.log.filter(
    (entry) => entry.db === "host" && entry.sql.startsWith("SELECT session_id, user_id, auth_session_hash"),
  );
  check(
    `the sweep ends at most ${SWEEP_LIMIT} sessions per tick and starts again from the first session after the last page`,
    same(ticks, [
      { open: 70, cursor: "rs-049" },
      { open: 20, cursor: "rs-099" },
      { open: 0, cursor: "" },
    ]) &&
      sweepReads.length === 3 &&
      sweepReads.every((entry) => entry.sql.endsWith("LIMIT ?")),
    { ticks, sweepReads: sweepReads.length },
  );
}

function plan(database: DatabaseSync, sql: string, ...values: SQLInputValue[]): string[] {
  return rows(database, `EXPLAIN QUERY PLAN ${sql}`, ...values).map((row) => String(row.detail));
}

async function indexedReads() {
  const state = await world("write", "off");
  const sweep = plan(
    state.host,
    `SELECT session_id, user_id, auth_session_hash FROM remote_sessions
      WHERE ended_at IS NULL AND session_id > ? ORDER BY session_id LIMIT ?`,
    "",
    SWEEP_LIMIT,
  );
  const owners = plan(
    state.main,
    "SELECT token_hash, user_id FROM auth_sessions WHERE token_hash IN (SELECT value FROM json_each(?)) AND revoked_at IS NULL",
    "[]",
  );
  const revoked = plan(state.main, REVOKED_ACCOUNT_SESSIONS_SQL, "[]");
  const scope = revokedAccountRemoteSessions([{ user_id: USER, token_hash: state.tokenHash }]);
  const scoped = plan(
    state.host,
    `SELECT host_id, session_id FROM remote_sessions WHERE ${scope.where}`,
    ...scope.binds,
  );
  const listedScope = listedRemoteSessions(["rs-a"]);
  const listed = plan(
    state.host,
    `SELECT host_id, session_id FROM remote_sessions WHERE ${listedScope.where}`,
    ...listedScope.binds,
  );
  const scans = [...sweep, ...owners, ...revoked, ...scoped, ...listed].filter((detail) =>
    /SCAN (remote_sessions|auth_sessions)\b/u.test(detail),
  );
  check(
    "the sweep page read uses the covering partial index remote_sessions_open_sweep, and no new read scans remote_sessions or auth_sessions",
    sweep.some((detail) => detail.includes("remote_sessions_open_sweep")) &&
      !sweep.some((detail) => detail.includes("TEMP B-TREE")) &&
      scans.length === 0,
    { sweep, owners, revoked, scoped, listed },
  );
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
await sameStatementsWhenUnset();
await mainRevokeThenHostEnd();
await crashRepairedBySweep();
await sweepKeepsValidSessions();
await sweepRunsOnlyWithOption();
await sweepLimitHolds();
await indexedReads();

await writeFile(join(OUT, "report.json"), `${JSON.stringify({ checks }, null, 2)}\n`);
for (const entry of checks) console.log(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}`);
const failed = checks.filter((entry) => !entry.passed);
if (failed.length > 0) {
  console.error(JSON.stringify(failed, null, 2));
  process.exit(1);
}
