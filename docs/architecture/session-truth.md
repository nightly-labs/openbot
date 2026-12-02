# Session truth copy

Status: shadow phase. `SESSION_TRUTH_MODE` is `shadow` in production and `off` in `env.preview`
and `env.test`.
D1 stays the source of truth and the answer of each request in every mode. Step 5.4 of the D1 load
plan.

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

`SESSION_TRUTH_SWEEP_USERS` (default 100) sets the number of users in one sweep run. The mode needs
the `ACCOUNT_LIVE` binding. `env.preview` has no binding, so the copy is off there in all modes.

## Parts

| Part | File |
| --- | --- |
| Worker side: snapshot, sync, outbox, sweep, user delete, compare | `apps/auth-api/src/server/session-truth.ts` |
| Object side: `truth_sessions`, `truth_differences` | `apps/auth-api/src/server/session-truth-store.ts` |
| RPC methods `sessionTruthSync`, `sessionTruthTouch`, `sessionTruthCheck` | `apps/auth-api/src/server/account-live-object.ts` |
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
2. In `waitUntil`, the Worker reads a snapshot of that user from the D1 primary: the user row, at
   most 500 `auth_sessions` rows and at most 50 `watch_sessions` rows, revoked rows too.
3. The Worker calls `sessionTruthSync(snapshot)` on the object of the user, with a 2 s limit.
4. In one SQLite transaction, the object writes only the rows that changed. It deletes a row that
   is not in the snapshot only when the row is older than 60 s (the settle window), so that an old
   snapshot cannot delete a new session. A revoke time, once set, stays.
5. When the user row is gone, the object deletes all its rows.

The sync sends the full state of the user, not one change, so the order of two syncs does not
matter, and a repeated sync writes no row.

A refresh writes one row only when the UTC day of the last use changes
(`sessionTruthTouch`). D1 updates `last_used_at` each hour, so most reads write nothing to the
object.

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

No code path deletes a user row now. When one does, the `ON DELETE CASCADE` removes its sessions,
and the trigger adds a `user` row to `auth_session_changes`. The `*/1` cron reads at most 100 new
change rows after its cursor (`session_truth_progress` name `users`), and moves the cursor to the
last row that it read. It filters the `user` rows in code, because `kind` has no index. It syncs
each of these users that has no `users` row. The object then deletes all rows. The first run only
stores the cursor.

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

`diff.*` and the failure kinds are written at once. The `compare.*` counts collect in the isolate
and are written once each minute, by the `*/1` cron or by the next compare after 60 s. Read them
with a read-only query:

```sql
SELECT day, kind, count FROM session_truth_counters ORDER BY day DESC, kind;
```

## Cost

Rows written in the E2E (`.openbot-build/session-truth-shadow/report.json`):

| Action | Object rows | Extra D1 writes |
| --- | --- | --- |
| First session of a user (lazy `CREATE TABLE` counts as 2) | 3 | 0 |
| Session create, revoke, phone create, phone revoke, watch create, watch revoke | 1 | 0 |
| Refresh on a new UTC day | 1 | 0 |
| Read, ping, reconnect | 0 | 0 |
| Compare with no difference | 0 | 0 (the `compare.*` counts are written once a minute) |
| First difference (lazy `CREATE TABLE` counts as 2) | 3 | 1 counter row |
| Failed object call | 0 | 1 outbox row + 2 counter rows |

## Known gaps

- `updateSessionActivity` in the remote control plane updates `last_used_at` and does not touch the
  object. The object applies the 180-day idle check with a 2-day slack: a session in the slack is
  `uncertain`, and the compare skips it. The switch must add a touch on that path.
- The triggers of migrations 0018, 0077 and 0083 and the `auth_session_changes` poll stay. They go
  with the switch after 14 days.
