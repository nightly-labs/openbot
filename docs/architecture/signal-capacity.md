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

### Weekday peak

Monday 2026-12-07, measured: two read-only samples over SSH at 11:56Z and 12:32Z, 60 s each. CPU is
the share of one core, all threads of the container. Sockets, peers, RSS and the CPU for 1k sockets
are from 12:32Z. Messages/s is the change of `openbot_remote_signal_messages_total` between the two
samples. TURN allocations are the mean of the OpenPanel `signal_capacity` events from 11:30Z to 12:10Z.

| Home | Cores | Steal | Signal sockets | Peers | Messages/s | Signal CPU | CPU for 1k sockets | Signal RSS | TURN allocations | coturn CPU | nginx CPU |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `b` (entry) | 32 | 0% | 25,123 | 5,075 | 71 | 32%, 33% | 1.3% | 886 MB | 15,082 | 28% | 75% |
| `a` | 16 | 0% | 13,350 | 4,003 | 55 | 19%, 37% | 2.8% | 577 MB | 14,936 | 35% | 35% |
| `sfo` | 6 | 0% | 7,935 | 2,556 | 30 | 15%, 18% | 2.3% | 435 MB | 7,288 | 21% | 12% |
| `us` | 4 | 5%, 17% | 7,245 | 2,070 | 27 | 30%, 86% | 11.9% | 461 MB | 6,247 | 23% | 18% |
| `sg` | 4 | 41%, 42% | 10,041 | 3,047 | 51 | 100%, 109% | 10.9% | 641 MB | 12,344 | 54% | 64% |
| `jp` | 6 | 7%, 10% | 3,645 | 1,446 | 44 | 18%, 19% | 5.2% | 337 MB | 4,401 | 34% | 19% |
| `au` | 4 | 0% | 2,567 | 709 | 9 | 10%, 10% | 3.7% | 293 MB | 2,561 | 5% | 4% |
| All | | | 69,906 | 18,906 | 287 | | | | 62,859 | | |

- `sg` is above one core. The OpenPanel `signal_cpu_core_pct` of `sg` is 105% to 116% each hour
  from 01:00Z to 11:00Z. A thread sample (30 s, 11:58Z) gives 71% for the JavaScript thread and 28%
  for the garbage collector threads (`HeapHelper`, `mi-scavenger`). The highest event loop lag in
  each 5 min report from 11:30Z to 12:10Z has a median of 792 ms (highest 1,000 ms). On the homes
  with no steal, it is less than 35 ms.
- `us` has the same sockets in the two samples, but its Signal CPU goes from 30% at 5% steal to 86% at
  17% steal. Its event loop lag median is 500 ms. Its JavaScript thread used 14% of one core at
  11:59Z, during the low-steal period.
- The CPU for 1k sockets increases with steal: `b` 1.3%, `au` 3.7% (no steal), `jp` 5.2% (7% to 10%),
  `us` 4.4% to 11.9%, `sg` 10.1% to 10.9% (41%). The messages do not explain it: `jp` has 12
  messages/s for 1k sockets and `sg` has 5. That steal is the cause is not confirmed.
- On `a`, the OpenPanel containers (two workers, the API and ClickHouse) used about 3.5 cores at
  12:32Z (load 27 on 16 cores). This is the cause of the higher Signal CPU of `a` in the second
  sample (not confirmed).
- From 2026-12-01 to 2026-12-07, the 11:50Z sum of the OpenPanel `signal_capacity` events grew from
  55,442 to 68,119 sockets (3.5% a day) and from 53,782 to 63,395 TURN allocations (2.8% a day).
  At 12:32Z the total still grew, so the daily peak can be later (not confirmed).

### Saturday

Saturday 2026-12-05, 11:53Z (TURN at 12:20Z), measured read-only over SSH. CPU is the share of one
core over 60 s.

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

These dates use the higher Signal CPU of the two Monday samples, 3.5% a day for Signal and 2.8% a
day for TURN. They assume that the CPU grows with the sockets and that the steal stays the same (not
confirmed).

| Home | Signal at 70% of one core | Signal at 100% | TURN at 40,000 |
| --- | --- | --- | --- |
| `b` | 2026-12-28 | 2027-01-08 | 2027-01-11 |
| `a` | 2026-12-25 | 2027-01-04 | 2027-01-11 |
| `sfo` | 2027-01-15 | 2027-01-25 | 2027-02-06 |
| `us` | now | 2026-12-11 | 2027-02-12 |
| `sg` | now | now | 2027-01-18 |
| `jp` | 2027-01-13 | 2027-01-24 | 2027-02-24 |
| `au` | 2027-02-02 | 2027-02-13 | 2027-03-16 |

At 3.5% a day from 2026-12-07, the load is 2 times on 2026-12-27, 3 times on 2027-01-07, 10 times on
2027-02-11 and 100 times on 2027-04-19.

## Plan

A host has one home (`remote_hosts.signal_home`), and its clients use that home. A new home gets
only new hosts: the account service chooses a home with `nearSignalHomes` and
`rendezvousSignalHome`, and a host keeps its home. To move the hosts of a full home, change their
stored home; the [home check](signal-restart.md#home-check) then moves each host in 5 minutes.

### Now: `us` and `sg`

1. The weekday peak is measured (above). `sg` is above one core, and `us` goes above 70% when its
   steal increases.
2. Add homes on machines that have no CPU steal, next to `us` and `sg`. Since 2026-12-05 the home
   `sfo` (San Jose, 6 cores, no steal at the test) takes new hosts near the US west coast and the
   hosts in China with `us`. Since 2026-12-06 the home `jp` (Tokyo, 6 cores, no steal at the test)
   takes new hosts near Japan and East Asia. A new home is one Worker deploy, and a Worker deploy
   also removes it. The hosts of `us` keep their home. To move some of them, set `REMOTE_SIGNAL_SPREAD_HOMES=us`.
   To retire `us`, remove it from the Worker variables. The `sg` replacement waits for its machine.
   Since 2026-12-11, `REMOTE_SIGNAL_SPREAD_HOMES=us,sg` and the country rule `sg+jp` for `TH`, `VN`,
   `PH`, `HK`, `MY` and `ID` move about half of those hosts from `sg` to `jp`, and the other hosts of
   `sg` take the home that the distance rule gives a new host (`a`, `b` or `au` for some of them)
   ([country rule](../remote-session-deployment.md#regional-signal-machines)). Since 2026-12-17,
   `SG` is also `sg+jp`, because no other machine in Singapore is available.
3. Until then, do not restart `us` or `sg` while steal is above 10%: the handoff script refuses.
   Leaseweb says (ticket 1991862, 2026-12-05) that the steal on `us` is an automatic Fair Use limit
   for sustained high CPU use, not a busy host. The limit stops after the CPU use stays low for
   some time. Thus a VPS home must not run near full CPU for long; add homes before that.

### 10 times (ready by 2026-12-22)

10 times is about 600,000 Signal sockets and 520,000 TURN allocations.

- Signal: at 1.5% of one core for 1k sockets, one process holds about 46,000 sockets at 70%. Use
  35,000 for each process, so about 18 processes. Put more processes on one machine as workers
  (below), each one its own home.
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

## Workers

A machine runs its main Signal process and up to 24 more Signal processes, the workers. A process
runs JavaScript on one core, so a machine with 8 cores can run the main process and about 5 workers
next to nginx and coturn. Each worker has its own `SIGNAL_ID` and its own public name, and the
account service sees it as one more home. A host and its clients always use the same process.
Nothing routes messages between two processes.

Rejected designs:

- More processes on the same port with `reusePort`: Linux spreads the sockets, so a host and its
  client can be on two processes. The process of the client must then send each message to the
  process of the host. The slots do this only during a handoff.
- nginx hash on the host ID: the host ID is in the ticket, not in the URL, so nginx cannot read it.
- One name with the worker in the URL path: released watch, desktop, Telegram and webhook clients
  make URLs from the host name only.

A worker has `SIGNAL_ENTRY_ROLE=never`. With the default `auto`, a process is the entry when
`SIGNAL_ENTRY_HOST` resolves to its public address, so a second process on the entry machine would
start a second Discord gateway. A process with `never` refuses tickets with no `signal` claim, does
not start the Discord gateway, and does not set Telegram webhooks. It forwards webhooks to the
entry, and it takes webhooks that other homes forward to it.

The host env value `SIGNAL_WORKERS` lists the workers of the machine as `id=name,id=name`. Only add
to the end of the list: the position `n` (from 1) gives the ports, so a change of order moves a
running worker to the ports of another one.

| Part | Main process | Worker `n` |
| --- | --- | --- |
| Compose project | `openbot-remote` | `openbot-remote-worker-<id>` |
| Services | `remote-api-blue`, `remote-api-green` (profile `slots`) | `remote-api-worker-blue`, `remote-api-worker-green` (profile `worker`) |
| Signal port | `REMOTE_SIGNAL_PUBLIC_PORT` (8081, 8091 on `signal2`) | 8100 + n |
| Health and peer ports | 9642, 9643 | 9650 + 2n, 9651 + 2n (`SIGNAL_WORKER_HEALTH_PORT_BASE`, default 9650) |
| State volume | `openbot-remote_remote-api-state` | `openbot-remote-worker-<id>_remote-api-worker-state` |
| TLS | the `acme` certificate | none: nginx ends TLS and sends plain HTTP to 127.0.0.1 |
| Start | `docker compose --profile slots up -d` | `remote/scripts/signal-worker.sh <id> up -d --no-build --no-deps remote-api-worker-blue` |
| Handoff | `signal-handoff.sh` | `SIGNAL_HANDOFF_WORKER=<id> signal-handoff.sh` |

`remote/scripts/signal-workers.lib.sh` reads `SIGNAL_WORKERS` and refuses a bad ID, a bad name, an
ID two times, the ID of the main process, and more than 24 workers. The workers use the coturn and
the certificate of the machine. The capacity report reads the metrics of each worker and sends
`signal_workers`, `signal_workers_up`, `signal_worker_sockets`, `signal_worker_peer_connections`,
`signal_worker_cpu_core_pct_max` and `signal_worker_event_loop_lag_max_ms`.

### Add workers to a machine

Each step changes a production machine or the account service and needs the approval of the
developer. Run the host commands with `remote/bin/dotenvx run --overload -f remote/.env.production
-fk remote/.env.keys --`, as the [signal-deploy skill](../../.agents/skills/signal-deploy/SKILL.md)
does.

1. Add a DNS A record for each new name (for example `signal-us2.openbot.run`) to the address of the
   machine. Do not change `signal.openbot.run`.
2. Back up the host env and the nginx configuration. Add the names to `ACME_EXTRA_DOMAINS` and
   recreate `acme`. Check that the certificate has the names
   (`openssl x509 -noout -ext subjectAltName`). It is not confirmed that lego adds a name to a
   certificate that is not near its end.
3. Add `SIGNAL_WORKERS` to the host env.
4. Render the nginx server blocks with `remote/scripts/signal-workers-nginx.sh >
   /etc/nginx/conf.d/openbot-remote.workers.conf`, test with `nginx -t`, and reload nginx. The blocks
   need the stream on 443 that sends HTTPS to `127.0.0.1:8444` with `proxy_protocol`
   (`remote/README.md`, "TURN on port 443"). The main server on `127.0.0.1:8444` must be first or have
   `default_server`, so that an unknown name still goes to the main process. Check both with
   `nginx -T`. Check `worker_connections` for the new socket count (see
   [Limits of one home](#limits-of-one-home)).
5. Start each worker with `signal-worker.sh <id> up -d --no-build --no-deps remote-api-worker-blue`,
   and recreate `capacity-report`. Check `/health/ready` on each new name.
6. Account service, in one deploy: add each worker to `REMOTE_SIGNAL_HOMES`
   (`us2=wss://signal-us2.openbot.run/v1/signal`), its webhook URL to `REMOTE_AUTH_WEBHOOK_URLS`
   (`https://signal-us2.openbot.run/internal/auth-events`), and the place of the machine to
   `REMOTE_SIGNAL_HOME_LOCATIONS`. For a worker on `us`, also change the country rule to
   `CN=us+us2+...`. New hosts then spread over the main process and the workers of the place.
7. To move the hosts that the main process already has, set `REMOTE_SIGNAL_SPREAD_HOMES` to the home
   of the main process (for example `us`). Each host of that home then takes its rendezvous home
   among the near homes at its next ticket, when that home answers `/health/ready` in 2 s. About
   `1/(workers+1)` of the hosts stay. When the sockets of the processes are about equal, set the
   value back to `""`: with it on, the main process does not keep a host that the rendezvous hash
   gives to a worker. When a host asks for a new ticket after a handoff is not confirmed, so the
   time of the move is not known.

### Remove a worker

1. Remove the worker from `REMOTE_SIGNAL_HOMES`, `REMOTE_AUTH_WEBHOOK_URLS`,
   `REMOTE_SIGNAL_HOME_LOCATIONS` and the country rule in one account service deploy. Its hosts move
   at their next ticket, or 20 seconds after the worker stops.
2. Stop it with `signal-worker.sh <id> stop -t 1080`. Keep it in `SIGNAL_WORKERS` while a worker
   after it runs, so that the ports of the others do not change.

### Tests

- `bun run test:signal-worker-spread` runs the real account service placement on a local D1 with
  three homes in one place. It checks that new hosts spread over the workers, that old hosts stay
  until `REMOTE_SIGNAL_SPREAD_HOMES` names their home, that no host moves to a worker that does not
  answer `/health/ready`, and that a second ticket moves no host.
- `bun run test:signal-ingress-any-home` checks that a worker on the entry machine is never the
  entry, refuses a ticket of the entry, takes webhooks that the entry forwards, and never calls
  Discord. It also checks that the entry refuses a ticket of the worker.
- `bun scripts/signal-capacity-report-smoke.ts` checks the worker metrics of the capacity report
  and the nginx blocks of `signal-workers-nginx.sh`.

## Other risks

- `b` had 63 old nginx worker generations and `a` had 32 on 2026-12-05. Each reload keeps the old
  workers while their WebSockets stay open (timeout 1 day). At 10 times, these use more memory.
- Some hosts use their home for a long time. A home that fails moves its hosts to the next home in
  one burst.
