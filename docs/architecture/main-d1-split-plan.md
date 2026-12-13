# Main D1 split plan

Status: plan only (C1 of the 100x plan). No code, no migration and no production change is part of
this document. Each production step in [section 11](#11-steps-that-need-the-developers-approval) needs
the developer's approval first.

Goal: keep the primary of the main D1 (`openbot-auth`, binding `DB`) under 11,500 queries per
minute at 10 times today's users.

## 1. Sources and limits

| Fact | Value | Source |
| --- | --- | --- |
| Main D1 plateau | about 23,000 q/min | 100x plan brief |
| 10x gate for the main primary | 11,500 q/min, so 1,150 q/min at today's users | 100x plan brief |
| Weekday peak, main primary | 14,350 q/min (12-03), 11,477 q/min (12-04 14:00-15:00Z) | gap report |
| Residual after all planned switches (A1-A6, B1-B5) | 4,253 q/min | gap report, section 1 |
| Residual after the proposed cuts G1-G11 (gap report section 5) | about 1,630 q/min, plus add-backs that are not measured | gap report, section 1 |

The gap report is `/tmp/d1-measure/gap-1204.md` on the developer's computer (not in the repository).
Its data is the 12-04 peak (`peak-1204.txt`, 178 query groups). This plan did not send a query to a
production D1. All numbers come from the gap report, the code at `origin/main` `0a58306676`, and
the documents in `docs/architecture/`.

To size each split line, this plan ran the gap report model again per table set: the same switch
fractions (`gap/classify.py`) and the section 5 cut savings spread over their groups in proportion
to q/min. That run gives 1,731 q/min as the residual, not 1,630, because it caps each cut at the
size of its groups. This plan uses the range 1,630-1,731.

## 2. Where the residual is

Residual per table set, at today's users, after all switches and cuts (q/min):

| Table set | Raw at the peak | Residual | Tables |
| --- | ---: | ---: | --- |
| Core accounts and hosts | 8,047 | about 880 | `users`, `auth_sessions`, `auth_session_changes`, `remote_hosts` (with `signal_home`), `remote_memberships`, `remote_sessions`, `remote_invites`, owner transfers, key handovers, `extension_sign_in_*`, `server_claims`, `company_sign_in_*` |
| Hosted servers | 480 | 180 | `hosted_servers`, `operator_hosts`, `hosted_server_archives`, `hosted_pool_refill_lease`, `hosting_webhook_deliveries`, `custom_server_offers` |
| Sites | 255 | 175 | `hosted_sites`, `site_*`, `server_site_limits` |
| Sign-in codes | 136 | 136 | `email_login_challenges`, `auth_rate_limits` (113 movable); `telegram_link_codes` and company domain reads (23) stay |
| Marketplace and catalog | 158 | 98 | `marketplace_*`, `agent_templates` |
| Chat routes | 325 | 75 | `slack_workspace_routes`, `webhook_routes`, `telegram_chat_routes`, `discord_guild_routes`, `telegram_link_codes` |
| Billing tables that stay on the main D1 | 73 | 68 | `billing_subscriptions`, `billing_customers`, `licenses`, `referral_*` |
| Remote auth events | 1,050 | 53 | `remote_auth_events` |
| Watch and mobile sessions | 335 | 50 | `watch_sessions`, `mobile_auth_sessions` |
| Analytics counters | 15 | 15 | `account_active_days`, `feedback_daily_counts` |
| Credit tables (A2, billing D1) | 594 | 0 | 13 tables in `BILLING_D1_TABLES` |

The core set is about 880 q/min. That is 77% of the 1,150 q/min budget. A table split cannot move
the core set: each request reads it, and nearly every batch writes it. A split can move only the
leaf sets. If all leaf sets move, the residual is about 880 q/min plus add-backs.

## 3. Candidate split lines

For each line: the tables, the routes and crons that touch them, what breaks across two databases,
and the q/min that leaves the main primary (residual at today's users).

### C1. Sites (recommended, part of `openbot-apps`)

- Tables (9): `hosted_sites`, `site_deployments`, `site_upload_files`, `site_audit_log`,
  `site_creation_events`, `site_operation_receipts`, `site_hostname_reservations`, `site_reports`,
  `server_site_limits`.
- Code: `hosted-site-service.ts` (all batches use only site tables), `hosted-site-server.ts`,
  `remote-control-plane.ts`.
- Routes: `/v1/sites`, `/v1/sites/$siteId`, `/v1/sites/uploads/$uploadId/file`,
  `/v1/sites/uploads/$uploadId/activate`, `/v1/sites/reports`, `/v1/sites/admin/$siteId/block`,
  `POST /v2/remote/hosts/register` (unlinked site adoption). The public site path
  (`apps/site-router`) reads R2, not D1.
- Crons: `HostedSiteService.cleanup` in the scheduled handler (`worker-handler.ts:277`).
- Moves: 175 q/min (G38 40, G53 17, G57 16, G59 13, tail 89). At 10x the new database gets about
  2,500 q/min.

What breaks:

| Place | Why | Fix |
| --- | --- | --- |
| Owner transfer batch, `remote-control-plane.ts:3118-3119` (`ownerColumn("server_site_limits")`, `ownerColumn("hosted_sites")`) | The statements use the transfer guard `applied.sql` on main tables, in the same batch as `remote_memberships` and `remote_hosts` | Write a `apps_host_changes` row in the main batch (atomic with the transfer). Apply it to `APPS_DB` after the commit (`waitUntil`, and the `*/1` cron for retries). The row id is the idempotency key. |
| Host removal batch, `remote-control-plane.ts:4118` (`UPDATE hosted_sites SET server_id = NULL`) | Same batch as the `remote_hosts` delete | Same `apps_host_changes` row |
| Unlinked site adoption, `hosted-site-server.ts:247-260` | Subqueries on `remote_hosts.created_at` and `hosted_servers` | Read the two values from the main D1 first and bind them |
| `SERVER_SITE_LIMIT_SQL`, `hosted-site-server.ts:63-66` | `LEFT JOIN remote_hosts`, `LEFT JOIN hosted_servers` to check that the server exists | Two reads: the limit from `APPS_DB`, the server check from the main D1 |
| Foreign keys `users(id) ON DELETE CASCADE` (migrations 0016, 0048) | `APPS_DB` has no `users` table | Manual user delete in two steps, as for billing |
| Site limit from the license (`hosted-site-server.ts:95`) | Reads `licenses` in code, not in SQL | No change |

### C2. Marketplace and catalog (recommended, part of `openbot-apps`)

- Tables (7): `marketplace_skills`, `marketplace_skill_versions`,
  `marketplace_skill_install_receipts`, `marketplace_agents`, `marketplace_agent_versions`,
  `marketplace_agent_install_receipts`, `agent_templates`.
- Code: `skill-marketplace.ts`, `agent-marketplace.ts`, `agent-templates.ts` (its batches use only
  these tables).
- Routes: `/v1/skills/**`, `/v1/marketplace/agents/**`, `/v1/agent-templates/**`,
  `/agents/$templateId`.
- Writers outside the Worker: `scripts/publish-production-catalog.ts`,
  `scripts/seed-marketplace-skills.ts`, `scripts/seed-marketplace-agents.ts`.
- Moves: 98 q/min (G39 11 after the catalog cache, tail 87). At 10x the new database gets about
  1,600 q/min.

What breaks:

| Place | Why | Fix |
| --- | --- | --- |
| About 12 catalog queries `JOIN users ON users.id = *.owner_user_id` (`skill-marketplace.ts:137, 215, 798, 824`; `agent-marketplace.ts:129, 223, 512, 653, 675, 698`; `agent-templates.ts:313`) and the search on `users.name` (`skill-marketplace.ts:107`, `agent-marketplace.ts:93`) | Creator name and avatar come from `users` | A creator copy `apps_user_profiles(user_id, name, avatar_url)` on `APPS_DB`. A main trigger `AFTER UPDATE OF name, avatar_url ON users` writes the key to the apps outbox, and the copy engine applies it. A publish writes the profile row of the creator in its own `APPS_DB` batch. |
| Foreign keys to `users` (migrations 0009, 0010, 0021) | As C1 | As C1 |

### C3. Sign-in codes (recommended, `openbot-signin`)

- Tables (2): `email_login_challenges`, `auth_rate_limits`.
- Code: `d1-auth-repository.ts:460-690` (challenge create, send state, verify, consume, rate limit),
  `company-sign-in.ts:429` and `extension-sign-in.ts:215` (rate limit only),
  `contact-message.ts:56` (rate limit), `auth-data-retention.ts:59, 227` (expiry delete).
- Routes: email sign-in start and verify, company sign-in, extension sign-in, contact form.
- Moves: 113 q/min (G45 46, tail 67). At 10x the new database gets about 1,100 q/min.
- Lifetimes: a challenge lives 10 minutes (`CHALLENGE_TTL_MS`, `auth-service.ts:52`). Each rate
  limit window is 15 minutes (`RATE_WINDOW_MS` in `auth-service.ts`, `company-sign-in.ts`,
  `extension-sign-in.ts`, `contact-message.ts`). No foreign key.

What breaks: the SCIM deactivation batch. `company-sign-in.ts:666-671` consumes the
`email_login_challenges` rows of the user in the same batch as the `auth_sessions` revoke, with
`WHERE email = (SELECT email FROM users WHERE id = ?)`. In `write`, that statement changes only the
main rows, so a user that SCIM turns off keeps a live code on `SIGNIN_DB` for up to 10 minutes. Fix:
read the email from the main D1 first, then consume the codes of that email on `SIGNIN_DB` and on the
main D1 in every mode that has `SIGNIN_DB` rows. The verify path reads the challenge, then runs a
conditional `UPDATE ... SET consumed_at`, then creates the session in a separate batch
(`d1-auth-repository.ts:621-657`). No other statement joins or batches these tables with another
table.
Excluded on purpose: `company_sign_in_codes` and `server_claims` (each redeem inserts the
`auth_sessions` row in the same batch, `company-sign-in.ts:535-542`,
`d1-auth-repository.ts:1562-1572`), and `telegram_link_codes` (owner transfer and host removal
batches).

### C4. Hosted servers (step 3 only after a measurement)

- Tables (6): `hosted_servers`, `operator_hosts`, `hosted_server_archives`,
  `hosted_pool_refill_lease`, `hosting_webhook_deliveries`, `custom_server_offers`.
- Code: `hosted-server-service.ts` (127 references), `hosted-pool-snapshot.ts`,
  `contabo-pool-refill.ts`, and cross-table SQL in `remote-control-plane.ts`, `billing-service.ts`,
  `billing-entitlement.ts`, `d1-auth-repository.ts`, `server-usage.ts`, `hosted-site-server.ts`.
- Writers outside the Worker: `scripts/hosting/leaseweb-pool.ts`.
- Moves: 180 q/min (G24 56, G35 29, G41 21, G42 20, G43 20, G55 11, tail 23).

What breaks: about 20 statements. Examples: the host list subqueries for `plan`, `operator_host`
and `storage_tier` (`remote-control-plane.ts:736-740`), `BILLED_SERVER_SQL`
(`remote-control-plane.ts:226`), the entitlement joins (`billing-entitlement.ts:44, 112, 218`), the
billing joins and an `UPDATE ... JOIN` (`billing-service.ts:951, 1026, 1200-1203, 1228, 1705`),
`d1-auth-repository.ts:1423`, `server-usage.ts:85`. Fix: keep a narrow summary table on the main D1
(`server_id`, `owner_user_id`, `plan`, `operator_host`, `storage_tier`, `desired_state`) for these
joins, written only when one of these values changes. The full rows, the status reads, the pool
cron and the `next_run_at` writes move. The cost and the risk are high: plan limits and billing
depend on these joins.

### C5-C8. Not recommended

| Line | Moves | Why not |
| --- | ---: | --- |
| C5. Remote auth events outbox (`remote_auth_events`) | 53 | B3 (`AUTH_EVENT_PUSH`) removes 95% already. Each insert is in the same batch as the membership, session or host change that it reports (owner transfer, host removal). A split breaks the outbox guarantee. |
| C6. Chat routes | 75 | In the owner transfer and host removal batches (`accountRoute(...)`, `DELETE ... WHERE host_id`), and `webhook_routes JOIN remote_hosts`. Cut 5 (a cache) is the better tool. |
| C7. Other billing tables into `openbot-billing` | 68 | `billing_subscriptions` joins `remote_hosts` and `hosted_servers` (G74, G80, `billing-entitlement.ts`). Small gain. Possible later with the billing copy engine. |
| C8. Watch and mobile sessions | 50 | Part of the session truth (B2). They join `auth_sessions`. |

### Summary

| Line | Moves (q/min, today) | Breaks to fix | Effort | Lockout risk |
| --- | ---: | ---: | --- | --- |
| C1 Sites | 175 | 6 places | Medium | None: no auth path reads site tables |
| C2 Marketplace | 98 | about 14 queries, 1 copy table | Medium | None |
| C3 Sign-in codes | 113 | 0 SQL breaks | Low | Yes, mitigated with a fallback (section 6) |
| C4 Hosted servers | 180 | about 20 statements | High | Low; wrong plan limits are possible |
| C5-C8 | 246 | Atomic batches | High | Medium |

## 4. Recommended split

1. **`openbot-apps`** (binding `APPS_DB`) with C1 and C2: 16 tables, 273 q/min. One copy engine,
   one check script, one restore unit. Sites and marketplace have no join with each other, but both
   are leaf product data with the same break pattern (foreign keys to `users`, a few host
   statements).
2. **`openbot-signin`** (binding `SIGNIN_DB`) with C3: 2 tables, 113 q/min. A separate database, so
   a burst of site uploads on `openbot-apps` cannot slow sign-in. Its cutover needs no backfill.
3. **C4 into `openbot-apps`**, only if the measured main primary after steps 1 and 2, all switches
   and the cuts is still above about 1,050 q/min at today's users.
4. **`openbot-hosts`** (binding `HOST_DB`) with the host, membership, session, chat route and
   hosted server tables, which include C4. The developer approved this step on 2026-12-13. See
   [Host D1](host-d1.md).

Each D1 database has its own primary. This plan assumes that each one has its own limit near the
main D1 plateau. **Inferred** from the D1 design (one SQLite primary per database); not confirmed
in a Cloudflare document in this run. At 10x the new databases get about 4,100 q/min
(`openbot-apps`) and 1,100 q/min (`openbot-signin`), far under that limit.

## 5. Cutover: `openbot-apps` (`APPS_D1_MODE`)

The same pattern as [Billing D1](billing-d1.md). `off` in production until each step is approved.

### Parts

- New database `openbot-apps` and `openbot-apps-test`, migrations in
  `apps/auth-api/migrations-apps/`.
- Main migration (additive): the capture gate `apps_d1_capture` (off by default), the outbox
  `apps_d1_changes`, `AFTER INSERT/UPDATE/DELETE` capture triggers on the 16 tables, the fence with
  `BEFORE` triggers that abort with `apps_d1_moved` while `closed = 1` and `bypass = 0`, the
  `users` profile trigger (C2), and `apps_host_changes` (C1). The gate is off and the fence is
  open, so the Worker that runs before the deploy sees no change.
- `APPS_DB` migration: the 16 tables with the same columns and indexes but no foreign key to
  `users`, `apps_user_profiles`, `apps_d1_state` (truth, fence, epoch, `synced_at`, hold),
  `apps_d1_reverse_changes` and its triggers, compare counts.
- Copy engine: make `billing-d1-copy.ts` generic over a table list (`APPS_D1_TABLES`, as
  `BILLING_D1_TABLES`). The billing E2E (`bun run test:billing-d1-dual-write`) must pass with no
  change, so the billing behavior stays the same.
- Routed handle (as `billing-d1-route.ts`): sends each apps statement to the truth, retries on
  `apps_d1_moved` (8 tries, 100 ms to 2 s, jitter), and refuses a batch that mixes apps and main
  statements (`apps_d1_mixed_batch`).
- Check script `apps/auth-api/scripts/apps-d1-check.ts` (`bun run api:apps-d1:check`): read-only,
  per table row count, row JSON length and key sums on both databases.

### Code changes before `write`

These must be in production before the mode reaches `write`. Else the fence refuses them.

1. Owner transfer and host removal: remove the site statements from the main batches and write an
   `apps_host_changes` row instead (C1 table). Apply the row to `APPS_DB`, then delete it. In
   `off` to `read`, the apply step runs on the main D1 in the same way, so the behavior is the same
   in all modes.
2. Site adoption and `SERVER_SITE_LIMIT_SQL`: two reads (C1 table).
3. Catalog queries: read the creator from `apps_user_profiles`, not from `users` (C2 table).
4. Scripts that write the 16 tables (`publish-production-catalog.ts`, the two seed scripts, E2E
   scripts such as `hosted-site-limits-e2e.ts`, `owner-transfer-e2e.ts`,
   `agent-template-page-e2e.ts`): take the target database from the truth.

### Modes

| `APPS_D1_MODE` | Apps writes | Apps reads | Copy |
| --- | --- | --- | --- |
| `off` | main | main | none |
| `shadow` | main | main | capture on; the `*/1` cron backfills and drains the outbox |
| `compare` | main | main; 1 in `APPS_D1_COMPARE_SAMPLE` reads compared on `APPS_DB` | as `shadow` |
| `read` | main | public catalog reads (skill and agent lists, slug, card) from `APPS_DB` when synced, else main | as `compare` |
| `write` | `APPS_DB` after the cutover | `APPS_DB`, no fallback | before the cutover as `shadow`; after it, the reverse outbox. The `users` profile trigger keeps the main-to-apps copy on for `apps_user_profiles`. |

In `read`, the owner views (site list, site detail, my skills) stay on the main D1, so a user sees
each write at once. Only public catalog reads can be up to 3 minutes old.

### Backfill

1. Deploy the migrations and the Worker with `APPS_D1_MODE: off`.
2. Set `shadow`. The cron starts epoch 1 and copies `APPS_D1_BACKFILL_ROWS` rows per table per run
   (start with 2,000, as billing), then drains the outbox. Each run writes `synced_at` when the
   outbox is empty.
3. Run `api:apps-d1:check`. Continue only with `same: true`.

`site_upload_files` is the largest table (one row per uploaded file). Its row count is not known
(no production query in this run). If the aggregate check reaches the D1 time limit, the cutover
fails safely and opens the fence again. Then the check must work in key ranges.

### Cutover and rollback

The cutover is the same as billing: in `write`, the cron closes the main fence, drains the outbox,
runs the aggregate check, sets `truth = apps` on `APPS_DB` in one batch, and stops the main
capture for the 16 tables. A failure writes `hold` and opens the fence again.

Rollback from `write`: set `read` (or `compare`). The cron copies the keys in the reverse outbox
back to the main D1, closes the `APPS_DB` fence, drains, checks, and sets `truth = main`. Rollback
from `shadow`, `compare` or `read`: set the previous mode. No data moves, because the main D1 is
the truth.

A Worker rollback to a version without this change is not allowed while the truth is `APPS_DB`:
the main fence refuses its writes. First go back to `read` and wait for `truth = main`.

### Main D1 load during the stages

The capture adds one outbox row per changed apps row on the main D1, and the copy cron reads the
main D1. For billing, the copy cron reads were about 130 q/min at the 12-04 peak (G30 118, plus the
outbox delete and select). For apps, expect the same order: 100-150 q/min, plus rows written equal
to the apps writes (about 100 q/min of write statements at the peak). This load stops at the
cutover. Do the stages while the main primary has room (today 11.5-14.4k against the 23k plateau),
and keep `shadow` to `write` short: 7 clean days of compare counts, as billing.

## 6. Cutover: `openbot-signin` (`SIGNIN_D1_MODE`)

The rows live 15 minutes or less. So the cutover drains instead of copying: no backfill, no
outbox, no fence.

### Modes

| `SIGNIN_D1_MODE` | New challenge and rate limit rows | Verify and consume | Rate limit count |
| --- | --- | --- | --- |
| `off` | main | main | main |
| `shadow` | main, and a copy on `SIGNIN_DB` with `shadow = 1` (in `waitUntil`, errors only counted) | main | main |
| `compare` | as `shadow` | main, then `SIGNIN_DB` rows with `shadow = 0` (left from `write`); 1 in `SIGNIN_D1_COMPARE_SAMPLE` reads compared with the `SIGNIN_DB` copy | main, plus `SIGNIN_DB` rows with `shadow = 0` |
| `write` | `SIGNIN_DB` only; main when the `SIGNIN_DB` write fails | the database that has the truth row: `SIGNIN_DB` rows with `shadow = 0` first, then main | sum of `SIGNIN_DB` and main for the same window |

Rules:

- A code has exactly one truth row. In `write`, a `SIGNIN_DB` row with `shadow = 1` is not truth,
  so the lookup uses the main row. While Worker versions in `compare` and `write` run at the same
  time (a gradual deploy), one code cannot be consumed twice.
- The conditional `UPDATE ... SET consumed_at` and `failed_attempts` run on the database of the
  truth row. The single-use rule stays in one statement.
- In `write`, the lookup and the rate limit read the main D1 in every request. After 30 minutes in
  `write` (two windows), set `SIGNIN_D1_MAIN_READS: off`: the lookup then reads the main D1 only
  after a failed `SIGNIN_DB` read, or when `SIGNIN_DB` has no row for the code. A fallback write puts
  the code on the main D1, so a lookup that finds no row on `SIGNIN_DB` must also read the main D1.
  This step removes the main reads for each code that is on `SIGNIN_DB`.
- Fallback: when a `SIGNIN_DB` write or read fails, use the main D1. Sign-in stays available while
  `SIGNIN_DB` is down. The rate limit can then allow up to 2 times the limit for one window.

### Rollback

Set `compare`. New rows go to the main D1 again. In `compare` the lookup and the rate limit also
read `SIGNIN_DB` rows with `shadow = 0`, so a code sent before the rollback stays valid. After 30
minutes no such row is live. No data moves.

### Moves

In `write` with `SIGNIN_D1_MAIN_READS: off`: all 113 q/min. In `shadow` and `compare`: 0 (the main
D1 stays the truth).

## 7. Support window

There is no effect on the 60-day client window. All changes are inside the account Worker. Routes,
request and response shapes, error codes and the Team API stay the same. `apps_d1_moved` is
internal: the routed handle retries it, and after the last try the route answers with its existing
`503` error. Desktop, web, mobile and watch clients of every version see the same API.

## 8. Tests

Local E2E only, under `apps/auth-api/scripts/`, as `billing-d1-dual-write-e2e.ts`: build the
Worker, run local workerd with local D1 databases (`DB`, `APPS_DB`, `SIGNIN_DB`), and count
statements per database with a probe module.

`apps-d1-dual-write-e2e.ts` (report `.openbot-build/apps-d1-dual-write/report.json`):

1. In each mode: create a site, upload files, activate, list, report and block; publish a skill and
   an agent, install them, list the catalog; create and open a template.
2. Owner transfer and host removal: the sites follow the new owner, or lose `server_id`, within
   one cron run, also when the first apply fails.
3. Profile rename: the catalog shows the new creator name after one cron run.
4. Backfill with more rows than `APPS_D1_BACKFILL_ROWS`, then `api:apps-d1:check` gives
   `same: true`.
5. Cutover in `write`: 0 apps statements on the main D1 after it; the main fence refuses a direct
   write.
6. Rollback from `write` with writes after the cutover: no row is lost.
7. `APPS_DB` down: in `read` the catalog answers from the main D1; in `write` the apps routes
   answer `503`, and sign-in, session tickets and host lists still work.
8. No main batch contains an apps statement (`apps_d1_mixed_batch` never fires).

`signin-d1-e2e.ts` (report `.openbot-build/signin-d1/report.json`):

1. A code sent in `compare` and verified in `write`, and the reverse.
2. Two Workers, one in `compare` and one in `write`, try to consume one code: only one gets a
   session.
3. `SIGNIN_DB` down in `write`: sign-in works through the main D1. Also with
   `SIGNIN_D1_MAIN_READS: off`: a code written to the main D1 by the fallback is found and verified
   after `SIGNIN_DB` reads work again.
4. Rate limit across the switch: the sum of both databases is used.
5. Statement counts per mode: 0 sign-in statements on the main D1 in `write` with main reads off.

Also run `scale-step-load-e2e.ts` with `--set APPS_D1_MODE=write --set SIGNIN_D1_MODE=write`, and
add the per-database counts to its report.

## 9. Projected main primary at 10x

`R` is the residual at today's users. About 92 q/min of it does not grow with users (G2 sweep 41,
G22 change feed 33 that is now one read per location, G10 cron read 16, sweep cursor 2). So
10x = 10 × (R − 92) + 92. **Not confirmed**: the fixed part comes from the code paths, not a
measurement.

| Stage | R (q/min, today) | 10x (q/min) | Against 11,500 |
| --- | ---: | ---: | --- |
| After all switches and cuts | 1,630-1,731 | 15,470-16,480 | 1.35-1.43 times |
| + `openbot-apps` (C1 + C2, −273) | 1,357-1,458 | 12,740-13,750 | over |
| + `openbot-signin` (C3, −113) | 1,244-1,345 | 11,610-12,620 | over by 1-10% |
| + C4 into `openbot-apps` (−180) | 1,064-1,165 | 9,810-10,820 | 6-15% under |

Add-backs that are not measured come on top of each line: B1 outbox batches, the B4 last-use copy
and B2 token directory misses (gap report, section 6). So:

- The two recommended splits are necessary but not enough alone. They bring the main primary to
  about 11.6-12.6k at 10x.
- To pass the gate with room, add C4 (step 3), or remove about 200 q/min more from the core set
  with a cache or an object. The largest core items left are the host list (G3 and G17, about 154),
  the Signal home reads and writes (about 138), and the session check that stays after B2 (G1 and
  G11, about 118).

## 10. Risks

| Risk | Effect | Control |
| --- | --- | --- |
| `SIGNIN_DB` fails in `write` | Email sign-in fails: user lockout | Fallback to the main D1 for writes and reads; E2E step 3 |
| Double use of one email code during a mixed-version deploy | Security | One truth row per code (`shadow = 1` rule); E2E step 2 |
| A main batch still has an apps statement when the mode is `write` | Every owner transfer or host removal fails | Code changes before `write`; `apps_d1_mixed_batch`; E2E step 8 |
| Fence closed during a cutover | Apps writes wait up to about 7 s; longer cutovers fail them (no change made) | As billing; do it at low traffic |
| Aggregate check reaches the D1 time limit on `site_upload_files` | Cutover fails safely and stays on the main D1 | Check in key ranges |
| Worker rollback past the split while the truth is `APPS_DB` | Sites and marketplace writes fail; no lockout | Runbook rule, as billing |
| Copy stages add main load | +100-150 q/min for some weeks | Short stages at today's users |
| Owner transfer apply is late | Up to 1 cron run (1 minute) in which the old owner still manages the sites of the transferred server | Developer decision (section 11) |
| Creator name is late | Catalog shows the old name until the next cron run | Display only |
| Manual user delete | Fails on the main D1 with `apps_d1_moved` after the cutover | Two-step delete in the runbook, as billing |
| C4 joins replaced by a summary | Wrong plan or member limits if the summary is old | Only after a measurement; own E2E |

The auth path (`authenticate`, session tickets, host credentials) reads no table of C1 or C2. So
`openbot-apps` cannot lock a user out.

## 11. Steps that need the developer's approval

Decided by the developer on 2026-12-05:

- Build both `openbot-apps` and `openbot-signin`, with each mode `off` in production. Each mode
  change in production is a gated switch: one at a time, after 2 clean days and passing E2Es.
- Accept that the sites of a transferred server follow the new owner up to 1 minute late.
- Accept up to 2 times the sign-in rate limit for one window while `SIGNIN_DB` is down.
- Decide between step 3 (C4) and more core work after the add-backs of B1, B2 and B4 are measured.

The databases exist since 2026-12-05, all in `EEUR` with read replication `disabled`:

| Database | ID |
| --- | --- |
| `openbot-apps` | `084f901a-e6e7-4070-9776-c868090ad97f` |
| `openbot-apps-test` | `540d5a0c-c609-420c-93ef-cdeabbe4ec9b` |
| `openbot-signin` | `734f8ec4-0ef5-40cb-878a-ec5e031638fb` |
| `openbot-signin-test` | `7702c75e-098e-4082-996a-e20f4e4ff90f` |

The steps below that are still open keep their approval rule.

1. Add the bindings of the new databases to `wrangler.jsonc`.
2. Merge and apply the additive main migration (capture gate, outbox, triggers, fence, profile
   trigger, `apps_host_changes`).
3. Each production mode change: `APPS_D1_MODE` `shadow` (starts the backfill), `compare`, `read`,
   `write` (cutover); `SIGNIN_D1_MODE` `shadow`, `compare`, `write`; `SIGNIN_D1_MAIN_READS` `off`.
4. Update the restore runbook (`docs/runbooks/truth-object-restore.md`) and the manual user delete
   steps for the two new databases before the first `write`.

## 12. Not confirmed

| Claim | Where I looked |
| --- | --- |
| Per-table residuals (section 2) | Own run of the gap report model over `peak-1204.txt`; SQL text is cut at about 150 characters, so groups are matched by the visible table names |
| Each D1 database has its own primary and limit | No Cloudflare document read in this run |
| Fixed part of 92 q/min | Code paths of the sweep, the change feed (`session-feed-shared.md`) and the auth event cron |
| Copy stage load of 100-150 q/min | Billing copy groups G30 and the outbox groups at the 12-04 peak |
| Size of `site_upload_files` | Not measured (no production query allowed) |
| No other caller joins the C1, C2 or C3 tables | `grep -w` per table in `apps/auth-api/src` and `scripts/`; multi-line SQL built at run time can hide a join |
| Add-backs of B1, B2 and B4 | Not measured (gap report, section 8) |
| The SCIM deactivation batch is the only statement that changes C3 rows with a subquery on another table | First `grep -w` missed it; NorbiAI found `company-sign-in.ts:666-671`. Search again for `email_login_challenges` and `auth_rate_limits` before the build |
