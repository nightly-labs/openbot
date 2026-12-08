import {
  ACCOUNT_DELETION_DELAY_DAYS,
  type AccountDeletionBlockers,
  type AccountDeletionStatus,
  accountDeletionBlocked,
} from "@openbot/contracts/account-deletion";
import { Effect, Schema } from "effect";
import { OPEN_STATUSES_SQL } from "./billing-errors";

export const ACCOUNT_DELETION_DELAY_MS = ACCOUNT_DELETION_DELAY_DAYS * 24 * 60 * 60_000;
const DUE_BATCH = 20;
const LEASE_MS = 10 * 60_000;

export const ACCOUNT_DELETION_PAID_PLANS_SQL = `SELECT
  (SELECT COUNT(*) FROM billing_subscriptions WHERE user_id = ?1 AND status IN ${OPEN_STATUSES_SQL})
  + (SELECT COUNT(*) FROM licenses WHERE user_id = ?1 AND status IN ${OPEN_STATUSES_SQL})
  + (SELECT COUNT(*) FROM hosted_servers WHERE owner_user_id = ?1 AND desired_state != 'deleted') AS count`;

export const ACCOUNT_DELETION_SHARED_SERVERS_SQL = `SELECT COUNT(DISTINCT h.host_id) AS count
  FROM remote_hosts h JOIN remote_memberships m ON m.host_id = h.host_id
  WHERE h.owner_user_id = ?1 AND m.user_id != ?1 AND m.status = 'active'`;

export const ACCOUNT_DELETION_DUE_SQL = `SELECT id FROM users
  WHERE deletion_scheduled_at IS NOT NULL AND deletion_scheduled_at <= ?1
    AND (deletion_lease_until IS NULL OR deletion_lease_until <= ?1)
  ORDER BY deletion_scheduled_at LIMIT ?2`;

const LEASE_SQL = `UPDATE users SET deletion_lease_until = ?2
  WHERE id = ?1 AND deleted_at IS NULL AND deletion_scheduled_at IS NOT NULL AND deletion_scheduled_at <= ?3
    AND (deletion_lease_until IS NULL OR deletion_lease_until <= ?3)
  RETURNING avatar_url`;

export type { AccountDeletionBlockers, AccountDeletionStatus };

export interface AccountDeletionTickResult {
  deleted: number;
  stopped: number;
  failed: number;
}

export class AccountDeletionError extends Schema.TaggedError<AccountDeletionError>()("AccountDeletionError", {
  message: Schema.String,
}) {}

export interface AccountDeletionRemote {
  ownedHosts(userId: string): Effect.Effect<readonly string[], unknown>;
  memberships(userId: string): Effect.Effect<readonly { hostId: string; membershipId: string }[], unknown>;
  revokeInvites(userId: string, hostIds: readonly string[]): Effect.Effect<void, unknown>;
  removeOwnedHost(userId: string, hostId: string): Effect.Effect<void, unknown>;
  leave(userId: string, membership: { hostId: string; membershipId: string }): Effect.Effect<void, unknown>;
  endUserSessions(userId: string): Effect.Effect<void, unknown>;
}

export interface AccountDeletionOptions {
  database: D1Database;
  now?: () => number;
  remote: () => AccountDeletionRemote;
  closeAccount: (userId: string, now: number) => Effect.Effect<void, unknown>;
  removeAvatar: (userId: string, avatarUrl: string) => Effect.Effect<void, unknown>;
  profileChanged: (userId: string) => Effect.Effect<void, unknown>;
  flushSessionRevocations: () => Effect.Effect<void, unknown>;
}

function deletionCall<A>(operation: () => Promise<A>): Effect.Effect<A, AccountDeletionError> {
  return Effect.tryPromise({
    try: operation,
    catch: () => new AccountDeletionError({ message: "Account deletion storage failed." }),
  });
}

function hasBlockers(blockers: AccountDeletionBlockers): boolean {
  return accountDeletionBlocked({ scheduledAt: null, blockers });
}

export class AccountDeletion {
  readonly #options: AccountDeletionOptions;
  readonly #now: () => number;

  constructor(options: AccountDeletionOptions) {
    this.#options = options;
    this.#now = options.now ?? Date.now;
  }

  readonly blockers = Effect.fn("AccountDeletion.blockers")(function* (this: AccountDeletion, userId: string) {
    const database = this.#options.database;
    const [paid, shared] = yield* deletionCall(() =>
      database.batch<{ count: number }>([
        database.prepare(ACCOUNT_DELETION_PAID_PLANS_SQL).bind(userId),
        database.prepare(ACCOUNT_DELETION_SHARED_SERVERS_SQL).bind(userId),
      ]),
    );
    return {
      paidPlans: paid?.results[0]?.count ?? 0,
      sharedServers: shared?.results[0]?.count ?? 0,
    } satisfies AccountDeletionBlockers;
  });

  readonly status = Effect.fn("AccountDeletion.status")(function* (this: AccountDeletion, userId: string) {
    const row = yield* deletionCall(() =>
      this.#options.database
        .prepare("SELECT deletion_scheduled_at FROM users WHERE id = ? AND deleted_at IS NULL")
        .bind(userId)
        .first<{ deletion_scheduled_at: number | null }>(),
    );
    const blockers = yield* this.blockers(userId);
    return { scheduledAt: row?.deletion_scheduled_at ?? null, blockers } satisfies AccountDeletionStatus;
  });

  readonly schedule = Effect.fn("AccountDeletion.schedule")(function* (this: AccountDeletion, userId: string) {
    const blockers = yield* this.blockers(userId);
    if (hasBlockers(blockers)) return yield* this.status(userId);
    const now = this.#now();
    yield* deletionCall(() =>
      this.#options.database
        .prepare(
          `UPDATE users SET deletion_scheduled_at = ?2, deletion_lease_until = NULL
           WHERE id = ?1 AND deleted_at IS NULL AND deletion_scheduled_at IS NULL`,
        )
        .bind(userId, now + ACCOUNT_DELETION_DELAY_MS)
        .run(),
    );
    return yield* this.status(userId);
  });

  readonly cancel = Effect.fn("AccountDeletion.cancel")(function* (this: AccountDeletion, userId: string) {
    yield* deletionCall(() =>
      this.#options.database
        .prepare(
          `UPDATE users SET deletion_scheduled_at = NULL, deletion_lease_until = NULL
           WHERE id = ? AND deletion_scheduled_at IS NOT NULL`,
        )
        .bind(userId)
        .run(),
    );
    return yield* this.status(userId);
  });

  readonly tick = Effect.fn("AccountDeletion.tick")(function* (this: AccountDeletion, now: number) {
    const result: AccountDeletionTickResult = { deleted: 0, stopped: 0, failed: 0 };
    const due = yield* deletionCall(() =>
      this.#options.database.prepare(ACCOUNT_DELETION_DUE_SQL).bind(now, DUE_BATCH).all<{ id: string }>(),
    );
    for (const { id } of due.results ?? []) {
      const outcome = yield* Effect.exit(this.#deleteDue(id, now));
      if (outcome._tag === "Failure") {
        result.failed += 1;
        console.warn("Account deletion failed.");
      } else {
        result[outcome.value] += 1;
      }
    }
    return result;
  });

  readonly #deleteDue = Effect.fn("AccountDeletion.deleteDue")(function* (
    this: AccountDeletion,
    userId: string,
    now: number,
  ) {
    const options = this.#options;
    const leased = yield* deletionCall(() =>
      options.database
        .prepare(LEASE_SQL)
        .bind(userId, now + LEASE_MS, now)
        .first<{ avatar_url: string | null }>(),
    );
    if (!leased) return "stopped" as const;
    if (hasBlockers(yield* this.blockers(userId))) {
      yield* this.cancel(userId);
      return "stopped" as const;
    }
    const remote = options.remote();
    const memberships = yield* remote.memberships(userId);
    yield* remote.revokeInvites(
      userId,
      memberships.map(({ hostId }) => hostId),
    );
    for (const hostId of yield* remote.ownedHosts(userId)) yield* remote.removeOwnedHost(userId, hostId);
    for (const membership of memberships) yield* remote.leave(userId, membership);
    yield* remote.endUserSessions(userId);
    yield* options.closeAccount(userId, now);
    if (leased.avatar_url) {
      yield* options.removeAvatar(userId, leased.avatar_url).pipe(Effect.catch(() => Effect.void));
    }
    yield* options.profileChanged(userId).pipe(Effect.catch(() => Effect.void));
    yield* options.flushSessionRevocations().pipe(Effect.catch(() => Effect.void));
    return "deleted" as const;
  });
}
