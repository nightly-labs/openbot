# Truth object restore

This runbook restores one AccountLive object, one HostState object, the billing D1, the apps D1 or
the sign-in D1 to an earlier point in time. Item F4 of the 100x plan needs it before the session truth and host truth switches
(B1, B2).

- AccountLive: [account-live.md](../architecture/account-live.md), one object for each user ID.
- HostState: [host-state-durable-object.md](../architecture/host-state-durable-object.md), one object
  for each host ID.
- Billing D1: [billing-d1.md](../architecture/billing-d1.md), database `openbot-billing`.
- Apps D1: [apps-d1.md](../architecture/apps-d1.md), database `openbot-apps`.
- Sign-in D1: [signin-d1.md](../architecture/signin-d1.md), database `openbot-signin`.

## When to restore

Restore only when the data in one object or in one of these D1 databases is wrong and a normal repair cannot
fix it. Examples:

- A bad deploy or a bad migration wrote wrong rows into one object.
- A script deleted or changed billing rows by mistake.
- A script or a cutover wrote wrong apps rows (sites, marketplace, agent templates) while the apps D1
  is the truth.

Do not restore to fix a client display problem, a stale cache or one wrong field that a normal write
can fix. While D1 is the write truth for sessions and hosts, a sync from D1 is safer than a restore.
Use the [repair steps](#repair-after-an-object-restore) first.

A restore is per object or per database. It does not restore other objects or the other D1
databases.

## Limits

| Item | Durable Object (SQLite) | D1 Time Travel |
| --- | --- | --- |
| Window | 30 days | 30 days on Workers Paid, 7 days on Free |
| API | `ctx.storage` in the object only | `wrangler d1 time-travel` |
| Undo | The restore returns an undo bookmark | The restore returns `previous_bookmark` |
| Restore by time | Approximate. The time index trails writes by up to about 1 minute | Approximate. The time index trails writes by up to about 1 minute, and a restore is not in it until the next write |
| Local dev | Not supported | Not supported |
| Scope | One object | The full database |

Use bookmarks, not times, when you can. Record a bookmark before each risky change. A restore by time
can land up to about 1 minute before the time that you give.

- **Object.** For a time before the first entry in the time index of the object, `inspect` and
  `restore` with `at` return `400 invalid_time` and do not change the object. For a new object, the
  first entry comes about 1 minute after its first write. Then no time gives the states before it:
  use the bookmarks from `inspect`.
- **D1.** After a restore, a time after the restore gives a bookmark of the earlier lineage until the
  next write. In the drill, the times 12:10 to 15:20 gave a state that was never live at those times
  (a row that a restore at 12:05 had removed). Do not restore to a time between a restore and the next
  write. Before a restore by time, compare the bookmark of `--timestamp` with the bookmarks that you
  recorded.

## Object restore route

The route `POST /v2/admin/truth-objects` on the main Worker calls the object. The object code is in
`apps/auth-api/src/server/object-restore-point.ts`, and the route is in
`apps/auth-api/src/routes/v2/admin/truth-objects.ts`.

- The var `TRUTH_OBJECT_RESTORE` turns the route on. It is `off` in production and preview, and `on`
  in `env.test`. When it is not `on`, the route returns `404`.
- The route uses `requireOperationsAdmin`: the bearer token `SITE_OPERATIONS_ADMIN_TOKEN`, and the
  Cloudflare Access JWT when `CF_ACCESS_TEAM_DOMAIN` and `CF_ACCESS_ADMIN_AUD` are set. Production
  Access covers `api.openbot.run/v2/admin/*`.

Request body:

| Field | Value |
| --- | --- |
| `object` | `account-live` or `host-state` |
| `name` | The user ID (`account-live`) or the host ID (`host-state`) |
| `action` | `inspect` or `restore` |
| `at` | Optional. An ISO time in the last 30 days |
| `bookmark` | Optional. A bookmark from an earlier `inspect` or `restore` |

`inspect` returns `bookmark` and `state`. Without `at`, the bookmark is the current bookmark. With
`at`, it is the bookmark for that time. The state is the current state of the object: the row count
of each table (`tables`), a SHA-256 digest of the rows of each table (`tableDigests`), a SHA-256
digest of all rows (`digest`), and the alarm time. `inspect` does not write.

`restore` returns `target`, `undo`, `before` and `after`. It uses `bookmark` when you give it, and
else the bookmark for `at`. Then it sets the restore bookmark, restarts the object, and reads the
state again.

| Status | Code | Meaning |
| --- | --- | --- |
| 400 | `invalid_request` | The body does not match the table above |
| 400 | `invalid_time` | `at` is not valid, is in the future, is older than 30 days, or is before the first entry in the time index of the object, or `restore` has no `at` and no `bookmark` |
| 401 | `unauthorized` | The admin token or the Access JWT is not correct |
| 404 | `not_found` | `TRUTH_OBJECT_RESTORE` is not `on` |
| 502 | `object_call_failed` | The object call failed |
| 503 | `object_unavailable` | The namespace is not bound |

## Restore one object

On the test Worker, use `https://openbot-auth-api-test.internal9671.workers.dev` in place of
`https://api.openbot.run`. `TRUTH_OBJECT_RESTORE` is `on` there, so skip steps 2 and 10. The test
Worker has no `SITE_OPERATIONS_ADMIN_TOKEN` and no Access policy, and `HOST_STATE_MODE` is `off`, so a
HostState gets no writes. [Repeat the drill](#repeat-the-drill) does these settings for you.

1. Get a decision from the developer. A production restore loses data.
2. Open a PR that sets `TRUTH_OBJECT_RESTORE` to `on` in the top-level `vars` of
   `apps/auth-api/wrangler.jsonc`, and deploy it. Risk: low. The route stays behind the admin token
   and Access.
3. Make sure that the production Worker has `SITE_OPERATIONS_ADMIN_TOKEN`. Not confirmed: the token
   is not in `.env.production` or `.env.dev`, and the drill did not read production secrets. If it is
   not set, set a new random value with `wrangler secret put SITE_OPERATIONS_ADMIN_TOKEN` through the
   Dotenvx command in [AGENTS.md](../../AGENTS.md#account-service-environment-settings).
4. Inspect the object now and keep the result. This is your undo point.

   ```sh
   curl -sS -X POST https://api.openbot.run/v2/admin/truth-objects \
     -H "Authorization: Bearer $ADMIN_TOKEN" \
     -H "CF-Access-Client-Id: $ACCESS_CLIENT_ID" \
     -H "CF-Access-Client-Secret: $ACCESS_CLIENT_SECRET" \
     -H "Content-Type: application/json" \
     --data '{"object":"account-live","name":"<user id>","action":"inspect"}'
   ```

   The `CF-Access-Client-*` headers are an Access service token. Not confirmed: the drill ran on the
   test Worker, which has no Access policy. A browser session through Access also works.
5. Find the target. Inspect with `at` for some times before the problem. Pick the bookmark of the
   last good state. Risk: none, `inspect` does not write.
6. Restore with `"action":"restore","bookmark":"<target>"`. Keep `undo` from the result. Risk: high.
   All writes after the target are lost. The restart closes all sockets of the object, and clients
   connect again.
7. Check the result. `after` must have the table counts and the digest that you expect. If you
   restored to a bookmark that you inspected before, the digest must be the same as that inspect.
   A restore with `at` gives the bookmark in `target`. Compare it with the bookmarks that you
   inspected.
8. If the result is wrong, restore with `"bookmark":"<undo>"`. The digest must then be the same as
   the digest of step 4.
9. Do the [repair steps](#repair-after-an-object-restore).
10. Open a PR that sets `TRUTH_OBJECT_RESTORE` back to `off`, and deploy it.

### Repair after an object restore

While D1 is the write truth, sync the object from D1 after the restore. Otherwise the object can keep
old data. For example, a session that was revoked after the target can be valid in the object again.

The commands use the main D1 `openbot-auth`. Run them through the Dotenvx command with
`wrangler d1 execute openbot-auth --remote --command "<sql>"`.

AccountLive and the session truth of one user:

```sql
INSERT INTO auth_session_changes (kind, subject_id, changed_at)
VALUES ('user', '<user id>', unixepoch() * 1000);
```

Write the change row directly. An update that keeps the same values adds no row, because the
trigger `auth_session_changes_user_update` (migration 0083) runs only when a value changes. The
`*/1 * * * *` cron reads the row and syncs the user from D1. After a restore, the `read_at` of the object is older, so the new
sync applies.

HostState and the host truth of one host:

```sql
INSERT INTO remote_auth_events (event_id, payload, created_at, attempts, next_attempt_at, pending_targets)
VALUES
  (lower(hex(randomblob(16))), json_object('type', 'host-truth-sync', 'hostId', '<host id>'),
   unixepoch() * 1000, 0, unixepoch() * 1000, '["host-truth:"]'),
  (lower(hex(randomblob(16))), json_object('type', 'host-state-invalidate', 'hostId', '<host id>'),
   unixepoch() * 1000, 0, unixepoch() * 1000, '["host-state:"]');
```

The rows have the same form as the rows of `host-truth.ts` and `remote-control-plane.ts`. The `*/1 * * * *` cron syncs the host truth and clears the HostState copy. A HostState restore can
bring back old `host_copy` rows with their old `checked_at`. They stay fresh for up to 10 minutes
unless the invalidate clears them.

Since PR #24073, the test Worker has the production crons (`*/5 * * * *` and `*/1 * * * *`), so the
test Worker also delivers these rows. Not confirmed: the drill did not test the repair rows. To clear
one HostState copy on the test Worker, set `HOST_STATE_MODE` to `write` and call
`DELETE /v2/remote/hosts/<host id>/logo` as the owner of a host with no logo.

## Restore the billing D1

Run the commands from `apps/auth-api` through the Dotenvx command in
[AGENTS.md](../../AGENTS.md#account-service-environment-settings). Production is `openbot-billing`.
Test is `openbot-billing-test`, which the preview environment also uses.

1. Get a decision from the developer. Read `BILLING_D1_MODE` and the state in
   [billing-d1.md](../architecture/billing-d1.md). In `compare` or `shadow` mode, the main D1 is the
   truth, and the copy engine copies to the billing D1 again. In `write` mode, the billing D1 is the
   truth, and a restore loses all billing writes after the target.
2. Record the current bookmark. This is your undo point.

   ```sh
   wrangler d1 time-travel info openbot-billing --json
   ```

   For the test database, use `openbot-billing-test`. Wrangler finds it by name, without `--env test`
   (wrangler 4.152.0).

3. Find the target. Use a bookmark that you recorded before the problem when you have one. Else use
   `wrangler d1 time-travel info openbot-billing --timestamp=<ISO time> --json`. Risk: none. Read
   [Limits](#limits) first: the time index trails writes, and it does not show a restore until the
   next write.
4. Restore. Risk: high. The restore cancels queries in progress and deletes all writes after the
   target. Wrangler does not ask for a confirmation when no terminal is attached.

   ```sh
   wrangler d1 time-travel restore openbot-billing --bookmark=<target> --json
   ```

   Keep `previous_bookmark` from the result.
5. Check the result with `bun run api:billing-d1:check` from the repository root, through the
   Dotenvx command (`--env test` for the test database). It compares the main D1 and the billing D1
   and writes `.openbot-build/billing-d1-check/report.json`. Also count the rows that you expect.
   On the test databases, the check fails with `same: false` also before a restore:
   `BILLING_D1_MODE` is `off` on the test Worker, and the test billing D1 has 3749 load-test rows in
   `credit_ledger` and `credit_grants` that the test main D1 does not have. On test, compare the row
   counts from before and after the restore instead.
6. If the result is wrong, restore with `--bookmark=<previous_bookmark>`.

## Restore the apps D1

Use the steps of [Restore the billing D1](#restore-the-billing-d1) with these changes. Production
is `openbot-apps`. Test is `openbot-apps-test`, which the preview environment also uses.

1. Read `APPS_D1_MODE` and the truth in [apps-d1.md](../architecture/apps-d1.md). In `shadow`,
   `compare` or `read` mode, the main D1 is the truth. Do not restore: the apps D1 is a copy. In
   `write` mode after the cutover, the apps D1 is the truth, and a restore loses all apps writes
   after the target: new sites, deployments, uploads, skill and agent publishes, installs and
   templates. The site files in the `SITES` bucket and the bundles in the `SKILLS` bucket are not
   restored. Rows that point to files written after the target are lost, but the files stay.
2. Record the bookmark with `wrangler d1 time-travel info openbot-apps --json`.
3. Restore with `wrangler d1 time-travel restore openbot-apps --bookmark=<target> --json`. Keep
   `previous_bookmark`. The restore also restores `apps_d1_state` and the reverse outbox, so the
   truth and the outbox stay consistent with the rows.
4. Check with `bun run api:apps-d1:check` from the repository root, through the Dotenvx command. In
   `write` mode the main D1 does not get apps writes after the cutover, so `same: false` is expected;
   compare the row counts that you expect instead. The check scans each apps table on both
   databases, so run it only once for the restore.
5. If the result is wrong, restore with `--bookmark=<previous_bookmark>`.

## Restore the sign-in D1

Production is `openbot-signin`. Test is `openbot-signin-test`.

The sign-in D1 holds short-lived rows: email sign-in codes and rate-limit windows. Do not restore it
to fix a sign-in problem. A user who cannot use a code asks for a new one, and a rate-limit window
ends by itself. A restore deletes the codes that were sent after the target, so those users must ask
for a new code. If a restore is still necessary, use the steps of
[Restore the billing D1](#restore-the-billing-d1) with `openbot-signin`. There is no check
script for the sign-in D1; count the rows that you expect.

## Repeat the drill

`bun run api:truth-restore-drill` (`apps/auth-api/scripts/truth-restore-drill.ts`) runs the full
drill on the test stack. Run it from the repository root through the Dotenvx command in
[AGENTS.md](../../AGENTS.md#account-service-environment-settings). It takes about 13 minutes.

1. It refuses to run unless `openbot-auth-api-test` binds `openbot-auth-test` and
   `openbot-billing-test`, `TRUTH_OBJECT_RESTORE` is `on`, `BILLING_D1_MODE` is `off`, and no
   `SITE_OPERATIONS_ADMIN_TOKEN` is set (another drill can be running).
2. It adds a drill user, a session, a host and an owner membership to `openbot-auth-test`, sets a
   random `SITE_OPERATIONS_ADMIN_TOKEN`, and sets `HOST_STATE_MODE` to `write`.
3. For one AccountLive and one HostState: it inspects S0, writes S1, and makes sure that `inspect`
   and `restore` with a time 29 days ago return `400 invalid_time` and do not change the object. Then
   it writes S2 and S3, restores by time to S2, by bookmark to S1, and to the first undo (the state
   just before the restore by time), and writes again. Each digest must match.
   Other features also write to the drill objects (see [Background writes](#background-writes)). So
   it records S0, S1, S2 and S3 only when the bookmark stayed the same for 70 s. The restore by time
   uses a time in the stable time of S2 (its middle, its end or 1 s ago) that the time index gives as
   the S2 bookmark. The report shows each later bookmark move
   (`movesAfterFirstChange`) and the tables that changed.
4. For `openbot-billing-test`: it records B0, makes a drill table with step 1 (B1), writes step 2,
   restores by time to B1, restores the `previous_bookmark`, and restores B0. It restores B0 only
   when no other write came after the drill; else it drops the drill table. D1 can move the frame
   of the bookmark with no data change. Thus for a time after B1, the time index can give a bookmark
   of the B1 lineage with a later frame. The drill accepts that bookmark, and makes sure that the
   restore by time gives only step 1.
5. It removes the drill user, the drill table and the token, and sets `HOST_STATE_MODE` back.

It writes each step, its result and its time to `.openbot-build/truth-restore-drill/report.json`. The
AccountLive and HostState objects of the drill user and host stay, with only drill data. Do not run it
while a load test or another script changes the test Worker settings.

### Background writes

Since #24151, `ACTIVITY_TRUTH_MODE=object` turns on the session truth sync of the AccountLive
objects, also when `SESSION_TRUTH_MODE` is `off` (`truthNamespace` in `session-truth.ts`). The test
Worker has this setting. Each sync writes the `truth_profile` row again with a new read time, so the
bookmark and the digest change with no drill write. In the drill of 2026-12-05 16:33, each
`PATCH /v1/me/profile` gave three object writes:

| After the write | Table | Source |
| --- | --- | --- |
| Less than 5 s | `truth_profile` (and `truth_sessions` on the first write) | Session truth sync after the profile change |
| About 5 s | `live_state` | AccountLive change notice |
| 30 to 45 s | `truth_profile` | The `*/1 * * * *` cron syncs the users in `auth_session_changes` |

The first and third sources are from the code, not confirmed one by one: the report shows only the
table, the time and the bookmark. The objects had no `billing_copy` and no `truth_activity` table, so
the billing copy (#24203) and the activity copy did not write. HostState got no background writes.

Before the fix, the drill recorded each state at the first digest change. A later write then moved
the object: the undo restore did not give S3, or the time index never gave S2 for the time
`now - 1 s`. In production, an operator who restores an AccountLive object must also expect these
writes: inspect again until the bookmark stays the same before you record a state.

## Drill record

The first drill ran on 2026-12-05 on the test stack only: Worker `openbot-auth-api-test`, objects Worker
`openbot-auth-api-test-objects`, D1 `openbot-auth-test` and `openbot-billing-test`. It did not touch
production. All times are UTC.

Setup:

- 11:54:19 to 11:56:52: test deploy with `TRUTH_OBJECT_RESTORE=on` and, for the drill only,
  `HOST_STATE_MODE=write`. Objects version `773df380-4894-40c3-9b4d-b88807124c39`, main version
  `a2605bb2-c41a-40c6-ad0c-c262dbc49b51`.
- A random `SITE_OPERATIONS_ADMIN_TOKEN` was set on the test Worker. A request with no token got
  `401`.

### AccountLive, user `stripe-e2e-boat`

The writes were `PATCH /v1/me/profile` with a drill session.

| Time | Step | Bookmark | Digest |
| --- | --- | --- | --- |
| 11:58:14 | Inspect S0 | `00000024-00000000-…` | `e7fde894…` |
| 11:58:24 | Inspect S1 after write 1 | `00000024-00000002-00005138-03c34bc7…` | `bea00551…` |
| 11:58:50 | Inspect S2 after write 2 | `00000024-00000004-00005138-d4a9bfbc…` | `c919202c…` |
| 11:58:56 | Restore with `at` 11:58:35 | Target `00000023-00000008-…`, undo `00000024-ffffffff-00005138-3cbeb72b…` | `e7fde894…` (S0) |
| 11:59:07 | Restore to S1 bookmark | Undo `00000025-ffffffff-…` | `bea00551…` (S1) |
| 11:59:11 | Restore to the first undo | Undo `00000026-ffffffff-…` | `c919202c…` (S2) |

Each table count was `{"live_state":1}`. A profile write after the restores worked.

The restore with `at` 11:58:35 landed on S0, not S1. The times 11:58:20 to 11:58:50 all returned
the S0 bookmark, and 11:58:58 to 11:59:40 returned the S2 bookmark. No time returned S1.

### HostState, host `ba3ab51f-d61a-462e-962b-f743d548e901`

The writes were `DELETE /v2/remote/hosts/<host id>/logo` by the owner. The host has no logo, so each
call only clears the HostState copy.

| Time | Step | Bookmark | Tables | Digest |
| --- | --- | --- | --- | --- |
| 11:59:39 | Inspect H0 | `00000001-00000002-00005138-4ccf14c4…` | `host_presence:0` | `a0cf9f40…` |
| 12:02:45 | Inspect H1 after write 1 | `00000001-00000004-00005138-21d1d7c6…` | `host_copy:0, host_presence:0, host_state:1` | `800973d3…` |
| 12:03:24 | Inspect H2 after write 2 | `00000001-00000006-…` | same as H1 | `7a818d8e…` |
| 12:03:31 | Restore with `at` 12:00:30 | Target H0, undo `00000001-ffffffff-00005138-febde067…` | `host_presence:0` | `a0cf9f40…` (H0) |
| 12:03:32 | Restore to H1 bookmark | Undo `00000002-ffffffff-…` | same as H1 | `800973d3…` (H1) |
| 12:03:49 | Restore to the first undo | Undo `00000003-ffffffff-…` | same as H2 | `7a818d8e…` (H2) |

The times 12:02:50 to 12:03:30 returned the H0 bookmark, but write 1 was at 12:02:45. The time
12:04:00 returned the H2 bookmark.

### Billing D1, `openbot-billing-test`

Baseline: `credit_ledger` 3749 rows, `credit_grants` 3749 rows, `d1_migrations` 4
rows.

| Time | Step | Result |
| --- | --- | --- |
| 12:04:31 | Bookmark B0 | `00000008-00000002-00005138-5417e81d…` |
| 12:04:42 | Make table `f4_restore_drill`, insert step 1 | B1 `00000008-00000004-00005138-046c9bef…` |
| 12:05:01 | Insert step 2 | `00000008-00000008-…` |
| 12:05:18 | Restore `--bookmark` B1 | Only step 1. `previous_bookmark` `00000008-ffffffff-00005138-adb95e57…` |
| 12:05:28 | Restore the `previous_bookmark` | Steps 1 and 2. `previous_bookmark` `00000009-ffffffff-…` |
| 12:05:33 | Restore `--timestamp` 12:04:35 | Exactly B0. The table is gone, and the counts are 3749, 3749 and 4 again. `previous_bookmark` `0000000a-ffffffff-…` |

### Cleanup

- The test user name was set back, and the drill session was revoked.
- 12:06:26 to 12:08:56: test deploy with `HOST_STATE_MODE=off` again. Objects version
  `ad1d294f-a518-4455-a2eb-da8ed426da3a`, main version `b33f4e1b-3bd0-4241-a50c-7feee883b3ae`.
- The test `SITE_OPERATIONS_ADMIN_TOKEN` was deleted. The route then returned `401` for the old
  token. For the next drill, set a new token.

### Findings

- Object restore by bookmark and undo worked on both object types. The digests matched each time.
- Object restore by time is approximate. It landed 10 to 40 s or more before the write. Inspect with
  `at` first, and restore by bookmark.
- D1 Time Travel by timestamp landed on B0 in this drill. The second drill showed that this is not
  always so (see below).
- At that time, the test Worker had the cron `* * * * *`, so the repair rows were not delivered
  there. PR #24073 gave it the production crons.

### Second drill, 2026-12-05 15:15 to 15:29

A manual run of the steps above, then `bun run api:truth-restore-drill`. Test stack only. The
restore times are the times of the route call or the D1 API call.

| Part | Data checked | Restores | Restore time | Result |
| --- | --- | --- | --- | --- |
| AccountLive, drill user | Table counts and SHA-256 digest of S1, S2, S3 after `PATCH /v1/me/profile` | By time to S2, by bookmark to S1, undo to S3 | 0.7 to 2.0 s | Pass |
| HostState, drill host | Table counts and digest of S1, S2, S3 after `DELETE /v2/remote/hosts/<id>/logo` | By time to S2, by bookmark to S1, undo to S3 | 0.7 to 1.2 s | Pass |
| Billing D1, `openbot-billing-test` | Drill table rows, and the counts of `credit_ledger` (3749), `credit_grants` (3749) and `d1_migrations` (4) | By time to B1, `previous_bookmark`, back to B0 | 2.5 to 2.8 s (API), 3.1 to 3.4 s (wrangler) | Pass |

Findings:

- On a new AccountLive object, `inspect` with `at` returned `502 object_call_failed` for all times
  before 15:16:05. Its writes were at 15:15:08 and 15:15:37.
- The time index caught up with the last write after 38 s (AccountLive), 52 s (HostState) and 52 s
  (billing D1). The poll step was 5 s.
- `wrangler d1 time-travel info openbot-billing-test --timestamp` gave `00000009-00000002-…` for
  12:10 to 15:20:30. A test restore to it showed the drill table with step 1 from 12:04:42, which the
  restore to B0 at 12:05:33 had removed. Directly after a restore, the bookmark for the current time
  was also of the earlier lineage.
- A write to an object after the restores worked.

### Third drill, 2026-12-05 16:33 to 17:17

`bun run api:truth-restore-drill` three times on the test stack, with the wait for an idle object
(test version `43e9325a-d0ec-4781-81b6-0b8989ea1494`). The first run used an earlier time index step
that tried only the middle of the S2 time. For the new HostState object, the time index did not give
S2 for that time in 4 minutes. The step now also tries the end of the S2 time and 1 s ago.

| Run | AccountLive | HostState | Billing D1 | Restore time |
| --- | --- | --- | --- | --- |
| 16:33 to 16:49 | Pass | Fail: time index step | Not run | 0.7 to 1.4 s |
| 16:49 to 17:03 | Pass | Pass | Pass | 0.7 to 1.9 s (objects), 2.8 to 3.0 s (D1) |
| 17:03 to 17:17 | Pass | Pass | Pass | 0.7 to 1.4 s (objects), 2.4 to 2.8 s (D1) |

In each AccountLive write step, the object moved again after the first change: `live_state`, then
`truth_profile` (see [Background writes](#background-writes)). In each run, the first undo gave the
state before the restore by time, and that state was S3.

### Fourth drill, 2026-12-10 09:11 to 09:28

`bun run api:truth-restore-drill` once on the test stack, before the B1 and B2 truth switches. The
test Worker already had `TRUTH_OBJECT_RESTORE=on`, so no test deploy was necessary.

| Part | Result | Restore time |
| --- | --- | --- |
| AccountLive | Pass | 0.6 to 1.3 s |
| HostState | Pass | 0.8 to 1.3 s |
| Billing D1 | Fail: time index step, then the restore by time | 2.7 to 16.7 s |

- B1 had the bookmark `0000056c-00000004-…`. For 4 minutes, the time 1 s ago gave
  `0000056c-00000006-…`, never B1. The drill made no write between B1 and step 2. Thus the restore by
  time used the current time and failed. The restore of the `previous_bookmark` and the restore to
  B0 passed, and the cleanup passed.
- After the drill, a restore of `openbot-billing-test` to `0000056c-00000006-…` gave the drill table
  with only step 1, and the counts 3749, 3749 and 4. Thus that bookmark had the B1 data: D1 moved the
  frame with no data change. The drill table was then dropped. The counts stayed 3749, 3749 and 4.
- After the restores, the time index gave the earlier lineage `000003dc-…` for 09:24:09 to 09:25:00,
  and `0000056c-00000008-…` (the data before the restore to B0) for 09:28:45 to 09:29:20.
- The drill now accepts, for the billing D1, a bookmark of the B1 lineage with a frame that is the
  same as or after the B1 frame. The restore by time must still give only step 1.

Result: the object restore passed for the B1 and B2 truth switches. D1 Time Travel by time gave the
B1 data, but not the B1 bookmark.

A second run with the fix (09:33 to 09:46) passed all object and billing D1 steps. For the time 1 s
ago, the time index again gave the frame after B1 (`00000573-00000006-…`), and the restore by time to
it gave only step 1. The cleanup step failed with "The HOST_STATE_MODE change did not apply
cleanly", but the test Worker had no `SITE_OPERATIONS_ADMIN_TOKEN` and `HOST_STATE_MODE` was `off`
again, and the test databases had no drill user, host or table. The secret delete came just before
the settings change, so the two settings reads had a different binding count. The check now ignores
`SITE_OPERATIONS_ADMIN_TOKEN` when it compares the counts.
