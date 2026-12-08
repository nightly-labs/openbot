import { Effect } from "effect";
import { AccountDeletion, AccountDeletionError, type AccountDeletionRemote } from "./account-deletion";
import { deleteStoredAvatar } from "./avatar-storage";
import type { D1AuthRepository } from "./d1-auth-repository";
import type { RemoteControlPlane } from "./remote-control-plane";

type DeletionControlPlane = Pick<RemoteControlPlane, "removeOwnedHost" | "changeMembership" | "endUserSessions">;

function remoteCall<A>(operation: () => Promise<A>): Effect.Effect<A, AccountDeletionError> {
  return Effect.tryPromise({
    try: operation,
    catch: () => new AccountDeletionError({ message: "Account deletion storage failed." }),
  });
}

export function accountDeletionRemote(
  database: D1Database,
  remote: DeletionControlPlane,
  now: () => number,
): AccountDeletionRemote {
  const memberRows = (userId: string) =>
    remoteCall(() =>
      database
        .prepare("SELECT membership_id, host_id, role FROM remote_memberships WHERE user_id = ? AND status = 'active'")
        .bind(userId)
        .all<{ membership_id: string; host_id: string; role: string }>(),
    ).pipe(Effect.map((result) => result.results ?? []));
  return {
    ownedHosts: (userId) =>
      memberRows(userId).pipe(
        Effect.map((rows) => rows.filter((row) => row.role === "owner").map((row) => row.host_id)),
      ),
    memberships: (userId) =>
      memberRows(userId).pipe(
        Effect.map((rows) =>
          rows
            .filter((row) => row.role !== "owner")
            .map((row) => ({ hostId: row.host_id, membershipId: row.membership_id })),
        ),
      ),
    revokeInvites: (userId, hostIds) =>
      hostIds.length === 0
        ? Effect.void
        : remoteCall(() =>
            database.batch(
              hostIds.map((hostId) =>
                database
                  .prepare(
                    `UPDATE remote_invites SET revoked_at = ?
                     WHERE host_id = ? AND created_by_user_id = ? AND used_at IS NULL AND revoked_at IS NULL`,
                  )
                  .bind(now(), hostId, userId),
              ),
            ),
          ).pipe(Effect.asVoid),
    removeOwnedHost: (userId, hostId) => remote.removeOwnedHost(userId, hostId),
    leave: (userId, membership) => remote.changeMembership(userId, { ...membership, revoke: true }),
    endUserSessions: (userId) => remote.endUserSessions(userId),
  };
}

export function createAccountDeletion(input: {
  database: D1Database;
  repository: Pick<D1AuthRepository, "closeAccount">;
  remote: () => DeletionControlPlane;
  avatars: R2Bucket | null;
  profileChanged: (userId: string) => Effect.Effect<void, unknown>;
  flushSessionRevocations: () => Effect.Effect<void, unknown>;
}): AccountDeletion {
  const now = Date.now;
  const avatars = input.avatars;
  return new AccountDeletion({
    database: input.database,
    now,
    remote: () => accountDeletionRemote(input.database, input.remote(), now),
    closeAccount: (userId, at) => input.repository.closeAccount(userId, at),
    removeAvatar: (userId, avatarUrl) => (avatars ? deleteStoredAvatar(avatars, userId, avatarUrl) : Effect.void),
    profileChanged: input.profileChanged,
    flushSessionRevocations: input.flushSessionRevocations,
  });
}
