# Signal capacity

This page gives the measured load of each Signal home, the limits, and the plan for 10 and 100 times
the load of 2026-12-05. The [restart page](signal-restart.md) describes the slots and the handoff.

## Limits of one home

- A Signal process (`remote/api`) runs JavaScript on one core. More cores on the machine do not help
  one process. Keep one process below 70% of one core, so that a reconnect flood after a restart
  does not starve it (see the [handoff sequence](signal-restart.md#handoff-sequence)).
- coturn refuses a new allocation at `total-quota` (40,000, `remote/coturn/turnserver.conf`). Each
  allocation uses one UDP port of the relay range (49,152 ports for one relay IPv4 address), so one
  relay address cannot go above about 49,000 allocations.
- nginx on 443 holds two connections for each Signal socket and three for each TURN socket.
  `worker_processes` × `worker_connections` must be at least 6 times the peak socket count.

## Measured load

Saturday 2026-12-05, 11:53Z (TURN at 12:20Z), read-only over SSH. CPU is the share of one core over
60 s. The weekday peak (Monday 2026-12-07, about 12:00Z) is higher; add it here.

| Home | Cores | Steal | Signal sockets | Signal CPU | CPU for 1k sockets | TURN allocations | coturn CPU | nginx CPU |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `b` (entry) | 32 | 0% | 23,899 | 36% | 1.5% | 14,556 | 23% | 55% |
| `a` | 16 | 0% | 13,567 | 21% | 1.5% | 13,897 | 18% | 21% |
| `au` | 4 | 0% | 3,904 | 13% | 3.4% | 3,741 | 10% | 7% |
| `us` | 4 | 21% | 9,393 | 82% | 8.7% | 9,192 | 27% | 18% |
| `sg` | 4 | 36% | 9,490 | 83% | 8.8% | 10,994 | 69% | 34% |
| All | | | 60,253 | | | 52,380 | | |

`us` and `sg` use about 5.7 times the CPU of `b` for each socket. They are virtual machines with CPU
steal. `au` is the same machine type with no steal and uses 2.2 times `b`. The cause of the
difference is not confirmed: steal, a slower core, or a different message mix.

## Dates

Requests grew about 4% a day from 2026-11-27 to 2026-12-04. These dates assume that sockets and TURN
allocations grow at the same rate (not confirmed), and they use the Saturday load. The weekday peak
comes first.

| Home | Signal at 70% of one core | Signal at 100% | TURN at 40,000 |
| --- | --- | --- | --- |
| `b` | 2026-12-21 | 2026-12-30 | 2026-12-30 |
| `a` | 2027-01-04 | 2027-01-13 | 2027-01-01 |
| `au` | 2027-01-16 | 2027-01-25 | 2027-02-03 |
| `us` | now | 2026-12-10 | 2027-01-11 |
| `sg` | now | 2026-12-09 | 2027-01-07 |

At 4% a day, the load is 2 times on 2026-12-23, 3 times on 2027-01-02, 10 times on 2027-02-01 and
100 times on 2027-04-01.

## Plan

A host has one home (`remote_hosts.signal_home`), and its clients use that home. A new home gets
only new hosts: the account service chooses a home with `nearSignalHomes` and
`rendezvousSignalHome`, and a host keeps its home. To move the hosts of a full home, change their
stored home; the [home check](signal-restart.md#home-check) then moves each host in 5 minutes.

### Now: `us` and `sg`

1. Measure the weekday peak.
2. Replace `us` and `sg` with machines that have no CPU steal and at least 8 cores, at the same
   places. Keep the names `signal-us` and `signal-sg`; the hosts then do not change their home.
   The move changes one A record for each name and needs a new TURN relay address.
3. Until then, do not restart `us` or `sg` while steal is above 10%: the handoff script refuses.

### 10 times (ready by 2026-12-22)

10 times is about 600,000 Signal sockets and 520,000 TURN allocations.

- Signal: at 1.5% of one core for 1k sockets, one process holds about 46,000 sockets at 70%. Use
  35,000 for each process, so about 18 processes. Put more processes on one machine as extra
  workers (below), each one its own home.
- TURN: at 30,000 allocations for each relay address (75% of the quota), about 18 relay addresses.
  Each address needs its own coturn with its own relay range, or one coturn with more
  `relay-ip` values (not built).
- nginx: about 3.6 million connections on all homes. Set `worker_connections` on each home from its
  share.
- `b` and `a` have the cores (48) for about 12 Signal processes, their nginx and coturn. Add 3 more
  machines of 16 cores at the far places (`us`, `sg`, `au`). The memory, network traffic and cost
  are not estimated.

### 100 times

100 times is about 6 million Signal sockets and 5.2 million TURN allocations: about 170 Signal
processes and 175 TURN relay addresses, about 15 machines of 32 cores with 12 public addresses each.
The network traffic of the TURN relays is the open question: `au` has a 5 TB pack and used 71% of
it at 1 times. Before 100 times, look at the number of sockets for each host, the share of
connections that use TURN, and a new home for a host that does not move each host by hand.

## Extra workers

An extra worker is a second Signal process on the same machine with its own `SIGNAL_ID` and its own
public name. It is a separate home for the account service, so a host and its clients always use the
same process. Nothing routes messages between two processes.

Rejected designs:

- More processes on the same port with `reusePort`: Linux spreads the sockets, so a host and its
  client can be on two processes. The process of the client must then send each message to the
  process of the host. The slots do this only during a handoff.
- nginx hash on the host ID: the host ID is in the ticket, not in the URL, so nginx cannot read it.

The extra worker has `SIGNAL_ENTRY_ROLE=never`. With the default `auto`, a process is the entry when
`SIGNAL_ENTRY_HOST` resolves to its public address, so a second process on the entry machine would
start a second Discord gateway. A process with `never` refuses tickets with no `signal` claim, does
not start the Discord gateway, and does not set Telegram webhooks. It forwards webhooks to the
entry, and it takes webhooks that other homes forward to it.

| Part | Main worker | Extra worker |
| --- | --- | --- |
| Services | `remote-api-blue`, `remote-api-green` (profile `slots`) | `remote-api-extra-blue`, `remote-api-extra-green` (profile `extra`) |
| Signal port | `REMOTE_SIGNAL_PUBLIC_PORT` (8081, 8091 on `signal2`) | `SIGNAL_EXTRA_PORT` (8101) |
| Health and peer ports | 9642, 9643 | 9652, 9653 |
| State volume | `remote-api-state` | `remote-api-extra-state` |
| Name | `SIGNAL_DOMAIN` | `SIGNAL_EXTRA_DOMAIN` |
| Handoff | `signal-handoff.sh` | `SIGNAL_HANDOFF_WORKER=extra signal-handoff.sh` |

The extra worker uses the coturn and the certificate of the machine. The capacity report reads its
metrics when `SIGNAL_EXTRA_METRICS_URL` is set (`http://127.0.0.1:9652/metrics,http://127.0.0.1:9653/metrics`)
and sends `signal_extra_sockets`, `signal_extra_peer_connections`,
`signal_extra_event_loop_lag_max_ms` and `signal_extra_cpu_core_pct`. Each step below changes a
production machine or the account service and needs the approval of the developer:

1. Add a DNS A record for the new name to the address of the machine.
2. Add the name to `ACME_EXTRA_DOMAINS` and restart `acme`. Check that the certificate has the name
   (`openssl x509 -noout -ext subjectAltName`). It is not confirmed that lego adds a name to a
   certificate that is not near its end.
3. Back up the host env and the nginx configuration. Set `SIGNAL_EXTRA_ID`, `SIGNAL_EXTRA_PORT` and
   `SIGNAL_EXTRA_METRICS_URL` in the host env.
4. Render `remote/nginx/signal-extra-worker.conf.template` with
   `envsubst '$SIGNAL_DOMAIN $SIGNAL_EXTRA_DOMAIN $SIGNAL_EXTRA_PORT'` to
   `/etc/nginx/conf.d/openbot-remote.extra.conf`, test it with `nginx -t`, and reload nginx. The
   template needs the stream on 443 that sends HTTPS to `127.0.0.1:8444` with `proxy_protocol`
   (`remote/README.md`, "TURN on port 443"). The main server on `127.0.0.1:8444` must be first or
   have `default_server`, so that an unknown name still goes to the main worker. Check both with
   `nginx -T`.
5. Start `remote-api-extra-blue` (`docker compose --profile extra up -d --no-build --no-deps`), and
   recreate `capacity-report`.
6. Add the home to `REMOTE_SIGNAL_HOMES`, and to `REMOTE_SIGNAL_HOME_LOCATIONS` with the place of the
   machine, and deploy the account service.

`bun run test:signal-ingress-any-home` checks that an extra worker on the entry machine is never the
entry, refuses a ticket of the entry, takes webhooks that the entry forwards, and never calls
Discord. It also checks that the entry refuses a ticket of the extra worker. `bun scripts/signal-capacity-report-smoke.ts` checks the extra worker metrics.

## Other risks

- `b` had 63 old nginx worker generations and `a` had 32 on 2026-12-05. Each reload keeps the old
  workers while their WebSockets stay open (timeout 1 day). At 10 times, these use more memory.
- Some hosts use their home for a long time. A home that fails moves its hosts to the next home in
  one burst.
