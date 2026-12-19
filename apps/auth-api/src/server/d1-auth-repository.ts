import { type AvatarColor, isAvatarColor } from "@openbot/contracts/avatar-color";
import { type FollowUpPreferences, isFollowUpPreferences } from "@openbot/contracts/follow-up-preferences";
import type { AccountSession, MobileConnectHostBinding } from "@openbot/contracts/mobile-connect";
import { Context, Duration, Effect, Fiber, Layer, Option, Result, Schema } from "effect";
import {
  boundRemoteSessions,
  type EndedRemoteSession,
  endRemoteSessionsOnHost,
  endRemoteSessionsStatement,
  missedRemoteSessionEndsStatement,
  openRemoteSessionsStatement,
  REVOKED_ACCOUNT_SESSIONS_SQL,
  type RemoteSessionEndPush,
  type RevokeBatchRow,
  type RevokedAccountSession,
  revokedAccountRemoteSessions,
} from "./auth-event-push";
import { sha256 } from "./crypto";
import { CheckingLiveCredential } from "./live-credential";
import { clientReplicaD1, d1Wrote, primaryD1, replicaD1 } from "./observed-d1";
import { RequestSessionOwners } from "./request-session-owners";
import type { CachedSession, SessionCache, SessionCacheKey, SessionCacheSubject } from "./session-cache";
import {
  rememberSessionTokenOwner,
  type SessionOwnerSharing,
  sessionDirectoryEntry,
  sessionTokenOwner,
} from "./session-directory";
import { laterUtcDay, SESSION_ACTIVITY_UPDATE_INTERVAL_MS, SESSION_IDLE_TIMEOUT_MS } from "./session-policy";
import type { SessionActivity, SessionTruth, SessionTruthValid } from "./session-truth";
import { SigninStore } from "./signin-d1";
import type {
  AnalyticsSetting,
  AuthRepository,
  AuthUser,
  EmailChallengeRecord,
  EmailVerificationResult,
  MobileAuthDevice,
  MobileAuthDeviceIdentity,
  MobileAuthSessionResult,
  SessionReads,
} from "./types";

export interface UserRow {
  id: string;
  email: string;
  name: string | null;
  avatar_url: string | null;
  analytics_enabled: number | null;
  chat_color: string | null;
  follow_up_preferences: string | null;
}

interface SessionUserRow extends UserRow {
  session_id: string;
  token_hash: string;
  expires_at: number;
  last_used_at: number;
  mobile: number;
}

type SessionLocator = { tokenHash: string } | { sessionId: string };

function sessionUserSql(locator: SessionLocator): string {
  const match = "tokenHash" in locator ? "auth_sessions.token_hash = ?" : "auth_sessions.id = ?";
  return `SELECT users.id, users.email, users.name, users.avatar_url, users.analytics_enabled, users.chat_color, users.follow_up_preferences,
       auth_sessions.id AS session_id, auth_sessions.token_hash, auth_sessions.expires_at, auth_sessions.last_used_at,
       EXISTS (
         SELECT 1 FROM mobile_auth_sessions WHERE mobile_auth_sessions.session_id = auth_sessions.id
       ) AS mobile
     FROM auth_sessions
     JOIN users ON users.id = auth_sessions.user_id
     WHERE ${match}
       AND auth_sessions.revoked_at IS NULL
       AND auth_sessions.expires_at > ?
       AND auth_sessions.last_used_at > ?`;
}

function sessionCacheKey(locator: SessionLocator): SessionCacheKey {
  return "tokenHash" in locator ? `token:${locator.tokenHash}` : `session:${locator.sessionId}`;
}

function subjectIds(subjects: readonly SessionCacheSubject[], prefix: "user:" | "session:"): string[] {
  return subjects.flatMap((subject) => (subject.startsWith(prefix) ? [subject.slice(prefix.length)] : []));
}

function cachedSession(row: SessionUserRow): CachedSession {
  return {
    sessionId: row.session_id,
    tokenHash: row.token_hash,
    user: mapUser(row),
    expiresAt: row.expires_at,
    mobile: row.mobile === 1,
  };
}

type PickedSession<R> = { readonly truth: SessionTruthValid } | { readonly truth: null; readonly row: R };

const pickSession = Effect.fn("D1AuthRepository.pickSession")(function* <R, E, D>(
  truth: Effect.Effect<SessionTruthValid | null>,
  select: Effect.Effect<R, E, D>,
  waitMs: number,
  slow: () => void,
): Effect.fn.Return<PickedSession<R>, E, D> {
  const truthFiber = yield* Effect.forkChild(truth);
  const early = yield* Fiber.join(truthFiber).pipe(Effect.timeoutOption(Duration.millis(waitMs)));
  if (Option.isSome(early)) {
    if (early.value) return { truth: early.value };
    return { truth: null, row: yield* select };
  }
  slow();
  const selectFiber = yield* Effect.forkChild(select);
  const first = yield* Effect.raceFirst(Fiber.join(truthFiber), Fiber.await(selectFiber).pipe(Effect.as(null)));
  if (first) {
    yield* Fiber.interrupt(selectFiber);
    return { truth: first };
  }
  yield* Fiber.interrupt(truthFiber);
  return { truth: null, row: yield* Fiber.join(selectFiber) };
});

export interface D1AuthRepositoryOptions {
  sessionCache?: SessionCache;
  sessionTruth?: SessionTruth | null;
  activity?: SessionActivity | null;
  remoteSessionEnds?: RemoteSessionEndPush | null;
  signin?: SigninStore;
  ownerSharing?: SessionOwnerSharing;
  hosts?: D1Database;
  hostTruth?: D1Database | null;
}

interface HostBindingRow {
  host_id: string | null;
  host_fingerprint: string | null;
  device_public_key: string | null;
  owner_user_id: string | null;
  user_id: string;
}

type HostBindingLink = Omit<HostBindingRow, "device_public_key" | "owner_user_id">;

interface HostBindingHost {
  device_public_key: string | null;
  owner_user_id: string | null;
}

interface HostedSessionServer {
  auth_session_id: string;
  name: string | null;
  operator_host: string | null;
}

const SESSION_ACTIVITY_WRITES_KEPT = 10_000;
const sessionActivityWrites = new WeakMap<D1Database, Map<string, number>>();
export const DELETE_ACCOUNT_ACTIVE_DAYS_SQL = "DELETE FROM account_active_days WHERE account_id = ?";

export const CLOSE_ACCOUNT_USER_SQL = `UPDATE users
  SET email = ?3, identity_key = ?4, name = NULL, avatar_url = NULL, chat_color = NULL, analytics_enabled = 0,
      analytics_region_default = NULL, deletion_scheduled_at = NULL, deletion_lease_until = NULL, deletion_attempts = 0,
      deleted_at = ?2, updated_at = ?2
  WHERE id = ?1 AND deleted_at IS NULL AND deletion_scheduled_at IS NOT NULL`;

export const STOP_CLOSED_ACCOUNT_EVENTS_SQL = `UPDATE billing_analytics_events
  SET status = 'rejected', next_attempt_at = 0, claimed_at = NULL, claim_token = NULL,
      last_error = 'profile_deleted', updated_at = ?2
  WHERE profile_id = ?1 AND status IN ('pending', 'sending', 'uncertain', 'rejected')`;

export const CLEAR_CLOSED_ACCOUNT_EVENTS_SQL =
  "UPDATE billing_analytics_events SET profile_id = NULL WHERE profile_id = ?";

export function deletedAccountEmail(userId: string): string {
  return `deleted-${userId}@deleted.openbot.invalid`;
}

class AuthDatabase extends Context.Service<AuthDatabase, D1Database>()("auth-api/D1AuthRepository/Database") {}
export class AuthStoreError extends Schema.TaggedError<AuthStoreError>()("AuthStoreError", {
  message: Schema.String,
  retryAfterSeconds: Schema.optional(Schema.Number),
}) {}

const SESSION_ANSWER_RETRY_AFTER_SECONDS = 5;
function sessionAnswerUnavailable(): AuthStoreError {
  return new AuthStoreError({
    message: "The account session could not be checked.",
    retryAfterSeconds: SESSION_ANSWER_RETRY_AFTER_SECONDS,
  });
}

function revokedSessionUsers(rows: readonly RevokeBatchRow[]): { id: string; user_id: string }[] {
  return rows.flatMap(({ id, user_id }) => (id !== undefined && user_id !== undefined ? [{ id, user_id }] : []));
}

function revokedSessionIds(rows: readonly RevokeBatchRow[]): { id: string }[] {
  return rows.flatMap(({ id }) => (id !== undefined ? [{ id }] : []));
}

function signinStoreFailure(): AuthStoreError {
  return new AuthStoreError({ message: "Account store operation failed." });
}

function storeCall<A>(operation: () => Promise<A>): Effect.Effect<A, AuthStoreError> {
  return Effect.tryPromise({
    try: operation,
    catch: () => new AuthStoreError({ message: "Account store operation failed." }),
  });
}

const selectSessionRow = Effect.fn("D1AuthRepository.selectSessionRow")(function* <T>(
  database: D1Database,
  sql: string,
  tokenHash: string,
  now: number,
  reads: SessionReads,
): Effect.fn.Return<T | null, AuthStoreError> {
  if (reads === "replica") {
    const row = yield* storeCall(() =>
      replicaD1(database)
        .prepare(sql)
        .bind(tokenHash, now, now - SESSION_IDLE_TIMEOUT_MS)
        .first<T>(),
    );
    if (row) return row;
    return yield* storeCall(() =>
      primaryD1(database)
        .prepare(sql)
        .bind(tokenHash, now, now - SESSION_IDLE_TIMEOUT_MS)
        .first<T>(),
    );
  }
  return yield* storeCall(() =>
    primaryD1(database)
      .prepare(sql)
      .bind(tokenHash, now, now - SESSION_IDLE_TIMEOUT_MS)
      .first<T>(),
  );
});
function activityWritesOf(database: D1Database): Map<string, number> {
  const known = sessionActivityWrites.get(database);
  if (known) return known;
  const writes = new Map<string, number>();
  sessionActivityWrites.set(database, writes);
  return writes;
}

function claimSessionActivityWrite(
  writes: Map<string, number>,
  key: string,
  lastUsedAt: number,
  activityCutoff: number,
  now: number,
): boolean {
  if (lastUsedAt > activityCutoff) return false;
  const writtenAt = writes.get(key);
  if (writtenAt !== undefined && writtenAt > activityCutoff) return false;
  if (writes.size >= SESSION_ACTIVITY_WRITES_KEPT) writes.clear();
  writes.set(key, now);
  return true;
}

function writeSessionActivity(
  database: D1Database,
  key: string,
  lastUsedAt: number,
  now: number,
  write: (activityCutoff: number) => Promise<unknown>,
): Effect.Effect<void, AuthStoreError> {
  const activityCutoff = now - SESSION_ACTIVITY_UPDATE_INTERVAL_MS;
  const writes = activityWritesOf(database);
  if (!claimSessionActivityWrite(writes, key, lastUsedAt, activityCutoff, now)) return Effect.void;
  return storeCall(() => write(activityCutoff)).pipe(
    Effect.asVoid,
    Effect.tapError(() => Effect.sync(() => writes.delete(key))),
  );
}

export const updateSessionActivity = Effect.fn("D1AuthRepository.updateSessionActivity")(function* (
  database: D1Database,
  tokenHash: string,
  lastUsedAt: number,
  now: number,
): Effect.fn.Return<void, AuthStoreError> {
  yield* writeSessionActivity(database, `token:${tokenHash}`, lastUsedAt, now, (activityCutoff) =>
    database
      .prepare("UPDATE auth_sessions SET last_used_at = ? WHERE token_hash = ? AND last_used_at <= ?")
      .bind(now, tokenHash, activityCutoff)
      .run(),
  );
});

export class D1AuthRepository implements AuthRepository {
  readonly #layer: Layer.Layer<AuthDatabase>;
  readonly #sessionCache: SessionCache | null;
  readonly #sessionTruth: SessionTruth | null;
  readonly #activity: SessionActivity | null;
  readonly #remoteSessionEnds: RemoteSessionEndPush | null;
  readonly #signin: SigninStore;
  readonly #ownerSharing: SessionOwnerSharing;
  readonly #hosts: D1Database;
  readonly #hostTruth: D1Database | null;
  constructor(database: D1Database, options: D1AuthRepositoryOptions = {}) {
    this.#layer = Layer.succeed(AuthDatabase, database);
    this.#hostTruth = options.hostTruth ?? null;
    this.#hosts = this.#hostTruth ?? options.hosts ?? database;
    this.#sessionCache = options.sessionCache ?? null;
    this.#sessionTruth = options.sessionTruth ?? null;
    this.#activity = options.activity ?? options.sessionTruth?.activity ?? null;
    this.#remoteSessionEnds = options.remoteSessionEnds ?? null;
    this.#signin = options.signin ?? new SigninStore(database);
    this.#ownerSharing = options.ownerSharing ?? "isolate";
  }

  readonly #bindingHost = Effect.fn("D1AuthRepository.bindingHost")(function* (
    this: D1AuthRepository,
    hostId: string,
  ): Effect.fn.Return<HostBindingHost | null, AuthStoreError> {
    return yield* storeCall(() =>
      this.#hosts
        .prepare("SELECT device_public_key, owner_user_id FROM remote_hosts WHERE host_id = ?")
        .bind(hostId)
        .first<HostBindingHost>(),
    );
  });

  #endsRemoteSessions(): boolean {
    return this.#remoteSessionEnds !== null || this.#hostTruth !== null;
  }

  readonly #revokeThenEndOnHost = Effect.fn("D1AuthRepository.revokeThenEndOnHost")(function* (
    this: D1AuthRepository,
    hosts: D1Database,
    revoke: D1PreparedStatement,
    now: number,
  ): Effect.fn.Return<readonly RevokeBatchRow[], AuthStoreError, AuthDatabase> {
    const database = yield* AuthDatabase;
    const revoked = (yield* storeCall(() => revoke.all<RevokeBatchRow>())).results ?? [];
    const ids = revoked.flatMap((row) => (row.id ? [row.id] : []));
    if (ids.length === 0) return revoked;
    const sessions = yield* storeCall(() =>
      primaryD1(database).prepare(REVOKED_ACCOUNT_SESSIONS_SQL).bind(JSON.stringify(ids)).all<RevokedAccountSession>(),
    );
    yield* endRemoteSessionsOnHost(
      hosts,
      this.#remoteSessionEnds,
      revokedAccountRemoteSessions(sessions.results ?? []),
      now,
    ).pipe(
      Effect.catch(() =>
        Effect.sync(() => console.warn("Host remote session end failed after account session revoke.")),
      ),
    );
    return revoked;
  });

  readonly #revokeEndingRemoteSessions = Effect.fn("D1AuthRepository.revokeEndingRemoteSessions")(function* (
    this: D1AuthRepository,
    revoke: D1PreparedStatement,
    revoking: string,
    binds: readonly (string | number)[],
    now: number,
  ): Effect.fn.Return<readonly RevokeBatchRow[], AuthStoreError, AuthDatabase> {
    if (this.#hostTruth) return yield* this.#revokeThenEndOnHost(this.#hostTruth, revoke, now);
    const push = this.#remoteSessionEnds;
    if (!push) return (yield* storeCall(() => revoke.all<RevokeBatchRow>())).results ?? [];
    const database = yield* AuthDatabase;
    const scope = boundRemoteSessions(revoking, binds);
    const open = yield* storeCall(() =>
      openRemoteSessionsStatement(replicaD1(database), scope).all<EndedRemoteSession>(),
    );
    const sessions = open.results ?? [];
    const pushed = yield* push.push(database, sessions, now);
    const results = yield* storeCall(() =>
      database.batch<RevokeBatchRow>([
        ...pushed.kept,
        missedRemoteSessionEndsStatement(database, scope, sessions, now),
        endRemoteSessionsStatement(database, scope, now),
        revoke,
      ]),
    );
    yield* pushed.committed((results.at(-3)?.meta.changes ?? 0) > 0);
    return results.at(-1)?.results ?? [];
  });

  readonly #readSession = Effect.fn("D1AuthRepository.readSession")(function* (
    this: D1AuthRepository,
    locator: SessionLocator,
    now: number,
    reads: SessionReads,
    userId?: string,
  ): Effect.fn.Return<CachedSession | null, AuthStoreError, AuthDatabase> {
    const database = yield* AuthDatabase;
    const value = "tokenHash" in locator ? locator.tokenHash : locator.sessionId;
    const sql = sessionUserSql(locator);
    const cache = reads === "strict" ? null : this.#sessionCache;
    const lookup = cache ? yield* cache.lookup(sessionCacheKey(locator), now) : null;
    if (lookup?.cached) return lookup.cached;
    const mark = lookup?.mark ?? null;
    const truth = this.#sessionTruth;
    if (truth?.source === "object") {
      if ("tokenHash" in locator) {
        const owner = yield* this.#tokenOwner(database, locator.tokenHash, cache, now);
        return owner ? yield* this.#objectSession(truth, locator, owner, cache, mark, now) : null;
      }
      if (userId) {
        const owner = { userId, sessionId: locator.sessionId, createdAt: null };
        return yield* this.#objectSession(truth, locator, owner, cache, mark, now);
      }
    }
    const firstReads = reads === "strict" || (reads === "primary" && mark === null) ? "primary" : "replica";
    const select = Effect.gen(function* () {
      const first = yield* selectSessionRow<SessionUserRow>(database, sql, value, now, firstReads);
      if (
        first &&
        cache &&
        mark !== null &&
        firstReads === "replica" &&
        cache.recentlyChanged(first.session_id, first.id, now)
      ) {
        return yield* selectSessionRow<SessionUserRow>(database, sql, value, now, "primary");
      }
      return first;
    });
    let row: SessionUserRow | null;
    if (truth?.read && userId && "sessionId" in locator && cache && mark !== null) {
      const sessionId = locator.sessionId;
      const wait = truth.readWait();
      truth.count(`read.at.${wait.at}`, now);
      if (wait.far) truth.count("read.far", now);
      const picked = yield* pickSession(
        truth.read({
          userId,
          sessionId,
          now,
          changedSince: (at) => cache.changedAfter(sessionId, userId, at),
        }),
        select,
        wait.ms,
        () => {
          truth.count("read.slow", now);
          truth.count(`read.slow.at.${wait.at}`, now);
          if (wait.far) truth.count("read.slow.far", now);
        },
      );
      if (picked.truth) {
        const valid = picked.truth;
        if (this.#activity) {
          this.#activity({ kind: "auth", userId, sessionId, lastUsedAt: valid.usedAt, now });
        } else {
          if (laterUtcDay(valid.usedAt, now)) yield* this.#updateSessionActivityEffect(sessionId, valid.usedAt, now);
          truth.touched({ userId, sessionId, lastUsedAt: valid.usedAt, now });
        }
        truth.verifyRead({ sessionId, now, session: valid });
        const session: CachedSession = {
          sessionId,
          ...(valid.tokenHash === undefined ? {} : { tokenHash: valid.tokenHash }),
          user: mapUser(valid.user),
          expiresAt: valid.expiresAt,
          mobile: valid.mobile,
        };
        yield* cache.store(sessionCacheKey(locator), session, mark, now);
        return session;
      }
      row = picked.row;
    } else {
      row = yield* select;
    }
    if (!row) {
      this.#sessionTruth?.compareAuth({ locator, now, found: null });
      return null;
    }
    if (this.#activity) {
      this.#activity({ kind: "auth", userId: row.id, sessionId: row.session_id, lastUsedAt: row.last_used_at, now });
    } else {
      yield* this.#updateSessionActivityEffect(row.session_id, row.last_used_at, now);
      this.#sessionTruth?.touched({ userId: row.id, sessionId: row.session_id, lastUsedAt: row.last_used_at, now });
    }
    this.#sessionTruth?.compareAuth({
      locator,
      now,
      found: { userId: row.id, sessionId: row.session_id, mobile: row.mobile === 1 },
    });
    const session = cachedSession(row);
    if (cache && lookup?.mark != null) yield* cache.store(sessionCacheKey(locator), session, lookup.mark, now);
    return session;
  });

  readonly #tokenOwner = Effect.fn("D1AuthRepository.tokenOwner")(function* (
    this: D1AuthRepository,
    database: D1Database,
    tokenHash: string,
    cache: SessionCache | null,
    now: number,
  ): Effect.fn.Return<{ userId: string; sessionId: string; createdAt: number | null } | null, AuthStoreError> {
    const owner = yield* Effect.result(sessionTokenOwner(database, "auth", tokenHash, this.#ownerSharing));
    if (Result.isSuccess(owner)) return owner.success;
    const recent = cache ? yield* cache.recent(`token:${tokenHash}`, now) : null;
    if (recent) return { userId: recent.user.id, sessionId: recent.sessionId, createdAt: null };
    return yield* sessionAnswerUnavailable();
  });

  readonly #objectSession = Effect.fn("D1AuthRepository.objectSession")(function* (
    this: D1AuthRepository,
    truth: SessionTruth,
    locator: SessionLocator,
    owner: { userId: string; sessionId: string; createdAt: number | null },
    cache: SessionCache | null,
    mark: number | null,
    now: number,
  ): Effect.fn.Return<CachedSession | null, AuthStoreError> {
    const { userId, sessionId } = owner;
    const answered = yield* Effect.result(
      truth.answer({
        userId,
        sessionId,
        now,
        createdAt: owner.createdAt,
        changedSince: cache && mark !== null ? (at) => cache.changedAfter(sessionId, userId, at) : () => false,
        shared: cache !== null && mark !== null,
      }),
    );
    const live = yield* CheckingLiveCredential;
    const checkedAt = live ? Date.now() : now;
    if (Result.isFailure(answered)) return yield* this.#recentAnswer(locator, cache, checkedAt);
    const valid = answered.success;
    if (!valid || (live && valid.expiresAt <= checkedAt)) return null;
    if (live && valid.usedAt <= checkedAt - SESSION_IDLE_TIMEOUT_MS) return yield* sessionAnswerUnavailable();
    const tokenHash = valid.tokenHash ?? ("tokenHash" in locator ? locator.tokenHash : undefined);
    if (tokenHash) (yield* RequestSessionOwners)?.set(tokenHash, userId);
    if (this.#activity) this.#activity({ kind: "auth", userId, sessionId, lastUsedAt: valid.usedAt, now });
    else truth.touched({ userId, sessionId, lastUsedAt: valid.usedAt, now });
    const session: CachedSession = {
      sessionId,
      ...(tokenHash === undefined ? {} : { tokenHash }),
      user: mapUser(valid.user),
      expiresAt: valid.expiresAt,
      mobile: valid.mobile,
    };
    if (cache) {
      yield* cache.store(sessionCacheKey(locator), session, mark ?? 0, now);
      if ("tokenHash" in locator) yield* cache.store(`session:${sessionId}`, session, mark ?? 0, now);
    }
    return session;
  });

  readonly #recentAnswer = Effect.fn("D1AuthRepository.recentAnswer")(function* (
    this: D1AuthRepository,
    locator: SessionLocator,
    cache: SessionCache | null,
    now: number,
  ): Effect.fn.Return<CachedSession, AuthStoreError> {
    const recent = cache ? yield* cache.recent(sessionCacheKey(locator), now) : null;
    if (recent) return recent;
    return yield* sessionAnswerUnavailable();
  });

  readonly #truthChanged = (userIds: readonly (string | null | undefined)[], now: number): Effect.Effect<void> =>
    this.#sessionTruth ? this.#sessionTruth.changedNow(userIds, now) : Effect.void;

  readonly #sessionsChanged = Effect.fn("D1AuthRepository.sessionsChanged")(function* (
    this: D1AuthRepository,
    changed: { keys?: readonly SessionCacheKey[]; subjects: readonly SessionCacheSubject[] },
    now: number,
  ): Effect.fn.Return<void> {
    yield* this.#truthChanged(subjectIds(changed.subjects, "user:"), now);
    if (this.#sessionTruth) yield* this.#sessionTruth.forget(subjectIds(changed.subjects, "session:"), now);
    if (this.#sessionCache) yield* this.#sessionCache.forget(changed, now);
  });

  readonly latestEmailChallengeAt = Effect.fn("D1AuthRepository.latestEmailChallengeAt")(function* (
    this: D1AuthRepository,
    email: string,
  ): Effect.fn.Return<number | null, AuthStoreError> {
    return yield* this.#signin.latestChallengeAt(email).pipe(Effect.mapError(signinStoreFailure));
  }).bind(this);

  readonly findEmailChallenge = Effect.fn("D1AuthRepository.findEmailChallenge")(function* (
    this: D1AuthRepository,
    idHash: string,
  ): Effect.fn.Return<EmailChallengeRecord | null, AuthStoreError> {
    const row = yield* this.#signin.findChallenge(idHash).pipe(Effect.mapError(signinStoreFailure));
    return row
      ? {
          email: row.email,
          createdAt: row.created_at,
          expiresAt: row.expires_at,
          consumedAt: row.consumed_at,
          deliveryState: row.delivery_state,
        }
      : null;
  }).bind(this);

  readonly createEmailChallenge = Effect.fn("D1AuthRepository.createEmailChallenge")(function* (
    this: D1AuthRepository,
    input: {
      idHash: string;
      email: string;
      codeHash: string;
      sourceIpHash: string;
      createdAt: number;
      expiresAt: number;
      maxAttempts: number;
    },
  ): Effect.fn.Return<boolean, AuthStoreError> {
    return yield* this.#signin.createChallenge(input).pipe(Effect.mapError(signinStoreFailure));
  }).bind(this);

  readonly completeEmailChallengeDelivery = Effect.fn("D1AuthRepository.completeEmailChallengeDelivery")(function* (
    this: D1AuthRepository,
    idHash: string,
    state: "sent" | "failed",
    now: number,
  ): Effect.fn.Return<void, AuthStoreError> {
    yield* this.#signin.completeDelivery(idHash, state, now).pipe(Effect.mapError(signinStoreFailure));
  }).bind(this);

  readonly verifyEmailChallenge = Effect.fn("D1AuthRepository.verifyEmailChallenge")(
    function* (
      this: D1AuthRepository,
      input: {
        idHash: string;
        codeHash: string;
        now: number;
        session: { id: string; token: string; expiresAt: number };
        device?: MobileAuthDeviceIdentity;
      },
    ): Effect.fn.Return<EmailVerificationResult, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      const challenge = yield* this.#signin
        .verifyChallenge({ idHash: input.idHash, codeHash: input.codeHash, now: input.now })
        .pipe(Effect.mapError(signinStoreFailure));
      if (challenge.status !== "consumed") return { status: challenge.status };

      const { user, created } = yield* this.#upsertEmailUserEffect(challenge.email, input.now);
      const tokenHash = yield* sha256(input.session.token).pipe(
        Effect.mapError(() => new AuthStoreError({ message: "Account store operation failed." })),
      );
      const insertSession = database
        .prepare(
          `INSERT INTO auth_sessions(
          id, user_id, token_hash, expires_at, created_at, last_used_at
        ) VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(input.session.id, user.id, tokenHash, input.session.expiresAt, input.now, input.now);
      const device = input.device;
      if (device) {
        const [created, registered] = yield* storeCall(() =>
          database.batch([
            insertSession,
            ...mobileSessionStatements(database, { now: input.now, session: input.session, device }, null),
            sessionDirectoryEntry(database, "auth", tokenHash),
          ]),
        );
        if (created?.meta.changes !== 1 || registered?.meta.changes !== 1) {
          return yield* new AuthStoreError({ message: "Account store operation failed." });
        }
      } else {
        yield* storeCall(() => database.batch([insertSession, sessionDirectoryEntry(database, "auth", tokenHash)]));
      }
      if (this.#ownerSharing === "colo") {
        const owner = { userId: user.id, sessionId: input.session.id, createdAt: input.now };
        yield* rememberSessionTokenOwner("auth", tokenHash, owner, "colo");
      }
      yield* this.#truthChanged([user.id], input.now);
      return {
        status: "verified",
        session: { sessionToken: input.session.token, user },
        created,
      };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly incrementRateLimit = Effect.fn("D1AuthRepository.incrementRateLimit")(function* (
    this: D1AuthRepository,
    keyHash: string,
    windowStart: number,
    limit: number,
  ): Effect.fn.Return<{ allowed: boolean; count: number; windowStart: number }, AuthStoreError> {
    const count = yield* this.#signin
      .incrementRateLimit(keyHash, windowStart, limit)
      .pipe(Effect.mapError(signinStoreFailure));
    return { allowed: count <= limit, count, windowStart };
  }).bind(this);

  readonly authenticate = Effect.fn("D1AuthRepository.authenticate")(
    function* (
      this: D1AuthRepository,
      sessionToken: string,
      now: number,
      reads: SessionReads = "primary",
    ): Effect.fn.Return<AuthUser | null, AuthStoreError, AuthDatabase> {
      const tokenHash = yield* storeHash(sessionToken);
      const session = yield* this.#readSession({ tokenHash }, now, reads);
      if (session && (yield* CheckingLiveCredential) && session.expiresAt <= Date.now()) return null;
      return session?.user ?? null;
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly authenticateTokenHash = Effect.fn("D1AuthRepository.authenticateTokenHash")(
    function* (
      this: D1AuthRepository,
      tokenHash: string,
      now: number,
      reads: SessionReads = "primary",
    ): Effect.fn.Return<AuthUser | null, AuthStoreError, AuthDatabase> {
      const session = yield* this.#readSession({ tokenHash }, now, reads);
      return session?.user ?? null;
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly authenticateDesktopSession = Effect.fn("D1AuthRepository.authenticateDesktopSession")(
    function* (
      this: D1AuthRepository,
      sessionToken: string,
      now: number,
      reads: SessionReads = "primary",
    ): Effect.fn.Return<AuthUser | null, AuthStoreError, AuthDatabase> {
      const tokenHash = yield* storeHash(sessionToken);
      const session = yield* this.#readSession({ tokenHash }, now, reads);
      return session && !session.mobile ? session.user : null;
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly authenticateSessionId = Effect.fn("D1AuthRepository.authenticateSessionId")(
    function* (
      this: D1AuthRepository,
      sessionId: string,
      userId: string,
      now: number,
      reads: SessionReads = "primary",
    ): Effect.fn.Return<AuthUser | null, AuthStoreError, AuthDatabase> {
      const session = yield* this.#readSession({ sessionId }, now, reads, userId);
      return session && session.user.id === userId ? session.user : null;
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly #sessionTokenHash = Effect.fn("D1AuthRepository.sessionTokenHash")(function* (
    this: D1AuthRepository,
    sessionId: string,
    userId: string,
    now: number,
    reads: SessionReads,
  ): Effect.fn.Return<string | null, AuthStoreError, AuthDatabase> {
    const database = yield* AuthDatabase;
    const read = (target: D1Database | D1DatabaseSession) =>
      storeCall(() =>
        target
          .prepare(
            "SELECT token_hash FROM auth_sessions WHERE id = ? AND user_id = ? AND revoked_at IS NULL AND expires_at > ? LIMIT 1",
          )
          .bind(sessionId, userId, now)
          .first<{ token_hash: string }>(),
      );
    if (reads !== "strict") {
      const copied = yield* read(replicaD1(database));
      if (copied?.token_hash) return copied.token_hash;
    }
    const row = yield* read(primaryD1(database));
    return row?.token_hash ?? null;
  });

  readonly sessionForId = Effect.fn("D1AuthRepository.sessionForId")(
    function* (
      this: D1AuthRepository,
      sessionId: string,
      userId: string,
      now: number,
      reads: SessionReads = "primary",
    ): Effect.fn.Return<{ user: AuthUser; authSessionHash: string } | null, AuthStoreError, AuthDatabase> {
      const session = yield* this.#readSession({ sessionId }, now, reads, userId);
      if (!session || session.user.id !== userId) return null;
      const authSessionHash = session.tokenHash ?? (yield* this.#sessionTokenHash(sessionId, userId, now, reads));
      return authSessionHash ? { user: session.user, authSessionHash } : null;
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly sessionForToken = Effect.fn("D1AuthRepository.sessionForToken")(
    function* (
      this: D1AuthRepository,
      sessionToken: string,
      now: number,
    ): Effect.fn.Return<CachedSession | null, AuthStoreError, AuthDatabase> {
      const tokenHash = yield* storeHash(sessionToken);
      return yield* this.#readSession({ tokenHash }, now, "replica");
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly forgetSessionToken = Effect.fn("D1AuthRepository.forgetSessionToken")(
    function* (
      this: D1AuthRepository,
      sessionToken: string,
      now: number,
    ): Effect.fn.Return<void, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      const tokenHash = yield* storeHash(sessionToken);
      const session = yield* storeCall(() =>
        primaryD1(database)
          .prepare("SELECT id FROM auth_sessions WHERE token_hash = ?")
          .bind(tokenHash)
          .first<{ id: string }>(),
      );
      yield* this.#sessionsChanged(
        {
          keys: session ? [`token:${tokenHash}`, `session:${session.id}`] : [`token:${tokenHash}`],
          subjects: session ? [`session:${session.id}`] : [],
        },
        now,
      );
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly revokeSession = Effect.fn("D1AuthRepository.revokeSession")(
    function* (
      this: D1AuthRepository,
      sessionToken: string,
      now: number,
    ): Effect.fn.Return<void, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      const tokenHash = yield* sha256(sessionToken).pipe(
        Effect.mapError(() => new AuthStoreError({ message: "Account store operation failed." })),
      );
      const revoke = database
        .prepare("UPDATE auth_sessions SET revoked_at = ? WHERE token_hash = ? RETURNING id, user_id")
        .bind(now, tokenHash);
      const revoked = this.#endsRemoteSessions()
        ? revokedSessionUsers(yield* this.#revokeEndingRemoteSessions(revoke, "token_hash = ?", [tokenHash], now))
        : (yield* storeCall(() => revoke.all<{ id: string; user_id: string }>())).results;
      yield* this.#truthChanged(
        revoked.map((row) => row.user_id),
        now,
      );
      yield* this.#sessionsChanged(
        {
          keys: [`token:${tokenHash}`, ...revoked.map((row): SessionCacheKey => `session:${row.id}`)],
          subjects: revoked.map((row): SessionCacheSubject => `session:${row.id}`),
        },
        now,
      );
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly revokeMobileSession = Effect.fn("D1AuthRepository.revokeMobileSession")(
    function* (
      this: D1AuthRepository,
      sessionToken: string,
      now: number,
    ): Effect.fn.Return<boolean, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      const tokenHash = yield* sha256(sessionToken).pipe(
        Effect.mapError(() => new AuthStoreError({ message: "Account store operation failed." })),
      );
      const revoke = database
        .prepare(
          `UPDATE auth_sessions SET revoked_at = ?
         WHERE token_hash = ? AND revoked_at IS NULL
           AND id IN (SELECT session_id FROM mobile_auth_sessions)
         RETURNING id, user_id`,
        )
        .bind(now, tokenHash);
      const result = this.#endsRemoteSessions()
        ? (revokedSessionUsers(
            yield* this.#revokeEndingRemoteSessions(
              revoke,
              "token_hash = ? AND id IN (SELECT session_id FROM mobile_auth_sessions)",
              [tokenHash],
              now,
            ),
          )[0] ?? null)
        : yield* storeCall(() => revoke.first<{ id: string; user_id: string }>());
      yield* this.#truthChanged([result?.user_id], now);
      if (result)
        yield* this.#sessionsChanged({ keys: [`token:${tokenHash}`], subjects: [`session:${result.id}`] }, now);
      return result !== null;
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly updateUserName = Effect.fn("D1AuthRepository.updateUserName")(
    function* (
      this: D1AuthRepository,
      userId: string,
      name: string,
      now: number,
    ): Effect.fn.Return<AuthUser, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      const row = yield* storeCall(() =>
        database
          .prepare(
            `UPDATE users SET name = ?, updated_at = ?
         WHERE id = ?
         RETURNING id, email, name, avatar_url, analytics_enabled, chat_color, follow_up_preferences`,
          )
          .bind(name, now, userId)
          .first<UserRow>(),
      );
      yield* this.#sessionsChanged({ subjects: [`user:${userId}`] }, now);
      if (!row) return yield* new AuthStoreError({ message: "User not found." });
      return mapUser(row);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly updateUserAnalytics = Effect.fn("D1AuthRepository.updateUserAnalytics")(
    function* (
      this: D1AuthRepository,
      userId: string,
      enabled: boolean,
      answeredAt: number,
      now: number,
    ): Effect.fn.Return<AuthUser, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      yield* storeCall(() =>
        database
          .prepare(
            `UPDATE users SET analytics_enabled = ?, analytics_answered_at = ?, updated_at = ?
         WHERE id = ? AND (analytics_answered_at IS NULL OR analytics_answered_at <= ?)`,
          )
          .bind(enabled ? 1 : 0, answeredAt, now, userId, answeredAt)
          .run(),
      );
      yield* this.#sessionsChanged({ subjects: [`user:${userId}`] }, now);
      const row = yield* storeCall(() =>
        database
          .prepare(
            "SELECT id, email, name, avatar_url, analytics_enabled, chat_color, follow_up_preferences FROM users WHERE id = ?",
          )
          .bind(userId)
          .first<UserRow>(),
      );
      if (!row) return yield* new AuthStoreError({ message: "User not found." });
      if (row.analytics_enabled === 0) {
        yield* storeCall(() => database.prepare(DELETE_ACCOUNT_ACTIVE_DAYS_SQL).bind(userId).run());
      }
      return mapUser(row);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly readUserAnalytics = Effect.fn("D1AuthRepository.readUserAnalytics")(
    function* (
      this: D1AuthRepository,
      userId: string,
      reads: "primary" | "replica" = "primary",
    ): Effect.fn.Return<AnalyticsSetting | null, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      const select = (target: Pick<D1Database, "prepare">) =>
        storeCall(() =>
          target
            .prepare(
              "SELECT analytics_enabled, analytics_region_default FROM users WHERE id = ? AND deleted_at IS NULL",
            )
            .bind(userId)
            .first<{ analytics_enabled: number | null; analytics_region_default: number | null }>(),
        );
      const row =
        reads === "replica"
          ? ((yield* select(clientReplicaD1(database) ?? replicaD1(database))) ?? (yield* select(database)))
          : yield* select(database);
      if (!row) return null;
      return {
        enabled: row.analytics_enabled === null ? null : row.analytics_enabled === 1,
        regionDefault: row.analytics_region_default === null ? null : row.analytics_region_default === 1,
      };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly recordUserAnalyticsRegion = Effect.fn("D1AuthRepository.recordUserAnalyticsRegion")(
    function* (
      this: D1AuthRepository,
      userId: string,
      onByDefault: boolean,
    ): Effect.fn.Return<void, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      const value = onByDefault ? 1 : 0;
      yield* storeCall(() =>
        database
          .prepare(
            `UPDATE users SET analytics_region_default = ?
         WHERE id = ? AND deleted_at IS NULL AND analytics_region_default IS NOT ?`,
          )
          .bind(value, userId, value)
          .run(),
      );
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly updateUserChatColor = Effect.fn("D1AuthRepository.updateUserChatColor")(
    function* (
      this: D1AuthRepository,
      userId: string,
      chatColor: AvatarColor | null,
      now: number,
    ): Effect.fn.Return<AuthUser, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      const row = yield* storeCall(() =>
        database
          .prepare(
            `UPDATE users SET chat_color = ?, updated_at = ?
         WHERE id = ?
         RETURNING id, email, name, avatar_url, analytics_enabled, chat_color, follow_up_preferences`,
          )
          .bind(chatColor, now, userId)
          .first<UserRow>(),
      );
      yield* this.#sessionsChanged({ subjects: [`user:${userId}`] }, now);
      if (!row) return yield* new AuthStoreError({ message: "User not found." });
      return mapUser(row);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly updateUserFollowUpPreferences = Effect.fn("D1AuthRepository.updateUserFollowUpPreferences")(
    function* (
      this: D1AuthRepository,
      userId: string,
      preferences: FollowUpPreferences,
      now: number,
    ): Effect.fn.Return<AuthUser | null, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      const next = { ...preferences, revision: preferences.revision + 1 };
      const row = yield* storeCall(() =>
        database
          .prepare(
            `UPDATE users SET follow_up_preferences = ?, updated_at = ?
         WHERE id = ? AND deleted_at IS NULL
           AND COALESCE(json_extract(follow_up_preferences, '$.revision'), 0) = ?
         RETURNING id, email, name, avatar_url, analytics_enabled, chat_color, follow_up_preferences`,
          )
          .bind(JSON.stringify(next), now, userId, preferences.revision)
          .first<UserRow>(),
      );
      if (!row) return null;
      yield* this.#sessionsChanged({ subjects: [`user:${userId}`] }, now);
      return mapUser(row);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly updateUserAvatar = Effect.fn("D1AuthRepository.updateUserAvatar")(
    function* (
      this: D1AuthRepository,
      userId: string,
      avatarUrl: string | null,
      expectedAvatarUrl: string | null,
      now: number,
    ): Effect.fn.Return<AuthUser | null, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      const row = yield* storeCall(() =>
        database
          .prepare(
            `UPDATE users SET avatar_url = ?, updated_at = ?
         WHERE id = ? AND avatar_url IS ?
         RETURNING id, email, name, avatar_url, analytics_enabled, chat_color, follow_up_preferences`,
          )
          .bind(avatarUrl, now, userId, expectedAvatarUrl)
          .first<UserRow>(),
      );
      if (row) yield* this.#sessionsChanged({ subjects: [`user:${userId}`] }, now);
      return row ? mapUser(row) : null;
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly createTeamAuthTicket = Effect.fn("D1AuthRepository.createTeamAuthTicket")(
    function* (
      this: D1AuthRepository,
      input: {
        ticketHash: string;
        userId: string;
        serverId: string;
        createdAt: number;
        expiresAt: number;
      },
    ): Effect.fn.Return<void, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      yield* storeCall(() =>
        database
          .prepare(
            `INSERT INTO team_auth_tickets(
          ticket_hash, user_id, server_id, created_at, expires_at
        ) VALUES (?, ?, ?, ?, ?)`,
          )
          .bind(input.ticketHash, input.userId, input.serverId, input.createdAt, input.expiresAt)
          .run(),
      );
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly replaceMobileAuthTicket = Effect.fn("D1AuthRepository.replaceMobileAuthTicket")(
    function* (
      this: D1AuthRepository,
      input: {
        host?: MobileConnectHostBinding | undefined;
        ticketHash: string;
        userId: string;
        serverId: string;
        createdAt: number;
        expiresAt: number;
      },
    ): Effect.fn.Return<void, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      yield* storeCall(() =>
        database.batch([
          database
            .prepare(
              `UPDATE team_auth_tickets SET consumed_at = ?
           WHERE user_id = ? AND server_id = ? AND consumed_at IS NULL`,
            )
            .bind(input.createdAt, input.userId, input.serverId),
          database
            .prepare(
              `INSERT INTO team_auth_tickets(
            ticket_hash, user_id, server_id, created_at, expires_at, mobile_host_id, mobile_host_fingerprint
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            )
            .bind(
              input.ticketHash,
              input.userId,
              input.serverId,
              input.createdAt,
              input.expiresAt,
              input.host?.hostId ?? null,
              input.host?.fingerprint ?? null,
            ),
        ]),
      );
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly cancelMobileAuthTickets = Effect.fn("D1AuthRepository.cancelMobileAuthTickets")(
    function* (
      this: D1AuthRepository,
      input: { userId: string; serverId: string; hostId: string; now: number },
    ): Effect.fn.Return<void, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      yield* storeCall(() =>
        database
          .prepare(
            `UPDATE team_auth_tickets SET consumed_at = ?
         WHERE user_id = ? AND server_id = ? AND mobile_host_id = ? AND consumed_at IS NULL`,
          )
          .bind(input.now, input.userId, input.serverId, input.hostId)
          .run(),
      );
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly redeemTeamAuthTicket = Effect.fn("D1AuthRepository.redeemTeamAuthTicket")(
    function* (
      this: D1AuthRepository,
      input: { ticketHash: string; serverId: string; now: number },
    ): Effect.fn.Return<AuthUser | null, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      const consumed = yield* storeCall(() =>
        database
          .prepare(
            `UPDATE team_auth_tickets SET consumed_at = ?
         WHERE ticket_hash = ? AND server_id = ? AND consumed_at IS NULL AND expires_at > ?`,
          )
          .bind(input.now, input.ticketHash, input.serverId, input.now)
          .run(),
      );
      if (consumed.meta.changes !== 1) return null;
      const row = yield* storeCall(() =>
        database
          .prepare(
            `SELECT users.id, users.email, users.name, users.avatar_url, users.analytics_enabled, users.chat_color, NULL AS follow_up_preferences
         FROM team_auth_tickets
         JOIN users ON users.id = team_auth_tickets.user_id
         WHERE team_auth_tickets.ticket_hash = ?`,
          )
          .bind(input.ticketHash)
          .first<UserRow>(),
      );
      return row ? mapUser(row) : null;
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly redeemMobileAuthTicket = Effect.fn("D1AuthRepository.redeemMobileAuthTicket")(
    function* (
      this: D1AuthRepository,
      input: {
        ticketHash: string;
        serverId: string;
        now: number;
        session: { id: string; token: string; expiresAt: number };
        device: MobileAuthDeviceIdentity;
      },
    ): Effect.fn.Return<MobileAuthSessionResult | null, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      const ticket = yield* storeCall(() =>
        database
          .prepare(
            `SELECT t.mobile_host_id AS host_id, t.mobile_host_fingerprint AS host_fingerprint, t.user_id
       FROM team_auth_tickets t
       WHERE t.ticket_hash = ? AND t.server_id = ? AND t.consumed_at IS NULL AND t.expires_at > ?`,
          )
          .bind(input.ticketHash, input.serverId, input.now)
          .first<HostBindingLink>(),
      );
      const ticketHost = ticket?.host_id ? yield* this.#bindingHost(ticket.host_id) : null;
      const binding: HostBindingRow | null = ticket
        ? {
            ...ticket,
            device_public_key: ticketHost?.device_public_key ?? null,
            owner_user_id: ticketHost?.owner_user_id ?? null,
          }
        : null;
      if (!binding || !(yield* hostBindingMatches(binding))) return null;
      const tokenHash = yield* storeHash(input.session.token);
      const createSession = this.#hostTruth
        ? database
            .prepare(
              `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at)
               SELECT ?, user_id, ?, ?, ?, ?
               FROM team_auth_tickets
               WHERE ticket_hash = ? AND server_id = ? AND consumed_at IS NULL AND expires_at > ? AND user_id = ?`,
            )
            .bind(
              input.session.id,
              tokenHash,
              input.session.expiresAt,
              input.now,
              input.now,
              input.ticketHash,
              input.serverId,
              input.now,
              binding.user_id,
            )
        : database
            .prepare(
              `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at)
           SELECT ?, user_id, ?, ?, ?, ?
           FROM team_auth_tickets
           WHERE ticket_hash = ? AND server_id = ? AND consumed_at IS NULL AND expires_at > ?
             AND (mobile_host_id IS NULL OR EXISTS (
               SELECT 1 FROM remote_hosts h
               WHERE h.host_id = team_auth_tickets.mobile_host_id
                 AND h.owner_user_id = team_auth_tickets.user_id AND h.device_public_key = ?
             ))`,
            )
            .bind(
              input.session.id,
              tokenHash,
              input.session.expiresAt,
              input.now,
              input.now,
              input.ticketHash,
              input.serverId,
              input.now,
              binding.device_public_key,
            );
      const [created, registered, , , consumed] = yield* storeCall(() =>
        database.batch([
          createSession,
          ...mobileSessionStatements(database, input, null),
          database
            .prepare(
              `UPDATE team_auth_tickets SET consumed_at = ?
           WHERE ticket_hash = ? AND server_id = ? AND consumed_at IS NULL AND expires_at > ?`,
            )
            .bind(input.now, input.ticketHash, input.serverId, input.now),
          sessionDirectoryEntry(database, "auth", tokenHash),
        ]),
      );
      yield* this.#truthChanged([binding.user_id], input.now);
      if (created?.meta.changes !== 1 || registered?.meta.changes !== 1 || consumed?.meta.changes !== 1) return null;
      return yield* this.#mobileSessionResult(input, binding);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly replaceMobileConnectLink = Effect.fn("D1AuthRepository.replaceMobileConnectLink")(
    function* (
      this: D1AuthRepository,
      input: {
        linkHash: string;
        desktopSessionToken: string;
        userId: string;
        host: MobileConnectHostBinding;
        createdAt: number;
      },
    ): Effect.fn.Return<boolean, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      if (this.#hostTruth) return yield* this.#replaceMobileConnectLinkOnHost(this.#hostTruth, input);
      const host = yield* storeCall(() =>
        database
          .prepare("SELECT device_public_key, owner_user_id FROM remote_hosts WHERE host_id = ?")
          .bind(input.host.hostId)
          .first<Pick<HostBindingRow, "device_public_key" | "owner_user_id">>(),
      );
      if (
        !host ||
        !(yield* hostBindingMatches({
          ...host,
          host_id: input.host.hostId,
          host_fingerprint: input.host.fingerprint,
          user_id: input.userId,
        }))
      )
        return false;
      const desktopTokenHash = yield* storeHash(input.desktopSessionToken);
      const [inserted] = yield* storeCall(() =>
        database.batch([
          database
            .prepare(
              `INSERT INTO mobile_connect_links(
             link_hash, user_id, desktop_session_id, host_id, host_fingerprint, created_at
           )
           SELECT ?, s.user_id, s.id, h.host_id, ?, ?
           FROM auth_sessions s
           JOIN remote_hosts h ON h.host_id = ? AND h.owner_user_id = s.user_id AND h.device_public_key = ?
           WHERE s.token_hash = ? AND s.user_id = ? AND s.revoked_at IS NULL AND s.expires_at > ?
             AND NOT EXISTS (SELECT 1 FROM mobile_auth_sessions m WHERE m.session_id = s.id)`,
            )
            .bind(
              input.linkHash,
              input.host.fingerprint,
              input.createdAt,
              input.host.hostId,
              host.device_public_key,
              desktopTokenHash,
              input.userId,
              input.createdAt,
            ),
          database
            .prepare(
              `UPDATE mobile_connect_links SET revoked_at = ?
           WHERE user_id = ? AND host_id = ? AND revoked_at IS NULL AND link_hash <> ?
             AND EXISTS (SELECT 1 FROM mobile_connect_links WHERE link_hash = ?)`,
            )
            .bind(input.createdAt, input.userId, input.host.hostId, input.linkHash, input.linkHash),
        ]),
      );
      return d1Wrote(inserted);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly #replaceMobileConnectLinkOnHost = Effect.fn("D1AuthRepository.replaceMobileConnectLinkOnHost")(function* (
    this: D1AuthRepository,
    hosts: D1Database,
    input: {
      linkHash: string;
      desktopSessionToken: string;
      userId: string;
      host: MobileConnectHostBinding;
      createdAt: number;
    },
  ): Effect.fn.Return<boolean, AuthStoreError, AuthDatabase> {
    const database = yield* AuthDatabase;
    const host = yield* this.#bindingHost(input.host.hostId);
    if (
      !host ||
      !(yield* hostBindingMatches({
        ...host,
        host_id: input.host.hostId,
        host_fingerprint: input.host.fingerprint,
        user_id: input.userId,
      }))
    )
      return false;
    const desktopTokenHash = yield* storeHash(input.desktopSessionToken);
    const desktop = yield* storeCall(() =>
      database
        .prepare(
          `SELECT s.id FROM auth_sessions s
           WHERE s.token_hash = ? AND s.user_id = ? AND s.revoked_at IS NULL AND s.expires_at > ?
             AND NOT EXISTS (SELECT 1 FROM mobile_auth_sessions m WHERE m.session_id = s.id)`,
        )
        .bind(desktopTokenHash, input.userId, input.createdAt)
        .first<{ id: string }>(),
    );
    if (!desktop) return false;
    const [inserted] = yield* storeCall(() =>
      hosts.batch([
        hosts
          .prepare(
            `INSERT INTO mobile_connect_links(
               link_hash, user_id, desktop_session_id, host_id, host_fingerprint, created_at
             )
             SELECT ?, owner_user_id, ?, host_id, ?, ?
             FROM remote_hosts
             WHERE host_id = ? AND owner_user_id = ? AND device_public_key = ?`,
          )
          .bind(
            input.linkHash,
            desktop.id,
            input.host.fingerprint,
            input.createdAt,
            input.host.hostId,
            input.userId,
            host.device_public_key,
          ),
        hosts
          .prepare(
            `UPDATE mobile_connect_links SET revoked_at = ?
             WHERE user_id = ? AND host_id = ? AND revoked_at IS NULL AND link_hash <> ?
               AND EXISTS (SELECT 1 FROM mobile_connect_links WHERE link_hash = ?)`,
          )
          .bind(input.createdAt, input.userId, input.host.hostId, input.linkHash, input.linkHash),
      ]),
    );
    return d1Wrote(inserted);
  });

  readonly revokeMobileConnectLink = Effect.fn("D1AuthRepository.revokeMobileConnectLink")(
    function* (
      this: D1AuthRepository,
      input: { userId: string; hostId: string; now: number },
    ): Effect.fn.Return<void, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      const [revoked] = this.#hostTruth
        ? [yield* this.#revokeMobileConnectLinkOnHost(this.#hostTruth, input)]
        : yield* storeCall(() =>
            database.batch<{ id: string }>([
              database
                .prepare(
                  `UPDATE auth_sessions SET revoked_at = ?
           WHERE user_id = ? AND revoked_at IS NULL
             AND id IN (
               SELECT session_id FROM mobile_auth_sessions WHERE user_id = ? AND connect_link_host_id = ?
             )
           RETURNING id`,
                )
                .bind(input.now, input.userId, input.userId, input.hostId),
              database
                .prepare(
                  "UPDATE mobile_connect_links SET revoked_at = ? WHERE user_id = ? AND host_id = ? AND revoked_at IS NULL",
                )
                .bind(input.now, input.userId, input.hostId),
            ]),
          );
      if ((revoked?.results.length ?? 0) > 0) yield* this.#truthChanged([input.userId], input.now);
      yield* this.#sessionsChanged(
        { subjects: (revoked?.results ?? []).map((row): SessionCacheSubject => `session:${row.id}`) },
        input.now,
      );
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly #revokeMobileConnectLinkOnHost = Effect.fn("D1AuthRepository.revokeMobileConnectLinkOnHost")(function* (
    hosts: D1Database,
    input: { userId: string; hostId: string; now: number },
  ): Effect.fn.Return<D1Result<{ id: string }>, AuthStoreError, AuthDatabase> {
    const database = yield* AuthDatabase;
    yield* storeCall(() =>
      hosts
        .prepare(
          "UPDATE mobile_connect_links SET revoked_at = ? WHERE user_id = ? AND host_id = ? AND revoked_at IS NULL",
        )
        .bind(input.now, input.userId, input.hostId)
        .run(),
    );
    return yield* storeCall(() =>
      database
        .prepare(
          `UPDATE auth_sessions SET revoked_at = ?
           WHERE user_id = ? AND revoked_at IS NULL
             AND id IN (
               SELECT session_id FROM mobile_auth_sessions WHERE user_id = ? AND connect_link_host_id = ?
             )
           RETURNING id`,
        )
        .bind(input.now, input.userId, input.userId, input.hostId)
        .all<{ id: string }>(),
    );
  });

  readonly redeemMobileConnectLink = Effect.fn("D1AuthRepository.redeemMobileConnectLink")(
    function* (
      this: D1AuthRepository,
      input: {
        linkHash: string;
        now: number;
        session: { id: string; token: string; expiresAt: number };
        device: MobileAuthDeviceIdentity;
      },
    ): Effect.fn.Return<MobileAuthSessionResult | null, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      const link = yield* storeCall(() =>
        this.#hosts
          .prepare(
            `SELECT l.host_id, l.host_fingerprint, l.user_id, l.desktop_session_id, h.device_public_key, h.owner_user_id
       FROM mobile_connect_links l
       JOIN remote_hosts h ON h.host_id = l.host_id
       WHERE l.link_hash = ? AND l.revoked_at IS NULL`,
          )
          .bind(input.linkHash)
          .first<HostBindingRow & { desktop_session_id: string }>(),
      );
      const desktop = link
        ? yield* storeCall(() =>
            database
              .prepare(
                `SELECT 1 AS live FROM auth_sessions d
         WHERE d.id = ? AND d.user_id = ? AND d.revoked_at IS NULL AND d.expires_at > ? AND d.last_used_at > ?`,
              )
              .bind(link.desktop_session_id, link.user_id, input.now, input.now - SESSION_IDLE_TIMEOUT_MS)
              .first<{ live: number }>(),
          )
        : null;
      const binding: HostBindingRow | null =
        link && desktop
          ? {
              host_id: link.host_id,
              host_fingerprint: link.host_fingerprint,
              device_public_key: link.device_public_key,
              owner_user_id: link.owner_user_id,
              user_id: link.user_id,
            }
          : null;
      if (!binding || !(yield* hostBindingMatches(binding))) return null;
      if (this.#hostTruth && link) {
        return yield* this.#redeemMobileConnectLinkOnHost(this.#hostTruth, input, link.desktop_session_id, binding);
      }
      const tokenHash = yield* storeHash(input.session.token);
      const [created, registered, , , used] = yield* storeCall(() =>
        database.batch([
          database
            .prepare(
              `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at)
           SELECT ?, l.user_id, ?, ?, ?, ?
           FROM mobile_connect_links l
           JOIN auth_sessions d ON d.id = l.desktop_session_id
           JOIN remote_hosts h ON h.host_id = l.host_id
           WHERE l.link_hash = ? AND l.revoked_at IS NULL
             AND d.user_id = l.user_id AND d.revoked_at IS NULL AND d.expires_at > ? AND d.last_used_at > ?
             AND h.owner_user_id = l.user_id AND h.device_public_key = ?`,
            )
            .bind(
              input.session.id,
              tokenHash,
              input.session.expiresAt,
              input.now,
              input.now,
              input.linkHash,
              input.now,
              input.now - SESSION_IDLE_TIMEOUT_MS,
              binding.device_public_key,
            ),
          ...mobileSessionStatements(database, input, binding.host_id),
          database
            .prepare(
              `UPDATE mobile_connect_links SET last_used_at = ?, use_count = use_count + 1
           WHERE link_hash = ? AND EXISTS (SELECT 1 FROM mobile_auth_sessions WHERE session_id = ?)`,
            )
            .bind(input.now, input.linkHash, input.session.id),
          sessionDirectoryEntry(database, "auth", tokenHash),
        ]),
      );
      yield* this.#truthChanged([binding.user_id], input.now);
      if (created?.meta.changes !== 1 || registered?.meta.changes !== 1 || !d1Wrote(used)) return null;
      return yield* this.#mobileSessionResult(input, binding);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly #redeemMobileConnectLinkOnHost = Effect.fn("D1AuthRepository.redeemMobileConnectLinkOnHost")(function* (
    this: D1AuthRepository,
    hosts: D1Database,
    input: {
      linkHash: string;
      now: number;
      session: { id: string; token: string; expiresAt: number };
      device: MobileAuthDeviceIdentity;
    },
    desktopSessionId: string,
    binding: HostBindingRow,
  ): Effect.fn.Return<MobileAuthSessionResult | null, AuthStoreError, AuthDatabase> {
    const database = yield* AuthDatabase;
    const tokenHash = yield* storeHash(input.session.token);
    const [register] = mobileSessionStatements(database, input, binding.host_id);
    if (!register) return null;
    const [pending, registered] = yield* storeCall(() =>
      database.batch([
        database
          .prepare(
            `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at)
             SELECT ?, user_id, ?, ?, ?, ?
             FROM auth_sessions
             WHERE id = ? AND user_id = ? AND revoked_at IS NULL AND expires_at > ? AND last_used_at > ?`,
          )
          .bind(
            input.session.id,
            tokenHash,
            input.now,
            input.now,
            input.now,
            desktopSessionId,
            binding.user_id,
            input.now,
            input.now - SESSION_IDLE_TIMEOUT_MS,
          ),
        register,
        sessionDirectoryEntry(database, "auth", tokenHash),
      ]),
    );
    if (pending?.meta.changes !== 1 || registered?.meta.changes !== 1) return null;
    const used = yield* storeCall(() =>
      hosts
        .prepare(
          `UPDATE mobile_connect_links SET last_used_at = ?, use_count = use_count + 1
           WHERE link_hash = ? AND user_id = ? AND revoked_at IS NULL
             AND EXISTS (
               SELECT 1 FROM remote_hosts h
               WHERE h.host_id = mobile_connect_links.host_id
                 AND h.owner_user_id = mobile_connect_links.user_id AND h.device_public_key = ?
             )`,
        )
        .bind(input.now, input.linkHash, binding.user_id, binding.device_public_key)
        .run(),
    );
    if (!d1Wrote(used)) return null;
    const [activated] = yield* storeCall(() =>
      database.batch([
        database
          .prepare(
            `UPDATE auth_sessions SET expires_at = ?, last_used_at = ?
             WHERE id = ? AND user_id = ? AND revoked_at IS NULL AND expires_at = ?
               AND EXISTS (
                 SELECT 1 FROM mobile_auth_sessions m WHERE m.session_id = auth_sessions.id AND m.connect_link_host_id = ?
               )
               AND EXISTS (
                 SELECT 1 FROM auth_sessions d
                 WHERE d.id = ? AND d.user_id = auth_sessions.user_id AND d.revoked_at IS NULL AND d.expires_at > ?
               )`,
          )
          .bind(
            input.session.expiresAt,
            input.now,
            input.session.id,
            binding.user_id,
            input.now,
            binding.host_id,
            desktopSessionId,
            input.now,
          ),
        database
          .prepare(
            `UPDATE auth_sessions SET revoked_at = ?
             WHERE id <> ? AND revoked_at IS NULL
               AND id IN (SELECT session_id FROM mobile_auth_sessions WHERE user_id = ? AND device_id = ?)
               AND EXISTS (SELECT 1 FROM auth_sessions a WHERE a.id = ? AND a.revoked_at IS NULL AND a.expires_at > ?)`,
          )
          .bind(input.now, input.session.id, binding.user_id, input.device.id, input.session.id, input.now),
        database
          .prepare(
            `DELETE FROM mobile_auth_sessions
             WHERE session_id <> ? AND user_id = ? AND device_id = ?
               AND EXISTS (SELECT 1 FROM auth_sessions a WHERE a.id = ? AND a.revoked_at IS NULL AND a.expires_at > ?)`,
          )
          .bind(input.session.id, binding.user_id, input.device.id, input.session.id, input.now),
      ]),
    );
    yield* this.#truthChanged([binding.user_id], input.now);
    if (activated?.meta.changes !== 1) return null;
    return yield* this.#mobileSessionResult(input, binding);
  });

  readonly #mobileSessionResult = Effect.fn("D1AuthRepository.mobileSessionResult")(function* (
    this: D1AuthRepository,
    input: { now: number; session: { token: string } },
    binding: HostBindingRow,
  ): Effect.fn.Return<MobileAuthSessionResult | null, AuthStoreError, AuthDatabase> {
    const user = yield* this.authenticate(input.session.token, input.now);
    if (!user) return null;
    return {
      sessionToken: input.session.token,
      user,
      ...(binding.host_id && binding.host_fingerprint
        ? { host: { hostId: binding.host_id, fingerprint: binding.host_fingerprint } }
        : {}),
    };
  });

  readonly authenticateMobileSession = Effect.fn("D1AuthRepository.authenticateMobileSession")(
    function* (
      this: D1AuthRepository,
      sessionToken: string,
      now: number,
      reads: SessionReads = "primary",
    ): Effect.fn.Return<AuthUser | null, AuthStoreError, AuthDatabase> {
      const tokenHash = yield* storeHash(sessionToken);
      const session = yield* this.#readSession({ tokenHash }, now, reads);
      return session?.mobile ? session.user : null;
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly listMobileAuthDevices = Effect.fn("D1AuthRepository.listMobileAuthDevices")(
    function* (
      this: D1AuthRepository,
      userId: string,
      now: number,
      hostId: string | null,
    ): Effect.fn.Return<MobileAuthDevice[], AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      if (hostId !== null) {
        const reachable = yield* storeCall(() =>
          this.#hosts
            .prepare(
              `SELECT 1 AS reachable FROM remote_memberships m
             JOIN remote_hosts h ON h.host_id = m.host_id
             WHERE m.host_id = ? AND m.user_id = ? AND m.status = 'active'
               AND COALESCE(h.device_public_key, '') <> ''
             LIMIT 1`,
            )
            .bind(hostId, userId)
            .first<{ reachable: number }>(),
        );
        if (!reachable) return [];
      }
      const result = yield* storeCall(() =>
        database
          .prepare(
            `SELECT mobile_auth_sessions.session_id, mobile_auth_sessions.device_name,
                mobile_auth_sessions.platform, auth_sessions.created_at, auth_sessions.last_used_at,
                mobile_auth_sessions.connect_link_host_id
         FROM mobile_auth_sessions
         JOIN auth_sessions ON auth_sessions.id = mobile_auth_sessions.session_id
         WHERE mobile_auth_sessions.user_id = ?
           AND auth_sessions.revoked_at IS NULL
           AND auth_sessions.expires_at > ?
           AND auth_sessions.last_used_at > ?
         ORDER BY auth_sessions.last_used_at DESC, auth_sessions.created_at DESC`,
          )
          .bind(userId, now, now - SESSION_IDLE_TIMEOUT_MS)
          .all<{
            session_id: string;
            device_name: string;
            platform: MobileAuthDevice["platform"];
            created_at: number;
            last_used_at: number;
            connect_link_host_id: string | null;
          }>(),
      );
      if (hostId === null) {
        this.#sessionTruth?.compareList({
          userId,
          scope: "mobile",
          now,
          sessions: result.results.map((row) => ({ id: row.session_id, mobile: true })),
        });
      }
      return result.results.map((row) => ({
        sessionId: row.session_id,
        name: row.device_name,
        platform: row.platform,
        connectedAt: row.created_at,
        lastActiveAt: row.last_used_at,
        via: row.connect_link_host_id ? "link" : "code",
        ...(row.connect_link_host_id ? { connectLinkHostId: row.connect_link_host_id } : {}),
      }));
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly listAccountSessions = Effect.fn("D1AuthRepository.listAccountSessions")(
    function* (
      this: D1AuthRepository,
      userId: string,
      currentToken: string,
      now: number,
    ): Effect.fn.Return<AccountSession[], AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      const tokenHash = yield* sha256(currentToken).pipe(
        Effect.mapError(() => new AuthStoreError({ message: "Account store operation failed." })),
      );
      const [accountRows, serverRows] = yield* Effect.all(
        [
          storeCall(() =>
            database
              .prepare(`
      SELECT a.id AS sessionId, m.device_name,
        CASE WHEN m.session_id IS NULL THEN 'desktop' ELSE 'mobile' END AS kind,
        a.token_hash = ? AS is_current, a.created_at AS connectedAt, a.last_used_at AS lastActiveAt
      FROM auth_sessions a LEFT JOIN mobile_auth_sessions m ON m.session_id = a.id
      WHERE a.user_id = ? AND a.revoked_at IS NULL AND a.expires_at > ? AND a.last_used_at > ?
      ORDER BY a.last_used_at DESC, a.created_at DESC
    `)
              .bind(tokenHash, userId, now, now - SESSION_IDLE_TIMEOUT_MS)
              .all<
                Omit<AccountSession, "current" | "hostedServer" | "name"> & {
                  device_name: string | null;
                  is_current: number;
                }
              >(),
          ),
          storeCall(() =>
            this.#hosts
              .prepare(
                `SELECT auth_session_id, name, operator_host FROM hosted_servers
                  WHERE owner_user_id = ? AND auth_session_id IS NOT NULL AND desired_state != 'deleted'`,
              )
              .bind(userId)
              .all<HostedSessionServer>(),
          ),
        ],
        { concurrency: "unbounded" },
      );
      const result = {
        results: accountRows.results.flatMap(({ device_name, ...session }) => {
          const servers = serverRows.results.filter((server) => server.auth_session_id === session.sessionId);
          if (servers.length === 0)
            return [{ ...session, name: device_name ?? "Desktop", is_hosted_server: 0, is_pool_server: false }];
          return servers.map((server) => ({
            ...session,
            name: device_name ?? server.name ?? "Desktop",
            is_hosted_server: 1,
            is_pool_server: server.operator_host !== null,
          }));
        }),
      };
      this.#sessionTruth?.compareList({
        userId,
        scope: "all",
        now,
        sessions: result.results.map((session) => ({ id: session.sessionId, mobile: session.kind === "mobile" })),
      });
      return result.results.map(({ is_current, is_hosted_server, is_pool_server, ...session }) => ({
        ...session,
        current: is_current === 1,
        ...(is_hosted_server === 1 ? { hostedServer: true } : {}),
        ...(is_pool_server ? { revocable: false } : {}),
      }));
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly isPoolServerSession = Effect.fn("D1AuthRepository.isPoolServerSession")(function* (
    this: D1AuthRepository,
    userId: string,
    sessionId: string,
  ): Effect.fn.Return<boolean, AuthStoreError> {
    const row = yield* storeCall(() =>
      this.#hosts
        .prepare(
          `SELECT 1 AS pool FROM hosted_servers
           WHERE owner_user_id = ? AND auth_session_id = ? AND operator_host IS NOT NULL AND desired_state != 'deleted'
           LIMIT 1`,
        )
        .bind(userId, sessionId)
        .first<{ pool: number }>(),
    );
    return row !== null;
  }).bind(this);

  readonly revokeAccountSession = Effect.fn("D1AuthRepository.revokeAccountSession")(
    function* (
      this: D1AuthRepository,
      userId: string,
      sessionId: string,
      now: number,
    ): Effect.fn.Return<boolean, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      const revoke = database
        .prepare(
          "UPDATE auth_sessions SET revoked_at = ? WHERE id = ? AND user_id = ? AND revoked_at IS NULL RETURNING id",
        )
        .bind(now, sessionId, userId);
      const result = this.#endsRemoteSessions()
        ? (revokedSessionIds(
            yield* this.#revokeEndingRemoteSessions(revoke, "id = ? AND user_id = ?", [sessionId, userId], now),
          )[0] ?? null)
        : yield* storeCall(() => revoke.first<{ id: string }>());
      if (result) {
        yield* this.#truthChanged([userId], now);
        yield* this.#sessionsChanged({ subjects: [`session:${result.id}`] }, now);
      }
      return result !== null;
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly closeAccount = Effect.fn("D1AuthRepository.closeAccount")(
    function* (
      this: D1AuthRepository,
      userId: string,
      now: number,
    ): Effect.fn.Return<void, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      const hosts = this.#hostTruth;
      if (hosts) {
        yield* storeCall(() =>
          hosts
            .prepare("UPDATE mobile_connect_links SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL")
            .bind(now, userId)
            .run(),
        );
      }
      const revoke = database
        .prepare("UPDATE auth_sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL RETURNING id")
        .bind(now, userId);
      const revoked = this.#endsRemoteSessions()
        ? revokedSessionIds(yield* this.#revokeEndingRemoteSessions(revoke, "user_id = ?", [userId], now))
        : ((yield* storeCall(() => revoke.all<{ id: string }>())).results ?? []);
      yield* storeCall(() =>
        database.batch([
          database
            .prepare("UPDATE watch_sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL")
            .bind(now, userId),
          ...(hosts
            ? []
            : [
                database
                  .prepare("UPDATE mobile_connect_links SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL")
                  .bind(now, userId),
              ]),
          database.prepare("DELETE FROM company_sign_in_identities WHERE user_id = ?").bind(userId),
          database.prepare(DELETE_ACCOUNT_ACTIVE_DAYS_SQL).bind(userId),
          database.prepare(STOP_CLOSED_ACCOUNT_EVENTS_SQL).bind(userId, now),
          database.prepare(CLEAR_CLOSED_ACCOUNT_EVENTS_SQL).bind(userId),
          database.prepare(CLOSE_ACCOUNT_USER_SQL).bind(userId, now, deletedAccountEmail(userId), `deleted:${userId}`),
        ]),
      );
      yield* this.#sessionsChanged(
        { subjects: [`user:${userId}`, ...revoked.map(({ id }) => `session:${id}` as const)] },
        now,
      );
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly revokeMobileAuthDevice = Effect.fn("D1AuthRepository.revokeMobileAuthDevice")(
    function* (
      this: D1AuthRepository,
      userId: string,
      sessionId: string,
      now: number,
    ): Effect.fn.Return<boolean, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      const revoke = database
        .prepare(
          `UPDATE auth_sessions SET revoked_at = ?
         WHERE id = ? AND user_id = ? AND revoked_at IS NULL
           AND id IN (SELECT session_id FROM mobile_auth_sessions)
         RETURNING id`,
        )
        .bind(now, sessionId, userId);
      const result = this.#endsRemoteSessions()
        ? (revokedSessionIds(
            yield* this.#revokeEndingRemoteSessions(
              revoke,
              "id = ? AND user_id = ? AND id IN (SELECT session_id FROM mobile_auth_sessions)",
              [sessionId, userId],
              now,
            ),
          )[0] ?? null)
        : yield* storeCall(() => revoke.first<{ id: string }>());
      if (result) {
        yield* this.#truthChanged([userId], now);
        yield* this.#sessionsChanged({ subjects: [`session:${result.id}`] }, now);
      }
      return result !== null;
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly createServerClaim = Effect.fn("D1AuthRepository.createServerClaim")(
    function* (
      this: D1AuthRepository,
      input: { claimHash: string; email: string; createdAt: number; expiresAt: number },
    ): Effect.fn.Return<void, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      const [, created] = yield* storeCall(() =>
        database.batch([
          database
            .prepare(
              `INSERT INTO users(id, identity_key, email, name, avatar_url, created_at, updated_at)
           VALUES (?, ?, ?, NULL, NULL, ?, ?) ON CONFLICT DO NOTHING`,
            )
            .bind(crypto.randomUUID(), `email:${input.email}`, input.email, input.createdAt, input.createdAt),
          database
            .prepare(
              `INSERT INTO server_claims(claim_hash, user_id, created_at, expires_at)
           SELECT ?, id, ?, ? FROM users WHERE email = ?`,
            )
            .bind(input.claimHash, input.createdAt, input.expiresAt, input.email),
        ]),
      );
      if (created?.meta.changes !== 1) return yield* new AuthStoreError({ message: "Account store operation failed." });
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly createServerClaimForUser = Effect.fn("D1AuthRepository.createServerClaimForUser")(
    function* (
      this: D1AuthRepository,
      input: { claimHash: string; userId: string; createdAt: number; expiresAt: number },
    ): Effect.fn.Return<void, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      yield* storeCall(() =>
        database
          .prepare("INSERT INTO server_claims(claim_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
          .bind(input.claimHash, input.userId, input.createdAt, input.expiresAt)
          .run(),
      );
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly redeemServerClaim = Effect.fn("D1AuthRepository.redeemServerClaim")(
    function* (
      this: D1AuthRepository,
      input: { claimHash: string; now: number; session: { id: string; token: string; expiresAt: number } },
    ): Effect.fn.Return<{ sessionToken: string; user: AuthUser } | null, AuthStoreError, AuthDatabase> {
      const database = yield* AuthDatabase;
      const tokenHash = yield* storeHash(input.session.token);
      const [spent] = yield* storeCall(() =>
        database.batch([
          database
            .prepare(
              `UPDATE server_claims SET redeemed_at = ?, session_id = ?
           WHERE claim_hash = ? AND redeemed_at IS NULL AND expires_at > ?`,
            )
            .bind(input.now, input.session.id, input.claimHash, input.now),
          database
            .prepare(
              `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at)
           SELECT ?, user_id, ?, ?, ?, ? FROM server_claims WHERE claim_hash = ? AND session_id = ?`,
            )
            .bind(
              input.session.id,
              tokenHash,
              input.session.expiresAt,
              input.now,
              input.now,
              input.claimHash,
              input.session.id,
            ),
          sessionDirectoryEntry(database, "auth", tokenHash),
        ]),
      );
      if (spent?.meta.changes !== 1) return null;
      const row = yield* storeCall(() =>
        database
          .prepare(
            `SELECT users.id, users.email, users.name, users.avatar_url, users.analytics_enabled, users.chat_color, users.follow_up_preferences
         FROM auth_sessions JOIN users ON users.id = auth_sessions.user_id
         WHERE auth_sessions.id = ?`,
          )
          .bind(input.session.id)
          .first<UserRow>(),
      );
      yield* this.#truthChanged([row?.id], input.now);
      return row ? { sessionToken: input.session.token, user: mapUser(row) } : null;
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly #updateSessionActivityEffect = Effect.fn("D1AuthRepository.updateSessionActivity")(function* (
    this: D1AuthRepository,
    sessionId: string,
    lastUsedAt: number,
    now: number,
  ): Effect.fn.Return<void, AuthStoreError, AuthDatabase> {
    const database = yield* AuthDatabase;
    yield* writeSessionActivity(database, `session:${sessionId}`, lastUsedAt, now, (activityCutoff) =>
      database
        .prepare("UPDATE auth_sessions SET last_used_at = ? WHERE id = ? AND last_used_at <= ?")
        .bind(now, sessionId, activityCutoff)
        .run(),
    );
  });

  readonly #upsertEmailUserEffect = Effect.fn("D1AuthRepository.upsertEmailUser")(function* (
    this: D1AuthRepository,
    email: string,
    now: number,
  ): Effect.fn.Return<{ user: AuthUser; created: boolean }, AuthStoreError, AuthDatabase> {
    const database = yield* AuthDatabase;
    const existing = yield* storeCall(() =>
      database
        .prepare(
          "SELECT id, email, name, avatar_url, analytics_enabled, chat_color, follow_up_preferences FROM users WHERE email = ?",
        )
        .bind(email)
        .first<UserRow>(),
    );
    if (existing) return { user: mapUser(existing), created: false };
    const id = crypto.randomUUID();
    yield* storeCall(() =>
      database
        .prepare(
          `INSERT INTO users(
          id, identity_key, email, name, avatar_url, created_at, updated_at
        ) VALUES (?, ?, ?, NULL, NULL, ?, ?)`,
        )
        .bind(id, `email:${email}`, email, now, now)
        .run(),
    );
    return {
      user: {
        id,
        email,
        name: null,
        avatarUrl: null,
        analyticsEnabled: null,
        chatColor: null,
        followUpPreferences: null,
      },
      created: true,
    };
  });
}

export function mobileSessionStatements(
  database: D1Database,
  input: { now: number; session: { id: string }; device: MobileAuthDeviceIdentity },
  linkHostId: string | null,
): D1PreparedStatement[] {
  return [
    database
      .prepare(
        `INSERT INTO mobile_auth_sessions(
       session_id, user_id, device_id, device_name, platform, created_at, connect_link_host_id
     )
     SELECT id, user_id, ?, ?, ?, ?, ? FROM auth_sessions WHERE id = ?`,
      )
      .bind(input.device.id, input.device.name, input.device.platform, input.now, linkHostId, input.session.id),
    database
      .prepare(
        `UPDATE auth_sessions SET revoked_at = ?
     WHERE id <> ? AND revoked_at IS NULL
       AND id IN (
         SELECT session_id FROM mobile_auth_sessions
         WHERE user_id = (SELECT user_id FROM mobile_auth_sessions WHERE session_id = ?)
           AND device_id = ?
       )`,
      )
      .bind(input.now, input.session.id, input.session.id, input.device.id),
    database
      .prepare(
        `DELETE FROM mobile_auth_sessions
     WHERE session_id <> ?
       AND user_id = (SELECT user_id FROM mobile_auth_sessions WHERE session_id = ?)
       AND device_id = ?`,
      )
      .bind(input.session.id, input.session.id, input.device.id),
  ];
}

const hostBindingMatches = Effect.fn("D1AuthRepository.hostBindingMatches")(function* (binding: HostBindingRow) {
  if (!binding.host_id) return true;
  if (!binding.device_public_key || binding.owner_user_id !== binding.user_id) return false;
  return (yield* storeHash(binding.device_public_key)) === binding.host_fingerprint;
});

function storeHash(value: string): Effect.Effect<string, AuthStoreError> {
  return sha256(value).pipe(Effect.mapError(() => new AuthStoreError({ message: "Account store operation failed." })));
}

export function mapUser(row: UserRow): AuthUser {
  const preferences = row.follow_up_preferences ? JSON.parse(row.follow_up_preferences) : null;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    avatarUrl: row.avatar_url,
    analyticsEnabled: row.analytics_enabled === null ? null : row.analytics_enabled === 1,
    chatColor: isAvatarColor(row.chat_color) ? row.chat_color : null,
    followUpPreferences: isFollowUpPreferences(preferences) ? preferences : null,
  };
}
