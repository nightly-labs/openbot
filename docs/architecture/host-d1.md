# Host D1

Status: the database exists and is empty. Nothing reads or writes it. This step switches nothing
on. The main D1 (`openbot-auth`, binding `DB`) stays the only source of truth for the host tables.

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
revoke paths. The main D1 trigger `auth_session_revokes_remote_sessions` on `auth_sessions` also
writes `remote_sessions` and `remote_auth_events`. It cannot reach `openbot-hosts`, so the dual
write step must replace it for the moved copy.

## Later steps

Each step is a separate PR. Each production switch needs the developer's approval.

1. Capture on the main D1: migration `0107` with the capture gate, the change outbox and the
   triggers for the host tables (as `0103_apps_d1_capture.sql` does for apps).
2. Dual write: the cron copies the captured changes to `HOST_DB`, with a backfill.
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
