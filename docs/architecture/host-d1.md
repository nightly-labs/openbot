# Host D1

Status: the database exists and is empty. Nothing reads or writes it. The main D1 has the capture
triggers for the host tables, but the capture is off. Nothing in the Worker turns it on. The main D1
(`openbot-auth`, binding `DB`) stays the only source of truth for the host tables.

The account service will move the host, membership, session, chat route and hosted server tables
from the main D1 to a separate database, `openbot-hosts` (binding `HOST_DB`, migrations in
`apps/auth-api/migrations-hosts/`). The test environments (`env.test` and `env.preview`) use
`openbot-hosts-test`. Both databases are in the `EEUR` region, as the other split databases are.
This is the next step of the [main D1 split plan](main-d1-split-plan.md). It uses the same pattern
as [Apps D1](apps-d1.md) and [Billing D1](billing-d1.md).

## Purpose

The host tables get about 70% of the primary reads of the main D1: 51% from statements that read
only host tables, and 19% from statements that join host tables with session tables. These numbers
come from the measurement of 2026-12-13 in the request for this step. This step did not measure
them again (not confirmed here; the source is the developer's brief, not a file in the repository).

A separate database has its own primary, so these reads stop loading the main D1 primary.

## Tables

`apps/auth-api/migrations-hosts/0001_host_tables.sql` makes these 23 tables with their indexes.
Their shape is the shape on the main D1 after migration `0106`, with every `ALTER TABLE` applied:

| Group | Tables |
| --- | --- |
| Hosts and members | `remote_hosts`, `remote_memberships`, `remote_invites`, `remote_owner_transfers`, `remote_host_key_handovers`, `server_member_limits` |
| Sessions | `remote_sessions`, `mobile_connect_links` |
| Company sign-in | `company_sign_in_connections`, `company_sign_in_domains`, `company_sign_in_users` |
| Chat routes | `slack_workspace_routes`, `discord_guild_routes`, `telegram_chat_routes`, `telegram_link_codes`, `webhook_routes` |
| Hosted servers | `hosted_servers`, `hosting_webhook_deliveries`, `operator_hosts`, `hosted_server_archives`, `hosted_pool_refill_lease`, `custom_server_offers` |
| Sweep | `host_truth_sweep` |

`apps/auth-api/migrations-hosts/0002_host_d1_state.sql` adds:

- The split state of the shared engine (`apps/auth-api/src/server/d1-split-*.ts`) with the prefix
  `host`: `host_d1_state`, `host_d1_backfill`, `host_d1_compare_pending`, `host_d1_compare_counts`,
  `host_d1_compare_differences` and `host_d1_reverse_changes`, and the trigger
  `host_d1_state_truth_epoch`. They have the same shape as the `apps_d1_*` tables. The truth value
  is `main` or `host`.
- The 3 cascade triggers of the next section. They are in `0002` because they read
  `host_d1_state`.

The write fences (`BEFORE INSERT`, `UPDATE` and `DELETE` triggers that `apps_d1_*` has) are not in
this step. The dual write step adds them.

## No foreign keys

`openbot-hosts` has no foreign keys.

Where the main D1 has `REFERENCES ... ON DELETE CASCADE` between two moved tables, an `AFTER DELETE`
trigger deletes the child rows. Each trigger has
`WHEN (SELECT bypass FROM host_d1_state WHERE id = 1) = 0`, as the `apps_d1_*` cascade triggers have:

| Trigger | Parent | Deletes from |
| --- | --- | --- |
| `remote_hosts_delete_children` | `remote_hosts` | `remote_memberships`, `remote_invites`, `remote_host_key_handovers`, `remote_sessions`, `mobile_connect_links`, `company_sign_in_connections`, `slack_workspace_routes`, `discord_guild_routes`, `telegram_chat_routes`, `telegram_link_codes` |
| `remote_memberships_delete_children` | `remote_memberships` | `remote_sessions` (by `membership_id`) |
| `company_sign_in_connections_delete_children` | `company_sign_in_connections` | `company_sign_in_domains`, `company_sign_in_users` |

The triggers nest: a delete of a host also deletes the sessions of its members and the domains of its
company sign-in. A local test on 2026-12-13 confirmed this on a local D1.

The copy engine deletes a row and then inserts it again: the change drain and the backfill wipe both
use `DELETE`. The engine sets `host_d1_state.bypass` to 1 in the same batch, so the triggers do not
fire and the child rows stay. With `bypass` 0, a delete from the Worker deletes the child rows as a
foreign key cascade does on the main D1.

Foreign keys to tables that stay on the main D1 are removed with no trigger:

| Column | Main D1 reference |
| --- | --- |
| `remote_hosts.owner_user_id` | `users(id)`, cascade |
| `remote_memberships.user_id` | `users(id)`, cascade |
| `remote_invites.created_by_user_id` | `users(id)`, cascade |
| `remote_owner_transfers.from_user_id` | `users(id)`, cascade |
| `remote_owner_transfers.to_user_id` | `users(id)`, set null |
| `remote_sessions.user_id` | `users(id)`, cascade |
| `mobile_connect_links.user_id` | `users(id)`, cascade |
| `mobile_connect_links.desktop_session_id` | `auth_sessions(id)`, cascade |
| `company_sign_in_connections.updated_by_user_id` | `users(id)`, cascade |
| `company_sign_in_users.user_id` | `users(id)`, cascade |
| `slack_workspace_routes.account_id` | `users(id)`, cascade |
| `discord_guild_routes.account_id` | `users(id)`, cascade |
| `telegram_chat_routes.account_id` | `users(id)`, cascade |
| `telegram_link_codes.account_id` | `users(id)`, cascade |
| `hosted_servers.owner_user_id` | `users(id)`, no action |
| `server_member_limits.owner_user_id` | `users(id)`, cascade |

A later step must do these deletes and updates in code, from the account deletion and the session
revoke paths, for the time when `openbot-hosts` is the source of truth. While the main D1 is the
source of truth, the main D1 foreign keys do these deletes, and the capture records them (see
[Capture on the main D1](#capture-on-the-main-d1)).

## Capture on the main D1

Migration `apps/auth-api/migrations/0107_host_d1_capture.sql` adds to the main D1:

- `host_d1_capture`: the capture gate, one row with `id` 1. It has the same shape as
  `apps_d1_capture`: `enabled`, `epoch`, `copy_failures`, `last_failure_at`, `last_failure`,
  `updated_at`, `closed` and `bypass`. The migration makes it with `enabled` 0, `closed` 0 and
  `bypass` 0.
- `host_d1_changes`: the change outbox (`change_id`, `table_name`, `row_key`), as
  `apps_d1_changes`. `row_key` is the JSON array of the primary key of the changed row.
- 69 triggers: an `AFTER INSERT`, `AFTER UPDATE` and `AFTER DELETE` trigger on each of the 23 host
  tables, named `host_d1_<table>_insert`, `_update` and `_delete`.

Each trigger has `WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)`. When
it fires, it adds one row to `host_d1_changes`. An update that changes the primary key adds a second
row with the old key, as the apps triggers do. The apps capture triggers check only `enabled`. The
host triggers also check `bypass`, so a write that the engine makes on the main D1 in a batch with
`bypass` 1 (the reverse copy of a rollback) is not captured again.

The migration does not add the `BEFORE` write fences on the main D1 (`closed` = 1 refuses a write)
that `0103_apps_d1_capture.sql` has. The `closed` column is there for them. The step that adds the
`write` mode adds them.

`apps/auth-api/src/server/host-d1-tables.ts` gives the shared engine the prefix `host`, the 23 tables
with their columns and primary keys, and the columns that the compare sums (`HOST_D1`). Only the E2E
test imports it. The Worker has no `HOST_D1_MODE` setting yet, and the cron does not call the engine
for the host tables. So nothing sets `enabled` to 1 in production, preview or test, and the Worker
does not read or write `HOST_DB`. The dual write step adds the mode setting and the cron call.

### Writes that other triggers and foreign keys make

SQLite runs the triggers of a table also when another trigger or a foreign key action writes that
table. So the capture records these writes too:

- `auth_session_revokes_remote_sessions` (`AFTER UPDATE OF revoked_at ON auth_sessions`) sets
  `ended_at` on the `remote_sessions` rows of the revoked session. The capture records one
  `remote_sessions` change for each of these rows. The trigger also writes `remote_auth_events`.
  That table stays on the main D1, so the capture does not record it. The trigger stays as it is:
  while the main D1 is the source of truth, the change drain copies the ended sessions to
  `openbot-hosts`. When `openbot-hosts` becomes the source of truth, a later step must end these
  sessions in code, because a main D1 trigger cannot write `openbot-hosts`.
- `ON DELETE CASCADE` on the main D1: a delete of a `remote_hosts` row records the deleted child rows
  (for example `remote_memberships` and `remote_sessions`) as well as the host row. A delete of a
  `users` row records the host table rows that the cascade deletes.

### Test

`bun run test:host-d1-capture` (`apps/auth-api/scripts/host-d1-capture-e2e.ts`) applies the real
migrations to a local main D1 and a local `openbot-hosts`, and writes
`.openbot-build/host-d1-capture/report.json`. It checks that:

- The migration makes the gate off, and the main D1 has the 69 triggers and no other `host_d1_`
  trigger.
- `HOST_D1` has the same columns and primary keys as both databases.
- With the capture off, writes give 0 change rows.
- With the capture on, one insert, update or delete on `remote_hosts` (parent) and
  `remote_memberships` (child) gives one change row. A key change on `telegram_chat_routes` (a
  two-column key) gives the new and the old key. A parent delete also records the child rows of the
  cascade.
- With the capture on, `meta.changes` of a host row update is 2: D1 also counts the change row that
  the trigger writes. With the capture off, it is 1.
- With `bypass` 1, writes give 0 change rows.
- A revoke of an `auth_sessions` row records the `remote_sessions` change.
- The engine with the prefix `host` in mode `off` turns the capture off, clears the outbox and makes
  0 calls to `HOST_DB`.

### Cost

While the capture is off, each row write on a host table reads the one `host_d1_capture` row in the
trigger condition. It adds no row write and no query.

When the capture is on, each row that an insert, update or delete changes on a host table adds one
row write to `host_d1_changes` in the same statement (two for an update that changes the primary
key). The capture adds no query, because the trigger runs in the statement that writes the host
table. The change drain of the dual write step later deletes these rows in batches of up to 200
(`DRAIN_BATCH` in `d1-split-copy.ts`), which is one more row write for each captured row and a few
queries in each cron run. See the pull request of this step for an estimate.

### `meta.changes` with the capture on

D1 `meta.changes` counts the rows that triggers change too. With the capture on, a statement that
changes one host row reports 2, and a statement that changes no row still reports 0. The host code
has many checks such as `meta.changes === 1` or `!== 1` on host tables (for example lifecycle leases
and claims in `hosted-server-service.ts`, `company-sign-in.ts` and `custom-server-offers.ts`). These
checks fail when the capture is on. Before the dual write step turns the capture on, it must change
each of these checks to `RETURNING` or to `meta.changes > 0`, and a test must prove each changed
path with the capture on. While the capture is off, the triggers do not fire and `meta.changes` does
not change.

## Later steps

Each step is a separate PR. Each production switch needs the developer's approval.

1. Capture on the main D1: done, see [Capture on the main D1](#capture-on-the-main-d1). The capture
   stays off.
2. Dual write: the `HOST_D1_MODE` setting, and the cron copies the captured changes to `HOST_DB`
   with a backfill. This step also turns the capture on, through the engine, when the mode is not
   `off`. First, it changes the `meta.changes` checks on host tables (see
   [`meta.changes` with the capture on](#metachanges-with-the-capture-on)).
3. Bookmarks for each database: D1 session bookmarks kept per database, so a read after a write
   sees the write on the database that took it.
4. Statement moves: change the statements that join host tables with tables that stay on the main
   D1 (sessions, users, billing), so each statement reads one database.
5. Modes `shadow`, `compare`, `read` and `write`, as in [Apps D1](apps-d1.md#modes). The next mode
   starts only after 7 days with 0 compare differences.

## Not confirmed

- The 70% read share and its parts (51% and 19%) come from the brief of this step. This step did
  not query a production D1.
- Some tables are host data but are not in this step: `server_claims`, `team_tunnels`,
  `team_auth_tickets`, `remote_auth_events`, `host_truth_differences`, `company_sign_in_identities`,
  `company_sign_in_flows` and `company_sign_in_codes`. A later step decides about them.
- The brief named Slack and Discord link code tables. The main D1 has no such tables; only
  `telegram_link_codes` exists.
