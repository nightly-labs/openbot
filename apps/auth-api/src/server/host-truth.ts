import { type Duration, Effect, Option, Schema } from "effect";
import { type HostD1ModeBindings, hostD1WriteTruth } from "./host-d1";
import type { HostState } from "./host-state-object";
import type {
  HostTruthAnswer,
  HostTruthApplied,
  HostTruthExpected,
  HostTruthHost,
  HostTruthMembership,
  HostTruthSession,
  HostTruthSessionAnswer,
  HostTruthSnapshot,
} from "./host-truth-object";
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

type HostTruthMode = "shadow" | "compare" | "read";

export const HOST_TRUTH_RETRY_TARGETS = JSON.stringify(["host-truth:"]);
const HOST_TRUTH_MAX_ATTEMPTS = 8;
const HOST_TRUTH_RETRY_MS = 30_000;
const HOST_TRUTH_RETRY_CAP_MS = 60 * 60_000;
const HOST_TRUTH_RETRY_JITTER_MS = 15_000;
const HOST_TRUTH_CONCURRENCY = 6;
const HOST_TRUTH_BACKGROUND_CALL_LIMIT = "5 seconds";
const HOST_TRUTH_INLINE_CALL_LIMIT = "1 second";
const HOST_TRUTH_STALE_CALL_LIMIT = "1 second";
const HOST_TRUTH_COUNT_FLUSH_MS = 60_000;
const HOST_TRUTH_REPAIR_GAP_MS = 60_000;
const HOST_TRUTH_REPAIRS_KEPT = 1_000;
const DEFAULT_READ_WAIT_MS = 150;
const MAX_READ_WAIT_MS = 5_000;
const HOST_TRUTH_READ_HOSTS = 50;
const HOST_TRUTH_FRESH_MS = 60_000;
const HOST_TRUTH_RETRY_BATCH = 50;
const DEFAULT_SAMPLE = 100;
const DEFAULT_SWEEP = 50;
const MAX_SWEEP = 200;
const HOST_TRUTH_SYNC_ROUNDS = 3;
const HOST_TRUTH_SYNC_ROUND_BUDGET_MS = 10_000;
const HOST_TRUTH_LANE_STALE_MS = 30_000;
const DEFAULT_SYNC_LIMIT_MS = 20_000;
const MAX_SYNC_LIMIT_MS = 25_000;

export interface HostTruthBindings extends TruthCounterBindings, TruthLocalCacheBindings, HostD1ModeBindings {
  readonly DB: D1Database;
  readonly HOST_STATE?: DurableObjectNamespace<HostState> | undefined;
  readonly HOST_TRUTH_MODE?: string | undefined;
  readonly HOST_TRUTH_SAMPLE?: string | undefined;
  readonly HOST_TRUTH_SWEEP?: string | undefined;
  readonly HOST_TRUTH_READ_WAIT_MS?: string | undefined;
  readonly HOST_TRUTH_SYNC_LIMIT_MS?: string | undefined;
}

export type HostTruthPlace = "start-session" | "session-ticket" | "host-ticket" | "route-host" | "host-read";

interface HostTruthLookup {
  readonly host: HostTruthHost | null;
  readonly background: Effect.Effect<void>;
}

export interface HostTruthStore {
  readonly mode: HostTruthMode;
  sync(hostIds: readonly string[], now: number, inline?: boolean): Effect.Effect<void>;
  compare(hostId: string, place: HostTruthPlace, expected: HostTruthExpected, now: number): Effect.Effect<void>;
  readHost(hostId: string, now: number): Effect.Effect<HostTruthLookup>;
  forget(hostIds: readonly string[], now: number): Effect.Effect<void>;
  acceptedCredential(hostId: string, tokenHash: string, now: number): Effect.Effect<number | null>;
  keepCredential(hostId: string, tokenHash: string, checkedAt: number): Effect.Effect<void>;
  cachedSession(hostId: string, sessionId: string, now: number): Effect.Effect<HostTruthValidSession | null>;
  keepSession(hostId: string, sessionId: string, answer: HostTruthValidSession, cachedAt: number): Effect.Effect<void>;
}

export type HostTruthValidSession = Extract<HostTruthSessionAnswer, { readonly state: "valid" }>;

interface HostTruthTarget {
  readonly database: D1Database;
  readonly hosts: D1Database | null;
  readonly namespace: DurableObjectNamespace<HostState>;
  readonly counters: TruthCounterBindings;
  readonly syncLimitMs: number;
}

type HostRow = HostTruthHost & { kind: "host"; host_id: string; updated_at: number };
type MembershipRow = HostTruthMembership & { kind: "membership"; host_id: string };
type SessionRow = HostTruthSession & { kind: "session"; host_id: string };
type TruthRow = HostRow | MembershipRow | SessionRow;

function isHostRow(row: TruthRow): row is HostRow {
  return row.kind === "host";
}

function isMembershipRow(row: TruthRow): row is MembershipRow {
  return row.kind === "membership";
}

function isSessionRow(row: TruthRow): row is SessionRow {
  return row.kind === "session";
}

interface HostSync {
  readonly hostId: string;
  readonly applied: HostTruthApplied | null;
  readonly changedAt: number | null;
}

interface HostTruthRead {
  readonly snapshot: HostTruthSnapshot;
  readonly changedAt: number | null;
}

const READ_TRUTH = `WITH ids(host_id) AS (SELECT value FROM json_each(?))
SELECT 'host' AS kind, host_id, owner_user_id, auth_epoch, machine_token_hash, device_public_key, signal_home,
  updated_at, NULL AS membership_id, NULL AS user_id, NULL AS role, NULL AS status,
  NULL AS session_id, NULL AS auth_session_hash, NULL AS expires_at
FROM remote_hosts WHERE host_id IN (SELECT host_id FROM ids)
UNION ALL
SELECT 'membership', host_id, NULL, NULL, NULL, NULL, NULL, NULL, membership_id, user_id, role, status, NULL, NULL, NULL
FROM remote_memberships WHERE host_id IN (SELECT host_id FROM ids)
UNION ALL
SELECT 'session', host_id, NULL, NULL, NULL, NULL, NULL, NULL, membership_id, user_id, NULL, NULL,
  session_id, auth_session_hash, expires_at
FROM remote_sessions WHERE host_id IN (SELECT host_id FROM ids) AND ended_at IS NULL`;

const QUEUE_SYNC = `INSERT INTO remote_auth_events(event_id, payload, created_at, attempts, next_attempt_at, pending_targets)
SELECT lower(hex(randomblob(16))), json_object('type', 'host-truth-sync', 'hostId', value), ?, 0, ?, ?
FROM json_each(?)`;

const CLAIM_SYNCS = `UPDATE remote_auth_events SET attempts = attempts + 1,
  next_attempt_at = ? + min(?, ? << min(attempts, 6)) + abs(random() % ?)
WHERE event_id IN (
  SELECT event_id FROM remote_auth_events
   WHERE next_attempt_at <= ? AND pending_targets = ? ORDER BY created_at LIMIT ?
)
RETURNING event_id, payload, attempts`;

const SWEEP_CURSOR = "SELECT cursor FROM host_truth_sweep WHERE slot = 1";

const SWEEP_HOSTS = "SELECT host_id FROM remote_hosts WHERE host_id > ? ORDER BY host_id LIMIT ?";

const VERIFY_HOST =
  "SELECT owner_user_id, auth_epoch, machine_token_hash, device_public_key, signal_home FROM remote_hosts WHERE host_id = ?";

const STORE_SWEEP = `INSERT INTO host_truth_sweep(slot, cursor, passes, updated_at) VALUES (1, ?, ?, ?)
ON CONFLICT(slot) DO UPDATE SET cursor = excluded.cursor, passes = host_truth_sweep.passes + excluded.passes,
  updated_at = excluded.updated_at`;

const decodeSyncEvent = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Struct({ type: Schema.Literal("host-truth-sync"), hostId: Schema.String })),
);

const decodeSessionEnded = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Struct({ type: Schema.Literal("remote-session-ended"), hostId: Schema.String })),
);

const pendingCounts: { readonly counts: Map<string, number>; flushedAt: number | null } = {
  counts: new Map<string, number>(),
  flushedAt: null,
};

const repairs = new Map<string, number>();

function truthMode(value: string | undefined): HostTruthMode | null {
  const mode = value?.trim();
  return mode === "shadow" || mode === "compare" || mode === "read" ? mode : null;
}

function positive(value: string | undefined, fallback: number, limit: number): number {
  const parsed = Number.parseInt(value?.trim() ?? "", 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? Math.min(parsed, limit) : fallback;
}

function truthTarget(bindings: HostTruthBindings, database: D1Database = bindings.DB): HostTruthTarget | null {
  if (!truthMode(bindings.HOST_TRUTH_MODE) || !bindings.HOST_STATE) return null;
  return {
    database,
    hosts: hostD1WriteTruth(bindings),
    namespace: bindings.HOST_STATE,
    counters: bindings,
    syncLimitMs: positive(bindings.HOST_TRUTH_SYNC_LIMIT_MS, DEFAULT_SYNC_LIMIT_MS, MAX_SYNC_LIMIT_MS),
  };
}

function attempt<A>(call: () => Promise<A>): Effect.Effect<A | null> {
  return Effect.tryPromise(call).pipe(Effect.catch(() => Effect.succeed(null)));
}

function tally(kinds: readonly string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const kind of kinds) counts[kind] = (counts[kind] ?? 0) + 1;
  return counts;
}

function countStatement(database: D1Database, now: number, counts: Record<string, number>): D1PreparedStatement[] {
  return Object.keys(counts).length === 0
    ? []
    : [truthCounterStatement(database, "host", truthCounterDay(now), counts)];
}

function queueStatement(database: D1Database, hostIds: readonly string[], now: number): D1PreparedStatement {
  return database
    .prepare(QUEUE_SYNC)
    .bind(now, now + HOST_TRUTH_RETRY_MS, HOST_TRUTH_RETRY_TARGETS, JSON.stringify(hostIds));
}

function chunks<A>(values: readonly A[], size: number): A[][] {
  const result: A[][] = [];
  for (let index = 0; index < values.length; index += size) result.push(values.slice(index, index + size));
  return result;
}

function grouped<Row extends { host_id: string }, Value>(
  rows: readonly Row[],
  pick: (row: Row) => Value,
): Map<string, Value[]> {
  const byHost = new Map<string, Value[]>();
  for (const row of rows) byHost.set(row.host_id, [...(byHost.get(row.host_id) ?? []), pick(row)]);
  return byHost;
}

function hostRowsOf(target: HostTruthTarget): D1Database {
  return target.hosts ?? target.database;
}

const readSnapshots = Effect.fn("HostTruth.readSnapshots")(function* (target: HostTruthTarget, hostIds: string[]) {
  return yield* attempt(async () => {
    const readAt = Date.now();
    const session = hostRowsOf(target).withSession("first-primary");
    const { results: rows } = await session.prepare(READ_TRUTH).bind(JSON.stringify(hostIds)).all<TruthRow>();
    const bookmark = session.getBookmark();
    if (!bookmark) return null;
    const hostRows = new Map(rows.filter(isHostRow).map((row) => [row.host_id, row]));
    const membershipRows = grouped(rows.filter(isMembershipRow), (row) => ({
      membership_id: row.membership_id,
      user_id: row.user_id,
      role: row.role,
      status: row.status,
    }));
    const sessionRows = grouped(rows.filter(isSessionRow), (row) => ({
      session_id: row.session_id,
      user_id: row.user_id,
      membership_id: row.membership_id,
      auth_session_hash: row.auth_session_hash,
      expires_at: row.expires_at,
    }));
    return new Map(
      hostIds.map((hostId): [string, HostTruthRead] => {
        const host = hostRows.get(hostId);
        return [
          hostId,
          {
            changedAt: host?.updated_at ?? null,
            snapshot: {
              bookmark,
              ...(target.hosts ? { database: "host" as const } : {}),
              read_at: readAt,
              host: host
                ? {
                    owner_user_id: host.owner_user_id,
                    auth_epoch: host.auth_epoch,
                    machine_token_hash: host.machine_token_hash,
                    device_public_key: host.device_public_key,
                    signal_home: host.signal_home,
                  }
                : null,
              memberships: membershipRows.get(hostId) ?? [],
              sessions: sessionRows.get(hostId) ?? [],
            },
          },
        ];
      }),
    );
  });
});

function truthStub(target: HostTruthTarget, hostId: string) {
  return target.namespace.get(target.namespace.idFromName(hostId));
}

const syncHosts = Effect.fn("HostTruth.syncHosts")(function* (
  target: HostTruthTarget,
  hostIds: readonly string[],
  callLimit: Duration.Input,
) {
  const unique = [...new Set(hostIds)];
  const results = yield* Effect.forEach(
    chunks(unique, HOST_TRUTH_READ_HOSTS),
    (group) =>
      Effect.gen(function* () {
        const snapshots = yield* readSnapshots(target, group);
        if (!snapshots) return group.map((hostId): HostSync => ({ hostId, applied: null, changedAt: null }));
        return yield* Effect.forEach(
          group,
          (hostId) => {
            const read = snapshots.get(hostId);
            return attempt(async () => (read ? truthStub(target, hostId).syncTruth(read.snapshot) : null)).pipe(
              Effect.timeout(callLimit),
              Effect.catch(() => Effect.succeed(null)),
              Effect.map((applied): HostSync => ({ hostId, applied, changedAt: read?.changedAt ?? null })),
            );
          },
          { concurrency: HOST_TRUTH_CONCURRENCY },
        );
      }),
    { concurrency: 1 },
  );
  return results.flat();
});

const queueFailed = Effect.fn("HostTruth.queue")(function* (
  target: HostTruthTarget,
  failed: readonly string[],
  now: number,
  counts: Record<string, number>,
) {
  const queued = yield* attempt(() =>
    target.database.batch([
      queueStatement(target.database, failed, now),
      ...countStatement(target.database, now, { ...counts, "sync.failed": failed.length }),
    ]),
  );
  if (!queued) console.error("Host truth sync could not be queued.");
});

const markStale = Effect.fn("HostTruth.markStale")(function* (target: HostTruthTarget, hostIds: readonly string[]) {
  const marked = yield* Effect.forEach(
    hostIds,
    (hostId) =>
      attempt(async () => {
        await truthStub(target, hostId).markTruthStale(Date.now());
        return true;
      }).pipe(
        Effect.timeout(HOST_TRUTH_STALE_CALL_LIMIT),
        Effect.catch(() => Effect.succeed(null)),
      ),
    { concurrency: HOST_TRUTH_CONCURRENCY },
  );
  const done = marked.filter((result) => result === true).length;
  const counts: Record<string, number> = {};
  if (done > 0) counts["mark.set"] = done;
  if (hostIds.length - done > 0) counts["mark.failed"] = hostIds.length - done;
  return counts;
});

const queueDeferred = Effect.fn("HostTruth.queueDeferred")(function* (
  target: HostTruthTarget,
  deferred: readonly string[],
  now: number,
  kind: "sync.deferred" | "sync.timeout",
) {
  const queued = yield* attempt(() =>
    target.database.batch([
      queueStatement(target.database, deferred, now),
      ...countStatement(target.database, now, { [kind]: deferred.length }),
    ]),
  );
  if (!queued) console.error("Host truth sync could not be queued.");
});

const syncAndQueue = Effect.fn("HostTruth.sync")(function* (
  target: HostTruthTarget,
  hostIds: readonly string[],
  now: number,
  callLimit: Duration.Input = HOST_TRUTH_BACKGROUND_CALL_LIMIT,
) {
  if (hostIds.length === 0) return;
  const synced = yield* syncHosts(target, hostIds, callLimit);
  const refused = synced.filter((result) => (result.applied?.refused ?? []).length > 0);
  const again =
    refused.length === 0
      ? []
      : yield* syncHosts(
          target,
          refused.map((result) => result.hostId),
          callLimit,
        );
  const counts = tally([
    ...refused.flatMap((result) => (result.applied?.refused ?? []).map((field) => `refused.${field}`)),
    ...again.flatMap((result) => (result.applied?.refused ?? []).map((field) => `misordered.${field}`)),
  ]);
  const failed = synced.filter((result) => result.applied === null).map((result) => result.hostId);
  if (failed.length === 0) return yield* countKinds(target.database, now, counts);
  const marks = yield* markStale(target, failed);
  yield* queueFailed(target, failed, now, { ...counts, ...marks });
});

interface SyncLane {
  runningSince: number | null;
  readonly waiting: Set<string>;
}

const syncLanes = new WeakMap<DurableObjectNamespace<HostState>, SyncLane>();

function syncLane(namespace: DurableObjectNamespace<HostState>): SyncLane {
  const known = syncLanes.get(namespace);
  if (known) return known;
  const lane: SyncLane = { runningSince: null, waiting: new Set() };
  syncLanes.set(namespace, lane);
  return lane;
}

function takeWaiting(lane: SyncLane): string[] {
  const hostIds = [...lane.waiting];
  lane.waiting.clear();
  return hostIds;
}

const syncRound = Effect.fn("HostTruth.syncRound")(function* (
  target: HostTruthTarget,
  hostIds: readonly string[],
  now: number,
  limitMs: number,
) {
  const synced = yield* syncAndQueue(target, hostIds, now).pipe(Effect.timeoutOption(Math.max(limitMs, 1)));
  if (Option.isNone(synced)) yield* queueDeferred(target, hostIds, now, "sync.timeout");
});

function roundAllowed(round: number, spent: number, limitMs: number): boolean {
  return round < HOST_TRUTH_SYNC_ROUNDS && spent < HOST_TRUTH_SYNC_ROUND_BUDGET_MS && spent < limitMs;
}

const syncTogether = Effect.fn("HostTruth.syncTogether")(function* (
  target: HostTruthTarget,
  hostIds: readonly string[],
  now: number,
) {
  if (hostIds.length === 0) return;
  const lane = syncLane(target.namespace);
  for (const hostId of hostIds) lane.waiting.add(hostId);
  const started = Date.now();
  const previous = lane.runningSince;
  if (previous !== null && started - previous < HOST_TRUTH_LANE_STALE_MS) return;
  lane.runningSince = started;
  yield* Effect.gen(function* () {
    if (previous !== null) yield* countKinds(target.database, now, { "sync.stale-lane": 1 });
    for (
      let round = 0;
      lane.waiting.size > 0 && roundAllowed(round, Date.now() - started, target.syncLimitMs);
      round += 1
    ) {
      const spent = Date.now() - started;
      yield* syncRound(target, takeWaiting(lane), round === 0 ? now : Date.now(), target.syncLimitMs - spent);
    }
    if (lane.runningSince === started) lane.runningSince = null;
    const left = takeWaiting(lane);
    if (left.length > 0) yield* queueDeferred(target, left, Date.now(), "sync.deferred");
  }).pipe(
    Effect.ensuring(
      Effect.sync(() => {
        if (lane.runningSince === started) lane.runningSince = null;
      }),
    ),
  );
});

const countKinds = Effect.fn("HostTruth.count")(function* (
  database: D1Database,
  now: number,
  counts: Record<string, number>,
) {
  const [statement] = countStatement(database, now, counts);
  if (!statement) return;
  const counted = yield* attempt(() => statement.run());
  if (!counted) console.error("Host truth counter could not be written.");
});

function isFresh(changedAt: number | null | undefined, now: number): boolean {
  return changedAt !== null && changedAt !== undefined && now - changedAt < HOST_TRUTH_FRESH_MS;
}

function confirmedKind(kind: string, freshHost: boolean, freshSession: boolean): string {
  const lag =
    kind === "session.ending" ||
    (freshHost && kind.startsWith("host.")) ||
    (freshSession && kind.startsWith("session."));
  return lag ? `lag.${kind}` : `compare.${kind}`;
}

const compareHost = Effect.fn("HostTruth.compare")(function* (
  target: HostTruthTarget,
  hostId: string,
  place: HostTruthPlace,
  expected: HostTruthExpected,
  now: number,
) {
  const comparison = yield* Effect.tryPromise(() => truthStub(target, hostId).compareTruth(expected, now)).pipe(
    Effect.timeoutOrElse({
      duration: HOST_TRUTH_BACKGROUND_CALL_LIMIT,
      orElse: () => Effect.succeed("timeout" as const),
    }),
    Effect.catch(() => Effect.succeed("error" as const)),
  );
  if (comparison === "timeout" || comparison === "error") {
    return yield* countKinds(target.database, now, { "check.failed": 1, [`check.failed.${comparison}`]: 1 });
  }
  if (comparison.filled && comparison.differences.length === 0) return;
  const [synced] = yield* syncHosts(target, [hostId], HOST_TRUTH_BACKGROUND_CALL_LIMIT);
  const applied = synced?.applied ?? null;
  if (!applied) {
    if (!comparison.filled) return yield* queueFailed(target, [hostId], now, {});
    const marks = yield* markStale(target, [hostId]);
    return yield* queueFailed(target, [hostId], now, { "check.unconfirmed": 1, ...marks });
  }
  if (!comparison.filled) return;
  const confirmed = applied.changes.length > 0;
  const freshHost = isFresh(synced?.changedAt, now);
  const freshSession = isFresh(expected.session?.started_at, now);
  const kinds = comparison.differences.map((kind) =>
    confirmed ? confirmedKind(kind, freshHost, freshSession) : `stale.${kind}`,
  );
  yield* countKinds(target.database, now, {
    ...tally(kinds),
    ...(kinds.some((kind) => kind.startsWith("compare.")) ? { [`place.${place}`]: 1 } : {}),
  });
});

function flushReadCounts(target: HostTruthTarget, now: number): Effect.Effect<void> {
  if (pendingCounts.counts.size === 0) return Effect.void;
  const counts = Object.fromEntries(pendingCounts.counts);
  pendingCounts.counts.clear();
  pendingCounts.flushedAt = now;
  return sendTruthCounts(target.counters, target.database, "host", now, counts).pipe(
    Effect.flatMap((counted) =>
      counted ? Effect.void : Effect.sync(() => console.error("Host truth counter could not be written.")),
    ),
  );
}

function countRead(target: HostTruthTarget, now: number, kinds: readonly string[]): Effect.Effect<void> {
  pendingCounts.flushedAt ??= now;
  for (const kind of kinds) pendingCounts.counts.set(kind, (pendingCounts.counts.get(kind) ?? 0) + 1);
  const flushMs = truthCounterSink(target.counters) ? TRUTH_COUNTER_SEND_MS : HOST_TRUTH_COUNT_FLUSH_MS;
  return now - pendingCounts.flushedAt >= flushMs ? flushReadCounts(target, now) : Effect.void;
}

function claimRepair(hostId: string, now: number): boolean {
  const last = repairs.get(hostId);
  if (last !== undefined && now - last < HOST_TRUTH_REPAIR_GAP_MS) return false;
  if (repairs.size >= HOST_TRUTH_REPAIRS_KEPT) repairs.clear();
  repairs.set(hostId, now);
  return true;
}

type HostTruthReply = HostTruthAnswer | { state: "slow" | "failed" };

function askTruth(target: HostTruthTarget, hostId: string, wait: number): Effect.Effect<HostTruthReply> {
  return Effect.tryPromise(async (): Promise<HostTruthReply> => await truthStub(target, hostId).readTruth()).pipe(
    Effect.timeoutOrElse({ duration: wait, orElse: () => Effect.succeed<HostTruthReply>({ state: "slow" }) }),
    Effect.catch(() => Effect.succeed<HostTruthReply>({ state: "failed" })),
  );
}

const verifyHost = Effect.fn("HostTruth.verify")(function* (target: HostTruthTarget, hostId: string, now: number) {
  const row = yield* Effect.tryPromise(() =>
    hostRowsOf(target).withSession("first-primary").prepare(VERIFY_HOST).bind(hostId).first<HostTruthHost>(),
  ).pipe(Effect.catch(() => Effect.succeed(undefined)));
  if (row === undefined) return yield* countRead(target, now, ["read.verify.failed"]);
  yield* countRead(target, now, ["read.verified"]);
  yield* compareHost(target, hostId, "host-read", { host: row }, now);
});

function validLookup(
  target: HostTruthTarget,
  sampled: () => boolean,
  hostId: string,
  now: number,
  host: HostTruthHost,
  count: Effect.Effect<void>,
): HostTruthLookup {
  return { host, background: sampled() ? count.pipe(Effect.andThen(verifyHost(target, hostId, now))) : count };
}

function readHost(
  target: HostTruthTarget,
  answers: TruthLocalCache | null,
  wait: number,
  sampled: () => boolean,
  hostId: string,
  now: number,
): Effect.Effect<HostTruthLookup> {
  if (!answers) return askHost(target, null, wait, sampled, hostId, now);
  return answers
    .lookup<HostTruthHost>(`host:${hostId}`, now)
    .pipe(
      Effect.flatMap((host) =>
        host
          ? Effect.succeed(validLookup(target, sampled, hostId, now, host, countRead(target, now, ["cache.hit"])))
          : askHost(target, answers, wait, sampled, hostId, now),
      ),
    );
}

function askHost(
  target: HostTruthTarget,
  answers: TruthLocalCache | null,
  wait: number,
  sampled: () => boolean,
  hostId: string,
  now: number,
): Effect.Effect<HostTruthLookup> {
  const missed: readonly string[] = answers ? ["cache.miss"] : [];
  return askTruth(target, hostId, wait).pipe(
    Effect.map((answer): HostTruthLookup => {
      if (answer.state === "valid") {
        const count = countRead(target, now, [...missed, "read.valid"]);
        const stored = answers ? answers.store(`host:${hostId}`, answer.host, now) : Effect.void;
        return validLookup(target, sampled, hostId, now, answer.host, Effect.all([stored, count], { discard: true }));
      }
      const kind = answer.state === "slow" || answer.state === "failed" ? `read.${answer.state}` : "read.fallback";
      const count = countRead(target, now, [...missed, kind, `read.fallback.${answer.state}`]);
      const repair =
        (answer.state === "unsynced" || answer.state === "stale") && claimRepair(hostId, now)
          ? syncAndQueue(target, [hostId], now)
          : Effect.void;
      return { host: null, background: Effect.all([count, repair], { discard: true }) };
    }),
  );
}

function credentialKey(hostId: string, tokenHash: string): TruthAnswerKey {
  return `credential:${hostId}:${tokenHash}`;
}

function acceptedCredential(
  target: HostTruthTarget,
  answers: TruthLocalCache,
  hostId: string,
  tokenHash: string,
  now: number,
): Effect.Effect<number | null> {
  return answers.lookup<number>(credentialKey(hostId, tokenHash), now, [`host:${hostId}`]).pipe(
    Effect.map((checkedAt) => (typeof checkedAt === "number" ? checkedAt : null)),
    Effect.tap((checkedAt) => countRead(target, now, [checkedAt === null ? "credential.miss" : "credential.hit"])),
  );
}

function sessionKey(hostId: string, sessionId: string): TruthAnswerKey {
  return `hostsession:${hostId}:${sessionId}`;
}

export function hostTruthStore(
  bindings: HostTruthBindings,
  database: D1Database = bindings.DB,
  random: () => number = Math.random,
): HostTruthStore | null {
  const mode = truthMode(bindings.HOST_TRUTH_MODE);
  const target = truthTarget(bindings, database);
  if (!mode || !target) return null;
  const sample = positive(bindings.HOST_TRUTH_SAMPLE, DEFAULT_SAMPLE, Number.MAX_SAFE_INTEGER);
  const wait = positive(bindings.HOST_TRUTH_READ_WAIT_MS, DEFAULT_READ_WAIT_MS, MAX_READ_WAIT_MS);
  const sampled = () => mode !== "shadow" && random() * sample < 1;
  const answers = mode === "read" ? truthLocalCache(bindings) : null;
  return {
    mode,
    sync: (hostIds, now, inline = false) =>
      inline ? syncAndQueue(target, hostIds, now, HOST_TRUTH_INLINE_CALL_LIMIT) : syncTogether(target, hostIds, now),
    compare: (hostId, place, expected, now) =>
      sampled() ? compareHost(target, hostId, place, expected, now) : Effect.void,
    readHost: (hostId, now) =>
      mode === "read"
        ? readHost(target, answers, wait, sampled, hostId, now)
        : Effect.succeed({ host: null, background: Effect.void }),
    forget: (hostIds, now) =>
      answers
        ? answers.purge(
            hostIds.map((hostId): TruthAnswerKey => `host:${hostId}`),
            now,
          )
        : Effect.void,
    acceptedCredential: (hostId, tokenHash, now) =>
      answers ? acceptedCredential(target, answers, hostId, tokenHash, now) : Effect.succeed(null),
    keepCredential: (hostId, tokenHash, checkedAt) =>
      answers ? answers.store(credentialKey(hostId, tokenHash), checkedAt, checkedAt) : Effect.void,
    cachedSession: (hostId, sessionId, now) =>
      answers
        ? answers.lookup<HostTruthValidSession>(sessionKey(hostId, sessionId), now, [`host:${hostId}`])
        : Effect.succeed(null),
    keepSession: (hostId, sessionId, answer, cachedAt) =>
      answers ? answers.store(sessionKey(hostId, sessionId), answer, cachedAt) : Effect.void,
  };
}

export function hostTruthSessionEndedHosts(payloads: readonly string[]): string[] {
  return [
    ...new Set(
      payloads.flatMap((payload) => {
        const event = Option.getOrUndefined(decodeSessionEnded(payload));
        return event ? [event.hostId] : [];
      }),
    ),
  ];
}

export const retryPendingHostTruthSyncs = Effect.fn("HostTruth.retry")(function* (
  bindings: HostTruthBindings,
  now: number,
) {
  const target = truthTarget(bindings);
  if (!target) return;
  yield* flushReadCounts(target, now);
  const claimed = yield* attempt(() =>
    target.database
      .prepare(CLAIM_SYNCS)
      .bind(
        now,
        HOST_TRUTH_RETRY_CAP_MS,
        HOST_TRUTH_RETRY_MS,
        HOST_TRUTH_RETRY_JITTER_MS,
        now,
        HOST_TRUTH_RETRY_TARGETS,
        HOST_TRUTH_RETRY_BATCH,
      )
      .all<{ event_id: string; payload: string; attempts: number }>(),
  );
  const events = claimed?.results ?? [];
  if (events.length === 0) return;
  const dropped: string[] = [];
  const byHost = new Map<string, string[]>();
  for (const event of events) {
    const retry = Option.getOrUndefined(decodeSyncEvent(event.payload));
    if (!retry || event.attempts > HOST_TRUTH_MAX_ATTEMPTS) dropped.push(event.event_id);
    else byHost.set(retry.hostId, [...(byHost.get(retry.hostId) ?? []), event.event_id]);
  }
  const synced = yield* syncHosts(target, [...byHost.keys()], HOST_TRUTH_BACKGROUND_CALL_LIMIT);
  const done = synced.flatMap((result) => (result.applied ? (byHost.get(result.hostId) ?? []) : []));
  const failed = synced.length - synced.filter((result) => result.applied).length;
  const counts: Record<string, number> = {};
  if (dropped.length > 0) counts["outbox.dropped"] = dropped.length;
  const repaired = synced.filter((result) => (result.applied?.changes.length ?? 0) > 0).length;
  if (repaired > 0) counts["outbox.repaired"] = repaired;
  if (synced.length - failed - repaired > 0) counts["outbox.synced"] = synced.length - failed - repaired;
  if (failed > 0) counts["outbox.failed"] = failed;
  const removed = [...dropped, ...done];
  const written = yield* attempt(() =>
    target.database.batch([
      ...(removed.length === 0
        ? []
        : [
            target.database
              .prepare("DELETE FROM remote_auth_events WHERE event_id IN (SELECT value FROM json_each(?))")
              .bind(JSON.stringify(removed)),
          ]),
      ...countStatement(target.database, now, counts),
    ]),
  );
  if (!written) console.error("Host truth retry could not be stored.");
});

export const sweepPendingHostTruth = Effect.fn("HostTruth.sweep")(function* (bindings: HostTruthBindings, now: number) {
  const target = truthTarget(bindings);
  if (!target) return;
  const limit = positive(bindings.HOST_TRUTH_SWEEP, DEFAULT_SWEEP, MAX_SWEEP);
  const cursor =
    (yield* attempt(() => target.database.prepare(SWEEP_CURSOR).first<{ cursor: string }>()))?.cursor ?? "";
  const hosts = yield* attempt(() =>
    hostRowsOf(target).prepare(SWEEP_HOSTS).bind(cursor, limit).all<{ host_id: string }>(),
  );
  if (!hosts) return;
  const hostIds = (hosts.results ?? []).map((row) => row.host_id);
  if (hostIds.length === 0 && cursor === "") return;
  const finished = hostIds.length < limit;
  const next = finished ? "" : (hostIds.at(-1) ?? "");
  const stored = yield* attempt(() =>
    target.database
      .prepare(STORE_SWEEP)
      .bind(next, finished ? 1 : 0, now)
      .run(),
  );
  if (!stored) {
    console.error("Host truth sweep could not be stored.");
    return;
  }
  const synced = yield* syncHosts(target, hostIds, HOST_TRUTH_BACKGROUND_CALL_LIMIT);
  const kinds = synced.flatMap((result) => {
    if (!result.applied) return ["sweep.failed"];
    if (!result.applied.filled) return result.applied.changes.length > 0 ? ["sweep.backfill"] : [];
    return result.applied.changes.map((change) => `repair.${change}`);
  });
  const counts = countStatement(target.database, now, tally(kinds));
  if (counts.length === 0) return;
  const written = yield* attempt(() => target.database.batch(counts));
  if (!written) console.error("Host truth sweep counts could not be stored.");
});
