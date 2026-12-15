import { newerAccountBookmark } from "@openbot/contracts/account-bookmark";
import type { RemoteMemberRole } from "@openbot/contracts/signal-protocol/ticket";
import { Duration, Effect, Fiber, Option, Schema } from "effect";
import type { AccountLive } from "./account-live-object";
import { sha256 } from "./crypto";
import type { HostState } from "./host-state-object";
import type { HostTruthSessionAnswer, HostTruthStartAnswer } from "./host-truth-object";
import { clientBookmarkD1 } from "./observed-d1";
import { SessionCache } from "./session-cache";
import type { SessionTruthTicketInput, SessionTruthTicketRead } from "./session-truth-store";
import { sendTruthCounts, TRUTH_COUNTER_SEND_MS, type TruthCounterBindings, truthCounterSink } from "./truth-counters";

type TicketTruthMode = "compare" | "read";

export interface TicketTruthBindings extends TruthCounterBindings {
  readonly DB: D1Database;
  readonly ACCOUNT_LIVE?: DurableObjectNamespace<AccountLive> | undefined;
  readonly HOST_STATE?: DurableObjectNamespace<HostState> | undefined;
  readonly HOST_TRUTH_MODE?: string | undefined;
  readonly SESSION_TRUTH_MODE?: string | undefined;
  readonly TICKET_TRUTH_MODE?: string | undefined;
  readonly TICKET_TRUTH_SAMPLE?: string | undefined;
  readonly TICKET_TRUTH_READ_WAIT_MS?: string | undefined;
  readonly SESSION_FEED_SHARED?: string | undefined;
}

type TicketTruthAccount = { authSessionHash: string } | { authSessionId: string; userId: string };

export interface TicketSessionRow {
  session_id: string;
  membership_id: string;
  host_id: string;
  user_id: string;
  role: RemoteMemberRole;
  status: "active" | "revoked";
  expires_at: number;
  ended_at: number | null;
  auth_epoch: number;
  signal_home: string | null;
}

export interface TicketTruthSession {
  readonly userId: string;
  readonly session: TicketSessionRow;
  readonly callerId: string;
  readonly callerHash: string;
  readonly callerUsedAt: number;
}

export interface TicketTruthStart {
  readonly sessionId: string;
  readonly expiresAt: number;
}

interface RemoteSessionDirectoryEntry {
  readonly hostId: string;
  readonly userId: string;
  readonly authSessionHash: string | null;
}

interface TicketSessionInput {
  readonly account: TicketTruthAccount;
  readonly sessionId: string;
  readonly bound: boolean;
  readonly now: number;
}

interface TicketStartInput {
  readonly userId: string;
  readonly hostId: string;
  readonly authSessionHash: string;
  readonly roles: readonly RemoteMemberRole[];
  readonly now: number;
}

type TicketTruthSchedule = (work: Effect.Effect<void>) => void;

export interface TicketTruth {
  readonly mode: TicketTruthMode;
  readonly waitMs: number;
  readonly sampled: () => boolean;
  readonly count: (kind: string, now: number) => void;
  readonly remember: (sessionId: string, entry: RemoteSessionDirectoryEntry) => void;
  readonly session: (input: TicketSessionInput) => Effect.Effect<TicketTruthSession | null>;
  readonly start: (input: TicketStartInput) => Effect.Effect<TicketTruthStart | null>;
}

export type PickedTruth<T, R> = { readonly truth: T } | { readonly truth: null; readonly row: R };

type ObjectReply<A> = A | { readonly state: "slow" | "failed" };

const DEFAULT_SAMPLE = 100;
const DEFAULT_READ_WAIT_MS = 150;
const MAX_READ_WAIT_MS = 5_000;
const OBJECT_CALL_LIMIT = "2 seconds";
const COUNT_FLUSH_MS = 300_000;
const REPAIR_GAP_MS = 60_000;
const REPAIRS_KEPT = 10_000;
const DIRECTORY_MEMO_LIMIT = 10_000;
const DIRECTORY_CACHE = "remote-session-directory";
const DIRECTORY_URL = "https://openbot.run/__openbot/remote-session-directory/v1/";
const DIRECTORY_MAX_AGE_S = 7 * 24 * 60 * 60;
const TRUTH_MODES = new Set(["shadow", "compare", "read"]);

const decodeDirectoryEntry = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({ hostId: Schema.String, userId: Schema.String, authSessionHash: Schema.NullOr(Schema.String) }),
  ),
);

const directory = new Map<string, RemoteSessionDirectoryEntry>();
const pendingCounts: { readonly counts: Map<string, number>; flushedAt: number | null } = {
  counts: new Map<string, number>(),
  flushedAt: null,
};
const repairs = new Map<string, number>();

function ticketTruthMode(value: string | undefined): TicketTruthMode | null {
  const mode = value?.trim();
  return mode === "compare" || mode === "read" ? mode : null;
}

function positive(value: string | undefined, fallback: number, limit: number): number {
  const parsed = Number.parseInt(value?.trim() ?? "", 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? Math.min(parsed, limit) : fallback;
}

function flushCounts(bindings: TruthCounterBindings, database: D1Database, now: number): Effect.Effect<void> {
  if (pendingCounts.counts.size === 0) return Effect.void;
  const counts = Object.fromEntries(pendingCounts.counts);
  pendingCounts.counts.clear();
  pendingCounts.flushedAt = now;
  return sendTruthCounts(bindings, database, "host", now, counts).pipe(
    Effect.flatMap((counted) =>
      counted ? Effect.void : Effect.sync(() => console.error("Ticket truth counters could not be written.")),
    ),
  );
}

function countLater(
  bindings: TruthCounterBindings,
  database: D1Database,
  now: number,
  kind: string,
): Effect.Effect<void> {
  pendingCounts.flushedAt ??= now;
  pendingCounts.counts.set(kind, (pendingCounts.counts.get(kind) ?? 0) + 1);
  const flushMs = truthCounterSink(bindings) ? TRUTH_COUNTER_SEND_MS : COUNT_FLUSH_MS;
  return now - pendingCounts.flushedAt >= flushMs ? flushCounts(bindings, database, now) : Effect.void;
}

export function flushTicketTruthCounts(
  bindings: Pick<TicketTruthBindings, "DB" | "TRUTH_COUNTERS" | "TRUTH_COUNTER_SINK">,
  now: number,
): Effect.Effect<void> {
  return flushCounts(bindings, bindings.DB, now);
}

function claimRepair(key: string, now: number): boolean {
  const last = repairs.get(key);
  if (last !== undefined && now - last < REPAIR_GAP_MS) return false;
  if (repairs.size >= REPAIRS_KEPT) repairs.clear();
  repairs.set(key, now);
  return true;
}

function rememberLocally(sessionId: string, entry: RemoteSessionDirectoryEntry): void {
  directory.delete(sessionId);
  directory.set(sessionId, entry);
  if (directory.size <= DIRECTORY_MEMO_LIMIT) return;
  const oldest = directory.keys().next();
  if (!oldest.done) directory.delete(oldest.value);
}

function openDirectory(): Effect.Effect<Cache | null> {
  if (typeof caches === "undefined") return Effect.succeed(null);
  return Effect.tryPromise(() => caches.open(DIRECTORY_CACHE)).pipe(Effect.orElseSucceed(() => null));
}

function directoryRequest(sessionId: string) {
  return sha256(`openbot-remote-session-directory:v1:${sessionId}`).pipe(
    Effect.map((digest) => new Request(`${DIRECTORY_URL}${digest}`)),
  );
}

const storeDirectory = Effect.fn("TicketTruth.storeDirectory")(
  function* (sessionId: string, entry: RemoteSessionDirectoryEntry) {
    const cache = yield* openDirectory();
    if (!cache) return;
    const request = yield* directoryRequest(sessionId);
    yield* Effect.tryPromise(() =>
      cache.put(
        request,
        new Response(JSON.stringify(entry), {
          headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${DIRECTORY_MAX_AGE_S}` },
        }),
      ),
    );
  },
  (operation) => Effect.ignore(operation),
);

export const readSessionDirectory = Effect.fn("TicketTruth.readDirectory")(
  function* (sessionId: string) {
    const known = directory.get(sessionId);
    if (known) return known;
    const cache = yield* openDirectory();
    if (!cache) return null;
    const request = yield* directoryRequest(sessionId);
    const response = yield* Effect.tryPromise(() => cache.match(request));
    if (!response) return null;
    const entry = Option.getOrNull(decodeDirectoryEntry(yield* Effect.tryPromise(() => response.text())));
    if (entry) rememberLocally(sessionId, entry);
    return entry;
  },
  Effect.orElseSucceed(() => null),
);

function objectCall<A>(call: () => Promise<A>): Effect.Effect<ObjectReply<A>> {
  return Effect.tryPromise(call).pipe(
    Effect.timeoutOrElse({
      duration: OBJECT_CALL_LIMIT,
      orElse: () => Effect.succeed<ObjectReply<A>>({ state: "slow" }),
    }),
    Effect.catch(() => Effect.succeed<ObjectReply<A>>({ state: "failed" })),
  );
}

function newerThanCopy(clientBookmark: string | null, copyBookmark: string | null): boolean {
  if (clientBookmark === null) return false;
  if (copyBookmark === null) return true;
  return clientBookmark !== copyBookmark && newerAccountBookmark(copyBookmark, clientBookmark) === clientBookmark;
}

export const pickTruth = Effect.fn("TicketTruth.pick")(function* <T, R, E, D>(
  truth: Effect.Effect<T | null>,
  select: Effect.Effect<R, E, D>,
  waitMs: number,
  slow: () => void,
): Effect.fn.Return<PickedTruth<T, R>, E, D> {
  const truthFiber = yield* Effect.forkChild(truth);
  const early = yield* Fiber.join(truthFiber).pipe(Effect.timeoutOption(Duration.millis(waitMs)));
  if (Option.isSome(early)) {
    if (early.value !== null) return { truth: early.value };
    return { truth: null, row: yield* select };
  }
  slow();
  const selectFiber = yield* Effect.forkChild(select);
  const first = yield* Effect.raceFirst(Fiber.join(truthFiber), Fiber.await(selectFiber).pipe(Effect.as(null)));
  if (first !== null) {
    yield* Fiber.interrupt(selectFiber);
    return { truth: first };
  }
  yield* Fiber.interrupt(truthFiber);
  return { truth: null, row: yield* Fiber.join(selectFiber) };
});

export interface LocalTicketAccount {
  readonly owns: (userId: string) => boolean;
  readonly read: (input: SessionTruthTicketInput, now: number) => SessionTruthTicketRead;
}

type ValidHostSession = Extract<HostTruthSessionAnswer, { readonly state: "valid" }>;

export interface TicketHostSessions {
  readonly cached: (hostId: string, sessionId: string, now: number) => Effect.Effect<ValidHostSession | null>;
  readonly keep: (hostId: string, sessionId: string, answer: ValidHostSession, cachedAt: number) => Effect.Effect<void>;
}

export interface TicketTruthOptions {
  readonly schedule: TicketTruthSchedule;
  readonly repairHost: (hostId: string) => void;
  readonly repairUser: (userId: string) => void;
  readonly random?: () => number;
  readonly localAccount?: LocalTicketAccount | undefined;
  readonly hostSessions?: TicketHostSessions | undefined;
}

export function ticketTruth(bindings: TicketTruthBindings, options: TicketTruthOptions): TicketTruth | null {
  const mode = ticketTruthMode(bindings.TICKET_TRUTH_MODE);
  const hosts = bindings.HOST_STATE;
  const accounts = bindings.ACCOUNT_LIVE;
  if (!mode || !hosts || !accounts) return null;
  if (!TRUTH_MODES.has(bindings.HOST_TRUTH_MODE?.trim() ?? "")) return null;
  if (!TRUTH_MODES.has(bindings.SESSION_TRUTH_MODE?.trim() ?? "")) return null;
  const database = bindings.DB;
  const changes = new SessionCache(database, bindings.SESSION_FEED_SHARED);
  const sample = positive(bindings.TICKET_TRUTH_SAMPLE, DEFAULT_SAMPLE, Number.MAX_SAFE_INTEGER);
  const random = options.random ?? Math.random;
  const count = (kind: string, now: number) => options.schedule(countLater(bindings, database, now, kind));
  const hostStub = (hostId: string) => hosts.get(hosts.idFromName(hostId));
  const accountStub = (userId: string) => accounts.get(accounts.idFromName(userId));
  const local = options.localAccount;
  const askAccount = (userId: string, input: SessionTruthTicketInput, now: number) =>
    local?.owns(userId)
      ? objectCall<SessionTruthTicketRead>(async () => local.read(input, now))
      : objectCall<SessionTruthTicketRead>(async () => await accountStub(userId).sessionTruthTicket(input, now));
  const repair = (place: string, hostId: string, userId: string, host: string, account: string, now: number) => {
    if ((host === "unsynced" || host === "stale") && claimRepair(`host:${hostId}`, now)) options.repairHost(hostId);
    if ((account === "unsynced" || account === "stale" || place === "changed") && claimRepair(`user:${userId}`, now)) {
      options.repairUser(userId);
    }
  };
  const miss = (place: string, reason: string, now: number) => {
    count(`${place}.fallback.${reason}`, now);
    return null;
  };
  const countNewer = (place: string, copyBookmark: string | null, now: number) => {
    if (newerThanCopy(clientBookmarkD1(database), copyBookmark)) count(`${place}.newer`, now);
  };
  const hostSessions = options.hostSessions;
  const readHostSession = Effect.fn("TicketTruth.readHostSession")(function* (
    hostId: string,
    sessionId: string,
    now: number,
  ) {
    const cached = hostSessions ? yield* hostSessions.cached(hostId, sessionId, now) : null;
    if (cached) {
      count("ticket.host.cached", now);
      return cached;
    }
    const answer = yield* objectCall<HostTruthSessionAnswer>(
      async () => await hostStub(hostId).readTruthSession(sessionId, now),
    );
    if (!hostSessions) return answer;
    count("ticket.host.read", now);
    if (answer.state === "valid") {
      options.schedule(hostSessions.keep(hostId, sessionId, answer, now));
    }
    return answer;
  });

  const session = Effect.fn("TicketTruth.session")(function* ({ account, sessionId, bound, now }: TicketSessionInput) {
    const entry = yield* readSessionDirectory(sessionId);
    if (!entry) return miss("ticket", "directory", now);
    if ("userId" in account && account.userId !== entry.userId) return miss("ticket", "user", now);
    if (bound && entry.authSessionHash === null) return miss("ticket", "unbound", now);
    if (!(yield* changes.ready(now))) return miss("ticket", "changes", now);
    const caller = "authSessionId" in account ? { id: account.authSessionId } : { tokenHash: account.authSessionHash };
    const [host, owner] = yield* Effect.all(
      [
        readHostSession(entry.hostId, sessionId, now),
        askAccount(entry.userId, { caller, ownerHash: entry.authSessionHash }, now),
      ],
      { concurrency: 2 },
    );
    repair("ticket", entry.hostId, entry.userId, host.state, owner.state, now);
    if (host.state !== "valid") return miss("ticket", `host.${host.state}`, now);
    if (owner.state !== "valid") return miss("ticket", `account.${owner.state}`, now);
    const row = host.session;
    if (row.user_id !== entry.userId || row.auth_session_hash !== entry.authSessionHash) {
      return miss("ticket", "directory.mismatch", now);
    }
    if (bound && owner.callerHash !== row.auth_session_hash) return miss("ticket", "bound", now);
    if (
      changes.changedAfter(owner.callerId, entry.userId, owner.syncedAt) ||
      (owner.ownerId !== null && changes.changedAfter(owner.ownerId, entry.userId, owner.syncedAt))
    ) {
      repair("changed", entry.hostId, entry.userId, host.state, owner.state, now);
      return miss("ticket", "changed", now);
    }
    countNewer("ticket", host.bookmark, now);
    count("ticket.valid", now);
    return {
      userId: entry.userId,
      callerId: owner.callerId,
      callerHash: owner.callerHash,
      callerUsedAt: owner.callerUsedAt,
      session: {
        session_id: row.session_id,
        membership_id: row.membership_id,
        host_id: entry.hostId,
        user_id: row.user_id,
        role: row.role,
        status: "active",
        expires_at: row.expires_at,
        ended_at: null,
        auth_epoch: row.auth_epoch,
        signal_home: row.signal_home,
      },
    } satisfies TicketTruthSession;
  });

  const start = Effect.fn("TicketTruth.start")(function* ({
    userId,
    hostId,
    authSessionHash,
    roles,
    now,
  }: TicketStartInput) {
    if (!(yield* changes.ready(now))) return miss("start", "changes", now);
    const [host, owner] = yield* Effect.all(
      [
        objectCall<HostTruthStartAnswer>(
          async () => await hostStub(hostId).readTruthStart(userId, authSessionHash, now),
        ),
        askAccount(userId, { caller: { tokenHash: authSessionHash }, ownerHash: null }, now),
      ],
      { concurrency: 2 },
    );
    repair("start", hostId, userId, host.state, owner.state, now);
    if (host.state !== "valid") return miss("start", `host.${host.state}`, now);
    if (owner.state !== "valid") return miss("start", `account.${owner.state}`, now);
    if (!roles.includes(host.membership.role)) return miss("start", "role", now);
    const [only, ...others] = host.sessions;
    if (!only) return miss("start", "new", now);
    if (others.length > 0) return miss("start", "several", now);
    if (changes.changedAfter(owner.callerId, userId, owner.syncedAt)) {
      repair("changed", hostId, userId, host.state, owner.state, now);
      return miss("start", "changed", now);
    }
    countNewer("start", host.bookmark, now);
    count("start.valid", now);
    return { sessionId: only.session_id, expiresAt: only.expires_at } satisfies TicketTruthStart;
  });

  return {
    mode,
    waitMs: positive(bindings.TICKET_TRUTH_READ_WAIT_MS, DEFAULT_READ_WAIT_MS, MAX_READ_WAIT_MS),
    sampled: () => random() * sample < 1,
    count,
    remember: (sessionId, entry) => {
      const known = directory.get(sessionId);
      if (
        known &&
        known.hostId === entry.hostId &&
        known.userId === entry.userId &&
        known.authSessionHash === entry.authSessionHash
      ) {
        return;
      }
      rememberLocally(sessionId, entry);
      options.schedule(storeDirectory(sessionId, entry));
    },
    session,
    start,
  };
}

const TICKET_FIELDS = [
  "session_id",
  "membership_id",
  "host_id",
  "user_id",
  "role",
  "expires_at",
  "auth_epoch",
  "signal_home",
] as const satisfies readonly (keyof TicketSessionRow)[];

export function ticketDifferences(expected: TicketSessionRow | null, truth: TicketTruthSession | null): string[] {
  if (truth === null) return expected === null ? ["same.refused"] : ["missing"];
  if (expected === null) return ["extra"];
  const fields = TICKET_FIELDS.filter((field) => expected[field] !== truth.session[field]);
  return fields.length === 0 ? ["same"] : fields.map((field) => `diff.${field}`);
}

export function startDifferences(expected: TicketTruthStart | "new" | null, truth: TicketTruthStart | null): string[] {
  if (truth === null) {
    if (expected === "new") return ["same.new"];
    return expected === null ? ["same.refused"] : ["missing"];
  }
  if (expected === null) return ["extra"];
  if (expected === "new") return ["extra.new"];
  const fields = [
    ...(expected.sessionId === truth.sessionId ? [] : ["session_id"]),
    ...(expected.expiresAt === truth.expiresAt ? [] : ["expires_at"]),
  ];
  return fields.length === 0 ? ["same"] : fields.map((field) => `diff.${field}`);
}
