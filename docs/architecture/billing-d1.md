# Billing D1

Status: `compare` in production (`BILLING_D1_MODE`, sample 4, backfill 2000 rows). `off` in
`env.test` and `env.preview`. The main D1 (`openbot-auth`, binding `DB`) is the source of truth for
the billing tables in every mode in this document.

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

## Parts

| Part | File |
| --- | --- |
| Mode, sampled decision handle, display read handle | `apps/auth-api/src/server/billing-d1.ts` |
| Display reads with readiness and fallback | `apps/auth-api/src/server/billing-d1-reads.ts` |
| Copy engine (lease, backfill, drain, compare, `synced_at`) | `apps/auth-api/src/server/billing-d1-copy.ts` |
| Aggregate check SQL (row count, content length, sums) | `apps/auth-api/src/server/billing-d1-verify.ts` |
| Main capture triggers and outbox | `apps/auth-api/migrations/0093_billing_d1_capture.sql` |
| `synced_at` | `apps/auth-api/migrations-billing/0002_billing_d1_synced.sql` |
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

## Checks before a stage change

`bun run api:billing-d1:check` runs only read-only `SELECT` statements (the script refuses any other
statement). For each table it compares, on both databases, the row count, the total length of the
row JSON and the sums of the money columns. It also shows the main outbox, the capture gate, the
epoch, `synced_at`, the backfill state and the queued compares. It writes
`.openbot-build/billing-d1-check/report.json` and exits 1 on a difference. `settled` is true only
when the main outbox is empty.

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

## Write mode (next stage)

The write stage is a separate change. Its plan:

- Main migration: a fence (`billing_d1_capture.closed`, `bypass`) and `BEFORE` triggers that abort a
  billing write on the main D1 with `billing_d1_moved` while the fence is closed.
- Billing migration: `billing_d1_state.truth` (`main` or `billing`), the same fence on `BILLING_DB`,
  and a reverse outbox for a copy back to the main D1.
- The Worker reads the truth once per request. A write that gets `billing_d1_moved` runs again once
  on the new truth.
- Cutover under the copy lease: close the main fence, drain the outbox to empty, clear the queued
  compares, run the aggregate check, then set `truth = billing` and open the `BILLING_DB` fence in
  one batch. The main D1 stops the capture and keeps its fence closed.
- Rollback from write goes to read only: the reverse outbox copies the `BILLING_DB` writes back to
  the main D1, the `BILLING_DB` fence closes for the last drain, the aggregate check runs, and then
  `truth = main` and the main fence opens with the same epoch (no new backfill).
- With `truth = billing`, the cron never starts a new epoch and never wipes `BILLING_DB`.

## Main D1 load removed (estimate)

These numbers are estimates. They come from the production D1 statement counts of the credit reads
over 7 hours (about 211,000 personal balance reads and 131,000 server balance reads), and from the
E2E counts per request. They are not measured after a deploy.

| Mode | Main D1 queries/min removed | Main D1 rows written/day removed |
| --- | --- | --- |
| `compare` (now) | 0 | 0 |
| `read` | about 815 balance reads, plus the activity reads | 0: writes and the capture stay on the main D1 |
| `write` | all billing statements and the capture rows | all billing writes, plus about 1.4 to 3.5 million capture and copy rows |

In the E2E, one `GET /v1/me/credits` reads about 104 rows on the main D1 in `compare` and about 4
rows in `read`.
