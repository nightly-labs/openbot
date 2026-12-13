# Shared session change feed

The session cache of the account Worker (`apps/auth-api/src/server/session-cache.ts`) keeps a list
of the recent session and user changes (`auth_session_changes`). Each cached session is checked
against this list at each lookup. The list sets the
[120 s revoke bound](access-tokens.md#revocation) of the session cache, of the read guard
(`changedAfter`) and of ticket truth (`ready`).

`SESSION_FEED_SHARED` `on` makes one isolate in a location read the list from D1 for all the
isolates of that location. Production uses `on` from 2026-12-06, and `env.preview` and `env.test`
use `off`. With `off`, the reads are the same as before.

## Cache entries

Both entries are in the Workers Cache API (`auth-sessions`), which is local to one location.

| Key | Value | Life |
| --- | --- | --- |
| `/__openbot/auth-session-changes/v2` | the change list, its load time (`loadedAt`), its last primary read time (`primaryAt`) and the D1 bookmark | 15 min in the cache; the code checks `loadedAt` and `primaryAt` |
| `/__openbot/auth-session-changes-claim/v1` (mode `on` only) | `claimedAt`, the time when an isolate started a D1 read | 3 s |

The mode `off` also writes and reads the list entry. Before this change it was already shared, but
each isolate that found it old read D1 at the same time.

## Mode on

A lookup takes the first of these steps that applies:

1. The isolate list is current: it is less than 30 s old (`loadedAt`) and its primary read is less
   than 110 s old (`primaryAt`). Use it. No D1 read.
2. The shared list is current. Use it. No D1 read.
3. The newest known list is usable (its primary read is less than 120 s old), and an isolate of this
   location claimed a read in the last 3 s (the claim entry, or a read in this isolate). Use the
   usable list. No D1 read.
4. Write the claim and read D1. The read uses a replica with the bookmark of the last primary read
   while that primary read is less than 110 s old. Then it reads the primary. Store the new list.
5. The D1 read fails: use the usable list if there is one. If not, the lookup gives no cached
   session, and the request reads the session as with no cache.

A Cache API failure (open, read or write) is a miss: the isolate reads D1.

So the busy location reads D1 once each 30 s, and the primary once each 110 s, not once for each
isolate and each concurrent request at the end of these times. The refresh at 110 s, not at 120 s,
lets the other isolates use the old list during the read.

## Worst stale time

A revoke commits a change row at time `R`. A list without that row has a primary read before `R`,
because a replica read uses the bookmark of that primary read. The mode uses such a list only while
its primary read is less than 120 s old, so not after `R + 120 s`.

| Part | Worst age |
| --- | --- |
| Change list (primary read age, also with a claim or a failed read) | < 120 s |
| Cached session entry (each lookup checks it against the list) | 0 s |
| Total | < 120 s |

This is the same bound as with `off`. Until 2026-12-13 the times were 50 s and 60 s; the
developer accepted the 120 s bound to make fewer primary reads. The claim and the shared copy do not add to it: the age
limit is on `primaryAt`, which the shared copy keeps.

## Purge rules

A revoke, a sign-out, a session expiry change or a user change that this Worker makes calls
`forget`. It deletes the shared list and the cached entries of the changed tokens, and marks the
subjects in this isolate. The other isolates read the change in their next D1 read, at most 120 s
later. A change that another location makes, or a direct D1 write, also comes in at most 120 s
later. The mode does not change these rules.

## Check

`bun run test:session-feed-shared` runs two Workers that share one Cache API, as two isolates of one
location, with a counted D1. It runs the same steps for `off` and for `on`, and writes `.openbot-build/session-feed-shared/report.json`. It checks that:

- `on` reads D1 once for 8 concurrent lookups (`off`: 8), and makes fewer feed reads in total;
- `on` does not read D1 while a claim is fresh and the list is usable, and reads it when the claim
  is old or the list is 120 s old;
- a Cache API failure reads D1, and a D1 failure with no usable list gives no cached session;
- a purge deletes the shared list, and a revoke with or without a purge, and a user change, are
  refused in 120 s in both isolates.

A local run on 2026-12-05 made 18 feed reads with `off`, and 12 with `on`. Before the merge, the
same steps on the `origin/main` session cache also made 18 feed reads with the same answers.

## Rollback

Set `SESSION_FEED_SHARED` to `off` and deploy. No data changes. The claim entry ends after 3 s.

## Session truth (B2)

With `SESSION_TRUTH_SOURCE` `object`, the session cache still answers first and uses this list,
and the read guard and ticket truth also use it. [Session truth](session-truth.md) keeps the change
list and its triggers until B2b. B2b can end this feed only if the cached sessions get another
revoke signal: for example, a 60 s life for a cached session, or a push from `AccountLive` to each
location. The `*/1` cron reader of `auth_session_changes` (the revoke push) is a separate reader.
This is not confirmed.
