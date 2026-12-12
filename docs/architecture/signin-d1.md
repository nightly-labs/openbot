# Sign-in D1

Status: `write` with `SIGNIN_D1_MAIN_READS: off` in production since 2026-12-08 (`shadow` from
2026-12-07, `compare` and `write` with main reads on from 2026-12-08), `off` in `env.preview` and
`env.test` (`SIGNIN_D1_MODE`). `SIGNIN_DB` rows with `shadow = 0` are the truth for new sign-in
codes and rate counts. The main D1 (`openbot-auth`, binding `DB`) is the fallback, and it is read
only after a `SIGNIN_DB` miss or failure.

The account service moves `email_login_challenges` and `auth_rate_limits` from the main D1 to a
second database, `openbot-signin` (binding `SIGNIN_DB`, migrations in
`apps/auth-api/migrations-signin/`). This is part C3 of the
[main D1 split plan](main-d1-split-plan.md#6-cutover-openbot-signin-signin_d1_mode). The rows live
15 minutes or less, so the move drains: no backfill, no outbox and no fence.

## Settings

| Var | Values | Default |
| --- | --- | --- |
| `SIGNIN_D1_MODE` | `off`, `shadow`, `compare`, `write` | `off` |
| `SIGNIN_D1_MAIN_READS` | `on`, `off` (only has an effect in `write`) | `on` |
| `SIGNIN_D1_COMPARE_SAMPLE` | 1 in N reads that `compare` compares with the shadow copy | `100` |

An unknown mode value is `off`. With `off`, the Worker makes no `SIGNIN_DB` call, also from the cron.

## Modes

| Mode | New codes and rate counts | Verify and consume | Rate limit count |
| --- | --- | --- | --- |
| `off` | main | main | main |
| `shadow` | main, plus a copy on `SIGNIN_DB` with `shadow = 1` in `waitUntil` | main | main |
| `compare` | as `shadow` | main; on a miss, `SIGNIN_DB` rows with `shadow = 0`; 1 in `SIGNIN_D1_COMPARE_SAMPLE` reads compared with the copy | main plus `SIGNIN_DB` `shadow = 0` |
| `write` | `SIGNIN_DB` with `shadow = 0`; main when the `SIGNIN_DB` write fails | `SIGNIN_DB` `shadow = 0` first, then main | `SIGNIN_DB` plus main for the same window |

`write` with `SIGNIN_D1_MAIN_READS: off` reads the main D1 only after a `SIGNIN_DB` miss or failure.
It does not read the main rate count.

## Rules

- One code has one truth row: a main row, or a `SIGNIN_DB` row with `shadow = 0`. A row with
  `shadow = 1` is never truth. Thus a Worker in `compare` and a Worker in `write` that run at the
  same time (a gradual deploy) cannot both consume one code.
- The conditional `UPDATE ... SET consumed_at` and `failed_attempts` run on the database of the
  truth row.
- Each `SIGNIN_DB` call has a limit of 1.5 s. After a timeout, the isolate sends no `SIGNIN_DB` call
  for 10 s. An error or a timeout falls back to the main D1 for reads and writes. Sign-in never fails
  because of `SIGNIN_DB`.
- While `SIGNIN_DB` is down, one rate-limit window can allow up to 2 times the limit, and the 60 s
  resend wait can miss a code that is on `SIGNIN_DB`. The developer accepted this.
- SCIM deactivation reads the email of the user on the main D1, consumes the open codes of that
  email on `SIGNIN_DB` (not in `off`), and then runs the main batch: it revokes the sessions, redeems
  the company codes and consumes the main codes. When the `SIGNIN_DB` step fails in `compare` or
  `write`, the main batch still runs, and the SCIM request fails with `500` before the
  `company_sign_in_users` update, so the identity provider sends it again. In `shadow` the step can
  fail with no effect, because `shadow` never reads `SIGNIN_DB`.

## Differences from the plan

1. After a `SIGNIN_DB` consume in `write`, the Worker consumes the main row with the same ID, if it
   is open (`#mainCopyIsSpent`). A create can time out on `SIGNIN_DB` but still be applied. The
   fallback then also writes the code to the main D1, and the code has two rows. The guard read
   makes sure that only one of them gives a session.
2. With `SIGNIN_D1_MAIN_READS: off`, a lookup that misses on `SIGNIN_DB` still reads the main D1. A
   code that the fallback wrote while `SIGNIN_DB` was down is found after recovery. This costs one
   primary key read per miss plus the guard read per sign-in. `write` with main reads off thus makes
   0 main writes on these tables, but not 0 main statements.
3. The counters stay in memory per isolate. The `*/1` cron adds them to `signin_d1_counts` on
   `SIGNIN_DB` (per day and name, kept 60 days).

## Statements

Every statement on the two tables, also SQL built at run time:

| File | Statements | Route |
| --- | --- | --- |
| `apps/auth-api/src/server/signin-d1.ts` | all challenge and rate statements on both databases | through `SigninStore` |
| `apps/auth-api/src/server/d1-auth-repository.ts` | latest, find, create, delivery, attempt, consume, rate | delegates to `SigninStore` |
| `apps/auth-api/src/server/auth-service.ts` | email start and verify rate limits | through the repository |
| `apps/auth-api/src/server/contact-message.ts` | contact form rate limit | through the repository |
| `apps/auth-api/src/server/company-sign-in.ts` | rate limit | through `SigninStore` |
| `apps/auth-api/src/server/company-sign-in.ts` | SCIM batch: `UPDATE email_login_challenges ... WHERE email = (SELECT email FROM users ...)` | main; `SigninStore.consumeUserChallenges` before it |
| `apps/auth-api/src/server/extension-sign-in.ts` | rate limit | through `SigninStore` |
| `apps/auth-api/src/server/auth-data-retention.ts` | `expiredBefore("challenges", "email_login_challenges", ...)` (table name built at run time) and the `auth_rate_limits` prune | main; `pruneSigninD1` uses the same prune on `SIGNIN_DB` |
| `apps/auth-api/src/server/account-live-object.ts` | none: its repository checks sessions only | mode `off` store |
| `apps/auth-api/migrations/0002_email_login_codes.sql`, `0015_email_challenge_delivery_state.sql` | main schema | unchanged |
| `apps/auth-api/migrations-signin/0001_signin_tables.sql` | `SIGNIN_DB` schema | new |

Test scripts that write to the main tables with mode `off`: `auth-retention-e2e.ts`,
`d1-write-cuts-e2e.ts`, `billing-object-e2e.ts`, `session-truth-shadow-e2e.ts`,
`activity-truth-e2e.ts` and `scripts/owner-transfer-e2e.ts`.

## Migrations

The production deploy job in `.github/workflows/ci.yml` applies `migrations-signin` to
`openbot-signin` ("Apply production sign-in D1 migrations"), after the billing D1 step.
`scripts/deploy-auth-api.ts` applies them to `openbot-signin-test` for `env.test` and
`env.preview`. The main D1 gets no new migration.

## Runbook

1. `shadow`. Check `signin_d1_counts` for `mirror.*` errors.
2. `compare`. Check that `compare.different` stays 0 and `compare.missing` stays small.
3. `write`, `SIGNIN_D1_MAIN_READS: on`. Wait 30 minutes (two rate windows).
4. `SIGNIN_D1_MAIN_READS: off`. Do this only after step 3: the main rate counts of the open window
   are not read in this state.
5. Rollback: set `compare`. New rows go to the main D1, and codes with `shadow = 0` on `SIGNIN_DB`
   stay valid until they expire. No data moves.

Deploy each change with `--keep-vars`.

## Tests

`bun run test:signin-d1` (`apps/auth-api/scripts/signin-d1-e2e.ts`) uses the Worker build of
`bun run api:build:check` and runs local workerd in each mode: `off`, `shadow`, `compare`, `write`, `write` with main reads off, and
the rollback to `compare`. A probe module counts statements per database and makes `SIGNIN_DB`
fail (error, hang, or a create that is applied but answers late). It also runs two Worker versions
on different modes against one state. The report is `.openbot-build/signin-d1/report.json`.
