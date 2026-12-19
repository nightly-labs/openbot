# Session truth copy

Status: object source. `SESSION_TRUTH_MODE` is `read` in production and `off` in `env.preview` and
`env.test`. `SESSION_TRUTH_SOURCE` is `object` in production (from 2026-12-12, `d1` before) and `d1`
in `env.preview` and `env.test`. `ACTIVITY_TRUTH_MODE` is `object` in production (from 2026-12-12,
`off` before) and `env.test`, and `off` in `env.preview` (see [Activity truth](#activity-truth)).
With `SESSION_TRUTH_SOURCE` `d1`, D1 stays the source of truth in every mode. In `read` mode, the
object can give the answer of the access-token check, and D1 gives every other answer. Step 5.4 of
the D1 load plan. With `SESSION_TRUTH_SOURCE` `object`, the object is the source of truth for each
session check (see [Object source](#object-source)). Step B2 of the 100x plan.

The account service keeps a second copy of the sessions of each user in the `AccountLive` Durable
Object of that user. The copy has the web and desktop sessions (`auth_sessions`), the phone sessions
(`mobile_auth_sessions`) and the watch sessions (`watch_sessions`). After 14 days of `compare` with
no difference, a later change can read sessions from the object and stop the `auth_session_changes`
poll. This change does not replace the triggers of migrations 0018, 0077 and 0083, and it does not
stop the poll.

## Modes

| `SESSION_TRUTH_MODE` | What it does |
| --- | --- |
| `off` (default) | Nothing. No object call, no D1 row in the `session_truth_*` tables. |
| `shadow` | Copies each committed session write to the object. Runs the outbox, the user-delete check and the backfill sweep on the crons. |
| `compare` | `shadow`, and also compares 1 in `SESSION_TRUTH_COMPARE_SAMPLE` (default 100) D1 session reads with the object. |
| `read` | `compare`, and the access-token check reads the session from the object first (see [Read](#read)). |

`SESSION_TRUTH_SOURCE` (`d1` default, or `object`) selects the source of the session checks. With
`object`, the copy is on also when `SESSION_TRUTH_MODE` is `off`.

`SESSION_TRUTH_SWEEP_USERS` (default 100) sets the number of users in one sweep run.
`SESSION_TRUTH_READ_WAIT_MS` (default 150) sets the time that a read waits for the object before it
also starts the D1 read. Production set 50 on 2026-12-04: with 150, 41 % of the reads waited the
full 150 ms (`read.slow`). With 50, 58 % of the reads on 2026-12-08 also started the D1 read. About
30 % of the requests come from São Paulo and Rio de Janeiro. Their objects run in US East and answer
in 113-133 ms (p50), and a D1 read from there also takes about 120 ms. So production sets 150 again
since 2026-12-09.

Production sets 400 since 2026-12-10. With 150, 33 % of the reads from EU, NA, AS and OC were slow
on 2026-12-09 (20:22-21:15Z). The object started cold for 73 % of these reads (`read.cold`): the
reads of one user are far apart, so the object stops between them. 47 % of the object answers took
100-250 ms, 11 % took 250-500 ms and 1.4 % took 500 ms or more (`read.ms`). A read that the object
answers in 150-400 ms now does not start the D1 read. A read that the object does not answer in
400 ms waits at most 250 ms more than with 150.

`SESSION_TRUTH_FAR_READ_WAIT_MS` (default 400) is the read wait for a request from South America
(`SA`) or Africa (`AF`), from `request.cf.continent`. Cloudflare does not start Durable Objects on
these continents: it starts them in the nearest other region, and an object never moves. So each
object of a user there runs far away. On 2026-12-09 (07:30-08:30Z), the object calls of US East
objects took 129 ms (p50) and 325 ms (p90), and the socket messages of the same objects took 3 ms
(p50): the time is the distance, not the object. A D1 read from there is also far away, so a longer
wait costs little. Production uses the default.

`SESSION_TRUTH_MODE` needs the `ACCOUNT_LIVE` binding. `env.preview` has no binding, so the copy is off there in all modes.

Production sets `SESSION_TRUTH_COMPARE_SAMPLE` to 100 since 2026-12-08 (10 during the backfill). Each
sampled compare and each sampled read check reads the D1 primary. With 10, these checks made about
600 primary queries per minute.

## Parts

| Part | File |
| --- | --- |
| Worker side: snapshot, sync, outbox, sweep, user delete, compare | `apps/auth-api/src/server/session-truth.ts` |
| Object side: `truth_sessions`, `truth_profile`, `truth_differences` | `apps/auth-api/src/server/session-truth-store.ts` |
| RPC methods `sessionTruthSync`, `sessionTruthTouch`, `sessionTruthCheck`, `sessionTruthRead`, `sessionTruthWatchRead`, `sessionTruthStale`, and the prune alarm | `apps/auth-api/src/server/account-live-object.ts` |
| Token directory: owner lookup, create entries, directory walk | `apps/auth-api/src/server/session-directory.ts` |
| D1 table `session_token_directory` | `apps/auth-api/migrations/0102_session_token_directory.sql` |
| Cached answer for an object outage (`recent`, 60 s) | `apps/auth-api/src/server/session-cache.ts` |
| Read with a D1 fallback | `apps/auth-api/src/server/d1-auth-repository.ts` (`#readSession`) |
| Change guard (`changedAfter`) | `apps/auth-api/src/server/session-cache.ts` |
| D1 tables `session_truth_outbox`, `session_truth_counters`, `session_truth_progress` | `apps/auth-api/migrations/0092_session_truth_shadow.sql` |
| E2E | `apps/auth-api/scripts/session-truth-shadow-e2e.ts` (`bun run test:session-truth-shadow`) |
| Activity truth: mode, D1 copy SQL | `apps/auth-api/src/server/activity-truth.ts` |
| Activity truth: queue `truth_activity`, RPC `sessionTruthUse`, copy alarm | `apps/auth-api/src/server/session-truth-store.ts`, `apps/auth-api/src/server/account-live-object.ts` |
| Activity truth E2E | `apps/auth-api/scripts/activity-truth-e2e.ts` (`bun run test:activity-truth`) |

## Token directory

`session_token_directory` (migration 0102) is an insert-only D1 table:

| Column | Value |
| --- | --- |
| `token_hash` | Primary key. The SHA-256 of the session or watch token. |
| `user_id` | The owner. `ON DELETE CASCADE` from `users`. Indexed. |
| `kind` | `auth` (web, desktop or phone) or `watch`. |
| `session_id` | `auth_sessions.id` or `watch_sessions.watch_session_id`. |
| `created_at` | The create time of the session. |

Each statement batch that creates a session also runs `INSERT OR IGNORE ... SELECT` from the new
session row, in the same batch: email sign-in, team ticket, phone link, server claim, owner
transfer, hosted server, company sign-in and watch pairing. A row never changes. The retention
prune deletes the directory rows of the session rows that it deletes, and of the watch sessions that
the delete of their parent removes, in the same batch as the session delete.

The owner lookup reads the directory and, when no row is there, the unique `token_hash` index of
`auth_sessions` or `watch_sessions`. It reads the replica first and the primary when the replica
has no row. One isolate keeps at most 10,000 owners in memory. An owner never changes, so the copy
cannot be wrong. A token that the primary also does not have gets no row later (a client gets its
token only after the insert), so one isolate keeps at most 10,000 of those tokens for 10 minutes and
does not read D1 for them again.

A phone session is an `auth_sessions` row with a `mobile_auth_sessions` row, so the object keeps it
as an `auth` row with its device fields.

A phone session is an `auth_sessions` row with a `mobile_auth_sessions` row, so the object keeps it
as an `auth` row with its device fields.

## Write path

1. A session write commits in D1: create, refresh, revoke, expiry prune or user delete.
2. In `waitUntil`, the Worker reads a snapshot of that user from the D1 primary: the user row with
   its profile fields, at most 500 `auth_sessions` rows and at most 50 `watch_sessions` rows,
   revoked rows too.
3. The Worker calls `sessionTruthSync(snapshot)` on the object of the user, with a 2 s limit.
4. In one SQLite transaction, the object writes only the rows that changed. It deletes a row that
   is not in the snapshot only when the row is older than 60 s (the settle window), so that an old
   snapshot cannot delete a new session. A revoke time, once set, stays.
5. The object writes the profile fields to `truth_profile` and sets `read_at` to the time of the
   snapshot read. It ignores a snapshot that is older than the stored `read_at`.
6. When the user row is gone, the object deletes all its rows.

The sync sends the full state of the user, not one change, so the order of two syncs does not
matter, and a repeated sync writes no row.

A use writes one row only when the stored last use is from an earlier UTC day (`sessionTruthTouch`
and `laterUtcDay` in `session-policy.ts`), as the Durable Object rule in `apps/auth-api/AGENTS.md`
says. D1 keeps its 6-hour step for `last_used_at` (`SESSION_ACTIVITY_UPDATE_INTERVAL_MS`), so most
reads write nothing.

One change can name many users (a prune or a host removal). The Worker calls at most 6 objects at
the same time and at most 300 directly; it puts the other users in the outbox.

## Outbox

The object call is the normal path, and it writes no D1 row. The Worker writes a
`session_truth_outbox` row only when the call fails or times out. Reason: a lost revoke would make
the copy say that a revoked session is valid. The copy must reach the same state as D1 even when the
object is not available for a short time, and a row in D1 survives an isolate restart.

The `*/1` cron delivers the due rows (100 in one run). It reads a new snapshot for each user. When
a try fails, the next try waits `60 s × 2^tries`, at most 1 hour, with jitter (50 % to 100 % of
the wait). After 8 tries, the row is deleted and `outbox.dropped` counts it; the sweep repairs that
user later. A row that changed after the read (a new failure) stays.

When a direct sync or an outbox try fails, the Worker also calls `sessionTruthStale(at)` with a
1 s limit. The object sets `stale_at` in `truth_profile`, and `sessionTruthRead` then answers
`stale`. A later sync clears the mark only when its snapshot read is after `stale_at`.

## Backfill

- Lazy: when a touch or a compare finds no table in the object, the Worker syncs that user.
- Sweep: the `*/5` cron syncs `SESSION_TRUTH_SWEEP_USERS` users (by user ID order) in each run,
  and keeps its cursor in `session_truth_progress`. With 148k users and 100 users each 5 minutes,
  a full sweep takes about 5 days. After it completes, it starts again 7 days after the last start.

## Prune and user delete

The first sync of an object sets an alarm when the object has none. The alarm runs each 24 h. It
deletes the rows that ended more than 2 days before: revoked or expired. It keeps the idle rows,
because D1 keeps them and each sync would write them again. A watch row also needs its parent row.
When rows remain, it sets the next alarm. This is the object
side of the triggers of migrations 0018, 0077 and 0083.

D1 also deletes expired and revoked sessions in the hourly retention prune. When the copy is on, the
prune uses `RETURNING user_id, token_hash`, deletes the directory rows of those tokens, and syncs
the users that it changed. The snapshot sync then deletes the rows that are not in D1.

The triggers of migrations 0018, 0077 and 0083 add a row to `auth_session_changes` for each
session or user change, also for a change that a code path makes without a sync. The `*/1` cron
reads at most 5 pages of 100 new change rows after its cursor (`session_truth_progress` name
`users`), and moves the cursor to the last row that it read. For a `user` row, the subject is the
user ID. For a `session` row, the cron reads `user_id` from `auth_sessions`. It syncs each user that
it finds. When the user row is gone (`ON DELETE CASCADE`), the object deletes all rows. The first
run only stores the cursor.

## Read

In `read` mode, `authenticateSessionId` (the access-token bearer check) uses the object when the
session cache has the change list. The session-token check and every other read stay on D1. The
session ticket and the session start use the object only through `TICKET_TRUTH_MODE`; see
[Ticket truth](host-truth-shadow.md#ticket-truth).

1. The Worker calls `sessionTruthRead(sessionId, now)` on the object of the user in the token.
2. When no answer comes in `SESSION_TRUTH_READ_WAIT_MS`, the Worker also starts the D1 read and
   uses the first usable answer (`read.slow`). A request from South America or Africa waits
   `SESSION_TRUTH_FAR_READ_WAIT_MS` (`read.far`).
3. The Worker uses the object answer only when the state is `valid` and the change guard is false.
   The guard is true when the change list is not loaded, or when the list or a local write of this
   isolate shows a change of the session or the user at or after `syncedAt - 2 s`.
4. In every other case, the Worker reads D1 as before. For `unsynced`, `stale` and a guard hit, it
   also syncs the user, at most once each 60 s for each user in one isolate.

The object answer has the profile fields, so a valid read makes no D1 statement. When the last use
in the object is from an earlier UTC day, the read also updates `last_used_at` in D1 and touches the
object. So in read mode, D1 and the object each write the last use at most once a day. A sampled read is checked against the D1 primary
(`read.verified` and `diff.read.*`). Sessions that changed in the last 120 s (the change list bound of the
session cache) are skipped.

With `TRUTH_LOCAL_CACHE` `on`, a valid object answer is kept in the Cache API of the location for
at most 60 s. See [Local answer cache](host-truth-shadow.md#local-answer-cache).

The result of the 10x load test of read mode is in [Session truth load test](session-truth-load-test.md).

## Object source

With `SESSION_TRUTH_SOURCE` `object`, the `AccountLive` object of each user is the source of truth
for the session checks of `auth_sessions`, `mobile_auth_sessions` and `watch_sessions`.

### Data the object owns

`truth_sessions` keeps, for each session of the user: kind, ID, create time, expiry, last use (at
most 1 write each UTC day), revoke time, and the phone device fields. `truth_profile` keeps the
profile fields that a session check returns, the time of the last sync (`read_at`) and the stale
mark. D1 keeps the token directory, and stays the journal of each write in this step (B2a): each
write commits in D1, and the Worker then syncs the object before it answers (`changedNow`). The
change list (`auth_session_changes`) and the triggers stay until B2b.

D1 migration 0112 adds `users.follow_up_preferences`. It holds the person's switches, topic
codes, alert hours, time zone and revision number. The new trigger records changes in
`auth_session_changes`. Closing the account clears the field. The account service never receives
the list, drafts, priorities or message references.

On the first profile write, the object checks `PRAGMA table_info(truth_profile)` if the old
row has no preferences field. It adds the nullable column in the same storage transaction if
it is missing. This check is safe to repeat. [Cloudflare does not support
`PRAGMA user_version` in Durable Objects SQLite](https://developers.cloudflare.com/durable-objects/best-practices/rules-of-durable-objects/).
An older Worker can omit the field in a snapshot. The object keeps the existing value for
the same account in that case.

### Session check

1. The session cache answers first, as before: an entry that is at most 10 minutes old and that the
   change list does not invalidate.
2. The Worker finds the owner of a token in the token directory. An access token has its user.
3. It calls `sessionTruthRead` (or `sessionTruthWatchRead` for a watch ticket). The first
   `sessionTruthRead` for a WebSocket upgrade has a 5 s limit. Other reads keep the 2 s limit.
   A valid answer gives the session. An invalid or missing session gives 401 after the checks
   below. For an upgrade the Worker checks session and access token expiry again after the wait. An expired
   credential gives 401. If the session reaches the idle limit during the read, the Worker
   returns 503 so the next attempt can check the session again.
4. For `unsynced`, `stale`, `uncertain`, a change after the sync time, or `missing` for a session
   that is newer than the last repair, the Worker syncs the user from D1 and reads again.
5. When the object does not answer, or the repair does not make it valid, the Worker uses the
   cached answer of this location when it is at most 60 s old (`recent` in `session-cache.ts`).
   Otherwise it answers 503 `session_check_unavailable` with `Retry-After: 5`. It never answers 401
   because the object did not answer, and it never reads the session row in D1 as the answer.
   The clients sign out only on 401.

A valid answer writes no D1 row. When the object writes a new day of last use, the Worker also
copies it to `auth_sessions.last_used_at` when the D1 value is more than 6 h old (the D1 rule), so
the session lists, the D1 idle check and a rollback see the last use to the day. This is at most 1 D1
write for each session each day.

A revoke reaches the object before the response: the auth repository, sign-out, an owner transfer,
a hosted server claim or delete, and a company sign-in all wait for the sync. When the sync fails,
the Worker marks the user stale, and the outbox and the change-list cron repair it. So a revoke
takes effect in at most 120 s (the change list bound of the session cache), and the existing auth-event path tells the clients.

### Fewer object reads

These rules decrease the calls to the object and add no time before a revoke takes effect:

- When a check by session token reads the object, the Worker keeps the answer under the token key
  and also under the session key. So a next check by access token of the same session uses the
  cache. The cache checks each entry against the session and the user (not against the key), so the
  second key has the same invalidation as the first.
- When two or more checks in one isolate read the same session of the same user at the same time,
  they share one object read. The Worker removes the shared read when it settles, and it shares a
  read for at most 2 s. A check that starts after that reads the object again. The read again after
  a repair is never shared. Only a check with a cache mark shares a read. A strict check, such as
  the check of an account write, has no cache mark: it always makes its own object read, so it sees
  a revoke that a shared read in flight started before.
- `POST /v2/remote/sessions/` finds the owner of the caller token from the session check of the same
  request when that check read the object. When the session cache answered the check, the route
  reads the object as before.

### Backfill and check before the switch

Run with `SESSION_TRUTH_SOURCE` `d1` and `SESSION_TRUTH_MODE` `read` until:

1. With `SESSION_DIRECTORY_FILL` `on` (production since 2026-12-05), the `*/1` cron walks
   `auth_sessions` and `watch_sessions` in pages of 500 IDs and fills the missing directory rows (`session_truth_progress` names `directory-auth` and `directory-watch`).
   A complete walk counts `directory.<kind>.walked`. A walk with `directory.<kind>.filled` 0 shows
   that the directory is complete. The walk starts again 7 days after its last start.
2. The user sweep has synced each user (`session_truth_progress` name `sweep`), and the `compare`
   and `read` counters show no `diff.*` for 14 days.

The owner lookup also reads the session tables when the directory has no row, so an incomplete
directory does not refuse a session.

### Rollback

Set `SESSION_TRUTH_SOURCE` to `d1` and deploy. D1 has each session write, so no copy back is
necessary. The last use in D1 is at most 1 day older than the last use in the object, and the D1
idle limit is 180 days. The E2E checks that the open sessions answer 200 and the ended sessions stay
ended after a rollback.

### Admin and support reads

The admin pages, the session list (`/v1/me/sessions`, `/v1/mobile-auth/devices`), the retention
prune and the support queries read D1 as before. D1 has each write in this step.

### Known gaps of the object source

- A user with more than 500 open web sessions: the snapshot has the newest 500, so an older session
  is `missing` in the object and gets 401. The snapshot keeps the open sessions first.
- The ticket truth (`TICKET_TRUTH_MODE`) and the session start keep their own path. The `/v1/live`
  ticket uses the same ticket truth as the HTTP ticket route.

## Activity truth

Step B4 of the 100x plan. `ACTIVITY_TRUTH_MODE` (`off` default, or `object`) selects where a request
writes the last use of a session. It needs the `ACCOUNT_LIVE` binding.

### Writes

| Write | `off` | `object` |
| --- | --- | --- |
| Web, desktop and phone session check (`d1-auth-repository.ts`: the cached session, the D1 read, the object read) | `auth_sessions.last_used_at` when the D1 value is more than 6 h old | No D1 write. `sessionTruthUse` in `waitUntil` |
| Remote control plane: session ticket, session start, signed-in session (`remote-control-plane.ts`) | `auth_sessions.last_used_at` on the 6 h step | No D1 write. `sessionTruthUse` in `waitUntil` |
| Watch ticket (`watch-sessions.ts`) | `watch_sessions.last_used_at` on each ticket | No D1 write. `sessionTruthUse` in `waitUntil` |
| The 6 h copy of a new object day of B2 (`SESSION_TRUTH_SOURCE` `object`) | `auth_sessions.last_used_at` | No D1 write. The queue copies it |

`hosted_servers.last_active_at` and `mobile_connect_links` do not change.

With `object`, the Worker calls `sessionTruthUse` at most once for each session each UTC day in one
isolate. The object writes `truth_sessions.used_at` when the day is later than the stored day, and
adds the session to the queue `truth_activity` (2 rows). A same-day use writes no row. When the
object has no row for the session, the Worker syncs the user from D1 and calls again. When the call
fails, the isolate forgets the day, so the next request tries again. The use does not change the
answer of the request. The check of the session itself follows `SESSION_TRUTH_SOURCE`, so an object
outage gives the cached answer of at most 60 s, or 503 `session_check_unavailable`, only with the
object source (see [Session check](#session-check)). The activity path never falls back to a D1
write.

### Copy to D1

The object alarm copies the queue to D1 at `max(first queued use, last copy) + 5 min`, so each user
gets at most 1 batch in 5 minutes. A batch has at most 500 rows. Each `UPDATE ... FROM json_each`
statement has 1 bound parameter and at most 100 sessions, and it writes only a value that is later
than the D1 value. A failed batch keeps the rows, and the next try uses the outbox backoff
(exponential with jitter). The copy also runs when the mode is `off`, so a rollback copies the
queued rows.

### Readers and their bounds

| Reader | Source | Bound |
| --- | --- | --- |
| Session check of the object source (idle limit) | `truth_sessions.used_at` | Exact to the day |
| Session list `/v1/me/sessions`, device list `/v1/mobile-auth/devices` | D1 `last_used_at` | The value of the last copy: at most 5 min plus the alarm delay after the first use of the day. Before the copy it shows the value of an earlier day, never a time after the real last use |
| D1 idle filter (180 days) in the session reads with `SESSION_TRUTH_SOURCE` `d1` | D1 `last_used_at` | The same. The 180-day limit can end a session at most 1 day early, as with the B2 rule |
| Mobile connect link idle check, support queries, retention prune | D1 `last_used_at` | The same |
| `watch_sessions.last_used_at` | D1 | No user-facing reader. The copy keeps it for a rollback |

A session cache hit (10 minutes) records no use, in both modes.

### Rollback

Set `ACTIVITY_TRUTH_MODE` to `off` and deploy. The Worker writes D1 again on the 6 h step, and the
object alarm copies the rows that are still in the queue. The E2E checks that D1 then has the object
value and that the session list shows it.

### Cost

From `.openbot-build/activity-truth/report.json`:

| Action | Object rows | D1 `last_used_at` writes |
| --- | --- | --- |
| First use of a session on a new UTC day | 2 (+2 for the lazy `CREATE TABLE` of the queue) | 0 |
| Same-day use | 0 | 0 |
| Copy of the queue | 1 for each copied row | 1 statement for each 100 rows of a kind |
| `off`, for comparison | 0 | 1 for each session each 6 h, 1 for each watch ticket |

### Known gaps of activity truth

- The time of the last copy and the backoff are in object memory. When the object is evicted, the
  next copy can start before the 5-minute gap.
- A user with more than 500 queued rows gets the other rows in the next batch, 5 minutes later.
- When the sync for a session that is missing in the object fails, the isolate forgets the day, and
  the next request tries again. When no request comes, that use is not recorded.

## Compare

A sampled D1 read compares its result with the object in `waitUntil`:

| Read | Kind |
| --- | --- |
| Token or session ID check that reaches D1 (`authenticateAccessToken` and the session reads) | `auth` |
| Device and session lists | `list` |
| Watch token check before a watch ticket | `watch` |

A read that the session cache answers does not reach D1 and is not compared. Sessions that were
made or revoked in the last 60 s are skipped. The object counts each difference in
`truth_differences`. The Worker counts in `session_truth_counters (day, kind, count)`:

| Kind | Meaning |
| --- | --- |
| `diff.auth.missing`, `diff.watch.missing`, `diff.list.missing` | D1 says valid, the object says not valid |
| `diff.auth.extra`, `diff.watch.extra`, `diff.list.extra` | the object says valid, D1 says not valid |
| `diff.auth.mobile` | both say valid, but only one of them says that it is a phone session |
| `compare.auth`, `compare.list`, `compare.watch` | compared reads |
| `compare.unsynced` | the object had no copy yet (then a lazy sync) |
| `compare.failed` | the compare did not complete |
| `sync.failed`, `sync.queued`, `sync.lost` | direct calls that failed, outbox rows, outbox writes that failed |
| `outbox.delivered`, `outbox.retried`, `outbox.dropped`, `outbox.failed` | outbox runs |
| `users.failed`, `sweep.failed` | cron runs that failed |
| `read.valid` | the object answered the read |
| `read.fallback.unsynced`, `read.fallback.stale`, `read.fallback.changed`, `read.fallback.<state>` | D1 answered the read; the reason. A session that is not in the object counts as `missing` (before B2a, `invalid`). |
| `read.failed.<reason>` | the object call failed; D1 answered |
| `read.slow` | the object did not answer in the read wait |
| `read.far` | the read used the far wait (a request from South America or Africa) |
| `read.slow.far` | a `read.far` read that was also `read.slow` (also counted in `read.slow`) |
| `read.at.<continent>`, `read.slow.at.<continent>` | reads, and `read.slow` reads, by the continent of the request (`AF`, `AN`, `AS`, `EU`, `NA`, `OC`, `SA` or `other`) |
| `read.ms.<continent>.<bucket>` | the time of each object answer: `lt100`, `lt250`, `lt500`, `lt1000`, `lt2000` or `ge2000` ms. A slow answer is also counted when D1 answered first, if the request is still open. |
| `read.cold.<continent>` | an object answer that came from an object that started for this read |
| `cache.hit`, `cache.miss` | with `TRUTH_LOCAL_CACHE` `on`: the local answer cache answered, or the read asked the object |
| `cache.ms.<bucket>` | the time of each local answer cache lookup, with the same buckets as `read.ms` |
| `read.verified` | object answers checked against the D1 primary |
| `diff.read.missing`, `diff.read.revoked`, `diff.read.expired`, `diff.read.user`, `diff.read.mobile` | an object answer that the D1 primary does not agree with |
| `stale.marked`, `stale.failed` | stale marks set, and stale marks that failed |

`diff.*` and the failure kinds are written at once. The other counts collect in the isolate. With
`TRUTH_COUNTER_SINK` `d1`, the isolate writes them by the `*/1` cron or by the next count after
300 s. With `object`, it sends them to the counter sink after 300 s (see
[Counter sink](#counter-sink)). Read them with a read-only query:

```sql
SELECT day, kind, count FROM session_truth_counters ORDER BY day DESC, kind;
```

## Counter sink

The isolate counts (`read.*`, `compare.*` and the other kinds that are not written at once) can go
through one object, `TruthCounterSink`, before they go to D1. The host truth read counters use the
same object (see [host truth counter sink](host-truth-shadow.md#counter-sink)).

| Part | Location |
| --- | --- |
| Object class `TruthCounterSink`, binding `TRUTH_COUNTERS`, one instance named `truth-counters` | `apps/auth-api/src/server/truth-counter-sink-object.ts`, objects Worker |
| Send with D1 fallback, upsert SQL | `apps/auth-api/src/server/truth-counters.ts` |

`TRUTH_COUNTER_SINK` selects the path:

| Value | Effect |
| --- | --- |
| `d1` (`preview`) | Each isolate writes its counts to D1 with one upsert. This is the earlier behaviour. |
| `object` (production since 2026-12-05, and `test`) | Each isolate sends its counts to the sink after 300 s, or by the `*/1` cron. The sink adds them and writes all of them to D1 with one batch about once a minute (alarm). |

- The sink uses the same upsert SQL and the same tables (`session_truth_counters`,
  `host_truth_differences`), so the gate queries do not change.
- The sink removes a count only after the D1 batch succeeds. When the batch fails, it tries again
  with exponential backoff and jitter (60 s to 15 min), at most 8 times. Then it keeps the counts and
  sets a new alarm at the next count that it gets.
- When the sink call fails or takes more than 5 s, the isolate writes its counts to D1 directly. No
  count is lost because of a sink failure.
- The sink keeps its counts in memory. Its only object storage write is the alarm: about 1 row
  write a minute, set by the first count after a flush. When the object restarts (for
  example at a deploy), it loses the counts of at most about 1 minute. The isolate counts of the `d1`
  mode have the same risk.
- A send has no idempotency key, because the isolate does not send again to the sink. When a sink
  call times out after the sink got the counts, the D1 fallback can count that batch 2 times. These
  counts are for monitoring only. `diff.*` and the failure kinds do not go through the sink and stay
  exact.
- The batch writes of the sink do not show in `d1QueriesAdaptiveGroups` or in `wrangler tail`. To
  see that the counts grow, read `SUM(count)` of the table two times, some minutes apart.

## Cost

Rows written in the E2E (`.openbot-build/session-truth-shadow/report.json`):

| Action | Object rows | Extra D1 writes |
| --- | --- | --- |
| First session of a user (2 lazy `CREATE TABLE`, 2 each, then 1 session row and 1 profile row) | 6 | 0 |
| Session create, revoke, phone create, phone revoke, watch create, watch revoke (1 session row and 1 profile row) | 2 | 0 |
| First use on a new UTC day | 1 | 0 |
| First read of a user with no profile row (sync) | 1 | 0 |
| Read, ping, reconnect | 0 | 0 |
| Compare with no difference | 0 | 0 (the `compare.*` counts are written once a minute) |
| First difference (lazy `CREATE TABLE` counts as 2) | 3 | 1 counter row |
| Failed object call | 0 | 1 outbox row + 2 counter rows |

## Known gaps

- With `ACTIVITY_TRUTH_MODE` `off`, `updateSessionActivity` in the remote control plane updates
  `last_used_at` and does not touch the object. With `object`, it calls `sessionTruthUse`. The object applies the 180-day idle check with a 2-day slack: a session in the slack is
  `uncertain`, and the read uses D1 for it.
- A change can be lost for a read when all of these occur: the sync fails, the stale mark also
  fails, the change is older than the 15-minute change list, and the object answers again before the
  outbox try. The `diff.read.*` counters show it.
- The session ticket has no host ID in the request. With `TICKET_TRUTH_MODE` `read`, a session
  directory (session ID to host ID, user ID and sign-in hash) gives the host. The object method
  `sessionTruthTicket` answers for the caller and for the sign-in that owns the remote session. It
  writes no row. See [Ticket truth](host-truth-shadow.md#ticket-truth).
- With `AUTH_EVENT_PUSH` `on`, a sign-out, an account session revoke, a phone session revoke and a
  phone device revoke end the bound remote sessions in the same batch, before the revoke. The
  trigger of migration 0018 then inserts no `remote_auth_events` row, and the Worker sends the end
  events to each Signal home. Set the mode to `off` to go back to the trigger rows. See
  [Auth event push](auth-event-push.md).
- The triggers of migrations 0018, 0077 and 0083 and the `auth_session_changes` poll stay. B2b
  moves the revokes to the object first and removes them.
