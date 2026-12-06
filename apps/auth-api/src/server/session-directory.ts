import { Effect, Option, Schema } from "effect";
import { sha256 } from "./crypto";
import { primaryD1, replicaD1 } from "./observed-d1";

export type SessionTokenKind = "auth" | "watch";

const SessionTokenOwnerSchema = Schema.Struct({
  userId: Schema.String,
  sessionId: Schema.String,
  createdAt: Schema.Number,
});

type SessionTokenOwner = typeof SessionTokenOwnerSchema.Type;

const decodeSharedOwner = Schema.decodeUnknownOption(Schema.fromJsonString(SessionTokenOwnerSchema));

export type SessionOwnerSharing = "isolate" | "colo";

class SessionDirectoryError extends Schema.TaggedError<SessionDirectoryError>()("SessionDirectoryError", {}) {}

const FILL_FROM_SESSION_SQL = {
  auth: `INSERT OR IGNORE INTO session_token_directory(token_hash, user_id, kind, session_id, created_at)
SELECT token_hash, user_id, 'auth', id, created_at FROM auth_sessions WHERE token_hash = ?`,
  watch: `INSERT OR IGNORE INTO session_token_directory(token_hash, user_id, kind, session_id, created_at)
SELECT token_hash, user_id, 'watch', watch_session_id, created_at FROM watch_sessions WHERE token_hash = ?`,
} as const;

const OWNER_SQL = {
  auth: `SELECT user_id, session_id, created_at FROM session_token_directory WHERE token_hash = ?1 AND kind = 'auth'
UNION ALL
SELECT user_id, id AS session_id, created_at FROM auth_sessions WHERE token_hash = ?1
LIMIT 1`,
  watch: `SELECT user_id, session_id, created_at FROM session_token_directory WHERE token_hash = ?1 AND kind = 'watch'
UNION ALL
SELECT user_id, watch_session_id AS session_id, created_at FROM watch_sessions WHERE token_hash = ?1
LIMIT 1`,
} as const;

const OWNERS_KEPT = 10_000;
const owners = new Map<string, SessionTokenOwner>();
const UNKNOWN_TOKEN_MEMORY_MS = 10 * 60_000;
const unknownTokens = new Map<string, number>();

const SHARED_OWNER_CACHE = "session-token-owners";
const SHARED_OWNER_URL = "https://openbot.run/__openbot/session-token-owner/v1/";
const SHARED_OWNER_MAX_AGE_S = 7 * 24 * 60 * 60;

const DIRECTORY_FILL_BATCH = 500;

const DIRECTORY_WALK_SQL = {
  auth: "SELECT id FROM auth_sessions WHERE id > ? ORDER BY id LIMIT ?",
  watch:
    "SELECT watch_session_id AS id FROM watch_sessions WHERE watch_session_id > ? ORDER BY watch_session_id LIMIT ?",
} as const;

const DIRECTORY_FILL_SQL = {
  auth: `INSERT OR IGNORE INTO session_token_directory(token_hash, user_id, kind, session_id, created_at)
SELECT token_hash, user_id, 'auth', id, created_at FROM auth_sessions WHERE id > ? AND id <= ?`,
  watch: `INSERT OR IGNORE INTO session_token_directory(token_hash, user_id, kind, session_id, created_at)
SELECT token_hash, user_id, 'watch', watch_session_id, created_at FROM watch_sessions
WHERE watch_session_id > ? AND watch_session_id <= ?`,
} as const;

interface SessionDirectoryFill {
  readonly cursor: string | null;
  readonly filled: number;
}

export const fillSessionDirectory = Effect.fn("SessionDirectory.fill")(function* (
  database: D1Database,
  kind: SessionTokenKind,
  cursor: string,
) {
  const primary = primaryD1(database);
  const ids = yield* Effect.tryPromise({
    try: () => primary.prepare(DIRECTORY_WALK_SQL[kind]).bind(cursor, DIRECTORY_FILL_BATCH).all<{ id: string }>(),
    catch: () => new SessionDirectoryError({}),
  });
  const last = ids.results.at(-1)?.id;
  if (last === undefined) {
    const done: SessionDirectoryFill = { cursor: null, filled: 0 };
    return done;
  }
  const filled = yield* Effect.tryPromise({
    try: () => primary.prepare(DIRECTORY_FILL_SQL[kind]).bind(cursor, last).run(),
    catch: () => new SessionDirectoryError({}),
  });
  const result: SessionDirectoryFill = {
    cursor: ids.results.length < DIRECTORY_FILL_BATCH ? null : last,
    filled: filled.meta.changes ?? 0,
  };
  return result;
});

export function sessionDirectoryEntry(
  database: D1Database,
  kind: SessionTokenKind,
  tokenHash: string,
): D1PreparedStatement {
  return database.prepare(FILL_FROM_SESSION_SQL[kind]).bind(tokenHash);
}

function rememberOwner(key: string, owner: SessionTokenOwner): void {
  if (owners.size >= OWNERS_KEPT) owners.clear();
  owners.set(key, owner);
}

function rememberUnknown(key: string, now: number): void {
  if (unknownTokens.size >= OWNERS_KEPT) unknownTokens.clear();
  unknownTokens.set(key, now);
}

function knownUnknown(key: string, now: number): boolean {
  const seenAt = unknownTokens.get(key);
  if (seenAt === undefined) return false;
  if (now - seenAt < UNKNOWN_TOKEN_MEMORY_MS) return true;
  unknownTokens.delete(key);
  return false;
}

function ownerRow(database: D1Database, kind: SessionTokenKind, tokenHash: string) {
  return Effect.tryPromise({
    try: () =>
      database
        .prepare(OWNER_SQL[kind])
        .bind(tokenHash)
        .first<{ user_id: string; session_id: string; created_at: number }>(),
    catch: () => new SessionDirectoryError({}),
  });
}

function openSharedOwners(): Effect.Effect<Cache | null> {
  if (typeof caches === "undefined") return Effect.succeed(null);
  return Effect.tryPromise(() => caches.open(SHARED_OWNER_CACHE)).pipe(Effect.orElseSucceed(() => null));
}

function sharedOwnerRequest(key: string) {
  return sha256(`openbot-session-token-owner:v1:${key}`).pipe(
    Effect.map((digest) => new Request(`${SHARED_OWNER_URL}${digest}`)),
  );
}

const readSharedOwner = Effect.fn("SessionDirectory.readSharedOwner")(
  function* (key: string) {
    const cache = yield* openSharedOwners();
    if (!cache) return null;
    const request = yield* sharedOwnerRequest(key);
    const response = yield* Effect.tryPromise(() => cache.match(request));
    if (!response) return null;
    return Option.getOrNull(decodeSharedOwner(yield* Effect.tryPromise(() => response.text())));
  },
  Effect.orElseSucceed(() => null),
);

const storeSharedOwner = Effect.fn("SessionDirectory.storeSharedOwner")(
  function* (key: string, owner: SessionTokenOwner) {
    const cache = yield* openSharedOwners();
    if (!cache) return;
    const request = yield* sharedOwnerRequest(key);
    yield* Effect.tryPromise(() =>
      cache.put(
        request,
        new Response(JSON.stringify(owner), {
          headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${SHARED_OWNER_MAX_AGE_S}` },
        }),
      ),
    );
  },
  (operation) => Effect.ignore(operation),
);

export function forgetIsolateSessionTokenOwners(): void {
  owners.clear();
  unknownTokens.clear();
}

export const sessionTokenOwner = Effect.fn("SessionDirectory.owner")(function* (
  database: D1Database,
  kind: SessionTokenKind,
  tokenHash: string,
  sharing: SessionOwnerSharing = "isolate",
) {
  const key = `${kind}:${tokenHash}`;
  const known = owners.get(key);
  if (known) return known;
  const now = Date.now();
  if (knownUnknown(key, now)) return null;
  const shared = sharing === "colo" ? yield* readSharedOwner(key) : null;
  if (shared) {
    rememberOwner(key, shared);
    return shared;
  }
  const row =
    (yield* ownerRow(replicaD1(database), kind, tokenHash)) ?? (yield* ownerRow(primaryD1(database), kind, tokenHash));
  if (!row) {
    rememberUnknown(key, now);
    return null;
  }
  const owner: SessionTokenOwner = { userId: row.user_id, sessionId: row.session_id, createdAt: row.created_at };
  rememberOwner(key, owner);
  if (sharing === "colo") yield* storeSharedOwner(key, owner);
  return owner;
});

export const rememberSessionTokenOwner = Effect.fn("SessionDirectory.rememberOwner")(function* (
  kind: SessionTokenKind,
  tokenHash: string,
  owner: SessionTokenOwner,
  sharing: SessionOwnerSharing,
) {
  const key = `${kind}:${tokenHash}`;
  unknownTokens.delete(key);
  rememberOwner(key, owner);
  if (sharing === "colo") yield* storeSharedOwner(key, owner);
});
