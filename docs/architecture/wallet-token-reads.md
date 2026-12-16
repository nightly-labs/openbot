# Server wallet cache and token owner reads

Two modes of the account Worker cut main D1 reads. Production uses `on` for both from 2026-12-06,
and `env.preview` and `env.test` use `off`. With `off`, the queries are the same as before.

Code: `apps/auth-api/src/server/server-wallet-cache.ts`, `token-owner-reads.ts`, `credit-service.ts`,
`credit-grants.ts`, `credit-media-service.ts` and `remote-control-plane.ts`.
E2E: `bun run test:wallet-token-reads` (report in `.openbot-build/wallet-token-reads/report.json`).

## `SERVER_WALLET_CACHE`

`on` puts a cache of the Workers Cache API (`server-wallets`) in front of the server wallet list
(server ID, name, role and personal credit eligibility for display) of `GET /v1/me/credits`. The cache uses the
same helper as the [local answer cache](host-truth-shadow.md#local-answer-cache)
(`truth-local-cache.ts`). An entry lives 30 s. The key is `server-wallets:<userId>`, as a SHA-256
hash.

| Read | `off` | `on` |
| --- | --- | --- |
| `GET /v1/me/credits` (`getState(userId, "replica")`) | replica, each request | cache; replica on a miss |
| `getState` after a transfer, a redeem or a checkout (`"request"`) | primary | primary, then the entry is replaced |
| Server balances, personal wallet | billing D1 or the B5 copy, as before | same |
| Spend, hold, transfer and member checks | primary, as before | same |

The cache holds only the list of servers. A balance is never cached. A spend, a charge, a credit
hold, a transfer and a member check never read the cache or the replica. They read the primary
or the billing D1 as before.

### Purge rules

- Each `account-servers-changed` auth event that this Worker sends purges the entry of its user.
  In `remote-control-plane.ts` these are `registerHost`, `acceptInvite`, `joinByCompanySignIn`,
  `changeMembership`, the owner transfer steps, `deleteHost`, `licenseChanged` and the changes that
  call `#activeMembersChanged`.
- A purge writes a purge mark for one TTL, so a read that started before the change cannot store
  its old list after it.
- A `"request"` read replaces the entry with the primary list.
- The purge runs when the Worker sends its auth events. It needs a target (a webhook, `ACCOUNT_LIVE`
  or the host truth). Production has a target.

### Worst stale time

- The Cache API is local to one location. Another location keeps its entry until its TTL ends:
  at most 30 s plus the replica lag of the read that filled it.
- A writer outside this Worker (an admin script, a D1 console, a restore) shows after at most 30 s.
- A Cache API failure is a miss. The read then asks the replica, as with `off`.

### Relation to B5

[B5](billing-d1.md#billing-hot-reads) moves only the personal wallet into the `AccountLive` copy.
This mode caches only the server list. The server balances still come from the billing D1 in each
request. The two modes are independent and can be on together.

## `TOKEN_OWNER_READS`

`on` changes how the Worker finds the live owner of a sign-in token hash (`auth_sessions`). Readers:
`#authSessionOwners` (object session source, `sessionOpen`, session start) and `#signInLive`
(host copy sessions).

| Step | `off` | `on` |
| --- | --- | --- |
| Session truth source `object` | not used | B2 token directory (`sessionTokenOwner`) and the session truth answer |
| Replica read | rows with `revoked_at IS NULL AND expires_at > now` | all rows, the Worker checks `revoked_at` and `expires_at` |
| Primary read | each hash that the replica did not return, also a revoked or expired one | only a hash that the replica does not have |
| Dead token | read again each time | kept in an isolate set (at most 10,000 hashes) |

A revoked or expired token row never comes back to life: `revoked_at` is never cleared and
`expires_at` is never extended. So a token that the Worker once saw as dead stays dead, and the
isolate set does not need a TTL. A hash that the primary does not have is also kept as dead: a
remote session gets its token hash only after its `auth_sessions` row exists.

The same mode also reads two display lookups from the replica first, and from the primary only when
the replica does not have the row (the rule of #18217):

- the email of the welcome grant check (`CreditGrants.welcome`). When the grant is still open, the
  grant reads the email again on the primary before it writes.
- the server owner for the welcome grant of a server wallet balance, and the account of an expired
  grant event in the grant cron.

The owner for a server credit hold (`CreditSpending.holdForServer`) stays on the primary.
Before the service shows or uses paid personal credits for a server, it checks the owner
and all active memberships on the primary. The owner membership must date from host creation.
A recorded transfer of ownership also blocks access to paid personal credits.

### Revoke time

- A revoke shows at once when the replica has the revoked row. When the replica does not have the
  row, the primary decides.
- A replica that has the row but not the revoke answers "live" until it catches up. This is the
  same as `off`, which also reads the replica first.
- With the object source, the session truth answers as for the auth repository: the
  [session truth](session-truth.md) rules give at most 60 s.

## Rollback

Set `SERVER_WALLET_CACHE` or `TOKEN_OWNER_READS` to `off` and deploy. The reads go back to the old
queries at once. Cache entries that stay are not read with `off` and end after 30 s. There is no
migration.
