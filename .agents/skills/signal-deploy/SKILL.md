---
name: signal-deploy
description: Check and deploy Signal (the `remote-api` service in `remote/`) to production from a release tag. Use when asked to deploy, redeploy, update or roll back Signal, to check that a Signal deployment has all its secrets and no regressions, or when a release tag changes `remote/` or `packages/contracts/src/signal-protocol`.
---

# Signal deploy

Signal runs on `sui-alexandria` in the Compose project `openbot-remote` (`/opt/openbot/remote`). It
has no database. A home runs in one of two layouts:

- **Single** (`remote-api`): a restart closes the signalling WebSockets and empties the in-memory
  rooms, routes and resume-token cache. Each host then needs a check in the account service.
- **Slots** (`remote-api-blue` and `remote-api-green`, Compose profile `slots`): the new slot joins
  the running slot on the same port, takes its signed state, and the old slot moves its sockets with
  close code 1012 in waves. The moved peers need no account service check. See
  [Signal restart](../../../docs/architecture/signal-restart.md).

Active WebRTC data channels stay up in both layouts. coturn is a separate container.

[docs/remote-session-deployment.md](../../../docs/remote-session-deployment.md) is the source for
the staging, build and rollback commands. This skill adds the checks before and after them.

## When to deploy

CI and the release workflow do not deploy Signal. For each release, find the running commit (step 1).
When `git diff --quiet <running> <tag> -- remote packages/contracts/src/signal-protocol` finds changes,
deploy Signal from the local tag before the tag is pushed. Compare with the running commit, not with
the previous tag: an earlier release can have left Signal behind. The push starts the release
workflow, which does not wait for Signal ([docs/RELEASING.md](../../../docs/RELEASING.md), preflight
item 16). Example: #1661. The v0.33.0 clients sent `webhookRoute`, but production Signal
was older than #1520. It had no `/v1/webhooks` route and refused webhook-only ingress sockets with
`authentication_required`.

## Rules

- Deploy only a release tag, from a detached worktree: `git worktree add --detach <dir> <tag>`. Do not
  check out the tag in a checkout that another agent uses.
- Deploy Signal only. Do not run `remote:update` or `remote:up`: they also recreate coturn and end
  relay sessions. Change coturn only when the developer asks.
- Never print, copy off the host, or log an environment value, `.env.keys`, a container environment,
  a token, a ticket or raw connection logs. Compare secrets by key name, or by a hash on the host.
- The deploy reads the host files `/opt/openbot/remote/.env.production` and `.env.keys` through
  symlinks, not the `remote/.env.production` of the tag. The two files can differ.
- Get explicit approval from the developer before each production change: the deploy, a change to the
  host environment file, and a change to the host Nginx configuration.

## 1. Find the running version

First read `commit` from the public health route of both machines:

```sh
curl -fsS https://signal1.openbot.run/health/live
curl -fsS https://signal2.openbot.run/health/live
curl -fsS https://signal-us.openbot.run/health/live
curl -fsS https://signal-au.openbot.run/health/live
curl -fsS https://signal-sg.openbot.run/health/live
curl -fsS https://signal-sfo.openbot.run/health/live
curl -fsS https://signal-jp.openbot.run/health/live
curl -fsS https://signal-br.openbot.run/health/live
```

If `commit` is missing (a build from before this field) or `unknown` (built without
`OPENBOT_SOURCE_COMMIT`), find the commit by checksum:

```sh
ssh sui-alexandria 'docker inspect openbot-remote-remote-api-1 --format "{{.Image}} {{.Created}} {{.State.Health.Status}}"'
ssh sui-alexandria 'docker exec openbot-remote-remote-api-1 sh -c "cd /app/remote/api/src && sha256sum *.ts"'
ssh sui-alexandria 'ls -t /opt/openbot/releases'
```

Each release directory has the full commit SHA as its name. Compare the container checksums with
`git show "${commit}:remote/api/src/<file>" | shasum -a 256` for the newest release directories and
tags. In zsh, write `"${commit}:remote/..."`: `$commit:r` is a modifier. Record the running commit.

## 2. Check for regressions

Diff the running commit against the tag:

```sh
git diff --stat <running> <tag> -- remote packages/contracts/src/signal-protocol
git merge-base --is-ancestor <running> <tag>
```

If the running commit is not an ancestor of the tag, stop and report: the deploy would remove
changes that are live now.

- **Protocol.** In `packages/contracts/src/signal-protocol`, released messages and auth events must
  stay compatible. New message types and optional fields are safe; a removed or renamed field is not.
  A new `hello` field or a new public route that released clients use needs this Signal before those
  clients ship.
- **Account service.** A new Signal call to the Worker (for example `/v2/remote/<x>-route/...`) must
  exist in the deployed Worker. An unauthenticated `POST https://api.openbot.run/<path>` gives 401
  when the route exists and 404 when it does not.
- **`remote/compose.yaml`.** A new variable with `:?` stops the start when the host file lacks it.
- **`remote/api/Dockerfile`.** A new workspace package must be copied before `bun install`.
- **`remote/nginx/signal.openbot.run.conf`.** The host uses its own copy at
  `/etc/nginx/conf.d/openbot-remote.conf`. A new `location` in the repository needs the same change on
  the host, after a backup, `nginx -t` and `systemctl reload nginx`. Without it, the request goes
  through `location /`, which has the default 1 MB body limit and writes the path to the access log.
- **Checks.** In the tag worktree: `bun install --frozen-lockfile`, then
  `bun run --cwd remote/api check`. It runs the typecheck. `remote/api` has no tests.

## 3. Stage, then check each home

Stage the tag on each home with `git archive <tag>` in the release directory
`/opt/openbot/releases/$(git rev-parse <tag>^{commit})`, with the staging commands of the deployment
document. If the directory exists, do not write into it again. Staging writes a new directory only
and changes no running process. Then run the read-only
check on each home:

```sh
git show <tag>:remote/.env.production | ssh <home> /opt/openbot/releases/<commit>/remote/scripts/signal-preflight.sh
```

It prints the Signal processes and their image commits, the metrics of each process
(`openbot_remote_peer_connections`, `openbot_remote_auth_unavailable_total` and its reasons,
`openbot_remote_signal_entry`, and if `REMOTE_ADMIN_TOKEN` is set), each secret key as
`same|DIFFERENT|only-in-tag|only-on-host` (compared by hash on the host), the memory, and the old
Nginx workers. It prints no value and no token. It ends with `stop:` lines and exit 1 when both main
slots run, `DOTENV_PUBLIC_KEY_PRODUCTION` is not the same, or a key that `remote/compose.yaml` marks
with `:?` is missing or empty on the host. Optional keys turn a feature off when they are empty
(Slack, Discord, Telegram).

Report each key that is only in the tag or that is different. The developer decides which value
goes live. To add a key, copy its encrypted line from the tag file into the host file after
`cp .env.production .env.production.bak-<date>-<reason>`. Do not replace the whole host file.

## 4. Deploy

Deploy one home at a time. Never restart two homes in the same minute. Each restart closes the
signalling sockets of that home, and each host that reconnects can need a check in D1. Five homes
together sent every host to D1 at the same time on 2026-11-27 (v0.81.0): D1 answered 7429 and
Signal closed hosts with 1013 for about 5 minutes.

- When the tag adds a Signal call to the account service, deploy the Worker first and check the
  route (step 2, "Account service"). Signal from before the Worker route uses the old single route.
- Restart the entry home last: the home whose `/metrics` shows `openbot_remote_signal_entry` with
  the value 1. The entry can move between homes. Restart the other homes in this order: `signal-sg`, `signal-au`, `signal-sfo`, `signal-jp`, `signal-br`,
  `signal-us`, `signal2`, `signal1`.
- Just before each restart, run `signal-preflight.sh` on that home again (step 3). Do not continue
  when it prints a `stop:` line. Read its memory lines: on the 6 GB homes, old Nginx workers filled
  the memory and the kernel stopped Signal (2026-12-04). Stop an old worker with `kill -TERM <pid>`,
  one worker at a time, and only a process that shows `nginx: worker process is shutting down`. See
  "Production requirements" in `remote/README.md`.
- After a handoff (slots home), go to the next home when all of these are true: the script printed
  `Handoff complete.`, the `host` plus `client` sockets of `After` are at 90% or more of `Before`,
  `/health/ready` succeeds, and for 60 s `openbot_remote_auth_unavailable_total` on the new slot stays
  0 and the account Worker log shows no D1 `7429` error. Do not wait for
  `openbot_remote_peer_connections`: after a handoff it can take hours to grow back.
- After a cold restart (single home, or a slot that did not join), go to the next home only when
  `/health/ready` succeeds, `openbot_remote_peer_connections` is again at 90% or more of the value
  before (or 5 minutes went by), and `openbot_remote_auth_unavailable_total` stays 0.
- In both cases: that counter grows when Signal closes a host with 1013 because the account service
  did not answer, or because the other slot did not answer a ticket claim. A new process starts the
  counter at 0, so read it on the new slot. Report `openbot_remote_auth_unavailable_reasons_total`
  with it: `ticket` and `resume` are the account service, `sibling` is the other slot. If it grows,
  or the account Worker log shows D1 `7429` errors, stop and report. Do not restart the next home.
- A cold restart gives a burst of D1 `overloaded` errors in the Worker for 1–4 minutes (longest on
  the entry home) that stops by itself. Wait until the count per minute goes to 0, then report it.
  Do not roll back for this burst. Errors that continue after 5 minutes are a stop.
- The handoff script reads the CPU steal of the home before it starts the new slot, and refuses a
  steal of more than 10%. Report its `Host load:` line. With high steal the join can use most of its
  60 s and the link can drop.
- The drain, ping and link logic of the old slot decides the handoff. A fix to that logic acts only
  from the deploy after the one that ships it. Check `git merge-base --is-ancestor <fix> <running>`
  for the old slot, and say before the deploy when the old slot does not have the fix.
- Judge the recovery after a handoff by the socket counts of the handoff script.
  `openbot_remote_peer_connections` counts peers, not sockets, and it can take hours to grow back.

### Drain a home with go-away

A home that runs a release with `/admin/go-away` and has `REMOTE_ADMIN_TOKEN` set can move its hosts
before the restart. Each host that announced `goAway` gets a new ticket with this home as
`failedSignalUrl`, at a random time in `withinMs`, and keeps its open WebRTC peers. Clients follow
their host. Old hosts and clients keep the old path: they move when the socket closes.

Each host env file has its own `REMOTE_ADMIN_TOKEN` since 2026-12-06. A slot reads it only when it
starts, so a home that has not restarted since then has no token and refuses the drain. Check it in
the running slot: `docker exec <slot> sh -c 'test -n "$REMOTE_ADMIN_TOKEN" && echo set || echo missing'`.
To add a token to a new home, back up the env file, then run
`bin/dotenvx set REMOTE_ADMIN_TOKEN "$(openssl rand -hex 32)" -f .env.production -fk .env.keys >/dev/null`
in the release `remote` directory, and restart the home.

The route answers only on the health port, only from loopback inside the container, and only with
the token. A call from the machine itself comes from the Docker gateway and gets 404. Each layout
has its own health port in `REMOTE_HEALTH_PORT`. Run it in the running container, so that the token
stays in the container environment:

```sh
S=$(docker ps --format '{{.Names}}' | grep -E 'remote-api(-blue|-green)?-1$' | head -1)
docker exec "$S" bun -e 'const r = await fetch(`http://127.0.0.1:${process.env.REMOTE_HEALTH_PORT}/admin/go-away`, { method: "POST", headers: { authorization: `Bearer ${process.env.REMOTE_ADMIN_TOKEN}` }, body: JSON.stringify({ waveSize: 50, waveIntervalMs: 10000, withinMs: 60000 }) }); console.log(r.status, await r.text())'
```

The answer gives `hosts`, `waves` and `withoutCapability`. Each host renewal is a Worker call, so
keep about 300 hosts per minute or less (the defaults above), and watch D1 as step 4 says. Wait
until `openbot_remote_peer_connections` stops falling, then restart the home. The drain stays on
until the restart: a host that connects to this home again gets go-away at once.

To move only the hosts for which another home is now nearer, and keep the others, first set the
account service variable `REMOTE_SIGNAL_REBALANCE_HOMES` to the home ID (a deploy). Then the drain
ticket does not mark the home as failed while its `/health/ready` answers in 2 s: each host gets the
home that the normal rules give, and a host that gets the same home keeps its socket. Keep the
variable set until the next restart of that home, because the drain stays on until then. Example:
`sg` on 2026-12-06, after `jp` was added, to move the hosts in Japan and Korea from `sg` to `jp`.
That day the restart that loaded the token ran with 41% steal and `SIGNAL_HANDOFF_IGNORE_LOAD=1`.
The new slot answered slowly, the drain paused for its 120 s limit, and about 1900 sockets connected
again cold. Those hosts got new tickets before the rebalance variable was live, and many went to
`jp` at once. Do a restart that only loads a token when the steal is low.

### Ingress backup in Nginx

`remote/nginx/signal.openbot.run.conf` sends the Slack, GitHub, Telegram, Discord and webhook
locations to the `openbot_signal_ingress` upstream. Its backup server, `127.0.0.1:8082`, sends the
request over TLS to another home when the local Signal refuses the connection or does not connect
in 2 s. A request that the local Signal received is not sent again. Applying this needs developer
approval. All homes have it: `signal2` sends to `signal1`, and `signal1`, `signal-sfo`, `signal-jp`, `signal-br`,
`signal-us`, `signal-au` and `signal-sg` send to `signal2`. On each home:

1. `cp /etc/nginx/conf.d/openbot-remote.conf /etc/nginx/conf.d/openbot-remote.conf.bak-<date>-ingress-backup`.
2. Add the `upstream openbot_signal_ingress` block and the `127.0.0.1:8082` server from the repository
   file. On `signal2`, Signal listens on `127.0.0.1:8091`. There, the upstream uses `127.0.0.1:8091`
   first and `127.0.0.1:8092` as the backup, the backup server listens on `127.0.0.1:8092`, and
   `proxy_pass`, `proxy_ssl_name` and `Host` are `signal1.openbot.run`.
3. In the five locations, replace `proxy_pass http://127.0.0.1:8081;` (`8091` on `signal2`) with the
   three lines from the repository file. Keep `location /` on the local Signal port: WebSockets do not
   use the backup.
4. `nginx -t`, then `systemctl reload nginx`.
5. Check that `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8082/health/ready` (`8092` on
   `signal2`) gives 200, and that an unauthenticated `POST https://<home>.openbot.run/v1/webhooks/x`
   still gives 401. A 502 with `unable to get local issuer certificate` in the Nginx error log means
   that `proxy_ssl_verify_depth 4` is missing: the certificate chain of the other home has 3
   certificates above the leaf (YE1, Root YE, ISRG Root X2), and the default depth is 1.
6. Rollback: copy the backup file back, `nginx -t`, `systemctl reload nginx`.

The other home does not hold the entry ingress peer, so the backup only keeps the routes that it can
answer (the delivery queue and its host wake, when that home has a route waker, and the signature and route checks). This is not confirmed on production. Signal on
the other home sees the address of this machine, not the address of the sender.

Report the results of steps 1 to 3 and get approval. Then follow "Deployment procedure" in
[docs/remote-session-deployment.md](../../../docs/remote-session-deployment.md) with these changes:

- Skip the staging commands: step 3 staged each home.
- Do not build on each home. Build one time, on the first home, and load the same image on the
  other homes. From the tag worktree, with the ssh names of all homes, the build home first:

  ```sh
  remote/scripts/signal-image.sh <tag> sui-alexandria root@65.109.88.58 root@23.106.44.143 ...
  ```

  The script refuses a home with another CPU architecture. It tags the image of the running Signal
  of each home as `openbot-remote-api:before-<tag>` (it keeps a tag that exists), builds
  `remote-api` with `--build-arg OPENBOT_SOURCE_COMMIT=<tag commit>`, and sends the image through
  this computer to the other homes (`docker save | docker load`). It then compares a hash of the
  image layers and configuration on each home with the build home, and the commit in the image. It
  stops at the first home that is different: do not deploy that home. It also tags the image as
  `openbot-remote-capacity-report`. It changes no running container. Get the deploy approval before
  you run it.
- The slots, the workers and `remote-api` use the image name `openbot-remote-remote-api`, so one
  image serves them all. `capacity-report` must get the new image too: when it stays old, it can fail
  to read the metrics of the slots, and the TURN and Signal reports in OpenPanel go to 0 (2026-11-29
  to 2026-11-30 on 4 homes).
- Run the Compose commands with `-p openbot-remote` and `--no-build`.
- After the start or the handoff below, recreate the reporter. It has no sockets, so this needs no
  handoff:

  ```sh
  remote/bin/dotenvx run --overload -f remote/.env.production -fk remote/.env.keys -- \
    docker compose -p openbot-remote -f remote/compose.yaml up -d --no-build --no-deps --force-recreate capacity-report
  ```

- On a **single** home, start only `remote-api` as the document says.
- On a **slots** home, do not run `up` for a slot that runs: that recreates it and closes its sockets
  without a handoff. Run the handoff script instead:

  ```sh
  remote/bin/dotenvx run --overload -f remote/.env.production -fk remote/.env.keys -- \
    remote/scripts/signal-handoff.sh
  ```

  It finds the running slot, starts the other slot, waits until it is `ready` and linked, stops the
  old slot (SIGTERM runs the drain), and prints the socket counts before, during and after. The
  drain moves the host and client sockets over 90 s and, at the same time, 10 ingress sockets each
  second (`REMOTE_DRAIN_INGRESS_PER_SECOND`). On the entry home, which holds the ingress sockets, the
  drain takes about one tenth of the ingress count in seconds plus 15 s (about 10 min for 5.8k), and
  at most 915 s, or 1035 s when it pauses for a slow new slot. Do not stop it early: each ingress socket that opens again reads D1 on the primary.
  When the new slot does not join, the script stops it, and the old slot keeps all sockets. The
  script prints no token: the status probe runs in the container and reads the token there.
  Before it starts the new slot, the script measures the host CPU for 5 s. It refuses when the steal
  is more than 10 % (`SIGNAL_HANDOFF_STEAL_LIMIT`) or the load is more than the core count. Wait and
  try again; set `SIGNAL_HANDOFF_IGNORE_LOAD=1` only with the user's approval. The drain pauses
  while the new slot answers slowly, up to 120 s in total.

## 5. Verify

- `docker exec openbot-remote-capacity-report-1 sha256sum src/capacity-report.ts` matches
  `remote/api/src/capacity-report.ts` of the tag, and `docker logs openbot-remote-capacity-report-1`
  shows no `Capacity report failed.` 1 minute after the start.
- `docker inspect openbot-remote-remote-api-1 --format '{{.Image}} {{.State.Health.Status}}'` shows
  the new image and `healthy`. On a slots home, inspect the running slot
  (`openbot-remote-remote-api-blue-1` or `openbot-remote-remote-api-green-1`), and check that the
  other slot is stopped.
- On a slots home, the script output shows `Handoff complete.`, the `After` sockets are near the
  `Before` sockets, and the new slot log shows `OpenBot Signal joined the running process and took
  its state.` A log line `refused the state` or `could not read the recent auth events` means that
  each peer was checked again in the account service; check `openbot_remote_auth_unavailable_total`.
- `curl --fail https://signal1.openbot.run/health/ready` succeeds (not `signal.openbot.run`: the entry name can point to `signal2`).
- `curl --fail https://signal1.openbot.run/health/live` shows `commit` equal to the tag commit (tags
  from before this field show no `commit`; use the checksums then).
- The container `sha256sum` of `/app/remote/api/src/*.ts` matches the tag.
- `docker logs --since <deploy time> openbot-remote-remote-api-1 2>&1 | grep -iE 'error|disabled|off|telegram|discord|slack'`
  shows no start errors, and shows each enabled feature. Do not print other log lines.
- Unauthenticated probes of each public route that the diff adds give 401 or 403, not 404 or 502.
  For example, `POST /v1/webhooks/x` with `content-type: application/json` gives 401.

Then, one home at a time as step 4 says, deploy the same tag to the second machine `signal2.openbot.run` (see "Second Signal machine" in the
deployment document) with the same steps, `before-<tag>` image and rollback. Do not build there:
`signal-image.sh` already loaded the image. Run `signal-preflight.sh` on `signal2` too, and copy
each added encrypted line into its host file. Make the
same Nginx change there. `https://signal2.openbot.run/health/ready` must succeed, and `/health/live` must show
the tag commit.

Then do the same on the regional machines `signal-us.openbot.run` (`root@23.106.44.143`),
`signal-au.openbot.run` (`root@23.106.243.56`), `signal-sg.openbot.run` (`root@172.255.212.149`),
`signal-sfo.openbot.run` (`root@108.62.160.3`), `signal-jp.openbot.run` (`root@23.81.40.73`) and
`signal-br.openbot.run` (`root@189.12.113.37`),
see "Regional Signal machines" in the deployment document. Their Release, `runtime` and
`node_modules` layout is the same as on `signal2`, and
`remote-api` listens on `127.0.0.1:8081`. Each home in `REMOTE_SIGNAL_HOMES` must run the same commit.

If a check fails, use the rollback commands of the deployment document with the `before-<tag>` image.
Keep that image until the developer confirms the device checks of the deployment document.

On a slots home, roll back with a handoff: tag `openbot-remote-api:before-<tag>` as
`openbot-remote-remote-api` and as `openbot-remote-capacity-report`, then run the handoff script
again, and recreate the reporter. This works only when the
`before-<tag>` image has the handoff (this change or later). For an older image, a rollback is a cold
restart: stop the running slot, then start `remote-api` with the old image.

## 6. Move a home to the slots

Each home moves one time, and each move needs its own approval from the developer. The move is one
cold restart, like a deploy today: the single `remote-api` publishes its port through Docker, so a
slot cannot listen on the same port while it runs. After the move, each deploy of that home is a
handoff.

Move the homes in the deploy order (`signal-sg`, `signal-au`, `signal-us`, `signal2`, then `signal1`;
`signal-sfo`, `signal-jp` and `signal-br` started with the slots),
at most one home per hour, and the entry home last. Before the move:

- Deploy a tag that has the slots to the home, in the single layout, and check it (steps 1 to 5).
- The host Nginx proxies to `127.0.0.1:<REMOTE_SIGNAL_PUBLIC_PORT>` (8081, or 8091 on `signal2`) and
  `REMOTE_SIGNAL_BIND_ADDRESS=127.0.0.1` is in the host file. The slots use host networking and listen
  on that address and port directly, so Nginx needs no change. Check with `grep proxy_pass` on the
  Nginx file of the host.
- Ports 9642 and 9643 on `127.0.0.1` are free on the host, apart from the Docker proxy of
  `remote-api` on 9642 (`ss -ltnp | grep -E ':964[23] '`).
- coturn uses host networking and its own ports (3478, 5349, 9641, the relay range), and acme only
  writes the certificate volume. The slots do not change them. Do not recreate them.

The move (one command block, after approval):

```sh
remote/bin/dotenvx run --overload -f remote/.env.production -fk remote/.env.keys -- \
  docker compose -p openbot-remote -f remote/compose.yaml stop remote-api
remote/bin/dotenvx run --overload -f remote/.env.production -fk remote/.env.keys -- \
  docker compose -p openbot-remote -f remote/compose.yaml --profile slots up -d --no-build --no-deps remote-api-blue
remote/bin/dotenvx run --overload -f remote/.env.production -fk remote/.env.keys -- \
  docker compose -p openbot-remote -f remote/compose.yaml up -d --no-build --no-deps --force-recreate capacity-report
```

Then check `/health/ready` on the public name of the home, the gauge and
`openbot_remote_auth_unavailable_total` on port 9642, as in step 4. Keep the stopped `remote-api`
container until the first handoff on that home passes. To go back to the single layout, stop the
running slot and start `remote-api`.

The state volume `openbot-remote_remote-api-state` holds the signed snapshot
(`signal-state.json`, HMAC with `REMOTE_SESSION_SECRET`). It holds IDs (ticket, resume token,
session and host IDs), auth epochs and expiry times. It holds no ticket, token, secret or message,
and it is not a backup. Do not copy it to another home: a snapshot of another `SIGNAL_ID` is refused.

## 7. Workers

A machine can run workers: more Signal processes, each with its own `SIGNAL_ID` and public name,
listed in the host env value `SIGNAL_WORKERS` (`id=name,id=name`). Each worker is its own compose
project `openbot-remote-worker-<id>` with profile `worker` and `SIGNAL_ENTRY_ROLE=never`. The account
service sees it as one more home. Setup, ports and the checks are in
[Signal capacity](../../../docs/architecture/signal-capacity.md#workers). Each setup step needs the
approval of the developer.

In a deploy, a worker is one more home. Hand off each worker after the main process of the same
machine, one at a time, not in the same minute:

```sh
SIGNAL_HANDOFF_WORKER=<id> remote/bin/dotenvx run --overload -f remote/.env.production -fk remote/.env.keys -- \
  remote/scripts/signal-handoff.sh
```

Read the metrics of worker `n` (its position in `SIGNAL_WORKERS`, from 1) on health port
`9650 + 2n`, or `9651 + 2n` when `remote-api-worker-green` runs.

## Report

One table: layout (single or slots) and running slot, running commit before and after (from `/health/live`, or from checksums), image IDs, each secret key status, each regression area,
health, test result, and the checks that need a device or the developer.
