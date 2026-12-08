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

## Rollback

Set `HOSTED_SERVER_D1_CUTS` to `off` and deploy. Old cache entries end in 60 s and are not read
with `off`.
