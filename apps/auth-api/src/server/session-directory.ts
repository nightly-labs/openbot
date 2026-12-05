import { Effect, Schema } from "effect";
import { primaryD1, replicaD1 } from "./observed-d1";

export type SessionTokenKind = "auth" | "watch";

export interface SessionTokenOwner {
  readonly userId: string;
  readonly sessionId: string;
  readonly createdAt: number;
}

export class SessionDirectoryError extends Schema.TaggedError<SessionDirectoryError>()("SessionDirectoryError", {}) {}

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

export interface SessionDirectoryFill {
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

export const sessionTokenOwner = Effect.fn("SessionDirectory.owner")(function* (
  database: D1Database,
  kind: SessionTokenKind,
  tokenHash: string,
) {
  const key = `${kind}:${tokenHash}`;
  const known = owners.get(key);
  if (known) return known;
  const now = Date.now();
  if (knownUnknown(key, now)) return null;
  const row =
    (yield* ownerRow(replicaD1(database), kind, tokenHash)) ?? (yield* ownerRow(primaryD1(database), kind, tokenHash));
  if (!row) {
    rememberUnknown(key, now);
    return null;
  }
  const owner: SessionTokenOwner = { userId: row.user_id, sessionId: row.session_id, createdAt: row.created_at };
  rememberOwner(key, owner);
  return owner;
});
