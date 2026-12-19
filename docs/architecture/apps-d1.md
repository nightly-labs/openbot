# Apps D1

Status: `write` in production since 2026-12-09 (`read` from 2026-12-09, `compare` from 2026-12-09, `shadow` from 2026-12-08; the backfill of all 17 tables ended at about 03:29Z on 2026-12-09), `off` in `env.test` and `env.preview` (`APPS_D1_MODE`). The main D1
(`openbot-auth`, binding `DB`) is the source of truth for the apps tables in every mode except
`write`. In `write`, `APPS_DB` is the truth after the cutover.

The account service moves the sites, marketplace, catalog and agent template tables from the main D1
to a second database, `openbot-apps` (binding `APPS_DB`, migrations in
`apps/auth-api/migrations-apps/`). The test environments use `openbot-apps-test`. The plan is
`docs/architecture/main-d1-split-plan.md` (steps C1 and C2). The move uses the same engine as
[Billing D1](billing-d1.md) (`apps/auth-api/src/server/d1-split-*.ts`), so the stages, the truth
switch, the fences, the hold and the rollback work as they do for billing.

## Tables

The 16 tables in `apps/auth-api/src/server/apps-d1-tables.ts` (`APPS_D1_TABLES`):
`hosted_sites`, `site_deployments`, `site_upload_files`, `site_audit_log`, `site_creation_events`,
`site_operation_receipts`, `site_hostname_reservations`, `site_reports`, `server_site_limits`,
`marketplace_skills`, `marketplace_skill_versions`, `marketplace_skill_install_receipts`,
`marketplace_agents`, `marketplace_agent_versions`, `marketplace_agent_install_receipts` and
`agent_templates`. There is also `apps_user_profiles`, a copy-only table (see
[Creator profiles](#creator-profiles)).

## Modes

| `APPS_D1_MODE` | Apps writes | Apps reads | Copy |
| --- | --- | --- | --- |
| `off` (default) | main | main | none; the cron closes the capture gate and deletes the outbox. The Worker makes no `APPS_DB` call |
| `shadow` | main | main | main triggers fill `apps_d1_changes`; the `*/1` cron copies them |
| `compare` | main | main; 1 in `APPS_D1_COMPARE_SAMPLE` reads is queued for a compare | as `shadow` |
| `read` | main | public catalog reads from `APPS_DB` when it is synced, else main | as `compare` |
| `write` | `APPS_DB` after the cutover | `APPS_DB` after the cutover, no fallback | before the cutover as `shadow`; after it, `APPS_DB` triggers fill the reverse outbox and the main D1 gets no copy |

In `read`, only the public catalog reads (skill and agent lists, a skill or agent by id or slug) go
to `APPS_DB`. Owner views, sites and agent templates stay on the main D1 until `write`.

Each mode uses one database for an apps statement. No transaction, batch or join uses both
databases: the routed handle refuses a batch that mixes apps and main statements while the truth is
`APPS_DB` (`apps_d1_mixed_batch`).

## Parts

| Part | File |
| --- | --- |
| Mode, routed handle, catalog read handle, cron tick | `apps/auth-api/src/server/apps-d1.ts` |
| Table list and aggregate check columns | `apps/auth-api/src/server/apps-d1-tables.ts` |
| Split engine (copy, truth switch, reads, verify, routing) | `apps/auth-api/src/server/d1-split-*.ts` |
| Main capture gate, outbox, triggers, fences, `apps_host_changes` | `apps/auth-api/migrations/0103_apps_d1_capture.sql` |
| `APPS_DB` tables, state, reverse outbox, fences | `apps/auth-api/migrations-apps/0001_apps_tables.sql` |
| Check script | `apps/auth-api/scripts/apps-d1-check.ts` (`bun run api:apps-d1:check`) |
| E2E | `apps/auth-api/scripts/apps-d1-dual-write-e2e.ts` (`bun run test:apps-d1-dual-write`) |
| Truth for scripts that write apps tables | `scripts/apps-d1-truth.ts` |

## Creator profiles

The catalog and template reads show the creator name and avatar. `APPS_DB` has no `users` table, so
the reads join `apps_user_profiles`:

- On the main D1, `apps_user_profiles` is a view over `users`.
- On `APPS_DB`, it is a table of profiles. The backfill copies only the creators: the owners of
  skills, agents and templates.
- Main triggers queue a profile copy when a user's `name` or `avatar_url` changes, when a user is
  deleted, and when a skill, agent or template gets an owner. The rename trigger does not check for
  a creator, because after the cutover the main D1 does not know the new creators. Thus a user who
  is not a creator and changes the name or the avatar while the capture is on also gets a row. The
  row has only `user_id`, `name` and `avatar_url`, and a user delete removes it through the same
  copy.
- In `write`, a skill, agent or template publish first copies the profile of the publisher from the
  main D1 to `APPS_DB`. Then a new creator has a profile on `APPS_DB` before the first catalog read.
  The cron copies later renames and avatar changes. A rename can be up to 1 minute late on
  `APPS_DB`.
- In `read`, the publish also copies the profile while the truth is `apps`: during a rollback, the
  truth stays `apps` until the reverse drain ends. A failed copy does not stop the publish in `read`.

## Server owner changes

An owner transfer and a host removal change `hosted_sites.server_id` or `user_id` and
`server_site_limits.owner_user_id`. In `off`, the control plane changes these rows on the main D1
in the same batch, as before.

In the other modes, the control plane writes one row to `apps_host_changes` on the main D1 in the
same batch (`transfer` or `remove`). The `*/1` cron reads up to 50 rows, applies each one through the
routed handle (main or `APPS_DB`, from the truth) and deletes the row. So the sites of a transferred
server follow the new owner up to 1 minute late. The developer accepted this on 2026-12-06 (plan
section 11).

The cron skips a `remove` row when `remote_hosts` shows that the same owner registered the host
again (the row has a machine token). While the row waits in the queue, the sites still have their
`server_id`, so they are still linked when the host registers again. A late unlink would remove
links that the `off` mode keeps. A second removal clears the token again, so its row is applied.

In `off`, the cron still reads `apps_host_changes` once a minute, so that rows left from an earlier
mode are applied.

## Checks before a stage change

1. `bun run api:apps-d1:check` (add `--env test` for the test Worker). It shows the truth, the state
   of both sides and an aggregate compare of each table (row count, content length, sums of the
   numeric columns).
2. `same: true` and `settled: true` before `read` and before `write`.
3. In `compare`, `apps_d1_compare_counts` has no `different` or `failed` rows.

## Runbook: off to write

1. Set `APPS_D1_MODE` to `shadow` and deploy with `--keep-vars`. The cron starts a backfill of
   `APPS_D1_BACKFILL_ROWS` rows for each table per run.
2. When all tables are `done` in `apps_d1_backfill`, set `compare`. Wait for compare counts.
3. Set `read`. Watch the catalog reads and the `apps reads: APPS_DB read failed` warnings.
4. Set `write`. The next cron run does the cutover: it closes the main D1, copies the last changes,
   runs the aggregate check and sets the truth to `apps`. If the check fails, the main D1 opens
   again, `last_failure` shows `verify:cutover:<table>`, and the cron holds the cutover. Find the
   cause, then clear the hold: `UPDATE apps_d1_state SET hold = NULL WHERE id = 1` on `APPS_DB`.

## Rollback from write

Set `APPS_D1_MODE` to `read`, not `off`. The next cron run copies the reverse outbox back to the
main D1. When the outbox is empty, it waits until 60.5 seconds after it got its lease, and copies the
outbox again. Then it closes `APPS_DB`, checks the tables, sets the truth to `main` and opens the
main D1. The wait is necessary because, after a complete cutover, an isolate in `write` keeps the
truth for up to 60 seconds (in all other phases, for up to 2 seconds). See the billing
[Requests](billing-d1.md#requests) section: apps uses the same split engine. Run
the check script and wait for `truth: main` and `same: true`. Then set `off` if you want.

Do not set `off` while the truth is `apps`. In `off`, requests use the main D1 directly, but the main
D1 stays closed: apps writes fail with `apps_d1_moved` and reads show rows from before the cutover.

## Manual user delete after the cutover

On the main D1, the apps tables have foreign keys to `users`: `ON DELETE CASCADE` on
`hosted_sites`, `site_deployments`, `site_creation_events`, `site_operation_receipts`,
`server_site_limits`, `marketplace_skills`, `marketplace_skill_install_receipts`,
`marketplace_agents`, `marketplace_agent_install_receipts` and `agent_templates`, and
`ON DELETE SET NULL` on `site_audit_log`. The cascade changes the fenced tables, so a plain user
delete on the main D1 fails with `apps_d1_moved` while the truth is `APPS_DB`. `APPS_DB` has no
foreign keys.

1. On `APPS_DB`, do what the foreign keys do on the main D1. The reverse outbox records each change:

   ```sql
   DELETE FROM site_upload_files WHERE deployment_id IN (SELECT id FROM site_deployments WHERE user_id = '<user>' OR site_id IN (SELECT id FROM hosted_sites WHERE user_id = '<user>'));
   DELETE FROM site_deployments WHERE user_id = '<user>' OR site_id IN (SELECT id FROM hosted_sites WHERE user_id = '<user>');
   DELETE FROM hosted_sites WHERE user_id = '<user>';
   DELETE FROM site_creation_events WHERE user_id = '<user>';
   DELETE FROM site_operation_receipts WHERE user_id = '<user>';
   UPDATE site_audit_log SET user_id = NULL WHERE user_id = '<user>';
   DELETE FROM server_site_limits WHERE owner_user_id = '<user>';
   DELETE FROM marketplace_skill_versions WHERE skill_id IN (SELECT id FROM marketplace_skills WHERE owner_user_id = '<user>');
   DELETE FROM marketplace_skill_install_receipts WHERE user_id = '<user>' OR skill_id IN (SELECT id FROM marketplace_skills WHERE owner_user_id = '<user>');
   DELETE FROM marketplace_skills WHERE owner_user_id = '<user>';
   DELETE FROM marketplace_agent_versions WHERE agent_id IN (SELECT id FROM marketplace_agents WHERE owner_user_id = '<user>');
   DELETE FROM marketplace_agent_install_receipts WHERE user_id = '<user>' OR agent_id IN (SELECT id FROM marketplace_agents WHERE owner_user_id = '<user>');
   DELETE FROM marketplace_agents WHERE owner_user_id = '<user>';
   DELETE FROM agent_templates WHERE owner_user_id = '<user>';
   DELETE FROM apps_user_profiles WHERE user_id = '<user>';
   ```

2. On the main D1, open the fence for this delete only, delete the user, and close it again:

   ```sql
   UPDATE apps_d1_capture SET bypass = 1 WHERE id = 1;
   DELETE FROM users WHERE id = '<user>';
   UPDATE apps_d1_capture SET bypass = 0 WHERE id = 1;
   ```

   Then make sure that `SELECT bypass FROM apps_d1_capture WHERE id = 1` gives 0. Do the same for
   `billing_d1_capture` when the billing truth is also `BILLING_DB`
   ([Billing D1](billing-d1.md#other-writers-after-the-cutover)).

The site files in the `SITES` bucket and the skill bundles in the `SKILLS` bucket are not changed by
these steps.

## Community marketplace

The account database owns `community_submissions` and `community_publications`. Only the
author can read a draft or send a revision. The account service opens a review in
`openbot-hub/openbot-marketplace`. The client sends no repository or branch name. The
[review guide](../../apps/auth-api/README.md#community-marketplace-review) describes the checks.

The scheduled Worker reads the private repository. A merged submission needs a successful
review of the recorded commit and a matching file on the target branch. A separate empty
marker verifies one revision. A new revision cannot reuse that marker. Apps, themes and
dashboards use the public community catalog.

Approved agents and skills use the existing catalogs. The Worker records each publication
change in the account database before writing the catalog through `appsD1`. It copies the
creator profile and writes a single-file skill archive to R2 when needed. The catalog
transaction advances `community_sequence` and writes the approved version together. The
Worker records delivery only for the sequence it sent. A later run retries after an error.
A replay cannot overwrite a newer version or undo a removal. A sequence of 0 keeps the
original publication path available to existing listings and older Workers.

## Scripts that write apps tables

`scripts/publish-production-catalog.ts`, `scripts/seed-marketplace-skills.ts`,
`scripts/seed-marketplace-agents.ts`, `scripts/agent-template-page-e2e.ts` and
`scripts/hosted-site-limits-e2e.ts` read the truth from `apps_d1_state` first. The catalog publish
writes to the truth database. The others stop when the truth is `APPS_DB`.

## Deploy

CI applies the main migrations (`DB`), then `migrations-billing` (`BILLING_DB`), then
`migrations-apps` (`APPS_DB`), before the Worker deploys. `scripts/deploy-auth-api.ts` does the
same for a manual deploy. The main migration `0103_apps_d1_capture.sql` is additive: it adds the
capture gate, the outbox, the triggers, the view and `apps_host_changes`. With the gate closed
(`off`), the triggers write nothing.

## Main D1 load removed (E2E)

`bun run test:apps-d1-dual-write` runs one set of routes in each mode on local workerd: the 4
public catalog reads, a template read, the unlinked site list, the owner skill list, a template
publish, and a site deploy (create, upload, activate). It counts the main D1 statements of the set
(`.openbot-build/apps-d1-dual-write/report.json`, `measurements.mainPrimarySaved`):

| Mode | Main statements | Saved |
| --- | --- | --- |
| `off` | 43 | 0 |
| `shadow` | 43 | 0 |
| `compare` | 43 | 0 |
| `read` | 38 | 5 |
| `write` | 1 | 42 |

In `write`, the one main statement is the creator profile read before the template publish. The
counts are from local workerd, not from production.

## Not confirmed

| Claim | Where I looked |
| --- | --- |
| The production backfill time for the site tables at 2000 rows per run | Not measured; the E2E uses 7 rows per run |
| The cost of `APPS_DB` reads in production | Not measured; measure it in `compare` before `read` |
