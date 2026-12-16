import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { type Unstable_DevWorker, unstable_dev } from "wrangler";
import type { HostTruthOutboxRow } from "../src/server/host-truth-object";
import type {
  D1Session,
  ProbeAccountChange,
  ProbeActivity,
  ProbeAlarmCopy,
  ProbeBillingTruth,
  ProbeFlush,
  ProbeIngress,
  ProbeNotice,
  ProbeObjectState,
  ProbeOptions,
  ProbeRaceStep,
  ProbeRequest,
  SignalCall,
} from "./host-truth-source-worker";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const APP = join(ROOT, "apps", "auth-api");
const OUT = join(ROOT, ".openbot-build", "truth-add-back-cuts");
const MIGRATIONS = join(APP, "migrations");
const BILLING_MIGRATIONS = join(APP, "migrations-billing");
const ENTRY = join(APP, "scripts", "host-truth-source-worker.ts");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const FAR_FUTURE = 4_102_444_800_000;
const FEED_POLL_PASSED_MS = 31_000;
const OBJECT_CLASSES = ["SourceHostState", "FastOutboxHostState", "SwitchHostState", "DownHostState"] as const;
const FEED_TABLE = /\bauth_session_changes\b/u;
const OWNER_READ = /\b(auth_sessions|session_token_directory)\b/u;
const OLD_USE_AT = 86_400_000;
const INGRESS_OWNER = "ingress-owner";
const INGRESS_HOST = "h-ingress";
const INGRESS_LAG_HOST = "h-ingress-lag";
const INGRESS_ROUTE = "wr-ingress-owner";
const INGRESS_HOME_URL = "wss://home.signal.probe.test";

const CANDIDATES = 24;
const candidates = (prefix: string) => Array.from({ length: CANDIDATES }, (_, index) => `${prefix}${index + 1}`);
const BATCH_CANDIDATES = candidates("h-batch-");
const ACTIVITY_CANDIDATES = candidates("act-");
const BATCH_REVOKE = "h-batch-revoke";
const BATCH_MEMBER = "h-batch-member";
const ACTIVITY_REVOKED = "act-revoked";
const COPY_FAIL_TRIGGER = "probe_copy_fail";
const ACTIVITY_FAIL_TRIGGER = "probe_activity_fail";

const USERS = ["owner", "a", "b", "c", "d", "e", "f", "g", "h", "i"] as const;
const REGISTER_REPEAT = "h-register-repeat";
const REGISTER_ROTATE = "h-register-rotate";
const REGISTER_OTHER = "h-register-other";
const REGISTER_TRANSFER = "h-register-transfer";
const REGISTER_REMOVED = "h-register-removed";
const REGISTER_RENAMED = "h-register-renamed";
const REGISTER_NEW = "h-register-new";
const REGISTER_RESERVED = "h-register-reserved";
const REGISTER_RESERVED_OWN = "h-register-reserved-own";
const REGISTER_RESERVED_DELETED = "h-register-reserved-deleted";
const HOSTS = [
  "h-ticket",
  "h-remove",
  "h-flush",
  "h-revoke",
  "h-retry",
  "h-owner",
  "h-members",
  "h-members-down",
  BATCH_REVOKE,
  BATCH_MEMBER,
  REGISTER_REPEAT,
  REGISTER_ROTATE,
  REGISTER_OTHER,
  REGISTER_TRANSFER,
  REGISTER_REMOVED,
  REGISTER_RENAMED,
  ...BATCH_CANDIDATES,
];

const RESERVATIONS = [
  { hostId: REGISTER_RESERVED, owner: "a", state: "running" },
  { hostId: REGISTER_RESERVED_OWN, owner: "owner", state: "running" },
  { hostId: REGISTER_RESERVED_DELETED, owner: "owner", state: "deleted" },
] as const;

type SideName = "cuts" | "old";

const ALL_CUTS = "ticket,flush,notices,start,owner,batch,activity,list,members,credits,register,ingress";

const SIDES: Record<SideName, string> = { cuts: ALL_CUTS, old: "off" };

interface D1Call {
  session: string;
  sql: string;
}

interface RetryResult {
  first: boolean;
  retry: boolean;
  replay: boolean;
  failedBatches: number[];
  retryBatches: number[];
  endedSessions: string[];
}

interface ProbeResult {
  ok: boolean;
  code?: string;
  status?: number;
  retryAfter?: string | null;
  sessionId?: string;
  sessions?: D1Session[];
  endedSessions?: string[];
  flush?: ProbeFlush;
  object?: ProbeObjectState;
  retry?: RetryResult;
  alarm?: ProbeAlarmCopy;
  activity?: ProbeActivity;
  notices?: ProbeNotice[];
  rows?: Record<string, string | number | null>[];
  names?: string[];
  changes?: ProbeAccountChange[];
  ingress?: ProbeIngress;
  d1: D1Call[];
  backgroundD1: D1Call[];
  signal: SignalCall[];
}

interface Check {
  name: string;
  budget: boolean;
  passed: boolean;
  detail: unknown;
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

const signInHash = (userId: string) => tokenHash(`sign-in-${userId}`);
const membershipId = (hostId: string, userId: string) => `${hostId}:${userId}`;

function seedSql(usedAt: number): string {
  const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;
  const rows = USERS.flatMap((userId) => [
    `INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (${quote(userId)}, ${quote(`email:${userId}@example.test`)}, ${quote(`${userId}@example.test`)}, ${quote(userId)}, 1, 1);`,
    `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at, revoked_at) VALUES (${quote(`auth-${userId}`)}, ${quote(userId)}, ${quote(signInHash(userId))}, ${FAR_FUTURE}, 1, ${usedAt}, NULL);`,
  ]);
  for (const hostId of HOSTS) {
    rows.push(
      `INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, device_public_key, auth_epoch, created_at, updated_at) VALUES (${quote(hostId)}, 'owner', ${quote(hostId)}, ${quote(tokenHash(`token-${hostId}`))}, ${quote(`key-${hostId}`)}, 1, 1, 1);`,
    );
    for (const userId of USERS) {
      rows.push(
        `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (${quote(membershipId(hostId, userId))}, ${quote(hostId)}, ${quote(userId)}, ${quote(userId === "owner" ? "owner" : "member")}, 'active', 1, 1);`,
      );
    }
  }
  for (const userId of [...ACTIVITY_CANDIDATES, ACTIVITY_REVOKED]) {
    const revokedAt = userId === ACTIVITY_REVOKED ? 1 : "NULL";
    rows.push(
      `INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (${quote(userId)}, ${quote(`email:${userId}@example.test`)}, ${quote(`${userId}@example.test`)}, ${quote(userId)}, 1, 1);`,
      `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at, revoked_at) VALUES (${quote(`auth-${userId}`)}, ${quote(userId)}, ${quote(signInHash(userId))}, ${FAR_FUTURE}, 1, ${OLD_USE_AT}, ${revokedAt});`,
    );
  }
  for (const reservation of RESERVATIONS) {
    rows.push(
      `INSERT INTO hosted_servers(server_id, owner_user_id, name, size, plan, billing_interval, currency, desired_state, observed_state, idempotency_key, created_at, updated_at) VALUES (${quote(reservation.hostId)}, ${quote(reservation.owner)}, ${quote(reservation.hostId)}, 'default', 'standard', 'month', 'eur', ${quote(reservation.state)}, 'running', ${quote(`${reservation.hostId}-key`)}, 1, 1);`,
    );
  }
  rows.push(
    `INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (${quote(INGRESS_OWNER)}, ${quote(`email:${INGRESS_OWNER}@example.test`)}, ${quote(`${INGRESS_OWNER}@example.test`)}, ${quote(INGRESS_OWNER)}, 1, 1);`,
  );
  for (const hostId of [INGRESS_HOST, INGRESS_LAG_HOST]) {
    rows.push(
      `INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, device_public_key, auth_epoch, signal_home, created_at, updated_at) VALUES (${quote(hostId)}, ${quote(INGRESS_OWNER)}, ${quote(hostId)}, ${quote(tokenHash(`token-${hostId}`))}, ${quote(`key-${hostId}`)}, 1, 'probe-home', 1, 1);`,
    );
  }
  rows.push(
    `INSERT INTO webhook_routes(route_id, host_id, account_id, connected_at, revoked_at) VALUES (${quote(INGRESS_ROUTE)}, ${quote(INGRESS_HOST)}, ${quote(INGRESS_OWNER)}, 2, NULL);`,
    `INSERT INTO webhook_routes(route_id, host_id, account_id, connected_at, revoked_at) VALUES ('wr-ingress-other', ${quote(INGRESS_HOST)}, 'a', 3, NULL);`,
    `INSERT INTO webhook_routes(route_id, host_id, account_id, connected_at, revoked_at) VALUES ('wr-ingress-revoked', ${quote(INGRESS_HOST)}, ${quote(INGRESS_OWNER)}, 4, 5);`,
  );
  rows.push(
    `INSERT INTO licenses(stripe_subscription_id, user_id, stripe_customer_id, users, currency, status, current_period_end, cancel_at_period_end, updated_at) VALUES ('sub-license', 'owner', 'cus-owner', 50, 'eur', 'active', ${FAR_FUTURE}, 0, 1);`,
  );
  return rows.join("\n");
}

async function ticketKeys() {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  return {
    REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({ ...privateJwk, kid: "ticket-1" }),
    REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({ keys: [{ ...publicJwk, kid: "ticket-1" }] }),
    REMOTE_TICKET_KEY_ID: "ticket-1",
  };
}

async function startProbe(side: SideName, cuts: string): Promise<Unstable_DevWorker> {
  const work = join(OUT, side);
  await mkdir(work, { recursive: true });
  const state = join(work, "state");
  const config = join(work, "wrangler.jsonc");
  await writeFile(
    config,
    JSON.stringify({
      name: `truth-add-back-cuts-${side}`,
      main: ENTRY,
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      define: { "import.meta.env.PROD": "false", "import.meta.env.DEV": "true", "import.meta.env.SSR": "true" },
      d1_databases: [
        { binding: "DB", database_name: "openbot-auth", database_id: `cuts-${side}`, migrations_dir: MIGRATIONS },
        {
          binding: "BILLING_DB",
          database_name: "openbot-billing",
          database_id: `billing-${side}`,
          migrations_dir: BILLING_MIGRATIONS,
        },
      ],
      durable_objects: {
        bindings: [
          { name: "HOST_STATE", class_name: "SourceHostState" },
          { name: "FAST_HOST_STATE", class_name: "FastOutboxHostState" },
          { name: "SWITCH_HOST_STATE", class_name: "SwitchHostState" },
          { name: "DOWN_HOST_STATE", class_name: "DownHostState" },
          { name: "ACCOUNT_LIVE", class_name: "ProbeAccountLive" },
          { name: "HOST_COPY_SINK", class_name: "ProbeHostCopySink" },
        ],
      },
      migrations: [
        {
          tag: "truth-add-back-cuts-v1",
          new_sqlite_classes: [...OBJECT_CLASSES, "ProbeAccountLive", "ProbeHostCopySink"],
        },
      ],
      vars: {
        ...(await ticketKeys()),
        HOST_TRUTH_SOURCE: "object",
        SESSION_TRUTH_MODE: "read",
        ACTIVITY_TRUTH_MODE: "object",
        TRUTH_ADD_BACK_CUTS: cuts,
      },
    }),
  );
  const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
  const wrangler = (args: string[]) => run(WRANGLER, args, { cwd: work, env, maxBuffer: 64 * 1024 * 1024 });
  await wrangler(["d1", "migrations", "apply", "openbot-auth", "--local", "--persist-to", state, "-c", config]);
  await wrangler(["d1", "migrations", "apply", "openbot-billing", "--local", "--persist-to", state, "-c", config]);
  const seed = join(work, "seed.sql");
  await writeFile(seed, seedSql(Date.now()));
  await wrangler(["d1", "execute", "openbot-auth", "--local", "--persist-to", state, "-c", config, "--file", seed]);
  return unstable_dev(ENTRY, {
    config,
    persistTo: state,
    local: true,
    logLevel: "error",
    experimental: { disableExperimentalWarning: true },
  });
}

function caller(worker: Unstable_DevWorker) {
  return async (options: ProbeOptions, request: ProbeRequest): Promise<ProbeResult> => {
    const response = await worker.fetch("http://probe.test/", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ options, request }),
    });
    const text = await response.text();
    if (!response.headers.get("content-type")?.includes("application/json")) {
      throw new Error(`Probe failed with ${response.status}: ${text.slice(0, 2_000)}`);
    }
    return JSON.parse(text);
  };
}

const OBJECT: ProbeOptions = { source: "object", object: "object" };
const AFTER_FEED_POLL: ProbeOptions = { ...OBJECT, clockOffsetMs: FEED_POLL_PASSED_MS };

function mainReads(result: ProbeResult): string[] {
  return result.d1.map((call) => call.sql).filter((sql) => !FEED_TABLE.test(sql));
}

const once = (events: readonly string[], sessionId: string | undefined) =>
  sessionId !== undefined && events.filter((id) => id === sessionId).length === 1;

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

const statements = (flush: ProbeFlush | undefined) => sum(flush?.batches ?? []);

const alarmStatements = (alarm: ProbeAlarmCopy | undefined) =>
  alarm ? sum(alarm.hosts.flatMap((host) => host.batches)) + sum(alarm.sink) : Number.NaN;

const activityStatements = (activity: ProbeActivity | undefined) =>
  activity ? sum(activity.objects.flatMap((object) => object.batches)) + sum(activity.sink) : Number.NaN;

function ownerReads(result: ProbeResult): string[] {
  return [...result.d1, ...result.backgroundD1]
    .map((call) => call.sql)
    .filter((sql) => /^\s*(SELECT|WITH)\b/iu.test(sql) && OWNER_READ.test(sql));
}

const SESSIONS_OBJECT: ProbeOptions = { ...OBJECT, sessions: "object" };
const SIGNAL_STORES: ProbeOptions = { ...OBJECT, signal: "stored", authEventPush: "on" };
const SIGNAL_DOWN: ProbeOptions = { ...OBJECT, signal: "down", authEventPush: "on" };
const SIGNAL_STORES_PUSH_OFF: ProbeOptions = { ...OBJECT, signal: "stored" };
const MEMBERS_FROM_OBJECT: ProbeOptions = { ...SIGNAL_STORES, memberships: "read", hostListCopy: "on" };
const MEMBERS_FROM_D1: ProbeOptions = { ...SIGNAL_STORES, hostListCopy: "on" };
const MEMBERS_OBJECT_DOWN: ProbeOptions = { ...MEMBERS_FROM_OBJECT, object: "down" };
const ACTIVE_MEMBERS_READ = /\bSELECT user_id FROM remote_memberships WHERE host_id = \? AND status = 'active'/u;

function activeMemberReads(result: ProbeResult): string[] {
  return [...result.d1, ...result.backgroundD1].map((call) => call.sql).filter((sql) => ACTIVE_MEMBERS_READ.test(sql));
}

function serverNoticeUsers(result: ProbeResult): string[] {
  return result.signal
    .filter((sent) => sent.type === "account-servers-changed")
    .map((sent) => sent.userId ?? "")
    .sort();
}

interface ShardPick {
  hosts: string[];
  retry: string;
  neighbor: string;
}

async function sameShard(
  call: ReturnType<typeof caller>,
  ids: readonly string[],
  key: (id: string) => string,
): Promise<ShardPick> {
  const names = (await call(OBJECT, { op: "sink-names", keys: ids.map(key) })).names ?? [];
  const groups = new Map<string, string[]>();
  for (const [index, id] of ids.entries()) {
    const name = names[index] ?? "";
    const group = [...(groups.get(name) ?? []), id];
    groups.set(name, group);
    const [first, second, third, fourth, retry, neighbor] = group;
    if (first && second && third && fourth && retry && neighbor) {
      return { hosts: [first, second, third, fourth], retry, neighbor };
    }
  }
  throw new Error("No sink shard holds 6 candidates.");
}

const OWNER_MEMBERSHIP_WRITE = /^INSERT INTO remote_memberships\b/u;

function registerStatements(result: ProbeResult): string[] {
  return [...result.d1, ...result.backgroundD1].map((call) => call.sql);
}

function registerCount(result: ProbeResult) {
  const sql = registerStatements(result);
  return {
    ok: result.ok,
    code: result.code,
    statements: sql.length,
    ownerMembershipWrites: sql.filter((statement) => OWNER_MEMBERSHIP_WRITE.test(statement)).length,
    sql,
  };
}

const REGISTER_REPEAT_STATEMENTS = { cuts: 1, old: 3 };
const REGISTER_ROTATE_STATEMENTS = { cuts: 8, old: 11 };
const INGRESS: ProbeOptions = { ...OBJECT, signalHomes: "on" };
const INGRESS_LAGGING: ProbeOptions = { ...INGRESS, laggingReplica: "on" };
const PRIMARY_SESSIONS = new Set(["primary", "first-primary"]);
const INGRESS_HOME_READ = /\bSELECT signal_home, ingress_signal_home FROM remote_hosts WHERE host_id = \?/u;
const INGRESS_ROUTE_READ = /\bFROM webhook_routes\b/u;

function ingressReads(result: ProbeResult, read: RegExp, primary: boolean): number {
  return result.d1.filter((call) => PRIMARY_SESSIONS.has(call.session) === primary && read.test(call.sql)).length;
}

function ingressSummary(result: ProbeResult) {
  return {
    ok: result.ok,
    code: result.code,
    ingress: result.ingress,
    reads: result.d1.filter((call) => INGRESS_HOME_READ.test(call.sql) || INGRESS_ROUTE_READ.test(call.sql)),
  };
}

const ownerRoutesOnly = (result: ProbeResult) =>
  JSON.stringify(result.ingress?.webhookRoutes) === JSON.stringify([INGRESS_ROUTE]);

const CREDIT_BOOKMARK_READ = /^SELECT 1$/u;

function creditBookmarkReads(result: ProbeResult): number {
  return result.backgroundD1.filter((call) => call.session === "first-primary" && CREDIT_BOOKMARK_READ.test(call.sql))
    .length;
}

const creditsDelivered = (changes: readonly ProbeAccountChange[]) =>
  changes.length === 1 && JSON.stringify(changes[0]?.topics) === JSON.stringify(["credits"]);

interface FlushRows {
  open: number;
  revoked: number;
}

interface SideResult {
  checks: Check[];
  rowsWritten: FlushRows;
}

async function runSide(side: SideName): Promise<SideResult> {
  const checks: Check[] = [];
  const rowsWritten: FlushRows = { open: Number.NaN, revoked: Number.NaN };
  const check = (name: string, budget: boolean, passed: boolean, detail: unknown) => {
    checks.push({ name, budget, passed, detail });
  };
  const worker = await startProbe(side, SIDES[side]);
  const call = caller(worker);
  const batchShard = await sameShard(call, BATCH_CANDIDATES, (id) => id);
  const activityShard = await sameShard(call, ACTIVITY_CANDIDATES, (id) => `auth-${id}`);
  const BATCH_HOSTS = batchShard.hosts;
  const BATCH_RETRY = batchShard.retry;
  const BATCH_NEIGHBOR = batchShard.neighbor;
  const ACTIVITY_USERS = activityShard.hosts;
  const ACTIVITY_RETRY = activityShard.retry;
  const ACTIVITY_NEIGHBOR = activityShard.neighbor;
  const start = (userId: string, hostId: string) =>
    call(OBJECT, { op: "start", userId, hostId, authSessionHash: signInHash(userId) });
  const ticket = (options: ProbeOptions, userId: string, sessionId: string | undefined) =>
    call(options, { op: "ticket", sessionId: sessionId ?? "", authSessionHash: signInHash(userId) });
  const end = (userId: string, sessionId: string | undefined) =>
    call(OBJECT, { op: "end", userId, sessionId: sessionId ?? "", authSessionHash: signInHash(userId) });
  const sessions = async (hostId: string) => (await call(OBJECT, { op: "d1-sessions", hostId })).sessions ?? [];
  const events = async (hostId: string) => (await call(OBJECT, { op: "d1-events", hostId })).endedSessions ?? [];
  const d1 = (sql: string, binds: (string | number)[] = []) => call(OBJECT, { op: "d1", sql, binds });
  const lastUsed = async (userIds: readonly string[]) => {
    const rows =
      (await d1("SELECT id, last_used_at, revoked_at FROM auth_sessions WHERE id LIKE 'auth-act-%'")).rows ?? [];
    return userIds.map((userId) => rows.find((row) => row.id === `auth-${userId}`) ?? null);
  };
  const objectStart = (userId: string, hashUser = userId) =>
    call(SESSIONS_OBJECT, { op: "start", userId, hostId: "h-owner", authSessionHash: signInHash(hashUser) });
  const warmTicket = async (userId: string, sessionId: string | undefined) => {
    await ticket(OBJECT, userId, sessionId);
    return ticket(OBJECT, userId, sessionId);
  };
  try {
    const warm = await start("a", "h-ticket");
    const warmed = await warmTicket("a", warm.sessionId);
    check(
      "ticket cut: a session ticket that the objects answer makes no main D1 read",
      true,
      warm.ok && warmed.ok && mainReads(warmed).length === 0,
      { ok: warmed.ok, code: warmed.code, mainReads: mainReads(warmed) },
    );

    const revokedStart = await start("d", "h-ticket");
    const revokedWarm = await warmTicket("d", revokedStart.sessionId);
    await call(OBJECT, { op: "revoke-sign-in", userId: "d" });
    const revokedTicket = await ticket(AFTER_FEED_POLL, "d", revokedStart.sessionId);
    check(
      "ticket cut: a revoked sign-in gets no ticket after the next change feed poll",
      false,
      revokedStart.ok && revokedWarm.ok && !revokedTicket.ok,
      { warm: revokedWarm.ok, ticket: { ok: revokedTicket.ok, code: revokedTicket.code } },
    );

    const endedStart = await start("b", "h-ticket");
    const endedWarm = await warmTicket("b", endedStart.sessionId);
    const ended = await end("b", endedStart.sessionId);
    const endedTicket = await ticket(OBJECT, "b", endedStart.sessionId);
    check(
      "ticket cut: an ended session gets no ticket",
      false,
      endedStart.ok && endedWarm.ok && ended.ok && !endedTicket.ok,
      { warm: endedWarm.ok, end: ended.ok, ticket: { ok: endedTicket.ok, code: endedTicket.code } },
    );

    const removedStart = await start("c", "h-remove");
    const removedWarm = await warmTicket("c", removedStart.sessionId);
    const removed = await call(OBJECT, {
      op: "remove-member",
      hostId: "h-remove",
      membershipId: membershipId("h-remove", "c"),
    });
    const synced = await start("f", "h-remove");
    const removedTicket = await ticket(OBJECT, "c", removedStart.sessionId);
    const removedObject = (await call(OBJECT, { op: "object", hostId: "h-remove" })).object;
    const removedRows = await sessions("h-remove");
    check(
      "ticket cut: a removed member gets no ticket after the host copy syncs",
      false,
      removedStart.ok && removedWarm.ok && removed.ok && synced.ok && !removedTicket.ok,
      {
        warm: removedWarm.ok,
        remove: removed.ok,
        sync: synced.ok,
        ticket: { ok: removedTicket.ok, code: removedTicket.code },
        session: removedStart.sessionId,
        objectSessions: removedObject?.sessions,
        objectStaleAt: removedObject?.staleAt,
        d1Sessions: removedRows,
        endedSessions: removed.endedSessions,
      },
    );

    const otherUser = await ticket(OBJECT, "e", warm.sessionId);
    check("ticket cut: another user gets no ticket for the session", false, !otherUser.ok, {
      ok: otherUser.ok,
      code: otherUser.code,
    });

    const flushA = await start("a", "h-flush");
    const flushB = await start("b", "h-flush");
    const flushed = await call(OBJECT, { op: "flush-counted", hostId: "h-flush" });
    const flushRows = await sessions("h-flush");
    const flushEvents = await events("h-flush");
    check(
      "flush cut: a flush of open sessions sends one D1 statement",
      true,
      flushA.ok && flushB.ok && statements(flushed.flush) === 1,
      { batches: flushed.flush?.batches, objectRowsWritten: flushed.flush?.rowsWritten },
    );
    check(
      "flush cut: the flush copies each open session and sends no end event",
      false,
      flushRows.filter((row) => row.ended_at === null).length === 2 && flushEvents.length === 0,
      { d1Sessions: flushRows, endedSessions: flushEvents },
    );

    const keep = await start("a", "h-revoke");
    const gone = await start("e", "h-revoke");
    await call(OBJECT, { op: "revoke-sign-in", userId: "e" });
    const revokeFlush = await call(OBJECT, { op: "flush-counted", hostId: "h-revoke" });
    const revokeRows = await sessions("h-revoke");
    const revokeEvents = await events("h-revoke");
    const revokeAgain = await call(OBJECT, { op: "flush-counted", hostId: "h-revoke" });
    const revokeEventsAgain = await events("h-revoke");
    check(
      "flush cut: a session whose sign-in is revoked before the copy is closed and gets one end event",
      false,
      keep.ok &&
        gone.ok &&
        revokeRows.some((row) => row.session_id === gone.sessionId && row.ended_at !== null) &&
        revokeRows.some((row) => row.session_id === keep.sessionId && row.ended_at === null) &&
        once(revokeEvents, gone.sessionId) &&
        !revokeEvents.includes(keep.sessionId ?? "") &&
        revokeEventsAgain.length === revokeEvents.length,
      {
        batches: revokeFlush.flush?.batches,
        again: revokeAgain.flush?.batches,
        d1Sessions: revokeRows,
        endedSessions: revokeEventsAgain,
      },
    );
    rowsWritten.open = flushed.flush?.rowsWritten ?? Number.NaN;
    rowsWritten.revoked = revokeFlush.flush?.rowsWritten ?? Number.NaN;

    await call(OBJECT, { op: "revoke-sign-in", userId: "f" });
    const now = Date.now();
    const retryRow: HostTruthOutboxRow = {
      session_id: "retry-session",
      host_id: "h-retry",
      user_id: "f",
      membership_id: membershipId("h-retry", "f"),
      auth_session_hash: signInHash("f"),
      started_at: now,
      expires_at: FAR_FUTURE,
      ended_at: null,
      queued_at: now,
      version: 1,
    };
    const retried = await call(OBJECT, { op: "flush-retry", rows: [retryRow], now });
    const retryRows = await sessions("h-retry");
    check(
      "flush cut: when the end event batch fails, the retry sends one end event, and a replay of the committed flush sends no second one",
      false,
      retried.retry?.retry === true &&
        retried.retry.replay === true &&
        once(retried.retry.endedSessions, "retry-session") &&
        retryRows.some((row) => row.session_id === "retry-session" && row.ended_at !== null),
      { retry: retried.retry, d1Sessions: retryRows },
    );

    const batchStarts: ProbeResult[] = [];
    for (const hostId of BATCH_HOSTS) batchStarts.push(await start("a", hostId));
    const batchCopy = await call(OBJECT, { op: "alarm-copy", hostIds: BATCH_HOSTS });
    const batchRows = (await Promise.all(BATCH_HOSTS.map(sessions))).flat();
    const batchEvents = (await Promise.all(BATCH_HOSTS.map(events))).flat();
    check(
      "batch cut: the alarm copies of 4 hosts on one sink shard send one D1 statement",
      true,
      batchStarts.every((started) => started.ok) && alarmStatements(batchCopy.alarm) === 1,
      { hosts: batchCopy.alarm?.hosts, sink: batchCopy.alarm?.sink },
    );
    check(
      "batch cut: the shared copy writes each open session, empties each outbox and sends no end event",
      false,
      batchStarts.every((started) =>
        batchRows.some((row) => row.session_id === started.sessionId && row.ended_at === null),
      ) &&
        batchEvents.length === 0 &&
        (batchCopy.alarm?.hosts.every((host) => host.pending.count === 0) ?? false),
      {
        d1Sessions: batchRows,
        endedSessions: batchEvents,
        pending: batchCopy.alarm?.hosts.map((host) => host.pending.count),
      },
    );

    const batchKeep = await start("a", BATCH_REVOKE);
    const batchGone = await start("i", BATCH_REVOKE);
    await call(OBJECT, { op: "revoke-sign-in", userId: "i" });
    const batchRevokeCopy = await call(OBJECT, { op: "alarm-copy", hostIds: [BATCH_REVOKE] });
    const batchRevokeRows = await sessions(BATCH_REVOKE);
    const batchRevokeEvents = await events(BATCH_REVOKE);
    await call(OBJECT, { op: "alarm-copy", hostIds: [BATCH_REVOKE] });
    const batchRevokeEventsAgain = await events(BATCH_REVOKE);
    check(
      "batch cut: a session whose sign-in is revoked before the alarm copy is closed and gets one end event",
      false,
      batchKeep.ok &&
        batchGone.ok &&
        batchRevokeRows.some((row) => row.session_id === batchGone.sessionId && row.ended_at !== null) &&
        batchRevokeRows.some((row) => row.session_id === batchKeep.sessionId && row.ended_at === null) &&
        once(batchRevokeEvents, batchGone.sessionId) &&
        batchRevokeEventsAgain.length === batchRevokeEvents.length,
      { alarm: batchRevokeCopy.alarm, d1Sessions: batchRevokeRows, endedSessions: batchRevokeEventsAgain },
    );

    const memberStart = await start("b", BATCH_MEMBER);
    await d1("UPDATE remote_memberships SET status = 'revoked', updated_at = ? WHERE membership_id = ?", [
      Date.now(),
      membershipId(BATCH_MEMBER, "b"),
    ]);
    const memberCopy = await call(OBJECT, { op: "alarm-copy", hostIds: [BATCH_MEMBER] });
    const memberRows = await sessions(BATCH_MEMBER);
    const memberEvents = await events(BATCH_MEMBER);
    check(
      "batch cut: a session whose membership is removed before the alarm copy is closed and gets one end event",
      false,
      memberStart.ok &&
        memberRows.some((row) => row.session_id === memberStart.sessionId && row.ended_at !== null) &&
        once(memberEvents, memberStart.sessionId),
      { alarm: memberCopy.alarm, d1Sessions: memberRows, endedSessions: memberEvents },
    );

    const retryStart = await start("a", BATCH_RETRY);
    const neighborStart = await start("b", BATCH_NEIGHBOR);
    await d1(
      `CREATE TRIGGER ${COPY_FAIL_TRIGGER} BEFORE INSERT ON remote_sessions WHEN NEW.host_id = '${BATCH_RETRY}' BEGIN SELECT RAISE(ABORT, 'probe'); END`,
    );
    const failedCopy = await call(OBJECT, { op: "alarm-copy", hostIds: [BATCH_RETRY, BATCH_NEIGHBOR] });
    const failedObject = (await call(OBJECT, { op: "object", hostId: BATCH_RETRY })).object;
    const failedRows = await sessions(BATCH_RETRY);
    const neighborRows = await sessions(BATCH_NEIGHBOR);
    await d1(`DROP TRIGGER ${COPY_FAIL_TRIGGER}`);
    await call(OBJECT, { op: "flush", hostId: BATCH_RETRY });
    const retriedRows = await sessions(BATCH_RETRY);
    check(
      "batch cut: a failed copy keeps its rows and its alarm, does not stop another host in the same window, and the retry copies the rows",
      false,
      retryStart.ok &&
        neighborStart.ok &&
        failedRows.length === 0 &&
        (failedObject?.pending.count ?? 0) > 0 &&
        typeof failedObject?.alarmAt === "number" &&
        neighborRows.some((row) => row.session_id === neighborStart.sessionId && row.ended_at === null) &&
        retriedRows.some((row) => row.session_id === retryStart.sessionId && row.ended_at === null),
      {
        alarm: failedCopy.alarm,
        object: failedObject,
        d1Failed: failedRows,
        d1Neighbor: neighborRows,
        d1Retried: retriedRows,
      },
    );

    const usedAt = Date.now();
    const activityCopy = await call(OBJECT, { op: "activity-copy", userIds: ACTIVITY_USERS, usedAt });
    const activityRows = await lastUsed([...ACTIVITY_USERS, ACTIVITY_RETRY, ACTIVITY_NEIGHBOR]);
    check(
      "activity cut: the activity copies of 4 accounts on one sink shard send one D1 statement",
      true,
      activityStatements(activityCopy.activity) === 1,
      { activity: activityCopy.activity },
    );
    check(
      "activity cut: the shared copy writes the use time of each account and no other account",
      false,
      activityRows.slice(0, ACTIVITY_USERS.length).every((row) => row?.last_used_at === usedAt) &&
        activityRows.slice(ACTIVITY_USERS.length).every((row) => row?.last_used_at === OLD_USE_AT) &&
        (activityCopy.activity?.objects.every((object) => object.queued === 0) ?? false),
      { activity: activityCopy.activity, rows: activityRows },
    );

    const revokedCopy = await call(OBJECT, { op: "activity-copy", userIds: [ACTIVITY_REVOKED], usedAt });
    const [revokedRow] = await lastUsed([ACTIVITY_REVOKED]);
    check("activity cut: the copy does not restore a revoked sign-in", false, revokedRow?.revoked_at === 1, {
      activity: revokedCopy.activity,
      row: revokedRow,
    });

    await d1(
      `CREATE TRIGGER ${ACTIVITY_FAIL_TRIGGER} BEFORE UPDATE ON auth_sessions WHEN NEW.id = 'auth-${ACTIVITY_RETRY}' BEGIN SELECT RAISE(ABORT, 'probe'); END`,
    );
    const failedActivity = await call(OBJECT, {
      op: "activity-copy",
      userIds: [ACTIVITY_RETRY, ACTIVITY_NEIGHBOR],
      usedAt,
    });
    await d1(`DROP TRIGGER ${ACTIVITY_FAIL_TRIGGER}`);
    const [failedActivityRow, neighborActivityRow] = await lastUsed([ACTIVITY_RETRY, ACTIVITY_NEIGHBOR]);
    const [failedObjectCopy] = failedActivity.activity?.objects ?? [];
    check(
      "activity cut: a failed copy keeps the use queued with an alarm and does not stop another account in the same window",
      false,
      failedActivityRow?.last_used_at === OLD_USE_AT &&
        (failedObjectCopy?.queued ?? 0) > 0 &&
        typeof failedObjectCopy?.alarmAt === "number" &&
        neighborActivityRow?.last_used_at === usedAt,
      { activity: failedActivity.activity, rows: [failedActivityRow, neighborActivityRow] },
    );

    const hidden = await call(SIGNAL_STORES, { op: "hide-host", userId: "a", hostId: "h-ticket", hidden: true });
    const hiddenNotices = (await call(OBJECT, { op: "d1-notices", userId: "a" })).notices ?? [];
    check(
      "notices cut: a server list notice that Signal stores writes no D1 row",
      true,
      hidden.ok && hiddenNotices.length === 0,
      { ok: hidden.ok, code: hidden.code, notices: hiddenNotices, signal: hidden.signal },
    );
    check(
      "notices cut: Signal gets the server list notice for that user only",
      false,
      hidden.signal.some((sent) => sent.type === "account-servers-changed" && sent.userId === "a") &&
        hidden.signal.filter((sent) => sent.type === "account-servers-changed").every((sent) => sent.userId === "a"),
      { signal: hidden.signal },
    );

    const pushOff = await call(SIGNAL_STORES_PUSH_OFF, {
      op: "hide-host",
      userId: "a",
      hostId: "h-ticket",
      hidden: false,
    });
    const pushOffNotices = (await call(OBJECT, { op: "d1-notices", userId: "a" })).notices ?? [];
    check(
      "notices cut: with AUTH_EVENT_PUSH off, the notice keeps its D1 row",
      false,
      pushOff.ok && pushOffNotices.length === hiddenNotices.length + 1,
      { ok: pushOff.ok, code: pushOff.code, before: hiddenNotices, notices: pushOffNotices, signal: pushOff.signal },
    );

    const down = await call(SIGNAL_DOWN, { op: "hide-host", userId: "b", hostId: "h-ticket", hidden: true });
    const downNotices = (await call(OBJECT, { op: "d1-notices", userId: "b" })).notices ?? [];
    check(
      "notices cut: when Signal does not store the notice, a D1 row keeps it for a retry",
      false,
      down.ok && downNotices.length === 1 && downNotices.every((notice) => notice.retry),
      { ok: down.ok, notices: downNotices, signal: down.signal },
    );

    const removedBefore = (await call(OBJECT, { op: "d1-notices", userId: "c" })).notices ?? [];
    const removedHide = await call(SIGNAL_STORES, { op: "hide-host", userId: "c", hostId: "h-remove", hidden: true });
    const removedNotices = (await call(OBJECT, { op: "d1-notices", userId: "c" })).notices ?? [];
    check(
      "notices cut: a removed member cannot change the server list and gets no notice",
      false,
      !removedHide.ok && removedHide.signal.length === 0 && removedNotices.length === removedBefore.length,
      {
        ok: removedHide.ok,
        code: removedHide.code,
        before: removedBefore,
        notices: removedNotices,
        signal: removedHide.signal,
      },
    );

    await call(MEMBERS_FROM_OBJECT, { op: "register", hostId: "h-members", name: "h-members warm" });
    const removedMember = await call(OBJECT, {
      op: "remove-member",
      hostId: "h-members",
      membershipId: membershipId("h-members", "c"),
    });
    const registered = await call(MEMBERS_FROM_OBJECT, { op: "register", hostId: "h-members", name: "h-members 1" });
    check(
      "members cut: a host register reads no active member list from D1",
      true,
      registered.ok && activeMemberReads(registered).length === 0,
      { ok: registered.ok, code: registered.code, reads: activeMemberReads(registered) },
    );
    const activeMembers = USERS.filter((userId) => userId !== "c").sort();
    check(
      "members cut: each active member gets the server list notice and a removed member does not",
      false,
      removedMember.ok &&
        registered.ok &&
        JSON.stringify(serverNoticeUsers(registered)) === JSON.stringify(activeMembers),
      { removed: removedMember.ok, ok: registered.ok, notices: serverNoticeUsers(registered), expected: activeMembers },
    );
    const planned = await call(MEMBERS_FROM_OBJECT, { op: "plan-changed", hostId: "h-members" });
    check(
      "members cut: a plan change does not sync HostState first, so it keeps the D1 member read",
      false,
      planned.ok &&
        activeMemberReads(planned).length === 1 &&
        JSON.stringify(serverNoticeUsers(planned)) === JSON.stringify(activeMembers),
      { ok: planned.ok, code: planned.code, reads: activeMemberReads(planned), notices: serverNoticeUsers(planned) },
    );
    const registeredD1 = await call(MEMBERS_FROM_D1, { op: "register", hostId: "h-members", name: "h-members 2" });
    check(
      "members cut: without MEMBERSHIP_TRUTH_MODE read, a host register keeps the D1 member read",
      false,
      registeredD1.ok &&
        activeMemberReads(registeredD1).length === 1 &&
        JSON.stringify(serverNoticeUsers(registeredD1)) === JSON.stringify(activeMembers),
      { ok: registeredD1.ok, reads: activeMemberReads(registeredD1), notices: serverNoticeUsers(registeredD1) },
    );
    const registeredDown = await call(MEMBERS_OBJECT_DOWN, {
      op: "register",
      hostId: "h-members-down",
      name: "h-members-down 1",
    });
    const planDown = await call(MEMBERS_OBJECT_DOWN, { op: "plan-changed", hostId: "h-members-down" });
    const downResult = {
      register: {
        ok: registeredDown.ok,
        code: registeredDown.code,
        reads: activeMemberReads(registeredDown),
        notices: serverNoticeUsers(registeredDown),
      },
      plan: {
        ok: planDown.ok,
        status: planDown.status,
        code: planDown.code,
        retryAfter: planDown.retryAfter,
        reads: activeMemberReads(planDown),
      },
    };
    check(
      side === "cuts"
        ? "members cut: with HostState down, a register succeeds, sends no notice and reads no member list from D1, and a plan change reads the members from D1"
        : "members cut off: with HostState down, a register and a plan change read the members from D1",
      false,
      side === "cuts"
        ? registeredDown.ok &&
            downResult.register.reads.length === 0 &&
            downResult.register.notices.length === 0 &&
            planDown.ok &&
            downResult.plan.reads.length === 1
        : registeredDown.ok &&
            planDown.ok &&
            downResult.register.reads.length === 1 &&
            downResult.plan.reads.length === 1,
      downResult,
    );

    const startWarm = await objectStart("g");
    const startAgain = await objectStart("g");
    check(
      "start cut: a warm session start reads no sign-in owner from D1",
      true,
      startWarm.ok && startAgain.ok && ownerReads(startAgain).length === 0,
      { warm: startWarm.ok, again: startAgain.ok, code: startAgain.code, ownerReads: ownerReads(startAgain) },
    );
    const startRevoke = await call(SESSIONS_OBJECT, { op: "revoke-account-session", userId: "g" });
    const startRevoked = await objectStart("g");
    check("start cut: a revoked sign-in cannot start a session", false, startRevoke.ok && !startRevoked.ok, {
      revoke: startRevoke.ok,
      start: { ok: startRevoked.ok, code: startRevoked.code },
    });

    const ownerWarm = await objectStart("h");
    await call(OBJECT, { op: "forget-owners" });
    const ownerHit = await objectStart("h");
    check(
      "owner cut: after the isolate forgets the owner, a session start reads no owner from D1",
      true,
      ownerWarm.ok && ownerHit.ok && ownerReads(ownerHit).length === 0,
      { warm: ownerWarm.ok, hit: ownerHit.ok, code: ownerHit.code, ownerReads: ownerReads(ownerHit) },
    );
    await call(OBJECT, { op: "forget-owners" });
    const ownerOther = await objectStart("a", "h");
    check("owner cut: another user gets no session with the sign-in of a shared owner entry", false, !ownerOther.ok, {
      ok: ownerOther.ok,
      code: ownerOther.code,
    });
    const ownerRevoke = await call(SESSIONS_OBJECT, { op: "revoke-account-session", userId: "h" });
    await call(OBJECT, { op: "forget-owners" });
    const ownerRevoked = await objectStart("h");
    check(
      "owner cut: a revoked sign-in stays refused after a shared owner hit",
      false,
      ownerRevoke.ok && !ownerRevoked.ok,
      { revoke: ownerRevoke.ok, start: { ok: ownerRevoked.ok, code: ownerRevoked.code } },
    );

    const register = (
      hostId: string,
      extra: { userId?: string; rotate?: boolean; name?: string; race?: ProbeRaceStep[] } = {},
    ) => call(OBJECT, { op: "register", hostId, name: extra.name ?? hostId, ...extra });
    const hostRow = async (hostId: string) =>
      (await d1("SELECT owner_user_id, machine_token_hash, auth_epoch FROM remote_hosts WHERE host_id = ?", [hostId]))
        .rows?.[0] ?? null;
    const memberRow = async (hostId: string, userId: string) =>
      (
        await d1("SELECT membership_id, role, status FROM remote_memberships WHERE host_id = ? AND user_id = ?", [
          hostId,
          userId,
        ])
      ).rows?.[0] ?? null;
    const activeOwner = (row: Awaited<ReturnType<typeof memberRow>>) =>
      row?.role === "owner" && row.status === "active";

    const repeat = registerCount(await register(REGISTER_REPEAT));
    check(
      `register cut: a repeat register of an owned host with its stored credential makes ${REGISTER_REPEAT_STATEMENTS.cuts} D1 statement`,
      true,
      repeat.ok && repeat.statements === REGISTER_REPEAT_STATEMENTS.cuts && repeat.ownerMembershipWrites === 0,
      { ...repeat, expected: REGISTER_REPEAT_STATEMENTS },
    );
    check(
      side === "cuts"
        ? "register cut: the repeat register makes fewer D1 statements than the old code"
        : "register cut off: the repeat register makes the old number of D1 statements",
      false,
      repeat.ok && repeat.statements === REGISTER_REPEAT_STATEMENTS[side],
      { statements: repeat.statements, expected: REGISTER_REPEAT_STATEMENTS },
    );

    const rotateBefore = await hostRow(REGISTER_ROTATE);
    const rotate = registerCount(await register(REGISTER_ROTATE, { rotate: true }));
    const rotateAfter = await hostRow(REGISTER_ROTATE);
    check(
      `register cut: a repeat register of an owned host with a new credential makes ${REGISTER_ROTATE_STATEMENTS.cuts} D1 statements and no owner membership write`,
      true,
      rotate.ok && rotate.statements === REGISTER_ROTATE_STATEMENTS.cuts && rotate.ownerMembershipWrites === 0,
      { ...rotate, expected: REGISTER_ROTATE_STATEMENTS },
    );
    check(
      "register cut: a register with a new credential rotates the credential, increases the auth epoch and keeps the owner",
      false,
      rotate.ok &&
        rotate.statements === REGISTER_ROTATE_STATEMENTS[side] &&
        rotateAfter?.owner_user_id === "owner" &&
        rotateAfter.machine_token_hash !== rotateBefore?.machine_token_hash &&
        rotateAfter.auth_epoch === Number(rotateBefore?.auth_epoch) + 1 &&
        activeOwner(await memberRow(REGISTER_ROTATE, "owner")),
      { statements: rotate.statements, expected: REGISTER_ROTATE_STATEMENTS, before: rotateBefore, after: rotateAfter },
    );

    const created = registerCount(await register(REGISTER_NEW));
    const createdHost = await hostRow(REGISTER_NEW);
    const createdOwner = await memberRow(REGISTER_NEW, "owner");
    check(
      "register cut: a first register creates the host and the owner membership",
      false,
      created.ok &&
        created.ownerMembershipWrites === 1 &&
        createdHost?.owner_user_id === "owner" &&
        createdHost.auth_epoch === 1 &&
        activeOwner(createdOwner),
      { ...created, host: createdHost, owner: createdOwner },
    );

    const otherBefore = await hostRow(REGISTER_OTHER);
    const other = registerCount(await register(REGISTER_OTHER, { userId: "a", rotate: true }));
    const otherAfter = await hostRow(REGISTER_OTHER);
    check(
      "register cut: a register by a member that is not the owner is refused and changes nothing",
      false,
      !other.ok &&
        other.code === "host_owner_mismatch" &&
        other.statements === 1 &&
        JSON.stringify(otherAfter) === JSON.stringify(otherBefore) &&
        (await memberRow(REGISTER_OTHER, "a"))?.role === "member",
      { ...other, before: otherBefore, after: otherAfter },
    );

    const reserved = registerCount(await register(REGISTER_RESERVED));
    const reservedDeleted = registerCount(await register(REGISTER_RESERVED_DELETED));
    const reservedOwn = registerCount(await register(REGISTER_RESERVED_OWN));
    check(
      "register cut: a register of a host that another account reserved, or of a deleted reservation, is refused, and the owner of a reservation can register it",
      false,
      !reserved.ok &&
        reserved.code === "host_owner_mismatch" &&
        (await hostRow(REGISTER_RESERVED)) === null &&
        !reservedDeleted.ok &&
        reservedDeleted.code === "host_owner_mismatch" &&
        (await hostRow(REGISTER_RESERVED_DELETED)) === null &&
        reservedOwn.ok &&
        (await hostRow(REGISTER_RESERVED_OWN))?.owner_user_id === "owner" &&
        activeOwner(await memberRow(REGISTER_RESERVED_OWN, "owner")),
      { reserved, reservedDeleted, reservedOwn },
    );

    const transferBefore = await hostRow(REGISTER_TRANSFER);
    const transfer = registerCount(
      await register(REGISTER_TRANSFER, {
        rotate: true,
        race: [
          { sql: "UPDATE remote_hosts SET owner_user_id = 'a' WHERE host_id = ?", binds: [REGISTER_TRANSFER] },
          {
            sql: "UPDATE remote_memberships SET role = CASE user_id WHEN 'a' THEN 'owner' ELSE 'member' END, status = CASE user_id WHEN 'a' THEN 'active' ELSE 'revoked' END WHERE host_id = ? AND user_id IN ('owner', 'a')",
            binds: [REGISTER_TRANSFER],
          },
        ],
      }),
    );
    const transferAfter = await hostRow(REGISTER_TRANSFER);
    const transferOwner = await memberRow(REGISTER_TRANSFER, "owner");
    check(
      "register cut: an owner transfer between the read and the write refuses the register and does not give the owner role back",
      false,
      !transfer.ok &&
        transfer.code === "host_owner_mismatch" &&
        transferAfter?.owner_user_id === "a" &&
        transferAfter.machine_token_hash === transferBefore?.machine_token_hash &&
        transferOwner?.role === "member" &&
        transferOwner.status === "revoked",
      { ...transfer, before: transferBefore, after: transferAfter, owner: transferOwner },
    );

    const renamed = registerCount(
      await register(REGISTER_RENAMED, {
        name: `${REGISTER_RENAMED} 2`,
        race: [
          {
            sql: "DELETE FROM remote_memberships WHERE host_id = ? AND user_id = 'owner'",
            binds: [REGISTER_RENAMED],
          },
        ],
      }),
    );
    check(
      "register cut: an owner membership removed before a rename with the stored credential refuses the register",
      false,
      !renamed.ok &&
        renamed.code === "remote_permission_denied" &&
        (await memberRow(REGISTER_RENAMED, "owner")) === null,
      renamed,
    );

    const dropBefore = await hostRow(REGISTER_REMOVED);
    const dropRegister = registerCount(
      await register(REGISTER_REMOVED, {
        rotate: true,
        race: [
          {
            sql: "UPDATE remote_hosts SET machine_token_hash = NULL, device_public_key = NULL WHERE host_id = ?",
            binds: [REGISTER_REMOVED],
          },
          { sql: "DELETE FROM remote_memberships WHERE host_id = ?", binds: [REGISTER_REMOVED] },
        ],
      }),
    );
    const dropAfter = await hostRow(REGISTER_REMOVED);
    const dropOwner = await memberRow(REGISTER_REMOVED, "owner");
    check(
      side === "cuts"
        ? "register cut: a host removal between the read and the write refuses the register, sets no credential and gives no owner membership"
        : "register cut off: a host removal between the read and the write gives the owner membership back",
      false,
      side === "cuts"
        ? !dropRegister.ok &&
            dropRegister.code === "host_owner_mismatch" &&
            dropAfter?.machine_token_hash === null &&
            dropOwner === null
        : dropRegister.ok && activeOwner(dropOwner),
      { ...dropRegister, before: dropBefore, after: dropAfter, owner: dropOwner },
    );

    const creditChange = async (billing: ProbeBillingTruth) => {
      const userId = `credit-${billing}`;
      const changed = await call(OBJECT, { op: "credit-change", userId, billing });
      const changes = (await call(OBJECT, { op: "account-changes", userId })).changes ?? [];
      return { ok: changed.ok, code: changed.code, bookmarkReads: creditBookmarkReads(changed), changes };
    };
    const settledCredits = await creditChange("settled");
    check(
      "credits cut: with a settled billing D1 truth, a credit change reads no main D1 bookmark",
      true,
      settledCredits.ok && settledCredits.bookmarkReads === 0,
      settledCredits,
    );
    check(
      "credits cut: with a settled billing D1 truth, AccountLive still gets the credits change",
      false,
      settledCredits.ok && creditsDelivered(settledCredits.changes),
      settledCredits,
    );
    for (const billing of ["main", "held"] as const) {
      const credits = await creditChange(billing);
      check(
        `credits cut: with billing D1 truth ${billing}, a credit change keeps the main D1 bookmark`,
        false,
        credits.ok &&
          credits.bookmarkReads === 1 &&
          creditsDelivered(credits.changes) &&
          credits.changes[0]?.bookmark !== null,
        credits,
      );
    }

    const ingressTicket = (options: ProbeOptions, hostId: string, bookmark: boolean) =>
      call(options, { op: "ingress-tickets", hostId, token: `token-${hostId}`, bookmark });
    const marked = await ingressTicket(INGRESS, INGRESS_HOST, true);
    check(
      "ingress cut: with a client bookmark, an ingress ticket reads the home row and the routes from no primary session",
      true,
      marked.ok &&
        ownerRoutesOnly(marked) &&
        marked.ingress?.signalUrl === INGRESS_HOME_URL &&
        ingressReads(marked, INGRESS_HOME_READ, false) === 1 &&
        ingressReads(marked, INGRESS_ROUTE_READ, false) === 1 &&
        ingressReads(marked, INGRESS_HOME_READ, true) + ingressReads(marked, INGRESS_ROUTE_READ, true) === 0,
      ingressSummary(marked),
    );
    const unmarked = await ingressTicket(INGRESS, INGRESS_HOST, false);
    check(
      "ingress cut: without a client bookmark, an ingress ticket reads the home row from no primary session",
      true,
      unmarked.ok &&
        unmarked.ingress?.signalUrl === INGRESS_HOME_URL &&
        ingressReads(unmarked, INGRESS_HOME_READ, false) === 1 &&
        ingressReads(unmarked, INGRESS_HOME_READ, true) === 0,
      ingressSummary(unmarked),
    );
    check(
      "ingress cut: without a client bookmark, the routes come from the primary and hold only routes of the host owner",
      false,
      unmarked.ok && ownerRoutesOnly(unmarked) && ingressReads(unmarked, INGRESS_ROUTE_READ, true) === 1,
      ingressSummary(unmarked),
    );
    const lagging = await ingressTicket(INGRESS_LAGGING, INGRESS_LAG_HOST, true);
    check(
      "ingress cut: when the replica has no home row, the ticket reads the primary and keeps the stored home",
      false,
      lagging.ok &&
        lagging.ingress?.signalUrl === INGRESS_HOME_URL &&
        ingressReads(lagging, INGRESS_HOME_READ, true) === 1,
      ingressSummary(lagging),
    );
    const wrongToken = await call(INGRESS, {
      op: "ingress-tickets",
      hostId: INGRESS_HOST,
      token: `token-${INGRESS_LAG_HOST}`,
      bookmark: true,
    });
    check(
      "ingress cut: a wrong machine token gets no ingress ticket",
      false,
      !wrongToken.ok,
      ingressSummary(wrongToken),
    );
  } finally {
    await worker.stop();
  }
  return { checks, rowsWritten };
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const cutsSide = await runSide("cuts");
const oldSide = await runSide("old");
const sameRows = (key: keyof FlushRows) => cutsSide.rowsWritten[key] <= oldSide.rowsWritten[key];
const rowsCheck: Check = {
  name: "flush cut: the object writes no more rows for a flush than the old code",
  budget: false,
  passed: sameRows("open") && sameRows("revoked"),
  detail: { cuts: cutsSide.rowsWritten, old: oldSide.rowsWritten },
};
const cuts = [...cutsSide.checks, rowsCheck];
const old = oldSide.checks;
const failedOnOld = old.filter((item) => !item.passed).map((item) => item.name);
const budgetNames = cuts.filter((item) => item.budget).map((item) => item.name);
const passed =
  cuts.every((item) => item.passed) &&
  old.every((item) => item.passed !== item.budget) &&
  budgetNames.every((name) => failedOnOld.includes(name));
await writeFile(
  join(OUT, "report.json"),
  `${JSON.stringify({ passed, sides: SIDES, cuts, old, failedOnOld }, null, 2)}\n`,
);
for (const item of cuts) console.log(`${item.passed ? "PASS" : "FAIL"} cuts: ${item.name}`);
for (const item of old) {
  const expected = item.passed !== item.budget;
  console.log(
    `${expected ? "PASS" : "FAIL"} old code: ${item.name} ${item.passed ? "passes" : "fails"}${item.budget ? " (must fail)" : ""}`,
  );
}
console.log(`Report: ${join(OUT, "report.json")}`);
if (!passed) process.exitCode = 1;
