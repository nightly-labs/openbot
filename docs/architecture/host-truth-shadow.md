# Host truth shadow copy

Step 5.3, item 1: the `HostState` object keeps a copy of the host truth (host credential,
memberships, open remote sessions). D1 stays the truth in every mode, except in the object
source (see [Object source](#object-source)), which is off in production. In the modes `shadow` and
`compare` the object copy is only measured. The mode `read` lets the copy answer host credential
checks; see [Read mode](#read-mode). Production went to `read` on 2026-12-05 after 2 full days with 0
`compare.host.*` rows (2026-12-03 and 2026-12-04), and went back to `compare` on the same day: see
[Read mode result](#read-mode-result-2026-12-05). Production goes to `read` again after 2 more full
days with 0 `compare.host.*` and 0 `misordered.*` rows (2026-12-11 and 2026-12-12). The two causes of
2026-12-05 are fixed: the read counters go to the counter sink (`TRUTH_COUNTER_SINK` `object`), and
the local answer cache (`TRUTH_LOCAL_CACHE` `on`) answers repeated host reads in each location.
`compare.session.*` rows do not stop a switch:
`read` answers host credential checks only, and session checks stay on D1. The rule "HostState is a
cache" in `apps/auth-api/AGENTS.md` stays as it is: each answer that the copy cannot prove goes to
D1.

Code: `apps/auth-api/src/server/host-truth.ts` (Worker side) and
`apps/auth-api/src/server/host-truth-object.ts` (object side). E2E:
`apps/auth-api/scripts/host-truth-shadow-e2e.ts` (`bun run test:host-truth-shadow`).

## Modes

`HOST_TRUTH_MODE` in `apps/auth-api/wrangler.jsonc`. The value is `"read"` in production and `"off"`
in preview and test.

| Mode | Behavior |
| --- | --- |
| `off` | No object call, no host truth read, no host truth D1 write. |
| `shadow` | After each committed D1 write of host truth rows, the Worker reads the new rows of that host and sends them to its object. The cron sweep backfills old hosts. |
| `compare` | `shadow`, plus 1 in `HOST_TRUTH_SAMPLE` calls of `startSession`, `issueSessionTicket`, `issueHostTicket` and `routeHost` compare the D1 answer with the object copy. |
| `read` | `compare`, plus the object copy answers host credential checks. A revoking write syncs the copy before the response. |

`HOST_TRUTH_SAMPLE` (default 100, not set in production) and `HOST_TRUTH_SWEEP` (production `"200"`, at most 200)
are read only when the mode is not `off`. `HOST_TRUTH_READ_WAIT_MS` (default 150, at most 5000,
production `"50"`) is read only in `read`. `HOST_TRUTH_SYNC_LIMIT_MS` (default 20000, at most
25000, not set in production) is the time limit of one background sync lane.

## Sync after a write

1. The write commits in D1 (the D1 path did not change).
2. The Worker reads the host row, its memberships and its open sessions in one D1 statement on the
   primary (`first-primary`), so the read sees the write. It reads at most 50 hosts in one statement.
   D1 counts one query for each statement, so one statement costs a third of the earlier batch of 3.
   The write paths use the D1 binding with no session and get no bookmark, so the read cannot go to a
   replica.
3. The Worker calls `syncTruth` on the object of each host, with at most 6 calls at the same time
   and a limit of 1 s for each call. Each snapshot carries `read_at`: the Worker clock before the
   primary read.
4. The object applies the snapshot in one `transactionSync`. It refuses a snapshot whose bookmark is
   older than the applied one, so the bookmark is the version that only increases.

The trigger of a sign-out (migration 0018) ends remote sessions in SQL with no Worker path. These
sessions reach the copy when the Worker delivers the `remote-session-ended` events. With host truth
on and no webhook, the Worker now claims these events too. The delivery does not sync a host again
when the write that sent the event already synced it. In production this second sync was about 200
syncs per minute, or about 600 D1 primary reads per minute.

### Failed call: stale mark and outbox repair

When the call fails, the Worker first calls `markTruthStale(Date.now())` on the object (limit 1 s).
The object keeps the latest mark in the one-row table `truth_mark` (created on first use). A copy
with a mark answers `stale` to each read. A later snapshot clears the mark only when its `read_at`
is more than 2 s (`HOST_TRUTH_MARK_SLACK_MS`) after the mark, so its D1 read started after the
failed write committed. The 2 s cover the clock difference between Worker machines. A refused
(older) snapshot does not clear the mark. The mark is set in each mode that is not `off`, so a
switch from `compare` to `read` keeps the marks.

Then the Worker inserts one `remote_auth_events` row with `pending_targets`
`["host-truth:"]` for each host. This is the `remote_auth_events` pattern. The normal path writes no
outbox row. The `*/1` cron claims due rows, syncs the host again from D1 and deletes the row when the
object applied it. Backoff: 30 s doubled for each try, with at most 1 h and up to 15 s jitter.
After 8 tries the row is dropped and counted as `outbox.dropped`. The webhook delivery skips these
rows.

The copy is not critical state: D1 is the truth, and the sweep and each sampled compare can repair
the copy. For this reason the Worker uses the D1 outbox and not a Queue or an object alarm.

### Background sync lane

A sync that does not run inline goes to the lane of its isolate (`syncTogether`). The lane adds the
hosts to a waiting set. One runner takes the set in rounds: at most 3 rounds, and a new round starts
only in the first 10 s. When the round or time limit is reached, the runner sends the hosts that
still wait to the outbox (`sync.deferred`).

The runner runs in `waitUntil`, which the platform cancels 30 s after the response. A cancelled round
loses its hosts: they are no longer in the waiting set, and no outbox row has them. For this reason:

- Each round has a time limit, so the runner stops at `HOST_TRUTH_SYNC_LIMIT_MS` (20 s). A round
  that is not done at the limit sends all of its hosts to the outbox (`sync.timeout`). A host that
  the round already synced gets one more sync from the retry, which writes no row when the copy is
  current.
- After the last round, the runner stops before it sends the hosts that still wait to the outbox.
  A host that is added during that write starts a new runner, so it does not stay in the set
  without a runner. After the round limit, the runner writes one outbox batch, not one for each
  new host.
- A caller that finds a runner older than 30 s starts a new runner and counts `sync.stale-lane`.
  This shows a runner that the platform cancelled.

Hosts that wait when the isolate is evicted are still lost. The sweep repairs them.

#### Cause of the `repair.*` and `compare.session.missing` counts (2026-12-05)

Before the time limit, a round had no limit: each chunk of 50 hosts did one D1 read and calls to at
most 6 objects at the same time, each with a 5 s limit. When the objects were slow, a round took
more than 30 s, and the platform cancelled it with no count. Read-only production counters:

| Day (UTC) | `repair.host.signal_home` | `compare.session.missing` | `sync.failed` | `check.failed` |
| --- | --- | --- | --- | --- |
| 2026-12-02 | 1921 | 8 | not counted | not counted |
| 2026-12-03 | 2829 | 46 | 644 | 177 |
| 2026-12-04 | 3807 | 3 | 946 | 134 |
| 2026-12-05 to 15:17 | 35 | 0 | 12 | not counted |

The repairs follow the object failures. `signal_home` is the host field that changes most often:
D1 ran about 109,000 Signal home updates in the 24 h before 2026-12-05 15:30 UTC
(`wrangler d1 insights`), and each one syncs through the lane. A lost
start-session sync gives `compare.session.missing` when the session is more than 60 s old at the
next sampled start. The E2E case "lane cut" shows the loss: with the old lane, a cut round left all
8 hosts with no copy and no outbox row.

## Read mode

The copy answers only the host credential: `owner_user_id`, `auth_epoch`, `machine_token_hash`,
`device_public_key` and `signal_home`. These replace the D1 primary reads of `authenticateHost`,
`assertHostCredential`, the HostState credential miss in `#storedHost`, and the host misses of
`#hostCopies` (the `HOST_COPY_CREDENTIALS_SQL` form). The other columns of the host row (name,
logo, failed Signal home) come from one replica read of `HOST_COPY_CREDENTIALS_SQL`.

1. The Worker calls `readTruth()` on the object and waits at most `HOST_TRUTH_READ_WAIT_MS`.
2. The object answers `valid` with the 5 fields, or `unsynced` (no copy), `stale` (a mark is set) or
   `deleted`. It writes no row on a read.
3. The Worker accepts only a `valid` answer whose token hash matches the token of the request. Then it
   reads the replica row. A host with no replica row goes to D1.
4. Each other case goes to the existing D1 path: `unsynced`, `stale`, `deleted`, a wrong token, a
   timeout (`slow`) and an object error (`failed`). A wrong token reads no replica row.

Revocations: token rotation, `revokeHostCredential`, a membership change, an `auth_epoch` increase
(owner transfer, host key handover) and a host delete call `#hostChanged`. A Signal home change also
calls it. In `compare` and `read` this syncs the copy inline (limit 1 s) before the HostState
invalidation and before the response. If the sync fails, the stale mark makes the next read go to D1.

Before 2026-12-10, `compare` sent these syncs to the background lane. The lane lost about 3% of
them, and the sweep then counted `repair.host.signal_home` (about 1,500 a day from 2026-12-08). A
lost sync does not occur in `read`, so that count did not show the risk of `read`. Now `compare`
syncs as `read` does, and `repair.*` counts only the differences that `read` can also have. The
session start does not revoke, so its sync stays in the lane in both modes. The session ticket and the session start use the copy
only through `TICKET_TRUTH_MODE`; see [Ticket truth](#ticket-truth).

Sampling: 1 in `HOST_TRUTH_SAMPLE` `valid` answers reads the same 5 fields from the D1 primary in the
background (`read.verified`) and compares them with the copy (place `host-read`). With
`HOST_TRUTH_SAMPLE` `"1"` each read also reads the primary. Production uses the default 100, which also
makes `compare` 1 in 100.

Read counters stay in the isolate and are written as one upsert after 60 s, or by the `*/1` cron.
With `TRUTH_COUNTER_SINK` `object`, they go to the counter sink after 300 s instead (see
[Counter sink](#counter-sink)).

| Kind | Meaning |
| --- | --- |
| `read.valid` | The copy answered. |
| `read.fallback`, `read.fallback.<state>` | The copy answered `unsynced`, `stale` or `deleted`, and the check used D1. |
| `read.slow`, `read.failed` | The object did not answer in time, or failed. The check used D1. |
| `cache.hit`, `cache.miss` | With `TRUTH_LOCAL_CACHE` `on`: the local answer cache answered, or the read asked the object. See [Local answer cache](#local-answer-cache). |
| `credential.hit`, `credential.miss` | With `TRUTH_LOCAL_CACHE` `on` and `HOST_TRUTH_SOURCE` `object`: a route credential check found an accepted credential in the local answer cache, or asked the object. See [Host credential entries](#host-credential-entries). |
| `read.verified`, `read.verify.failed` | A sampled primary read of a `valid` answer. |
| `mark.set`, `mark.failed` | A stale mark after a failed sync was set, or could not be set. |

Estimated D1 effect (not measured in production; from 7 h of D1 primary statements on 2026-12-03):
the host lookups were 297k (`HOST_COPY_CREDENTIALS_SQL`) and 159k (`#host`), about 1,090 a minute on
average. In `read` most of them become one object call and one replica read, so the primary loses
about 900 to 1,100 queries a minute at peak. The snapshot reads of the sync (263k) and the session
ticket checks (484k and 254k) stay.

## Read mode result (2026-12-05)

Measured on the D1 primary, 10 min before (09:20 to 09:30 UTC) and 10 min after (09:44 to 09:54 UTC)
the switch to `read`. Worker errors stayed 0 and `compare.host.*` stayed 0.

| Measure | Before | After |
| --- | --- | --- |
| D1 primary queries a minute | 4,438 | 4,697 |
| Host credential reads on the primary a minute | about 47 | about 57 |
| `host_truth_differences` upserts a minute | 0 | about 186 |
| Share of reads that went to D1 as `read.slow` | none | about 1 in 3 |

The estimate in [Read mode](#read-mode) was too high: the HostState credential copy already answered
most host credential checks, so only about 47 a minute reached the primary. In `read`, each isolate
writes its read counters once a minute, and these upserts cost more than the reads that the copy
removed. About 1 in 3 reads took more than `HOST_TRUTH_READ_WAIT_MS` (50 ms) and then used D1.
Production went back to `compare`, which keeps the copy current. Before a new switch to `read`,
write the read counters less often and find the cause of the slow reads.

## Local answer cache

`TRUTH_LOCAL_CACHE` `on` puts a cache of the Workers Cache API (`truth-answers`) in front of two
object reads in `read` mode: the session read of `SESSION_TRUTH_MODE` and the host credential read
of `HOST_TRUTH_MODE`. Production uses `on` (from 2026-12-08). The test environment uses `off`. `TRUTH_LOCAL_CACHE_TTL_S` sets
the life of an entry (default 30 s, at most 60 s). The 2026-11-28 decision permits a revoke delay of
at most 60 s.

- The cache keeps only a `valid` answer. It never keeps a refusal, a fallback or a failure.
- The key is a SHA-256 hash of `session:<id>`, `user:<id>`, `host:<id>`,
  `credential:<host ID>:<token hash>` or `hostsession:<host ID>:<session ID>`. A key holds no token.
- A session entry is used only for the same user, before `expiresAt`, inside the idle timeout, and
  when the change guard of [Session truth read](session-truth.md#read) is false. So a D1 change of
  the session or the user, from each path and in each location, stops the entry when the change
  list shows it.
- A host entry gives the same answer as the object. The Worker still compares the token hash of
  the request.
- A revoke purges the entry in the location where it runs: `#sessionsChanged` purges the
  `session:` key before the response, `sessionTruth.changed()` purges the `user:` key, and
  `#hostChanged` purges the `host:` key. A purge also writes a purge mark for one TTL, so an object
  read that started before the revoke cannot store its old answer after it.
- The object sync comes after the first purge, so a read between the two can still get the old
  answer from the object. Thus the `user:` and `host:` keys are purged again when the object sync
  ends, also when it fails.
- The Cache API is local to one location. Other locations keep the entry until its TTL ends
  (at most 60 s), inside the 60 s rule. A session entry stops sooner when the change list of that
  isolate shows the change.
- A Cache API failure is a miss. The read then asks the object, as with `off`.

Counters (same path as the other read counters): `cache.hit` (the entry answered, with no object
call) and `cache.miss` (no usable entry, the read asked the object). `off` writes neither.

The session read seldom gets a hit today, because the 10 min session cache in each isolate answers
first. The host read had no shared cache before. Before the switch (2026-12-08), 58% of the session reads were `read.slow`: about 30% of the requests come from Brazil, and their objects run in US East locations, about 110 ms away.

### Host credential entries

With `HOST_TRUTH_SOURCE` `object`, each host credential check asks the `HostState` object. The
route credential check (`assertHostCredential`: the Slack, Discord, Telegram, GitHub and webhook
routes, the Signal homes, the host live socket, and the push, notification, widget and live activity
routes) also uses the local answer cache:

- The key is `credential:<host ID>:<SHA-256 of the machine token>`, and the cache hashes it again.
  It holds no token. The value is only the time of the object answer.
- The check stores an entry only after the object accepted the token. It never stores a refusal,
  an outage, or an answer that the object source recalled from its outage cache.
- A live socket can use a recent outage answer that matches the token. The check never copies
  this answer to the isolate memo. A different token or a cached deletion can be out of date.
  In these cases the live route returns 503 with `Retry-After: 5` until it can verify the token.
  A fresh refusal still returns 401.
- The lookup also reads the purge mark of `host:<host ID>`. A credential revoke, a key rotation and
  a host delete go through `#hostChanged`, which purges that key before the object sync and again
  after it. So the next check in that location asks the object and gets the refusal.
- The entry time is the time before the object call. An object read that started before a purge
  cannot store an answer that the purge mark does not stop.
- A hit also fills the 30 s memo of the isolate with the entry time, so the memo does not make the
  answer older than one TTL.
- The host ticket check (`authenticateHost`, used by `issueHostTicket` and the other host
  operations) never uses these entries. It always asks the object.
- Other locations keep an accepted credential until the TTL ends (at most 60 s), inside the
  2026-11-28 rule.

Measured in `bun run test:host-truth-source` (one location, a new isolate for each request, after
one fill of the object): 10 checks of one credential make 10 object calls with the cache `off` and 1
with `on`. Each host ticket makes 1 object call, also when the credential is in the cache.

### Session ticket entries

Before this cut, each session ticket (`POST /v2/remote/sessions/<sessionId>/ticket`) called HostState
`readTruthSession` and AccountLive `sessionTruthTicket` at the same time. In production that was
about 2,200 HostState calls a minute, about 28% of all HostState calls. The `ticket-host` member of
`TRUTH_ADD_BACK_CUTS` keeps the HostState answer in the local answer cache. It is on in production
and off in env.preview and env.test. It needs the `ticket` cut, `HOST_TRUTH_MODE` `read` and
`TRUTH_LOCAL_CACHE` `on`.

- The key is `hostsession:<host ID>:<session ID>`. The value is the `valid` HostState answer: the
  session row (user, membership, role, sign-in hash, `expires_at`, `auth_epoch`, `signal_home`) and
  the copy bookmark.
- The ticket keeps only a `valid` answer (`TicketTruth.readHostSession` in `ticket-truth.ts`). It
  never keeps `unsynced`, `stale`, `deleted`, `missing`, `closed`, `inactive`, a slow call or a
  failed call. The old object path (`#signedInFromObject`) never writes an entry. So an object
  outage puts nothing in the cache.
- The entry time is the time of the ticket, before the object call.
- The lookup also reads the purge mark of `host:<host ID>`. These changes purge that key in the
  location where they run:
  - a session end: `#endObjectSession` purges it after the object ends the session, and the D1
    path goes through `#hostChanged`;
  - a member removal and a role change: `changeMembership` ends the sessions of that member and goes
    through `#hostChanged`;
  - a credential revoke, a key rotation and a host delete: through `#hostChanged`;
  - the end of all sessions of a user: through `#hostTruthChanged`.
- On a hit, the ticket does not call HostState. All the other rules of
  [Ticket truth](#ticket-truth) apply: the directory must agree with the answer, the bound check, the
  change list, and the AccountLive answer. The ticket signing refuses a session after its
  `expires_at` (`remoteSessionActive`), so an entry of an expired session gives no ticket.
- A sign-in revoke ends the remote sessions of that sign-in and only syncs the host
  (`remoteSessionEndPush`, `endRemoteSessionsOnHost`). It does not purge the key. The AccountLive
  call refuses these tickets: the sign-in that owns the remote session is revoked, so
  `sessionTruthTicket` does not answer `valid`.
- Other locations keep an entry until its TTL ends (30 s in production, at most 60 s), inside the
  2026-11-28 rule. Signal is the second check:
  - A session end sends `remote-session-ended`. Signal keeps the session ID for 24 h
    (`revokeSession`) and refuses each ticket of that session, also a ticket signed after the end,
    and closes its connections.
  - A credential revoke raises `auth_epoch` and sends `remote-auth-changed`. Signal keeps the new
    epoch and refuses each ticket with a lower epoch.
  - A member removal ends the sessions of that member, so Signal gets `remote-session-ended` for
    each one.

Counters (ticket truth counters): `ticket.host.cached` (the entry answered, with no HostState call)
and `ticket.host.read` (the ticket called HostState). The cut off writes neither.

Measured in `bun run test:host-truth-source` (one location, a new isolate for each request): 10
tickets of one session make 11 `readTruthSession` calls with the cut off (the first ticket makes 2)
and 1 with the cut on. After a session end, a member removal or a credential
revoke, the next ticket calls HostState. After a session end or a member removal, it is refused.

## Backfill

- Lazy: a sampled compare on an empty copy fills it from D1 and counts no difference.
- Read: in `read`, an answer `unsynced` or `stale` starts one background sync of that host (at most
  1 in 60 s for each host in each isolate).
- Sweep: the `*/1` cron reads up to `HOST_TRUTH_SWEEP` hosts after the cursor in
  `host_truth_sweep` and syncs them. With about 91k hosts and 50 hosts a run, one pass takes about
  30 h. Then the cursor starts again and `passes` increases.

## Counters

D1 table `host_truth_differences(day, kind, count)` (migration 0091). Each call writes at most one
row update (one upsert for all kinds). A read-only query shows them:

```sql
SELECT day, kind, count FROM host_truth_differences ORDER BY day DESC, kind;
SELECT cursor, passes, updated_at FROM host_truth_sweep;
```

| Kind | Meaning |
| --- | --- |
| `compare.<field>` | A sampled compare found a difference, and a sync from D1 changed the copy. This is the gate for the switch. |
| `stale.<field>` | A compare found a difference, but the copy was already current at the time of the sync (a race with a write). |
| `lag.session.ending` | A session that ends in D1 is still open in the copy. |
| `place.<place>` | Where a confirmed difference was found. |
| `repair.<change>` | The sweep changed a filled copy. A race with a write can count here; this is for information only. |
| `sweep.backfill`, `sweep.failed` | The sweep filled an empty copy, or the object call failed. |
| `refused.<field>` | A sync after a write was refused because the copy has a newer bookmark, and the copy has a different value. The Worker reads the host again and syncs once more. |
| `misordered.<field>` | The second sync was also refused with a different value. The copy keeps a value that D1 no longer has, so the bookmark order is wrong. |
| `sync.failed`, `check.failed`, `check.unconfirmed` | An object call failed during a sync or a compare. |
| `sync.deferred`, `sync.timeout` | Hosts that the lane sent to the outbox after its round limit, or after a round ran past its time limit. |
| `sync.stale-lane` | A caller found a lane runner older than 30 s, so the platform cancelled that runner. |
| `outbox.failed`, `outbox.repaired`, `outbox.dropped` | Result of the outbox retry. |

The object also keeps its own counts in `truth_difference`. `truthCopy()` returns them.

### Counter sink

The read counters (`read.*`, `mark.*`) are many, and in `read` mode each isolate wrote one upsert a
minute (about 186 a minute in production on 2026-12-05). `TRUTH_COUNTER_SINK` selects how they go
to D1:

| Value | Effect |
| --- | --- |
| `d1` (production and `preview`) | Each isolate writes its read counters to D1 with one upsert. This is the earlier behaviour. |
| `object` (`test`) | Each isolate sends its read counters to one `TruthCounterSink` object (binding `TRUTH_COUNTERS`, objects Worker). The sink writes the sum of all isolates to D1 with one batch about once a minute. |

The sink uses the same upsert into `host_truth_differences`, so the gate queries do not change. The
difference kinds (`compare.*`, `stale.*`, `check.*` and the others in the table above) do not go
through the sink and stay exact. When the sink call fails or takes more than 5 s, the isolate writes
to D1 directly. The retry, memory and double-count rules are in
[session truth counter sink](session-truth.md#counter-sink). The E2E
(`bun run test:host-truth-shadow`) checks that the sink holds the counts until its flush, that the
flush writes the exact counts, and that a failed sink call writes to D1 directly, for both tables.

## Write budget (object SQLite rows, measured by the E2E)

The truth tables use `WITHOUT ROWID`, so a row with a text primary key writes 1 row and not 2.

| Action | Rows |
| --- | --- |
| First write, fills the copy (3 tables, host, 3 memberships) | 10 |
| Credential rotation | 1 |
| Invitation created | 0 |
| Membership added | 1 |
| Session start | 1 |
| Session start with an open session | 0 |
| Session ticket, host ticket, reconnect, route (reads) | 0 |
| Host socket close and reconnect within 3 s (KV writes counted) | 0 |
| Session end | 1 |
| Membership removed with an open session | 2 |
| Session ended by the sign-out trigger, copied by the event delivery | 1 |
| Host deleted (host, 2 memberships, 1 session) | 4 |
| Compare on an empty copy (3 tables, host, 2 memberships) | 9 |
| Compare, first difference (difference table, count, repair) | 4 |
| Compare, next difference (count, repair) | 2 |
| Read mode: valid read, slow read, sampled verify with no difference | 0 |
| Read mode: first stale mark (mark table 2, mark 1) | 3 |

D1 writes: 0 on each normal action. 1 counter upsert for each compare that finds a difference. 1
outbox insert (and 1 counter upsert in the same batch) only when an object call fails, or when a
lane round is deferred or runs past its time limit. 1 counter upsert for each stale lane.

## Ticket truth

Step 5.3, part 3. `TICKET_TRUTH_MODE` (`off`, `compare`, `read`) lets the session ticket and the
session start get their answer from the objects, with no D1 query. It is `read` in production
(from 2026-12-12, `compare` before) and `off` in `env.preview` and `env.test`. It works only when `HOST_TRUTH_MODE` and `SESSION_TRUTH_MODE` are each
`shadow`, `compare` or `read`, because these keep the copies current. Code:
`apps/auth-api/src/server/ticket-truth.ts`. E2E: `apps/auth-api/scripts/ticket-truth-e2e.ts`
(`bun run test:ticket-truth`).

| Route | D1 statements in `off` | Object answer in `read` | Writes that stay in D1 |
| --- | --- | --- | --- |
| Session ticket (`POST /v2/remote/sessions/<sessionId>/ticket` and the browser API) | One `signedInSessionSql` read on the replica, then on the primary when the replica has no settled row. | HostState `readTruthSession`: the open session, the active membership, the role, `auth_epoch` and `signal_home`. AccountLive `sessionTruthTicket`: the caller (token hash or access-token session ID) and the sign-in that owns the remote session. | `last_used_at` at most once a UTC day (`updateSessionActivity`). |
| Session start (`POST /v2/remote/sessions` and the browser API) | `START_SESSION_MEMBERSHIP_SQL` on the replica, then on the primary. For a new session: one batch (`UPDATE` of expired sessions, `INSERT OR IGNORE`). | HostState `readTruthStart`: the active membership and role, and the open sessions of this user and sign-in. AccountLive `sessionTruthTicket`: the sign-in is valid. | The batch for a new session: one row for each session start. |
| Host ticket (`POST /v2/remote/hosts/<hostId>/ticket`) | No change in this step. The HostState credential copy (`HOST_STATE_MODE`) and the host truth read mode already answer the credential. | None in this step. | None. |

The session ticket request has no host ID. The Worker finds the host in a session directory: the
session ID gives the host ID, the user ID and the sign-in hash. These 3 values of a remote session
never change, so an entry never becomes wrong. The Worker adds an entry when D1 or the start route
gives a session. It keeps up to 10,000 entries in the isolate and puts each entry in the Cache API
(`remote-session-directory`, 7 days). A missing entry goes to D1 (`ticket.fallback.directory`).

The Worker uses the object answer only when each of these is true:

1. The directory entry exists, and its user and sign-in hash agree with the HostState answer.
2. HostState answers `valid`: the copy is synced, has no stale mark, and has the open session with
   an active membership. Other answers are `unsynced`, `stale`, `deleted`, `missing`, `closed` and
   `inactive`.
3. AccountLive answers `valid`: the copy is synced, has no stale mark, the caller is valid, and the
   sign-in that owns the remote session is valid.
4. The session cache change list is loaded, and it shows no change of the caller, of the owner
   sign-in or of the user at or after the AccountLive sync time minus 2 s. A revoke in this isolate is
   seen at once. A revoke in another isolate is seen within one change list poll (30 s).
5. The D1 bookmark of the client is not used to refuse the object answer. A D1 bookmark is for
   the full database, so each write to any row makes it newer than the copy bookmark, which changes
   only when the host syncs. Each mode counts a newer client bookmark (`<route>.newer`). Before
   2026-12-12, `read` sent these requests to D1, so about half of all tickets and starts would have
   read D1. On 2026-12-12, `compare` gave `ticket.newer` 9,170 with `ticket.compare.same` 8,060,
   `missing` 16, `extra` 0 and no `diff.*`, and `start.newer` 344 with `start.compare.same` 304,
   `extra` 0 and no `diff.*`. The rules above protect a client from its own writes: revoking writes
   sync the copy inline or set the stale mark (rules 2 and 3), and an added session or member that
   the copy does not have gives an answer that is not `valid`. `start.compare.extra.new` (1 on
   2026-12-12) is not a wrong answer: the compare starts before the D1 insert of a new session, and
   the object can read the session that the same request has just added.
6. For a bound browser sign-in, the caller is the sign-in that owns the remote session.
7. For a start: the role is allowed, and the copy has exactly one open session for this sign-in.

In each other case the route reads D1 as in `off`. An object that does not answer in
`TICKET_TRUTH_READ_WAIT_MS` (production value `50`) races D1, and the first usable answer wins
(`*.slow`). Each object call stops after 2 s. No answer of an object can refuse a request: only D1
refuses. For `unsynced`, `stale` and a change guard hit, the Worker syncs the host or the user again,
at most once each 60 s for each host or user in one isolate.

Revocations in `read`: a member removal, a role change, a credential change, a session end and a
sign-out of all sessions sync the host copy inline (limit 1 s) before the response, as host truth
`read` does. When the sync fails, the stale mark sends the next read to D1. A sign-in revoke changes
the session cache change list and syncs the AccountLive copy. The E2E drops all background work after
a revoke and after a member removal, and shows that the next ticket is refused.

`compare` runs the D1 path and, on 1 in `TICKET_TRUTH_SAMPLE` requests, asks the objects in the
background and counts the result: `ticket.compare.<kind>` and `start.compare.<kind>`, where the kind
is `same`, `same.refused`, `same.new`, `missing`, `extra`, `extra.new` or `diff.<field>`. `extra`
means that the objects accepted a request that D1 refused. It must stay 0 before a switch to `read`.
In `read`, 1 in `TICKET_TRUTH_SAMPLE` object answers is checked against the D1 primary in the
background (`ticket.verify.<kind>`). Other kinds: `ticket.valid`, `start.valid`,
`<route>.fallback.<reason>`, `<route>.newer` and `<route>.slow`.

The counters stay in the isolate and go to `host_truth_differences` through `sendTruthCounts`, the
same path as the host truth read counters. With `TRUTH_COUNTER_SINK` `d1`, the isolate writes one
upsert after 5 min, or with the `*/1` cron. The 1-minute upsert of the host truth read counters cost
more than it saved (see [Read mode result](#read-mode-result-2026-12-05)). With `object`, the isolate
sends them to the counter sink after 300 s, and goes to D1 directly when the sink fails.

Object rows written: 0 for each ticket and start read. The E2E measures this.

Measured in the E2E (local workerd): a valid session ticket makes 0 D1 statements in `read` and 1
replica statement in `off`. A start of a known session makes 0 D1 statements in `read` and 1 to 3 in
`off`.

## Object source

Plan item B1. `HOST_TRUTH_SOURCE` (`d1`, `drain`, `object`) makes HostState the source of truth for
the open remote sessions of its host. It is `object` in production (from 2026-12-13, `d1` before)
and `d1` in `env.preview` and `env.test`. The
object source is on only when the value is `object` or `drain`, `HOST_TRUTH_MODE` and
`TICKET_TRUTH_MODE` are both `read`, and `HOST_STATE` is bound. Code:
`apps/auth-api/src/server/host-truth-source.ts` (Worker side), `host-truth-outbox.ts` (D1 copy),
`truth-answer-cache.ts` (cached answers) and `host-state-object.ts` (alarm). E2E:
`apps/auth-api/scripts/host-truth-source-e2e.ts` (`bun run test:host-truth-source`).

### Data that the object owns

| Data | Write | Read in the object source |
| --- | --- | --- |
| Open remote sessions (start, end) | HostState first (`startTruthSession`, `endTruthSession`), in one SQLite transaction with an outbox row. | HostState only. |
| Host credential (`auth_epoch`, token hash, device key, Signal home) | D1 first, then the inline sync, as in `read`. | HostState only. |
| Memberships and roles | D1 first, then the inline sync, as in `read`. | HostState only. |
| Accounts and sign-ins (`users`, `auth_sessions`) | D1 (account data). | D1 replica, then primary. |

The host name, logo and other display columns stay in D1. `authenticateHost` reads them from the
replica after the object accepted the credential.

### Outbox format

Table `truth_outbox` in HostState, created on first use: `session_id` (primary key), `host_id`,
`user_id`, `membership_id`, `auth_session_hash`, `started_at`, `expires_at`, `ended_at`,
`queued_at`, `version`. A start adds a row with `ended_at` null. An end sets `ended_at` and adds 1 to
`version`. Table `truth_flush` keeps the time of the last copy. A new session writes 2 object rows
(the session and the outbox row); a start that finds the open session writes 0.

### Copy to D1

The alarm copies the outbox at `max(oldest queued_at, last copy) + 5 min`: at most one copy for each
host in 5 min. One copy is one D1 batch of statements of up to 100 rows each (`COPY_SESSIONS`), at
most 1,000 rows. A session start or end makes no D1 write. With the `batch` cut, the alarm copy goes
through `HostCopySink`, which writes the copies of many hosts in one batch with the same rules (see
[Add-back cuts](#add-back-cuts)). Each host gets the bookmark of that batch.

- **Ordering.** The batch writes ended rows before open rows, then by queue order.
- **Idempotency.** The copy is an upsert on `session_id`. `ended_at` only goes from null to a time
  (`coalesce`), so a second copy of the same row changes nothing. After the batch commits, the
  object deletes only the rows whose `(session_id, version)` it copied. An end that arrives during
  the copy has a new version and stays for the next copy.
- **Divergence.** D1 does not copy a row whose membership or user is not in D1. It ends an open row
  whose sign-in is not valid in D1, whose membership is not active in D1, or that has another open
  session of the same user and sign-in.
  The copy reads the result (`RETURNING`), and marks the object stale when an open row did not stay
  open. The next read syncs the object from D1.
- **Failure.** A failed batch leaves the rows in the outbox. The retry uses exponential backoff with
  jitter (30 s to 30 min, 8 tries, then 60 min). The retry count is kept in memory.
- **End events.** The same batch adds one `remote-session-ended` event to `remote_auth_events`
  for each open outbox row that D1 did not keep open (`END_EVENTS`). The trigger of migration 0018
  sees only the rows that are in D1 when the revoke runs, so a session that was only in the object
  gets its event from the copy. A copy that commits but is not deleted from the outbox can send a
  second event for the same session.
- **Pushed end events.** With `AUTH_EVENT_PUSH` `on`, an end on the object source
  (`#endObjectSession`) does not insert a `remote_auth_events` row. The Worker sends the event to
  each Signal home and writes a row only for a home that did not store it. The host truth sync of
  the host runs before the push. See [Auth event push](auth-event-push.md).
- **Copy before a revoke.** A member removal, an owner transfer and a host delete copy the host's
  outbox (`flushTruth`) before their D1 batch, so that their statements and the trigger see every
  session.
- **Sync.** A D1 snapshot does not remove or change a session that is in the outbox.
- **Sync after a copy.** The copy batch runs in a D1 session (`first-primary`), and the object keeps
  the bookmark of the batch in memory. A snapshot with an older bookmark does not change the
  sessions of the object, because its D1 read can miss the copied rows. A snapshot with the same or a
  newer bookmark is applied in full, also when it comes less than 2 s after the copy. Thus the sync
  after a member removal, which always runs just after the copy, ends the sessions of the removed
  member at once. A snapshot does not set the stale mark. Only when the object does not know the
  bookmark (after an eviction, or when D1 gives no bookmark) does it use the time order: a snapshot
  read less than 2 s after the copy does not change the sessions.

The alarm slot is shared with the host presence alarm. The object keeps the presence due time in
memory only, so that a host disconnect and reconnect write 0 rows, KV included. The alarm is set to
the earlier of the two times. After an eviction the object does not know the presence time: an
alarm that is at most 3 s ahead counts as a presence alarm, and an outbox alarm that runs with no
host socket sets the presence check again for 3 s later.

### Reads when the object does not answer

The objects Worker marks `HostState.readTruth`, `readTruthSession` and `readTruthHostSessions`
as safe to repeat. If the connection fails after one of these reads starts, Cloudflare can
[retry the read](https://developers.cloudflare.com/durable-objects/best-practices/automatic-retries/)
within its existing retry limits. This does not mark socket upgrades, session changes or
outbox writes as safe to repeat.

The first `readTruth` for a host WebSocket upgrade has a 5 s limit. Other reads keep the 2 s
limit. For `unsynced` and `stale` the Worker syncs the host inline and asks once more with
the 2 s limit. When the object does not answer, the Worker uses the last answer for the same host
or session in this location, when it is at most 60 s old. Else it refuses with 503
`host_truth_unavailable` and `Retry-After: 5`. The Worker never reads the D1 copy of a session in
the object source. For the upgrade it checks the age of the answer after the wait.

The cached answers stay in the isolate (up to 10,000) and in the Cache API (`truth-answers`, 60 s).
The object source does not use the [local answer cache](#local-answer-cache) (`truth-local-cache.ts`).
That cache is on only with `TRUTH_LOCAL_CACHE` `on`, so the outage fallback would stop when it is
off. It has no isolate copy, so each object answer would add a Cache API write. Its `host:` key
already holds another value in `read` mode.

### Joined host and session read

When one request needs the host credential and one or more sessions of the same host, the Worker
asks HostState once: `readTruthHostSessions(sessionIds, now)` gives the `readTruth` answer and the
`readTruthSession` answer of each session, in the order of the IDs. `hostSessions` in
`host-truth-source.ts` applies the same rules to each answer as the two old calls: the 2 s limit,
one inline sync for `unsynced` and `stale`, and the cached answer when the object does not answer.

| Request | Old object calls | Object calls now |
| --- | --- | --- |
| Push to a phone (`notification`, `android-notification`, `android-live-update`) when the isolate does not know the credential | 2 (`readTruth`, `readTruthSession`) | 1 |
| Push to a phone when the isolate knows the credential | 1 (`readTruthSession`) | 1 (`readTruthSession`) |
| `validate-batch`, for each host with more than one claim (host claim and session claims) | 1 + N | 1 |
| `validate-batch`, a host with one claim | 1 | 1 (the old call) |

The push routes keep their order of answers: 401 for a bad credential, then 503 when the relay is
off, 429 for the rate limit, and 410 when the session is not open. The joined read happens before
the rate limit check. The sign-in check (`#objectSessionsLive`) still happens after the rate limit
check, so a sign-in revoke between the read and the send still refuses. A push keeps the session
answers in the answer cache only when the host answer is valid and the credential matches. A bad
credential thus cannot fill the cache with session IDs that the caller selects.

The objects Worker is deployed before the account Worker. An account Worker can still call an
objects Worker that does not have the method, for example during a rollback of the objects Worker.
The runtime then throws a `TypeError` ("The RPC receiver does not implement the method"). The
Worker then uses the two old calls, and does not try the joined read from this isolate for 60 s.
Other errors and a slow answer follow the usual rules above.

### Session lookup for a ticket

The session ticket request has no host ID. The Worker first reads the session directory of its
location. On a miss, one D1 statement reads the host of the session in `remote_sessions` and the
hosts of the active memberships of the caller (index `remote_memberships(user_id, status)`): first
the replica, then the primary, as before. When D1 has the session, the Worker asks only that host.
Else the session can be in the outbox of an object in another location: the Worker asks the object
of each of the caller's hosts, at most 6 at the same time. The first `valid` answer decides, and the
Worker writes the host in the directory, so this location asks only that object for the next ticket.
When no object answers `valid` and one of them does not answer, the Worker uses the cached-answer rule
above, else it refuses with 503 `host_truth_unavailable`. A caller with many hosts makes one object
call for each host on the first ticket in a location.

### Readers of the D1 copy

Admin pages, crons, member lists and other D1 readers see a session start or end up to 5 min late,
or later while a copy fails. The D1 writers that end sessions (member removal, sign-out of all
sessions, the revoke trigger) stay on D1 and reach the object through the inline sync.

### Add-back cuts

`TRUTH_ADD_BACK_CUTS` (`truth-add-back-cuts.ts`) lowers the main D1 queries that the object source
adds back. It is `list,notices,list-store,hosted-list,claim,hosted-lifecycle,credits,start,owner,activity,register,ingress,ticket,flush,batch,members,host-d1-read,ticket-host` in production (`list` from 2026-12-07, `start`, `owner`, `activity`, `register` and `ingress` from 2026-12-13, `ticket`, `flush`, `batch` and `members` with `HOST_TRUTH_SOURCE` `object`, `ticket-host` from the first deploy after 2026-12-15, the others from 2026-12-12), `list-store,hosted-list,claim,hosted-lifecycle,credits` in env.test and `off` in env.preview
of `wrangler.jsonc`. The value is `on` (all cuts), `off`, or a list of
cut names separated by commas. The members `host-d1-shadow`, `host-d1-compare` and `host-d1-read` are not cuts: they
select the mode of the host D1 split (see [Host D1 mode](host-d1.md#mode)). `truthAddBackCuts`
ignores them, and `on` does not select them:

- **`ticket`.** With the object source and `TICKET_TRUTH_MODE` `read`, a session ticket asks the
  objects first (`TicketTruth.session`: the directory, the session change feed, HostState
  `readTruthSession` and AccountLive `sessionTruthTicket`). When they answer, the ticket makes no
  main D1 read: the account read on a replica and on the primary, the session host read and the
  sign-in owner read do not run. The usual answer rules apply: a revoke in the change feed, an ended
  session, an inactive membership or another user refuses. When the objects do not answer, the
  ticket uses the old object path (`#signedInFromObject`). The `/v1/live` ticket in AccountLive uses
  the same path; AccountLive reads its own session copy for its user without a call to its stub.
- **`ticket-host`.** With the `ticket` cut and `TRUTH_LOCAL_CACHE` `on`, `TicketTruth.session` keeps
  the HostState `readTruthSession` answer in the local answer cache. The AccountLive call stays on
  each ticket. See [Session ticket entries](#session-ticket-entries).
- **`flush`.** The copy batch has only `COPY_SESSIONS`. The object reads the `RETURNING` rows, and
  a second batch (`CLOSED_END_EVENTS`) runs only when an open outbox row did not stay open. Each
  such row carries its close time: the `ended_at` that D1 returned, or the copy time when D1 has no
  row. The event is added only when D1 still has that same `ended_at`, so a retry after a failed
  second batch adds the event once with the first close time. The event ID is
  `session-ended:<session>:<close time>`, and the insert skips an ID that exists. So a retry after a
  second batch that wrote its rows but did not report it adds no second event. A row that D1 ended before the object
  queued it (`ended_at` earlier than `queued_at`) gets no event from the copy: the D1 writer that
  ended it already sent one. A normal copy is 1 statement instead of 2. The stale mark rule does not
  change.
- **`notices`.** With `HOST_LIST_COPY_MODE` `on`, a host register, rename or hide tells each active
  member that the server list changed (`#serversChanged` in `remote-control-plane.ts`). The cut reads
  the members with `first-primary`, tells AccountLive with the D1 bookmark, and pushes the notice to
  Signal with `OpenBot-Auth-Event-Store`. A D1 row in `remote_auth_events` is written only for a
  Signal home that does not answer `OpenBot-Auth-Event-Stored: 1`, and a retry row only for a user
  that AccountLive did not reach. The notice is not critical: it only makes a client read its server
  list sooner, and the D1 row stays for each home that did not store it. A member removal keeps its
  own event row, so this cut does not change removal. The cut also needs `AUTH_EVENT_PUSH` `on`. When push is off,
  the old path writes the event row.
- **`start`.** With `SESSION_TRUTH_SOURCE` `object`, a session start finds the owners of the session
  tokens in the session directory and AccountLive (`#liveTokenOwners`), not with the replica
  `auth_sessions` read. AccountLive still refuses a revoked sign-in.
- **`owner`.** The owner of a session token (user and sign-in ID, not the token) is kept in the colo
  Cache API (`session-token-owners`, key: the SHA-256 of the token kind and hash, 7 days). It is
  written at sign-in and after a directory read. A hit skips the directory read on D1. The cache
  gives only the owner: AccountLive still checks that the sign-in is valid, so a revoked sign-in or
  an ended session stays refused, and a token of another user does not match.
- **`batch`.** An alarm copy of HostState goes to `HostCopySink` (`host-copy-sink-object.ts`)
  instead of to D1. The sink has 4 shards (`host-copy-<n>`, FNV-1a of the host ID). Each shard keeps
  the copies of 2 s, or until 1,000 rows wait, in memory, and writes them with one
  `copyHostTruthGroups` batch: the ended rows first, then the open rows, with the same end event rules
  as `flush`. When the shared batch fails, the sink copies each host alone, so one bad host does not
  stop the others. Each host gets its own result. A host whose copy fails keeps its outbox rows and
  alarm, and retries with backoff. When the sink call fails, HostState copies directly. A forced copy
  (`flushTruth`, a member change) does not use the sink. The sink keeps no SQLite rows. The D1 copy
  can be up to 2 s later.
- **`activity`.** The AccountLive activity copy (`ACTIVITY_TRUTH_MODE` `object`) goes to the same
  sink, keyed by the first sign-in ID, and writes `last_used_at` in one statement for each window.
  The same failure rules apply: a failed window copies each account alone, and a failed sink call
  copies directly. The copy does not change `revoked_at`.
- **`members`.** With `MEMBERSHIP_TRUTH_MODE` `read` and the `notices` cut (with `AUTH_EVENT_PUSH`
  `on`), the server list notice of a host register or rename (`#activeMembersChanged`) gets the
  active members from HostState (`readTruthMembers`), not with the `first-primary` read of
  `remote_memberships`. The answer has the user IDs of the `active` rows of `truth_membership` and
  the D1 bookmark of the copy that the object applied. A register and a rename sync the host inline
  before they ask (see [Purge rules](#purge-rules)), so the bookmark is at or after the write, and
  AccountLive reads a replica that is at least that new. A logo, appearance or plan change does not
  sync the host first, so its bookmark can be older than the write: these paths keep the D1 member
  read. On `unsynced` or `stale` the Worker syncs the host from the D1 primary inline and asks again.
  When the object still does not answer, the Worker does not read D1 and uses no cache: the notice is
  not sent. The register or rename succeeds without the notice, as when the D1 member read fails
  today. The counters are `membership.members.object` and `membership.members.unavailable`. Deploy
  the objects Worker with `readTruthMembers` before the cut is on: an old objects Worker fails the
  call, so no notice is sent.
- **`list`.** With `EXTENSION_SIGN_IN_LIST_MODE` `object`, a miss of the extension sign-in list in
  AccountLive reads a D1 replica, not the primary. D1 stays the truth of the list, so this is not a
  switched read. Each create, answer, deny and unsnooze gives AccountLive the D1 bookmark of its
  write (in memory, no SQLite row). The miss read starts at the newer of that bookmark and the client
  bookmark, so a request that was just made shows at once and an answered request goes away. When
  AccountLive has no bookmark (a new or evicted object), the read uses the request replica session,
  as with the mode off. `apps/auth-api/scripts/extension-sign-in-list-e2e.ts` checks it.
- **`list-store`.** With `EXTENSION_SIGN_IN_LIST_MODE` `object`, AccountLive keeps an empty extension
  sign-in list in SQLite (`sign_in_list`, 1 row) for 24 h, so a list after an eviction or a
  hibernation does not read D1. Each sign-in notice clears it, and a poll of a waiting request that
  the list does not show clears it too. The cut is on in production (from 2026-12-12) and in env.test. See
  [Stored empty list](extension-sign-in.md#stored-empty-list).
- **`hosted-list`.** The hosted server list (`GET /v2/hosting/servers/`) keeps the servers of each
  owner in the colo Cache API for 5 s. See
  [Hosted server list cache](hosted-server-d1-cuts.md#hosted-server-list-cache).
- **`claim`.** This cut lowers the primary statements of the `remote_auth_events` delivery
  (`remote-control-plane.ts`). A flush (`#flushAuthEvents`) that has no leased event and no unleased
  row does not claim. Before the cut, each such flush ran one claim `UPDATE` on the primary. A host
  register made one such flush after the flush of the member notice. Due rows and rows with an
  expired lease stay for the `*/1` cron, as before. Also, a host register gets its
  `remote-auth-changed` row back from its batch (`INSERT ... RETURNING`), so the delivery does not
  read the row again by event ID. The row is still in the same batch as the `auth_epoch` increase,
  and the request sends it at once. When the isolate stops before the send, the lease ends after 2
  minutes and the cron sends the row, as before the cut. `bun run test:auth-event-push` checks a
  register with the cut on and off.
- **`hosted-lifecycle`.** The hosted server activity report and the pool machine poll make fewer
  main D1 queries. The cut is on in production (from 2026-12-12) and in env.test. See
  [Activity report and pool poll](hosted-server-d1-cuts.md#activity-report-and-pool-poll).
- **`credits`.** A credit action that changes a balance tells AccountLive about the `credits` topic
  (`withAccountLiveCredits` in `account-live.ts`). Without the cut, the Worker first reads `SELECT 1`
  in a `first-primary` session of the main D1 to get a bookmark. With the cut, the Worker sends no
  bookmark (null) and makes no main D1 read when the billing D1 truth of this isolate is settled on
  `BILLING_DB` (`settledD1SplitTruth` in `d1-split-route.ts`): the cached truth is `billing` with the
  60 s settled TTL, so the mode is `write`, `closed` is 0, `reverse` is 1, `hold` is null and the
  sync is current. Then the credit rows are only in `BILLING_DB`, and a main D1 bookmark does not
  apply to them. A credit action does not write the main D1 rows that the credits state reads
  (`billing_subscriptions`, `licenses`, `remote_hosts`, `remote_memberships`). A null bookmark does not
  change the bookmark of AccountLive or of the client. When the truth is `main`, has a hold, is not
  settled, or is not in the isolate cache, the Worker reads the bookmark as before. The cut is on in
  production (from 2026-12-12) and in env.test.
- **`register`.** This cut lowers the primary statements of a host register (`registerHost` in
  `remote-control-plane.ts`). One primary statement reads the host, the membership of the caller and
  the hosted server reservation. Before the cut, these were three statements. The reservation is
  always read from the primary. The hosted absence cache is used as before when there is no
  reservation row. When the read shows that the caller is the active owner of the host, the register
  does not write the owner membership again. Then the host write has a condition: the caller must
  still be the active owner. When an owner transfer or a host removal occurs between the read and the
  write, the host write changes no row, and the register is refused with `host_owner_mismatch`. The
  credential does not change and the owner membership does not come back. One statement reads back
  the host and the active membership of the caller. The ownership checks, the reservation rule, the
  credential rotation, the `DELETE` of the key handovers and the `remote-auth-changed` row do not
  change. The cut is on in production (from 2026-12-13) and off in env.test and in env.preview.
- **`ingress`.** This cut moves the reads of a host ingress ticket (`issueIngressTickets` in
  `remote-control-plane.ts`, `POST /v2/remote/hosts/$id/ingress-tickets`) off the primary. A POST
  request reads the primary. Thus, before the cut, each ticket read the home row (`SELECT signal_home,
  ingress_signal_home FROM remote_hosts`) and the route batch on the primary. With the cut:
  - The home row (`#ingressHomeRow`) comes from the session at the client bookmark. When the host
    sends no bookmark, the home row comes from a replica session (`first-unconstrained`). When that
    session has no row, the Worker reads the primary. The home row is not an auth check. A replica
    home that is less than 1 s old is the same risk that the colo cache of the homes
    (`SIGNAL_ROUTE_CACHE_TTL_S`) and `ingressHome` accept now: one ticket can use the old home, and
    the Worker can write `ingress_signal_home` one more time.
  - When the ticket asks only for webhook and Telegram routes, the route batch runs in the session at
    the client bookmark when the host sends `X-OpenBot-D1-Bookmark`. That session shows all the writes
    that the host saw before. Thus, a route
    that the host registered is in the ticket. The desktop host sends the bookmark that it got from
    its last account request. When the host sends no bookmark, the route batch stays on the primary.
    The reason is the webhook route: after a host registers a webhook route
    (`host-events-service.ts`), it calls `WebhookRelay.refresh()` at once. This reconnects the ingress
    socket and asks for a new ticket less than 1 s after the primary write. The host does not ask
    for a ticket on a timer, and Signal resumes the ingress socket with the routes of the old ticket.
    Thus, a replica that does not have the new route yet keeps the route out of the ticket until the
    next reconnect, and Signal sends 503 for that route. A replica read without a bookmark is not
    safe for this case. A ticket that also asks for Slack or Discord routes reads all routes on the
    primary: the browser writes those routes in the OAuth callback, and the host bookmark does not
    show that write.
  - The webhook query compares `account_id` with the `owner_user_id` of the authenticated host, not
    with a subquery on `remote_hosts`. The ticket signs the same value as `userId`. Thus, the owner
    guard uses no replica data. The host authentication (`authenticateHost`) does not change.
  - A route that is removed less than 1 s before the ticket can be in a ticket from the session. A
    primary read can also occur just before a remove, so this is not a new risk. Signal removes a
    webhook route that has a `linkedAt` before the revoke (`#webhookRouteFloor`). Signal adds a new
    Telegram chat to the ingress socket directly (`linkTelegramChat`), so the ticket does not have to
    show a new chat.
  - The cut is on in production (from 2026-12-13) and off in env.test and in env.preview.

`apps/auth-api/scripts/truth-add-back-cuts-e2e.ts` (`bun run test:truth-add-back-cuts`) runs the same
checks with the cuts on and off. With the cuts on, a warm ticket makes no main D1 read and an open
copy is one statement. With the cuts off, these two budget checks fail. Both sides refuse a ticket
after a sign-in revoke, a session end and a member removal, give one end event for a session whose
sign-in was revoked before the copy, and give one end event after a failed end event batch and a
retry. For the other cuts, the script checks:

- `batch`: 4 copies on one shard write 1 statement. The shared copy writes the open sessions and
  empties each outbox. A sign-in revoked before the copy and a member removed in D1 close the
  session with one end event. A failed copy keeps its rows and alarm, does not stop a host on the
  same shard, and a retry copies the rows.
- `activity`: 4 accounts on one shard write 1 statement, only their use times change, and a revoked
  sign-in stays revoked. A failed copy stays queued, and an account on the same shard is copied.
- `notices`: a stored notice writes no D1 row and goes to the members of the host only. When Signal
  is down, one row with a retry is written. With `AUTH_EVENT_PUSH` off, the notice keeps its D1 row. A removed member cannot hide the host and gets no notice.
- `start`: a warm start reads no owner from D1, and a revoked sign-in cannot start.
- `owner`: a start after the directory is empty reads no owner from D1. A token hash of another user
  and a revoked sign-in stay refused after a colo hit.
- `members`: a register reads no active member list from D1, each active member gets the notice
  and a removed member does not. Without `MEMBERSHIP_TRUTH_MODE` `read`, the register keeps the D1
  read. A plan change keeps the D1 read. With HostState down, a register succeeds, sends no notice and
  reads no member list from D1, and a plan change reads the members from D1. With the cut off, both
  read the members from D1.
- `credits`: with a settled `billing` truth, a credit change reads no main D1 bookmark, and
  AccountLive gets the `credits` change. With the truth `main` or with a hold, the change keeps the
  `first-primary` bookmark read. With the cut off, each credit change reads the bookmark.
- `register`: a repeat register of an owned host with its stored credential makes 1 statement
  (3 with the cut off). A repeat register with a new credential makes 8 statements (11 with the cut
  off), writes no owner membership, rotates the credential and increases the auth epoch. A first
  register makes the host and the owner membership. A member that is not the owner and a host that
  another account reserved, or that has a deleted reservation, are refused on both sides. An owner
  transfer between the read and the write is refused on both sides and does not give the owner role
  back. A host removal between the read and the write is refused with the cut on and gives no owner
  membership. With the cut off, the register gives the owner membership back.
- `ingress`: with a client bookmark, a ticket reads the home row and the webhook routes from no
  primary session. Without a bookmark, a ticket reads the home row from no primary session, and the
  routes come from the primary. Each ticket has only the routes of the host owner and no revoked
  route. When the replica session has no home row, the ticket reads the primary and keeps the stored
  home. A wrong machine token gets no ticket. With the cut off, the two checks of the primary reads
  fail.

Each budget check fails with the cuts off. [Truth switch add-backs](truth-switch-add-backs.md) has
the measured effect.

### Switch and rollback

1. Before the switch: `HOST_TRUTH_MODE` and `TICKET_TRUTH_MODE` are `read`, the sweep has backfilled
   every host, and the compare counters show no difference. A host that is `unsynced` at the switch
   syncs from D1 inline on its first read.
2. Switch: set `HOST_TRUTH_SOURCE` to `object`.
3. Rollback, step 1: set `drain`. The Worker still uses the object, and the gap is 0: each write and
   each read schedules the copy at once. A host with no request copies at its alarm, at most 5 min
   later.
4. Rollback, step 2: after more than 5 min, plus the retry time if copies failed, set `d1`. In `d1`
   an outbox that is not empty still copies at its next alarm.

The E2E shows each step: 0 D1 writes for a start, the alarm copy, the cached answer and the 503, and
`drain` then `d1`.

## Membership truth

`MEMBERSHIP_TRUTH_MODE` (`membership-truth.ts`) moves the role checks of the control plane
(`#requireRole`) from D1 to the membership rows of the host truth copy (`truth_membership`). The
HostState RPC is `readTruthMembership(userId)`. It answers `unsynced`, `stale`, `deleted`, or
`valid` with the active membership of the user or none. The mode works only when `HOST_TRUTH_MODE`
is not `off` and `HOST_STATE` is bound.

| Mode | Behavior |
| --- | --- |
| `off` | `env.test` and `env.preview`. The role checks read D1 as before, with the same queries. |
| `compare` | Production until 2026-12-13. The role check reads D1 and gives the D1 answer. After the response, the Worker asks the object and counts the result. |
| `read` | Production (from 2026-12-13). The role check reads the object. It does not read D1 and never falls back to D1. |

### Reads that move

In `read` these role checks use the object: `listMembers`, `listInvites`, `hostAsset`,
`pendingOwnerTransfer`, `createInvite`, `assertHostOwner`, `setHostLogo`, `setHostAppearance`,
`emailableInvite`, `revokeInvite`, the actor check of `changeMembership`, `createOwnerTransfer`,
`cancelOwnerTransfer`, the actor check of `endSession`, `removeOwnedHost` and `setHostHidden`.

### Reads that stay on D1

- The membership reads inside a write that decides security: `acceptInvite`, `joinByCompanySignIn`,
  the target row of `changeMembership`, the membership reads of `registerHost`, and the session row
  and target role reads of `endSession`. The copy cannot prove these answers in the same
  transaction as the write.
- The read-back after `registerHost` (`#requireRole(..., "written")`) reads the primary.
- The member list with user names and emails. The copy has no user data.
- Presence (`activeMembers` in `host-live.ts`). This mode does not change it.

### When the object does not answer

When the object answers `unsynced` or `stale`, the Worker syncs the host from the D1 primary inline
(`hostTruth.sync(..., true)`) and asks again. When the primary has no row for the host, the sync writes no
copy, and the object keeps this in memory: the next membership read gives `deleted`, so the role
check gives 403 as before, not 503. When the object still does not give `valid` or
`deleted`, or it fails or takes more than 2 s:

- A read route (`listMembers`, `listInvites`, `hostAsset`, `pendingOwnerTransfer`) uses the
  entry `membership:<hostId>:<userId>` of the location answer cache (`truth-answer-cache.ts`, always
  on, not gated by `TRUTH_LOCAL_CACHE`) when it is 60 s old or less.
- All other routes, and a read route with no cache entry, get the retryable 503
  `host_truth_unavailable` with `Retry-After: 5`.

Each answer from the object puts a new cache entry. The cache keeps a removal too (no membership),
so a removed member does not get an old `valid` entry back.

### Purge rules

Every membership write calls the host truth sync in the same request: `registerHost`,
`acceptInvite`, `joinByCompanySignIn`, `changeMembership` (role change and removal),
`acceptOwnerTransfer` and `deleteHost`. With `MEMBERSHIP_TRUTH_MODE` `read`, the sync of a revoking
write runs inline before the response. When the sync fails, the Worker sets the stale mark and
queues an outbox row, as in [Sync after a write](#sync-after-a-write). A stale copy does not answer:
the next role check syncs it inline or refuses.

### Worst stale time

- Object answers: 0 s after a write whose inline sync succeeds.
- Object fails, read route: up to 60 s from the cache in one location.
- Inline sync and stale mark both fail, object answers: the old copy answers until the outbox retry.
  This is the same gap as host truth `read`.

### Counters

The counters go to the host counter rows (`host_truth_differences`, or the counter sink) with the
prefix `membership.`:

- `membership.compare.<kind>`: `same`, `missing`, `missing.lag`, `missing.new`, `extra`,
  `extra.lag`, `extra.new`, `diff.id`, `diff.role`, `unsynced`, `stale`, `slow`, `failed`.
  - When the object and the request D1 read do not agree on the membership (`extra` or `missing`),
    the compare reads the row from the D1 primary (any status) before it counts.
  - `extra.lag`: the primary row is active and is the same as the object. The request read a
    replica that was late.
  - `extra.new`: the primary row was removed less than 60 s ago. In `compare`, the writer syncs the
    object in `waitUntil`, so a role check soon after a removal can come before the sync.
  - `extra`: all other cases, which include a row that the primary does not have.
  - `missing.lag`: the primary row is not active. The request read a
    replica that was late, and the object is correct.
  - `missing.new`: the primary row is active and changed less than 60 s ago. In `compare`, the
    writer syncs the object in `waitUntil`. In `read`, a membership change syncs the object before
    the response (`hostChanged` gives `revoking`), so this race does not occur.
  - `missing`: all other cases, and also a failed primary read. In `read`, this member gets 403.
  - The gate to `read` is 2 days with `extra` 0, `missing` 0 and no `diff.*`. The developer
    reduced it to 1 day on 2026-12-12.
- `membership.read.object`, `membership.read.cache`, `membership.read.unavailable`.
- `membership.members.object`, `membership.members.unavailable` (the `members` add-back cut).

The cron flushes them with the other truth counters.

### Test

`bun run test:membership-truth` (`apps/auth-api/scripts/membership-truth-e2e.ts`) counts the D1
queries in each mode and checks the purge after a role change, a removal, an invite accept and a
host delete, the 60 s cache with the object down, and the 503. The report is in
`.openbot-build/membership-truth/report.json`.

### Rollback

Set `MEMBERSHIP_TRUTH_MODE` to `off` and deploy. The role checks read D1 again at once. The mode
writes no data of its own, so there is nothing to clean up.

## Known gaps

- Membership truth: when the inline sync and the stale mark both fail, a removed member keeps
  access until the outbox retry. When the object fails, a read route can serve a removed member
  for up to 60 s from the cache in one location.
- A user delete has no Worker path. The member cascade is repaired by the sweep or by a compare. The
  owner cascade is repaired when the deleted host connects again (`issueHostTicket` compares with
  "no host"). A host that never connects again keeps a stale copy: the sweep reads only the hosts
  that are in D1. In `read` the replica row check and the sampled verify cover these hosts, but a
  replica that lags can still have the row for a short time.
- In `read`, when both the inline sync and the stale mark fail, the copy keeps the old credential
  until the outbox retry. In this time a reader can accept the old credential, and HostState can
  keep it in its credential copy for up to 10 min.
- `read` waits `HOST_TRUTH_READ_WAIT_MS`, then uses D1. It does not race the object and D1 as session
  truth does.
- Expired sessions are not pruned in D1 in practice (persistent expiry). The sweep copies D1 as it
  is.
- On a rollback to an old Worker, the old Worker marks host truth outbox rows as delivered. The
  production mode is `off`, so there are no such rows.
- The sync runs inline on the write paths, after the D1 commit. It adds one D1 read and one
  object call to the latency of these writes when the mode is not `off`. In `read` a revoking write
  also waits for the sync.
- Ticket truth: when the inline host sync and the stale mark both fail, a removed member can get a
  ticket until the outbox retry. This is the same gap as host truth `read`.
- Ticket truth: a sign-in revoke in another isolate is seen within one change list poll (30 s),
  when the AccountLive sync also fails. The access-token read of session truth has the same gap.
- Ticket truth: the host ticket route does not use the truth copy. The truth copy has no name, logo
  or failed Signal home, and the HostState credential copy already answers this route.
- Ticket truth: the AccountLive socket ticket stays on D1, so that an object never calls itself.
- Ticket truth: a new session still needs one D1 primary read and one batch write.
- Object source: when the object does not answer, a cached answer can accept a revoked credential,
  membership or session for up to 60 s in that location.
- Object source: a sign-in revoke (sign-out of all sessions, the revoke of one sign-in) does not
  know the hosts. A session that is only in the object gets its `remote-session-ended` event at the
  next copy, up to 5 min after the session start, or later while a copy fails.
- Object source with `AUTH_EVENT_PUSH` `on`: an isolate that stops after the object end and before
  the push loses the event. See [Auth event push](auth-event-push.md#known-gaps).
- Object source: an end of a session that another location started, and that is not copied yet,
  can find no host for the session ID. The end then does nothing; the session stays bound to its
  sign-in.
- Object source: a copy that finds a divergence sets the stale mark. A snapshot clears it only when
  it was read more than 2 s after the mark. For these 2 s, a read gets the cached answer or a 503.
- Object source: on a ticket lookup, when no object answers `valid` and one object of the caller's
  hosts does not answer, the caller gets a retryable 503, also when the session is not valid.
