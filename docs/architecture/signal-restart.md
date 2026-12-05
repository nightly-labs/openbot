# Signal restart

A Signal home (`remote/api`) holds the WebSocket of each host, client and ingress connection. Before
this change, a restart closed all of them at once. On 2026-11-27 a signal1 restart sent 24.5k D1
queries per minute for 3 minutes (the D1 primary refuses near 23k), and Signal closed 43,877 sockets
with 1013. This page describes how a home now restarts with no gap, and what it keeps after a crash.

## Layouts

| Layout | Services | Restart |
| --- | --- | --- |
| single (default) | `remote-api` with a Docker port map | Cold. All sockets close. The snapshot keeps the refusals and the trust. |
| slots | `remote-api-blue` and `remote-api-green`, profile `slots`, `network_mode: host` | Handoff with `remote/scripts/signal-handoff.sh`. No socket closes before the new process listens. |
| worker | `remote-api-worker-blue` and `remote-api-worker-green`, profile `worker`, in the compose project `openbot-remote-worker-<id>` | Handoff with `SIGNAL_HANDOFF_WORKER=<id>`. A separate home on the same machine, never the entry. See [Signal capacity](signal-capacity.md#workers). |

The slots layout needs the Nginx proxy (`REMOTE_SIGNAL_BIND_ADDRESS=127.0.0.1`, port 8081). The slots
run as the image user `bun` and cannot bind port 443. Each slot listens on the same Signal port with
`reusePort`. Linux spreads new connections between the two processes (`SO_REUSEPORT`, same user ID).
Each slot has its own health port on 127.0.0.1: blue 9642, green 9643. The health port of the other
slot is the handoff peer port. `/metrics`, `/health/*` and `/handoff/*` are on the health port only.
The slots share the volume `remote-api-state` at `/var/lib/openbot-signal` (mode 700, user `bun`).
The containers stay `read_only`, with `tmpfs` and `no-new-privileges`. `stop_grace_period` is 1080 s.

coturn and acme do not change: coturn already uses host networking, and acme writes the same volume.
Nginx keeps `proxy_pass http://127.0.0.1:8081`. The capacity report reads the metrics of each slot
(`SIGNAL_METRICS_URL` is a comma list) and uses the first that answers.

A home moves from single to slots with one cold restart, with developer approval. The
[signal-deploy skill](../../.agents/skills/signal-deploy/SKILL.md) step 6 gives the commands.

## Handoff sequence

1. The script refuses to start when `remote-api` runs, when both slots run, or when the running slot
   is not `ready`. It also measures the host CPU for 5 s and refuses when the steal is more than
   `SIGNAL_HANDOFF_STEAL_LIMIT` (10 %) or the 1-minute load is more than the core count.
   `SIGNAL_HANDOFF_IGNORE_LOAD=1` continues anyway. On 2026-12-04 the us host had 47 % steal, and
   the new slot did not answer for about 50 s in the reconnect flood: the pair unlinked and 868
   sessions got `auth_unavailable`.
2. `docker compose up` starts the other slot. Before it listens, the new process sends
   `/handoff/join` to the peer port and waits up to 60 s for the full answer.
3. The old process links as the old side, seals its state, and answers with the snapshot and the
   Discord flag. It does not drain yet.
4. While the new process waits for the answer, it already answers `ping`, `claim-ticket`,
   `auth-event`, `trusted` and `forward` from the old process. A ticket claim or an auth event that
   arrives then stays in the new process, and the snapshot import adds to it. A forwarded request
   gets 421 with the not-held marker, so the old process handles it as if it were not linked.
5. The new process opens the snapshot, links, imports the refusals, the cutoffs and the trusted
   resume tokens, and reads the auth events since `writtenAt − 120 s` (15 s limit; the log gives the
   reason when it cannot). Then it listens. A linked process does not write its snapshot on start or
   on the snapshot timer; the old process writes it when the drain starts, and the new process writes
   it on the next timer tick after the old process leaves.
6. While both run, they ping each other every 1 s, with a 10 s limit, and send the next ping only
   after the answer. Two refused pings (no listener, or the other process is not linked) or 60 s
   with no answer unlink the pair, and each process continues alone. The old process counts a 409
   from the new process as no answer until the new process answers a ping one time: a new process
   of a release before this rule answers 409 until it has read the snapshot. Trusted resume tokens go
   to the other process every 250 ms. Auth events and used tickets go at once.
7. The script waits up to 120 s for the new slot to be `ready` and `linked`. Else it stops the new
   slot, and the old slot keeps all sockets.
8. `docker compose stop -t 1080` sends SIGTERM to the old slot. The old process:
   1. stops listening, so all new sockets go to the new process;
   2. closes the hello of each new socket with 1012;
   3. writes the snapshot, sends its refusals and hands over the ingress queue (in memory, never on
      disk), because a starting host connects to the new process;
   4. starts two wave series at the same time:
      - the ingress series closes `REMOTE_DRAIN_INGRESS_PER_SECOND` (10) ingress sockets each
        second, waits up to 5 s for them to go, then hands over the Discord gateway session and the
        entries that the Discord gateway queued during the drain. Each ingress socket that opens again asks the
        account service for new route tickets, which read D1 on the primary. On 2026-11-29, 5.8k
        ingress sockets in 45 s raised the D1 primary from 4.7k to 13.5k queries a minute. At 10 a
        second, the rise is less than 3k. When the ingress sockets need more than 900 s at this
        rate, the waves get larger so that they end in 900 s;
      - the host series closes each host with its clients in waves over `REMOTE_DRAIN_SECONDS`
        (90 s). It does not wait for the ingress series: a client on the new process cannot reach
        a host on the old process;
   5. before each wave of both series, waits while the new process answers slowly: its last answer
      is more than 3 s old, or its last ping took more than 1 s. The pauses of one drain are at
      most 120 s together; the SIGTERM limit of the process grows by the same 120 s. The log says
      when the drain pauses and continues, and the drain report gives `pausedMilliseconds`;
   6. waits until 10 s after the longer series and the pauses, closes the rest, flushes the trust, sends
      `/handoff/leave` with the last refusals, and exits.
9. The script prints the drain report and the status of the new slot.

`restart: unless-stopped` does not restart a slot that `docker compose stop` stopped. SIGINT stops
at once with no drain.

## Close code 1012

The old process closes each socket with 1012 (service restart). Step 0 of this change checked each
client. No client treats 1012 in a special way, so each one reconnects as after any other close,
with its resume token, to the same URL. The new process accepts the resume token locally because
the trust came over in the snapshot and the live sync.

| Client | Code | Close handling | Reconnect |
| --- | --- | --- | --- |
| Desktop host Signal socket | `src/renderer/src/features/team/team-webrtc.ts` | 4000 ends the peer. 1008 with `rate_limited` or no refusal holds 60 s. Others reconnect. | 0.5–4 s, then backoff to 30 s |
| Desktop host gateway | `src/main/team-webrtc-host-gateway.ts` | Moves to another home only after 20 s not ready (`SIGNAL_MOVE_AFTER_MS`). | Same URL first |
| Desktop ingress | `src/main/signal-ingress.ts` | Any code: state `unavailable`. | 2 s backoff, plus up to 14 s spread when it was online |
| Client peer (desktop, web, mobile) | `packages/team-client/src/remote-peer.ts` | 1008 holds. Others reconnect. `followHost` only after 2 failed opens, after 10 s waiting for the host, or on `go-away`. With `home-watch` in `host-waiting`, the wait ticket comes after about 60 min. | `signalRetryDelay` backoff, resume token kept |

The waves spread the host and client reconnects over 90 s, and the new process checks no trusted token with D1.

## Snapshot

`state-snapshot.ts` writes `signal-state.json` every `REMOTE_STATE_SNAPSHOT_SECONDS` (30 s) and at
a drain. The write is atomic (temporary file, then rename) with mode 600. A join sends the same
sealed state from memory, not from the file.

The snapshot holds IDs and times only: used ticket IDs, revoked auth epochs, revoked memberships,
revoked and ended session IDs, route floors, the trusted resume tokens by token ID (`jti`) with host ID, session ID,
auth epoch and expiry, the ticket and route cutoffs, and the time of the last auth event. It holds no
token, ticket, body or secret.

The snapshot of a busy home is about 40 MB, mostly the revoked and the ended session IDs of the last
24 hours. The limit is 64 MB. On a 4-core home, export and seal took 1.2–1.9 s and parse and open
took 2.5–3 s, so the join answer took more than 5 s with CPU steal, and the old process unlinked
after two 409 pings while the new process read the answer. The handoff failed and the old slot kept
all sockets. A laptop measures about 300 ms for the same work, so measure on the home. Now the join
waits 60 s, the new process answers pings while it waits (step 4 above), the old process seals in
8 ms turns, and it streams the join answer and the file write. `openSnapshot` (decode and HMAC) on
the new process is still one synchronous step. A new process of an older release still waits only
5 s for the answer, so a rollback to such an image can still fail the handoff and need a cold
restart.

It is sealed with HMAC-SHA256 over `openbot-signal-state-v1.` and the payload, with the key
`REMOTE_SESSION_SECRET`. A process refuses a snapshot when the signature is wrong, when the
`signalId` is not its own, when it is older than 10 minutes, or when it is more than 30 s in the
future.

## Auth event catch-up

The account service keeps each delivered auth event for 24 hours (`remote_auth_events`, migration
0082 adds `attempted_at`). Each delivery attempt sets `attempted_at`. A Signal reads the events
after a cursor `(attemptedAt, eventId)` with the signed route `POST /v2/remote/auth-events`
(`verifyRemoteServiceRequest`, at most 500 rows for each page). An event that was never attempted is
not returned: no Signal saw it, and the outbox delivers it later.

An account service with no route answers 404. Signal then takes the safe path below.

### Auth event journal

With `AUTH_EVENT_PUSH` `on`, the account service sends a session end directly and writes no D1 row
for a Signal home that stored it. A Signal with a state directory appends each event that asks to be
stored (`OpenBot-Auth-Event-Store: 1`) to `<REMOTE_STATE_DIR>/auth-events/` before it applies it,
and answers `OpenBot-Auth-Event-Stored: 1`. At a restore, it reads the journal from the snapshot
time minus 120 s before the catch-up. A crash restart that cannot read the journal takes the safe
path. See [Auth event push](auth-event-push.md).

## Safety rules

A home never accepts a revoked session or a used ticket because of a handoff or a restart.

- **Live ticket claim.** While linked, the new process claims each first-use ticket ID through the
  old process (`/handoff/claim-ticket`, 2 s). A ticket that the old process saw is refused. When the
  old process does not answer, the hello closes with 1013 and the ticket is not accepted.
- **Refusal sync.** Revocations, ended sessions and route floors go to the other process at once,
  and again at the drain and at the leave.
- **Snapshot checks.** Signature, `signalId`, age and future skew, as above. A joining process that
  refuses the snapshot of a running process stops, and the old process keeps all sockets.
- **Catch-up before trust.** After a crash, the process imports the trusted resume tokens only when
  the catch-up of the auth events succeeds in 3 s. A trusted token that a refusal covers is not
  imported.
- **Safe path.** When the snapshot is missing or refused, or the catch-up fails, the process keeps
  only the refusals. It checks each resume token and each ticket issued before its start with the
  control plane, as before this change.
- **Handoff routes.** `/handoff/*` answer 404 unless the request is a `POST` from a loopback address
  on the health port with the handoff token (constant-time compare). `REMOTE_HANDOFF_TOKEN` falls
  back to `REMOTE_METRICS_TOKEN` when that has at least 32 bytes. Routes other than `join`,
  `drain` and `status` answer 409 while the process is not linked. `ping`, `claim-ticket`,
  `auth-event`, `trusted` and `forward` also answer while the process waits for its join answer.
- **Forward marker.** A forwarded request carries a random per-process marker, so a request is
  forwarded at most once and an outside client cannot set it.
- **No disk queue.** The ingress queue goes to the other process over loopback. It is never written
  to disk.

## Crash restart

A process that starts alone reads the snapshot from the volume. It imports the refusals in all
cases. After a successful catch-up it imports the trust and sets the route cutoff to the lower of
its start time and the snapshot cutoff. The ticket cutoff stays at its start time, so each ticket
issued before the start is checked with the control plane again. The brief asked for the snapshot
time; the start time is safer and costs only the checks of tickets from the last 180 s.

A ticket that was used in the last 30 s (one snapshot period) before a crash is not in the snapshot.
While the ticket is still valid (`TICKET_TTL_SECONDS`, 180 s), a second use is possible after the
restart. Before this change every used ticket was forgotten at a restart. A planned handoff has no
such gap, because the claim is live.

## Home check

The account service writes the new home of a host to D1 (`remote_hosts.signal_home`) before the host
gets the answer. When the answer is lost, the host stays on its old home and clients go to the new
one, so the host is online but no client reaches it.

Every `REMOTE_HOST_HOME_CHECK_SECONDS` (300 s) each home sends the host IDs of its settled host
sockets (registered at least 2 minutes before, ticket of this home) to
`POST /v2/remote/signal-hosts/homed-elsewhere`, in batches of 100. The account service returns the
hosts whose stored home is another configured home. It writes nothing. Signal closes these sockets
with 1013 "This host has another Signal home." and refuses their host hellos for 5 minutes. After
20 s not ready, a host of any released version asks for a new ticket and names the failed home, so
it gets its stored home. An account service with no route (404 or 405) stops the check for
30 minutes. Deploy the account service first.

The same batches also hold the host IDs of the waiting clients: a client that sent `goAway: true`
and `waitForHost: true`, has no connection, and whose host has no socket on this home. Its session
must wait for at least the settle time (2 minutes, or the check interval when that is shorter), so a
host that is reconnecting does not count. The check makes no other account service call. For each
waited host that the account service names, Signal sends `go-away` with `withinMs` 30000 to these
waiting clients and does not close them. The client then calls `followHost` and gets a ticket for the
new home. A home with `SIGNAL_ID` sends `capabilities: ["home-watch"]` in `host-waiting` to a client
that sent `goAway: true`. Such a client does not ask for a ticket each 10 s to 5 min while it waits; it
asks once after about 60 min (jittered) as a safety check. Without the capability, the client keeps the
10 s ticket timer that doubles to 5 min.

## Webhooks and Discord

During a handoff, a webhook can reach either process. When the ingress socket of the host is on the
other process, the request is forwarded once over loopback (15 s). In the short time after an
ingress socket closed and before it connects again, Signal answers 503, and the provider retries.
GitHub does not send a failed delivery again by itself, so a GitHub event in this gap can be lost.
Before this change, a restart lost the GitHub events of all hosts for the time of the restart.

## Ingress on any home

Each home accepts the generic webhooks (`/v1/webhooks/<route>`), the Slack events and the Telegram
updates of a host, also when the ingress socket of the host is on another home. GitHub events stay
on the entry: one event can name many hosts.

1. The home tries its own sockets and the other slot (handoff) first.
2. When no socket holds the route, it asks `POST /v2/remote/route-wake` with `wake: false`. A new
   account service adds `home: {id, url}`: the home of the ingress socket. It is the entry
   (`id: null`), or the host's own home when `SIGNAL_INGRESS_HOME_MODE` puts the ingress socket there
   ([Ingress socket on the host home](#ingress-socket-on-the-host-home)). Signal keeps the answer
   for 30 s and waits at most 1.5 s for it. The lookups have a rate limit for each sending address
   and one for all addresses. The local path uses the same cached answer, so it asks again only to
   wake a sleeping host.
3. When the home is another home, Signal sends the request body unchanged over HTTPS to it, with
   only the provider signature headers and four forward headers: `OpenBot-Signal-Forward-Time`,
   `-Address` (the sender address, for the rate limits), `-Home` (the `SIGNAL_ID` of the target, or
   `@entry`) and `-Signature`. The signature is an HMAC-SHA256 over the time, the method, the path,
   the address, the target home and the SHA-256 of the body, with a
   key derived from `REMOTE_SESSION_SECRET` (`openbot-signal-ingress-forward-key-v1`). The deadline is
   10 s. Signal relays the status, `Content-Type` and the body (at most 64 KiB) of the answer.
4. The target refuses a bad signature, or a time more than 60 s from its clock, with 401 and
   `OpenBot-Signal-Forward: refused`. It accepts a correct forward as if the request came from the
   sender address, and never forwards it again. When no socket on the target holds the route and the
   target is not the home that the forward names (for example, the entry moved and the DNS cache of
   the sender is old), the target also refuses it, so the provider gets 503 and tries again.
5. When there is no `home`, the home is this home, the target does not answer, or the target refuses
   the forward, the home acts as before: the entry wakes the host and answers 503 (or queues a Slack
   or Telegram event), and another home answers 503.

Forwarded requests that the target accepted reach the local path of the target, so the target queues
a Slack or Telegram event for a sleeping host as the entry does. A new Signal with an old account
service gets no `home` and acts as before. An old Signal ignores `home`.

`hooks.openbot.run` has one A record for each home (`remote/nginx/hooks.openbot.run.conf`), so a
provider reaches any home that answers. `signal.openbot.run` keeps its one A record and keeps
working. See [the deploy steps](../remote-session-deployment.md#hooks-name).

Metrics on the health port: `openbot_remote_ingress_forwards_total{result="forwarded"|"failed"}` and
`openbot_remote_ingress_forwards_received_total{result="accepted"|"refused"}`.

`bun run test:signal-ingress-any-home` starts two homes with a fake account service and checks the
forward, the byte-for-byte body, the refused forwards, the single hop and the fallbacks.

The Discord gateway moves once: the old process sends the session of each shard (session ID, sequence, resume URL) and the
new process resumes it. Discord deliveries that the old process holds go to the new process.

## Ingress socket on the host home

The Worker variable `SIGNAL_INGRESS_HOME_MODE` sets where the desktop ingress socket connects. It is
`on` in the production `vars` of `apps/auth-api/wrangler.jsonc`. The preview and test Workers do not
set it, so their default is `off`.

| Value | Ingress tickets | `home` in route-wake |
| --- | --- | --- |
| absent, `off` or any other value | The entry, no `signal` claim, as before. The Worker does not read or write `ingress_signal_home`. | The entry |
| `on` | The host's home (`remote_hosts.signal_home`) with its `signal` claim and URL, when the desktop asks for it | The stored `ingress_signal_home`, or the entry |
| `drain` | The entry, no claim. A new request clears `ingress_signal_home`. | The stored `ingress_signal_home`, or the entry |

The desktop sends `ingressHome` in `POST /v2/remote/hosts/<id>/ingress-tickets`:

- `place`: put the socket on the host's home. The Worker uses the stored `signal_home` of the host
  ticket and makes no new health check. It writes `ingress_signal_home` (migration 0087) only when
  the value changes.
- `entry`: the desktop has a Discord route, a GitHub route or the watch relay, or a socket that it
  put on the home failed before `ready` in the last 30 minutes. The Worker answers the entry and
  clears `ingress_signal_home`. The Discord gateway, GitHub events and the watch relay need the
  socket on the entry.
- `keep`: more routes for the open socket (`ingress-routes`). The Worker keeps the stored home.
- No field (a released desktop): the same as `entry`. A released desktop always stays on the entry.

A resume token keeps the `signal` claim, so a socket resumes on its home after a handoff. The desktop
uses a resume token from a socket on the home only when it asks for `place` again.

Signal accepts an ingress socket on a home that is not the entry when its ticket has a `signal` claim
that names that home. It refuses a claim for another home with 1008, and a socket with no claim with
1013. The entry failover closes only the sockets with no claim (`closeEntrySockets`).

Events reach the socket through [Ingress on any home](#ingress-on-any-home): each home that gets
an event and does not hold the route forwards it once to the stored home. A Telegram `/start <code>`
link reaches any home. After the account service links the chat, a home that does not hold the
chat forwards the update to the host's home, so the host gets the linked delivery there. A Signal
without this change delivers it only on its own sockets, so deploy Signal on every home before you
set the switch to `on`.

Limits:

- Signal keeps a route-wake answer for 30 s. After a host moves to another home, a home with an old
  answer forwards to the old home for at most 30 s. The old home answers 503 and the provider tries
  again.
- A home keeps the events of an offline host for 10 minutes. When the host opens its socket on
  another home in that time, it does not get them.

`bun run test:signal-host-home-ingress` starts two real homes (`a` is the entry) and a fake account
service that runs the real `RemoteControlPlane` on a migrated SQLite database. It checks the switch
absent, `off`, `on` and `drain`, a socket with no claim on `b`, webhooks to both homes, a Telegram
link, a resume on `b` and an `entry` request. It writes
`.openbot-build/signal-host-home-ingress/report.json`.

## Ingress resume

Before this change, each desktop ingress socket asked the account service for new route tickets
(`/v2/remote/hosts/<id>/ingress-tickets`) when it connected again after a handoff or a restart. Each
ticket issued before the start of the new process was then checked with the control plane again.
All hosts do this at the same time, so a restart sent a burst to the Worker and D1.

- **Capability.** A Signal with this change sends `ingress-resume` in the `capabilities` of `ready`.
- **Opt-in.** A desktop with this change sends `ingressResume: true` in each ingress hello. An old
  Signal removes the unknown field and works as before.
- **Token.** After `ready`, after each accepted `ingress-routes`, after a Telegram chat link, and
  at half of the TTL, Signal sends
  `{type: "ingress-resume", version: 1, token, expiresAt}` to an ingress socket that opted in. The
  token is HS256, signed with `REMOTE_SESSION_SECRET`, with the audience `openbot-ingress-resume`.
  It holds the session claims and the verified routes of the socket, in the same route limits. The
  TTL is 10 minutes (`INGRESS_RESUME_TTL_SECONDS`) and never more than the session expiry. An old
  desktop ignores the unknown message.
- **Resume.** The desktop keeps the token and the Signal URL. When it connects again to the same URL
  for the same host, and the token is valid for 30 s more and holds each route kind it needs, it
  sends the token as `token` with `ingressResume: true` and no route tickets. It does not call the
  account service. Signal verifies the token locally and makes no control plane call.
- **Cutoff.** Signal refuses a token whose `iat` is not after the ticket and route cutoffs with
  1008. A handoff and a valid snapshot move the cutoffs to the new process, so a token from the old
  process is accepted. A cold start sets the cutoffs to its start time, so each token from before
  the start is refused.
- **Fallback.** The desktop drops its token on a 1003, 1008 or 1009 close and connects again at
  once with new route tickets, as before this change. The refusal counts in
  `openbot_remote_auth_failures_total`. It also drops its token on a 1013 close, and when a resumed
  socket closes before it is online. Then it gets new route tickets after the backoff, so a home that
  is down or a host that moved to another home does not keep it on the old home.
- **Checks that stay.** The route floors, auth epochs, revoked memberships, revoked sessions and
  ended sessions apply to a resumed socket as to a socket with tickets. A route revoked before the
  move is not delivered.

`scripts/signal-ingress-resume-e2e.ts` tests this with the real `SignalIngress` and two handoffs and a
cold start. It writes `.openbot-build/signal-ingress-resume/report.json`.

## Metrics

Watch these on the health port of each slot. The counters start at 0 in a new process.

- `openbot_remote_auth_unavailable_total`: the 1013 closes when the control plane does not answer.
- `openbot_remote_auth_unavailable_reasons_total{reason}`: the same closes by cause. `ticket`: the
  account service did not confirm a ticket issued before the cutoff. `resume`: it did not confirm a
  resume token that is not trusted. `sibling`: the other process did not answer the ticket claim in
  2 s.
  There is no separate counter for each 1013 cause.
- The socket counts in `/handoff/status` (`sockets`, `drain`).
- Worker D1 errors 7429.

## Limits

- Tested on Linux CI only for the connection spread. On macOS the last process that binds gets all
  new connections.
- The script and the slots compose layout were not run on a real home before the first migration.
- An old account service with no catch-up route makes each crash restart take the safe path.
- A home with no state directory does not store pushed auth events. The account service then writes
  the D1 row for it, as before.
