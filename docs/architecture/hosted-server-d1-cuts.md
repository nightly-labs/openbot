# Hosted server D1 cuts

`HOSTED_SERVER_D1_CUTS` `on` removes D1 queries of the hosted server service in the account Worker.
Production (the top-level `vars`) uses `on` from 2026-12-06. `env.preview` and `env.test` use `off`. With `off`, the
queries are the same as before. The cache uses the [local answer cache](host-truth-shadow.md#local-answer-cache)
helper (`truth-local-cache.ts`), named `hosted-absence`.

Code: `apps/auth-api/src/server/hosted-absence-cache.ts`, `hosted-server-service.ts` and
`remote-control-plane.ts`. Test: `bun run test:hosted-server-d1-cuts`
(`apps/auth-api/scripts/hosted-server-d1-cuts-e2e.ts`).

## What changes

| Path | `off` | `on` |
| --- | --- | --- |
| `routeState` (Signal route wake) | replica read of the row; a primary read when the replica shows `ended` | the same, then a known `not_hosted` answer is kept for 60 s |
| `GET` status | the handler reads the full row; a 404 reruns the whole handler (auth reads and full row) on the primary | one read with the membership check; an empty answer is confirmed by a primary key-only probe; a confirmed absence is kept for 60 s; a user who is not a member gets 404 from the primary recheck with one primary read, as in `off` |
| `registerHost` reservation check | a primary read of `hosted_servers` for each register | a confirmed free host ID is kept for 60 s |

## Entries

| Key | Written by | Read by |
| --- | --- | --- |
| `route-absent:<hostId>` | `routeState` (`not_hosted`, replica or primary), status (confirmed absence), register (free host ID) | `routeState` |
| `absent:<serverId>` | status (primary-confirmed absence, or a `deleted` row), register (free host ID) | status |
| `reservation-free:<hostId>` | register (primary read finds no row) | register |

The value is always `true`. The key is a SHA-256 hash in the Cache API. The life of an entry is 60 s.
The cache is local to one location.

## Why no purge is needed

An absence does not become false:

- The only `INSERT INTO hosted_servers` is in create, with a new `crypto.randomUUID()` server ID.
  A server ID that has no row now never gets a row.
- `desired_state = 'deleted'` is final. No path sets another state on a deleted row.
- `owner_user_id` does not change.

So status and register keep only absences that the primary confirmed, or a `deleted` row. A replica
that lags can not make a status 404 or a free register: when the replica has no row, a primary
probe (`SELECT desired_state ... LIMIT 1`) decides. When the probe finds a live row, the old path
runs.

## Worst stale time

- `route-absent` from a replica that lags: at most 60 s in one location. `routeState` already trusts
  a replica `not_hosted` with `off`, and Signal already keeps a route wake answer for 60 s (hosted)
  or 10 min (other). A new hosted server gets a new UUID, so a lagging answer applies only to a
  host ID that was never hosted.
- `absent` and `reservation-free`: no stale case, because the primary confirmed them and absence is
  permanent.
- A Cache API failure is a miss. The read then asks D1, as with `off`.

## Safety

- No cut can cause a second provision: create does not read the cache.
- No cut can lose a stop: stop, delete, sleep and wake read the primary as with `off`.
- No cut can cause a wrong charge: billing, size and activity paths do not read the cache.
- The revoke rule (60 s) does not change: status still checks the owner or an active membership on
  each read that is not a cached absence. A cached absence gives only a 404.

## Skipped cuts

- Replica reads for list and status: the `GET` routes already use a replica session
  (`withD1RequestSession`). The status cut removes the recheck instead.
- Batch of the `next_run_at` write: the value comes from the stored `trigger.nextRunAt`, so each
  write is a real change. A skipped write could miss a routine run or make a stop and start loop. A
  throttle of `last_active_at` conflicts with the 7-minute resize and the 15-minute idle rules.
- Cursor in the pool cron: the tick is about 14 q/min and already has `LIMIT 20`. A cursor lowers
  rows read, not queries.
- A cache of the list: each tick state change would need a purge.

## Expected saving

Not confirmed. The 12-04 peak measure has no per-host repeat data.

- Status: about 82 status 404/min no longer rerun the handler on the primary. A key-only primary
  probe replaces the full row read, so the first ask still makes one primary `hosted_servers`
  query. Repeats in one location within 60 s make none.
- `routeState`: Signal already keeps route wake answers, so few repeats reach the Worker. The saving
  is small.
- Register: a register of the same host in one location within 60 s skips the reservation read.

The total is probably much less than the ~300 q/min target.

## Activity report and pool poll

The `hosted-lifecycle` member of `TRUTH_ADD_BACK_CUTS` (see
[Add-back cuts](host-truth-shadow.md#add-back-cuts)) changes two more paths. The production Worker
has 128 text bindings, so this cut uses the existing variable. Production does not have the cut.
`env.test` has it. Code: `reportActivity` and `poolAssignment` in `hosted-server-service.ts`. Test:
`bun run test:hosted-server-d1-cuts`.

| Path | Cut off | Cut on |
| --- | --- | --- |
| `POST /v2/hosting/servers/:id/activity` | a primary `SELECT` of the full row, then an `UPDATE` | one `UPDATE ... RETURNING` that has the session check and the change check in its `WHERE` |
| `POST /v2/hosting/pool/assignment` | a replica read of `operator_hosts`, then a replica read of the claimed server | one replica read of `operator_hosts` with an `EXISTS` for the claim |

### Activity report

The `UPDATE` has the same session check as the old `SELECT`: the server is not `deleted`, and its
`auth_session_id` is the sign-in of the token, not revoked and not expired. It changes a row only
when the report has use and the server is `running`, or when the new `next_run_at` is different.
`RETURNING` gives the columns that the lease extension reads. When the `UPDATE` changes no row, the
old path runs: it reads the row, gives 404 when there is no row, and stops when there is no change.

Why it is safe:

- The `UPDATE` does not change `desired_state`. It sets `last_active_at` only when `desired_state`
  is `running`, as before. So a report can not wake an idle server, and can not keep a `stopped`
  or `deleted` server active. A stop and a delete take effect as before.
- A revoked or expired session, a deleted server and an unknown server change no row and get 404
  from the old path.
- The `next_run_at` value has the same rules: a report with no `nextRunAt` keeps the stored value,
  and a time that is not in the future, or more than 400 days ahead, is stored as null.
- Billing does not read these columns.

A report with no change costs 2 statements, not 1. The host sends a report only for new use or a
new routine time (`src/main/hosted-server-activity.ts`), so this is rare.

### Pool poll

The poll asks the replica for the machine and for a claim in one query. When the token matches and
the replica shows no claim, the answer is `waiting`, as before. When the replica shows a claim, the
Worker reads the claim from the primary, as before. When the token does not match on the replica,
the old primary read of `operator_hosts` and the old replica claim read run. The `seen_at` write
does not change.

Why it is safe: the old path also gave `waiting` when the replica showed no claim. A claim is used
only after the primary read and the claim hash check.

### Expected saving

Measured on 2026-12-11 13:50-14:50Z (weekday peak):

- Activity: 43 reports a minute with status 204. Almost each report writes. The cut removes the
  `SELECT` (45.8 q/min on the primary). The `UPDATE` (51.5 q/min) stays.
- Pool: 157 polls a minute from about 26 pool machines (one poll each 10 s). The replica reads run
  with `first-unconstrained`, and about 20 % of them run on the primary: the claim read of a poll
  with no claim shows 35.8 q/min on the primary and 139.5 q/min on replicas. The cut removes this
  read: about 36 q/min on the primary and 140 q/min on replicas.

Total: about 80 q/min on the primary. The activity part grows with the hosted servers in use. The
pool part grows with the number of pool machines.

### Rollback of the cut

Remove `hosted-lifecycle` from `TRUTH_ADD_BACK_CUTS` and deploy. The cut keeps no state.

## Rollback

Set `HOSTED_SERVER_D1_CUTS` to `off` and deploy. Old cache entries end in 60 s and are not read
with `off`.
