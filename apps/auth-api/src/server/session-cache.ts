import { Effect } from "effect";
import { sha256 } from "./crypto";
import { observedD1Session } from "./observed-d1";
import type { AuthUser } from "./types";

const SESSION_CACHE_TTL_MS = 10 * 60_000;
const SESSION_CHANGES_POLL_MS = 30_000;
const SESSION_CHANGES_WINDOW_MS = 15 * 60_000;
export const SESSION_CHANGES_STALE_MS = 120_000;
const CHANGE_CLOCK_SKEW_MS = 2_000;
const SESSION_ANSWER_MAX_AGE_MS = 60_000;
const SHARED_FEED_PRIMARY_MS = 110_000;
const SHARED_FEED_CLAIM_MS = 3_000;
export const SESSION_CHANGES_RETENTION_MS = 60 * 60_000;

const CACHE_NAME = "auth-sessions";
const CACHE_ORIGIN = "https://openbot.run";
const ENTRY_PATH = "/__openbot/auth-session/v1/";
const CHANGES_PATH = "/__openbot/auth-session-changes/v2";
const CLAIM_PATH = "/__openbot/auth-session-changes-claim/v1";
const MEMO_LIMIT = 5_000;
const CHANGES_LIMIT = 10_000;

export type SessionCacheKey = `token:${string}` | `session:${string}`;

export interface CachedSession {
  sessionId: string;
  tokenHash?: string;
  user: AuthUser;
  expiresAt: number;
  mobile: boolean;
}

interface CacheEntry extends CachedSession {
  cachedUntil: number;
  readAt: number;
  changeMark: number;
}

interface SubjectChange {
  id: number;
  changedAt: number;
}

interface ChangeList {
  loadedAt: number;
  primaryAt: number;
  bookmark: D1SessionBookmark | null;
  mark: number;
  changes: Map<string, SubjectChange>;
}

interface StoredChangeList {
  loadedAt: number;
  primaryAt?: number;
  bookmark?: D1SessionBookmark | null;
  mark: number;
  changes: [string, number, number][];
}

interface FeedRead {
  rows: readonly ChangeRow[];
  mark: number;
  primaryAt: number;
  bookmark: D1SessionBookmark | null;
}

interface ChangeRow {
  id: number;
  kind: string;
  subject_id: string;
  changed_at: number;
}

export interface SessionLookup {
  cached: CachedSession | null;
  mark: number | null;
}

export type SessionCacheSubject = `session:${string}` | `user:${string}`;

const memo = new Map<SessionCacheKey, CacheEntry>();
const localChanges = new Map<SessionCacheSubject, number>();
let changeList: ChangeList | null = null;
let refreshStartedAt: number | null = null;

const openCache = Effect.fn("SessionCache.open")(function* () {
  if (typeof caches === "undefined") return null;
  return yield* Effect.tryPromise(() => caches.open(CACHE_NAME)).pipe(Effect.orElseSucceed(() => null));
});

const entryRequest = Effect.fn("SessionCache.entryRequest")(function* (key: SessionCacheKey) {
  const digest = yield* sha256(`openbot-auth-session-cache:v1:${key}`);
  return new Request(`${CACHE_ORIGIN}${ENTRY_PATH}${digest}`);
});

const changesRequest = () => new Request(`${CACHE_ORIGIN}${CHANGES_PATH}`);
const claimRequest = () => new Request(`${CACHE_ORIGIN}${CLAIM_PATH}`);

function cacheResponse(value: unknown, maxAgeMs: number): Response {
  return new Response(JSON.stringify(value), {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": `public, max-age=${Math.max(1, Math.ceil(maxAgeMs / 1000))}`,
    },
  });
}

function readJson<T>(response: Response | undefined) {
  if (!response) return Effect.succeed(null);
  return Effect.tryPromise(() => response.json<T>()).pipe(Effect.orElseSucceed(() => null));
}

function changeListFresh(list: ChangeList | null, now: number): list is ChangeList {
  return (
    list !== null && now - list.loadedAt < SESSION_CHANGES_POLL_MS && now - list.primaryAt < SESSION_CHANGES_STALE_MS
  );
}

function sharedListCurrent(list: ChangeList | null, now: number): list is ChangeList {
  return (
    list !== null && now - list.loadedAt < SESSION_CHANGES_POLL_MS && now - list.primaryAt < SHARED_FEED_PRIMARY_MS
  );
}

function listUsable(list: ChangeList | null, now: number): list is ChangeList {
  return list !== null && now - list.primaryAt < SESSION_CHANGES_STALE_MS;
}

function claimFresh(claimedAt: number | null | undefined, now: number): boolean {
  return Number.isFinite(claimedAt) && Math.abs(now - (claimedAt ?? 0)) < SHARED_FEED_CLAIM_MS;
}

function storedChange(entry: unknown): entry is [string, number, number] {
  return (
    Array.isArray(entry) &&
    entry.length === 3 &&
    typeof entry[0] === "string" &&
    Number.isFinite(entry[1]) &&
    Number.isFinite(entry[2])
  );
}

function storedList(value: StoredChangeList | null): ChangeList | null {
  if (!value || !Number.isFinite(value.loadedAt) || !Number.isFinite(value.mark) || !Array.isArray(value.changes)) {
    return null;
  }
  const changes = new Map<string, SubjectChange>();
  for (const entry of value.changes) {
    if (!storedChange(entry)) return null;
    changes.set(entry[0], { id: entry[1], changedAt: entry[2] });
  }
  return {
    loadedAt: value.loadedAt,
    primaryAt: Number.isFinite(value.primaryAt) ? (value.primaryAt ?? 0) : 0,
    bookmark: typeof value.bookmark === "string" ? value.bookmark : null,
    mark: value.mark,
    changes,
  };
}

function stored(list: ChangeList): StoredChangeList {
  return {
    loadedAt: list.loadedAt,
    primaryAt: list.primaryAt,
    bookmark: list.bookmark,
    mark: list.mark,
    changes: [...list.changes].map(([subject, change]) => [subject, change.id, change.changedAt]),
  };
}

function canExtend(base: ChangeList | null, now: number): base is ChangeList {
  return base !== null && now - base.loadedAt < SESSION_CHANGES_WINDOW_MS;
}

function newerList(first: ChangeList | null, second: ChangeList | null): ChangeList | null {
  if (!first) return second;
  if (!second) return first;
  return second.loadedAt > first.loadedAt ? second : first;
}

function mergedList(base: ChangeList | null, read: FeedRead, now: number): ChangeList | null {
  const changes = new Map<string, SubjectChange>();
  const windowStart = now - SESSION_CHANGES_WINDOW_MS;
  for (const [subject, change] of base?.changes ?? []) {
    if (change.changedAt > windowStart) changes.set(subject, change);
  }
  for (const row of read.rows) changes.set(`${row.kind}:${row.subject_id}`, { id: row.id, changedAt: row.changed_at });
  if (changes.size > CHANGES_LIMIT) return null;
  return { loadedAt: now, primaryAt: read.primaryAt, bookmark: read.bookmark, mark: read.mark, changes };
}

interface FeedReplica {
  bookmark: D1SessionBookmark;
  primaryAt: number;
}

function feedReplica(base: ChangeList | null, now: number, replicaMaxAgeMs: number): FeedReplica | null {
  if (!base?.bookmark || now - base.primaryAt >= replicaMaxAgeMs) return null;
  return { bookmark: base.bookmark, primaryAt: base.primaryAt };
}

const queryChangeRows = Effect.fn("SessionCache.queryChangeRows")(function* (
  session: D1DatabaseSession,
  base: ChangeList | null,
  now: number,
) {
  const statement = base
    ? session
        .prepare(
          `SELECT id, kind, subject_id, changed_at FROM auth_session_changes
           WHERE id > ? ORDER BY id LIMIT ?`,
        )
        .bind(base.mark, CHANGES_LIMIT + 1)
    : session
        .prepare(
          `SELECT id, kind, subject_id, changed_at FROM auth_session_changes
           WHERE changed_at > ? ORDER BY id LIMIT ?`,
        )
        .bind(now - SESSION_CHANGES_WINDOW_MS, CHANGES_LIMIT + 1);
  const result = yield* Effect.tryPromise(() => statement.all<ChangeRow>()).pipe(Effect.orElseSucceed(() => null));
  if (!result || result.results.length > CHANGES_LIMIT) return null;
  return result.results;
});

const lastChangeId = Effect.fn("SessionCache.lastChangeId")(function* (session: D1DatabaseSession) {
  const last = yield* Effect.tryPromise(() =>
    session.prepare("SELECT COALESCE(MAX(id), 0) AS mark FROM auth_session_changes").first<{ mark: number }>(),
  ).pipe(Effect.orElseSucceed(() => null));
  return last?.mark ?? null;
});

const readFeed = Effect.fn("SessionCache.readFeed")(function* (
  database: D1Database,
  base: ChangeList | null,
  replica: FeedReplica | null,
  now: number,
) {
  const session = observedD1Session(database, replica?.bookmark ?? "first-primary");
  const rows = yield* queryChangeRows(session, base, now);
  if (!rows) return null;
  const highest = rows.reduce((mark, row) => Math.max(mark, row.id), base?.mark ?? 0);
  const mark = base || highest > 0 ? highest : yield* lastChangeId(session);
  if (mark === null) return null;
  return {
    rows,
    mark,
    primaryAt: replica?.primaryAt ?? now,
    bookmark: session.getBookmark() ?? replica?.bookmark ?? null,
  } satisfies FeedRead;
});

const queryChanges = Effect.fn("SessionCache.queryChanges")(function* (
  database: D1Database,
  known: ChangeList | null,
  now: number,
  replicaMaxAgeMs: number,
) {
  const base = canExtend(known, now) ? known : null;
  const replica = feedReplica(base, now, replicaMaxAgeMs);
  const read =
    (replica ? yield* readFeed(database, base, replica, now) : null) ?? (yield* readFeed(database, base, null, now));
  if (!read) return null;
  return mergedList(base, read, now);
});

const readSharedList = Effect.fn("SessionCache.readSharedList")(function* (cache: Cache) {
  const response = yield* Effect.tryPromise(() => cache.match(changesRequest())).pipe(
    Effect.orElseSucceed(() => undefined),
  );
  return storedList(yield* readJson<StoredChangeList>(response));
});

const writeSharedList = (cache: Cache, list: ChangeList) =>
  Effect.tryPromise(() => cache.put(changesRequest(), cacheResponse(stored(list), SESSION_CHANGES_WINDOW_MS))).pipe(
    Effect.ignore,
  );

const claimedElsewhere = Effect.fn("SessionCache.claimedElsewhere")(function* (cache: Cache, now: number) {
  const response = yield* Effect.tryPromise(() => cache.match(claimRequest())).pipe(
    Effect.orElseSucceed(() => undefined),
  );
  const claim = yield* readJson<{ claimedAt?: number }>(response);
  return claimFresh(claim?.claimedAt, now);
});

const writeClaim = (cache: Cache, now: number) =>
  Effect.tryPromise(() => cache.put(claimRequest(), cacheResponse({ claimedAt: now }, SHARED_FEED_CLAIM_MS))).pipe(
    Effect.ignore,
  );

function subjects(sessionId: string, userId: string): SessionCacheSubject[] {
  return [`session:${sessionId}`, `user:${userId}`];
}

function changedSince(list: ChangeList, sessionId: string, userId: string, mark: number, readAt: number): boolean {
  return subjects(sessionId, userId).some(
    (subject) => (list.changes.get(subject)?.id ?? 0) > mark || (localChanges.get(subject) ?? -1) >= readAt,
  );
}

function entryValid(entry: CacheEntry, list: ChangeList, now: number): boolean {
  if (now >= entry.cachedUntil || now >= entry.expiresAt) return false;
  return !changedSince(list, entry.sessionId, entry.user.id, entry.changeMark, entry.readAt);
}

function answerFresh(entry: CacheEntry | null, now: number): entry is CacheEntry {
  if (!entry || now - entry.readAt > SESSION_ANSWER_MAX_AGE_MS || now >= entry.expiresAt) return false;
  return !subjects(entry.sessionId, entry.user.id).some((subject) => {
    if ((localChanges.get(subject) ?? -1) >= entry.readAt) return true;
    return changeList !== null && (changeList.changes.get(subject)?.id ?? 0) > entry.changeMark;
  });
}

function noteLocalChanges(changed: readonly SessionCacheSubject[], now: number) {
  for (const subject of changed) {
    localChanges.delete(subject);
    localChanges.set(subject, now);
  }
  for (const [subject, at] of localChanges) {
    if (localChanges.size <= MEMO_LIMIT && at > now - SESSION_CACHE_TTL_MS) break;
    localChanges.delete(subject);
  }
}

function remember(key: SessionCacheKey, entry: CacheEntry) {
  memo.delete(key);
  memo.set(key, entry);
  if (memo.size <= MEMO_LIMIT) return;
  const oldest = memo.keys().next();
  if (!oldest.done) memo.delete(oldest.value);
}

export class SessionCache {
  readonly #database: D1Database;
  readonly #sharedFeed: boolean;

  constructor(database: D1Database, sharedFeedMode?: string) {
    this.#database = database;
    this.#sharedFeed = sharedFeedMode?.trim() === "on";
  }

  readonly #sharedChanges = Effect.fn("SessionCache.sharedChanges")(function* (this: SessionCache, now: number) {
    if (sharedListCurrent(changeList, now)) return changeList;
    const cache = yield* openCache();
    const known = newerList(changeList, cache ? yield* readSharedList(cache) : null);
    if (sharedListCurrent(known, now)) {
      changeList = known;
      return known;
    }
    const usable = listUsable(known, now) ? known : null;
    const claimedInCache = usable !== null && cache !== null && (yield* claimedElsewhere(cache, now));
    if (usable && (claimedInCache || claimFresh(refreshStartedAt, now))) {
      changeList = usable;
      return usable;
    }
    refreshStartedAt = now;
    if (cache) yield* writeClaim(cache, now);
    const loaded = yield* queryChanges(this.#database, known, now, SHARED_FEED_PRIMARY_MS).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          if (refreshStartedAt === now) refreshStartedAt = null;
        }),
      ),
    );
    if (!loaded) {
      if (usable) changeList = usable;
      return usable;
    }
    changeList = loaded;
    if (cache) yield* writeSharedList(cache, loaded);
    return loaded;
  }).bind(this);

  readonly #changes = Effect.fn("SessionCache.changes")(function* (this: SessionCache, now: number) {
    if (this.#sharedFeed) return yield* this.#sharedChanges(now);
    if (changeListFresh(changeList, now)) return changeList;
    const cache = yield* openCache();
    let shared: ChangeList | null = null;
    if (cache) {
      shared = yield* readSharedList(cache);
      if (changeListFresh(shared, now)) {
        changeList = shared;
        return shared;
      }
    }
    const loaded = yield* queryChanges(this.#database, newerList(changeList, shared), now, SESSION_CHANGES_STALE_MS);
    if (!loaded) return null;
    changeList = loaded;
    if (cache) yield* writeSharedList(cache, loaded);
    return loaded;
  }).bind(this);

  readonly lookup = Effect.fn("SessionCache.lookup")(
    function* (this: SessionCache, key: SessionCacheKey, now: number) {
      const list = yield* this.#changes(now);
      if (!list) return { cached: null, mark: null } satisfies SessionLookup;
      const remembered = memo.get(key);
      if (remembered && entryValid(remembered, list, now)) {
        return { cached: remembered, mark: list.mark } satisfies SessionLookup;
      }
      if (remembered) memo.delete(key);
      const cache = yield* openCache();
      if (!cache) return { cached: null, mark: list.mark } satisfies SessionLookup;
      const request = yield* entryRequest(key);
      const response = yield* Effect.tryPromise(() => cache.match(request)).pipe(Effect.orElseSucceed(() => undefined));
      const shared = yield* readJson<CacheEntry>(response);
      if (shared && entryValid(shared, list, now)) {
        remember(key, shared);
        return { cached: shared, mark: list.mark } satisfies SessionLookup;
      }
      return { cached: null, mark: list.mark } satisfies SessionLookup;
    },
    Effect.orElseSucceed((): SessionLookup => ({ cached: null, mark: null })),
  ).bind(this);

  readonly recent = Effect.fn("SessionCache.recent")(
    function* (this: SessionCache, key: SessionCacheKey, now: number) {
      const remembered = memo.get(key) ?? null;
      if (answerFresh(remembered, now)) return remembered;
      const cache = yield* openCache();
      if (!cache) return null;
      const request = yield* entryRequest(key);
      const response = yield* Effect.tryPromise(() => cache.match(request)).pipe(Effect.orElseSucceed(() => undefined));
      const shared = yield* readJson<CacheEntry>(response);
      return answerFresh(shared, now) ? shared : null;
    },
    Effect.orElseSucceed(() => null),
  ).bind(this);

  readonly ready = Effect.fn("SessionCache.ready")(
    function* (this: SessionCache, now: number) {
      return (yield* this.#changes(now)) !== null;
    },
    Effect.orElseSucceed(() => false),
  ).bind(this);

  changedAfter(sessionId: string, userId: string, at: number): boolean {
    if (!changeList) return true;
    const list = changeList;
    return subjects(sessionId, userId).some(
      (subject) =>
        (list.changes.get(subject)?.changedAt ?? Number.NEGATIVE_INFINITY) >= at - CHANGE_CLOCK_SKEW_MS ||
        (localChanges.get(subject) ?? Number.NEGATIVE_INFINITY) >= at - CHANGE_CLOCK_SKEW_MS,
    );
  }

  recentlyChanged(sessionId: string, userId: string, now: number): boolean {
    if (!changeList) return true;
    return changedSince(changeList, sessionId, userId, 0, now - SESSION_CACHE_TTL_MS);
  }

  readonly store = Effect.fn("SessionCache.store")(
    function* (this: SessionCache, key: SessionCacheKey, session: CachedSession, mark: number, now: number) {
      const cachedUntil = Math.min(now + SESSION_CACHE_TTL_MS, session.expiresAt);
      if (cachedUntil <= now) return;
      const entry: CacheEntry = { ...session, cachedUntil, readAt: now, changeMark: mark };
      remember(key, entry);
      const cache = yield* openCache();
      if (!cache) return;
      const request = yield* entryRequest(key);
      yield* Effect.tryPromise(() => cache.put(request, cacheResponse(entry, cachedUntil - now)));
    },
    (operation) => Effect.ignore(operation),
  ).bind(this);

  readonly forget = Effect.fn("SessionCache.forget")(
    function* (
      this: SessionCache,
      changed: { keys?: readonly SessionCacheKey[]; subjects: readonly SessionCacheSubject[] },
      now: number,
    ) {
      noteLocalChanges(changed.subjects, now);
      const keys = changed.keys ?? [];
      for (const key of keys) memo.delete(key);
      const cache = yield* openCache();
      if (!cache) return;
      yield* Effect.tryPromise(() => cache.delete(changesRequest())).pipe(Effect.ignore);
      for (const key of keys) {
        const request = yield* entryRequest(key);
        yield* Effect.tryPromise(() => cache.delete(request)).pipe(Effect.ignore);
      }
    },
    (operation) => Effect.ignore(operation),
  ).bind(this);
}
