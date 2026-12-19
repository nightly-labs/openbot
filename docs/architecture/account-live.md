# Account live socket

Status: on in production since 2026-11-29 (developer decision), and in `env.test`. `env.preview`
has no binding. Since 2026-12-06 the socket is always on when the `ACCOUNT_LIVE` binding is present:
the old `ACCOUNT_LIVE_MODE` setting is gone. To stop it, revert that code change and set
`ACCOUNT_LIVE_MODE` to `off`, or remove the binding: the routes return 404 and the clients go back
to the 15-minute checks.

Decided by the developer on 2026-11-29: one Durable Object for each user that tells the clients of
that user when the server list, the profile or the credits change. D1 stays the source of truth.
The object keeps no account data.

## Goal

Before, each client asked the account service for changes on a timer: the server list and the
profile each 15 minutes (`REMOTE_ACCOUNT_CHECK_INTERVAL_MS`), and the web client also on each focus
after 60 s. A change on one device showed on another device only after the next check. With the
socket, a change shows in about 1 s, and the timers run once an hour as a fallback.

## Parts

| Part | File |
| --- | --- |
| Wire contract (paths, messages, close codes, limits) | `packages/contracts/src/account-live.ts` |
| Durable Object `AccountLive` (`idFromName(userId)`, hibernating WebSockets) | `apps/auth-api/src/server/account-live-object.ts` |
| Upgrade route `/v1/live` (bearer) and `/api/browser/live` (cookie) | `apps/auth-api/src/server/account-live-route.ts` |
| Change fan-out from the Worker | `apps/auth-api/src/server/account-live.ts` |
| Shared client (retry, heartbeat, version check, suspend) | `packages/team-client/src/account-live.ts` |
| Desktop main process | `src/main/account-live-connection.ts`, `src/main/application-services.ts` |
| Web client | `src/renderer/src/features/web-client/web-account-live.ts`, `web-client-context.tsx` |
| Mobile | `apps/mobile/src/features/auth/model/mobile-account-live.ts`, `mobile-session-context.tsx` |
| Presence router (known host, `online` spread) | `packages/team-client/src/account-live-presence.ts` |
| Presence in the clients | `src/main/remote-server-manager.ts`, `src/main/remote-server-event-stream.ts`, `web-host-connections.ts`, `packages/team-client/src/remote-recovery.ts`, `apps/mobile/src/features/workspace/context/mobile-workspace-context.tsx` |
| Session truth copy (shadow, off in production) | [session-truth.md](session-truth.md) |
| E2E | `apps/auth-api/scripts/account-live-e2e.ts` (`bun run test:account-live`), `scripts/account-live-presence-client-e2e.ts` (`bun run test:account-live-presence-client`) |

## Flow

1. The client opens `wss://<api>/v1/live` with `Authorization: Bearer <session or access token>`.
   The web client opens `/api/browser/live` with its cookie. The route refuses a browser request
   with another `Origin` or with `Sec-Fetch-Site: cross-site`.
2. The route reads the session from the D1 replica. The session read goes to the primary when the
   replica does not have the session. Then it sends the upgrade to the object of that user.
3. The object reads the version and checks for a sign-in notice before it accepts the socket.
   If a read fails, the new socket does not replace an existing socket. On success, the object
   accepts the socket with hibernation and sends the state before any pending notice.
   A presence update or socket close does not need the stored version.
4. A Worker write that changes account data adds `account-servers-changed` or
   `account-profile-changed` to the `remote_auth_events` outbox. The outbox dispatch calls
   `changed(topics, bookmark)` on the object of each target user, at the same time as the Signal
   webhooks. A credit action that changes a balance calls it with `credits` after the write. The bookmark is a D1 primary bookmark.
5. The object increments its version and sends `{type: "changed", version, topics, bookmark}` to
   each socket.
6. The client adopts the bookmark for its next account read, so that read sees the write, and
   reloads only the topics in the message:

| Topic | Desktop | Web | Mobile |
| --- | --- | --- | --- |
| `servers` | host directory refresh | `retryHosts()` | server list refresh |
| `profile` | `/v1/me` refresh | session check | profile refresh |
| `credits` | credits event to the renderer | credits summary, and the open credits page | credit queries |

When the version in a message is more than the last version plus 1, or the `state` version after a
reconnect is different, the client reloads all topics.

## Fallback

- When the mode is not `on` or the binding is missing, the route returns 404. The client retries
  from 2 s to 1 h with jitter, and the 15-minute checks stay. A window focus starts a new try only
  after the client was live one time.
- After 12 failed tries in sequence (about 1 to 2 hours), the client stops. Then a window focus, or
  the return of the mobile app to the foreground, starts one new try at most once an hour. A window
  focus does this only after the client was live one time. The next failure stops the client again.
- When a live socket closes, the first retry waits 2 s to 32 s. This spreads the load after
  a Worker deploy. If connections keep closing before the first `pong`, the client uses the
  longer of that delay and the delay for failed attempts. A `state` clears failed opens.
  A reply to a `ping` clears the count of short connections.
- The client counts as live only after it gets a `state` message. Only then do the checks go to
  once an hour. The client allows 60 s for setup, including the token, proxy and handshake.
  After the socket opens, it allows 20 s for the first `state`. If either time limit expires,
  the client closes that socket and tries again. A `pong` alone does not start a live session.
- A live upgrade allows 5 s for the first object read of the host or account credential.
  Other reads keep the 2 s limit. After the check the Worker sends the upgrade only once.
  The Worker allows [automatic retries](https://developers.cloudflare.com/durable-objects/best-practices/automatic-retries/)
  for `sessionTruthRead` if the connection drops. That call reads the session without a write.
  The retry does not include a session touch or a socket upgrade.
  It does not repeat an upgrade if an object reply is lost or the host database moves.
  If the object cannot accept the upgrade, the route returns 503 with `Retry-After: 5`.
  For 429, 500 and 503, the desktop adds the delay in `Retry-After` to its usual retry delay.
  It accepts whole seconds up to 5 minutes. The total delay stays within the 1 h limit.
  The web and mobile socket APIs do not give the client the response headers.
- Close code 4000 means that a newer socket replaced this one (more than 32 sockets for the user).
  The client waits 10 minutes even if the window gets focus or the app returns to the foreground.
- Close code 4001: the socket is older than 24 h. The client connects again, which checks the
  session again.
- On a 401 from the account service during setup, desktop and mobile drop the cached access token
  when the socket API supplies the status. A proxy refusal does not invalidate a desktop token.
  A 401 for a pending live ticket or server list request closes that socket. The client drops
  only its matching access token, releases all pending requests for HTTP fallback and reconnects.
  A late reply for an unknown request has no effect.
- Mobile closes the socket in the background and opens it in the foreground. The version found on
  return reloads the topics that changed in the background.
- The client sends `ping` each 45 s. The object answers with an automatic `pong`, which does not
  wake it. With no answer in 15 s, the client connects again. Other messages do not reset
  either timer.

## Revoke push

When a sign-in ends, its open sockets close with code 4001. The client connects again, and the
upgrade refuses the revoked token with 401.

1. Each session write (a sign-out, a revoke, an expiry prune or a user delete) syncs the
   [session truth copy](session-truth.md#write-path) of the user: `sessionTruthSync(snapshot)` on the
   object of that user, the same object that holds the sockets.
2. After the sync, the object finds the auth sessions of the snapshot that are revoked or expired.
   When the user row is gone, all sessions count as ended.
3. It closes each socket whose attachment names one of them: the token hash for a session-token
   socket, the auth session ID for an access-token socket.

The push is not state. It writes 0 rows: the object reads the socket attachments, not storage. It
also runs when the object skips an old snapshot, because a revoke time never goes back. It needs no
own timeout, retry or outbox, because it is part of the sync call, which has a 2 s limit, the
outbox and the `*/1` cron. When a push is lost, each request of the client still checks the
session (see [Access tokens](access-tokens.md#revocation)), and the socket closes at the next sync
of that user or at the next reconnect.

With `SESSION_TRUTH_MODE` set to `off`, no sync occurs, and so no push.

## Cost and limits

- One socket for each signed-in client in the foreground: desktop, web tab, phone.
- Each upgrade is one Durable Object request and one D1 session read.
- Each change is one Durable Object request for each user it targets, and one message for each
  socket.
- A logo or appearance change of a server adds one `account-servers-changed` outbox event for each
  active member, so that their server lists show the new picture. This occurs only when the mode is
  `on`. Each event also goes to the Signal webhooks. When the outbox write fails, the change is
  still saved, and the hourly check shows it.
- The pings reach the object as WebSocket messages. Cloudflare bills incoming WebSocket messages at
  20 messages for one request. Not confirmed: whether an automatic response counts as an incoming
  message. At 1 ping each 45 s, that is at most 96 billed requests a day for each socket.
- The object stores one row (`live_state.version`). Rows written, from the write-budget checks of
  the E2E test: 0 for an upgrade, a ping or a reconnect; 3 for the first change of a user (the
  table one time, then the version); 1 for each later change. The object writes nothing else.
- A user can have at most 32 sockets. Cloudflare allows 32,768 hibernated WebSockets for one object.

## Known gaps

- A change between the first load of a client and its first `state` message is found only by the
  hourly check.
- With `SESSION_TRUTH_MODE` set to `off`, an idle socket of a revoked session stays open until the
  next change, the next reconnect or the next hourly check, because no [revoke push](#revoke-push)
  occurs. A Signal revocation still ends the remote sessions at once.
- Outbox rows written before the deploy cause no message.
- The `credits` message is a notification, not state: the Worker sends it after the response, with
  no outbox. When it fails, D1 still has the balance, and the next check shows it.
- The `{type: "sign-in-requests"}` message is a notification, not state: a Chrome extension sign-in
  request waits for an answer ([extension-sign-in.md](extension-sign-in.md)). The Worker sends it
  after the response, with no outbox and no retry. When it fails, D1 still has the request: the
  clients read the list again at a window focus and when the mobile app returns to the foreground.
  A client that does not know the message ignores it.
- When `EXTENSION_SIGN_IN_LIST_MODE=object`, sign-in replay is on by default. This includes
  production. The optional setting `ACCOUNT_LIVE_SIGN_IN_STATE` overrides the default.
  - With replay off, the object writes no rows for the notice. Clients read the list at each
    `state` message.
  - With replay on, `state` lists the feature `sign-in-requests`. Clients that know this feature
    skip the list read at `state`. Older clients still read the list.
    The object keeps the time of the last notice in `sign_in_notice.at`. The first notice writes
    3 rows. Each later notice writes 1 row. A reconnect writes no rows. If the last notice is
    less than 5 min old (`EXTENSION_SIGN_IN_TTL_MS`), the object sends it again after `state`.
    If the notice never reached the object, desktop and web check for the request on window
    focus. They limit these checks to one per minute. The phone checks when the app returns
    to the foreground. Without one of these events, a missed request can expire.
  - To stop replay, revert the default in `account-live.ts` or set `ACCOUNT_LIVE_SIGN_IN_STATE=off`
    if the environment has space for a variable. Deploy the account Worker. The change applies
    to new connections.
- A member of a server gets no `credits` message when the server wallet changes. Only the user who
  made the credit action gets one.
- Without `REMOTE_AUTH_WEBHOOK_SECRET`, the dispatch sends no webhook. When the mode is `on`, it
  marks each outbox event delivered after the object gets it, and Signal does not get the event.
  Production and `env.test` require the secret, so this occurs only in local development.
- The E2E test does not cover the dispatch from the scheduled Worker handler.
- While the mode is `off`, a web client logs a failed WebSocket in the browser console at each retry.

## Session tickets

A client can get a Signal session ticket over the live socket, so that a reconnect does not need a
separate `POST /v2/remote/sessions/<id>/ticket` request. The Worker setting `ACCOUNT_LIVE_TICKETS`
turns it on (`on`). When it is not `on`, the `state` message does not list `tickets`, the object
ignores ticket requests, and clients keep the HTTP route.

Wire, in `packages/contracts/src/account-live.ts`:

- The `state` message has `features: ["tickets"]` when tickets are on. Released clients ignore the
  field.
- The client sends `{"type":"ticket-request","id","sessionId","clientPublicKey"}`. The `id` has at
  most 64 characters; it only matches the reply to the request.
- The object answers `{"type":"ticket","id","ticket","expiresAt","signalUrl"}` or
  `{"type":"ticket-error","id","status","code"}`. The codes are the codes of the HTTP route:
  `sign_in_required` (401), `session_inactive` (403), `rate_limited` (429),
  `service_unavailable` (503), and each `RemoteControlPlaneError`.
- A request that does not decode gets no reply. The ticket messages are not in the
  `AccountLiveMessage` union, so released clients ignore them.

Security:

- The route authenticates the upgrade and sets the header `x-openbot-live-account`. It always
  replaces a value from the client. For a session token the value is the token hash and whether the
  socket came from the browser cookie; for an access token it is the auth session ID, the user ID and
  the token expiry. The object keeps the value in
  the socket attachment, not in storage.
- Each request runs `findSignedInSession` and `issueSignedInSessionTicket`, as the HTTP routes do.
  A browser cookie socket gets tickets only for remote sessions of the same sign-in, as
  `/api/browser/v2/remote/sessions/<id>/ticket` does. A bearer socket gets tickets for each remote
  session of its user, as `/v2/remote/sessions/<id>/ticket` does.
  The object uses the same truth dependencies as the HTTP route. With the object source
  (`HOST_TRUTH_SOURCE` `object`, `TICKET_TRUTH_MODE` `read`), HostState and the AccountLive session
  copy answer the check, as for the HTTP route, so an ended session or a revoked sign-in is refused at
  once, also when the D1 replica still has the old row. When HostState does not answer, the request
  gets a 503 `ticket-error`, not 401, and the client sends the request to the HTTP route. Without the
  object source, D1 checks the sign-in each time, so a revoked sign-in gets 401 on its next request.
- The object reads its own session copy for its user directly (`localTicketAccount` in
  `account-live-object.ts`), not through a call to its own stub.
- A socket opened with an access token gets 401 `sign_in_required` after the token expires. The
  client then opens a new socket with a new token.
- One object handles at most 8 ticket requests at the same time; more get 429.

Clients:

- Desktop, web and mobile use a live ticket when their socket is live and its `state` lists
  `tickets`. The share extension and the browser extension have no live socket and keep the HTTP
  route.
- `requestTicket` in `packages/team-client/src/account-live.ts` waits at most 3 s and sends at most
  8 requests at the same time. A timeout, a closed socket, a `ticket-error`, a Signal URL that
  `decodeRemoteSessionTicket` refuses, or a missing feature gives `null`, and the client sends the
  same request to the HTTP route. So an error keeps the HTTP meaning, for example a 403 that makes
  `createBootstrap` start a new session.
- `scripts/account-live-client-probe.ts` drives the real client in `bun run test:account-live`.

Cost: a ticket request is a WebSocket message, billed at 1/20 of a request, and writes no object
row (E2E write-budget check). With the object source, the session check reads the objects, as the
HTTP route does. A ticket that the objects answer makes no main D1 read; a miss uses the same
fallback as the HTTP route. Without the object source, the session check reads D1.
`bun run test:account-live` checks a valid ticket, an ended session that D1 still shows as open, and a
HostState outage, with the object source on.

### Ticket in the session start

A client that starts a new remote session can get its first ticket in the same request. The Worker
setting `SESSION_START_TICKET` turns it on (`on`). It is not set in the production `vars` of
`apps/auth-api/wrangler.jsonc` (off) and is `on` in `env.test`.

- `POST /v2/remote/sessions/` and `POST /api/browser/v2/remote/sessions/` take an optional
  `clientPublicKey`. When the setting is `on` and the key is text, the response adds
  `sessionTicket: {ticket, expiresAt, signalUrl}`. The Worker issues it with `findSignedInSession`
  and `issueSignedInSessionTicket`, the same checks as the ticket route
  (`apps/auth-api/src/server/session-start-ticket.ts`).
- A ticket failure does not fail the start: the response is the old `{sessionId, hostId, expiresAt}`
  with no `sessionTicket`. An old client body (`{hostId}`) also gets the old response.
- `createBootstrap` in `packages/team-client/src/remote-directory.ts` and `startRemoteSession` in
  `src/main/central-auth-manager.ts` send the key and decode the response with
  `decodeRemoteSessionStart`. With no `sessionTicket`, or one that does not decode, they send the
  ticket route as before. An old Worker ignores the key. The browser extension now starts its session
  through `createBootstrap` too.
- The start route accepts both the session token and a valid access token (resolving the backing
  session token hash so older clients that send an access token do not get a 401, drop their
  access token and retry). `requiresAccountSessionToken` still lists `POST /v2/remote/sessions`
  so newer clients send the session token directly.
- Signal accepts each ticket one time only (replay check on the ticket `jti`), so a client cannot
  use a ticket again in the same session. A reconnect uses the resume token, or a new ticket.

Requests for one connect with a new session (`bun run test:session-start-ticket`, report in
`.openbot-build/session-start-ticket-e2e/report.json`): 2 with the setting `off` (start and ticket),
1 with it `on`. Rollback: set `SESSION_START_TICKET` to `off`, or remove it. Clients then use the
ticket route again. No data changes.

## Server list

A client can get its server list over the live socket, so that it does not send
`GET /v2/remote/hosts/`. On 2026-12-04 that route was 11.1% of the Worker requests (about 1.7 M a
day): the browser extension sent 68%, desktop 13%, iOS 12% and Android 5%.

Switch and rollback:

- The Worker setting `ACCOUNT_LIVE_HOSTS` turns it on (`on`). It is on in `env.test` and off in
  production (not set).
- To roll back, remove the setting or set it to `off` and deploy. The `state` message then does not
  list `hosts`, the object ignores server list requests, and each client goes back to the HTTP route
  at its next list. No data changes.

Wire, in `packages/contracts/src/account-live.ts`:

- The `state` message lists the feature `hosts` when the setting is on.
- The client sends `{"type":"hosts-request","id","bookmark"}`. `bookmark` is the newest D1 bookmark
  of the client, or `null`.
- The object answers `{"type":"hosts","id","body","bookmark"}`. `body` is the same JSON as the HTTP
  route body (`listHostsWithTransfers`, in `src/server/host-list-route.ts`). The other answer is
  `{"type":"hosts-error","id","status","code"}`, with the codes of the HTTP route: `unauthorized`
  (401), `rate_limited` (429), `too_large` (413), `service_unavailable` (503), and each
  `RemoteControlPlaneError`.
- A request that does not decode gets no reply. Released clients ignore the new messages.

Limits:

- Each request checks the sign-in in D1 again, so a revoked sign-in gets 401 on its next request.
  A socket opened with an access token gets 401 after the token expires.
- One object handles at most 4 server list requests at the same time; more get 429.
- A reply is at most 1 MB (`ACCOUNT_LIVE_HOSTS_MAX_BYTES`). A larger list gets 413, and the client
  uses HTTP. The E2E test lists 1500 servers in one message and gets 413 for 4000 servers with long
  names.
- The read uses the newer of the object bookmark and the request bookmark, so a list after a change
  that the client made shows that change. The reply bookmark goes back to the client bookmark store.
- A request writes no object row (E2E write-budget check). It does not reduce D1 reads.

Clients:

- Desktop, web and mobile ask the socket when it is live and its `state` lists `hosts`. They list
  at the same times as before; only the transport changes.
- `requestHosts` in `packages/team-client/src/account-live.ts` waits at most 5 s and sends at most
  4 requests at the same time. A timeout, a closed socket, a `hosts-error` or a missing feature
  gives `null`, and `RemoteTeamDirectoryClient` sends the same request to the HTTP route. So an error
  keeps the HTTP meaning.

Browser extension:

- The extension has no live socket. Its panel connects to a server through an offscreen document,
  and `background.ts` closes that document when the panel connects and when it is idle
  (`closeOffscreenIfIdle`). A socket would open again in each cycle, and one WebSocket upgrade costs
  about as much as one list request. So a socket does not reduce its requests.
- Instead, the extension keeps the last list that is not empty in `chrome.storage.local`
  (`openbot.host-list.v1`) for 15 minutes, for the same account. It loads the list again only when
  the 15 minutes end, after a sign-in, or after a server error that can come from an old list
  (`identity_changed` or `unavailable`). An offline server (`server_off`) and `update_required` keep
  the list. Sign-out deletes it.
- When Signal reports `signal/host_unavailable`, the extension skips the four short retries.
  The first automatic retry for that server waits 15 to 18 seconds. The base delay then
  doubles to a maximum of 5 minutes. Jitter adds up to 20%. If all visible servers are offline,
  the panel tries each once, then waits to retry the saved server. A manual retry or a network
  recovery can start a connection at once. Other temporary errors keep the short retries.
- The side panel does not read this copy. Each time it opens or lists again, it loads the list,
  so a new server shows at once, and it saves the new list for the offscreen document.
- `scripts/browser-extension-retry-e2e.ts` checks it: the side panel sends 1 list request, 6 send
  cycles inside the 15 minutes send 0, and 1 after the 15 minutes end.

## Host list copy

On 2026-12-04, at the peak, `GET /v2/remote/hosts/` made about 1,060 requests a minute. Each one
read the host list in one D1 statement (`hostsWithIncomingTransfers` with the key handovers and the
incoming owner transfers). The reads use a replica session, but about 40% still went to the primary.

With `HOST_LIST_COPY_MODE` set to `on`, the route asks the `AccountLive` object of the user
(`hostList(user, bookmark)` in `src/server/host-list-copy.ts`) and does not read D1 itself. The
object keeps the last list of its user in memory. It reads D1 again only when:

- it has no copy (a new or evicted object),
- the copy is 120 s old or older (`HOST_LIST_COPY_MAX_AGE_MS`; 45 s until 2026-12-15),
- the request bookmark is newer than the bookmark of the copy, so a list after a change that the
  client made shows that change,
- the user ID or the email is different (the email selects the incoming owner transfers).

Each `changed` call with the topic `servers` or `profile` deletes the copy. A read that started
before the delete does not become the copy. A request can share a read for the same account
if the read covers its bookmark. If a newer bookmark starts another read, only that read can
replace the copy. The first caller still gets its own reply.

Changes that delete the copy:

- The outbox events that already exist: a new host, an invitation, a membership change, an owner
  transfer (to the recipient, the old owner and the new owner), a host deletion, a plan or license
  change, and a profile change.
- With the mode on, each `#hostChanged` of a whole host (not the `access` scope) also adds
  `account-servers-changed` for each active member. This covers a key handover, a host
  registration again and a credential revoke. A logo change, a plan change, a license change and a
  host deletion already notify each active member, so they do not add this notice a second time. An
  accepted owner transfer notifies the old and the new owner, and with the mode on also each other
  active member in the same batch: the new auth epoch and the member limit of the new owner are in
  their list. An invitation
  accept, a join by company sign-in and a membership change notify only the member whose list
  changes, so they do not notify each member of the host.

Revoke rule: a removed member must lose the host in 130 s or less. A removal sends a notice, so the
next list does not show the host. When the notice does not arrive, the copy is too old after 120 s
and the next list reads D1.

Failures: when the call to the object fails (for example, the binding is not there), the route reads
D1 as before. When the D1 read in the object fails, the route returns the same error and does not
read D1 again, so an overload does not double the reads. A `RemoteControlPlaneError` keeps its
status and code. The object marks a failed reply as `overloaded` when its D1 had an overload that a
retry did not fix. The route then records the overload in its own isolate, so the 500 answer gets
`Retry-After`.

The response body does not change. The socket `hosts-request` path and the browser route
`/api/browser/v2/remote/hosts` do not use the copy yet.

Switch and rollback: `HOST_LIST_COPY_MODE` is `on` in production from 2026-12-06, and `off` in
`env.preview` and in `env.test`. It needs the `ACCOUNT_LIVE` binding. To roll back, set it to
`off` and deploy. No data changes.

E2E: `apps/auth-api/scripts/host-list-copy-e2e.ts` (`bun run test:host-list-copy`). With the mode
off, each list reads D1. With the mode on, the body is the same, and 5 repeated lists make 0 D1
queries in the Worker and in the object. A new host, a key handover, an owner transfer (new,
cancelled and accepted) and a member removal each show in the next list. A removal with no notice
stays more than 100 s and shows in 130 s or less. The report is in `.openbot-build/host-list-copy-e2e/`.

## Host presence

A host can keep a socket open to its `HostState` object, so that members learn in less than 5 s
that the host went offline. The host side is in `src/main/host-live-connection.ts` (see [Host client](#host-client)).
The desktop, web and mobile clients use presence (see [Presence client](#presence-client)).

Route and setting:

- `GET /v2/remote/hosts/<id>/live` is a WebSocket upgrade. The host sends its machine credential in
  `Authorization: Bearer`. The route checks it with `assertHostCredential`, as the other host routes
  do, removes the header, and sets `x-openbot-live-host` to the host ID. The object never sees the
  credential.
- The route is on when the `HOST_STATE` binding is present. When the binding is missing, the route
  answers 404. A request that is not GET gets 405, and a request that is not a WebSocket upgrade gets
  426. The Worker setting `HOST_LIVE_MODE` turned it on in production from 2026-11-30; since
  2026-12-06 the code always takes that value, and the setting is gone. Production and the test
  Worker have the binding; the preview Worker does not. To stop it, revert that code change: the
  route answers 404 again, and hosts try again after 22.5 min to 37.5 min.
- The object accepts the socket with hibernation, and answers `ping` with `pong` with no wake-up. It
  keeps at most 4 sockets for each host and closes the oldest.

Offline and online:

- When the last host socket closes, the object sets one alarm for 3 s later. When a host socket is
  open again at the alarm, it does nothing. So a reconnect in less than 3 s sends nothing.
- At the alarm, the object writes `host_presence(offline_at)`, reads the active members of the host
  from the D1 replica (`remote_memberships`, at most 1000 rows), and calls `AccountLive.presence` of
  each member, at most 6 at the same time, with a 1 s limit for each call.
- When a host socket opens after an `offline` was sent, the object deletes the row and sends
  `online` the same way. It sends `online` only after the `offline` fan-out is done. It never sends
  `online` when it did not send `offline`.

Wire, in `packages/contracts/src/account-live.ts`:

- The message is `{"type":"presence","host","online","at"}`. `at` is the time of the change in
  milliseconds. It has no `version`, and it does not change the state version.
- Only a socket that opens `/v1/live?caps=presence` gets it. The object keeps the flag in the socket
  attachment. A socket without the cap gets no presence message.
- The message is not in the `AccountLiveMessage` union. `decodeAccountLiveMessage` returns `null`
  for it, and released clients ignore `null`. `decodeAccountLivePresence` reads it.
- A client keeps the newest `at` for each host and ignores an older message.

Cost (E2E write-budget check):

| Event | `HostState` rows written | `AccountLive` rows written |
| --- | --- | --- |
| Host connect, reconnect, second socket | 0 | 0 |
| Close with a reconnect in less than 3 s | 0 | 0 |
| First `offline` of an object | 3 (the table once, then the row) | 0 |
| Next `offline` | 1 | 0 |
| `online` | 1 | 0 |

A presence change writes 1 row, not 0, so that an object that was evicted after an `offline` still
sends `online` when the host comes back. The `apps/auth-api` rules permit 0 or 1 row for a presence
change. A presence change also reads 1 D1 replica query and sends 1 RPC to each member object.

Presence is a notification, not critical state: there is no outbox and no retry. When a call fails,
the Signal peer socket of the host is still the source of truth, and the client finds the state at
its next connect.

Known gaps:

- While `HOST_LIVE_PUSH` is not `on`, a revoked host credential keeps its open socket until the
  socket closes. With it `on`, see [Live Activity pushes](#live-activity-pushes).
- When a deploy restarts the object in the 3 s window, the object can miss an `offline`. No false
  `offline` is the better failure.
- A host with more than 1000 active members tells only the first 1000.
- After the host comes back, `online` waits for the `offline` fan-out to end.
- A host that loses power or its network sends no close frame. Its socket stays open until the
  Cloudflare edge closes it, which takes much longer than 3 s, so its `offline` comes late. The ping
  auto response does not wake the object. A stale-socket alarm for each connected host would wake
  the object for each check: at 10,000 hosts and one check each 60 s, about 14 million object
  requests per day. The 100x plan is to lower Cloudflare cost, so the object does not do
  this. A client must not treat a missing `offline` as proof that the host is online.

`bun run test:host-live` (`apps/auth-api/scripts/host-live-e2e.ts`) drives the route, both objects
and the released decoder in the local Worker, and writes `.openbot-build/host-live/report.json`.
It checks: mode off gives 404; no token, a bad token and a session token give 401; `offline` arrives
in less than 5 s (about 3.0 s); a reconnect in less than 3 s sends nothing; the row counts above; a
socket without the cap and a user who is not a member get nothing; the old client keeps its version. It
also checks the Live Activity pushes (see [Live Activity pushes](#live-activity-pushes)).

### Host client

`HostLiveConnection` (`src/main/host-live-connection.ts`) is an Effect service with its own managed
runtime. `application-services.ts` builds it after the host service, and the teardown step
`hostLive` (89, before `host` at 90) disposes it. A desktop and a hosted server use the same code.
It needs no window.

- It holds one socket while the local host is `online` and the account has a machine credential for
  the host ID (`hostSiteCredential`). A client that only joins servers has no `online` host, so it
  opens no socket. The URL is `hostLivePath(hostId)` on the account API origin
  (`resolveApiUrl("/")`), with `ws:` or `wss:`. The proxy comes from the Electron session, as for
  the Signal ingress socket. The host allows 15 s for proxy lookup and then 15 s for the
  handshake, including the proxy tunnel. A timeout cancels a pending tunnel.
- Each host status change and each account change reads the target again. A new host ID or a new
  credential opens a new socket. A sign-in or sign-out change starts again, also after a refusal.
  The local server process waits until it publishes the server. Removing the credential on
  unpublish closes the socket.
- After a close of an open socket, it connects again after 0.5 s to 2.5 s. This must stay less than
  the 3 s offline delay: a Worker deploy closes all sockets at the same time, and a slow reconnect
  sends a false `offline` to each member. The jitter spreads the `assertHostCredential` reads.
- A socket that closes in less than 30 s after it opened counts as a failure for the next close.
  A failed open (no `open` event) also counts. Each failure doubles the delay, from 1 s to 2 s at
  the first failure up to 2.5 min to 5 min. For 429, 500 and 503, the host adds the delay in
  `Retry-After` to this delay. It accepts whole seconds. The total delay stays within 5 min.
- It sends `ping` each 30 s. With no `pong` in 10 s, it terminates the socket and connects again.
  A timeout on the first ping counts as a failure even after 30 s.
- 404 (mode off): it tries again after 22.5 min to 37.5 min, or at the next sign-in change or app
  start. A 401 or 403 from the account service stops attempts until the credential, the host ID
  or the sign-in state changes. After 12 consecutive proxy lookup or tunnel failures, attempts
  pause. The host can try again when its Signal connection is ready, the computer wakes or the
  main window gets focus. These events leave an active socket open. A failure from the account
  service after the tunnel opens does not count as a proxy failure.
- Sign-out, a removed host (no `online` status or no credential) and app shutdown close the socket
  with code 1000. The object then sends `offline` after 3 s.
- The logs contain no credential, no URL and no header.

Known gaps: a silent network loss on the host is found only by the missing `pong`, after 30 s to
40 s. The server side has the gap in [Host presence](#host-presence). Three closes in sequence, each
less than 30 s after its open, can wait more than 3 s and send a false `offline`.

`bun run test:host-live-client` (`scripts/host-live-client-e2e.ts`) drives the real service against
a local Bun WebSocket server and writes `.openbot-build/host-live-client/report.json`. It checks the
path and the bearer, the reconnect delay after a server close, ping and pong, the backoff after
failed opens, 404, 401, 403, a new credential, sign-out and shutdown. It is a manual check.

`node --import tsx scripts/live-connection-recovery-e2e.ts` checks the desktop account and host
clients with a local HTTP proxy and WebSocket server. It writes the results to
`.openbot-build/live-connection-recovery/report.json`. The local Worker test
(`bun run test:host-live`) also checks slow and failed credential reads, expiry during setup,
and a lost reply after the object accepts a socket.

### Presence client

The shared client opens `/v1/live?caps=presence` (`accountLivePresenceUrl`), keeps the newest `at`
for each host, and gives each newer message to the `presence` callback. `createHostPresenceRouter`
ignores a host that the user does not have, calls `offline` at once, and calls `online` after a
random delay of 0 to 1 s, so that the members of one host do not all connect at the same time.

- `offline` for a joined server that is not connected shows the existing offline state ("The host
  is offline.") and slows the reconnects. The desktop uses its offline delay (5 min, 15 min while
  the app is not focused) until `online`, app focus, a wake, a server select, a directory change or
  a transport connect. Web and mobile (`hostOffline` in `remote-recovery.ts`) wait 5 min after the
  last attempt until `online`, a refresh, a foreground, a network change or a successful connect.
- `online` starts a reconnect at once (after the spread). The desktop skips it when the server is
  connected or the Signal room already waits for the host.
- When the client is connected over Signal, `offline` changes nothing: the Signal peer connection is
  the source of truth. The desktop also ignores `offline` while a hosted server sleeps, wakes or
  starts, while a host restarts, and while reconnects are suspended.
- Presence never lists the servers again and never loads the owner transfers.
- There is no host capability gate: an old host never opens the host socket, so its members get no
  presence, and an old client does not send the cap, so it gets none.

`bun run test:account-live-presence-client` (`scripts/account-live-presence-client-e2e.ts`) drives
the shared client, the desktop account live connection and `RemoteServerManager` against a local Bun
server, and the shared recovery and router directly. It writes
`.openbot-build/account-live-presence-client/report.json`. It checks the cap, an older `at`, offline
and the slow retry, `online` in about 1 s, an unknown host, `offline` while Signal is connected, and
no host list. It does not drive the web or mobile UI. It is a manual check.

## Live Activity pushes

The host sends its Live Activity pushes over the host socket of [Host presence](#host-presence), not
as one `POST /v2/remote/hosts/<id>/live-activity` each. That route was 6.4% of all account Worker
requests (about 990,000 a day), and 98% of it came from hosts. Cloudflare bills an incoming
WebSocket message to a Durable Object at 1/20 of a request.

Switch:

- The Worker setting `HOST_LIVE_PUSH` turns it on (`on`). It needs the `HOST_STATE` binding too. It is not set in production, preview or test: the pushes use HTTP.
- To turn it on, add `"HOST_LIVE_PUSH": "on"` to the production `vars` of
  `apps/auth-api/wrangler.jsonc`. `HostState` reads the setting from the objects Worker, not from
  the route. The deploy script deploys the objects Worker first, and that deploy closes all
  sockets. The hosts connect again after 0.5 s to 2.5 s, also when the main Worker is still the old
  one, and get the hello from the new object. So all hosts get it in 0.5 s to 2.5 s.
- To roll back, remove the setting. The objects deploy closes all sockets, new sockets get no
  hello, and the hosts send HTTP again. The object also stops to answer socket pushes. A host that
  gets no answer in 8 s sends the push over HTTP.

Wire, in `packages/contracts/src/account-live.ts`:

- The route gives the SHA-256 of the machine credential (base64url)
  to the object in `x-openbot-live-credential`. The route removes this header from the client
  request first. The object keeps the hash in the socket attachment. When its own
  `HOST_LIVE_PUSH` is `on`, it sends the hello `{"type":"state","features":["live-activity"]}`. The
  object never sees the credential itself.
- The host sends `{"type":"live-activity","id",...push}`. The push fields are the same as the HTTP
  body. `id` has 1 to 64 characters.
- The object replies `{"type":"live-activity-result","id","status","code"}` with the HTTP outcomes:

| Status | Code | Cause | Host |
| --- | --- | --- | --- |
| 204 | `null` | APNs took the push | sent |
| 410 | `live_activity_gone` | APNs says the token is gone | gone |
| 400 | `invalid_live_activity` | the push fields are not valid | error, no HTTP |
| 400 | `live_activity_rejected` | APNs rejected the push | error, no HTTP |
| 429 | `rate_limited` | the per-host limit of `LIVE_ACTIVITY_RATE_LIMITER` | error, no HTTP |
| 401 | `host_unauthorized` | the credential changed | HTTP |
| 503 | `live_activity_unavailable` | APNs, D1, the rate limiter or the queue failed | HTTP |

- A released host never sends the message, and a released Worker never sends the hello, so both
  directions in the support window keep HTTP. The host socket is not the Team API, so there is no
  team capability.

Host client (`sendLiveActivityWithFallback` in `src/main/host-live-connection.ts`):

- It sends over the socket only when the socket is open and its hello has `live-activity`.
- It uses HTTP when there is no socket, no feature, no reply in 8 s, or the socket closes before the
  reply, and for each status that the table does not mark "no HTTP".
- A reply that comes after the 8 s limit is dropped. The HTTP push that follows can then show the
  same update twice. Both carry the same `timestamp`, so the phone shows the same state.

Limits and checks in `HostState`:

- At most 6 APNs requests at the same time for each host. At most 64 pushes wait; more get 503.
- A push writes 0 rows. The object checks the credential hash before each push: from memory for
  30 s after a good check, then from the fresh local copy of the host row, then from the D1
  replica, then from the primary.
- The rate limit key is `host:<id>`, the same key as HTTP, so both paths share one budget.

Revoke:

- `registerHost` (a new credential), `revokeHostCredential` and `deleteHost` call
  `HostState.closeHostSockets` after the change. It closes each host socket with another credential
  with code 4003 (`HOST_LIVE_CREDENTIAL_CLOSE_CODE`), with a 1 s limit and no retry.
- When this call fails, the next push checks the credential again in at most 30 s plus the replica
  lag. A push with a bad credential gets 401, and the object closes the sockets of that credential
  with 4003. So a revoke takes effect in less than 60 s.
- The call happens only while `HOST_LIVE_PUSH` is `on`. After a rollback, the object answers no
  socket push.

Cost: a push is one WebSocket message (1/20 of a request) in place of one Worker request. The
object stays awake while APNs answers, so it adds duration. A credential check reads D1 at most
once each 30 s for each host. The objects Worker bundle is 1,004,853 bytes (limit 3,000,000).

Follow-ups: the Android relay (`/v2/remote/hosts/<id>/notification`) still uses HTTP. It needs a
session check and FCM in the object, so it is not in this change.

`bun run test:host-live` checks: no hello and no APNs call while off; the hello while on; 204, 410,
400 rejected, 503 and 400 invalid; at most 6 APNs requests at the same time; 0 rows written; 429;
401 and the 4003 close after a credential change; `closeHostSockets` keeps the new credential and
closes the others; a revoke closes all. `bun run test:host-live-client` checks: HTTP with no hello;
204 sent; 410 gone; 429 and 400 with no HTTP; 401 and 503 with HTTP; HTTP after a reply timeout;
HTTP at once after a close.

## Restore

To restore one object to an earlier point in time, use
[truth-object-restore.md](../runbooks/truth-object-restore.md).
