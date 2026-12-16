# Extension sign-in with the app

The Chrome extension can sign in without an email code: a signed-in OpenBot app (desktop, web
client or phone) approves the request by number matching.

## Flow

1. The extension makes a PKCE pair and sends `POST /v1/extension-sign-in/start`
   `{email, extensionId, clientChallenge}`. The account service stores a request and returns
   `{pollToken, number, expiresAt, pollIntervalMs}`. The extension shows `number`.
2. When the email has an account, the account service sends `{type: "sign-in-requests"}` over
   account live ([account-live.md](account-live.md)). The clients read
   `GET /v1/extension-sign-in/requests/` (web client: `/api/browser/extension-sign-in/requests`).
   The list has three numbers for each request: the right one and two others, in random order.
3. The user taps a number: `POST .../requests/<id>/answer {number}`. The right number approves the
   request. A wrong number blocks it, and the extension must start again.
   `POST .../requests/<id>/deny {snooze}` denies it; `snooze` is `null`, `1h`, `8h`, `24h` or `off`
   (until the user turns requests back on). `DELETE /v1/extension-sign-in/snooze` ends a snooze.
4. The extension sends `POST /v1/extension-sign-in/poll {pollToken}` each `pollIntervalMs`. After an
   approval, the first poll returns a one-time code, which the extension exchanges with its PKCE
   verifier at `/v1/mobile-auth/company/exchange`, the same as the web sign-in.

A new request for an account ends the pending requests of that account. A request lasts 5 minutes;
the code can be collected for 2 more minutes.

## Hidden requests

The start answer is the same for each email. When the email has no account, the account is snoozed,
or the account had 10 requests in the last hour, the request is stored with no account: no app shows
it, and its poll stays `pending` until it expires. So `start` does not tell which emails have an
account, and a person who knows an email cannot show more than 10 requests an hour.

## Rate limits

| Path | Limit | Key |
| --- | --- | --- |
| `start` | Cloudflare sign-in rate limit | source IP |
| `start` | 10 per 15 min | source IP (D1) |
| `start` | 5 per 15 min | email (D1) |
| `start` | 10 shown requests per hour | account (hidden after that) |
| `answer`, `deny`, unsnooze | 30 per 15 min | user (D1) |
| `poll` | Cloudflare ticket rate limit | source IP |

A limit returns 429 with `Retry-After`.

## Risk

A user who taps a number without reading has a 1 in 3 chance to approve a request that somebody
else started. The 10-per-hour limit, the 5-per-15-minutes email limit, the block after a wrong
number and the snooze keep the number of such prompts small. The prompt names the operating system
of the browser that asks.

## Data

D1 tables `extension_sign_in_requests` (migration 0099; poll token as a hash) and
`extension_sign_in_snoozes`. The daily retention task deletes requests one day after they expire and
snoozes when their time ends. `PRIVACY.md` lists the stored fields.

## List cache

At the 2026-12-04 peak, the list query made about 482 D1 primary queries a minute. Old desktop
clients read the list every 5 s at a window focus, and they stay in the support window, so the cut is
on the server. The Worker setting `EXTENSION_SIGN_IN_LIST_MODE` selects it (`object` in production from
2026-12-06, `off` in each test env).

- `off`: each list reads D1.
- `object` (needs the `ACCOUNT_LIVE` binding): the list asks the `AccountLive` object of the user
  first. The object keeps the last D1 list in memory for 60 s, and removes the requests and the snooze
  whose time ended before it answers. A miss reads the D1 primary, because a replica can lag behind
  the notice that cleared the list. With the `list` cut of `TRUTH_ADD_BACK_CUTS` (production from
  2026-12-07), a miss reads a replica from the D1 bookmark of the last sign-in write instead
  ([Add-back cuts](host-truth-shadow.md#add-back-cuts)). It gives the list back to the object with the
  version that the object gave at the start of the read. Each sign-in notice (create, approve, deny,
  snooze, unsnooze) adds 1 to the version and clears the list, so the object does not keep a list that
  D1 read before a notice. In this mode approve, deny, snooze and unsnooze wait for the notice (at
  most 1 s) before they answer, so the list that the desktop reads right after its own change does
  not get the old list. `start` does not wait: the route has no sign-in, and a wait only for an email
  with an account would tell which emails have an account.
  The object writes 0 SQLite rows for the cache.
- The notice is not critical state: when it does not reach the object, the old list stays for at
  most 60 s, then D1 gives the correct list. When the object fails or is slow (1 s), the Worker
  reads D1. A new object instance starts with no list.
- `bun run test:extension-sign-in-list` (`apps/auth-api/scripts/extension-sign-in-list-e2e.ts`) checks
  both modes on a local Worker: the D1 query count of each list, create, approve, deny, expiry,
  snooze, a lost notice, a stale read, and 0 object rows.
- Not confirmed: the query cut in production, until the setting is `object` there.

### Stored empty list

Measured on 2026-12-11 from 13:50 to 14:50 UTC, with `object` and the `list` cut in production: the
list route got about 1,862 `GET` requests a minute, and the list query ran about 1,692 times a minute
on replicas and 167 times a minute on the primary. Thus almost each list was an object miss. The
cause is the time between two lists of one user, not a slow or failed object:

- In one minute, 525 of 537 sampled list requests came from different IP addresses. In 10 minutes,
  6,062 sampled requests came from 4,119 addresses. A desktop reads the list at a window focus at
  most each 60 s, and at a socket notice. Thus one user reads the list each few minutes, and the
  60 s list in memory is always old.
- `AccountLive` uses WebSocket hibernation, so the object also loses the list in memory when it is
  idle.
- The object calls did not fail: `AccountLive` RPC had about 18 `clientDisconnected` a minute of
  about 7,250.
- Sign-in writes are rare: about 0.1 `start` a minute and less than 1 answer a minute. Thus almost each list is
  empty and does not change.

The `list-store` cut of `TRUTH_ADD_BACK_CUTS` adds a stored list. It works only with
`EXTENSION_SIGN_IN_LIST_MODE=object`. The env.test value has `list-store`, but env.test has
`EXTENSION_SIGN_IN_LIST_MODE` `off`, so the cut has no effect there. The production value has
`list-store` from 2026-12-12, so the stored list is on in production. The cut uses the existing var, because the
production Worker has 128 text bindings, and that is the Cloudflare limit
([Production limits](../../apps/auth-api/AGENTS.md#production-limits-and-diagnosis)).

- With `list-store`: when D1 gives an empty list (no request and no snooze), the object keeps it in SQLite
  (`sign_in_list`, 1 row) for 24 h. It keeps the bookmark of the last notice in the same row. The
  stored list stays after an eviction or a hibernation. A list with a request or a snooze stays in
  memory for 60 s only, as before.
- Each sign-in notice clears the stored list (1 row write). A miss of an empty list writes 1 row, and
  the first one writes 3 rows (the table and the row). A list from the stored list writes 0 rows.
- A lost notice: only a lost `start` notice can make the stored list wrong, because only a new
  request changes an empty list. The extension polls each 2 s while the request waits. With `list-store`,
  each poll of a waiting request asks the object to check it (`signInPending`). When the list in the
  object does not show the request, the object clears the list and tells the sockets, as a notice
  does. Thus a request stays hidden for at most one poll that gets to the object, not 60 s. When the
  object does not answer the list read, the Worker reads D1. When no extension polls, nothing can
  get the sign-in code, so a hidden request has no effect.
- Expected saving at the measured peak: about 1,800 D1 queries a minute (each list of a user in the
  last 24 h). The cost is 1 object row write a day for each user that reads the list, and 1 object
  call for each poll of a waiting request (at most about 6 a minute).
- `bun run test:extension-sign-in-list` checks the `store` mode
  (`TRUTH_ADD_BACK_CUTS=list,list-store`): 0 D1 reads 10 min and 23 h after the
  first list, 0 D1 reads after an eviction, a D1 read after 24 h, the row writes, a new request after
  a notice and after an eviction, the repair of a lost notice at the next poll, and a snooze that
  stays in memory only.
- Not confirmed: the saving in production, until the production value has `list-store`.
