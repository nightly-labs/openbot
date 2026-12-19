import { type Duration, Effect, Result, Schema } from "effect";
import type { AccountLive } from "./account-live-object";
import { type ActivityKind, activityTruthMode } from "./activity-truth";
import { CheckingLiveCredential, LIVE_CREDENTIAL_READ_LIMIT } from "./live-credential";
import { primaryD1 } from "./observed-d1";
import { currentRequestContinent } from "./request-continent";
import { SESSION_CHANGES_STALE_MS } from "./session-cache";
import { fillSessionDirectory, type SessionTokenKind } from "./session-directory";
import { laterUtcDay, SESSION_ACTIVITY_UPDATE_INTERVAL_MS, SESSION_IDLE_TIMEOUT_MS } from "./session-policy";
import {
  SESSION_TRUTH_SETTLE_MS,
  type SessionTruthAuthRow,
  type SessionTruthCheck,
  type SessionTruthCheckResult,
  type SessionTruthRead,
  type SessionTruthSnapshot,
  type SessionTruthUser,
  type SessionTruthWatchRead,
  type SessionTruthWatchRow,
} from "./session-truth-store";
import {
  sendTruthCounts,
  TRUTH_COUNTER_SEND_MS,
  type TruthCounterBindings,
  truthCounterDay,
  truthCounterSink,
  truthCounterStatement,
} from "./truth-counters";
import {
  type TruthAnswerKey,
  type TruthLocalCache,
  type TruthLocalCacheBindings,
  truthLocalCache,
} from "./truth-local-cache";

type SessionTruthMode = "off" | "shadow" | "compare" | "read";

type SessionTruthSource = "d1" | "object";

export type SessionTruthValid = Extract<SessionTruthRead, { readonly state: "valid" }>;

type SessionTruthWatchValid = Extract<SessionTruthWatchRead, { readonly state: "valid" }>;

export interface SessionTruthBindings extends TruthCounterBindings, TruthLocalCacheBindings {
  readonly DB: D1Database;
  readonly ACCOUNT_LIVE?: DurableObjectNamespace<AccountLive>;
  readonly SESSION_TRUTH_MODE?: string;
  readonly SESSION_TRUTH_SOURCE?: string;
  readonly SESSION_DIRECTORY_FILL?: string;
  readonly SESSION_TRUTH_COMPARE_SAMPLE?: string;
  readonly SESSION_TRUTH_SWEEP_USERS?: string;
  readonly SESSION_TRUTH_READ_WAIT_MS?: string;
  readonly SESSION_TRUTH_FAR_READ_WAIT_MS?: string;
  readonly ACTIVITY_TRUTH_MODE?: string;
}

export type SessionTruthSchedule = (work: Effect.Effect<void>) => void;

export type SessionActivity = (input: {
  readonly kind: ActivityKind;
  readonly userId: string;
  readonly sessionId: string;
  readonly lastUsedAt: number | null;
  readonly now: number;
}) => void;

type SessionTruthLocator = { readonly tokenHash: string } | { readonly sessionId: string };

interface SessionTruthReadInput {
  readonly userId: string;
  readonly sessionId: string;
  readonly now: number;
  readonly changedSince: (at: number) => boolean;
}

interface SessionTruthAnswerInput extends SessionTruthReadInput {
  readonly createdAt: number | null;
  readonly shared?: boolean;
}

interface SessionTruthWatchInput {
  readonly userId: string;
  readonly tokenHash: string;
  readonly now: number;
  readonly createdAt: number;
}

interface SessionTruthReadWait {
  readonly ms: number;
  readonly far: boolean;
  readonly at: string;
}

export interface SessionTruth {
  readonly source: SessionTruthSource;
  readonly activity: SessionActivity | null;
  readonly read: ((input: SessionTruthReadInput) => Effect.Effect<SessionTruthValid | null>) | null;
  readonly answer: (input: SessionTruthAnswerInput) => Effect.Effect<SessionTruthValid | null, SessionTruthError>;
  readonly watch: (input: SessionTruthWatchInput) => Effect.Effect<SessionTruthWatchValid | null, SessionTruthError>;
  readonly changedNow: (userIds: readonly (string | null | undefined)[], now: number) => Effect.Effect<void>;
  readonly readWait: () => SessionTruthReadWait;
  readonly count: (kind: string, now: number) => void;
  readonly verifyRead: (input: { sessionId: string; now: number; session: SessionTruthValid }) => void;
  readonly forget: (sessionIds: readonly string[], now: number) => Effect.Effect<void>;
  readonly touched: (input: { userId: string; sessionId: string; lastUsedAt: number; now: number }) => void;
  readonly compareAuth: (input: {
    locator: SessionTruthLocator;
    now: number;
    found: { userId: string; sessionId: string; mobile: boolean } | null;
  }) => void;
  readonly compareWatch: (input: {
    tokenHash: string;
    now: number;
    found: { userId: string; watchSessionId: string } | null;
  }) => void;
  readonly compareList: (input: {
    userId: string;
    scope: "all" | "mobile";
    now: number;
    sessions: readonly { id: string; mobile: boolean }[];
  }) => void;
}

const SessionTruthFailure = Schema.Literals(["d1", "object", "timeout"]);
type SessionTruthFailure = typeof SessionTruthFailure.Type;

class SessionTruthError extends Schema.TaggedError<SessionTruthError>()("SessionTruthError", {
  reason: SessionTruthFailure,
}) {}

const SESSION_TRUTH_CALL_LIMIT = "2 seconds";
const SESSION_TRUTH_CRON_CALL_LIMIT = "5 seconds";
const SESSION_TRUTH_SLOW_CALL_MS = 2_000;
const SESSION_TRUTH_JOIN_MS = 2_000;
const SESSION_TRUTH_CONCURRENCY = 6;
const SESSION_TRUTH_DIRECT_SYNC_LIMIT = 300;
const SESSION_TRUTH_AUTH_LIMIT = 500;
const SESSION_TRUTH_WATCH_LIMIT = 50;
const SESSION_TRUTH_OUTBOX_BATCH = 100;
const SESSION_TRUTH_OUTBOX_TRIES = 8;
const SESSION_TRUTH_RETRY_BASE_MS = 60_000;
const SESSION_TRUTH_RETRY_MAX_MS = 60 * 60_000;
const SESSION_TRUTH_COUNT_FLUSH_MS = 300_000;
const SESSION_TRUTH_SWEEP_RESTART_MS = 7 * 24 * 60 * 60_000;
const SESSION_TRUTH_USER_CHANGES_BATCH = 100;
const SESSION_TRUTH_USER_CHANGES_ROUNDS = 5;
const SESSION_TRUTH_STALE_CALL_LIMIT = "1 second";
const SESSION_TRUTH_REPAIR_GAP_MS = 60_000;
const SESSION_TRUTH_REPAIRS_KEPT = 10_000;
const DEFAULT_READ_WAIT_MS = 150;
const DEFAULT_FAR_READ_WAIT_MS = 400;
const FAR_CONTINENTS: ReadonlySet<string> = new Set(["SA", "AF"]);
const READ_CONTINENTS: ReadonlySet<string> = new Set(["AF", "AN", "AS", "EU", "NA", "OC", "SA"]);
const DEFAULT_COMPARE_SAMPLE = 100;
const DEFAULT_SWEEP_USERS = 100;
const SESSION_TRUTH_REPAIR_SKEW_MS = 5_000;
const ACTIVITY_USES_KEPT = 10_000;
const ACTIVITY_DAY_MS = 24 * 60 * 60_000;
const DIRECTORY_KINDS: readonly SessionTokenKind[] = ["auth", "watch"];

const SNAPSHOT_USER_SQL =
  "SELECT id, email, name, avatar_url, analytics_enabled, chat_color, follow_up_preferences FROM users WHERE id = ?";
const SNAPSHOT_AUTH_SQL = `SELECT a.id, a.token_hash, a.created_at, a.expires_at, a.last_used_at, a.revoked_at,
  m.device_id, m.device_name, m.platform, m.connect_link_host_id
FROM auth_sessions a LEFT JOIN mobile_auth_sessions m ON m.session_id = a.id
WHERE a.user_id = ? ORDER BY a.revoked_at IS NULL DESC, a.created_at DESC LIMIT ?`;
const LAST_USE_COPY_SQL =
  "UPDATE auth_sessions SET last_used_at = ? WHERE id = ? AND user_id = ? AND last_used_at <= ?";
const SNAPSHOT_WATCH_SQL = `SELECT watch_session_id, token_hash, auth_session_hash, public_key, created_at, expires_at,
  revoked_at
FROM watch_sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`;
const OUTBOX_ENQUEUE_SQL = `INSERT INTO session_truth_outbox(user_id, attempts, next_attempt_at, created_at)
VALUES (?, 0, ?, ?)
ON CONFLICT(user_id) DO UPDATE SET
  attempts = 0,
  next_attempt_at = MIN(session_truth_outbox.next_attempt_at, excluded.next_attempt_at),
  created_at = excluded.created_at`;
const OUTBOX_DUE_SQL = `SELECT user_id, attempts FROM session_truth_outbox
WHERE next_attempt_at <= ? ORDER BY next_attempt_at LIMIT ?`;
const OUTBOX_DONE_SQL = "DELETE FROM session_truth_outbox WHERE user_id = ? AND created_at <= ?";
const OUTBOX_RETRY_SQL = `UPDATE session_truth_outbox SET attempts = ?, next_attempt_at = ?
WHERE user_id = ? AND created_at <= ?`;
const AUTH_BY_TOKEN_SQL = "SELECT id, user_id FROM auth_sessions WHERE token_hash = ?";
const AUTH_BY_ID_SQL = "SELECT id, user_id FROM auth_sessions WHERE id = ?";
const WATCH_BY_TOKEN_SQL = "SELECT watch_session_id AS id, user_id FROM watch_sessions WHERE token_hash = ?";
const SETTLING_AUTH_SQL = `SELECT id FROM auth_sessions
WHERE user_id = ? AND (created_at > ? OR revoked_at > ?)`;
const SETTLING_WATCH_SQL = `SELECT watch_session_id AS id FROM watch_sessions
WHERE user_id = ? AND revoked_at IS NULL AND created_at > ?
UNION ALL
SELECT watch_session_id AS id FROM watch_sessions WHERE revoked_at > ? AND user_id = ?`;
const PROGRESS_SQL = "SELECT cursor, started_at, completed_at FROM session_truth_progress WHERE name = ?";
const SAVE_PROGRESS_SQL = `INSERT INTO session_truth_progress(name, cursor, started_at, completed_at, updated_at)
VALUES (?, ?, ?, ?, ?)
ON CONFLICT(name) DO UPDATE SET cursor = excluded.cursor, started_at = excluded.started_at,
  completed_at = excluded.completed_at, updated_at = excluded.updated_at`;
const SWEEP_USERS_SQL = "SELECT DISTINCT user_id FROM auth_sessions WHERE user_id > ? ORDER BY user_id LIMIT ?";
const LAST_USER_CHANGE_SQL = "SELECT COALESCE(MAX(id), 0) AS id FROM auth_session_changes";
const USER_CHANGES_SQL = "SELECT id, kind, subject_id FROM auth_session_changes WHERE id > ? ORDER BY id LIMIT ?";
const READ_CHECK_SQL = `SELECT a.revoked_at, a.expires_at, u.email, u.name, u.avatar_url, u.analytics_enabled, u.chat_color,
  u.follow_up_preferences, u.updated_at, EXISTS (SELECT 1 FROM mobile_auth_sessions m WHERE m.session_id = a.id) AS mobile
FROM auth_sessions a JOIN users u ON u.id = a.user_id WHERE a.id = ? AND a.user_id = ?`;

interface AuthSnapshotRow {
  id: string;
  token_hash: string;
  created_at: number;
  expires_at: number;
  last_used_at: number;
  revoked_at: number | null;
  device_id: string | null;
  device_name: string | null;
  platform: string | null;
  connect_link_host_id: string | null;
}

interface WatchSnapshotRow {
  watch_session_id: string;
  token_hash: string;
  auth_session_hash: string;
  public_key: string;
  created_at: number;
  expires_at: number;
  revoked_at: number | null;
}

type SnapshotRow = AuthSnapshotRow | WatchSnapshotRow | SessionTruthUser;

interface ReadCheckRow {
  revoked_at: number | null;
  expires_at: number;
  email: string;
  name: string | null;
  avatar_url: string | null;
  analytics_enabled: number | null;
  chat_color: string | null;
  follow_up_preferences: string | null;
  updated_at: number;
  mobile: number;
}

function isAuthSnapshotRow(row: SnapshotRow): row is AuthSnapshotRow {
  return "last_used_at" in row;
}

function isWatchSnapshotRow(row: SnapshotRow): row is WatchSnapshotRow {
  return "auth_session_hash" in row;
}

function isUserSnapshotRow(row: SnapshotRow): row is SessionTruthUser {
  return "email" in row;
}

interface ProgressRow {
  cursor: string;
  started_at: number;
  completed_at: number | null;
}

const pendingCounts: { readonly counts: Map<string, number>; flushedAt: number | null } = {
  counts: new Map<string, number>(),
  flushedAt: null,
};

const repairs = new Map<string, number>();
const activityUses = new Map<string, number>();
const objectRepairs = new Map<string, number>();

function sessionTruthMode(bindings: Pick<SessionTruthBindings, "SESSION_TRUTH_MODE">): SessionTruthMode {
  const mode = bindings.SESSION_TRUTH_MODE?.trim();
  return mode === "shadow" || mode === "compare" || mode === "read" ? mode : "off";
}

function positiveSetting(value: string | undefined, fallback: number): number {
  const parsed = Number(value?.trim());
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function sessionTruthSource(
  bindings: Pick<SessionTruthBindings, "SESSION_TRUTH_SOURCE" | "ACCOUNT_LIVE">,
): SessionTruthSource {
  return bindings.SESSION_TRUTH_SOURCE?.trim() === "object" && bindings.ACCOUNT_LIVE ? "object" : "d1";
}

function truthNamespace(bindings: SessionTruthBindings): DurableObjectNamespace<AccountLive> | null {
  const used =
    sessionTruthMode(bindings) !== "off" ||
    sessionTruthSource(bindings) === "object" ||
    activityTruthMode(bindings) === "object";
  return used && bindings.ACCOUNT_LIVE ? bindings.ACCOUNT_LIVE : null;
}

function truthCall<A>(
  operation: () => Promise<A>,
  reason: SessionTruthFailure = "d1",
): Effect.Effect<A, SessionTruthError> {
  return Effect.tryPromise({ try: operation, catch: () => new SessionTruthError({ reason }) });
}

function objectCall<A>(
  operation: () => Promise<A>,
  limit: Duration.Input = SESSION_TRUTH_CALL_LIMIT,
): Effect.Effect<A, SessionTruthError> {
  return truthCall(operation, "object").pipe(
    Effect.timeoutOrElse({
      duration: limit,
      orElse: () => Effect.fail(new SessionTruthError({ reason: "timeout" })),
    }),
  );
}

function failureCounts(kind: string, reasons: readonly SessionTruthFailure[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const reason of reasons) {
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
    counts.set(`${kind}.${reason}`, (counts.get(`${kind}.${reason}`) ?? 0) + 1);
  }
  return counts;
}

const LATENCY_BUCKETS = [100, 250, 500, 1_000, 2_000] as const;

function latencyBucket(ms: number): string {
  const limit = LATENCY_BUCKETS.find((bucket) => ms < bucket);
  return limit === undefined ? "ge2000" : `lt${limit}`;
}

function readAt(): string {
  const continent = currentRequestContinent();
  return continent !== null && READ_CONTINENTS.has(continent) ? continent : "other";
}

function truthObject(namespace: DurableObjectNamespace<AccountLive>, userId: string) {
  return namespace.get(namespace.idFromName(userId));
}

type ObjectSessionRead = Awaited<ReturnType<ReturnType<typeof truthObject>["sessionTruthRead"]>>;

const objectSessionReads = new WeakMap<
  DurableObjectNamespace<AccountLive>,
  Map<string, { readonly read: Promise<ObjectSessionRead>; readonly startedAt: number }>
>();

function joinedSessionRead(
  namespace: DurableObjectNamespace<AccountLive>,
  userId: string,
  sessionId: string,
  now: number,
): Promise<ObjectSessionRead> {
  let reads = objectSessionReads.get(namespace);
  if (!reads) {
    reads = new Map();
    objectSessionReads.set(namespace, reads);
  }
  const key = JSON.stringify([userId, sessionId]);
  const startedAt = Date.now();
  const current = reads.get(key);
  if (current && startedAt - current.startedAt < SESSION_TRUTH_JOIN_MS) return current.read;
  const read = (async () => await truthObject(namespace, userId).sessionTruthRead(sessionId, now))();
  const entry = { read, startedAt };
  reads.set(key, entry);
  const settled = () => {
    if (reads.get(key) === entry) reads.delete(key);
  };
  read.then(settled, settled);
  return read;
}

function retryDelay(attempts: number): number {
  const base = Math.min(SESSION_TRUTH_RETRY_MAX_MS, SESSION_TRUTH_RETRY_BASE_MS * 2 ** attempts);
  return Math.round(base / 2 + Math.random() * (base / 2));
}

function uniqueUsers(userIds: readonly (string | null | undefined)[]): string[] {
  return [...new Set(userIds.filter((userId): userId is string => typeof userId === "string" && userId !== ""))];
}

function authSnapshotRow(row: AuthSnapshotRow): SessionTruthAuthRow {
  return {
    id: row.id,
    tokenHash: row.token_hash,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    usedAt: row.last_used_at,
    revokedAt: row.revoked_at,
    deviceId: row.device_id,
    deviceName: row.device_name,
    platform: row.platform,
    linkHostId: row.connect_link_host_id,
  };
}

function watchSnapshotRow(row: WatchSnapshotRow): SessionTruthWatchRow {
  return {
    id: row.watch_session_id,
    tokenHash: row.token_hash,
    parentHash: row.auth_session_hash,
    publicKey: row.public_key,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
  };
}

const readSnapshot = Effect.fn("SessionTruth.readSnapshot")(function* (database: D1Database, userId: string) {
  const readAt = Date.now();
  const primary = primaryD1(database);
  const [user, auth, watch] = yield* truthCall(() =>
    primary.batch<SnapshotRow>([
      primary.prepare(SNAPSHOT_USER_SQL).bind(userId),
      primary.prepare(SNAPSHOT_AUTH_SQL).bind(userId, SESSION_TRUTH_AUTH_LIMIT + 1),
      primary.prepare(SNAPSHOT_WATCH_SQL).bind(userId, SESSION_TRUTH_WATCH_LIMIT + 1),
    ]),
  );
  const authRows = (auth?.results ?? []).filter(isAuthSnapshotRow);
  const watchRows = (watch?.results ?? []).filter(isWatchSnapshotRow);
  const profile = (user?.results ?? []).find(isUserSnapshotRow) ?? null;
  const snapshot: SessionTruthSnapshot = {
    readAt,
    userExists: profile !== null,
    user: profile,
    authComplete: authRows.length <= SESSION_TRUTH_AUTH_LIMIT,
    watchComplete: watchRows.length <= SESSION_TRUTH_WATCH_LIMIT,
    auth: authRows.slice(0, SESSION_TRUTH_AUTH_LIMIT).map(authSnapshotRow),
    watch: watchRows.slice(0, SESSION_TRUTH_WATCH_LIMIT).map(watchSnapshotRow),
  };
  return snapshot;
});

const syncUser = Effect.fn("SessionTruth.syncUser")(function* (
  database: D1Database,
  namespace: DurableObjectNamespace<AccountLive>,
  userId: string,
  limit: Duration.Input,
) {
  const snapshot = yield* readSnapshot(database, userId);
  yield* objectCall(() => truthObject(namespace, userId).sessionTruthSync(snapshot), limit);
  return snapshot.readAt;
});

function addCounts(database: D1Database, now: number, counts: ReadonlyMap<string, number>): Effect.Effect<void> {
  if (counts.size === 0) return Effect.void;
  return truthCall(() =>
    truthCounterStatement(database, "session", truthCounterDay(now), Object.fromEntries(counts)).run(),
  ).pipe(Effect.asVoid, Effect.ignore);
}

function countNow(database: D1Database, now: number, kind: string, count = 1): Effect.Effect<void> {
  return addCounts(database, now, new Map([[kind, count]]));
}

function countFlushMs(bindings: SessionTruthBindings) {
  return truthCounterSink(bindings) ? TRUTH_COUNTER_SEND_MS : SESSION_TRUTH_COUNT_FLUSH_MS;
}

function countLater(bindings: SessionTruthBindings, now: number, kind: string): Effect.Effect<void> {
  pendingCounts.flushedAt ??= now;
  pendingCounts.counts.set(kind, (pendingCounts.counts.get(kind) ?? 0) + 1);
  return now - pendingCounts.flushedAt >= countFlushMs(bindings) ? flushSessionTruthCounts(bindings, now) : Effect.void;
}

function flushSessionTruthCounts(bindings: SessionTruthBindings, now: number): Effect.Effect<void> {
  if (pendingCounts.counts.size === 0) return Effect.void;
  const counts = Object.fromEntries(pendingCounts.counts);
  pendingCounts.counts.clear();
  pendingCounts.flushedAt = now;
  return sendTruthCounts(bindings, bindings.DB, "session", now, counts).pipe(Effect.asVoid);
}

function enqueueUsers(database: D1Database, userIds: readonly string[], now: number): Effect.Effect<void> {
  if (userIds.length === 0) return Effect.void;
  return truthCall(() =>
    database.batch(userIds.map((userId) => database.prepare(OUTBOX_ENQUEUE_SQL).bind(userId, now, now))),
  ).pipe(
    Effect.andThen(countNow(database, now, "sync.queued", userIds.length)),
    Effect.catch(() => countNow(database, now, "sync.lost", userIds.length)),
  );
}

export const syncSessionTruthUsers = Effect.fn("SessionTruth.syncUsers")(function* (
  bindings: SessionTruthBindings,
  userIds: readonly (string | null | undefined)[],
  limit: Duration.Input = SESSION_TRUTH_CALL_LIMIT,
) {
  const namespace = truthNamespace(bindings);
  const users = uniqueUsers(userIds);
  if (!namespace || users.length === 0) return;
  const direct = users.slice(0, SESSION_TRUTH_DIRECT_SYNC_LIMIT);
  const results = yield* Effect.forEach(
    direct,
    (userId) =>
      syncUser(bindings.DB, namespace, userId, limit).pipe(
        Effect.as(null),
        Effect.catch((error) => Effect.succeed({ userId, reason: error.reason })),
      ),
    { concurrency: SESSION_TRUTH_CONCURRENCY },
  );
  const failed = results.filter((result) => result !== null);
  const now = Date.now();
  yield* markStale(
    bindings.DB,
    namespace,
    failed.map((result) => result.userId),
    now,
  );
  yield* addCounts(
    bindings.DB,
    now,
    failureCounts(
      "sync.failed",
      failed.map((result) => result.reason),
    ),
  );
  yield* enqueueUsers(
    bindings.DB,
    [...failed.map((result) => result.userId), ...users.slice(SESSION_TRUTH_DIRECT_SYNC_LIMIT)],
    now,
  );
});

function markStale(
  database: D1Database,
  namespace: DurableObjectNamespace<AccountLive>,
  userIds: readonly string[],
  now: number,
): Effect.Effect<void> {
  if (userIds.length === 0) return Effect.void;
  return Effect.forEach(
    userIds,
    (userId) =>
      objectCall(() => truthObject(namespace, userId).sessionTruthStale(now), SESSION_TRUTH_STALE_CALL_LIMIT).pipe(
        Effect.as(true),
        Effect.orElseSucceed(() => false),
      ),
    { concurrency: SESSION_TRUTH_CONCURRENCY },
  ).pipe(
    Effect.flatMap((marked) => {
      const counts = new Map<string, number>();
      const done = marked.filter(Boolean).length;
      if (done > 0) counts.set("stale.marked", done);
      if (marked.length - done > 0) counts.set("stale.failed", marked.length - done);
      return addCounts(database, now, counts);
    }),
  );
}

function claimRepair(userId: string, now: number): boolean {
  const last = repairs.get(userId);
  if (last !== undefined && now - last < SESSION_TRUTH_REPAIR_GAP_MS) return false;
  if (repairs.size >= SESSION_TRUTH_REPAIRS_KEPT) repairs.clear();
  repairs.set(userId, now);
  return true;
}

function repairWanted(userId: string, createdAt: number | null): boolean {
  const last = objectRepairs.get(userId);
  return last === undefined || createdAt === null || createdAt >= last - SESSION_TRUTH_REPAIR_SKEW_MS;
}

function rememberRepair(userId: string, readAt: number): void {
  if (objectRepairs.size >= SESSION_TRUTH_REPAIRS_KEPT) objectRepairs.clear();
  objectRepairs.set(userId, readAt);
}

type ObjectAnswerRead =
  | { readonly state: "unsynced" | "stale" | "missing" | "invalid" | "uncertain" }
  | { readonly state: "valid"; readonly syncedAt: number };

const REPAIRED_STATES: ReadonlySet<ObjectAnswerRead["state"]> = new Set(["unsynced", "stale", "missing", "uncertain"]);

function objectAnswer<R extends ObjectAnswerRead>(
  bindings: SessionTruthBindings,
  namespace: DurableObjectNamespace<AccountLive>,
  schedule: SessionTruthSchedule,
  input: { userId: string; now: number; createdAt: number | null; changedSince: (at: number) => boolean },
  readObject: () => Promise<R>,
  rereadObject: () => Promise<R> = readObject,
): Effect.Effect<Extract<R, { state: "valid" }> | null, SessionTruthError> {
  const counted = (kind: string) => schedule(countLater(bindings, input.now, `object.${kind}`));
  const isValid = (read: R): read is Extract<R, { state: "valid" }> => read.state === "valid";
  return Effect.gen(function* () {
    const limit = (yield* CheckingLiveCredential) ? LIVE_CREDENTIAL_READ_LIMIT : SESSION_TRUTH_CALL_LIMIT;
    const first = yield* objectCall(readObject, limit);
    if (isValid(first) && !input.changedSince(first.syncedAt)) {
      counted("valid");
      return first;
    }
    const reason = first.state === "valid" ? "changed" : first.state;
    const repair =
      reason === "changed" ||
      (REPAIRED_STATES.has(reason) && (reason !== "missing" || repairWanted(input.userId, input.createdAt)));
    if (!repair) {
      counted(reason);
      return null;
    }
    counted(`repair.${reason}`);
    rememberRepair(input.userId, yield* syncUser(bindings.DB, namespace, input.userId, SESSION_TRUTH_CALL_LIMIT));
    const second = yield* objectCall(rereadObject);
    if (isValid(second)) return second;
    if (second.state === "unsynced" || second.state === "stale") {
      return yield* new SessionTruthError({ reason: "object" });
    }
    counted(`repaired.${second.state}`);
    return null;
  }).pipe(Effect.tapError((error) => Effect.sync(() => counted(`failed.${error.reason}`))));
}

function sameUser(row: ReadCheckRow, user: SessionTruthUser): boolean {
  return (
    row.email === user.email &&
    row.name === user.name &&
    row.avatar_url === user.avatar_url &&
    row.analytics_enabled === user.analytics_enabled &&
    row.chat_color === user.chat_color &&
    row.follow_up_preferences === user.follow_up_preferences
  );
}

function readDifference(row: ReadCheckRow | null, session: SessionTruthValid, now: number): string | null {
  const settled = now - Math.max(SESSION_TRUTH_SETTLE_MS, SESSION_CHANGES_STALE_MS);
  if (!row) return "read.missing";
  if (row.revoked_at !== null) return row.revoked_at <= settled ? "read.revoked" : null;
  if (row.expires_at <= now) return "read.expired";
  if (!sameUser(row, session.user)) return row.updated_at <= settled ? "read.user" : null;
  if ((row.mobile === 1) !== session.mobile) return "read.mobile";
  return null;
}

const settlingIds = Effect.fn("SessionTruth.settlingIds")(function* (
  database: D1Database,
  userId: string,
  now: number,
) {
  const since = now - SESSION_TRUTH_SETTLE_MS;
  const primary = primaryD1(database);
  const [auth, watch] = yield* truthCall(() =>
    primary.batch<{ id: string }>([
      primary.prepare(SETTLING_AUTH_SQL).bind(userId, since, since),
      primary.prepare(SETTLING_WATCH_SQL).bind(userId, since, since, userId),
    ]),
  );
  return [...(auth?.results ?? []), ...(watch?.results ?? [])].map((row) => row.id);
});

function recordCheck(
  bindings: SessionTruthBindings,
  userId: string,
  kind: SessionTruthCheck["kind"],
  result: SessionTruthCheckResult,
  now: number,
): Effect.Effect<void> {
  const database = bindings.DB;
  if (result.state === "unsynced") {
    return countLater(bindings, now, "compare.unsynced").pipe(
      Effect.andThen(syncSessionTruthUsers(bindings, [userId])),
    );
  }
  const differences = new Map<string, number>();
  for (const difference of result.differences) differences.set(`diff.${difference}`, 1);
  return countLater(bindings, now, `compare.${kind}`).pipe(Effect.andThen(addCounts(database, now, differences)));
}

const compareWith = Effect.fn("SessionTruth.compare")(function* (
  bindings: SessionTruthBindings,
  namespace: DurableObjectNamespace<AccountLive>,
  userId: string,
  check: SessionTruthCheck,
  now: number,
) {
  const database = bindings.DB;
  const queued = Date.now();
  const settling = yield* settlingIds(database, userId, now);
  const started = Date.now();
  const stub = truthObject(namespace, userId);
  const result = yield* objectCall(
    async () => await stub.sessionTruthCheck({ check, now, settling }),
    SESSION_TRUTH_CRON_CALL_LIMIT,
  );
  const took = Date.now() - started;
  const pinged = Date.now();
  const ping =
    took > SESSION_TRUTH_SLOW_CALL_MS
      ? yield* Effect.result(objectCall(async () => await stub.sessionTruthPing()))
      : null;
  const pingTook = Date.now() - pinged;
  if (queued - now > SESSION_TRUTH_SLOW_CALL_MS) yield* countLater(bindings, now, "compare.wait.slow");
  if (started - queued > SESSION_TRUTH_SLOW_CALL_MS) yield* countLater(bindings, now, "compare.settle.slow");
  yield* countLater(bindings, now, `compare.ms.${latencyBucket(took)}`);
  if (ping) {
    yield* countLater(bindings, now, "compare.slow");
    yield* countLater(bindings, now, result.ageMs <= took ? "compare.slow.cold" : "compare.slow.warm");
    const pingBucket = Result.isSuccess(ping) ? latencyBucket(pingTook) : "failed";
    yield* countLater(bindings, now, `compare.slow.ping.${pingBucket}`);
  }
  yield* recordCheck(bindings, userId, check.kind, result, now);
});

function quietly(bindings: SessionTruthBindings, work: Effect.Effect<void, SessionTruthError>): Effect.Effect<void> {
  return work.pipe(
    Effect.catch((error) => addCounts(bindings.DB, Date.now(), failureCounts("compare.failed", [error.reason]))),
  );
}

interface CachedSessionAnswer {
  readonly userId: string;
  readonly session: SessionTruthValid;
}

function cachedSessionAnswer(
  answers: TruthLocalCache,
  { userId, sessionId, now, changedSince }: SessionTruthReadInput,
): Effect.Effect<SessionTruthValid | null> {
  return answers.lookup<CachedSessionAnswer>(`session:${sessionId}`, now, [`user:${userId}`]).pipe(
    Effect.map((cached) => {
      const session = cached?.userId === userId ? cached.session : null;
      if (!session || session.expiresAt <= now || session.usedAt <= now - SESSION_IDLE_TIMEOUT_MS) return null;
      return changedSince(session.syncedAt) ? null : session;
    }),
  );
}

function claimActivityUse(key: string, now: number): boolean {
  const day = Math.floor(now / ACTIVITY_DAY_MS);
  if (activityUses.get(key) === day) return false;
  if (activityUses.size >= ACTIVITY_USES_KEPT) activityUses.clear();
  activityUses.set(key, day);
  return true;
}

export function sessionActivity(
  bindings: SessionTruthBindings,
  schedule: SessionTruthSchedule,
): SessionActivity | null {
  const namespace = truthNamespace(bindings);
  if (!namespace || activityTruthMode(bindings) !== "object") return null;
  return ({ kind, userId, sessionId, lastUsedAt, now }) => {
    if (lastUsedAt !== null && !laterUtcDay(lastUsedAt, now)) return;
    const key = `${kind}:${sessionId}`;
    if (!claimActivityUse(key, now)) return;
    const use = objectCall(() => truthObject(namespace, userId).sessionTruthUse(kind, sessionId, now));
    const forget = Effect.sync(() => {
      activityUses.delete(key);
    });
    schedule(
      use.pipe(
        Effect.flatMap((touch) => {
          if (touch !== "missing" && touch !== "unsynced") return Effect.void;
          if (!claimRepair(userId, now)) return touch === "unsynced" ? forget : Effect.void;
          return syncSessionTruthUsers(bindings, [userId]).pipe(
            Effect.andThen(use),
            Effect.flatMap((after) => (after === "missing" || after === "unsynced" ? forget : Effect.void)),
          );
        }),
        Effect.catch(() => forget),
      ),
    );
  };
}

export function sessionTruth(
  bindings: SessionTruthBindings,
  schedule: SessionTruthSchedule,
  clock: () => number = Date.now,
): SessionTruth | null {
  const namespace = truthNamespace(bindings);
  if (!namespace) return null;
  const mode = sessionTruthMode(bindings);
  const compare = mode === "compare" || mode === "read";
  const sample = positiveSetting(bindings.SESSION_TRUTH_COMPARE_SAMPLE, DEFAULT_COMPARE_SAMPLE);
  const sampled = () => compare && Math.random() * sample < 1;
  const database = bindings.DB;
  const answers = mode === "read" ? truthLocalCache(bindings) : null;
  const readWaitMs = positiveSetting(bindings.SESSION_TRUTH_READ_WAIT_MS, DEFAULT_READ_WAIT_MS);
  const farReadWaitMs = positiveSetting(bindings.SESSION_TRUTH_FAR_READ_WAIT_MS, DEFAULT_FAR_READ_WAIT_MS);
  const askObject = ({ userId, sessionId, now, changedSince }: SessionTruthReadInput) =>
    objectCall<SessionTruthRead>(async () => {
      const at = readAt();
      const started = Date.now();
      const { ageMs, ...answer } = await joinedSessionRead(namespace, userId, sessionId, now);
      const took = Date.now() - started;
      schedule(countLater(bindings, now, `read.ms.${at}.${latencyBucket(took)}`));
      if (ageMs <= took) schedule(countLater(bindings, now, `read.cold.${at}`));
      return answer;
    }).pipe(
      Effect.map((result): SessionTruthValid | null => {
        if (result.state === "valid" && !changedSince(result.syncedAt)) {
          schedule(countLater(bindings, now, "read.valid"));
          if (answers)
            schedule(answers.store<CachedSessionAnswer>(`session:${sessionId}`, { userId, session: result }, now));
          return result;
        }
        const reason = result.state === "valid" ? "changed" : result.state;
        if ((reason === "unsynced" || reason === "stale" || reason === "changed") && claimRepair(userId, now)) {
          schedule(syncSessionTruthUsers(bindings, [userId]));
        }
        schedule(countLater(bindings, now, `read.fallback.${reason}`));
        return null;
      }),
      Effect.catch((error) =>
        Effect.sync(() => {
          schedule(countLater(bindings, now, `read.failed.${error.reason}`));
          return null;
        }),
      ),
    );
  const source = sessionTruthSource(bindings);
  const copyLastUse = (userId: string, sessionId: string, now: number) =>
    truthCall(() =>
      primaryD1(database)
        .prepare(LAST_USE_COPY_SQL)
        .bind(now, sessionId, userId, now - SESSION_ACTIVITY_UPDATE_INTERVAL_MS)
        .run(),
    ).pipe(Effect.asVoid, Effect.ignore);
  const read = (input: SessionTruthReadInput) =>
    answers
      ? Effect.suspend(() => {
          const started = Date.now();
          return cachedSessionAnswer(answers, input).pipe(
            Effect.flatMap((cached) => {
              schedule(countLater(bindings, input.now, cached ? "cache.hit" : "cache.miss"));
              schedule(countLater(bindings, input.now, `cache.ms.${latencyBucket(Date.now() - started)}`));
              return cached ? Effect.succeed(cached) : askObject(input);
            }),
          );
        })
      : askObject(input);
  return {
    source,
    activity: sessionActivity(bindings, schedule),
    read: mode === "read" || source === "object" ? read : null,
    answer: ({ userId, sessionId, now, changedSince, createdAt, shared }) => {
      const ownRead = async () => await truthObject(namespace, userId).sessionTruthRead(sessionId, now);
      return objectAnswer(
        bindings,
        namespace,
        schedule,
        { userId, now, createdAt, changedSince },
        shared ? () => joinedSessionRead(namespace, userId, sessionId, now) : ownRead,
        ownRead,
      );
    },
    watch: ({ userId, tokenHash, now, createdAt }) =>
      objectAnswer(
        bindings,
        namespace,
        schedule,
        { userId, now, createdAt, changedSince: () => false },
        async () => await truthObject(namespace, userId).sessionTruthWatchRead(tokenHash, now),
      ),
    changedNow: (userIds, now) => {
      const users = uniqueUsers(userIds);
      if (users.length === 0) return Effect.void;
      const keys = users.map((id): TruthAnswerKey => `user:${id}`);
      const purge = (at: number) => (answers ? answers.purge(keys, at) : Effect.void);
      const sync = syncSessionTruthUsers(bindings, users).pipe(Effect.ensuring(Effect.suspend(() => purge(clock()))));
      if (source === "object") return purge(now).pipe(Effect.andThen(sync));
      schedule(purge(now));
      schedule(sync);
      return Effect.void;
    },
    readWait: () => {
      const at = readAt();
      return FAR_CONTINENTS.has(at) ? { ms: farReadWaitMs, far: true, at } : { ms: readWaitMs, far: false, at };
    },
    count: (kind, now) => schedule(countLater(bindings, now, kind)),
    verifyRead: ({ sessionId, now, session }) => {
      if (!sampled()) return;
      schedule(
        truthCall(() =>
          primaryD1(database).prepare(READ_CHECK_SQL).bind(sessionId, session.user.id).first<ReadCheckRow>(),
        ).pipe(
          Effect.flatMap((row) => {
            const difference = readDifference(row, session, now);
            return difference === null
              ? countLater(bindings, now, "read.verified")
              : countLater(bindings, now, "read.verified").pipe(
                  Effect.andThen(countNow(database, now, `diff.${difference}`)),
                );
          }),
          Effect.catch((error) => addCounts(database, Date.now(), failureCounts("compare.failed", [error.reason]))),
        ),
      );
    },
    forget: (sessionIds, now) =>
      answers && sessionIds.length > 0
        ? answers.purge(
            sessionIds.map((id): TruthAnswerKey => `session:${id}`),
            now,
          )
        : Effect.void,
    touched: ({ userId, sessionId, lastUsedAt, now }) => {
      if (!laterUtcDay(lastUsedAt, now)) return;
      schedule(
        objectCall(() => truthObject(namespace, userId).sessionTruthTouch(sessionId, now)).pipe(
          Effect.flatMap((touch) => {
            if (touch === "missing" || touch === "unsynced") return syncSessionTruthUsers(bindings, [userId]);
            return touch === "updated" && source === "object" ? copyLastUse(userId, sessionId, now) : Effect.void;
          }),
          Effect.catch(() => syncSessionTruthUsers(bindings, [userId])),
        ),
      );
    },
    compareAuth: ({ locator, now, found }) => {
      if (!sampled()) return;
      schedule(
        quietly(
          bindings,
          Effect.gen(function* () {
            const target = found
              ? { id: found.sessionId, user_id: found.userId }
              : yield* truthCall(() =>
                  primaryD1(database)
                    .prepare("tokenHash" in locator ? AUTH_BY_TOKEN_SQL : AUTH_BY_ID_SQL)
                    .bind("tokenHash" in locator ? locator.tokenHash : locator.sessionId)
                    .first<{ id: string; user_id: string }>(),
                );
            if (!target) return;
            yield* compareWith(
              bindings,
              namespace,
              target.user_id,
              { kind: "auth", id: target.id, valid: found !== null, mobile: found?.mobile ?? false },
              now,
            );
          }),
        ),
      );
    },
    compareWatch: ({ tokenHash, now, found }) => {
      if (!sampled()) return;
      schedule(
        quietly(
          bindings,
          Effect.gen(function* () {
            const target = found
              ? { id: found.watchSessionId, user_id: found.userId }
              : yield* truthCall(() =>
                  primaryD1(database)
                    .prepare(WATCH_BY_TOKEN_SQL)
                    .bind(tokenHash)
                    .first<{ id: string; user_id: string }>(),
                );
            if (!target) return;
            yield* compareWith(
              bindings,
              namespace,
              target.user_id,
              { kind: "watch", id: target.id, valid: found !== null },
              now,
            );
          }),
        ),
      );
    },
    compareList: ({ userId, scope, now, sessions }) => {
      if (!sampled()) return;
      schedule(quietly(bindings, compareWith(bindings, namespace, userId, { kind: "list", scope, sessions }, now)));
    },
  };
}

const deliverSessionTruthOutbox = Effect.fn("SessionTruth.deliverOutbox")(function* (
  bindings: SessionTruthBindings,
  now: number,
) {
  const namespace = truthNamespace(bindings);
  if (!namespace) return;
  const database = bindings.DB;
  yield* flushSessionTruthCounts(bindings, now);
  const due = yield* truthCall(() =>
    database.prepare(OUTBOX_DUE_SQL).bind(now, SESSION_TRUTH_OUTBOX_BATCH).all<{ user_id: string; attempts: number }>(),
  ).pipe(Effect.map((result) => result.results));
  if (due.length === 0) return;
  const outcomes = yield* Effect.forEach(
    due,
    (row) =>
      syncUser(database, namespace, row.user_id, SESSION_TRUTH_CRON_CALL_LIMIT).pipe(
        Effect.map((readAt) => ({ row, readAt, failure: null })),
        Effect.catch((error) => Effect.succeed({ row, readAt: now, failure: error.reason })),
      ),
    { concurrency: SESSION_TRUTH_CONCURRENCY },
  );
  const statements: D1PreparedStatement[] = [];
  const failures: SessionTruthFailure[] = [];
  let stuck = 0;
  for (const { row, readAt, failure } of outcomes) {
    if (failure === null) {
      statements.push(database.prepare(OUTBOX_DONE_SQL).bind(row.user_id, readAt));
      continue;
    }
    failures.push(failure);
    const attempts = row.attempts + 1;
    if (attempts >= SESSION_TRUTH_OUTBOX_TRIES) stuck += 1;
    statements.push(
      database.prepare(OUTBOX_RETRY_SQL).bind(attempts, now + retryDelay(row.attempts), row.user_id, readAt),
    );
  }
  yield* truthCall(() => database.batch(statements));
  yield* markStale(
    database,
    namespace,
    outcomes.flatMap(({ row, failure }) => (failure === null ? [] : [row.user_id])),
    now,
  );
  const counts = failureCounts("outbox.retry", failures);
  const delivered = outcomes.length - failures.length;
  if (delivered > 0) counts.set("outbox.delivered", delivered);
  if (failures.length - stuck > 0) counts.set("outbox.retried", failures.length - stuck);
  if (stuck > 0) counts.set("outbox.stuck", stuck);
  yield* addCounts(database, now, counts);
});

const readProgress = Effect.fn("SessionTruth.readProgress")(function* (database: D1Database, name: string) {
  return yield* truthCall(() => database.prepare(PROGRESS_SQL).bind(name).first<ProgressRow>());
});

function saveProgress(
  database: D1Database,
  name: string,
  progress: ProgressRow,
  now: number,
): Effect.Effect<void, SessionTruthError> {
  return truthCall(() =>
    database
      .prepare(SAVE_PROGRESS_SQL)
      .bind(name, progress.cursor, progress.started_at, progress.completed_at, now)
      .run(),
  ).pipe(Effect.asVoid);
}

const syncChangedUsersOnce = Effect.fn("SessionTruth.syncChangedUsersOnce")(function* (
  bindings: SessionTruthBindings,
  progress: ProgressRow,
  now: number,
) {
  const database = bindings.DB;
  const changes = yield* truthCall(() =>
    database
      .prepare(USER_CHANGES_SQL)
      .bind(Number(progress.cursor), SESSION_TRUTH_USER_CHANGES_BATCH)
      .all<{ id: number; kind: string; subject_id: string }>(),
  ).pipe(Effect.map((result) => result.results));
  const last = changes.at(-1);
  if (!last) return null;
  const sessions = [...new Set(changes.flatMap((change) => (change.kind === "session" ? [change.subject_id] : [])))];
  const owners =
    sessions.length === 0
      ? []
      : yield* truthCall(() =>
          primaryD1(database)
            .prepare(`SELECT user_id FROM auth_sessions WHERE id IN (${sessions.map(() => "?").join(", ")})`)
            .bind(...sessions)
            .all<{ user_id: string }>(),
        ).pipe(Effect.map((result) => result.results.map((row) => row.user_id)));
  yield* syncSessionTruthUsers(
    bindings,
    [...changes.flatMap((change) => (change.kind === "user" ? [change.subject_id] : [])), ...owners],
    SESSION_TRUTH_CRON_CALL_LIMIT,
  );
  const next = { ...progress, cursor: String(last.id) };
  yield* saveProgress(database, "users", next, now);
  return changes.length < SESSION_TRUTH_USER_CHANGES_BATCH ? null : next;
});

const syncChangedSessionTruthUsers = Effect.fn("SessionTruth.syncChangedUsers")(function* (
  bindings: SessionTruthBindings,
  now: number,
) {
  if (!truthNamespace(bindings)) return;
  const database = bindings.DB;
  let progress = yield* readProgress(database, "users");
  if (!progress) {
    const last = yield* truthCall(() => database.prepare(LAST_USER_CHANGE_SQL).first<{ id: number }>());
    yield* saveProgress(database, "users", { cursor: String(last?.id ?? 0), started_at: now, completed_at: null }, now);
    return;
  }
  for (let round = 0; progress && round < SESSION_TRUTH_USER_CHANGES_ROUNDS; round += 1) {
    progress = yield* syncChangedUsersOnce(bindings, progress, now);
  }
});

const sweepSessionTruth = Effect.fn("SessionTruth.sweep")(function* (bindings: SessionTruthBindings, now: number) {
  if (!truthNamespace(bindings)) return;
  const database = bindings.DB;
  const stored = yield* readProgress(database, "sweep");
  if (stored?.completed_at != null && now - stored.started_at < SESSION_TRUTH_SWEEP_RESTART_MS) return;
  const progress: ProgressRow =
    stored && stored.completed_at === null ? stored : { cursor: "", started_at: now, completed_at: null };
  const limit = positiveSetting(bindings.SESSION_TRUTH_SWEEP_USERS, DEFAULT_SWEEP_USERS);
  const users = yield* truthCall(() =>
    primaryD1(database).prepare(SWEEP_USERS_SQL).bind(progress.cursor, limit).all<{ user_id: string }>(),
  ).pipe(Effect.map((result) => result.results.map((row) => row.user_id)));
  const last = users.at(-1);
  yield* saveProgress(
    database,
    "sweep",
    users.length < limit
      ? { cursor: "", started_at: progress.started_at, completed_at: now }
      : { cursor: last ?? progress.cursor, started_at: progress.started_at, completed_at: null },
    now,
  );
  yield* syncSessionTruthUsers(bindings, users, SESSION_TRUTH_CRON_CALL_LIMIT);
});

export function tickSessionTruthMinute(bindings: SessionTruthBindings, now: number): Effect.Effect<void> {
  return Effect.all(
    [
      deliverSessionTruthOutbox(bindings, now).pipe(Effect.catch(() => countNow(bindings.DB, now, "outbox.failed"))),
      syncChangedSessionTruthUsers(bindings, now).pipe(Effect.catch(() => countNow(bindings.DB, now, "users.failed"))),
    ],
    { discard: true },
  );
}

const fillDirectory = Effect.fn("SessionTruth.fillDirectory")(function* (
  bindings: SessionTruthBindings,
  kind: SessionTokenKind,
  now: number,
) {
  if (!truthNamespace(bindings) || bindings.SESSION_DIRECTORY_FILL?.trim() !== "on") return;
  const database = bindings.DB;
  const name = `directory-${kind}`;
  const stored = yield* readProgress(database, name);
  if (stored?.completed_at != null && now - stored.started_at < SESSION_TRUTH_SWEEP_RESTART_MS) return;
  const progress: ProgressRow =
    stored && stored.completed_at === null ? stored : { cursor: "", started_at: now, completed_at: null };
  const fill = yield* fillSessionDirectory(database, kind, progress.cursor).pipe(
    Effect.mapError(() => new SessionTruthError({ reason: "d1" })),
  );
  yield* saveProgress(
    database,
    name,
    fill.cursor === null
      ? { cursor: "", started_at: progress.started_at, completed_at: now }
      : { ...progress, cursor: fill.cursor },
    now,
  );
  const counts = new Map<string, number>();
  if (fill.filled > 0) counts.set(`directory.${kind}.filled`, fill.filled);
  if (fill.cursor === null) counts.set(`directory.${kind}.walked`, 1);
  yield* addCounts(database, now, counts);
});

export function tickSessionTruthSweep(bindings: SessionTruthBindings, now: number): Effect.Effect<void> {
  return Effect.all(
    [
      sweepSessionTruth(bindings, now).pipe(Effect.catch(() => countNow(bindings.DB, now, "sweep.failed"))),
      ...DIRECTORY_KINDS.map((kind) =>
        fillDirectory(bindings, kind, now).pipe(Effect.catch(() => countNow(bindings.DB, now, "directory.failed"))),
      ),
    ],
    { discard: true },
  );
}

export function sessionTruthPruneUsers(
  bindings: Pick<
    SessionTruthBindings,
    "SESSION_TRUTH_MODE" | "SESSION_TRUTH_SOURCE" | "ACTIVITY_TRUTH_MODE" | "ACCOUNT_LIVE"
  >,
): boolean {
  return (
    sessionTruthMode(bindings) !== "off" ||
    sessionTruthSource(bindings) === "object" ||
    activityTruthMode(bindings) === "object"
  );
}
