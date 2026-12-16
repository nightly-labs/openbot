import { Effect, Result, Schema } from "effect";
import { primaryD1, replicaD1 } from "./observed-d1";
import { RequestSessionOwners } from "./request-session-owners";
import { type SessionOwnerSharing, sessionTokenOwner } from "./session-directory";
import type { SessionTruth } from "./session-truth";

class TokenOwnerReadError extends Schema.TaggedError<TokenOwnerReadError>()("TokenOwnerReadError", {}) {}

interface TokenOwnerReadsBindings {
  readonly TOKEN_OWNER_READS?: string | undefined;
}

interface SessionAnswers {
  readonly source: SessionTruth["source"];
  readonly answer: (input: Parameters<SessionTruth["answer"]>[0]) => Effect.Effect<object | null, object>;
}

interface TokenRow {
  readonly token_hash: string;
  readonly user_id: string;
  readonly revoked_at: number | null;
  readonly expires_at: number;
}

const TOKEN_ROWS_SQL = `SELECT token_hash, user_id, revoked_at, expires_at FROM auth_sessions
  WHERE token_hash IN (SELECT value FROM json_each(?))`;

const DEAD_TOKENS_KEPT = 10_000;
const deadTokens = new Set<string>();

export function tokenOwnerReadsOn(bindings: TokenOwnerReadsBindings): boolean {
  return bindings.TOKEN_OWNER_READS?.trim() === "on";
}

function rememberDead(tokenHash: string): void {
  if (deadTokens.has(tokenHash)) return;
  if (deadTokens.size >= DEAD_TOKENS_KEPT) {
    const oldest = deadTokens.values().next();
    if (!oldest.done) deadTokens.delete(oldest.value);
  }
  deadTokens.add(tokenHash);
}

function readRows<T>(statement: D1PreparedStatement): Effect.Effect<T[], TokenOwnerReadError> {
  return Effect.tryPromise({
    try: () => statement.all<T>(),
    catch: () => new TokenOwnerReadError({}),
  }).pipe(Effect.map((rows) => rows.results));
}

const tokenRows = (database: D1Database, hashes: readonly string[]) =>
  readRows<TokenRow>(database.prepare(TOKEN_ROWS_SQL).bind(JSON.stringify(hashes)));

const objectOwner = Effect.fn("TokenOwnerReads.objectOwner")(function* (
  database: D1Database,
  truth: SessionAnswers,
  tokenHash: string,
  now: number,
  sharing: SessionOwnerSharing,
) {
  const owner = yield* sessionTokenOwner(database, "auth", tokenHash, sharing);
  if (!owner) return { tokenHash, userId: null };
  const valid = yield* truth.answer({
    userId: owner.userId,
    sessionId: owner.sessionId,
    now,
    createdAt: owner.createdAt,
    changedSince: () => false,
  });
  return { tokenHash, userId: valid ? owner.userId : null };
});

export const liveTokenOwners = Effect.fn("TokenOwnerReads.liveOwners")(function* (input: {
  readonly database: D1Database;
  readonly sessionTruth: SessionAnswers | null;
  readonly hashes: readonly string[];
  readonly now: number;
  readonly ownerSharing?: SessionOwnerSharing;
}): Effect.fn.Return<Map<string, string>, TokenOwnerReadError> {
  const owners = new Map<string, string>();
  let pending = [...new Set(input.hashes)].filter((hash) => !deadTokens.has(hash));
  const truth = input.sessionTruth?.source === "object" ? input.sessionTruth : null;
  const known = truth ? yield* RequestSessionOwners : undefined;
  if (known) {
    for (const hash of pending) {
      const userId = known.get(hash);
      if (userId !== undefined) owners.set(hash, userId);
    }
    pending = pending.filter((hash) => !owners.has(hash));
  }
  if (truth && pending.length > 0) {
    const answers = yield* Effect.forEach(
      pending,
      (hash) => Effect.result(objectOwner(input.database, truth, hash, input.now, input.ownerSharing ?? "isolate")),
      { concurrency: "unbounded" },
    );
    const answered = new Set<string>();
    for (const answer of answers) {
      if (Result.isFailure(answer)) continue;
      answered.add(answer.success.tokenHash);
      if (answer.success.userId !== null) owners.set(answer.success.tokenHash, answer.success.userId);
    }
    pending = pending.filter((hash) => !answered.has(hash));
  }
  if (pending.length === 0) return owners;
  const decide = (rows: readonly TokenRow[]) => {
    for (const row of rows) {
      if (row.revoked_at === null && row.expires_at > input.now) owners.set(row.token_hash, row.user_id);
      else rememberDead(row.token_hash);
    }
    const found = new Set(rows.map((row) => row.token_hash));
    return pending.filter((hash) => !found.has(hash));
  };
  const missed = decide(yield* tokenRows(replicaD1(input.database), pending));
  if (missed.length === 0) return owners;
  pending = missed;
  for (const hash of decide(yield* tokenRows(primaryD1(input.database), missed))) rememberDead(hash);
  return owners;
});

export function replicaFirstRow<T>(
  database: D1Database,
  statement: (database: D1Database) => D1PreparedStatement,
): Effect.Effect<T | null, TokenOwnerReadError> {
  const read = (source: D1Database) =>
    Effect.tryPromise({ try: () => statement(source).first<T>(), catch: () => new TokenOwnerReadError({}) });
  return read(replicaD1(database)).pipe(
    Effect.flatMap((row) => (row === null ? read(primaryD1(database)) : Effect.succeed(row))),
  );
}
