# Account deletion

A user deletes their account in Settings > Profile, on the desktop app and the web client
(`AccountDeletionRow` in `packages/ui/src/features/settings/`). The mobile app does not have it yet.

## Rules

- The user cannot schedule a deletion while the account pays for something: an open plan
  subscription, an open license, or a hosted server that is not deleted
  (`ACCOUNT_DELETION_PAID_PLANS_SQL`). The user ends the plan in Billing and waits for the paid
  period to end.
- The user cannot schedule a deletion while they own a server that has other active members
  (`ACCOUNT_DELETION_SHARED_SERVERS_SQL`). The user removes the members or deletes the server first.
- A deletion is never immediate. Scheduling sets `users.deletion_scheduled_at` to 30 days later
  (`ACCOUNT_DELETION_DELAY_DAYS`). The user can cancel it until that time.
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
same account. When a blocker appeared after scheduling, it cancels the deletion. Otherwise it:

1. Revokes the open invites that the user made on servers where they are a member.
2. Removes each server that the user owns, as Remove server in the app does: the `remote_hosts` row
   stays with its name, and loses its members, invites, chat routes and machine token. Then it leaves
   each other server.
3. Ends the user's Signal sessions.
4. Closes the account (`D1AuthRepository.closeAccount`): revokes sign-in, watch and mobile connect
   sessions, deletes company sign-in identities and activity days, and makes the `users` row a
   tombstone.
5. Deletes the avatar from R2.

The tombstone keeps the user ID, so billing records, invoices and audit rows still point to it. The
email becomes `deleted-<id>@deleted.openbot.invalid` and the identity key `deleted:<id>`, so the
same email can make a new account. Name, picture, chat color and analytics answer are cleared, and
`deleted_at` is set.

## Not deleted

- Data on the user's computers and servers. It stays where it is.
- Billing records and invoices.
- The name of each server that the user owned, in its `remote_hosts` row.
- Marketplace items, hosted sites and webhook routes of the account.
- Invites that other users sent to the user's email.
