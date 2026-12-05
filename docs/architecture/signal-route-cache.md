# Signal route cache

`SIGNAL_ROUTE_CACHE` `on` puts a cache of the Workers Cache API (`signal-routes`) in front of the
D1 reads of the account Worker for the Signal home of a host and for the chat route of an ingress
event. Production and the test environment use `off`. `SIGNAL_ROUTE_CACHE_TTL_S` sets the life of
an entry (default 30 s, at most 60 s). The cache uses the same helper as the
[local answer cache](host-truth-shadow.md#local-answer-cache) (`truth-local-cache.ts`).

Code: `apps/auth-api/src/server/signal-route-cache.ts` and `remote-control-plane.ts`.

## Entries

| Key | Value | Read by |
| --- | --- | --- |
| `route:slack:<appId>:<teamId>`, `route:discord:<guildId>`, `route:telegram:<botId>:<chatId>`, `route:webhook:<routeId>` | the host ID, or none | `routeHost` |
| `signal-home:<hostId>` | the stored `signal_home` | `#storeSignalHome`, `issueHostTicket`, `issueIngressTickets` |
| `ingress-home:<hostId>` | the stored `ingress_signal_home` | `ingressHome`, `issueIngressTickets` |

The key is a SHA-256 hash. A key holds no token. The cache also keeps an empty answer, so a lookup
of an unknown route does not read D1 again.

## Purge rules

- A link or an unlink of a Slack workspace, a Discord guild, a Telegram chat or a webhook route
  purges the route key, also the link in `slack-app.ts` and `discord-app.ts`.
- A Signal home move or an ingress home move replaces the entry with the new value.
- A host delete and an owner transfer purge `host-routes:<hostId>` and the two home keys. Each
  route entry of that host checks `host-routes:<hostId>`.
- A purge writes a purge mark for one TTL, so a read that started before the change cannot store
  its old answer after it.
- The Cache API is local to one location. Other locations keep the old entry until its TTL ends.
- A Cache API failure is a miss. The read then asks D1, as with `off`.

## Stale host row

`#storeSignalHome` does not use the cache entry to skip its UPDATE. An entry is valid in one location
only, so a home move in another location can make it stale. Then D1 would keep another
`signal_home`, and Signal would close the host as homed elsewhere. A host row with an old
`signal_home` still makes the UPDATE and a second read of D1, as with `off`.

## Stale route after an unlink

An event can find the old host in the cache of another location for at most one TTL. Signal
refuses to deliver it to that host:

- The unlink writes a `*-route-revoked` auth event. Signal sets a route floor and removes the route
  from its maps, and drops the queued events of a webhook route.
- Signal delivers a live event only to the socket that holds a signed route ticket for the route.
  A queued event goes only to a socket that still holds the route.
- The route answer of the Worker sets only the wake and queue decision and the home location. So a
  stale answer can at most wake the old hosted server or queue an event that the old host does not
  get.
- Signal already keeps route wake answers for 60 s (hosted) or 10 min (other), so the cache adds
  no new delay.
