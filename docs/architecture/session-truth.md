# Session truth copy

Status: compare phase. `SESSION_TRUTH_MODE` is `compare` in production and `off` in `env.preview`
and `env.test`.
D1 stays the source of truth in every mode. In `read` mode, the object can give the answer of the
access-token check, and D1 gives every other answer. Step 5.4 of the D1 load plan.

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

`SESSION_TRUTH_SWEEP_USERS` (default 100) sets the number of users in one sweep run.
`SESSION_TRUTH_READ_WAIT_MS` (default 150) sets the time that a read waits for the object before it
also starts the D1 read. Production sets 50: with 150, 41 % of the reads on 2026-12-04 waited
the full 150 ms (`read.slow`), and a D1 replica read is faster for these users. The mode needs
the `ACCOUNT_LIVE` binding. `env.preview` has no binding, so the copy is off there in all modes.

## Parts

| Part | File |
| --- | --- |
| Worker side: snapshot, sync, outbox, sweep, user delete, compare | `apps/auth-api/src/server/session-truth.ts` |
| Object side: `truth_sessions`, `truth_profile`, `truth_differences` | `apps/auth-api/src/server/session-truth-store.ts` |
| RPC methods `sessionTruthSync`, `sessionTruthTouch`, `sessionTruthCheck`, `sessionTruthRead`, `sessionTruthStale` | `apps/auth-api/src/server/account-live-object.ts` |
| Read with a D1 fallback | `apps/auth-api/src/server/d1-auth-repository.ts` (`#readSession`) |
| Change guard (`changedAfter`) | `apps/auth-api/src/server/session-cache.ts` |
| D1 tables `session_truth_outbox`, `session_truth_counters`, `session_truth_progress` | `apps/auth-api/migrations/0092_session_truth_shadow.sql` |
| E2E | `apps/auth-api/scripts/session-truth-shadow-e2e.ts` (`bun run test:session-truth-shadow`) |

## Token directory

There is no new directory table. The existing unique indexes give `token_hash -> user_id`:

- `auth_sessions.token_hash` (UNIQUE) gives the user of a web, desktop or phone token.
- `watch_sessions.token_hash` (UNIQUE) gives the user of a watch token.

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

The object does not use an alarm to delete old rows. This is a change from the default rule in
`apps/auth-api/AGENTS.md`. Reason: D1 already deletes expired and revoked sessions in the hourly
retention prune, and an alarm would make a second copy of that rule. When the mode is on, the prune
uses `RETURNING user_id` and syncs the users that it changed. The snapshot sync then deletes the
rows that are not in D1.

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
   uses the first usable answer (`read.slow`).
3. The Worker uses the object answer only when the state is `valid` and the change guard is false.
   The guard is true when the change list is not loaded, or when the list or a local write of this
   isolate shows a change of the session or the user at or after `syncedAt - 2 s`.
4. In every other case, the Worker reads D1 as before. For `unsynced`, `stale` and a guard hit, it
   also syncs the user, at most once each 60 s for each user in one isolate.

The object answer has the profile fields, so a valid read makes no D1 statement. When the last use
in the object is from an earlier UTC day, the read also updates `last_used_at` in D1 and touches the
object. So in read mode, D1 and the object each write the last use at most once a day. A sampled read is checked against the D1 primary
(`read.verified` and `diff.read.*`). Sessions that changed in the last 60 s are skipped.

With `TRUTH_LOCAL_CACHE` `on`, a valid object answer is kept in the Cache API of the location for
at most 60 s. See [Local answer cache](host-truth-shadow.md#local-answer-cache).

The result of the 10x load test of read mode is in [Session truth load test](session-truth-load-test.md).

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
| `read.fallback.unsynced`, `read.fallback.stale`, `read.fallback.changed`, `read.fallback.<state>` | D1 answered the read; the reason |
| `read.failed.<reason>` | the object call failed; D1 answered |
| `read.slow` | the object did not answer in the read wait |
| `cache.hit`, `cache.miss` | with `TRUTH_LOCAL_CACHE` `on`: the local answer cache answered, or the read asked the object |
| `read.verified` | object answers checked against the D1 primary |
| `diff.read.missing`, `diff.read.revoked`, `diff.read.expired`, `diff.read.user`, `diff.read.mobile` | an object answer that the D1 primary does not agree with |
| `stale.marked`, `stale.failed` | stale marks set, and stale marks that failed |

`diff.*` and the failure kinds are written at once. The other counts collect in the isolate. With
`TRUTH_COUNTER_SINK` `d1`, the isolate writes them by the `*/1` cron or by the next count after
300 s. With `object`, it sends them to the counter sink after 60 s (see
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
| `object` (production since 2026-12-05, and `test`) | Each isolate sends its counts to the sink after 60 s, or by the `*/1` cron. The sink adds them and writes all of them to D1 with one batch about once a minute (alarm). |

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

- `updateSessionActivity` in the remote control plane updates `last_used_at` and does not touch the
  object. The object applies the 180-day idle check with a 2-day slack: a session in the slack is
  `uncertain`, and the read uses D1 for it.
- A change can be lost for a read when all of these occur: the sync fails, the stale mark also
  fails, the change is older than the 15-minute change list, and the object answers again before the
  outbox try. The `diff.read.*` counters show it.
- The session ticket has no host ID in the request. With `TICKET_TRUTH_MODE` `read`, a session
  directory (session ID to host ID, user ID and sign-in hash) gives the host. The object method
  `sessionTruthTicket` answers for the caller and for the sign-in that owns the remote session. It
  writes no row. See [Ticket truth](host-truth-shadow.md#ticket-truth).
- The triggers of migrations 0018, 0077 and 0083 and the `auth_session_changes` poll stay. They go
  with the switch after 14 days.
