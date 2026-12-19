# Host D1

Status: production selects the mode `read` with the member `host-d1-read` of
`TRUTH_ADD_BACK_CUTS` (see [Mode](#mode)). The cron keeps the capture on the main D1 on, copies the
captured changes to `openbot-hosts` and compares sampled reads (see [Compare](#compare)). The
display reads that can be 3 minutes old go to `HOST_DB` while the copy is synced (see [Read](#read)).
`env.test` and `env.preview` set `HOST_D1_MODE` to `off`. Each request has a D1 session for
`HOST_DB` with its own bookmark (see [Bookmarks for each database](#bookmarks-for-each-database)).
The mode `read` (member `host-d1-read`) sends only the display reads that can be 3 minutes old to
this session, while the copy is synced (see [Read](#read)). The main D1 (`openbot-auth`,
binding `DB`) stays the only source of truth for the host tables.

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

`apps/auth-api/migrations/0115_host_d1_fence.sql` and
`apps/auth-api/migrations-hosts/0007_host_d1_fence.sql` add the write fences (`BEFORE INSERT`,
`UPDATE` and `DELETE`, aborting with `host_d1_moved` when `closed = 1 AND bypass = 0`) on all 23
host tables in both databases, plus the `AFTER INSERT`, `UPDATE` and `DELETE` reverse-change
triggers (`host_d1_reverse_changes` when `reverse = 1 AND bypass = 0`) on `openbot-hosts`.
`0115_host_d1_fence.sql` also guards `auth_session_revokes_remote_sessions` with
`(SELECT closed = 0 FROM host_d1_capture WHERE id = 1)` so revoking an `auth_sessions` row after
cutover does not hit the `remote_sessions` fence, and guards
`host_d1_mobile_connect_links_fence_delete` with
`enabled = 1 OR EXISTS (SELECT 1 FROM auth_sessions WHERE id = OLD.desktop_session_id)` so
cascaded deletes stay fenced during cutover (`enabled = 1`), while post-cutover `ON DELETE CASCADE`
from hourly `auth_sessions` retention still cleans up old main rows and direct deletes stay
fenced. `bun run test:host-d1-fence` verifies the fences, retention cascade, reverse triggers and a
full `tickD1Split` cutover and rollback cycle.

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
with their columns and primary keys, and the columns that the compare sums (`HOST_D1`). Only the
engine sets `enabled` to 1, and only when the host D1 mode is not `off` (see [Mode](#mode)).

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
- These settings run as `off`: the cron turns the capture off, the request path keeps the main D1
  handle for the main reads and the host reads (`hostD1` and `hostD1DisplayReads`), and nothing
  calls `HOST_DB`:
  - `HOST_D1_MODE` `write` or an unknown value.
  - `TRUTH_ADD_BACK_CUTS` with `host-d1-write`, `on`, both `host-d1-shadow` and `host-d1-compare`,
    both `host-d1-shadow` and `host-d1-read`, the production value with `host-d1-read` added, or the
    production value without its `host-d1-*` member.
  - `HOST_D1_MODE` `off` with the production `TRUTH_ADD_BACK_CUTS`, and `HOST_D1_MODE` `off` with
    `host-d1-read`.
  - `shadow` with no `HOST_DB`.
- `truthAddBackCuts` gives the same 16 cuts for the production `TRUTH_ADD_BACK_CUTS` (read from
  `wrangler.jsonc`) with and without `host-d1-compare`, and with `host-d1-read` in place of it. The
  production value does not have `host-d1-read`.
- `HOST_D1_MODE` takes precedence over `TRUTH_ADD_BACK_CUTS`. An empty `HOST_D1_MODE` uses
  `TRUTH_ADD_BACK_CUTS`. `HOST_D1_MODE` `read` selects `read`, also with the production cuts, and
  `HOST_D1_MODE` `compare` with `host-d1-read` selects `compare`. `host-d1-read` with no `HOST_DB`
  selects `off`.
- The production cuts with `host-d1-shadow` select `shadow`, and the request path keeps the main D1
  handle. With `HOST_D1_BACKFILL_ROWS` 3, `tickHostD1` turns the capture on and backfills all 23
  tables over more than one cron run. Then each table on `HOST_DB` has the same rows as on the main
  D1, and the truth stays `main`.
- After the backfill, an insert, an update and a delete on the main D1 go to `HOST_DB` in the next
  run, and the outbox is empty.
- `host-d1-compare` selects `compare`. The request path gets the same sampled handle for each
  request in one isolate. With `HOST_D1_COMPARE_SAMPLE` 1, a read of only host tables goes into
  `host_d1_compare_pending`, and a join with `users` does not.
- A switch from `shadow` to `compare` keeps the backfill epoch, so the copy does not start again.
- In `compare`, the next cron run compares the queued reads and finds 0 differences. After a change
  of one row on `HOST_DB` only, it finds 1 difference and keeps it in `host_d1_compare_differences`.
  The request path still reads the main D1 row, and the truth stays `main`.
- `checkHostD1` (`api:host-d1:check`) on the local databases shows truth `main`, the capture on, 23
  tables backfilled, `settled` true, and `same` false with 1 difference.
- The production cuts with `host-d1-read` in place of `host-d1-compare` select `read`. The request
  path gets one sampled main D1 handle for each isolate.
- In `read`, while `synced_at` is older than 3 minutes, `hostD1DisplayReads` gives the main D1
  handle, after 1 state read on `HOST_DB`.
- A switch from `compare` to `read` keeps the backfill epoch. The cron still compares the queued
  reads (1 compared), and the truth stays `main`.
- In `read` after a fresh sync, the first call of `hostD1DisplayReads` gives the main D1 handle.
  After 1 background state read, it gives one `HOST_DB` handle, and a host read on it returns the
  row that is only on `HOST_DB`. `hostD1` still gives the main D1 handle.
- A settled `HOST_DB` is not used in `compare`, with `HOST_D1_MODE` `compare`, or when
  `host-d1-read` and `host-d1-compare` are both set.
- In `read`, a host write goes to the main D1 only, and `hostD1` reads it at once. The server usage
  read (`recordServerUsage` with `hostD1DisplayReads`) does not find the new host before the next
  cron copy, and finds it after the copy. Then the outbox is empty.
- In `read`, when a `HOST_DB` display read fails, the main D1 answers the same read, and the next
  call of `hostD1DisplayReads` gives the main D1 handle.
- In `read`, while one host table is not backfilled for the current epoch, `hostD1DisplayReads`
  gives the main D1 handle.
- Mode `off` after `read` turns the capture off. A later write gives 0 change rows, and the run
  makes 0 calls to `HOST_DB`.

### Cost

While the capture is off, each row write on a host table reads the one `host_d1_capture` row in the
trigger condition. It adds no row write and no query.

When the capture is on, each row that an insert, update or delete changes on a host table adds one
row write to `host_d1_changes` in the same statement (two for an update that changes the primary
key). The capture adds no query, because the trigger runs in the statement that writes the host
table. The change drain (see [Dual write](#dual-write)) deletes these rows in batches of up to 200
(`DRAIN_BATCH` in `d1-split-copy.ts`), which is one more row write for each captured row and a few
queries in each cron run.

### `meta.changes` with the capture on

D1 `meta.changes` counts the rows that triggers change too. With the capture on, a statement that
changes one host row reports 2 (3 for an update that changes the primary key), and a statement that
changes no row still reports 0. While the capture is off, the triggers do not fire and
`meta.changes` does not change.

The dual write step changed each Worker check of an exact count (`=== 1`, `!== 1`) on a statement
that writes a host table, so that it is correct with the capture on and off:

- `d1Wrote(result)` in `observed-d1.ts` is `meta.changes > 0`. It replaces the exact check where the
  statement writes at most one row (a key, a lease or a state condition). This is the case in
  `hosted-server-service.ts`, `remote-control-plane.ts`, `d1-auth-repository.ts`,
  `company-sign-in.ts`, `custom-server-offers.ts`, `contabo-pool-refill.ts` and
  `billing-service.ts`.
- The auth retention prune (`auth-data-retention.ts`) needs the exact count for its row limit. A
  delete from a host table has `RETURNING 1`, and the prune counts the returned rows.
- In `remote-control-plane.ts`, the batch that writes a host row and `remote_auth_events` rows keeps
  the exact count for the `remote_auth_events` rows, because that table is not a host table.

Checks on statements that write only tables that stay on the main D1 did not change.

The E2E tests use the test D1 adapter `apps/auth-api/scripts/sqlite-d1.ts`. With
`HOST_D1_CAPTURE=on`, it turns the capture on in each database that it wraps. `bun run
test:host-d1-capture-writes` (`apps/auth-api/scripts/host-d1-capture-writes-e2e.ts`) runs the E2E
scripts that write host tables with this switch on, and writes
`.openbot-build/host-d1-capture-writes/report.json`. It also runs `session-idle-expiry-e2e.ts` and
`host-list-copy-e2e.ts` (Node) with the capture on in their local D1, and a company sign-in check.
The changed checks that no E2E path reaches are in [Not confirmed](#not-confirmed).

## Dual write

### Mode

`hostD1Mode` in `apps/auth-api/src/server/host-d1.ts` selects the mode in this order:

1. `HOST_D1_MODE`, when it is set and not empty. `env.test` and `env.preview` set it to `off`.
2. Else the member `host-d1-shadow`, `host-d1-compare`, `host-d1-read` or `host-d1-write` of `TRUTH_ADD_BACK_CUTS`
   (`truthAddBackHostD1Mode` in `truth-add-back-cuts.ts`). When the list has two different members,
   the mode is `off`.
3. Else `off`.

With no `HOST_DB` binding, the mode is `off`. The value goes through the parser of the other split
databases (`d1SplitMode`), and the host split accepts these values:

| Value | Effect |
| --- | --- |
| `off` (default) | The cron turns the capture off and clears the outbox. Nothing reads or writes `HOST_DB`. |
| `shadow` | The cron turns the capture on, backfills `HOST_DB` and copies the captured changes to it. No request reads `HOST_DB`. The truth stays `main`. |
| `compare` | As `shadow`. Also, the request path queues some reads of host tables, and the cron runs them on both databases and compares the rows (see [Compare](#compare)). Requests read only the main D1. The truth stays `main`. |
| `read` | As `compare`. Also, while the copy is settled for the current epoch, the display reads that can be 3 minutes old (`hostD1DisplayReads`) go to `HOST_DB` through the request session. If `host_d1_state.truth` is still `host` (during a rollback from `write`), requests keep using `HOST_DB` until the cron completes rollback to `main`. |
| `write` | The cron fences `main`, drains pending changes, verifies aggregates and flips `host_d1_state.truth` to `host` with `reverse = 1`. Requests and Durable Objects resolve `host_d1_state.truth` via `withHostD1Truth` (2 s TTL during transitions, 60 s TTL when settled, invalidated immediately on `host_d1_moved` with body-cloned retry on `fetch`). |

Unknown values run as `off`. `bun run test:host-d1-dual-write` (`apps/auth-api/scripts/host-d1-dual-write-e2e.ts`) verifies pre-cutover safety, `tickHostD1` cutover, in-flight `host_d1_moved` retry (including caught 500s), settled 60 s caching, `AccountLive` dynamic truth rebuild, pre-rollback safety, `tickHostD1` rollback, in-flight rollback retry and unreachable-`HOST_DB` fallback rules. Production remains at `host-d1-read` until the developer approves the `write` switch.

#### Why `TRUTH_ADD_BACK_CUTS`

Production has 77 text variables and 51 secrets, which is 128, the text binding limit (#24682,
`scripts/auth-api-text-bindings.ts`). A new variable, for example `HOST_D1_MODE`, makes each
production deploy fail (Cloudflare code 10055). CI deploys with `--keep-vars`, so a variable that is
removed from `wrangler.jsonc` stays on the live Worker and does not free a binding. A delete of a
live variable needs the developer's approval.

So production selects the mode with an existing variable. `TRUTH_ADD_BACK_CUTS` already turns on
the main D1 load cuts one by one, and the host split is also a main D1 load cut. Its parser
(`truthAddBackCuts`) keeps only the known cut names, so a `host-d1-*` member has no other effect.
The value `on` turns on all cuts but selects no host mode, so `on` cannot start a backfill.
`HOST_D1_MODE` stays the first choice, so the test and preview Workers stay `off`, and a later step
can use `HOST_D1_MODE` in production when a text binding is free.

Rollback: set `host-d1-compare` in place of `host-d1-read` and deploy. Then no request reads
`HOST_DB`, and the compare continues. To stop the compare, set `host-d1-shadow` and deploy. The capture stays on, so the
copy keeps its epoch and no backfill starts again. To stop the copy, remove the `host-d1-*` member
and deploy. The next cron run turns the capture off and clears the outbox. `HOST_DB` keeps its copy.
The next `shadow` starts a new epoch, wipes the copy and backfills again.

`HOST_D1_BACKFILL_ROWS` is the number of rows that one cron run backfills, for all tables together.
The default is 2000, the value that the Apps D1 and Billing D1 backfills used in production.
`HOST_D1_COMPARE_SAMPLE` is the sample rate of [Compare](#compare). The default is 100. No environment
sets them.

### Cron

`tickHostD1` runs each minute in the `SIGNAL_ENTRY_CRON` run, next to the Apps D1 tick. It calls the
shared engine (`tickD1Split` in `d1-split-copy.ts`) with `HOST_D1`:

- In mode `off`, the engine reads the `host_d1_capture` row (one query on the main D1 primary in each
  run). If the capture is on, it turns it off and clears `host_d1_changes`. It makes no call to
  `HOST_DB`.
- In modes `shadow`, `compare` and `read`, the engine takes the copy lease. It turns the capture on with a
  new epoch, then wipes and backfills each table on `HOST_DB` (up to `HOST_D1_BACKFILL_ROWS` rows in
  each run). Before and after the backfill step, it copies the changes from `host_d1_changes` in
  batches of up to 200 rows, up to 5 batches. It writes `HOST_DB` with `bypass` 1, so the cascade
  triggers do not fire. A failure goes to `copy_failures`, `last_failure_at` and `last_failure` of
  the gate, as for Apps D1.
- In modes `compare` and `read`, after the backfill is done, the engine also compares up to 25 queued reads, up
  to 5 times in each run. It copies the changes again before each of these compare rounds.

### Compare

In mode `compare`, `handleFetch` in `worker-handler.ts` replaces `bindings.DB` with a sampled handle
(`hostD1Main`). The handle reads the main D1 as before. After a read with `first`, `all` or `raw`, it
queues 1 in `HOST_D1_COMPARE_SAMPLE` reads in `host_d1_compare_pending` on `HOST_DB` (`d1SplitMain`,
as for Apps D1). It queues only a read where each table is a host table (`hostD1QueryTables`), so a
join with `users` or a session table is not compared. The queue holds up to 500 reads. The insert
runs in `waitUntil`, and a failed insert does not fail the request.

Most host reads use `replicaD1`, `primaryD1`, `observedD1Session` or `clientReplicaD1` of the
request handle, not the handle itself. These views keep the sampler of the sampled handle
(`observed-d1.ts`), so their reads are also queued. Before this, the views dropped the sampler, and
production compared 0 reads in compare mode.

Each isolate keeps one sampled handle for each main D1 handle. So the per-isolate caches that use
the D1 handle as a key (for example the session activity writes in `d1-auth-repository.ts`) keep
their entries from one request to the next.

The cron runs each queued read on the main D1 primary and on `HOST_DB`, and compares the rows. It
adds the result to `host_d1_compare_counts` (`same`, `different`, `unsettled` or `failed`, for each
day and table). When the rows are not the same and `host_d1_changes` has a change for one of the
tables, it tries again in the next run, up to 5 times, then counts `unsettled`. It keeps the last
100 differences, with the SQL and the parameters, in `host_d1_compare_differences`.

The cron reads the queue in order of `created_at` and `rowid`. Each sample gets at most one
attempt in a run, even when several batches have the same timestamp. If the first attempt at
a read fails with a network error, the sample stays in the queue for the next run. A second
network error, an overload or a SQL error counts as `failed`. This retry applies only to
read-only comparisons. It cannot repeat a write or change a recorded result.

The Durable Objects and the cron get the D1 binding directly, so their reads are not compared. In
modes `off` and `shadow`, `hostD1Main` gives `bindings.DB` back with no change.

The switch from `host-d1-shadow` to `host-d1-compare` keeps the epoch, because
the capture is on (`D1SplitCopy` increments the epoch only when it turns the capture on). Compare
starts when the backfill is done. Until then, the queue holds up to 500 sampled reads.

### Read

In mode `read`, the cron and the sampled main handle work as in `compare`. The main D1 stays the
truth, and every write goes to the main D1. A switch from `shadow` or `compare` to `read` keeps the
epoch, so no new backfill starts.

The copy on `HOST_DB` is 1 to 3 minutes behind the main D1: a main write gets to `HOST_DB` with the
next cron copy. So `read` moves only the reads where an old row for 3 minutes is harmless, as Apps D1
`read` moves only its catalog reads. A read that a decision, a write or a repair uses stays on the
main D1. Else a new host or session can fail its first check, a repair can write an old membership
or session row back into the host state object, and a removed member can keep access for longer
than the 120 s revoke bound. Only the mode `write` (the truth move) removes this lag.

There are two handles:

- `hostD1(bindings)` gives `DB` in each mode. Each moved read in [Statement moves](#statement-moves)
  uses it, except the reads in the table below.
- `hostD1DisplayReads(bindings)` gives a `HOST_DB` read handle in mode `read` while the copy is
  settled, else `DB`. The handle is `d1SplitSettledReads` in `d1-split-reads.ts`, the same read
  wrapper as the Apps D1 and billing reads. Its reads go through `observedD1(HOST_DB)`, the
  `HOST_DB` request session and its bookmark (see
  [Bookmarks for each database](#bookmarks-for-each-database)). When a `HOST_DB` read fails, the
  main D1 answers the same read, and the wrapper clears the readiness of that isolate.

Reads that use `hostD1DisplayReads`:

| File | Read | Why 3 minutes of lag is harmless |
| --- | --- | --- |
| `routes/v1/me/server-usage.ts` | `SERVER_USAGE_HOST_SQL` in `recordServerUsage` (the host exists, its owner, and hosted or not) | It only selects one analytics event (`server_usage_day`) for a closed day. No D1 write, no access decision and no repair follows. With an old row, the event of a host that is less than 3 minutes old is not sent, or the event of a server that changed its owner or its hosting in the last 3 minutes goes to the old owner or has the old kind. |

Reads that stay on `hostD1` (the main D1), with the reason:

| Reads | Reason |
| --- | --- |
| `request-auth.ts` (the account sessions, the mobile links and tickets, the devices list) | Sign-in, session and device checks. A new link or session must work at once, and a revoke must act at once. |
| `remote-control-plane.ts`: session start, session tickets, resume claims, `sessionOpen`, host tickets, `findSignedInSession` (`SIGNED_IN_SESSION_SQL`) | Access decisions. A new host or session must pass its first check, and a removed member must be refused at once. |
| `remote-control-plane.ts`: `hostCopyRows`, `#hostCopies`, `memberHostRows` | They fill and repair the host state object and the list copy, which keep the rows. An old row would stay in the copy. |
| `remote-control-plane.ts`: `listHosts`, `listHostsWithTransfers`, `listMembers`, owner transfers | The host and member lists show a write of the same user (a new host, an invite, a removal, a transfer) at once. A 3-minute lag makes read-after-write worse. |
| `billing-entitlement.ts`, `hosted-billing.ts`, `billing-service.ts` | Plan, storage and member limit decisions, and the billing state after a checkout. |
| `credit-codes.ts`, `credit-service.ts`, `credit-spending.ts`, the credit media and Google apps credit services | Spend and redeem decisions. |
| `license-service.ts` (`getState`) | `used` gates license seats, and the same state feeds the member and owner lists. |
| `account-deletion.ts` | The paid server counts block the deletion. |
| `company-sign-in.ts` | SCIM and company sign-in decisions. |
| `hosted-server-service.ts`, `hosted-pool-snapshot.ts`, the hosted site service and its cron cleanup | Lifecycle, pool and site decisions that write after the read. |

The copy is settled when `host_d1_state.synced_at` is less than 3 minutes old and all 23 tables have
the phase `done` in `host_d1_backfill` at the state epoch. `d1SplitSettled` in `d1-split-reads.ts`
reads this state on the `HOST_DB` primary, in `waitUntil`, at most once each 5 seconds in each
isolate. The request does not wait for the read: it uses the last result, and only when that result
is less than 30 seconds old. So the first request in an isolate reads the main D1. A failed state
read sends the display reads back to the main D1, and a state read with no answer does so after 30
seconds. This check adds no main D1 query.

Limits of `read`:

- A failed `HOST_DB` display read is done again on the main D1, so the request does not fail. The
  next display reads in that isolate use the main D1 until the next state read finds the copy
  settled.
- The readiness check is 1 `HOST_DB` primary query each 5 seconds in each isolate that serves a
  display read.
- `read` moves few reads, so it removes little main D1 load. It mainly checks the `HOST_DB` path
  (the session, the readiness and the latency) in production before `write`.

`bun run test:host-d1-capture` checks the mode selection, the readiness, the server usage read and
the cron in `read` (see [Test](#test)). `bun run test:host-state-sessions`
(`apps/auth-api/scripts/host-state-sessions-e2e.ts`) runs the host state object with a local
`HOST_DB` in `read` and a settled copy that is behind the main D1. A host ticket and a session
ticket for a new host that is not on `HOST_DB` are issued, and a removed member whose active
membership is still on `HOST_DB` is refused at once. The control plane reads no host table on
`HOST_DB`, and `hostD1DisplayReads` gives `HOST_DB` in the same requests.

### Check

`bun run api:host-d1:check` (`apps/auth-api/scripts/host-d1-check.ts`; add `--env test` for the test
Worker) writes `.openbot-build/host-d1-check/report.json`. It runs only read-only SQL through
`wrangler d1 execute`:

- On the main D1: the `host_d1_capture` row (by its key), and `max` and `min` of `change_id` in
  `host_d1_changes` (from the primary key). It reads no host table.
- On `HOST_DB`: `host_d1_state`, the size of `host_d1_compare_pending`, `host_d1_backfill`, the
  `host_d1_compare_counts` of the last 7 complete UTC days and today, and the last 20 rows of `host_d1_compare_differences`
  without the parameters, so the report has no user values.

The report shows `truth`, `capture`, `settled` (all 23 tables backfilled in the current epoch, and
`synced_at` less than 5 minutes old) and `same` (`null` with no compare, `false` when a compare found
a difference or failed). With `same: false`, the exit code is 1.

`compare.daily` includes dates with no samples. Each count is for one table in a comparison.
While `truth` is `main`, the command also exits with code 1 unless `comparisonReady` is true.
The copy must be settled. The backfill must have finished before the first date. Each date,
including today, must have a match. A difference, a failure, an unresolved comparison or a
sample that awaits a retry prevents a pass. The last successful sync must be later than the
last copy failure. The command reads the host state, backfill, counts and differences in one
snapshot. It checks the main capture settings before and after that read. Capture must stay
on in the same epoch. Main must accept writes, with no bypass, hold or reverse copy. After
rollback the secondary stays closed to direct writes. This check reads data only. It does not
change the write mode or give approval for a switch.

The Apps D1 check also compares the row counts and sums of each table on both databases. The host
check does not, because that reads all rows of the host tables on the main D1 primary.

### Main D1 load

The cron runs once each minute. The table gives the statements on the main D1 primary in one run. A
batch counts as one statement for each statement in it.

| Mode | Statements each minute |
| --- | --- |
| `off` | 1: the gate read. |
| `shadow`, no backfill | 4 to about 8: 2 gate reads, 2 outbox reads, and when changes wait, 1 row read for each changed table and 1 outbox delete. |
| `shadow`, backfill | The number above, plus 1 page read (by `rowid`) for each table that the run copies, up to 23. All pages together have up to 400 rows. |
| `shadow`, upper bound | About 280: 2 gate reads, the enable, 10 drain rounds of up to 25 statements (only when more than 200 changes wait in each round), and 23 page reads. |
| `compare` | The `shadow` number, plus 2 statements for each compared read (the read and an outbox count), up to 250. 4 more drain calls add 4 outbox reads when no change waits, and up to 500 in the worst case. |
| `read` | The `compare` number. The readiness check reads only `HOST_DB`. |

The production primary refuses queries at about 23,000 statements a minute (see
`apps/auth-api/AGENTS.md`). The `shadow` upper bound is about 1.2% of it, and the `compare` upper
bound is about 4.5%. The change reads use the primary key.

A backfill copies up to 400 rows each minute, so it takes about (host rows / 400) minutes. For
example, 400,000 rows take about 17 hours. This step did not count the production host rows (see
[Not confirmed](#not-confirmed)). The change drain runs during the backfill too.

## Bookmarks for each database

A D1 bookmark is a position in one database. A bookmark of the main D1 means nothing to
`openbot-hosts`, and the reverse. Thus each database has its own bookmark and its own header:

| Database | Header | Contract |
| --- | --- | --- |
| Main D1 (`DB`) | `X-OpenBot-D1-Bookmark` | `ACCOUNT_BOOKMARK_HEADER` |
| `openbot-hosts` (`HOST_DB`) | `X-OpenBot-Host-D1-Bookmark` | `ACCOUNT_HOST_BOOKMARK_HEADER` |

Both are in `packages/contracts/src/account-bookmark.ts`. The host header uses the same format and
the same check (`isAccountBookmark`). The main header did not change: its name, format and meaning
are the same, so released clients keep read-after-write on the main D1.

### Worker

`withD1RequestSession` (`apps/auth-api/src/server/d1-request-session.ts`) keeps one request session
for each database. The Worker passes `DB` and `HOST_DB` (`worker-handler.ts`). Each session takes
its bookmark only from its own header and has the same rules as before:

- A write request (not `GET` or `HEAD`) uses `first-primary`.
- A read request starts the session at the bookmark of its header. A read without a bookmark uses
  `first-unconstrained` (a replica).
- When a replica read misses a row and the answer is 403 or 404, the request runs again with
  `first-primary` on each database.

One rule is only for `HOST_DB`: a read request with a main bookmark and no host bookmark starts the
`HOST_DB` session with `first-primary`. A client released before this step sends only the main
bookmark. It can have written a host row, and a `HOST_DB` replica can be older than that write. This
rule costs `HOST_DB` primary reads, not main D1 primary reads. It can go when the minimum app version
is at or after the release with this step.

A session opens only when a statement uses it. Code reaches the `HOST_DB` session through
`observedD1(HOST_DB)`, and the helpers in `observed-d1.ts` (`requestBookmarkD1`, `clientBookmarkD1`,
`clientReplicaD1`, `replicaShowsClientWrites`, `requestRechecksOnPrimary`) find the session of the
database that they get. The response gets each header only for a database that the request used,
with the newest bookmark of that session. A request that does not use `HOST_DB` makes no `HOST_DB`
call and gets no host header. This is the case for all requests after this step.

### Clients

`packages/team-client/src/account-bookmark.ts` keeps the newest bookmark of each header for each
account origin. `accountBookmarkHeaders` sends both, and `rememberAccountBookmark` keeps both. A
server failure (5xx) deletes both. The desktop main process, the web client and mobile use these
functions, so they send the host header from this release.

`adoptAccountBookmark` (the bookmark from AccountLive) changes only the main bookmark. AccountLive,
`withD1ReplicaReads` in Durable Objects, and the host list copy (`host-list-copy.ts`) use only the
main bookmark. A later step adds the host bookmark to them when they read `HOST_DB`.

### Host state copy

The host state copy (`HostState`, `host-state-object.ts`) keeps the main D1 bookmark in `v1:bookmark`
and the `HOST_DB` bookmark in `v1:host-bookmark`. `hostCopyRows` (`remote-control-plane.ts`) reads the
host rows with the `HOST_DB` bookmark and the account rows (`auth_sessions`, server payments) with the
main bookmark, and gives each bookmark back for its own database.

- Without `hostTruthDatabase`, both databases are the main D1. The copy keeps one bookmark in
  `v1:bookmark`, the newest of all 4 reads, as before. The SQL does not change.
- With `hostTruthDatabase`, the copy reads a replica only when it has both bookmarks. A copy from
  before this change has only `v1:bookmark`, so its first read is on the primary of each database.

`bun run test:host-d1-write-host-reads` checks in `write` mode that the main D1 session gets only
main bookmarks and the `HOST_DB` session gets only `HOST_DB` bookmarks.

### Test

`bun run test:host-d1-bookmarks` (`apps/auth-api/scripts/host-d1-bookmarks-e2e.ts`) runs the real
Worker handler with a local main D1 and a local `openbot-hosts`, each with a primary and a replica
that lags. The two databases give bookmarks in different ranges. It writes
`.openbot-build/host-d1-bookmarks/report.json` and checks that:

- A write on the main D1 returns only the main header. A client that sends only the main bookmark
  reads its write while the main replica lags, and makes no `HOST_DB` call.
- A write on `HOST_DB` returns only the host header. A read with that bookmark reads the write while
  the `HOST_DB` replica lags.
- A request that reads both databases opens each session with the bookmark of its own header and
  returns each bookmark in its own header. Each database takes a bookmark only from its own header.
  Each database opens sessions only with bookmarks that it gave.
- A read with only the main bookmark reads `HOST_DB` from its primary. A read with no bookmark reads
  the `HOST_DB` replica.
- A `HOST_DB` row that the replica does not have is read again on the `HOST_DB` primary before a 404.
- A request that does not read `HOST_DB` makes no `HOST_DB` call and returns no host header.
- The desktop transport keeps one bookmark for each database and sends each in its own header. An
  AccountLive bookmark changes only the main bookmark, and a 5xx deletes both.

## Statement moves

A statement that joins a host table with a table that stays on the main D1 cannot run when the host
tables are on `openbot-hosts`. This step changes these statements so that each one reads one
database, and joins the rows in code. Truth stays on the main D1: `hostD1(bindings)`
(`apps/auth-api/src/server/host-d1.ts`) gives `DB` in each mode, so every moved statement reads the
main D1 as before. Only the mode `write` will make the moved host reads use `HOST_DB`, through this
handle and its request session, so the `HOST_DB` bookmark rules will apply to them. In `read`, only
the display reads of [Read](#read) use `HOST_DB`, through `hostD1DisplayReads`.

### Scan

`bun run test:host-d1-statements` (`apps/auth-api/scripts/host-d1-statements-e2e.ts`) reads each
TypeScript file in `apps/auth-api/src` and finds each SQL string and each `db.batch([...])`. It finds
the tables of each statement and of each batch, and gives each a key from its file and its SQL. A
statement or batch that names a host table (`host-d1-tables.ts`) and a table of another database
(main D1, Apps D1 or Billing D1) is a crossing. Each crossing must be in
`apps/auth-api/scripts/host-d1-statements.ts`:

- `HOST_D1_KEPT_STATEMENTS`: a write that must stay atomic while truth is on the main D1, with the
  plan for it.
- `HOST_D1_PENDING_STATEMENTS`: a read that must still move. It is empty after this step.

A kept entry can have `writeModeTest`: the name of the E2E script that proves the path that runs in
`write` mode in place of the crossing. The crossing then runs only while truth is on the main D1.

The scan fails when a crossing is not listed, when an entry does not match a statement, when a read
is kept, when a `writeModeTest` has no E2E script or no package script, or when `HostD1Mode` has a
`write` mode while a kept entry without `writeModeTest` or a pending entry remains. This last check
is the guard for the host writes, as the mixed-batch check (`routedBatch`) is for Apps D1. It writes
`.openbot-build/host-d1-statements/report.json` with each crossing, its tables, its lines and its
state.

### Moved reads

These statements read one database now. The host part reads `dependencies.hosts` (or `#hosts` in
`D1AuthRepository`), and the main part reads `DB`.

| File | Function | Host tables | Main tables | Split |
| --- | --- | --- | --- | --- |
| `remote-control-plane.ts` | `startSession` | `remote_memberships`, `remote_hosts`, `remote_sessions` | `auth_sessions` | The membership read has no `auth_sessions` `EXISTS`. When the row has an active session, an `auth_sessions` read on the main D1, with the read target of the membership read, checks that the caller's account session is live. Else the row has no active session. |
| `remote-control-plane.ts` | `validateResumeClaims`, `validateResumeClaimsBatch` | `remote_sessions`, `remote_memberships`, `remote_hosts` | `auth_sessions` | The session read gives `auth_session_hash`. One `sessionsSignedIn` read checks all claimed sessions. |
| `remote-control-plane.ts` | `findSignedInSession` | `remote_sessions`, `remote_memberships`, `remote_hosts` | `auth_sessions`, `users` | The account read and the session read run in parallel, each on its own database, and join on the user and the account session hash. |
| `remote-control-plane.ts` | `issueSessionTicket`, `sessionOpen` | `remote_sessions`, `remote_memberships`, `remote_hosts` | `auth_sessions` | The session read, then `sessionsSignedIn`. `sessionOpen` checks the replica pair first, then the primary pair. |
| `remote-control-plane.ts` | `hostCopyRows`, `#hostCopies` | `remote_host_credentials`, `remote_sessions` | `auth_sessions` | `auth_live` is not a column. `hostCopyRows` reads the account session owners on the main D1 with the bookmark or `first-primary` of the session read, and sets `auth_live`. |
| `d1-auth-repository.ts` | `redeemMobileAuthTicket` | `remote_hosts` | `team_auth_tickets` | The ticket read on the main D1, then `#bindingHost` when the ticket has a host. |
| `d1-auth-repository.ts` | `redeemMobileConnectLink` | `mobile_connect_links`, `remote_hosts` | `auth_sessions` | The link and its host on the host database, then the desktop account session on the main D1. |
| `d1-auth-repository.ts` | `listMobileAuthDevices` | `remote_memberships`, `remote_hosts` | `auth_sessions`, `mobile_auth_sessions` | With a host, the host check first. No row gives no devices. Then the devices read without the `EXISTS`. |
| `d1-auth-repository.ts` | `listAccountSessions` | `hosted_servers` | `auth_sessions`, `mobile_auth_sessions` | Two reads in parallel, joined on `auth_session_id`. |
| `remote-control-plane.ts` | `listHosts`, `listHostsWithTransfers`, `memberHostRows` | `remote_hosts`, `remote_memberships`, `hosted_servers`, `remote_owner_transfers`, server member limits | `licenses`, `billing_subscriptions` | The host read gives the key handovers, the member limit and the payer columns (`serverPayersColumnsSql`). Then one `SERVER_PAYMENTS_SQL` read gives the open licenses of the owners and the entitled subscriptions of the servers. `withHostListings` builds `owner_licenses` and `server_entitlements` in code, with the same JSON shape as before. No read when there are no hosts. |
| `remote-control-plane.ts` | `incomingOwnerTransfers`, `acceptOwnerTransfer`, `#ownerTransfer`, the transfers of `listHostsWithTransfers` | `remote_owner_transfers`, `remote_hosts` | `users` | The transfer read has no sender columns. `ownerTransferRows` reads the senders in one `users` read and drops a transfer whose sender is gone. No read when there are no transfers. |
| `remote-control-plane.ts` | `listMembers` | `remote_memberships` | `users` | The memberships, then one `users` read. A membership whose user is gone is dropped, as the inner join did. |
| `billing-entitlement.ts` | `getServerEntitlement` | `remote_hosts`, `hosted_servers`, `remote_owner_transfers`, server member limits | `licenses`, `billing_subscriptions` | The payers read and the payments read run in parallel. `serverEntitlementRows` keeps a subscription when the host exists and the payer is the owner or an accepted transfer sender, or when the payer is the hosted owner. |
| `billing-entitlement.ts` | `accountHasServerPlan`, `ownerLicenseForHost` | `hosted_servers`, `remote_hosts` | `billing_subscriptions`, `licenses` | `accountHasServerPlan`: two reads in parallel. `ownerLicenseForHost`: the host owner, then the owner licenses. |
| `credit-spending.ts` | `spendAccess` | `remote_memberships`, `remote_hosts` | `users` | The host check and the account check run in parallel. The host check also decides if a server can use the owner's paid credits. A server wallet makes only the host check. |
| `credit-codes.ts`, `credit-service.ts` | `redeemCreditCode`, `#fulfil` | `remote_memberships` | `users` | The account read and the membership read run in parallel. No membership read without a server. |
| `license-service.ts` | `getState` (`licenseUserRows`, `licenseCoverageRows`) | `remote_memberships`, `remote_hosts` | `users`, `licenses` | The members (or the owners), then one `users` read with `json_each`. Users that are gone are dropped. No coverage read when the user is a member of no other owner's server. |
| `server-usage.ts` | `recordServerUsage` | `remote_hosts` | `users` | The host read and the owner read run in parallel. No usage is recorded when one row is missing or analytics is off. |
| `account-deletion.ts` | `blockers` | `hosted_servers`, `remote_hosts`, `custom_server_offers` | `billing_subscriptions`, `licenses` | The paid plans read (`ACCOUNT_DELETION_PAID_PLANS_SQL`) on the main D1 and the host batch (`ACCOUNT_DELETION_PAID_SERVERS_SQL` and the shared servers) run in parallel. The paid count is the sum of the two counts. |
| `billing-service.ts` | `getState` (`serverPlanRows`) | `hosted_servers`, `remote_hosts`, `remote_owner_transfers`, plan moves | `billing_subscriptions` | The subscriptions of the account, then one host read of their servers with `json_each`. The code sorts the rows as the SQL did: names with no value last, then the ASCII name without case, then `updated_at` from new to old. No host read with no subscription. |
| `billing-service.ts` | `buyStorage`, `#planChangeTarget` (`ownedHostedServer`) | `hosted_servers` | `billing_subscriptions` | The subscription read gives the server, then the host read checks the owner, the operator machine and the storage tier. |
| `billing-service.ts` | `#firstPlanStarted` | `hosted_servers` | `users` | The email read and the server name read run in parallel. The email goes only when both rows exist. |
| `company-sign-in.ts` | `scimUser` | `company_sign_in_domains`, `company_sign_in_users` | `users` | The user read (by id or by email), then one host read of the domain and the managed user. No user, or an email outside the domains, gives no user. |
| `hosted-pool-snapshot.ts` | `readHostedPool` | `operator_hosts`, `hosted_servers` | `billing_subscriptions` | The machines and their servers, then one `billing_subscriptions` read grouped by server with `json_each`. No plan read when no machine has a server. |
| `hosted-server-service.ts` | `create` (unpaid reuse), `tick` (plan changes, abandoned unpaid servers, ended plans) | `hosted_servers` | `billing_subscriptions` | `pickHostedRows`: the candidates on the host database, then the plan facts of their servers (open and entitled) on the main D1, then the full rows of the picked servers. The code keeps the order and the limit of the SQL. No main read with no candidate. |
| `hosted-server-service.ts` | `reportActivity` (the read when the lifecycle write changes nothing) | `hosted_servers` | `auth_sessions` | The account session read by token hash, then the server read by `auth_session_id`. |
| `hosted-site-server.ts`, `billing-entitlement.ts` | `resolveHostedSiteBucket`, `adoptUnlinkedHostedSites` (`entitledServerIds`, which replaces `serverPlanEntitledSql`) | `remote_hosts`, `hosted_servers`, `remote_owner_transfers` | `billing_subscriptions` (main), `server_site_limits`, `hosted_sites` (Apps D1) | Each environment now uses the path that production uses with Apps D1 on: the custom limit on Apps D1, then the server check on the host database. The entitled subscriptions of the user's servers on the main D1, then the accepted transfers on the host database only for a subscription that another user pays. The adopt reads the host first, then writes Apps D1. |

`hostCopyRows` keeps one bookmark for its reads. Before 2026-12-15, its listings (`hostListingRows`)
read the hosts in one session and the payments in a second session, and kept the newer bookmark of
the two. The host list now reads D1, so the listings are removed. One bookmark is correct while
`hostD1` gives `DB`, which is so in each mode up to `read`. The mode `write` must keep one bookmark for each database there, because a main D1 bookmark means nothing to `HOST_DB`.

`sessionsSignedIn` takes the session rows and a main D1 handle. A row with no account session hash
is signed in. For the other rows, it reads all hashes in one `auth_sessions` statement on that
handle. It makes no read when no row has a hash. Each caller gives the handle with the read target of
its session read: the request target, the replica, the primary or the copy bookmark. Thus each check
reads the same data as the old `EXISTS` in the same statement, also on a POST request, where the
request target is the primary.

### Main D1 queries on hot paths

The counts are for a request with no replica lag. "Now" is production, with `hostD1` on `DB`. The
mode `read` keeps these counts, because `hostD1` gives `DB` in `read` too. The one exception is the
server usage report, which has the "Split" counts in `read` with a settled copy. "Split" is the
counts when the host reads are on `HOST_DB`, which needs the mode `write`.

| Path | Before | Now and `read` (main D1) | Split (main D1 + `HOST_DB`) |
| --- | --- | --- | --- |
| Session ticket POST, signed-in session (`findSignedInSession`) | 1 replica | 2 replica, in parallel | 1 + 1 |
| Session ticket POST, replica lag | 1 replica + 1 primary | 2 replica + 2 primary | 1 + 1 replica, 1 + 1 primary |
| Session start, new session (`startSession`) | 1 read + 1 write batch | 1 read + 1 write batch | 0 + 1 read, 1 write batch |
| Session start, active session | 1 read + 1 write batch | 2 reads + 1 write batch | 1 + 1 read, 1 write batch |
| Resume claims batch | 2 | 2, + 1 when a session has a hash | 0-1 + 2 |
| `issueSessionTicket`, `sessionOpen`, `validateResumeClaims` | 1 | 1, + 1 when the session has a hash | 0-1 + 1 |
| Host list copy (`#hostCopies`) | reads as before | + 1 owners read for each copy read (bookmark or primary) when a session has a hash | the copy reads move to `HOST_DB` |
| Membership read (`listMobileAuthDevices` with a host) | 1 | 2 | 1 + 1 |
| Account sessions list | 1 | 2, in parallel | 1 + 1 |
| Mobile link redeem, mobile ticket redeem with a host | 1 | 2 | 1 + 1 |
| Host list (`listHosts`, `listHostsWithTransfers`) with servers | 1 | 2, + 1 with a pending incoming transfer | 1-2 + 1 |
| Host list of an account with no server | 1 | 1, + 1 with a pending incoming transfer | 0-1 + 1 |
| `getServerEntitlement` (member limits, registration) | 1 | 2, in parallel | 1 + 1 |
| Credit spend from a user wallet (`spenderAllowed`) | 1 | 2, in parallel | 1 + 1 |
| Credit spend from a server wallet | 1 | 1 | 0 + 1 |
| Server usage report | 1 | 2, in parallel | 1 + 1 |
| License state (`getState`) | 2 | 3-4 | 2 + 1-2 |
| Account deletion blockers | 1 batch | 1 read + 1 batch, in parallel | 1 + 1 batch |
| Billing state server plans (`getState`) | 1 | 2 | 1 + 1 |
| Storage buy, plan change target | 1 | 2 | 1 + 1 |
| First plan email (`#firstPlanStarted`) | 1 | 2, in parallel | 1 + 1 |
| SCIM user read (`scimUser`) | 1 | 2 | 1 + 1 |
| Hosted pool snapshot (cron) | 1 | 2 | 1 + 1 |
| Hosted tick: plan changes, abandoned unpaid servers, ended plans (cron, each) | 1 | 1 with no candidate, else 3 | 0-1 + 1-2 |
| Hosted create, unpaid reuse | 1 | 1-3 | 0-1 + 1-2 |
| Hosted activity report, when the lifecycle write changes nothing | 1 | 2 | 1 + 1 |
| Site bucket, custom limit (Apps D1 on, as production) | 1 Apps + 1 main | 1 Apps + 1 | 1 Apps + 0 + 1 |
| Site bucket, shared (Apps D1 on, as production) | 1 Apps + 1 main | 1 Apps + 1-2 | 1 Apps + 1 + 0-1 |

The added main D1 reads are only "now", while `hostD1` gives `DB`. With the split, each main D1 count
is the same as before or lower, with one exception: a host list with a pending incoming owner
transfer makes 2 main D1 reads (payments and senders) instead of 1. A pending transfer is rare and
ends when the receiver accepts or declines it. With Apps D1 `off` (preview and test), the site bucket
now makes the split reads that production makes, not one joined read. The owners read runs on the
main D1 also when the token owner reads or the session truth object are on, as the old `EXISTS` did.

### Kept writes

These writes stay atomic on the main D1 while truth is there. Each one has a plan before `write`
mode. The scan blocks a `write` mode while one remains without a `write` mode path.

#### Ordered writes in `write` mode

The ordered path runs only when the host truth is on `HOST_DB`. The `hostTruth` option of
`D1AuthRepository` and of `CompanySignInService` gives that database. The write gate (see
[Write gate](#write-gate)) sets this option in `request-auth.ts` and in the account deletion cron.
No configuration sets the gate, so the option is not set in production. Without the option, each
function runs its current batch on the main D1, so production does not change. With the option,
these statements use `hostTruth`:

- The statements of the functions below.
- Each statement of `CompanySignInService` on a host table. See
  [Company sign-in in `write` mode](#company-sign-in-in-write-mode).
- Every host read through `#hosts` in the two classes: `#bindingHost`, the link read of
  `redeemMobileConnectLink`, `listMobileAuthDevices`, `listAccountSessions`, `scimUser` and the
  domain read of the company sign-in.
- The link writes of `revokeMobileConnectLink`, `closeAccount` and `redeemMobileConnectLink`. See
  [Mobile link writes in `write` mode](#mobile-link-writes-in-write-mode).

The other host writes of `D1AuthRepository` still use the main D1; the `write` step moves them.

- `redeemMobileAuthTicket`: read the host from `HOST_DB`, check the device key and the owner, then
  write the session, the mobile session and the ticket use in one batch on the main D1. There is no
  host write, so there is nothing to undo.
- `replaceMobileConnectLink`: read the host from `HOST_DB` and the desktop session from the main D1,
  then write the new link and revoke the old links in one batch on `HOST_DB`. The batch checks the
  owner and the device key again on `HOST_DB`. When the batch fails, no row changes; a retry
  completes it. There is no main write, so there is nothing to undo. A redeem checks the desktop
  session again.
- `scimCreate`: write the user on the main D1 (`ON CONFLICT DO NOTHING`), read its id, then write
  the company user on `HOST_DB` (upsert). When the second write fails, the user stays without a
  company user and the SCIM call fails. A retry finds the same user and completes the company user,
  with no second user.

`bun run test:host-d1-ordered-writes` (`apps/auth-api/scripts/host-d1-ordered-writes-e2e.ts`) runs
these functions on a local main D1 and a local `HOST_DB` with `hostTruth` set, and the batch path on
one main D1. A trigger on the local `HOST_DB` makes the second write fail. It checks that:

- The ordered path gives the same rows as the batch path.
- The ordered path reads the host from `HOST_DB`, not from an old main copy, and writes the links
  only on `HOST_DB`. A changed device key on `HOST_DB` refuses a ticket.
- A failed link write changes no row on either database, and a retry adds the link. Each link points
  to a live session.
- A failed company user write keeps the user without a company user, and a retry completes the
  company user with the same user and no second user.

It writes `.openbot-build/host-d1-ordered-writes/report.json`.

#### Company sign-in in `write` mode

The `openbot-hosts` migrations (`apps/auth-api/migrations-hosts/0001_host_tables.sql`) create
`company_sign_in_connections`, `company_sign_in_domains`, `company_sign_in_users`,
`remote_memberships` and `remote_hosts`. With the `hostTruth` option, `CompanySignInService` sends
each statement on these tables to the `HOST_DB` primary (`#hosts`, which is
`primaryD1(hostTruth)`):

- The connection and domain reads: `usesCompanySignIn`, `startSignIn`, `scimConnection`, the
  connection read of `settings` and the connection check of the sign-in finish.
- The reads that decide a write: the owner read of `remote_hosts` (`#requireOwner`), the domain
  read of `#requireFreeDomains`, the inactive check of the sign-in finish and the
  `remote_memberships` read of the SCIM user change.
- The connection writes: `setEnabled`, `remove`, `createScimToken` and `revokeScimToken`.
- The connection test (`#saveTestedConnection`): the connection upsert, the domain delete and the
  domain inserts. These statements are all on host tables, so they stay one batch, on `HOST_DB`.
  When the batch fails, no row changes, and the owner tests the connection again.
- The `company_sign_in_users` writes of `scimCreate` and `scimSetActive`.

The service uses no replica session on either database, so it gives no bookmark to a
`withSession` call. These tables are not on `HOST_DB` and stay on the main D1: `users`,
`auth_sessions`, `company_sign_in_flows`, `company_sign_in_codes`, `company_sign_in_identities`,
`email_login_challenges` and the session directory rows.

Without the option, `#hosts` is the same `DB` object as before, and each function sends the same
SQL in the same order to the main D1.

Order of each split, with the option:

- Sign-in finish (the join path): read the connection and the domain on `HOST_DB`, then write the
  identity and the user on the main D1, then read the inactive company user on `HOST_DB`. Then
  `joinByCompanySignIn` reads and writes the membership on the `HOST_DB` primary (see
  [RemoteControlPlane in `write` mode](#remotecontrolplane-in-write-mode)), and the service writes
  the exchange code on the main D1. Then the service reads the inactive company user on the
  `HOST_DB` primary again. When the user is now inactive, the service marks the code redeemed and
  gives no code. When the join fails, the service gives no code. The user and the identity stay,
  and the next sign-in finds them.
- SCIM deactivate (`scimSetActive` with `active` false): consume the sign-in challenges, then revoke
  the sessions, the exchange codes and the email challenges in one batch on the main D1. Then read
  the active membership on `HOST_DB` and revoke it through `changeMembership` (one batch on
  `HOST_DB`). Then flush the session revocations. Then write the inactive company user on `HOST_DB`.
  Then revoke the sessions and the exchange codes on the main D1 again, and flush again. A company
  sign-in can read the company user as active before the inactive write and make a code or a
  session after the first revoke. The second revoke stops a code or a session that it makes before
  the second revoke. A code that it makes after the second revoke is also after the inactive write,
  so the second inactive read of the sign-in finish sees the inactive user and refuses the code.
  Thus a SCIM deactivate that succeeds leaves no live session. When the inactive write fails, the sessions and the membership are revoked, the
  company user stays active on `HOST_DB`, and the SCIM call fails. The SCIM user read then shows the
  user as active, so the next SCIM change from the provider calls `scimSetActive` again
  (`company-sign-in-scim.ts` compares the request with the `HOST_DB` value). Each step can run
  again, and the retry writes the inactive company user. Until the retry, a company sign-in of this
  user can finish, because the inactive check reads `HOST_DB`; the retry revokes that session too.
  Without the option, the order does not change: the inactive company user first, then the revoke.
  The inactive write is last in `write` mode because a SCIM retry does not call `scimSetActive`
  when the `HOST_DB` value already shows the change: an inactive company user with live sessions
  would then stay so.
- SCIM activate (`scimSetActive` with `active` true): write the active company user on `HOST_DB`,
  then join through `joinByCompanySignIn`. This is the same order as without the option. When the
  join fails, the company user is active and the membership does not change, as without the
  option.
- `scimCreate`: see [Ordered writes in `write` mode](#ordered-writes-in-write-mode).

`bun run test:host-d1-write-company-sign-in`
(`apps/auth-api/scripts/host-d1-write-company-sign-in-e2e.ts`) runs the service with a fake OIDC
provider (an injected `fetch` that signs the ID token) and a real `RemoteControlPlane`, on a local
main D1 and a local `HOST_DB`. It runs the connection test, the settings, the enable, the SCIM
token, the sign-in with the join and the code exchange, `scimCreate`, the SCIM deactivate, a
refused sign-in, the SCIM activate, the token revoke, the disable and the remove. Without the
option, the host rows are on the main D1; the test sees no statement on `HOST_DB` and compares the
main SQL of each flow with `host-d1-write-company-sign-in.unset.json`. `--write-baseline` writes
that file again. With the option, the host rows are only on `HOST_DB`, and the test checks that:

- Each flow gives the same result and the same host rows as without the option.
- The main D1 gets no statement on a host table, and each company sign-in and owner statement runs
  on the `HOST_DB` primary.
- The SCIM deactivate revokes on the main D1 before it writes the inactive company user on
  `HOST_DB`.
- A session that a sign-in makes before the inactive write is revoked by the same SCIM deactivate.
- A sign-in that writes its code after the inactive write and the revoke fails with
  `company_account_disabled`. Its code is redeemed, and the exchange gives no session.
- A failed inactive write leaves the sessions revoked and the company user active. The SCIM read
  shows the user as active, and a retry writes the inactive company user.
- A failed company user write of `scimCreate` keeps the user without a company user, and a retry
  completes it with no second user.
- A failed connection test batch on `HOST_DB` changes no connection or domain row.

It writes `.openbot-build/host-d1-write-company-sign-in/report.json`.

#### Mobile link writes in `write` mode

The same `hostTruth` option gates these writes. Without it, each function runs its current batch on
the main D1. An undo of a revoke or of an account close is not safe: it turns on sessions that a user
or another path ended, and the close clears the user data that an undo needs. Thus these paths have
no undo.

- `revokeMobileConnectLink`: revoke the link on `HOST_DB` first, then the sessions on the main D1,
  with no undo. Both steps are idempotent, so a retry completes it. After the first step, a redeem
  of the link is refused.
- `closeAccount`: revoke the links on `HOST_DB` first (idempotent), then run the main step without
  the link statement. When the main step fails, the user stays without `deleted_at` and the account
  deletion job goes back to the queue. The lease query needs `deleted_at IS NULL`, so the main step
  is last, and the next lease completes it.
- `redeemMobileConnectLink`: read the link and its host on `HOST_DB` and the desktop session on the
  main D1, then do these steps:
  1. On the main D1, in one batch: write a pending session and its mobile session row. The pending
     session has `expires_at` equal to the request time, so it is already expired. The batch writes
     only when the desktop session is live.
  2. On `HOST_DB`: write the link use (`last_used_at`, `use_count + 1`). The statement writes only
     when the link is not revoked and the host owner and the device key are the same.
  3. On the main D1, in one batch: activate the pending session (set the real `expires_at`). The
     statement writes only when the session is still pending and not revoked, its mobile row is
     for this host, and the desktop session is live. Then revoke the other sessions of the same
     device and delete their mobile rows. These two statements write only when the new session is
     live.

  The redeem returns the token only after step 3. When a step fails or changes no row, the redeem
  returns no session, and the phone keeps its current session. A Worker that stops between two
  steps leaves the same result. A pending session that is not activated stays expired, and the
  retention job deletes it (the mobile row is deleted by the cascade). When the retention job
  deletes a pending session before step 3, step 3 changes no row and the redeem fails; a retry
  redeems. A lost response after step 3 has the same result as a lost response of the current
  batch.

  There is no check of the link after step 3, because a failure after the activation signs the
  phone out. The race with `revokeMobileConnectLink` is safe without it. When the link revoke runs
  before step 2, step 2 changes no row. When it runs after step 2, it runs after step 1, so the
  session revoke that follows it finds the pending session (its mobile row has the host in
  `connect_link_host_id`) and revokes it. Step 3 does not activate a revoked session.

  Each auth check refuses a session with `expires_at <= now`: `authenticate`,
  `authenticateTokenHash`, `authenticateSessionId`, `authenticateDesktopSession`, `sessionForToken`,
  the token owner reads, the session truth object, `listMobileAuthDevices`, `listAccountSessions`,
  the account session reads in `remote-control-plane.ts`, the watch sessions and the hosted server
  checks. Thus a pending session cannot sign in before step 3 or after its expiry.

  Link use count: when step 3 fails after step 2, `use_count` stays one higher than the number of
  sessions from the link. A mobile connect link has no use limit: no read refuses a link because of
  `use_count`. Thus a failed attempt does not spend the link, and the same link redeems on a retry.
  There is no refund step, because a refund can count down a use that a parallel redeem made. The
  accepted cost is one extra count for each failed attempt. When a later change adds a use limit,
  a failed attempt can spend a single-use link, and the user then needs a new link from the desktop.

`bun run test:host-d1-mobile-revoke-order` (`apps/auth-api/scripts/host-d1-mobile-revoke-order-e2e.ts`)
runs these functions on a local main D1 and a local `HOST_DB` with `hostTruth` set, and the batch path
on one main D1. Triggers on the local databases make one write fail. A pause in the local D1 adapter
stops the Worker before a step or runs a revoke between two steps. It checks that:

- The ordered redeem gives the same rows as the batch path, and the new session signs in and
  revokes the old session of the device.
- The pending session is refused by each auth check before step 3 and one hour later, and the
  phone keeps its session.
- A Worker stop before each step, a failure of each write and a desktop session that ends before
  step 3 keep the phone session and leave no live session from the link. The same link redeems on
  a retry.
- A failed step 3 adds one to `use_count`, and the link stays not revoked.
- In each order of the revoke steps and the redeem steps, the link is revoked and no live session
  from the link stays.
- A revoke that stops after the link step refuses the link, and a retry revokes the sessions. A
  failed link revoke changes no row, and a retry completes it.
- A failed main step of `closeAccount` keeps the links revoked and the user not deleted, and puts
  the job back in the queue. The next lease deletes the user and leaves no live session.

It writes `.openbot-build/host-d1-mobile-revoke-order/report.json`.

#### Main guard writes in `write` mode

The `hostTruth` option of `HostedServerService` and `BillingService`, and the `hostTruthDatabase`
option of `RemoteControlPlane`, gate these writes, as in
[Ordered writes in `write` mode](#ordered-writes-in-write-mode). The name `hostTruth` of
`RemoteControlPlane` is already the host truth store. The write gate sets the `hostTruth` option of
`HostedServerService` and `BillingService` (`createHostedBilling`). The constructor of
`RemoteControlPlane` sets `hostTruthDatabase` from the same gate when the caller does not give it
(see [RemoteControlPlane in `write` mode](#remotecontrolplane-in-write-mode)). Without the options,
each statement is the same SQL as before on the main D1, so production does not change. With them,
each function reads the main row first (`auth_sessions` or `billing_subscriptions`), then writes the
host row on `HOST_DB` with the read values as parameters. Each host-only guard (state, lifecycle
token and lease, `updated_at`, claim hash, owner, transfer session) stays in the host statement.
With `hostTruth`, each statement of `HostedServerService` that names only host tables also runs on
`HOST_DB`: the lifecycle claim and release (`#claimLifecycle`, `#releaseLifecycle`), the claim
hash lookup of `redeemClaim`, `#extendLease`, `#requireRow`, the idempotency key write of `#reuseUnpaid`, the `tick` reads and writes, the pool
machine statements and `hosting_webhook_deliveries`. The D1 session targets of its host reads
(`replicaD1`, `primaryD1`, `statusReadTarget`, `requestRechecksOnPrimary` and the list cache
bookmarks) also use `HOST_DB`. Without the option, `hostD1(bindings)` gives `bindings.DB`, the same
object as the main D1, so these statements do not change. No main D1 statement of the ordered path
names a host table.

With `hostTruthDatabase`, the `remote_hosts` read of `RemoteControlPlane` (`#host`, which
`authenticateHost` and other calls use) also runs on `HOST_DB`. Without the option, `hosts` is
`hostD1(bindings)`, the same object as the main D1. When only `hostTruthDatabase` is set, `hosts`
is `hostTruthDatabase`. The host reads of `RemoteControlPlane` that decide a write in `write` mode
also use `HOST_DB`, see [Blockers for `write` mode](#blockers-for-write-mode) and
[RemoteControlPlane in `write` mode](#remotecontrolplane-in-write-mode).

Write-mode blockers outside these paths:

- `billing-service.ts` (`#syncCustomServer`, which writes `custom_server_offers` on the main D1).
- `remote-control-plane.ts` (`deleteHost` through `removeHost`, see
  [Host removal and owner change](#host-removal-and-owner-change)).
- `startSession` (`#startOrderedSession`): in `write` mode, a revoke that runs after the second main
  read of `startSession` does not see the new `HOST_DB` row. The account revoke sweep ends that row
  at a later cron tick, see [Account session revoke in `write` mode](#account-session-revoke-in-write-mode).

`checkout` has no main guard statement. Its server write is in `#provision` or
`#assignPoolMachine`, which run after the payment sync.

Claim guard. `#provision`, `#wake`, `#adopt` and `#assignPoolMachine` open a new claim only when
the server has no live session. The ordered path reads `auth_session_id` on `HOST_DB`, then reads
on the main D1 if that session is not revoked and `expires_at > now`. The host statement gets the
session id and the result. It opens the claim only when `auth_session_id` is `NULL`, or when it is
still the same session id and that session was not live. When the session id changes between the
two reads and the write, the claim stays (as for a live session). Differences from the batch path:

- An expired session that is not revoked counts as not live, so the server gets a new claim. The
  batch path does not check `expires_at`. A server cannot sign in with an expired session, so a new
  claim is the correct result.
- A pending session of `redeemClaim` (see below) counts as not live. When `#wake` runs between step
  2 and step 3 of a redeem, it opens a new claim. Step 3 can still activate the pending session. The
  server then redeems the new claim, and that redeem revokes the pending session.

Failure and retry for each function:

- `onSubscriptionSynced` (keep a scheduled server): read `deletion_scheduled_at` and
  `deletion_subscription_id` on `HOST_DB` (the server row that the sync reads first). With no
  schedule, stop. Then read the open subscriptions of the server (`id`, `cancel_at_period_end`,
  `current_period_end`) on the main D1 as one JSON value. Then clear `deletion_scheduled_at` on
  `HOST_DB` when one of them is not cancelled, is another subscription, or ends after the scheduled
  time. The host statement also requires `deletion_scheduled_at IS ?` and
  `deletion_subscription_id IS ?` with the values of the first read. So a schedule that
  `setServerRenewal` (through `lifecycle`) writes between the reads and the write stays, and the
  next sync checks it again. When either step fails, no row changes, the sync fails and Stripe sends
  it again. The step is idempotent.
- `#deleteScheduled` (through `tick`): read on the main D1 if an open subscription, or the
  scheduled subscription with a later period end, blocks the delete. If not blocked, set
  `desired_state = 'deleted'` on `HOST_DB` with the lifecycle token, the lease and the same
  `deletion_scheduled_at` and `deletion_subscription_id`. When a step fails, no row changes and the
  next tick tries again.
- `#deleteExpired` (through `tick`) and `deleteForRefund`: read on the main D1 if the server has an
  open subscription. If not, set `desired_state = 'deleted'` on `HOST_DB` with the same host guards.
  When a step fails, no row changes; the next tick or the refund retry completes it. When a
  subscription becomes open after the main read, the delete continues. The sync of that
  subscription then finds the deleted server and cancels the subscription.
- The archived unpaid stop of `tick`: read the candidate servers on `HOST_DB` as one JSON list,
  read the open subscriptions of these servers on the main D1, then stop on `HOST_DB` only the
  candidates with no open subscription. The host statement checks the same state and `updated_at`
  conditions again. When a step fails, the tick fails, no row changes and the next tick tries again.
  When a subscription becomes open after the main read, the stop continues. The sync of that
  subscription then sets `desired_state = 'running'` again and keeps the subscription.
- `#finishDelete`: read `auth_session_id` on `HOST_DB`, revoke that session on the main D1, then
  mark the server deleted on `HOST_DB` with `RETURNING auth_session_id`. When the returned session
  is not the one that was revoked (the server redeemed a claim between the read and the write),
  revoke the returned session on the main D1 too. When the first revoke fails, no row changes. When
  the Worker stops after a revoke, the session stays revoked and the server stays with
  `desired_state = 'deleted'`; the next tick picks it again and completes the delete. Each revoke is
  idempotent.
- `#provision`, `#wake`, `#adopt` and `#assignPoolMachine` (the `create` assignment): the claim
  guard reads, then one host statement. When a step fails, no row changes. `tick` retries `#wake`.
  A failed `#provision` fails the sync, and the next sync or tick retries it. A failed `#adopt`
  leaves the server in `error` with no sandbox, as a failed batch does. A failed pool assignment
  leaves the machine free, and the server gets a Boat sandbox, as a failed batch does.
- `redeemClaim`:
  1. On the main D1, in one batch: revoke the session that the host row has, and write a pending
     session (`expires_at` equal to the request time).
  2. On `HOST_DB`, in one batch: redeem the claim with the same claim hash, expiry, session id and
     owner guards, and clear `assign_token_hash` of the pool machine.
  3. On the main D1, in one batch: activate the pending session (set the persistent `expires_at`)
     when it is still pending and not revoked, and write its session directory entry.

  The redeem returns the token only after step 3. When step 1 fails, no row changes. When the
  Worker stops after step 1, the old session is revoked and the pending session stays expired; a
  retry redeems the claim. When the Worker stops after step 2, the host row has the pending session
  and the claim stays open for `CLAIM_REDEEM_RETRY_MS` (10 minutes); a retry revokes the pending
  session and redeems with a new session. In each case, at most one session of the server is live.
  Step 1 revokes the old session before the claim check, so the order fails closed: when step 2
  changes no row (the claim expired or another redeem won), the old session stays revoked.

  When step 1 revoked a session and step 2 or step 3 fails or changes no row, the redeem calls
  `sessionTruth.changedNow` and `flushSessionRevocations` before it returns `invalid_claim`, as a
  successful redeem does. So the session caches drop the old session at once. The server then has
  no live session until it redeems a claim:

  - The claim stays open until `claim_expires_at`: 60 minutes (`CLAIM_TTL_MS`) after the claim
    opens, or 10 minutes (`CLAIM_REDEEM_RETRY_MS`) after the first redeem. The server can try again
    in that time.
  - After that, the server cannot report activity, so `last_active_at` does not change. The idle
    stop of `tick` stops the server 15 minutes (`IDLE_STOP_AFTER_MS`) after its last activity. A
    report extends the Boat lease (2 hours, `LEASE_TTL_SECONDS`), so with no report the lease ends
    at most 2 hours after the last extension.
  - The next wake opens a new claim because the session is not live: a message, a routine
    (10 minutes, `SCHEDULE_WAKE_BEFORE_MS`, before `next_run_at`), or the `tick` restart of a server
    that must run (2 minutes, `STUCK_AFTER_MS`, after it stopped).
- `reportActivity` (with the `hosted-lifecycle` cut): read the session id for the token on the main
  D1 (not revoked, not expired), then write the activity on `HOST_DB` with
  `auth_session_id = <that id>`. With no session, the current fallback returns "not found". When a
  revoke runs between the two steps, the activity of that one report is written; the next report is
  refused. When a step fails, no row changes and the server reports again.

- `requestPlanMove` (`billing-service.ts`): read the `server_id` of the active subscription of the
  user on the main D1. With no row, the request is refused (`plan_change_unavailable`). Then set
  `move_requested_at` on `HOST_DB` with the owner, the live operator machine and the move
  conditions in the host statement. When a step fails, no row changes and the user can send the
  request again. The write is idempotent (`COALESCE`). When the subscription stops being active
  between the two steps, the move request is written. This is the same result as a cancel that
  arrives just after the request.
- `issueTransferredOwnerSession` (`remote-control-plane.ts`): read the host (owner and machine
  token) and the accepted transfer to that owner on `HOST_DB`, then:
  1. On the main D1, in one batch: revoke the session that the transfer has and the previous
     session of the host (`token_hash` of the given token, of the old or the new owner), and write a
     pending session of the new owner (`expires_at` equal to the request time).
  2. On `HOST_DB`: set `host_session_id` of the transfer to the new session id when it is still the
     session id that the read found, and the host owner is still the `to_user_id` of the transfer.
  3. On the main D1, in one batch: activate the pending session when it is still pending and not
     revoked, and write its session directory entry.

  The call returns the token only after step 3. When step 1 fails, no row changes. When the Worker
  stops after step 1, the old sessions are revoked and the pending session stays expired; the host
  calls again and gets a new session. When the Worker stops after step 2, the transfer has the
  pending session; the next call revokes it and writes a new session. When step 2 changes no row
  (another call changed the transfer first), the call returns 409 `owner_session_superseded`, and
  the session of the other call stays live. The order fails closed: the revoke comes first, and only
  the last call that changes the transfer gets a live session, as in the batch path. The batch path
  revokes only when its transfer write changes a row. The ordered path also revokes for a stale
  call, but these sessions are the old sessions that the newer call revokes too. When a newer owner
  change (B to C) is written between the read and step 2, step 2 changes no row and the call
  returns 409; the next call reads owner C and the transfer to C.

  A 409 of the ordered path also calls `sessionTruth.changedNow` for the owner and the old owner,
  because step 1 revoked their sessions. So the session caches do not keep these sessions until
  their TTL ends, also when no other call succeeds (a newer owner change). The batch path revokes
  nothing on a 409, so it sends no notice. The test records the session truth sync of each user
  after a 409.
- `startSession` (`remote-control-plane.ts`, the insert of a new remote session): read on the main
  D1 if the account session is live. If not, only end the expired remote sessions of the user on
  `HOST_DB`; the call returns 401 `auth_session_revoked`, as in the batch path. If live, end the
  expired sessions and insert the new remote session on `HOST_DB` in one batch. Then read on the
  main D1 again. When the account session was revoked between the two reads, end the new row on
  `HOST_DB` and return 401. When the Worker stops before the host batch, no row changes and a retry
  starts a session. When the Worker stops after the host batch, the row stays active with a live
  account session, and a retry returns that same session. `startSession` checks the account
  session again before it returns an active row (`accountSessionLive`). A revoke that runs after
  the second read does not go through this function: the revoke path ends the row (see the auth
  event outbox row in [All kept writes](#all-kept-writes)). This is a `write` mode blocker, see
  above.

A subscription can become open between the main read and the host delete. The batch path has the
same window with a sync that arrives after the delete: the sync then cancels the subscription of
the deleted server.

`bun run test:host-d1-main-guard` (`apps/auth-api/scripts/host-d1-main-guard-e2e.ts`) runs these
functions on two separate local D1 databases (`node:sqlite`, no `ATTACH`), with `hostTruth` set to
the `HOST_DB` one, and the batch path on one main D1. The main D1 of the ordered path keeps stale
copies of the host tables: each `hosted_servers` copy names a live session that no host row names,
and has other claim, lifecycle, deletion and lease values. Each `remote_hosts` copy has another
machine token, and each `remote_owner_transfers` copy is cancelled and names that session.
`hosted_server_archives` has no copy. So
a main D1 read of a host table gives a wrong result. A pause in the local D1 adapter stops the
Worker before a step, or changes a row between the main read and the host write. It checks that:

- The ordered path gives the same rows as the batch path for each function.
- No main D1 statement of the ordered path names a host table. The same scan finds such
  statements in the batch path.
- The ordered path does not change the stale main copies, and the session that only they name
  stays live.
- A Worker stop before each step changes no row (or leaves the state given above), and a retry or
  the next tick completes the function.
- A subscription that the main read finds stops a delete or a stop, and a session that changes
  before the host write keeps the claim.
- A subscription that becomes open at the host write of `#deleteExpired`, `deleteForRefund` or the
  archived unpaid stop gives the result above.
- A schedule that changes at the host write of `onSubscriptionSynced` stays.
- A session that the server gets at the host write of `#finishDelete` is revoked.
- The `redeemClaim` stops leave no live session and send the revoke notice once, and a retry leaves
  one live session. A step 2 that changes no row also sends the notice.
- A refused `requestPlanMove` writes no row, and a cancel between the two steps keeps the request.
- The `issueTransferredOwnerSession` stops leave no live new session and a retry leaves one. A stale
  call gets 409 and the newer session stays live. After A to B and then B to C, with the main D1
  still saying B, the session goes to C. A B to C change at the host write gives 409, and a retry
  gives the session to C.
- A revoke between the two main reads of `startSession` ends the new row and gives 401. A stop
  after the host batch and a retry give the same live session.

It writes `.openbot-build/host-d1-main-guard/report.json`.

#### Auth event outbox in `write` mode

The `hostTruthDatabase` option of `RemoteControlPlane` and the `hostTruth` option of
`SlackAppService` and `DiscordAppService` give `HOST_DB`. `RemoteControlPlane` has one option for
`HOST_DB`: the same `hostTruthDatabase` gates the outbox, the main guard writes and the host reads,
so the outbox and the ordered paths cannot use different databases. No code sets these options yet, because
`write` is not a valid mode. Without them, each function runs its current batch on the main D1 with
the same SQL, so production does not change.

`apps/auth-api/migrations-hosts/0003_host_auth_events.sql` adds two tables to `HOST_DB`. They are
not in `HOST_D1_TABLES`, so the capture, the copy and the compare do not touch them. No code writes
them while the options are not set.

- `host_auth_events` has the same columns as `remote_auth_events`, with an index for the pending
  drain (`next_attempt_at, created_at`) and one for the catch-up page (`attempted_at, event_id`).
- `host_apps_changes` keeps the apps changes of the owner change and of `deleteHost` until a drain
  moves them to `apps_host_changes` on the main D1.

With the option, these functions write the host rows and their auth events in one batch on
`HOST_DB`. The event goes to `host_auth_events`, not to `remote_auth_events`:

- `registerHost`, `acceptInvite`, `changeMembership`, `joinByCompanySignIn`, `revokeHostCredential`.
- `endSession`, `endUserSessions`.
- The owner transfer create, cancel and decline, `acceptOwnerTransfer` (the owner change), and
  `deleteHost`.
- `linkTelegramChat`, `disconnectTelegramChat`, `disconnectWebhookRoute`, the Slack and Discord
  disconnect and remove functions, `reconcileDiscordGuilds`, and `complete` of `SlackAppService`
  and `DiscordAppService`.

A failed host batch writes no row and no event. A Worker that stops after the batch and before the
drain leaves the event in `host_auth_events`, and the next drain sends it.

An owner transfer sends `account-servers-changed` to the receiver when the receiver has an account.
The users are on the main D1, so the function reads the receivers first and gives the batch their
emails and ids. A user who signs up between this read and the batch gets no event. That user has no
server list to change yet, so the event is not necessary.

The owner change and `deleteHost` write their apps changes to `host_apps_changes` in the same host
batch. The drain adds `host:` to each change ID when it inserts the change into `apps_host_changes`
on the main D1. A retry uses the same ID (`ON CONFLICT DO NOTHING`). After the insert, the drain
deletes the original change on `HOST_DB`. The `*/1` cron reads `apps_host_changes` in each Apps D1 mode.

A stop between the two drain steps moves the same rows again. The conflict clause does not stop
this when the consumer (`applyAppsHostChanges`) has already applied and deleted the first copy. Then
an old change can come after a newer one: for example A to B, B to A, then the old A to B again. Thus
the consumer must check each change against the truth. `applyAppsHostChanges` takes `HOST_DB` as an
optional second argument. With it, the consumer reads the host row on `HOST_DB` for each change:

- A transfer moves the sites of the old owner to the current truth owner, not always to the
  `to_user_id` of the change. When the truth owner is the old owner of the change, the change does
  nothing. When the truth has no host row (`deleteHost` without `retainIdentity`), the change uses
  its `to_user_id`.
- A removal does nothing when the truth has the host registered to the old owner of the change.
  This replaces `hostRegisteredAgain`, which reads the main D1.

The transfer rule does not apply a change only when the truth owner is its `to_user_id`. That rule
keeps the sites with the old owner in two cases: two transfers that wait together (A to B, then B to
C), and a transfer that a `deleteHost` without `retainIdentity` follows. With the current-owner
rule, a repeated old change does nothing, and the sites go to the owner that the truth has.

The cron (`worker-handler.ts`) passes the result of the [write gate](#write-gate). When main
accepts writes, the consumer checks changes with the `host:` prefix against the main primary.
This check also covers changes that entered the queue before rollback. Changes that start on
main have a UUID without this prefix. They use the same SQL as before when main accepts writes.

`pruneDeliveredHostAuthEvents(hostDatabase, now)` (`auth-data-retention.ts`) deletes the delivered
rows of `host_auth_events` at the same age as `remote_auth_events`
(`REMOTE_AUTH_EVENT_RETENTION_MS`, 24 hours, delivered rows only). It uses the index
`host_auth_events_pending`. The hourly retention cron (minute 35) calls it with `HOST_DB` after
`pruneExpiredAuthData`, only when the write gate gives `HOST_DB` (see [Write gate](#write-gate)).

##### Write gate

`hostD1WriteTruth(bindings)` (`host-d1.ts`) returns `primaryD1(HOST_DB)` when `hostD1Mode` is `read`
or `write` and the resolved `host_d1_state.truth` (from `withHostD1Truth` or `truthCache`) is `host`
(or when called outside a truth scope in `write` mode in direct unit tests). Else it gives `null`.
No `wrangler.jsonc` and no `.env` file enables `write` yet.

`hostD1Rows(bindings)` gives `hostD1WriteTruth(bindings) ?? hostD1(bindings)`. With the gate off,
it gives the same `DB` object as `hostD1`, so each call site sends the same SQL to the same database.

These sites read the gate:

- The `*/1` cron passes it to `applyAppsHostChanges`.
- The retention cron at minute 35 runs `pruneDeliveredHostAuthEvents` on it, after
  `pruneExpiredAuthData`. The main prune of `remote_auth_events` still runs: in `write` mode, the
  functions that this step does not move still write `remote_auth_events`, and old rows from before
  the switch stay there. The host prune adds its count to `remoteAuthEvents` of the retention log.
  A host prune failure writes a warning and does not stop the main retention result.
- The five-minute cron runs `pruneExpiredRemoteSessions` on `hostD1Rows(bindings)`. The retention
  cron at minute 35 passes `hostD1Rows(bindings)` as the `hosts` database of `pruneExpiredAuthData`,
  so `remote_sessions`, `remote_invites` and `mobile_connect_links` prune on `HOST_DB` when the
  write gate is on (and `pruneSessionChunk` cascades pruned `auth_sessions` IDs to
  `mobile_connect_links` on `HOST_DB` so no orphaned links remain). With the gate off,
  `hostD1Rows(bindings)` is `bindings.DB`, so every statement stays unchanged.
- The Signal cron passes it as the host outbox to `deliverDueRemoteAuthEvents`. Each request flush
  (`request-auth.ts`: the auth service, the company sign-in, hosted billing, `SlackAppService` and
  `DiscordAppService`) passes it as the host outbox to `deliverPendingRemoteAuthEvents`.
- `request-auth.ts` gives it as `hostTruth` to `D1AuthRepository` (also the one of the contact
  message route), `CompanySignInService`, `SlackAppService` and `DiscordAppService`, and gives
  `hostD1Rows` as the host database of account deletion, the hosted site scope, the hosted site
  service, the unlinked site adoption, `CreditMediaService` and `GoogleAppsCreditService`.
- `AccountLive` (`account-live-object.ts`) gives it as `hostTruth` to its `D1AuthRepository`.
- The five-minute cron gives `hostD1Rows` as the `hosts` database of the credit hold sweep
  (`CreditMediaService`) and of the credit grant sweep (`CreditGrants`).
- `createHostedBilling` (`hosted-billing.ts`) gives it as `hostTruth` to `BillingService` and
  `HostedServerService`, and gives `hostD1Rows` as the `hosts` database of `BillingService`.
- The five-minute cron gives `hostD1Rows` to the hosted site cleanup and to the hosted pool read.
  The account deletion tick gives `hostD1Rows` as its host database and the gate as `hostTruth` of
  its `D1AuthRepository`.
- `accountDeletionRemote` reads the memberships of the deleted user from the host database of the
  deletion, not from the main D1. With the gate off, both are the same `DB` object.

A read that decides a write uses the `HOST_DB` primary: `HOST_DB` is not a D1 session in these
services, and the bookmarks of the main D1 stay on the main D1. `HostedServerService` keeps its
own session targets and list cache on its `hosts` database (see
[Main guard writes in `write` mode](#main-guard-writes-in-write-mode)).

- Each construction of `RemoteControlPlane` (`request-auth.ts`, the hosted server tick and the
  account deletion in `worker-handler.ts`, and `account-live-object.ts`) gives no
  `hostTruthDatabase`, so the constructor sets it from the gate. A caller that gives the option,
  `null` included, keeps its value. Thus the control plane, `applyAppsHostChanges` and the other
  wired services use the same host database.
- `HostState` and `HostCopySink` give it as `hostTruth` to the truth copy, and the host truth sync
  (`host-truth.ts`) reads the host snapshots from it. These objects run in the same Worker
  configuration and get the same bindings. See
  [RemoteControlPlane in `write` mode](#remotecontrolplane-in-write-mode).

The credit services read the server owner (`remote_hosts`) on their `hosts` database:
`#serverOwner` and `#displayServerOwner` of `CreditMediaService`, `#withAccounts` of
`CreditSpending` and `#withAccount` of `CreditGrants`. `CreditMediaService` gives its `hosts` to
`CreditSpending` and `CreditGrants`. No statement joins `remote_hosts` with a main or billing
table. In `write` mode, `hosts` is the `HOST_DB` binding, so the owner read of `#serverOwner` (the
owner welcome hold) and of `#displayServerOwner` (the owner welcome grant of the balance read) runs
on the `HOST_DB` primary: `#displayServerOwner` uses the replica read of `TOKEN_OWNER_READS` only
when `hosts` is the main D1. The owner reads of `#withAccounts` and `#withAccount` give only the
account of an analytics event.

When the host database controls writes, `CreditService` checks the current owner for transfers
and active membership for checkouts on the `HOST_DB` primary. Wallet lists and credit activity
use the same primary for membership and role checks. Both wallet read modes bypass the server
wallet cache. A failed membership check cannot use a copy from the main database. In `read` and
`write` modes, the check for a transfer, checkout or code redemption reads the write fence
and membership in one statement. A request that started before the switch or rollback cannot
use a closed copy to approve the change.

After the ledger confirms a transfer or a redemption, a failed host list read does not turn it
into a failed payment. The response includes the personal balance and no server wallets. The
next normal read checks membership again. Currency and account names stay on the main database.
Balances and ledger entries stay on the billing database. When the main database controls writes,
the request still reads currency and wallets in one batch.

`SlackAppService` and `DiscordAppService` read the owner check of `authorizeUrl` on the database of
their route writes. In `write` mode it is the `HOST_DB` primary, the same database as the route
write of `complete`. Without the gate, both are the main D1.

The blockers in [Blockers for `write` mode](#blockers-for-write-mode) that are still open stop
`write` mode, so the gate alone is not `write` mode.

`bun run test:host-d1-write-outer-wiring` (`apps/auth-api/scripts/host-d1-write-outer-wiring-e2e.ts`)
runs the Worker routes and crons of the wired sites with a local main D1 and a local `HOST_DB`:
the account deletion status, the hosted site scope, adoption and list, Google apps credits, the
SCIM user change, the hosted server list, the billing state, logout, the five-minute cron, the
Signal cron, the credit media balance of a server wallet, the Slack and Discord `authorizeUrl` for
the owner and for a member, a five-minute cron with an abandoned server credit hold, an expired
server credit grant and an expired remote session, and the retention cron with an expired remote
session. With the gate off, each flow sends the same SQL, in the same order, to the same database as
the code before this step. The baseline is
`apps/auth-api/scripts/host-d1-write-outer-wiring.unset.json`; `--write-baseline` writes it again.
With the gate on, each host row statement runs on the `HOST_DB` primary and not on the main D1,
the flows give the same results as with the gate off, and the Signal cron sends the host outbox
event. The only host table statements on the main D1 are the main prunes of `remote_sessions`.
Both crons delete the expired remote session on the `HOST_DB` primary with a bounded `LIMIT`, and
the credit sweeps read the server owner on the `HOST_DB` primary. The report is `.openbot-build/host-d1-write-outer-wiring/report.json`.

`bun run test:host-d1-auth-event-outbox` runs the two crons with the local D1 adapter. With the gate
off (no `HOST_DB`; `HOST_DB` with no host member; `HOST_DB` with the production
`TRUTH_ADD_BACK_CUTS`; `host-d1-write` with `HOST_D1_MODE` `off`; `host-d1-write` with no `HOST_DB`),
the cron sends the same SQL, in the same order, to the same database as the code before this step.
The baseline is `apps/auth-api/scripts/host-d1-write-cron.unset.json`; `--write-baseline` writes it
again. With the gate on, the apps change reads `remote_hosts` on the `HOST_DB` primary and not on
the main D1, the hourly retention deletes the old delivered `host_auth_events` rows on `HOST_DB`,
the five-minute tick does not, and the main prune still deletes old delivered `remote_auth_events`.

##### Drains

The drain of the host outbox uses the same code as the main drain: the same payloads, claim,
retry delay and delivered marker. The request flush drains both outboxes. The functions
`deliverPendingRemoteAuthEvents` and `deliverDueRemoteAuthEvents` take the host outbox as an
optional argument. With it, they drain the main outbox and, at the same time, move the apps changes
and drain the host outbox. `authEventsAfter` reads a page from each outbox and merges them in
`(attempted_at, event_id)` order, so the Signal catch-up sees the events of both. The Signal cron and
each request flush in `request-auth.ts`, the flush of `SlackAppService` and `DiscordAppService`
included, pass `HOST_DB` as the host outbox when the write gate is on (see [Write gate](#write-gate)).

##### Switch

During the switch, an old Worker version writes and drains only `remote_auth_events`, and a new
version writes `host_auth_events` and drains both outboxes.

- No lost event: each event is in the same batch as its row, so a row change that commits has its
  event in one outbox. The new version drains the main outbox too, so an event that an old version
  wrote is sent also after the old version stops. The main drain stays on: the functions that this
  step does not move still write `remote_auth_events`.
- No doubled event from the switch: each event is in one outbox only, and the claim of each outbox
  lets one drain send it. A send that fails after Signal got it is sent again, as before. Signal
  applies each event by its content, so a second copy changes nothing.
- To roll back, change from `write` to `read`. Keep `HOST_DB` connected and keep the copy job
  active until all pending `host_auth_events` and `host_apps_changes` are delivered. The job
  detects a completed rollback when it starts with `truth = 'main'` and `closed = 1` on
  `HOST_DB` and finishes with main still active. The Signal cron then moves app changes to
  main and retries host events when they are due. It does not run the session revocation
  sweep on the closed database. The usual delivery from main continues.
- Turn on `write` mode only when no old Worker version serves `/v2/remote/auth-events`. An old
  `authEventsAfter` reads only `remote_auth_events`. Signal can then move its cursor past the time
  of an event in `host_auth_events`, and a later page does not give that event. Wait until the old
  version has no traffic share and its requests are done.

##### Blockers for `write` mode

`write` mode stays blocked until each read below uses `HOST_DB`. Each one reads host rows on the
main D1 before or after a host batch. In `write` mode the main copy is old, so the function can
refuse a valid change, return an error after a change that committed, or apply an old state.

Solved behind the option. In `write` mode (`hostTruthDatabase` set), these reads of
`RemoteControlPlane` read the host rows on the `HOST_DB` primary (`primaryD1`), never on a
replica, because each result decides a write:

- The reads before the batch in `acceptInvite`, `changeMembership`, `joinByCompanySignIn`,
  `disconnectSlackWorkspace`, `reconcileDiscordGuilds`, `disconnectTelegramChat`,
  `#telegramLinkState`, `#requireMemberSeat` and `#memberLimit`. The repair `UPDATE` of
  `#telegramLinkState` writes on the database of the host outbox (`authEventWrites`), with the
  same SQL.
- The reads of `registerHost`: the read before the batch, the owner and current membership reads,
  and the reads after the batch (`#host` with `primary`, `#registeredOwner`, `#requireRole` with
  `written`). The writes of the path without a key change (a new name only) also go to `HOST_DB`.
- `#requireRole`: its replica read uses a `HOST_DB` replica, and its primary read uses the
  `HOST_DB` primary.
- The pending transfer read of `acceptOwnerTransfer`, the target role read of `endSession`,
  `#isBilled`, `#requireHostReservation` and `#countOwnerMembershipConflict`.
- The `remote_hosts` read of `#moveServerCredits` in `deleteHost`.
- The entitlement reads of `#ownerLicense` and `#memberLimit` (`entitlementReads`): the host rows
  come from the `HOST_DB` primary, and the licenses and payments stay on the main D1. No read joins
  the two databases.

Two helpers select the database: `hostTruthPrimary(dependencies, current)` gives
`primaryD1(hostTruthDatabase)` in `write` mode, and `current` without the option.
`entitlementReads(dependencies)` does the same for `EntitlementDatabases`. Without the option, each
statement is the same SQL on the same database as before.

These functions of `RemoteControlPlane` write their host rows to `HOST_DB` in `write` mode:
`createInvite`, `revokeInvite`, `setHostLogo`, `setHostAppearance`, `handOverHostKey`,
`issueTelegramLinkCode`, `setHostHidden`, `#storeSignalHome`, `issueHostTicket`,
`registerWebhookRoute` and `issueIngressTickets`. Each statement is host-only, so the SQL does not
change. The reads that decide these writes also read the `HOST_DB` primary:

- The invite read of `revokeInvite`.
- The `#host` read of `setHostLogo` (the old logo key that the function returns) and of
  `setHostAppearance`.
- The handover reads of `handOverHostKey` (`#handoverStored`, `#keyHandovers`) and its `#host`
  read after a batch that wrote nothing.
- The read of the stored home after a lost race in `#storeSignalHome`.
- The read of an existing route in `registerWebhookRoute`.
- The ingress home row of `issueIngressTickets` (`#ingressHomeRow`). In `write` mode it reads the
  `HOST_DB` primary also with `TRUTH_ADD_BACK_CUTS=ingress`. The route cache stays as before.

Two more helpers select the database: `hostRowWrites(dependencies)` gives `hostTruthDatabase` in
`write` mode and the main D1 without the option, as `registerHost` does. `hostRowReads(dependencies)`
gives `primary` reads for `#host` in `write` mode and `request` reads without the option.

`bun run test:host-d1-write-stale-reads` (`apps/auth-api/scripts/host-d1-write-stale-reads-e2e.ts`)
runs each function with two databases. The main copy of the host rows is old or missing, so each
check fails when the read uses the main D1. Without the option, the test runs the same functions,
sees no statement and no session on the host database, and compares the main SQL with
`host-d1-write-stale-reads.unset.json`. `--write-baseline` writes that file again. The test also
checks that no write path opens a `first-unconstrained` session on `HOST_DB`. The report is
`.openbot-build/host-d1-write-stale-reads/report.json`.

`bun run test:host-d1-write-host-writes` (`apps/auth-api/scripts/host-d1-write-host-writes-e2e.ts`)
runs the 11 functions with two databases. The host rows are only on `HOST_DB`, and the main D1
has no host rows. With the option, each check fails when a host row goes to the main D1, when the
row is not on `HOST_DB`, or when a read that decides the write reads a `HOST_DB` replica. Two race
checks write a parallel change on `HOST_DB` before the batch of `handOverHostKey` and before the
`UPDATE` of `#storeSignalHome`. Without the option, the test runs the same functions, sees no
statement on the host database, and compares the main SQL with
`host-d1-write-host-writes.unset.json`. `--write-baseline` writes that file again. The report is
`.openbot-build/host-d1-write-host-writes/report.json`.

These read-only reads of `RemoteControlPlane` read `HOST_DB` in `write` mode:

- The invite read and the key handover read of `previewInvite`.
- The invite list of `listInvites`.
- The pending transfer read of `pendingOwnerTransfer`. The sender read on `users` stays on the
  main D1.
- `listHosts`, `listHostsWithTransfers` and `listMembers` already read their host rows from
  `HOST_DB`.
- The route lookup of `routeHost`: first a `HOST_DB` replica, then the `HOST_DB` primary when the
  replica has no row. The route cache stays as before.
- The guild reads of `issueDiscordRoute` and `validateDiscordRoute`.
- The chat read of `issueTelegramRoute`.
- The Slack, Discord, Telegram and webhook route reads of `issueIngressTickets`. With
  `TRUTH_ADD_BACK_CUTS=ingress` and only webhook and Telegram routes, they read the client replica
  session of `HOST_DB` when the request has one.
- The invite read of `emailableInvite`.
- The `remote_hosts` read of `validateResumeClaimsBatch`. Its session read already used `HOST_DB`.
- The membership read of `issueWatchTicket`.
- The Slack route reads of `issueSlackRoute` and `validateSlackRoute`.
- The webhook route reads of `issueWebhookRoute` and `validateWebhookRoute`.
- The chat read of `validateTelegramRoute`.

Each read changes only its database from `dependencies.database` to `dependencies.hosts`. Without
the option, `dependencies.hosts` is the main D1, so each statement is the same SQL on the same
database with the same read kind. In `write` mode, a read that uses the request session reads the
`HOST_DB` request session, which can be a `HOST_DB` replica in a `GET` request. These reads decide
no write. No read joins a host table with a main-only table.

Before 2026-12-15, `licenseChanged` read the owner hosts to invalidate their host state. No copy
that a reader uses has license or plan data now, so `licenseChanged` and `planChanged` invalidate
no host state, and this read is gone.

These reads read only host tables and have their own replica and primary steps. In `write` mode
they read `HOST_DB`:

- The `remote_hosts` read of `signalHostsHomedElsewhere`: first a `HOST_DB` replica, then the
  `HOST_DB` primary for each host that the replica finds. The primary step confirms each result,
  and the function writes nothing.
- The `remote_hosts` read of `ingressHome`: first a `HOST_DB` replica, then the `HOST_DB` primary
  when the replica has no row. The result only fills the route cache, as `routeHost` does.
- `SESSION_HOST_CANDIDATES_SQL` of `#sessionHostsFor` (`remote_sessions` and `remote_memberships`):
  first a `HOST_DB` replica, then the `HOST_DB` primary for the sessions that the replica does not
  find. The result only selects the host state objects to ask, and their answer decides if the
  session is valid.
- The credentials read of `#truthHosts` (`HOST_COPY_CREDENTIALS_SQL`): a `HOST_DB` replica, as the
  main D1 replica before. The host truth gives the owner, the epoch, the token hash, the device key
  and the Signal home, and these values replace the values of the row.
- The `remote_sessions` read of `#sessionHost` decides a write: `#endObjectSession` ends the session
  on that host, invalidates the host state and sends the auth events. So in `write` mode it reads
  only the `HOST_DB` primary and opens no `HOST_DB` replica session.

Without the option, each read uses the main D1 with the same SQL, the same order and the same
replica and primary steps as before.

`bun run test:host-d1-write-host-reads` (`apps/auth-api/scripts/host-d1-write-host-reads-e2e.ts`)
runs these functions with two databases. The host rows are only on `HOST_DB`, and the main D1 has
no host rows. With the option, each check fails when the result is not the `HOST_DB` data or when
the main D1 gets a read of a host table. A stale `HOST_DB` replica checks the primary step of
`routeHost`, `signalHostsHomedElsewhere`, `ingressHome` and `#sessionHostsFor` (through
`issueSessionTicket`), and the `HOST_DB` primary fallback of `validateResumeClaimsBatch` after the
replica read of `#truthHosts`. The `endSession` check of `#sessionHost` runs in a `GET` request
session and fails when the read goes to the main D1 or to a `HOST_DB` replica session. The
`licenseChanged` check fails when a database gets an owner hosts read or a host state is
invalidated. Without the option, the test runs the same functions, sees no statement
on the host database, and compares the main SQL with `host-d1-write-host-reads.unset.json`.
`--write-baseline` writes that file again. The report is `.openbot-build/host-d1-write-host-reads/report.json`.

Still blocked:

- `hostRegisteredAgain` (`apps-d1.ts`). Solved behind the write gate: the cron passes `HOST_DB` to
  `applyAppsHostChanges`, see [Write gate](#write-gate).
- `#serversChanged` and `#activeMembersChanged`. Solved: in `write` mode the `INSERT ... SELECT`
  runs on `HOST_DB` and writes `host_auth_events`, see
  [RemoteControlPlane in `write` mode](#remotecontrolplane-in-write-mode).

The read after the batch of the owner transfer create (`#ownerTransfer`) uses `HOST_DB` when the
option is set. Without the option it reads as before. This list comes from the review, from the
test with two databases and from a scan of the reads of `remote-control-plane.ts`. The step that
gives `hostTruthDatabase` from the gate scanned the reads again, see
[RemoteControlPlane in `write` mode](#remotecontrolplane-in-write-mode).

The host drain gives no account-live bookmark (`null`), and it does not need one. A main D1 bookmark
does not show `HOST_DB` rows, and AccountLive uses its bookmark only for main D1 reads. The client
reads that follow an AccountLive notice of a host change (the host lists) read the `HOST_DB` primary
in `write` mode, so they see the change with no bookmark.

Open points for the step that sets the option:

- In `write` mode, the truth answers of `HostState` (`readTruthSession`, the members read and the
  start read) give no bookmark (`null`). Thus the `ticket.newer` and `start.newer` counters of
  `ticket-truth.ts` count each answer that has a client bookmark. These counters are diagnostics
  only; read them as not valid in `write` mode.
- During the deploy of the switch, an old Worker version can send a main D1 snapshot to `HostState`
  after a new version sent a `HOST_DB` snapshot. The object accepts a snapshot of the other database
  without the age check (each database has its own bookmark order), so the older copy can replace
  the newer copy until the next sync. The next host change or the sweep corrects it.
- Each switch of the copy source writes rows in `HostState`: the first switch creates `truth_source`
  (2 rows) and writes 1 row, and each switch writes the bookmark of each truth row again. A source
  that changes at each sync (an old and a new version that run at the same time) writes these rows
  at each sync.
- `HostTruth` keeps the flush bookmarks and the database of the last flush (`#copiedTo`) only in
  memory, as the one flush bookmark before this step. After a restart, a snapshot uses the time rule
  of the last flush (`HOST_TRUTH_MARK_SLACK_MS`), as before.

##### Left on the main D1

- `host-truth-outbox.ts`: the truth copy writes its end events on the main D1 with fixed event ids.
  See [Truth copy in `write` mode](#truth-copy-in-write-mode).

`bun run test:host-d1-auth-event-outbox` (`apps/auth-api/scripts/host-d1-auth-event-outbox-e2e.ts`)
runs the functions above with a local main D1 and a local `HOST_DB` with the option set, and the
batch path on the same split databases. It checks that:

- Each function sends the same events to Signal on both paths, and writes its events only to
  `host_auth_events` with the option.
- A failed host batch writes no row and no event.
- A stop before the drain leaves the event, and the next drain sends it.
- A failed send keeps the event with the first retry delay, and Signal gets each event once across
  the retries.
- An old drain and two new drains during the switch send the events of both outboxes once each, and
  the catch-up page reads both outboxes.
- The apps changes move once, also after a stop between the two steps.
- On two separate databases (no `ATTACH`): the owner transfer create and accept and `deleteHost`
  write only on `HOST_DB` and write no main event. The drain moves the apps changes, and
  `applyAppsHostChanges` with `HOST_DB` applies the transfer and the removal, also when the main
  copy still has the host registered. The test copies the truth to the main D1 before each call, as
  if the pre-batch reads used `HOST_DB`. It does not copy between a batch and its read after the
  batch.
- Two moves of one host change leave one entry on main if the consumer has not run yet.
- With `applyAppsHostChanges` between the drains, A transfers to B, B transfers to A, then the
  first change arrives again. A keeps the sites and the site limit. The test covers a change
  that enters the queue before rollback and one that the cron moves after rollback.
- After rollback, the cron retries a failed host event only when it is due. It does not run
  the session revocation sweep on the closed host database.
- Two waiting transfers (A to B, B to C) move the sites and the site limit to C.
- `pruneDeliveredHostAuthEvents` deletes the delivered events at and after the age limit, keeps
  pending and newer events, and a second run deletes no row.

It writes `.openbot-build/host-d1-auth-event-outbox/report.json`.

#### Account session revoke in `write` mode

These functions revoke an account session and end its remote sessions:

- `revokeSession`, `revokeMobileSession`, `revokeAccountSession`, `closeAccount` and
  `revokeMobileAuthDevice` of `D1AuthRepository` (`#revokeEndingRemoteSessions`).
- `endAccountSession` of `RemoteControlPlane` (`#endPushedSessions`).

Without the option (`hostTruth` of `D1AuthRepository`, `hostTruthDatabase` of `RemoteControlPlane`),
each function runs its current batch on the main D1 with the same SQL, so production does not
change.

With the option, the order is:

1. Revoke the account session on the main D1. This step decides the result of the call. When it
   fails, nothing changes on `HOST_DB`.
2. Read the user and the token hash of each revoked account session on the primary of the main D1.
3. End the open remote sessions of these account sessions on `HOST_DB`, in one batch with their end
   events in `host_auth_events`. With `AUTH_EVENT_PUSH`, the push sends the events first, as on the
   other host paths.

The main step is first, so a new remote session cannot start on an account session that the call
revokes: `startSession` reads the account session on the main D1. When the host step fails, the
call logs a warning without the cause and returns the main result. The open remote sessions stay
open on `HOST_DB` until the sweep ends them.

The main trigger `auth_session_revokes_remote_sessions` (migration 0018) still ends the old main copy
of the remote sessions and writes events to `remote_auth_events`. These events are for sessions
that the host step also ends. Signal applies each event by its content, so a second copy changes
nothing.

##### Sweep

`sweepRevokedAccountRemoteSessions` (`remote-control-plane.ts`) ends open `HOST_DB` remote sessions
whose account session is revoked or deleted on the main D1. `deliverDueRemoteAuthEvents` runs it in
the cron (each minute) only when it gets the host outbox. The cron passes the host outbox only when
the write gate is on, so the sweep does not run while the gate is off. Each tick:

1. Reads the cursor from `host_account_revoke_sweep`.
2. Reads at most `ACCOUNT_REVOKE_SWEEP_LIMIT` (50) open remote sessions after the cursor, in
   `session_id` order. The read uses the partial index `remote_sessions_open_sweep`.
3. Reads the live account sessions of these token hashes on the primary of the main D1
   (the unique index on `token_hash`).
4. Ends each remote session whose account session is not live or has another user, in one batch
   with its end events in `host_auth_events` and the new cursor. After a page with fewer than 50
   rows, the cursor goes back to the start.

A sweep failure does not stop the host outbox drain. One pass over all open remote sessions takes
one tick for each 50 open sessions. Remote sessions without `auth_session_hash` (from before
migration 0018) have no account session to check, so the sweep keeps them open.

`apps/auth-api/migrations-hosts/0004_host_account_revoke_sweep.sql` adds the cursor table
`host_account_revoke_sweep` (one row) and the index `remote_sessions_open_sweep` on
`remote_sessions(session_id, user_id, auth_session_hash) WHERE ended_at IS NULL`. The migration only
adds objects. The cursor table is not in `HOST_D1_TABLES`.

##### Auth checks on the main D1

Remote session auth checks the account session on the main D1. Thus an open `HOST_DB` remote session
of a revoked account session does not give access while it waits for the sweep:

- `validateResumeClaims` and the batch validation call `sessionsSignedIn`, which checks the account
  session through `#copiedClaimsMatch` and `#signInLive`, and `#objectSessionsLive`.
- `startSession` checks that the account session is live (`accountSessionLive` and the `EXISTS`
  guard).

Limits of these checks:

- `#signInLive` accepts a host-state copy with `auth_live = 1` for up to
  `HOST_STATE_SIGN_IN_RECHECK_MS` (60 seconds) after it was written. When the host step fails, no
  host truth sync changes this copy, so a resume can pass for up to 60 seconds after the revoke.
- A remote session without `auth_session_hash` counts as signed in.
- `#replicaTokenOwners` reads a replica of the main D1. Not confirmed: the effect of replica lag on
  this read. Looked in `remote-control-plane.ts` only.

##### Test

`bun run test:host-d1-account-revoke-sweep`
(`apps/auth-api/scripts/host-d1-account-revoke-sweep-e2e.ts`) runs each function above on a local
main D1 and a local `HOST_DB` (two separate `node:sqlite` databases), with `AUTH_EVENT_PUSH` off and
on. It checks that:

- Without the option, each function sends no statement to `HOST_DB`, and the main statements are
  the same as in `host-d1-account-revoke-sweep.unset.json`. The fixture comes from the code before
  this change. `RECORD_UNSET_STATEMENTS=1` records it again.
- With the option, the main revoke comes before the first host statement, the remote sessions end
  on `HOST_DB`, and their events go to `host_auth_events` (push off) or to Signal (push on).
- When the host step fails, the call still revokes the account session, and the next cron tick ends
  the open remote sessions through the sweep. A remote session without `auth_session_hash` stays
  open.
- The sweep keeps the remote sessions of a live account session.
- The sweep runs only with the host outbox.
- With 120 open remote sessions of revoked account sessions, each tick ends at most 50, and the
  cursor goes back to the start after the last page.
- The sweep reads and the scope reads use indexes (`EXPLAIN QUERY PLAN` has no table scan of
  `remote_sessions` or `auth_sessions`).

It writes `.openbot-build/host-d1-account-revoke-sweep/report.json`.

#### All kept writes

| Plan | Statements |
| --- | --- |
| Done: the host rows and their event in one batch on `HOST_DB`. Test: `test:host-d1-auth-event-outbox`. | `remote-control-plane.ts` (`registerHost`, `acceptInvite`, `changeMembership`, `deleteHost`, `endSession`, `endUserSessions`, owner transfer create, cancel, decline and change, `joinByCompanySignIn`, `revokeHostCredential`, the Slack, Discord, Telegram and webhook route changes), `slack-app.ts` and `discord-app.ts` (`complete`) |
| Done: revoke the account session on the main D1, then end the remote sessions on `HOST_DB`; the cron sweep ends what a failed host step left open. Test: `test:host-d1-account-revoke-sweep`. | `remote-control-plane.ts` (`#endPushedSessions` for `endAccountSession`), `d1-auth-repository.ts` (`#revokeEndingRemoteSessions`) |
| Done: read the main row first (`auth_sessions` or `billing_subscriptions`), then write the host row with the read values and a host-only guard. Test: `test:host-d1-main-guard`. | `hosted-server-service.ts` (`checkout`, `tick`, `onSubscriptionSynced`, `#deleteScheduled`, `#deleteExpired`, `deleteForRefund`, `#finishDelete`, `#provision`, `#wake`, `#adopt`, `#assignPoolMachine`, `redeemClaim`, `reportActivity`), `billing-service.ts` (`requestPlanMove`), `remote-control-plane.ts` (`issueTransferredOwnerSession`, `startSession`) |
| Done: read first, then one batch on the other database. Test: `test:host-d1-ordered-writes`. | `d1-auth-repository.ts` (`redeemMobileAuthTicket`, `replaceMobileConnectLink`) |
| Done: write the user, then the company user; a retry completes it. Test: `test:host-d1-ordered-writes`. | `company-sign-in.ts` (`scimCreate`) |
| Done: revoke the link on the host, then the sessions on the main D1, with no undo. Test: `test:host-d1-mobile-revoke-order`. | `d1-auth-repository.ts` (`revokeMobileConnectLink`) |
| Done: revoke the links on the host, then close the account on the main D1; the deletion lease retries it. Test: `test:host-d1-mobile-revoke-order`. | `d1-auth-repository.ts` (`closeAccount`) |
| Done: write a pending session, then the link use, then activate the session, with no undo. Test: `test:host-d1-mobile-revoke-order`. | `d1-auth-repository.ts` (`redeemMobileConnectLink`) |
| Done: read the auth state first, then write the copy on the host, then the end events from the copy result. Test: `test:host-d1-truth-copy-order`. | `host-truth-outbox.ts` (the truth copy and its end events) |
| Done: write the apps changes to `host_apps_changes` in the host batch; the drain moves them to the main D1. Test: `test:host-d1-auth-event-outbox`. | `remote-control-plane.ts` (`deleteHost`, the owner change) |

#### Truth copy in `write` mode

`copyHostTruthGroups` and `flushHostTruthOutbox` (`host-truth-outbox.ts`) take an optional
`hostTruth` database. `HostState` and `HostCopySink` give the database of the write gate
(`hostD1WriteTruth`). Without it, each function runs its current statements
on the main D1, so production does not change. With it, the copy runs in this order:

1. On the main D1 (`first-primary`): one read gives the users of the rows that exist, and their
   live account sessions (`auth_sessions` by `token_hash` and `user_id`).
2. In code: drop the rows of a user that does not exist, and give each row `auth_live`.
3. On `HOST_DB`, in one batch: copy the sessions with the read values. The membership checks and
   the check for a second open session stay in the statement, on `HOST_DB`. The statement returns
   each copied session and its end time.
4. On the main D1, in one batch: write a `remote-session-ended` event for each session that the copy
   ended or did not copy. The event id is `session-ended:<session id>:<end time>`, so a retry writes
   no second event.

The flush gives the `HOST_DB` bookmark, and its result names the database (`database: "host"`).
`HostState` keeps this bookmark apart from the main D1 bookmarks, see
[RemoteControlPlane in `write` mode](#remotecontrolplane-in-write-mode). With `hostTruth`, `flushHostTruthOutbox` uses the end event rule of the lean flush also without the
`flush` cut.

- Step 1 or step 3 fails, or the Worker stops before step 3 ends: no row changes. The flush gives
  `copied: false`, the object keeps the rows in its outbox, and the next flush completes the copy.
- Step 4 fails, or the Worker stops after step 3: the sessions are on `HOST_DB` and no end event is
  written. The flush gives `copied: false` (or no result), and the next flush copies again. The copy
  keeps the first end time (`coalesce`), so the retry writes the events with the end time of the
  first copy.
- An account session that is revoked between step 1 and step 3 can stay open in the copy. This
  gives no access: each use of a remote session reads the account session again on the main D1
  (`sessionsSignedIn`).

`bun run test:host-d1-truth-copy-order` (`apps/auth-api/scripts/host-d1-truth-copy-order-e2e.ts`)
runs the copy on a local main D1 and a local `HOST_DB` with `hostTruth` set, and the batch path on
one main D1. It checks that:

- The ordered path gives the same sessions, end events and flush results as the batch path, for
  `copyHostTruthGroups` with two groups and for `flushHostTruthOutbox`. It reads the memberships on
  `HOST_DB`, not from an old main copy, and writes no session on the main D1.
- A failed account read, or a failed copy on `HOST_DB`, changes no row on either database, and a
  retry gives the same rows as the batch path.
- A failed end event write keeps the copy and writes no event, and a retry writes each event once.
- After a stop between step 3 and step 4, a later retry ends each session at the time of the first
  copy, and a second retry adds no event for a session that the copy ended.

It writes `.openbot-build/host-d1-truth-copy-order/report.json`.

#### RemoteControlPlane in `write` mode

The constructor of `RemoteControlPlane` sets `hostTruthDatabase` from the write gate when the caller
does not give it, and `hosts` is then `HOST_DB`. With the gate off, `hostTruthDatabase` is `null` and
`hosts` is `hostD1(bindings)`, so the SQL, the order and the database do not change.

In `write` mode:

- Each host read of the control plane uses `hosts`, `hostTruthPrimary`, `hostRowReads` or the
  `HOST_DB` primary. The reads of `emailableInvite`, `validateResumeClaimsBatch` (`remote_hosts`),
  `issueWatchTicket`, `issueSlackRoute`, `validateSlackRoute`, `issueWebhookRoute`,
  `validateWebhookRoute` and the first chat read of `validateTelegramRoute` already used `hosts`
  with the option; `test:host-d1-write-host-reads` checks them with the option set.
  This step only makes the gate set the option. A new
  scan of the reads of `remote-control-plane.ts` found two more host reads on the main D1, the host
  lists below.
- `listHosts` and `listHostsWithTransfers` read the host rows on the `HOST_DB` primary, and the
  account rows on the main D1 session as before. AccountLive gives clients no `HOST_DB` bookmark, so
  a `HOST_DB` replica read after an AccountLive notice could miss the change.
- `#serversChanged` writes the `account-servers-changed` events with one `INSERT ... SELECT` from
  the host rows (`remote_memberships`) on `HOST_DB`, into `host_auth_events`. The read and the event
  write are one statement on one database, as on the main D1 before. The drain sends the events
  (see [Drains](#drains)). `#activeMembersChanged` uses `#serversChanged`, so it needs no other
  change. When the control plane pushes the notice directly (`pushesServerNotices`), it reads the
  users on the `HOST_DB` primary and gives AccountLive no bookmark: a `HOST_DB` bookmark must not go
  to a main D1 session.

`HostState` (`host-state-object.ts`) in `write` mode:

- The outbox flush and the copy through `HostCopySink` write the sessions on `HOST_DB`
  (see [Truth copy in `write` mode](#truth-copy-in-write-mode)), not in the main `remote_sessions`.
- `#storedCredential` reads the stored credential on the `HOST_DB` primary only.
- The host truth sync (`host-truth.ts`) reads the snapshots, the verify rows and the sweep rows of
  the host tables on `HOST_DB` (`first-primary`). The snapshot names its database
  (`database: "host"`). The sweep cursor, the counters, the queue and the retries stay on the main
  D1.

If `HostCopySink` cannot determine which database accepts writes, it returns `copied: false`
to each caller in the batch. Each `HostState` keeps its rows for the next alarm. If the batch
write fails, the sink tries each group separately. A database lookup failure for one group
does not stop the next group.

Each truth copy keeps one bookmark for each database:

- `HostTruth` (`host-truth-object.ts`) keeps the bookmark of the last outbox flush for each
  database. A snapshot writes the sessions only when its bookmark is not older than the flush
  bookmark of its own database. A snapshot of one database never meets a bookmark of the other. When
  the last flush went to the other database, the snapshot does not change the sessions, because it
  can be older than that flush.
- The new table `truth_source` (one row) keeps the database of the last snapshot. A snapshot from
  the same database must be newer than the stored bookmark, as before. A snapshot from the other
  database replaces the copy without this check, and the object writes the bookmark of each truth
  row again. The table is created lazily on the first switch only. Without a switch, the object
  writes no new row.
- When the copy comes from `HOST_DB`, the truth answers give no bookmark (`null`), so AccountLive
  and the ticket check never get a `HOST_DB` bookmark for a main D1 session.

`bun run test:host-d1-write-rcp-wiring` (`apps/auth-api/scripts/host-d1-write-rcp-wiring-e2e.ts`)
runs 14 flows with a local main D1 and a local `HOST_DB`, which give bookmarks in different ranges:
`setHostHidden`, `planChanged` and `licenseChanged` (`#serversChanged` on the outbox path), a
pushed servers change (the push path), `listHosts`, `listHostsWithTransfers`, the truth sync,
start, flush, sweep and read check of `HostState`, the copy through `HostCopySink`, and a right and
a wrong stored credential. With the gate off, each flow sends the same SQL, in the same order, to the same
database as the code before this step, and `HostState` creates no `truth_source` table. The baseline
is `apps/auth-api/scripts/host-d1-write-rcp-wiring.unset.json`; `--write-baseline` writes it again.
With the gate on, each host statement runs on the `HOST_DB` primary, the events go to
`host_auth_events`, no session of one database gets a bookmark of the other database, the object
stores the source, an older `HOST_DB` snapshot after the switch is refused, and a main snapshot after
a `HOST_DB` copy keeps the session. The report is
`.openbot-build/host-d1-write-rcp-wiring/report.json`.

#### Host removal and owner change

The batches of `deleteHost` and of the owner change (`acceptOwnerTransfer`) write the host
rows, the Apps D1 change (`apps_host_changes`, or `hosted_sites` and `server_site_limits` with Apps
D1 `off`) and `remote_auth_events` rows that come from host rows, also the `remote-auth-changed`
event. Signal uses that event to refuse tokens of the old auth epoch. Thus the Apps change and the
events must be durable together with the host write. No safe order of two databases does this:

- Host first, then the main D1: a failure or a stop after the host write loses the epoch event, so
  Signal can accept old tokens that the truth refuses. It also loses the Apps change. A retry cannot
  complete it: after the host write, the owner check of the caller (`removeOwnedHost`) and the
  pending transfer read of `acceptOwnerTransfer` fail.
- The main D1 first, then the host: the Apps drain (`applyAppsHostChanges`) can run between the two
  steps. For a removal, it sees the host that is still registered and drops the change. For a
  transfer, it has no owner check, so it moves the sites to the new owner before the truth accepts
  the transfer. When the host step then fails, the new owner keeps the sites of a server that the
  truth does not give them.

The auth event outbox does this. With `hostTruth`, the host batch writes the events to
`host_auth_events` and the Apps change to `host_apps_changes`, together with the host rows. See
[Auth event outbox in `write` mode](#auth-event-outbox-in-write-mode).

### Pending reads

None. `HOST_D1_PENDING_STATEMENTS` is empty. A new read that joins a host table with another
database fails the scan.

## Later steps

Each step is a separate PR. Each production switch needs the developer's approval.

1. Capture on the main D1: done, see [Capture on the main D1](#capture-on-the-main-d1). The mode
   `shadow` turns it on.
2. Dual write: done, see [Dual write](#dual-write) and
   [`meta.changes` with the capture on](#metachanges-with-the-capture-on).
3. Modes `shadow` and `compare`: done, see [Mode](#mode), [Compare](#compare) and [Check](#check).
   Production ran `compare` from 2026-12-14 to the switch to `read`.
4. Bookmarks for each database: done, see
   [Bookmarks for each database](#bookmarks-for-each-database). No statement uses the `HOST_DB`
   session yet.
5. Statement moves: done, see [Statement moves](#statement-moves). Every crossing read is moved.
   The crossing writes are kept, each with a plan in [Kept writes](#kept-writes).
   - Ordered writes for `redeemMobileAuthTicket`, `replaceMobileConnectLink` and `scimCreate`:
     done, see [Ordered writes in `write` mode](#ordered-writes-in-write-mode). Test:
     `test:host-d1-ordered-writes`.
   - Ordered writes for `revokeMobileConnectLink`, `closeAccount` and `redeemMobileConnectLink`:
     done, see [Mobile link writes in `write` mode](#mobile-link-writes-in-write-mode). Test:
     `test:host-d1-mobile-revoke-order`. There is no cron sweep.
   - Ordered truth copy: done, see [Truth copy in `write` mode](#truth-copy-in-write-mode). Test:
     `test:host-d1-truth-copy-order`.
   - Auth event outbox: done for the functions in
     [Auth event outbox in `write` mode](#auth-event-outbox-in-write-mode). Test:
     `test:host-d1-auth-event-outbox`. The cron gives `HOST_DB` to `applyAppsHostChanges`
     and to `pruneDeliveredHostAuthEvents` behind the [Write gate](#write-gate). The gate also gives
     `HOST_DB` to `RemoteControlPlane`, to `HostState` and to `HostCopySink`, see
     [RemoteControlPlane in `write` mode](#remotecontrolplane-in-write-mode). Test:
     `test:host-d1-write-rcp-wiring`. Not done: the blockers that are still open in
     [Blockers for `write` mode](#blockers-for-write-mode), and the sweep for the account session
     revoke.
   - Main guard writes for `hosted-server-service.ts`, `requestPlanMove`,
     `issueTransferredOwnerSession` and `startSession`: done, see
     [Main guard writes in `write` mode](#main-guard-writes-in-write-mode). Test:
     `test:host-d1-main-guard`. `startSession` also needs the account session revoke sweep on
     `HOST_DB` (see [Left on the main D1](#left-on-the-main-d1)).
6. Mode `read`: done, see [Read](#read). It moves only the server usage read. Production runs
   `read`. The switch came after 1 day with 0 compare differences (developer decision, 2026-12-12):
   on 2026-12-15, `api:host-d1:check` showed 23 of 23 tables backfilled, a settled copy and 0
   differences in 107,954 compares.
7. Mode `write`, as in [Apps D1](apps-d1.md#modes): the truth move. It removes the copy lag, so the
   host reads of `hostD1` can move to `HOST_DB` with it. It needs a plan for each of the
   [Kept writes](#kept-writes) first.

## Not confirmed

- The main guard writes were tested only with the local D1 adapter (`node:sqlite`), on two separate
  local databases. The latency of the extra main D1 read and the behavior with two real
  D1 databases were not measured. Sources: `apps/auth-api/scripts/sqlite-d1.ts` and the E2E report.
- The auth event outbox was tested only with the local D1 adapter, not with a real `openbot-hosts`
  database. The host outbox drain gives no account-live bookmark; the reason that it needs none is
  in [Blockers for `write` mode](#blockers-for-write-mode).
- The company sign-in in `write` mode was tested only with the local D1 adapter and a fake OIDC
  provider (`test:host-d1-write-company-sign-in`), not in workerd and not with a real provider.
- The `RemoteControlPlane` and `HostState` wiring of the gate was tested only with the local D1
  adapter and a fake object context (`test:host-d1-write-rcp-wiring`), not in workerd. The workerd
  tests of `HostState` (`test:host-state-object`, `test:host-state-sessions`) are manual checks.
- The number of host rows in production, and so the time of the first backfill. This step did not
  query a production D1.
- The numbers in [Main D1 load](#main-d1-load) come from the engine code and the local E2E test,
  not from a production measurement.
- The Durable Object reads of host tables are not compared (see [Compare](#compare)).
- The scan finds SQL in string literals and in `db.batch([...])` calls. It does not see SQL that
  code puts together from many variables, or a batch of statements that code collects in an array
  before `.batch(`. The query counts come from the E2E scripts and the code, not
  from production. This step did not query a production D1.
- The `HOST_DB` session was tested only with the local D1 adapter of the E2E test, not with a real
  D1 replica of `openbot-hosts` before the switch to `read`.
- The mode `read` was tested only with the local D1 adapter. The latency of the `HOST_DB` display
  reads and the cost of the readiness check were not measured in production (see [Read](#read)).
- The server usage report is the only read that this step found safe for a 3-minute lag. The other
  callers of `hostD1` were checked by file, not by a production measurement of their lag effect.

- The hosted tick candidate reads (`pickHostedRows`) have no `LIMIT`: the plan filter is in code, so
  the host read returns the id, owner and payment state of each server that matches the SQL
  condition, and the code keeps the first `TICK_BATCH_SIZE`. The old statement scanned the same rows
  to apply its `EXISTS` filter, so the rows read should be about the same, but the Worker now gets
  more rows. The number of hosted servers in production was not measured.
- `test:signin-d1` (the SCIM path of `scimUser`) needs a Worker build and was not run locally. CI
  runs it.
- The 70% read share and its parts (51% and 19%) come from the brief of this step. This step did
  not query a production D1.
- Some tables are host data but are not in this step: `server_claims`, `team_tunnels`,
  `team_auth_tickets`, `remote_auth_events`, `host_truth_differences`, `company_sign_in_identities`,
  `company_sign_in_flows` and `company_sign_in_codes`. A later step decides about them.
- The brief named Slack and Discord link code tables. The main D1 has no such tables; only
  `telegram_link_codes` exists.
- No E2E script runs these checks with the capture on. They need Stripe checkout or a company
  sign-in with OIDC. Each one now uses `d1Wrote`, as the covered checks do, but no test confirms
  it:
  - `billing-service.ts`: `requestPlanMove` and `#syncCustomServer`.
  - `custom-server-offers.ts`: the checkout of an offer.
  - `hosted-server-service.ts`: `create`, the lifecycle cancel and keep, `#deleteScheduled`,
    `deleteForRefund`, `#checkout`, `#reuseUnpaid`, `#adopt` and `#removeUnpaid`.
  - `remote-control-plane.ts`: `joinByCompanySignIn`.
