# Concurrent remote sessions: issue #325

## Read-only production evidence

Checked on 2026-09-08. No production changes were made for this investigation.

- SSH target: `sui-alexandria`. Compose directory: `/opt/openbot/remote`.
- Signal container: `openbot-remote-remote-api-1`, created `2026-09-01T10:53:29.873613544Z`.
- Running image: `sha256:7f94a50aee8b89ccf16803c0b9811f6fe19a5d876d14cfeed51deb97e4eee6dd`.
- Running `signal-service.ts` SHA-256: `b1514f74e6b2ff708c430154b793261a667b5b107c69ee6bd79e6c0fd2356efc`.
  Its client admission code rejects every different session when a host already has a connection.
  Its protocol parser has no `multiplex` field. This confirms that this image lacks multiplex support.
- Latest Worker version observed: `bf613b5c-8c44-4c73-8226-1c2651bab5c7`, version number 265,
  created `2026-09-08T09:16:13.382129Z`, deployed at 100% at `2026-09-08T09:16:14.464933Z`.
  This is version evidence, not an end-to-end compatibility result.
- D1 records `0018_remote_device_sessions.sql` as applied at `2026-09-04 12:21:44`.
  The SELECT changed no data. Do not apply this migration again or reverse it.
- `/opt/openbot` is not a Git checkout. The public Signal health routes do not identify the source version.

To repeat the read-only checks, run from this repository:

```sh
ssh sui-alexandria 'docker inspect openbot-remote-remote-api-1 --format "{{.Image}} {{.Created}}"'
ssh sui-alexandria 'docker exec openbot-remote-remote-api-1 sha256sum /app/remote/api/src/signal-service.ts'
bunx wrangler deployments list --cwd apps/auth-api --json
bunx wrangler d1 execute openbot-auth --cwd apps/auth-api --remote \
  --command "SELECT name, applied_at FROM d1_migrations WHERE name = '0018_remote_device_sessions.sql'" --json
```

## Deployment procedure — requires separate approval

Commit and check the intended source before deployment. Use the approved commit as `HEAD` below.
Run the required CI checks first. If the target environment lacks the device-session schema or Worker,
apply the compatible additive D1 migrations before deploying the Worker. Use the existing production
CI deployment procedure. Do not infer Worker compatibility from its date alone.

Stage the approved source on the host without replacing its configuration or key files:

```sh
release_dir="/opt/openbot/releases/$(git rev-parse HEAD)"
ssh sui-alexandria "mkdir -p '$release_dir'"
git archive HEAD | ssh sui-alexandria "tar --exclude='.env*' --exclude='*/.env*' -x -C '$release_dir'"
ssh sui-alexandria "ln -s /opt/openbot/remote/.env.production '$release_dir/remote/.env.production'"
ssh sui-alexandria "ln -s /opt/openbot/runtime '$release_dir/runtime'"
ssh sui-alexandria "ln -s /opt/openbot/node_modules '$release_dir/node_modules'"
ssh sui-alexandria "ln -s /opt/openbot/remote/.env.keys '$release_dir/remote/.env.keys'"
```

The runtime and dependency links let the existing Dotenvx wrapper run. Docker installs Signal
dependencies from the approved lockfile inside the image.

On `sui-alexandria`, change to that release directory. Retain the running image **before** the build.
Run only these Signal commands; `remote:update` also updates coturn and is not appropriate here.

```sh
signal_previous_image=$(docker inspect openbot-remote-remote-api-1 --format '{{.Image}}')
docker image tag "$signal_previous_image" openbot-remote-api:before-325
# The release directory is named after the commit. `/health/live` shows it after the start.
source_commit=$(basename "$PWD")
printf '%s\n' "$source_commit" | grep -Eqx '[0-9a-f]{40}' || { echo "Not in a release directory." >&2; exit 1; }
remote/bin/dotenvx run --overload -f remote/.env.production -fk remote/.env.keys -- \
  docker compose -p openbot-remote -f remote/compose.yaml build --build-arg "OPENBOT_SOURCE_COMMIT=$source_commit" remote-api
remote/bin/dotenvx run --overload -f remote/.env.production -fk remote/.env.keys -- \
  docker compose -p openbot-remote -f remote/compose.yaml up -d --no-build --no-deps remote-api
docker inspect openbot-remote-remote-api-1 --format '{{.Image}} {{.State.Health.Status}}'
curl --fail --silent --show-error https://signal1.openbot.run/health/ready
curl --fail --silent --show-error https://signal1.openbot.run/health/live
curl --fail --silent --show-error https://signal1.openbot.run/health/turn
```

Use `signal1.openbot.run`, not `signal.openbot.run`: the entry name can point to `signal2`.

With more than one home, build on one home only. `remote/scripts/signal-image.sh <tag> <build home>
<home>...` keeps the running image of each home as `openbot-remote-api:before-<tag>`, builds on the
first home, loads the same image on the others, and checks that each home has the same image layers,
configuration and commit. On the other homes, run only the `up` commands with `--no-build`. The
[signal-deploy skill](../.agents/skills/signal-deploy/SKILL.md) gives the order of the homes.

`/health/turn` makes one real UDP allocation on the TURN server of `TURN_HOST` and frees it. It answers
503 with `turn_full` when coturn refuses the allocation at its quota. The result stays cached for one
minute. The status page probes it for "Connections".

`/health/live` must show the release commit. Builds made before this field existed show no `commit`;
builds made without `OPENBOT_SOURCE_COMMIT` show `unknown`.

Wait for Docker health to become `healthy`. Check the running source for `multiplex` and record its
checksum. Keep the previous image until the device checks below pass. Do not print container environment
variables, resume tokens, tickets, or raw connection logs.

The capacity reporter (`capacity-report`) uses the Signal image and sends `signal_capacity`
(ANALYTICS.md) every 5 minutes. It reads the coturn metrics on `127.0.0.1:9641` and the Signal metrics
on `127.0.0.1:9642`. It needs `OPENPANEL_CLIENT_ID` and `OPENPANEL_CLIENT_SECRET` in the host
`.env.production`, the server client of `apps/auth-api/.env.production`; without them it exits at start
and stays stopped. Build and start it after `remote-api`, with the same `--build-arg`.
`signal-image.sh` tags the Signal image as `openbot-remote-capacity-report` instead, so after it
run only the `up` command:

```sh
remote/bin/dotenvx run --overload -f remote/.env.production -fk remote/.env.keys -- \
  docker compose -p openbot-remote -f remote/compose.yaml build --build-arg "OPENBOT_SOURCE_COMMIT=$source_commit" capacity-report
remote/bin/dotenvx run --overload -f remote/.env.production -fk remote/.env.keys -- \
  docker compose -p openbot-remote -f remote/compose.yaml up -d --no-build --no-deps capacity-report
docker logs openbot-remote-capacity-report-1 2>&1 | tail -5
```

A failed sample writes only `Capacity report failed.` and its source (`turn`, `signal` or `openpanel`).
The reporter also reads `/proc/net/route` and `/proc/net/dev` of the host network for the public
traffic. When it cannot read them, the event has no traffic values and the sample does not fail.

### coturn configuration update

A change to `remote/coturn/` needs a new coturn container. The restart ends the relay allocations of
that machine: its clients that use the relay lose their path, get the other relay from Signal, and
restart ICE. Do it in a quiet hour, one machine at a time, and only with approval.

1. Open the relay range of the new `turnserver.conf` in the firewall of both machines first. If coturn
   gets ports before the firewall allows them, the firewall drops the first packets of the peers:

   ```sh
   ufw allow 16384:65535/udp comment 'OpenBot TURN relay UDP'
   ```

   A narrower older rule, such as `49152:65535/udp`, is then not necessary. Remove it after both
   machines run the new range.
2. Stage the release directory as above. In it, keep the running image and build coturn:

   ```sh
   docker image tag "$(docker inspect openbot-coturn --format '{{.Image}}')" openbot-remote-coturn:before-<sha>
   remote/bin/dotenvx run --overload -f remote/.env.production -fk remote/.env.keys -- \
     docker compose -p openbot-remote -f remote/compose.yaml build coturn
   remote/bin/dotenvx run --overload -f remote/.env.production -fk remote/.env.keys -- \
     docker compose -p openbot-remote -f remote/compose.yaml up -d --no-build --no-deps --force-recreate coturn
   ```

   `--no-deps` keeps `acme` as it is. coturn depends on it, and without the option Compose can
   recreate it too.
3. Check the configuration that coturn uses, then the relay:

   ```sh
   docker exec openbot-coturn grep -E '^(min-port|max-port|total-quota)=' /tmp/openbot-turnserver.conf
   curl --fail --silent --show-error https://signal1.openbot.run/health/turn
   curl --fail --silent --show-error https://signal2.openbot.run/health/turn
   curl -s 127.0.0.1:9641/metrics | grep '^turn_total_allocations'
   ```

   The allocations come back in a few minutes. Wait until `openbot_remote_turn_relay_available` is 1
   for this relay on both Signals, then do the other machine.

To roll back, tag `openbot-remote-coturn:before-<sha>` as `openbot-remote-coturn` and recreate coturn
with the same `up` command.

Signal replacement closes signaling WebSockets. Existing WebRTC data channels should continue while
signaling reconnects. The first resume after a restart checks the durable control plane. When the
account service does not answer, Signal closes the socket with 1013 and no error frame, and the peer
connects again after its backoff; the session does not end. Coturn stays
running, so the update does not deliberately end its relay allocations. Validate this with an active
connection; health checks alone do not prove it.

If the new Signal fails, restore the retained image from the same release directory:

```sh
docker image tag openbot-remote-api:before-325 openbot-remote-remote-api
remote/bin/dotenvx run --overload -f remote/.env.production -fk remote/.env.keys -- \
  docker compose -p openbot-remote -f remote/compose.yaml up -d --no-build --no-deps --force-recreate remote-api
```

Rollback restores the old one-session limit. It does not reverse D1 migrations or revoke device sessions.

## Second Signal machine

The machine `signal2.openbot.run` (`65.109.88.58`, ssh as `root`) runs a second copy of Signal,
coturn and Nginx in the Compose project `openbot-remote`, next to an IOTA validator. Since 2026-10-31
(#4309) both machines hold rooms (see [Two active Signal machines](#two-active-signal-machines)):
`sui-alexandria` is home `a` (`signal1.openbot.run`) and this machine is home `b`. The entry name
`signal.openbot.run` can point to either machine, and the Worker moves it when the entry machine
fails. To reach one machine, use `signal1.openbot.run` or `signal2.openbot.run`. Its coturn is the
second TURN relay (see [TURN relays](../remote/README.md#turn-relays)).

- `signal2.openbot.run` and `turn2.openbot.run` point to this machine (DNS only). Check it with
  `curl --fail https://signal2.openbot.run/health/ready`.
- Its certificate covers `signal.openbot.run`, `turn2.openbot.run` and `signal2.openbot.run`
  (`ACME_EXTRA_DOMAINS=signal2.openbot.run`). The certificate of `sui-alexandria` covers
  `signal.openbot.run`, `signal1.openbot.run` and `turn.openbot.run`.
- Its `/opt/openbot/remote/.env.production` is a copy of the production file with these changes:
  `TURN_DOMAIN=turn2.openbot.run`, `TURN_PUBLIC_IP=65.109.88.58`, `ACME_EXTRA_DOMAINS`,
  `REMOTE_SIGNAL_PUBLIC_PORT=8091`, `TURN_EXTRA_HOSTS=turn.openbot.run`, `SIGNAL_ID=b` and
  `SIGNAL_PUBLIC_IPV4=65.109.88.58`. `REMOTE_SIGNAL_BIND_ADDRESS=127.0.0.1` comes from the production file;
  Docker ports skip ufw, so do not change it. Do not copy the production file over it.
- The Discord, Telegram and Slack values are the same as on `sui-alexandria`. Only the entry machine
  starts the bots; `openbot_remote_signal_entry` in `/metrics` is 1 there.

- The IOTA node uses ports 8080 and 8081, so Signal listens on `127.0.0.1:8091`. Apache uses port 80.
- Nginx uses `remote/nginx/signal.openbot.run.conf` with `signal2.openbot.run` added to `server_name`,
  `proxy_pass` to port 8091, and no port 80 server. The reload units are the ones in `remote/nginx`.
- The firewall (ufw) allows 443/tcp, 3478/tcp, 3478/udp, 5349/tcp and the coturn relay range UDP
  16384-65535, as on production (see [coturn configuration update](#coturn-configuration-update)).
- Nginx has `worker_rlimit_nofile 65535`, `worker_connections 8192` and `reuseport`, as on production
  ([production requirements](../remote/README.md#production-requirements)). Also apply the
  port settings of `/etc/sysctl.d/90-openbot-signal.conf` from there. With the Nginx default of
  768 connections, this machine holds only about 12,000 Signal sockets, less than both machines have
  together.
- Tags before `ACME_EXTRA_DOMAINS` lack it in `remote/acme/renew.sh` and `remote/compose.yaml`. For
  such a tag, copy these two files from `main` into the release directory before the build.

TURN relays: production sets `TURN_EXTRA_HOSTS=turn2.openbot.run`, so each Signal gives each host
`turn` or `turn2`. Both coturns must have the same `TURN_SHARED_SECRET`. Compare it by hash on the two
hosts before you set `TURN_EXTRA_HOSTS`. Deploy a Signal that knows `TURN_EXTRA_HOSTS` (it is in
`remote/compose.yaml`) before you set it; an older Signal ignores it. To take a relay out, remove it
from `TURN_EXTRA_HOSTS` and recreate `remote-api`, or stop its coturn: Signal stops giving it to new
peers in about a minute.

Failover is automatic: see "What moves when a machine stops" below. Each Signal gives its own relay
first and skips a relay that does not allocate, so a TURN name does not need a change.

After each Signal deployment, stage the same commit on `signal2`, load the image of the build home
with `remote/scripts/signal-image.sh`, and start `remote-api` there with `--no-build`. Send the `curl` checks to `signal2.openbot.run`.

## Two active Signal machines

Live since 2026-10-31 (#4309). The steps below record how it was set up; repeat them only for a new
machine, and get approval for each one. Both machines hold rooms at the same time. The Worker gives each current
host a home machine, and the host's devices meet it there. The bots, `ingress` sockets and released
hosts stay on the entry machine, which `signal.openbot.run` names. Each step below is a production
change, and each one needs its own approval.

1. DNS (DNS only, not proxied): add `signal1.openbot.run` → `95.216.243.233`. `signal2.openbot.run`
   already exists. Add `signal1.openbot.run` to `ACME_EXTRA_DOMAINS` on `sui-alexandria` and get the
   certificate. Check `curl --fail https://signal1.openbot.run/health/ready`.
2. Secrets: compare `REMOTE_SESSION_SECRET`, `TURN_SHARED_SECRET` and `REMOTE_AUTH_WEBHOOK_SECRET` by
   hash on the two hosts. Resume tokens and TURN credentials must work on both machines. Do not print
   the values.
3. Signal environment: on `sui-alexandria` set `SIGNAL_ID=a`, `SIGNAL_PUBLIC_IPV4=95.216.243.233`; on
   `signal2` set `SIGNAL_ID=b`, `SIGNAL_PUBLIC_IPV4=65.109.88.58`. On both set
   `SIGNAL_ENTRY_HOST=signal.openbot.run`. Give `signal2` the Discord, Telegram and Slack values of the
   production file: the entry rule starts the bots only on the entry machine.
4. Deploy the same Signal commit to both machines and recreate only `remote-api`. Check
   `openbot_remote_signal_entry` in `/metrics`: 1 on `sui-alexandria`, 0 on `signal2`.
5. Worker variables, after step 4:
   `REMOTE_SIGNAL_HOMES=a=wss://signal1.openbot.run/v1/signal,b=wss://signal2.openbot.run/v1/signal` and
   `REMOTE_AUTH_WEBHOOK_URLS=https://signal1.openbot.run/internal/auth-events,https://signal2.openbot.run/internal/auth-events`.
   Set both in the same deploy: with homes and no `REMOTE_AUTH_WEBHOOK_URLS`, a revoke reaches only
   the entry machine, and revoked devices on the other home keep their sockets.
   Apply D1 migration `0044_remote_signal_homes.sql` before the Worker deploy. Until a desktop release
   that asks for a home, all hosts stay on the entry.
6. Entry failover: set the TTL of the `signal.openbot.run` A record to 60 seconds (it is 300). Make a
   Cloudflare API token with only `Zone.DNS:Edit` on `openbot.run`, and set it as the Worker secret
   `SIGNAL_ENTRY_DNS_TOKEN` (`wrangler secret put`, never in a file or a log). `SIGNAL_ENTRY_ZONE_ID`
   is in `wrangler.jsonc`. The cron `*/1 * * * *` then runs the check
   (`apps/auth-api/src/server/signal-entry-failover.ts`); without the token, it does nothing.

Order: a Signal without `SIGNAL_ID` accepts every `signal` claim, and an older Signal ignores the
claim. So deploy Signal before the Worker variables. To roll back, empty `REMOTE_SIGNAL_HOMES`: new
tickets name the entry again. The `signal_home` column stays.

What moves when a machine stops:

- Its hosts: after 20 seconds without Signal, the host asks the Worker for a new ticket and names its
  home as failed. The Worker gives it the other machine.
- Their clients: after 2 failed sockets, or 10 seconds of `host-waiting`, a client gets a new ticket,
  which names the host's new home. When `host-waiting` has the `home-watch` capability, the client
  does not use the 10-second timer: it waits for `go-away` from its home, which the host-home check
  sends when the host is homed elsewhere, and it gets a safety ticket each 60 to 78 minutes. The other machine does not know the socket, so the client sends
  the new ticket as `token` and its last resume token as `resumeFrom`. The new home checks the
  `resumeFrom` signature with `REMOTE_SESSION_SECRET` and its session, host, user, membership, auth
  epoch and client key against the new ticket. When they agree, the host gets `peer-ready` with
  `resumed: true` and keeps the client's WebRTC peer. Otherwise, or for a client from before this
  field, the host builds the peer again. The ticket keeps the `signal` claim check, and a revoked
  session cannot get a ticket. The homes must have the same `REMOTE_SESSION_SECRET`; with different
  values, clients build the peer again.
- Open peers: a host that moves only its Signal socket keeps each client whose WebRTC data channel is
  open. It drops the others. A client that does not reconfirm on the new home within the reconfirm
  window goes.
- Planned moves: `POST /admin/go-away` on the health port (loopback in the container, with
  `REMOTE_ADMIN_TOKEN`) sends `go-away` in waves to the hosts of the home that announced `goAway` in
  their hello. Body: `waveSize` (default 50), `waveIntervalMs` (default 10000) and `withinMs` (default
  60000, at most 600000). Each host moves at a random time in `withinMs`, with the home as
  `failedSignalUrl`, and keeps its open peers. When a drained host leaves, its clients that announced
  `goAway` get `go-away` and follow it within 5 seconds. Signal sends the `go-away` and `resume-from`
  capabilities in `ready` only to peers that announced `goAway`. Old hosts and clients see no change.
  Without `REMOTE_ADMIN_TOKEN`, the route gives 404. The steps are in the `signal-deploy` skill.
- The entry: each minute the account Worker checks `/health/ready` of the machine that
  `signal.openbot.run` gives. When it fails three checks 20 seconds apart, the Worker sets the record to
  the address of the first other home in `REMOTE_SIGNAL_HOMES` that answers. When no machine answers,
  or the records do not show one entry machine (proxied, two A records, or an address of no home),
  it changes nothing. The name does not go back when the old machine starts again. With the 60-second
  TTL, the name moves in about 2 to 3 minutes. Within about 60 seconds after that, the other machine
  sees its address, becomes the entry and starts the bots. For that time, both machines can run the
  Discord Gateway, and some Discord events can arrive two times. The Worker log shows
  `Signal entry moved.` with the two IDs.

Failover drill (after approval): stop `remote-api` on `signal2`, check that a host with home `b` and
its clients connect on `signal1` within 1 minute, then start it again. Hosts stay on their new home
until it fails, or until it is no longer near (see "Regional Signal machines"). Then do the same for `sui-alexandria` in a quiet hour, which also moves the entry:
check that `dig signal.openbot.run` gives `65.109.88.58` within 3 minutes and that
`openbot_remote_signal_entry` is 1 on `signal2`. To move the entry back, set the A record by hand.

A host whose owner or admin chose a home in Server settings sends it as `preferredSignalHome`. It gets
that home while the home answers, also when the home is far. When the chosen home stops, the host moves
as above, and it asks for the chosen home again every 15 minutes. Deploy the Worker before a desktop
release that lists the homes: an older Worker has no `signal-homes` route, so the row shows an error.

Known limits: the host status shows the home URL from its first ticket and does not change after a
move. A host that goes back to a released desktop sends no `signalHome`; its ticket request removes the
stored home, so its clients go to the entry with it.

## Regional Signal machines

Five Leaseweb VPS machines and one Hostinger VPS give hosts far from Helsinki a nearer Signal and TURN relay. Each is a
home like `a` and `b`, but it never holds the entry while `a` or `b` answers.

| Home | Machine | Address | Names | Place |
| --- | --- | --- | --- | --- |
| `us` | `openbot-signal-us` (Leaseweb VPS 12728289, SFO-12, same reference) | `23.106.44.143` | `signal-us`, `turn-us` | San Jose |
| `au` | `openbot-signal-au` (Leaseweb VPS 12728295, SYD-12, same reference) | `23.106.243.56` | `signal-au`, `turn-au` | Sydney |
| `sg` | `openbot-signal-sg` (Leaseweb VPS 12731038, `ap-southeast-1`, same reference) | `172.255.212.149` | `signal-sg`, `turn-sg` | Singapore |
| `sfo` | `openbot-signal-us-2` (Leaseweb VPS 12737284, SFO-12) | `108.62.160.3` | `signal-sfo`, `turn-sfo` | San Jose |
| `jp` | `openbot-signal-jp` (Leaseweb VPS 12737308, `ap-northeast-1`, Japan account) | `23.81.40.73` | `signal-jp`, `turn-jp` | Tokyo |
| `br` | Hostinger VPS `srv2254010` (4 cores, 16 GB) | `189.12.113.37` | `signal-br`, `turn-br` | Campinas (São Paulo) |

The AU plan has a 5 TB monthly traffic pack, and the US, SG, SFO and JP plans have 30 TB. Only the outgoing
traffic counts against it: Leaseweb bills a VPS on its outgoing traffic only, and calculates the
surcharge at the end of each month
([Metering and Billing](https://kb.leaseweb.com/kb/network/network-metering-and-billing/)). The page
does not say whether the month is the calendar month or starts on the contract date. TURN relay
traffic goes out too, so it counts. To see the traffic, use `leaseweb-pool.ts traffic` (in and out of
each VPS this month, from the Leaseweb metrics, and the part of its pack that out used; see
[hosted servers](hosted-servers.md#leaseweb-references)), or add up `network_out_bytes` of
`signal_capacity` (ANALYTICS.md) by `turn_host`. On 2026-11-18 the two gave the same numbers for AU.
The traffic limit of the Hostinger BR plan is not recorded; read it in the Hostinger panel.

Setup of each machine (Ubuntu 26.04):

1. Key-only SSH, security-only unattended upgrades with no automatic reboot, `ufw` (22, 443/tcp,
   3478 TCP and UDP, 5349/tcp, 16384-65535/udp), the TURN socket buffers and the Nginx limits of
   [remote/README.md](../remote/README.md). The Leaseweb 26.04 image has no GRUB package, so a new
   kernel never starts until `grub-pc` is installed.
2. DNS only, TTL 300: `signal-<home>` and `turn-<home>` → the machine address.
3. `/opt/openbot/remote/.env.production` is a copy of the `signal2` file with these plain values
   changed: `SIGNAL_ID=<home>`, `SIGNAL_PUBLIC_IPV4`, `TURN_PUBLIC_IP`,
   `TURN_DOMAIN=turn-<home>.openbot.run`, `ACME_EXTRA_DOMAINS=signal-<home>.openbot.run`,
   `REMOTE_SIGNAL_PUBLIC_PORT=8081` and an empty `TURN_EXTRA_HOSTS`, so each machine gives only its
   own relay. `SIGNAL_DOMAIN` and `SIGNAL_ENTRY_HOST` stay `signal.openbot.run`: the certificate also
   names the entry, so the machine can take the entry after a failover.
4. Stage the same Signal commit as on `signal1` and `signal2`, build `remote-api`, `capacity-report`
   and `coturn`, and start the project. Before the start, set `{"dns": ["1.1.1.1", "1.0.0.1"]}` in
   `/etc/docker/daemon.json` and restart Docker. The Leaseweb resolver keeps the NXDOMAIN answer for
   the challenge name for 30 minutes, so each certificate attempt fails, and after 5 failures Let's
   Encrypt blocks the name for an hour. Cloudflare serves the `openbot.run` zone, so `1.1.1.1` sees the
   record at once. This is also necessary for each renewal.
5. Nginx: the `signal2` vhost with `server_name signal.openbot.run signal-<home>.openbot.run` and
   `proxy_pass http://127.0.0.1:8081`, plus the `openbot-remote-nginx-reload` path and service units
   and the `/usr/local/sbin/openbot-remote-cert-changed` script, then run the script with `--record`
   (see the install steps in [remote/README.md](../remote/README.md#production-requirements)). Without
   the script, the service skips each renewal with no error, and Nginx keeps the old certificate until
   it expires. Also set `worker_shutdown_timeout` in `/etc/nginx/nginx.conf`, with a value that no
   other home uses.
6. Check `/health/ready`, `/health/live` (the commit) and `/health/turn` on `signal-<home>`, and
   `openbot_remote_signal_entry` 0.
7. Worker variables: add the home to `REMOTE_SIGNAL_HOMES` after `a` and `b`, its webhook URL to
   `REMOTE_AUTH_WEBHOOK_URLS`, and its place to `REMOTE_SIGNAL_HOME_LOCATIONS`, in one deploy.

Placement: `REMOTE_SIGNAL_HOME_LOCATIONS` gives each home a place as `id=latitude:longitude`. The
ticket route reads the host place from the Cloudflare request (`request.cf`). The Worker keeps the
available homes that are at most 1000 km farther from the host than the nearest one, and picks one of
them with the same rendezvous hash as before. A host keeps its stored home while that home is one of
them; otherwise it moves at its next ticket. A host leaves a stored home that did not fail for it
only when the new home answers `/health/ready` within 2 seconds, so a host that moved away from a
failed near home stays on the far one until the near one is back. A host with no known place, or a Worker with no places,
uses all homes. The value must be empty or name each home one time; an invalid value makes each ticket
request fail with `503 remote_not_configured`. The entry failover tries the homes in list order, so
keep `a` and `b` first.

Spread: `REMOTE_SIGNAL_SPREAD_HOMES` (a comma list of home IDs, empty by default) makes the hosts of
a listed home take their rendezvous home again at their next ticket, with the same `/health/ready`
check. Use it after you add [workers](architecture/signal-capacity.md#workers) to a machine, so
that the hosts of its main process spread over the workers. Set it back to `""` after the move. An
unknown ID is ignored.

Rebalance: `REMOTE_SIGNAL_REBALANCE_HOMES` (a comma list of home IDs, empty by default) changes the
go-away drain of a listed home. When a host reports a listed home as `failedSignalUrl` and that home
answers `/health/ready` in 2 s, the Worker does not mark the home as failed and uses the normal rules.
A host for which the home is still near keeps it and its socket; a host with a nearer home moves
there. Use it to move hosts to a new near home: set the variable, then drain the home with
`/admin/go-away`. Keep it set until the next restart of that home, because the drain stays on until
then, and set it back to `""` after. An unknown ID is ignored.

Country rule: `REMOTE_SIGNAL_HOME_COUNTRIES` (`CC=id+id`, with `request.cf.country`) replaces the
distance rule for the hosts in a listed country. Production sets `CN=us+sfo`: on 2026-11-18, TCP tests
from 12 Chinese networks (China Telecom, Unicom, Mobile, Tencent, Alibaba) reached `us` in about
200 ms and `au` in about 260 ms, but Helsinki in about 340 ms, with packets sent again in 13 of
72 tests. The distance rule sent most hosts in China to Helsinki. No port was blocked. `au` is not in
the rule because its 5 TB monthly traffic pack is too small for the China relay traffic; `us` has
30 TB. When the home of its country fails for a host, the distance rule chooses again. A rule with
two homes moves the host to the other home first; when both are down, the host goes between them, as
it does between two near homes of the distance rule, because a host reports only one failed home.

Production also sets `TH`, `VN`, `PH`, `HK`, `MY` and `ID` to `sg+jp`, with `sg` in
`REMOTE_SIGNAL_SPREAD_HOMES`. On 2026-12-11, `sg` (4 cores, 6 GB) had 3,696 peers, 41% CPU steal, an
event loop lag of up to 1.6 s and 1.5 GB of free memory, and the kernel stopped its Signal process for
lack of memory on 2026-12-04. `jp` (6 cores, 16 GB) had 2,273 peers and 12 GB of free memory. The
distance rule cannot move these hosts: Tokyo is more than 1000 km farther than Singapore for all of
them except Manila and Hong Kong. The rendezvous hash moves about half of the hosts in these countries
to `jp`, at about 40 to 70 ms more latency. The spread also applies the distance rule again to the
other hosts of `sg`, as for a new host: a host in Pakistan or the north of India can move to `a` or
`b`, and a host near Perth to `au`. The hosts in the south of India and other places where `sg` is
the only near home stay on `sg`.

Since 2026-12-17, production also sets `SG` to `sg+jp`. On that day `sg` had 1,892 peers and 25% to
35% CPU steal from the Leaseweb Fair Use limit, while Signal used only about 15% of its 4 cores. `jp`
had 4,858 peers, 10 GB of free memory and about 10% steal. No other machine in Singapore is
available. The rendezvous hash moves about half of the hosts in Singapore to `jp`, at about 70 ms
more latency.

To revert the China rule, remove only the `CN=us+sfo` entry from `REMOTE_SIGNAL_HOME_COUNTRIES` in
`apps/auth-api/wrangler.jsonc` and merge; CI deploys the Worker. Each host in China moves back to the
distance rule at its next ticket, when its new home answers `/health/ready`, and its members follow.
To revert the Southeast Asia rule, remove its seven `sg+jp` entries and remove `sg` from
`REMOTE_SIGNAL_SPREAD_HOMES`. To revert only the Singapore part, remove only `SG=sg+jp`. The hosts in
`TH`, `VN`, `MY`, `ID` and `SG` go back to `sg` at their next ticket. The hosts in `PH` and `HK` that moved stay on `jp`, because `jp` is a near home for them in the
distance rule, and the hosts that moved to `a`, `b` or `au` stay there. Do not
set the whole variable to `""`: that removes both rules. No host or database change is necessary. For
a faster revert, set the same new value in the Cloudflare dashboard (Workers, `openbot-auth-api`,
Settings, Variables). The CI deploy uses `--keep-vars`, but a value in `wrangler.jsonc` replaces the
dashboard value, so each later push to `main` puts the old value back until the new value is merged.

To roll back one machine, remove it from `REMOTE_SIGNAL_HOMES`, `REMOTE_SIGNAL_HOME_LOCATIONS`,
`REMOTE_AUTH_WEBHOOK_URLS` and `REMOTE_SIGNAL_HOME_COUNTRIES` in one deploy. A home that stays in
one list fails each ticket with `503 remote_not_configured`. Its hosts move at their next ticket, or
after 20 seconds without Signal when the machine is stopped.

## Hooks name

`hooks.openbot.run` takes generic webhooks, Slack events and Telegram updates on every home. Each
home sends a request to the home of the ingress socket
([Ingress on any home](architecture/signal-restart.md#ingress-on-any-home)). `signal.openbot.run`
keeps its one A record. Do these steps in this order, each with approval:

1. Account service: deploy the Worker that answers `home` in `/v2/remote/route-wake`.
2. Signal: stage the new commit and hand off one home at a time (`us`, `au`, `sg`, `b`), then the
   entry `a` last. Check `/health/live` and the `openbot_remote_ingress_forwards_*` metrics on each.
3. On each home, add `hooks.openbot.run` to `ACME_EXTRA_DOMAINS` (space-separated) in
   `/opt/openbot/remote/.env.production` and recreate the `acme` container. Check that the
   certificate names it:
   `openssl x509 -noout -ext subjectAltName -in /var/lib/docker/volumes/openbot-remote_acme-data/_data/certificates/signal.openbot.run.crt`.
   `remote/acme/renew.sh` runs `lego run` again each 12 h with `--renew-days 30`. Whether lego adds
   a new name to a certificate that is not near its end at once is not confirmed. When the name is
   missing, ask before you remove the certificate files to make lego issue them again.
4. DNS only, TTL 300: one A record `hooks` for each home address (`a`, `b`, `us`, `au`, `sg`).
5. Nginx on each home: install `remote/nginx/hooks.openbot.run.conf` next to the
   `signal.openbot.run` vhost, run `nginx -t`, and reload. On `signal2`, change each `proxy_pass` to
   `http://127.0.0.1:8091`, the Signal port of that machine.
6. Check `curl -sS -o /dev/null -w '%{http_code}' -X POST https://hooks.openbot.run/v1/webhooks/x`
   against each address (`--resolve hooks.openbot.run:443:<address>`). A route that is not linked
   gives 503 on the entry and on the other homes.
7. Telegram: set `TELEGRAM_WEBHOOK_ORIGIN="https://hooks.openbot.run"` in the host file of each home.
   Each home sets the webhook again at its next start. Check `getWebhookInfo`: the URL, 0 pending
   updates and no last error.
8. Slack: in the production app `A0C5H5C95NH`, set the Event Subscriptions and Interactivity request
   URLs to `https://hooks.openbot.run/v1/slack/events`, and save each page. Then the
   `openbot_remote_slack_deliveries_total` and `openbot_remote_slack_deliveries_unavailable_total`
   counters grow on each home, not only on the entry.

GitHub stays on `signal.openbot.run`, and `hooks.openbot.run` has no GitHub location. Telegram on
`hooks.openbot.run` takes updates of at most 64 KiB.

Rollback: set `TELEGRAM_WEBHOOK_ORIGIN` and the Slack request URLs back to `signal.openbot.run` first,
then remove the `hooks` records, then the Nginx file. A Signal rollback needs no other
change; an old Signal ignores `home`.

## Ingress socket on the host home

The desktop ingress socket connects to the host's own Signal home, not to the entry
([Ingress socket on the host home](architecture/signal-restart.md#ingress-socket-on-the-host-home)).
Hosts with a Discord route, a GitHub route or the watch relay, and released desktops, stay on the
entry. The Worker variable `SIGNAL_INGRESS_HOME_MODE` turned this on in production on 2026-11-30.
Since 2026-12-06 the code always takes that value, and the variable is gone.

Each home must have the Telegram settings that the entry has. A host on a home sends its Telegram
calls and file requests to that home. Compare only the key names, never the values:
`ssh <home> "grep -vE '^#|^$' /opt/openbot/remote/.env.production | cut -d= -f1 | sort"`. Each home
must list `TELEGRAM_BOT_TOKENS`, `TELEGRAM_WEBHOOK_SECRET` and `TELEGRAM_WEBHOOK_ORIGIN`.

Check the hosts on each home:
`SELECT ingress_signal_home, COUNT(*) FROM remote_hosts WHERE ingress_signal_home IS NOT NULL GROUP BY 1`.
On each home, check `openbot_remote_ingress_forwards_*` and that webhooks get 2xx.

Rollback:

1. Revert the code change that removed `SIGNAL_INGRESS_HOME_MODE` (2026-12-06), set the variable
   to `drain` in `wrangler.jsonc` and deploy the Worker. New
   tickets name the entry and clear the stored home. Route-wake still names the stored home, so
   events reach the hosts that are still on a home. A host moves when it asks for new tickets: after
   a desktop restart, a change of its routes, or a restart of its home without a handoff (a cold
   start refuses older resume tokens). A reconnect after a network loss resumes on the same home.
2. Wait until
   `SELECT host_id, ingress_signal_home FROM remote_hosts WHERE ingress_signal_home IS NOT NULL`
   returns no row.
3. Remove the variable and deploy the Worker. With `off` and a host still on a home, the other homes
   forward its events to the entry, which does not hold the socket.

A Worker rollback to a version without this change ignores `ingressHome` and the column. Do it only
after step 2, for the same reason. A Signal rollback must wait until step 2 too: an old Signal still
accepts a socket with a claim, but it does not forward Telegram links to the host's home.

TURN on port 443 ([remote/README.md](../remote/README.md#turn-on-port-443)): `au` is the first
machine. `us` and `sg` can follow on their own, because each Signal gives only its own relay. `signal1` and
`signal2` give each other's relay, so they must both have the setup before either sets
`TURN_TLS_PORT=443`. On `sui-alexandria` about 12 other sites (OpenPanel and others) listen on 443, and
each one must move to the internal listener.

## Required device validation — pending

Use a current desktop B as host, desktop A as a client, and a mobile client from a compatible source.
Record their versions, the Worker version, the D1 migration result, and the Signal image.

1. Connect mobile to A, accept B's Member invitation on mobile, then open B on A.
2. Repeat with A joining B before mobile opens B. Both clients must load B's agents and data.
3. Stop A. Mobile must remain connected to B. Repeat with a disconnect of one device session.
4. Reconnect A and verify that its agent list and data refresh. Switch servers during a pending load;
   the old response must not replace the selected server's data.
5. With an older host that omits `multiplex`, connect a second client. It must show a connection error
   and Retry, while the first client remains connected. Retry must retain the error until success.
6. During the approved Signal replacement, check that active data channels survive and that both
   clients can resume signaling. Test a relay connection as well as a direct connection.

Do not close issue #325 until these checks pass. PR #324 remains separate; its invitation UI changes
are not included here. No automatic Signal deployment is added.
