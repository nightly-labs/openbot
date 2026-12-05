# Truth object restore

This runbook restores one AccountLive object, one HostState object, or the billing D1 to an earlier
point in time. Item F4 of the 100x plan needs it before the session truth and host truth switches
(B1, B2).

- AccountLive: [account-live.md](../architecture/account-live.md), one object for each user ID.
- HostState: [host-state-durable-object.md](../architecture/host-state-durable-object.md), one object
  for each host ID.
- Billing D1: [billing-d1.md](../architecture/billing-d1.md), database `openbot-billing`.

## When to restore

Restore only when the data in one object or in the billing D1 is wrong and a normal repair cannot
fix it. Examples:

- A bad deploy or a bad migration wrote wrong rows into one object.
- A script deleted or changed billing rows by mistake.

Do not restore to fix a client display problem, a stale cache or one wrong field that a normal write
can fix. While D1 is the write truth for sessions and hosts, a sync from D1 is safer than a restore.
Use the [repair steps](#repair-after-an-object-restore) first.

A restore is per object. It does not restore other objects, the main D1, or the billing D1.

## Limits

| Item | Durable Object (SQLite) | D1 Time Travel |
| --- | --- | --- |
| Window | 30 days | 30 days on Workers Paid, 7 days on Free |
| API | `ctx.storage` in the object only | `wrangler d1 time-travel` |
| Undo | The restore returns an undo bookmark | The restore returns `previous_bookmark` |
| Restore by time | Approximate. The time index trails writes by 10 to 40 s or more | Exact in the drill |
| Local dev | Not supported | Not supported |
| Scope | One object | The full database |

Use bookmarks, not times, when you can. A restore by time can land up to about 1 minute before the
time that you give.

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
of each table, a SHA-256 digest of all rows, and the alarm time. `inspect` does not write.

`restore` returns `target`, `undo`, `before` and `after`. It uses `bookmark` when you give it, and
else the bookmark for `at`. Then it sets the restore bookmark, restarts the object, and reads the
state again.

| Status | Code | Meaning |
| --- | --- | --- |
| 400 | `invalid_request` | The body does not match the table above |
| 400 | `invalid_time` | `at` is not valid, is in the future, or is older than 30 days, or `restore` has no `at` and no `bookmark` |
| 401 | `unauthorized` | The admin token or the Access JWT is not correct |
| 404 | `not_found` | `TRUTH_OBJECT_RESTORE` is not `on` |
| 502 | `object_call_failed` | The object call failed |
| 503 | `object_unavailable` | The namespace is not bound |

## Restore one object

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

The test Worker has the cron `* * * * *`, not `*/1 * * * *`. The delivery of `remote_auth_events`,
the HostState retry, and the session truth minute work run only for `*/1 * * * *`. On the test
Worker, these rows are not delivered. To clear one HostState copy on the test Worker, call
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

3. Find the target with `wrangler d1 time-travel info openbot-billing --timestamp=<ISO time> --json`.
   Risk: none.
4. Restore. Risk: high. The restore cancels queries in progress and deletes all writes after the
   target. Wrangler does not ask for a confirmation when no terminal is attached.

   ```sh
   wrangler d1 time-travel restore openbot-billing --bookmark=<target> --json
   ```

   Keep `previous_bookmark` from the result.
5. Check the result with `bun run api:billing-d1:check` from the repository root, through the
   Dotenvx command (`--env test` for the test database). It compares the main D1 and the billing D1
   and writes `.openbot-build/billing-d1-check/report.json`. Also count the rows that you expect.
6. If the result is wrong, restore with `--bookmark=<previous_bookmark>`.

## Drill record

The drill ran on 2026-12-05 on the test stack only: Worker `openbot-auth-api-test`, objects Worker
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
- D1 Time Travel by timestamp was exact.
- On the test Worker, the cron `* * * * *` does not run the `*/1 * * * *` work, so the repair rows
  are not delivered there. This problem existed before this change.
