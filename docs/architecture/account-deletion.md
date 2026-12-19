# Account deletion

A user deletes their account in Settings > Profile, on the desktop app and the web client
(`AccountDeletionRow` in `packages/ui/src/features/settings/`). The mobile app does not have it yet.

## Rules

- The user cannot schedule a deletion while the account pays for something: an open plan
  subscription, an open license, a hosted server that is not deleted, or a paid custom server offer
  on a server that the user owns (`ACCOUNT_DELETION_PAID_PLANS_SQL`). The user ends the plan in
  Billing and waits for the paid period to end.
- The user cannot schedule a deletion while they own a server that has other active members
  (`ACCOUNT_DELETION_SHARED_SERVERS_SQL`). The user removes the members or deletes the server first.
- A deletion is never immediate. Scheduling sets `users.deletion_scheduled_at` to 30 days later
  (`ACCOUNT_DELETION_DELAY_DAYS`). The user can cancel it until the job starts to delete the
  account. While the job holds the lease, a cancel changes nothing.
- The dialog shows what OpenBot deletes and keeps. The user confirms with a 2 second hold.

## Routes

`/v1/me/deletion` (bearer) and `/api/browser/v1/me/deletion` (web session):

| Method | Action |
| --- | --- |
| `GET` | Status: `{ scheduledAt, blockers: { paidPlans, sharedServers } }` |
| `POST` | Schedule. With a blocker, nothing changes and `scheduledAt` stays `null`. |
| `DELETE` | Cancel. |

The desktop calls the bearer route from main (`CentralAuthManager.accountDeletion`, IPC
`auth:get-account-deletion`, `auth:schedule-account-deletion`, `auth:cancel-account-deletion`).

## Scheduled job

The 5 minute cron runs `tickAccountDeletion`. It takes at most 20 due accounts
(`users_deletion_scheduled` index) and leases each one for 10 minutes, so two runs do not delete the
same account. Each lease adds 1 to `users.deletion_attempts`. When a blocker appeared after
scheduling, it cancels the deletion. Otherwise it:

1. Removes each server that the user owns, as Remove server in the app does: the `remote_hosts` row
   stays with its name, and loses its members, invites, chat routes and machine token. Then it leaves
   each other server (`changeMembership` with `revoke`), which also revokes the open invites that the
   user made there.
2. Ends the user's Signal sessions.
3. Deletes the avatar from R2. When the delete fails, the attempt fails and the job tries again.
4. Closes the account (`D1AuthRepository.closeAccount`): revokes sign-in, watch and mobile connect
   sessions, deletes company sign-in identities and activity days, stops the pending billing
   analytics events and clears their profile reference (as the `users` delete triggers do), and makes
   the `users` row a tombstone.

When a step fails, the job logs the attempt and the error code, and moves
`deletion_scheduled_at` later with exponential backoff and jitter (10 minutes doubled for each
attempt, at most 640 minutes, plus up to 10 minutes). After 8 attempts
(`ACCOUNT_DELETION_MAX_ATTEMPTS`) the job stops trying. The account stays scheduled, the user can
still cancel, and an operator must find the cause in the logs. A hosted server whose deletion has not
finished is one such cause: it blocks `removeOwnedHost` until the hosted server job removes it.

The tombstone keeps the user ID, so billing records, invoices and audit rows still point to it. The
email becomes `deleted-<id>@deleted.openbot.invalid` and the identity key `deleted:<id>`, so the
same email can make a new account. Name, picture, chat color and analytics answer are cleared, and
`deleted_at` is set.

## Not deleted

- Data on the user's computers and servers. It stays where it is.
- Billing records and invoices.
- The name of each server that the user owned, in its `remote_hosts` row.
- Marketplace items, hosted sites and webhook routes of the account. Community submissions
  remain in the archive. Closing the account clears their creator name and review feedback in
  D1, stops pending reviews and removes them from the public marketplace. The scheduled Worker
  applies removals to both agent and skill catalogs, including a separate apps database.
  An earlier review or delivery cannot restore a listing. GitHub keeps its review history.
- Invites that other users sent to the user's email.
