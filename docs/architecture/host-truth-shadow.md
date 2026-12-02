# Host truth shadow copy

Step 5.3, item 1: the `HostState` object keeps a copy of the host truth (host credential,
memberships, open remote sessions). In this phase D1 stays the truth in every mode. The object
copy is only measured. The switch comes after 14 days with 0 differences, in a later change. Until
then the rule "HostState is a cache" in `apps/auth-api/AGENTS.md` stays as it is.

Code: `apps/auth-api/src/server/host-truth.ts` (Worker side) and
`apps/auth-api/src/server/host-truth-object.ts` (object side). E2E:
`apps/auth-api/scripts/host-truth-shadow-e2e.ts` (`bun run test:host-truth-shadow`).

## Modes

`HOST_TRUTH_MODE` in `apps/auth-api/wrangler.jsonc`. The value is `"shadow"` in production and `"off"` in
preview and test.

| Mode | Behavior |
| --- | --- |
| `off` | No object call, no host truth read, no host truth D1 write. |
| `shadow` | After each committed D1 write of host truth rows, the Worker reads the new rows of that host and sends them to its object. The cron sweep backfills old hosts. |
| `compare` | `shadow`, plus 1 in `HOST_TRUTH_SAMPLE` calls of `startSession`, `issueSessionTicket`, `issueHostTicket` and `routeHost` compare the D1 answer with the object copy. |

`HOST_TRUTH_SAMPLE` (production `"1"`) and `HOST_TRUTH_SWEEP` (production `"200"`, at most 200)
are read only when the mode is not `off`.

## Sync after a write

1. The write commits in D1 (the D1 path did not change).
2. The Worker reads the host row, its memberships and its open sessions in one D1 statement on the
   primary (`first-primary`), so the read sees the write. It reads at most 50 hosts in one statement.
   D1 counts one query for each statement, so one statement costs a third of the earlier batch of 3.
   The write paths use the D1 binding with no session and get no bookmark, so the read cannot go to a
   replica.
3. The Worker calls `syncTruth` on the object of each host, with at most 6 calls at the same time
   and a limit of 1 s for each call.
4. The object applies the snapshot in one `transactionSync`. It refuses a snapshot whose bookmark is
   older than the applied one, so the bookmark is the version that only increases.

The trigger of a sign-out (migration 0018) ends remote sessions in SQL with no Worker path. These
sessions reach the copy when the Worker delivers the `remote-session-ended` events. With host truth
on and no webhook, the Worker now claims these events too. The delivery does not sync a host again
when the write that sent the event already synced it. In production this second sync was about 200
syncs per minute, or about 600 D1 primary reads per minute.

### Failed call: outbox repair

When the call fails, the Worker inserts one `remote_auth_events` row with `pending_targets`
`["host-truth:"]` for each host. This is the `remote_auth_events` pattern. The normal path writes no
outbox row. The `*/1` cron claims due rows, syncs the host again from D1 and deletes the row when the
object applied it. Backoff: 30 s doubled for each try, with at most 1 h and up to 15 s jitter.
After 8 tries the row is dropped and counted as `outbox.dropped`. The webhook delivery skips these
rows.

The copy is not critical state: D1 is the truth, and the sweep and each sampled compare can repair
the copy. For this reason the Worker uses the D1 outbox and not a Queue or an object alarm.

## Backfill

- Lazy: a sampled compare on an empty copy fills it from D1 and counts no difference.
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
| `outbox.failed`, `outbox.repaired`, `outbox.dropped` | Result of the outbox retry. |

The object also keeps its own counts in `truth_difference`. `truthCopy()` returns them.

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
| Session end | 1 |
| Membership removed with an open session | 3 |
| Session ended by the sign-out trigger, copied by the event delivery | 1 |
| Host deleted (host, 2 memberships, 1 session) | 4 |
| Compare on an empty copy (3 tables, host, 2 memberships) | 9 |
| Compare, first difference (difference table, count, repair) | 4 |
| Compare, next difference (count, repair) | 2 |

D1 writes: 0 on each normal action. 1 counter upsert for each compare that finds a difference. 1
outbox insert (and 1 counter upsert in the same batch) only when an object call fails.

## Known gaps

- A user delete has no Worker path. The member cascade is repaired by the sweep or by a compare. The
  owner cascade is repaired when the deleted host connects again (`issueHostTicket` compares with
  "no host"). A host that never connects again keeps a stale copy: the sweep reads only the hosts
  that are in D1. No hot path reads the copy in this phase.
- Expired sessions are not pruned in D1 in practice (persistent expiry). The sweep copies D1 as it
  is.
- On a rollback to an old Worker, the old Worker marks host truth outbox rows as delivered. The
  production mode is `off`, so there are no such rows.
- The sync runs inline on the write paths, after the D1 commit. It adds one D1 read and one
  object call to the latency of these writes when the mode is not `off`.
