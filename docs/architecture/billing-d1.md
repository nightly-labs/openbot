# Billing D1

Status: `write` in production since 2026-12-08 (`BILLING_D1_MODE`; `read` from 2026-12-06, sample 4, backfill 2000 rows). `off` in
`env.test` and `env.preview`. The main D1 (`openbot-auth`, binding `DB`) is the source of truth for
the billing tables in every mode except `write`. In `write`, `BILLING_DB` is the truth after the
cutover.

The account service moves the credit tables from the main D1 to a second database,
`openbot-billing` (binding `BILLING_DB`, migrations in `apps/auth-api/migrations-billing/`). The
move goes in stages. Each stage can go back to the stage before it.

## Tables

The 13 tables in `apps/auth-api/src/server/billing-d1-tables.ts` (`BILLING_D1_TABLES`):
`credit_media_models`, `credit_media_prices`, `credit_codes`, `credit_code_limits`,
`credit_code_redemptions`, `credit_purchases`, `credit_grants`, `credit_welcome_inboxes`,
`credit_holds`, `credit_ledger`, `credit_audit`, `credit_balance_snapshot_state` and
`credit_balance_snapshots`. `billing_webhook_events`, `billing_subscriptions`, `billing_customers`
and the other `billing_*` tables stay on the main D1.

## Modes

| `BILLING_D1_MODE` | Billing writes | Billing reads | Copy |
| --- | --- | --- | --- |
| `off` (default) | main | main | none; the cron closes the capture gate and deletes the outbox |
| `shadow` | main | main | main triggers fill `billing_d1_changes`; the `*/1` cron copies them |
| `compare` | main | main; 1 in `BILLING_D1_COMPARE_SAMPLE` reads is queued for a compare | as `shadow` |
| `read` | main | display reads from `BILLING_DB` when it is synced, else main | as `compare` |
| `write` | `BILLING_DB` after the cutover | `BILLING_DB` after the cutover, no fallback | before the cutover as `shadow`; after it, `BILLING_DB` triggers fill the reverse outbox and the main D1 gets no copy |

Each mode uses one database for a billing statement. No transaction, batch or join uses both
databases: the routed handle refuses a batch that mixes billing and main statements while the truth
is `BILLING_DB` (`billing_d1_mixed_batch`).

## Parts

| Part | File |
| --- | --- |
| Mode, sampled decision handle, display read handle | `apps/auth-api/src/server/billing-d1.ts` |
| Display reads with readiness and fallback | `apps/auth-api/src/server/billing-d1-reads.ts` |
| Copy engine (lease, backfill, drain, compare, `synced_at`) | `apps/auth-api/src/server/billing-d1-copy.ts` |
| Aggregate check SQL (row count, content length, sums) | `apps/auth-api/src/server/billing-d1-verify.ts` |
| Truth routing, `billing_d1_moved` retry | `apps/auth-api/src/server/billing-d1-route.ts` |
| Main capture triggers and outbox | `apps/auth-api/migrations/0093_billing_d1_capture.sql` |
| Main fence, audit triggers with the copy guard | `apps/auth-api/migrations/0101_billing_d1_fence.sql` |
| `synced_at` | `apps/auth-api/migrations-billing/0002_billing_d1_synced.sql` |
| Truth, fence, reverse outbox, audit triggers | `apps/auth-api/migrations-billing/0003_billing_d1_truth.sql` |
| Hold after a failed cutover or rollback | `apps/auth-api/migrations-billing/0004_billing_d1_hold.sql` |
| Check script | `apps/auth-api/scripts/billing-d1-check.ts` (`bun run api:billing-d1:check`) |
| E2E | `apps/auth-api/scripts/billing-d1-dual-write-e2e.ts` (`bun run test:billing-d1-dual-write`) |

## Read mode

Only display reads move. A display read shows a balance and does not decide a spend:

- `GET /v1/me/credits` (`CreditService.getState(userId, "replica")`): the personal wallet and the
  server balances.
- `GET /v1/me/credits/activity` (`CreditService.activity`).

All other reads stay on the main D1: each spend, hold, transfer, redeem, grant, Stripe webhook,
license check and owner-funded job reads the truth handle. A write response (`getState(userId)`
after a transfer or a redeem) also reads the main D1. The welcome grant in `getState` writes on the
main D1 and then reads it there.

`BILLING_DB` answers a display read only when both are true:

1. The backfill of the current epoch is `done` for all 13 tables.
2. `billing_d1_state.synced_at` is at most 3 minutes old. The copy cron writes it when a run ends
   with an empty outbox.

The Worker reads this state at most once in 5 seconds per isolate. A failed state read, or a failed
`BILLING_DB` read, sends the read to the main D1 and clears the cached state. A failure never
changes the answer: the E2E shows the same balance and activity from both databases, also with
`BILLING_DB` down.

A display read can be older than the newest write by the time to the next copy run (1 minute, at
most 3 minutes before the reads go back to the main D1). The write response itself is never old.

### Replica reads

`BILLING_D1_REPLICA_READS` (`off` in production, `env.test` and `env.preview`; `on` enables it)
sends the display reads to a D1 session of `BILLING_DB` (`first-unconstrained`), so the read
replicas of `openbot-billing` can answer them. A replica can be some seconds older than the
`BILLING_DB` primary, and the readiness state comes from the primary. When it is `off`, the display
reads go to the `BILLING_DB` primary. The readiness rules above apply in both cases. When a session read fails, the
main D1 answers and the cached state is cleared.

`withSession` on the display read handle still returns a main D1 session, so a caller with a
bookmark reads its own writes.

Turn it on only after the read stage has 2 clean days: set `"BILLING_D1_REPLICA_READS": "on"` in
the top-level `vars` and deploy. Rollback: set it to `off` and deploy. No data moves.

## Checks before a stage change

`bun run api:billing-d1:check` runs only read-only `SELECT` statements (the script refuses any other
statement). For each table it compares, on both databases, the row count, the total length of the
row JSON and the sums of the money columns. It also shows the truth, the fences, the main outbox, the
reverse outbox, the capture gate, the epoch, `synced_at`, the hold, the backfill state and the
queued compares. It writes `.openbot-build/billing-d1-check/report.json` and exits 1 on a difference.

- While the truth is the main D1, `settled` is true when the main outbox is empty.
- While the truth is `BILLING_DB`, the main D1 stays frozen, so the check does not compare the two
  databases and `same` is `null`. `settled` is true when the `BILLING_DB` fence is open, `reverse` is
  1, the main fence is closed, the main capture is off and the main outbox is empty.

```sh
bunx dotenvx run -f apps/auth-api/.env.production -fk <root>/.env.keys -- bun run api:billing-d1:check
bun run api:billing-d1:check --env test
bun run api:billing-d1:check --local --config apps/auth-api/dist/server/wrangler.json --persist-to <state>
```

Writes continue while the check runs, so `same: false` with `settled: false` can be a write that
the copy did not apply yet. Run it again after the next copy run.

## Runbook: compare to read

1. Read the compare counts: `SELECT * FROM billing_d1_compare_counts ORDER BY day DESC` on
   `BILLING_DB`. Continue only when `different` and `failed` are 0 for 7 days.
2. Run the check. Continue only with `same: true`.
3. Set `"BILLING_D1_MODE": "read"` in the top-level `vars` of `apps/auth-api/wrangler.jsonc` and
   deploy the Worker in the normal release.
4. Watch the Worker logs for `billing reads:` warnings and the `billing_d1_compare_counts` rows.

Rollback: set `"BILLING_D1_MODE": "compare"` and deploy, or roll back the Worker version. No data
moves: the main D1 is the truth in both modes, so the rollback loses nothing.

## Write mode

### Truth and fences

`billing_d1_state.truth` on `BILLING_DB` (`main` or `billing`) says which database has the billing
tables. Only the copy cron changes it, under the copy lease.

- Each database has a fence: `closed` and `bypass` (`billing_d1_capture` on the main D1,
  `billing_d1_state` on `BILLING_DB`). `BEFORE` triggers on the 13 tables abort a write with
  `billing_d1_moved` while `closed = 1` and `bypass = 0`. A copy batch sets `bypass = 1` first and
  `bypass = 0` last, so only the copy writes through a closed fence.
- The `credit_audit` triggers (0067) skip the rows that a copy writes (`bypass = 1`), so a copy makes
  no second audit row. 0003 adds the same triggers on `BILLING_DB`; they run only while the truth is
  `BILLING_DB`.
- A trigger on `BILLING_DB` refuses an epoch change while the truth is `BILLING_DB`. The cron never
  starts a new epoch and never wipes `BILLING_DB` in that state, also in an older Worker.
- While the truth is `BILLING_DB`, triggers on `BILLING_DB` write the key of each changed row to
  `billing_d1_reverse_changes`. The triggers use `DELETE` and then `INSERT`, not `INSERT OR REPLACE`:
  the conflict policy of an outer upsert replaces the policy in a trigger, and a second Stripe
  delivery then fails with a constraint error.

### Requests

In `read`, `compare` and `write`, the billing handle routes each billing statement to the truth. The
handle reads the truth once per request and keeps it per isolate. It keeps it for at most 60 seconds
when the cutover is complete: the mode is `write`, `truth = billing`, both fences are in their write
positions (`closed = 0`, `reverse = 1`), `hold` is not set and `updated_at <= synced_at`. It keeps it
for at most 2 seconds in all other phases: `shadow`, `compare`, `read`, `write` before the cutover, a
hold, and a rollback. Each cron lease sets `updated_at`, and only a `write` run sets `synced_at`
again, so a rollback run makes the state not complete at once. The isolate that changes the state
forgets its copy at once. A statement
that gets `billing_d1_moved` reads the truth again and runs again, up to 8 tries with backoff (100 ms
to 2 s, with jitter). It does not retry other errors. A batch runs on one database, so a retry runs
the full batch again. In `read` and `compare`, a failed truth read uses the main D1 only while the main
fence is open. While the main fence is closed (the truth is `BILLING_DB`, or a cutover runs), or when
the fence read also fails, the request fails: the frozen main D1 can answer a conditional write that
changes 0 rows with no `billing_d1_moved`. In `write`, a failed truth read fails the request: there is
no fallback.

### Cutover

The cron does the cutover in `write` mode when the capture is on, the backfill of the epoch is done
and the outbox is empty:

1. Close the main fence. A billing write on the main D1 now gets `billing_d1_moved` and waits.
2. Drain the main outbox to empty (at most 5 rounds), and clear the queued compares.
3. Run the aggregate check on both databases. On a difference or another failure, open the main
   fence again, write the failure to `billing_d1_capture.last_failure` and to
   `billing_d1_state.hold` on `BILLING_DB`, and stay on the main D1. The copy continues, but the cron
   does not close the main fence again while `hold` is set.
4. In one `BILLING_DB` batch: clear the reverse outbox, and set `truth = billing`, `closed = 0`,
   `reverse = 1`.
5. Stop the main capture. The main fence stays closed.

Each later cron run in `write` mode keeps the main fence closed and the capture off, and does no copy.

### Rollback from write

Rollback goes to `read` or `compare` only. `shadow` and `off` do not run the copy back.

The copy back does not lose data. The reverse outbox has the key of each row that changed on
`BILLING_DB` after the cutover, so the cron copies the full current rows back to the main D1:

1. Copy the reverse outbox to the main D1 with the main fence bypass, while `BILLING_DB` stays open.
   Each cron run copies for at most 20 seconds, in batches of 200 keys.
2. When the outbox is empty and `hold` is not set, wait until 60.5 seconds after the cron run got its
   lease. An isolate that still has the 60-second truth of `write` reads the truth again in this
   time, and then keeps it for only 2 seconds. Then copy the reverse outbox again, and stop the run
   if it is not empty.
3. Close the `BILLING_DB` fence. A billing write now waits.
4. Drain the reverse outbox to empty (at most 5 rounds), then run the aggregate check. On a
   difference, a remaining outbox or another failure, open the `BILLING_DB` fence again, write the
   failure to `billing_d1_state.hold`, and stay on `BILLING_DB`. The copy in step 1 continues, but
   the cron does not close the `BILLING_DB` fence again while `hold` is set.
5. Turn the main capture on with the same epoch and clear the main outbox. There is no new backfill:
   the two databases are the same.
6. In one `BILLING_DB` batch: clear the reverse outbox, and set `truth = main`, `reverse = 0`. Wait
   2.5 seconds, then open the main fence.

### Hold

A failed cutover or rollback writes `stage:failure` to `billing_d1_state.hold` on `BILLING_DB`, for
example `verify:cutover:credit_ledger`. While `hold` is set, the cron does not close a fence for a
cutover or a rollback, so a difference that stays does not make billing writes wait each minute.
Find and repair the cause with the check script, then clear the hold on `BILLING_DB`:

```sql
UPDATE billing_d1_state SET hold = NULL WHERE id = 1;
```

### Runbook: read to write

1. Run the check. Continue only with `same: true` and `settled: true`.
2. Set `"BILLING_D1_MODE": "write"` in the top-level `vars` of `apps/auth-api/wrangler.jsonc` and
   deploy the Worker in the normal release.
3. Watch `SELECT truth, closed, hold, synced_at FROM billing_d1_state` on `BILLING_DB`. The next cron
   run sets `truth = billing`. If it stays `main`, read `hold` there and `last_failure` in
   `billing_d1_capture` on the main D1, then see [Hold](#hold).
4. Run the check again. It shows `truth: billing`, `same: null` and `settled: true`.

Rollback: set `"BILLING_D1_MODE": "read"` and deploy. The next cron runs copy the writes back. The
run that closes the `BILLING_DB` fence first waits 60.5 seconds after its lease, so it takes at least
61 seconds. During this wait, a request in an isolate of the old `write` version can read the old
truth for up to 60 seconds. Its writes go to `BILLING_DB`, and the second copy before the fence
closes takes them to the main D1. Watch `truth` become `main`. If `hold` is set, see [Hold](#hold). Then run the check: it shows
`truth: main`, `same: true` and `settled: true`.

### Worker rollback

- Do not roll back the Worker to a version without this change while the truth is `BILLING_DB`. That
  version writes to the main D1, and the fence refuses each billing write. First go back to `read` and
  wait for `truth = main`.
- After a rollback from write, and before a Worker rollback to a version without this change, run on
  `BILLING_DB`: `UPDATE billing_d1_state SET closed = 0 WHERE id = 1 AND truth = 'main'`.
- The migrations are additive. A Worker without this change runs on them, because both fences are
  open while the truth is the main D1.

### Other writers after the cutover

Seeds, admin scripts and manual SQL on the billing tables go to `BILLING_DB` while the truth is
`BILLING_DB`. The main fence refuses them on the main D1.

A manual user delete needs two steps, because `BILLING_DB` has no foreign keys to `users`, and on the
main D1 `credit_*.user_id` has `ON DELETE CASCADE` and `actor_user_id` has `ON DELETE SET NULL`
(migrations 0064, 0067, 0072, 0079 and 0090). The cascade changes the fenced tables, so a plain user
delete on the main D1 fails with `billing_d1_moved`.

1. On `BILLING_DB`, do what the foreign keys do on the main D1. The reverse outbox records each
   change:

   ```sql
   DELETE FROM credit_purchases WHERE user_id = '<user>';
   DELETE FROM credit_code_redemptions WHERE user_id = '<user>';
   DELETE FROM credit_welcome_inboxes WHERE user_id = '<user>';
   DELETE FROM credit_balance_snapshots WHERE user_id = '<user>';
   DELETE FROM credit_audit WHERE user_id = '<user>';
   DELETE FROM credit_ledger WHERE user_id = '<user>';
   DELETE FROM credit_holds WHERE user_id = '<user>';
   DELETE FROM credit_grants WHERE user_id = '<user>';
   UPDATE credit_ledger SET actor_user_id = NULL WHERE actor_user_id = '<user>';
   UPDATE credit_holds SET actor_user_id = NULL WHERE actor_user_id = '<user>';
   UPDATE credit_audit SET actor_user_id = NULL WHERE actor_user_id = '<user>';
   ```

2. On the main D1, delete the user with the main fence bypass, in one command:

   ```sql
   UPDATE billing_d1_capture SET bypass = 1 WHERE id = 1;
   DELETE FROM users WHERE id = '<user>';
   UPDATE billing_d1_capture SET bypass = 0 WHERE id = 1;
   ```

   Then make sure that `SELECT bypass FROM billing_d1_capture WHERE id = 1` gives 0. While `bypass`
   is 1, the main fence does not refuse a billing write.
   Do the same for `apps_d1_capture` when the apps truth is also `APPS_DB`
   ([Apps D1](apps-d1.md#manual-user-delete-after-the-cutover)).

### Cost and risk

- The reverse outbox adds about 1 row written per billing row written on `BILLING_DB`. It keeps one
  row per changed billing row (a later change of the same row replaces it), so its size is at most the
  number of billing rows that changed since the cutover. The cron empties it only in a rollback.
- A rollback copies back each key in the reverse outbox. One batch of 200 keys sends 4 D1 calls. At
  30 to 100 ms for each call (an estimate, not measured in production), a cron run copies about
  10,000 to 33,000 keys in its 20 seconds, so about 14 to 48 million keys a day. With the write
  estimate below (1.4 to 3.5 million rows a day, of which many change the same keys), a rollback
  after some weeks in `write` takes some hours. Measure the outbox size before a rollback:
  `SELECT count(*) FROM billing_d1_reverse_changes` on `BILLING_DB`.
- The aggregate check reads all rows of the 13 tables on both databases. It can reach the D1 time
  limit when the tables grow. Then the cutover or the rollback fails safely and opens the fence again.
- While a fence is closed, a billing write waits up to about 7 seconds in its retries. A cutover or a
  rollback that takes longer fails those writes with `billing_d1_moved`. They change nothing, and the
  client can try again.

## Main D1 load removed (estimate)

These numbers are estimates. They come from the production D1 statement counts of the credit reads
over 7 hours (about 211,000 personal balance reads and 131,000 server balance reads), and from the
E2E counts per request. They are not measured after a deploy.

| Mode | Main D1 queries/min removed | Main D1 rows written/day removed |
| --- | --- | --- |
| `compare` | 0 | 0 |
| `read` (now) | about 815 balance reads, plus the activity reads | 0: writes and the capture stay on the main D1 |
| `write` | all billing statements and the capture rows (the truth read goes to `BILLING_DB`, at most once in 60 seconds per isolate after the cutover) | all billing writes, plus about 1.4 to 3.5 million capture and copy rows |

In the E2E, one `GET /v1/me/credits` reads about 104 rows on the main D1 in `compare` and about 4
rows in `read`. One transfer sends 12 statements and writes 28 rows on the main D1 in `off`, and 12
statements with 34 rows in `shadow`. In `write`, it sends 5 statements and writes 0 rows on the main
D1 (only the non-billing reads stay), and 7 statements with 32 rows on `BILLING_DB`. A `write` cron
run sends 0 billing and 0 copy statements to the main D1.

## Billing hot reads

Status: production sets `read` (`BILLING_OBJECT_MODE`, stage 4). Before that, `compare` from
2026-12-11, with `BILLING_OBJECT_COMPARE_SAMPLE` 1 (stage 3; 10 before, in stage 2). The first gate
for stage 4 (1 day of stage 3 after the stale mark, #30668) did not pass: the copy missed license
grants. The cause was the reverse triggers of `BILLING_DB`. D1 counts the rows that a trigger writes
in `meta.changes`, so the exact check of the grant insert skipped the wallet notice. #32409 fixed it
(live 2026-12-16 08:07Z). In the next 9 h, about 160,000 compares gave no new
`billing.compare.different`, and the switch merged on 2026-12-16. `off` in `env.preview`. `compare` in `env.test` (`BILLING_OBJECT_COMPARE_SAMPLE` 1). The billing truth does not move: the ledger stays in the
billing truth database (the main D1, or `BILLING_DB` in `write`). Only the personal wallet of
`GET /v1/me/credits` can come from a copy.

### Where each value lives

| Value | Place | Used for |
| --- | --- | --- |
| Ledger, grants, holds, purchases | billing truth D1 | each spend, hold, transfer, redeem, grant and webhook |
| Personal wallet: `balance_tenths`, `welcome_tenths`, `expiring_tenths`, `expiring_at`, `welcome_issued` | copy in the `AccountLive` object of the user (table `billing_copy`, 1 row) | display only (`getState(userId, "replica")`) |
| Copy time: `read_at` (time of the truth read), `stale_at` (stale mark) | same row | freshness |
| Locked currency, member roles, plan entitlements, activity | D1, as before | display and decisions |
| Server wallet list of `GET /v1/me/credits` | replica, and a 30 s Cache API entry with `SERVER_WALLET_CACHE` `on` ([server wallet cache](wallet-token-reads.md#server_wallet_cache)) | display only |
| Last answer for an outage | Cache API and an isolate memo (`truth-answers`, key `billing-wallet:<user>`), at most 60 s old | answer when the object does not answer |

A spend never reads the copy. The debit SQL checks the balance in the same statement that writes
the ledger (the B6 rule). The E2E proves it with a copy that is too high (the spend gets `409
credits_not_enough`) and a copy that is too low (the spend goes through).

### Modes

| `BILLING_OBJECT_MODE` | Answer | Object calls |
| --- | --- | --- |
| `off` (default) | D1, as before | none; the writer notice does nothing |
| `compare` | D1, as before | 1 in `BILLING_OBJECT_COMPARE_SAMPLE` reads compares the copy with a primary truth read, after the answer; writer notices keep the copy in step |
| `read` | the copy when it is valid; else 1 primary truth read, and the copy is filled again | each read; writer notices keep the copy in step |

The mode is `off` when the Worker has no `ACCOUNT_LIVE` binding.

### How the copy stays in step

- **Writer notice.** Each writer calls `billingWalletChanged(userId)` after its commit: transfer,
  redeem, purchase, payment reversal, hold, settle and sweep (`#trackSettled`), welcome grant,
  license grant, grant expiry and the credit move when a host is removed. The notice first marks
  the copy stale (`billingCopyStale`), so a read does not use the old wallet while the truth read
  is slow. When the mark fails, it counts `billing.stale.failed` at once. Then it reads the truth on
  the primary and sends the snapshot to the object (`billingCopySync`), which clears the mark. The notice runs in `waitUntil`, with at most 6 users at a time, so it never changes or
  delays the answer of the writer.
- **Versions.** Each snapshot has `readAt`, the time before the truth read. The object keeps a
  snapshot only when `readAt` is newer than the one it has. A snapshot with the same `readAt` and
  other values marks the copy stale, because the order is not known. A stale mark stays until a
  snapshot read after it arrives.
- **Same isolate.** The Worker isolate keeps the time of its last notice for each user (at most
  10,000 users). A copy that is not newer than that time is `changed`, and the read goes to the truth.
- **Age.** A copy older than 10 min (`BILLING_COPY_MAX_AGE_MS`) is `old`, and the read goes to the
  truth. A copy with an `expiring_at` in the past is `expired`. This bounds each missed notice to
  10 min of a wrong display.
- **Rows written.** A read writes 0 object rows. A sync with new values writes 1 row (the first one
  also creates the table, 2 more rows). A sync with the same values writes 0 rows, or 1 row when the
  stored `read_at` is older than 60 s. A writer notice writes 2 rows: the stale mark, then the sync
  that clears it. So each wallet write costs 2 object rows.

The notice is not critical state: the 10 min age limit and the next truth read repair a lost notice.
So it has no outbox and no retry.

### When the object does not answer

Each object call has a deadline (read 1 s, sync 2 s, stale mark 1 s). In `read`, when the object
call fails, the read answers the last cached answer when it is at most 60 s old
(`billing.read.cached`). Else it answers `503 credits_unavailable` and counts
`billing.read.unavailable` at once. It does not read D1 then. The truth reads for missing, stale,
old, changed or expired copies have a budget of 600 for each isolate in 60 s. Above the budget, the
read uses the cached answer or gets the 503 (`billing.read.budget`). So an object outage or a cold
start cannot send an unbounded number of reads to D1.

### Difference recheck

A writer syncs the copy after its commit, in `waitUntil`. A compare in another isolate can read the
truth before that sync arrives, and then sees a copy that looks valid but is earlier than the write.
So when the compare finds a difference, it waits 4 s (longer than the sync limit of 2 s plus the
stale mark limit of 1 s) and reads the copy again:

- `billing.compare.different.race`: the copy is now `stale` or `changed`, or its read time is later.
  A later write arrived in that time, so the difference was a write in flight. The compare does not
  sync; the writer did.
- `billing.compare.unchecked`: the second read failed, so the compare cannot tell a write in
  flight from a difference. The compare syncs the copy from the truth.
- `billing.compare.different` with `billing.diff.<field>`: no later write arrived. This is a write
  that did not send its notice, or a write whose stale mark failed (`billing.stale.failed`). Find
  the cause. The compare syncs the copy from the truth.

The wait is in `waitUntil` and does not delay the answer. A copy that only became `old` or
`expired` during the wait counts as `different`.

### Counters

In `session_truth_counters`. The rows that show a problem are written at once:
`billing.compare.different`, `billing.diff.<field>`, `billing.compare.unchecked`, `billing.compare.object_failed`,
`billing.read.unavailable` and `billing.stale.failed`. The other counts stay in the isolate and go
out with the `*/1` cron, or after 300 s (also 300 s with the counter sink object).

| Prefix | Values |
| --- | --- |
| `billing.compare.` | `same`, `different`, `different.race`, `unchecked`, `newer`, `missing`, `stale`, `old`, `changed`, `expired`, `truth_failed`, `object_failed` |
| `billing.diff.` | `balance_tenths`, `welcome_tenths`, `expiring_tenths`, `expiring_at`, `welcome_issued` |
| `billing.read.` | `object`, `missing`, `stale`, `old`, `changed`, `expired`, `budget`, `truth_failed`, `object_failed`, `cached`, `unavailable` |
| `billing.sync.` | `written`, `refreshed`, `confirmed`, `older`, `unsure` |

### Parts

| Part | File |
| --- | --- |
| Mode, compare, read with fallback, writer notice, counts | `apps/auth-api/src/server/billing-copy.ts` |
| Object table and versions | `apps/auth-api/src/server/billing-copy-store.ts` |
| Writer notice hook (no imports, so writers have no cycle) | `apps/auth-api/src/server/billing-copy-notice.ts` |
| E2E | `apps/auth-api/scripts/billing-object-e2e.ts` (`bun run test:billing-object`) |

### Stages

1. `off`. No object call.
2. `compare`, with sample 10 or more. Look at `billing.compare.*` for some days. Each
   `billing.compare.different` needs a cause. `billing.compare.different.race` is a write in flight
   and needs no cause. In `read`, the same window shows the value before the write for some
   milliseconds.
3. `compare` with sample 1 for one day.
4. `read`. Look at `billing.read.object` against the fallbacks, and at `billing.read.unavailable`.
5. To go back, set `off` (or `compare`) in `wrangler.jsonc` and merge. Deploys use `--keep-vars`,
   so change the value; do not remove the var. The copy rows stay in the objects and do no harm. The
   next switch to `read` checks their age.

### E2E results

From `.openbot-build/billing-object/report.json` (18 checks, all pass):

| Action | Wallet reads on D1 | Object rows written |
| --- | --- | --- |
| `off`: 2 reads | 3 | 0 |
| `compare`: first read (copy missing) | 2 | 3 (table and row) |
| `compare`: read, copy agrees | 2 | 0 |
| `compare`: read, copy differs (repaired) | 2 | 1 |
| `read`: 3 reads from a valid copy | 0 | 0 |
| `read`: transfer of 3 credits, copy below the truth | 2 | 2 (stale mark, then sync) |
| `read`: 2 reads after the debit | 0 or 1 (1 when a read comes before the sync) | 0 |
| `read`: read with a stale copy | 1 | 1 |
| `read`: read with a copy older than 10 min | 1 | 1 |
| `read`: 2 reads with the object down (cached answer, then 503) | 0 | 0 |
| `read`: read with the object down, answer older than 60 s (503) | 0 | 0 |

### Gaps before a switch to `read`

- Only the personal wallet moves. Server balances, the locked currency, member roles and limits, and
  plan entitlements still read D1 in each `GET /v1/me/credits`. The server wallet list can come from
  the [server wallet cache](wallet-token-reads.md#server_wallet_cache). Hosted plan and entitlement reads
  are not in the copy.
- Writers without a notice: admin scripts, D1 consoles, a restore, and a migration that changes
  credit rows. Their changes show after at most 10 min.
- A restore of the object storage can bring back an older copy. The 10 min age limit bounds it. A
  restore of the billing D1 needs the copies marked stale or a wait of 10 min.
- The `changed` memo is per isolate. Another isolate sees a debit only when the notice sync reaches
  the object. Between the commit and the sync (some milliseconds), another isolate can show the old
  balance.
- `readAt` uses the clock of the Worker isolate. Clock skew between isolates can order two snapshots
  in the wrong way. The age limit bounds it.
- In `compare`, a race between a writer and the compare can count a difference that is not a bug.
  Compare the count of `billing.compare.different` with the writes before a switch.
- Counts that wait in an isolate are lost when the isolate stops before the cron.
- The production cost (object calls per read, object CPU) is not measured. Measure it in `compare`
  before `read`.

## Restore

To restore the billing D1 to an earlier point in time, use
[truth-object-restore.md](../runbooks/truth-object-restore.md).
