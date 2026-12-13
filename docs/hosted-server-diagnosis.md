# Hosted server diagnosis

Steps for a support question about a hosted server (a boat sandbox or a pool VPS) or a custom
server. [Hosted servers](hosted-servers.md) tells how these servers work. Read D1 and the machine
first. Ask the developer before each write to production D1, each restart and each boat stop or
resume. The repository is public: do not write customer data, server IDs or addresses in it.

## Rules

- Start OpenBot only through `openbot.service`. A manual start of `/opt/OpenBot/app/openbot` has no
  D-Bus session and no unlocked keyring, so `safeStorage` fails and OpenBot deletes its account
  session. The claim is used, so the server stays signed out (see
  [Keyring guard](hosted-servers.md#keyring-guard)). To run a test build, add an `ExecStart` drop-in
  in `/run/systemd/system/openbot.service.d/`, which the next boot removes.
- A restart ends the turns that run. Ask before you restart a server with open turns.
- When you stop a local `ssh`, the remote command continues. Run long work with `setsid` and a log
  file, and stop it on the machine.
- The machines have no `sqlite3`. Read `openbot.db` as the service user
  (`/opt/OpenBot/hosted/service-user`) with Python, read-only:
  `runuser -u <user> -- python3 -c 'import sqlite3; c = sqlite3.connect("file:<path>?mode=ro", uri=True); ...'`.
- Do not use the CPU of the Electron processes as a sign of agent work.
- Do not add `--js-flags` to the start of a server: the start can fail. The release turns off the
  inspect fuse, so take a main-thread profile with host tools such as `top -H` and `perf`.

## Health

| Check | Healthy |
| --- | --- |
| `systemctl is-active openbot.service` | `active` |
| `ss -tnp state established '( dport = :443 )'` | A connection to Signal. A Chromium network process can own it, not main. Ports 3478 and 5349 are TURN, not Signal. |
| `X-AppImage-Version` in `/opt/OpenBot/app/*.desktop` | The installed release. `/opt/OpenBot/staged.ready` names a staged release. |
| `remote_hosts.updated_at` in D1 | The last register of the host. A value older than the last wake does not prove a failed register. |
| `hosted_servers.last_active_at` in D1 | It moves only while a client uses the server, so it is not a check that the server runs. |

A VPS of a deleted server row has no Signal connection. That is not a fault.

## Restart without a machine restart

`: > /run/openbot/update-install` as the service user. The update request stops OpenBot, applies a
staged release if there is one, and starts OpenBot again. The host registers again in about 10 s.
This works also when the main process does not respond.

## Logs

- Count host warnings with `journalctl -u openbot.service`. `main.log` can miss lines that the
  journal has. Not confirmed in the code.
- A real stop: `journalctl -u openbot.service _PID=1` shows the systemd stop, and main logs
  `Quitting: <reason>.` (for example a member that asked the server to restart).
- A Signal outage: `Host Signal socket closed with code 1006` or `1013`, then `Host Signal move failed`.
- `logs/resources.ndjson` has one sample each minute (`cpuPct`, `mainLoopMs`, `database`). A gap of
  more than 5 minutes is a stop of OpenBot or of the machine. "Random restarts" are often idle stops.
- `logs/providers/` has the state changes of each provider runtime and `Provider runtime update failed.`.
  Compare the states before and after a move or an update. A provider with `sign-in-required` makes
  routine runs fail.

## A slow server

1. `A turn finished.` in `main.log` has `waitMs` (from send to start), `firstOutputMs` and
   `durationMs`. A large `waitMs` is a queue, not a slow provider.
2. Count `projection_routine_runs` by `run_source`. Webhook runs use the same agent queue as chats.
3. To prove that a routine ran: `hosted_servers.last_wake_reason = 'schedule'` and a turn-finished
   line at that time.
4. Open turns: `SELECT * FROM projection_turns WHERE completed_at IS NULL`.
5. Main loop stalls: read `stall-profiles.ndjson` and `main-stall-stacks.ndjson`
   ([Report a problem](TROUBLESHOOTING.md#report-a-problem)).

## The machine does not respond

- SSH answers ping but times out at the banner: the machine thrashes memory and sshd refuses new
  connections (`MaxStartups`). Reboot it through the Leaseweb API, then read `sar -r` for the memory
  history. See [Memory](hosted-servers.md#memory).
- Main does not respond, with no Signal connection and no journal lines: read
  `/proc/<main pid>/wchan`. `unix_seqpacket_recvmsg` is the frozen main of
  [Watchdog](hosted-servers.md#watchdog). Restart with the update request. A restart stops the
  processes in the cgroup of the service; Docker containers continue.
- Two `gnome-keyring-daemon` processes at a first start can block `safeStorage` on a prompt.
  `--unlock` can return before `login.keyring` is on disk. Not confirmed on a real server.
- Signed out after a restart, with `[secret-storage] ... reason: decrypt` and "server claim is invalid
  or used" at each retry: the keyring changed. See [Keyring guard](hosted-servers.md#keyring-guard)
  and the claim recovery in [Move a server from boat](hosted-servers.md#move-a-server-from-boat).
  Electron rewrites its process title, so its `/proc/<pid>/environ` is empty: read the D-Bus address
  from the `gnome-keyring-d` process.
- The web client shows `webClient.error.otherTab`: another tab holds the host. Close the other tabs
  and reload.

## boat

- Read the full `GET /sandboxes/<id>` (`stop`, `health`, `hydratedAt`), not only `state`.
- Many sandboxes in `provisioning` after a completed stop is a boat outage. Count them over the
  account. Do not force a stop; wait.
- `openbot.service` fails with exit status `126`: a restore removed the read and execute modes of
  the release. Check that no copy of `/opt/OpenBot/staged` runs, then find the files with
  `sudo find /opt/OpenBot/app ! -perm -o=r`, run `chmod u+rwX,go=rX` on them, and restart.
  `openbot-hosted-update` repairs the modes in the same way after each copy of a release.
- A full disk: trust `df -h /`, not `du`, because the lazy restore of boat keeps files outside the
  home. Then `du -xh --max-depth=2 /`, `docker system df`, `docker ps -a --size`,
  `journalctl -u docker | grep sbJoin` and `journalctl | grep "No space left"`. `.boatignore` does
  not free disk. After the email of boat, `snapshotCompletedAt` newer than the email shows that the
  save completed.
- A sandbox that boat deleted before the first start: `observed_state = 'error'`, a
  `provider_sandbox_id`, wakes that log `404:not_found`, and no `remote_hosts` row. The cron sets up
  again only a row with no `provider_sandbox_id`. With no host data, set `provider_sandbox_id = NULL`;
  the cron makes a new sandbox.
- A lost `/srv` (keyring) can come back from a boat snapshot. Not confirmed in the code; seen in the
  boat API: `GET /sandboxes/<id>/snapshots?limit=100`, `GET /snapshots/<id>/tree` (paths start with
  `__system__/`), and `GET /snapshots/<id>/files?path=__system__/srv`, which gives a tar. boat
  deletes older snapshots in about a day. Compare the hash of `keyring-password`, run `provision.sh`,
  upload the tar, extract it with `tar -xpf <file> --same-owner --strip-components=1 -C /`, and
  start. Before a move from an archived sandbox, check that the tree has `__system__/opt/OpenBot`
  and `__system__/srv`.
- In a test that stops a sandbox at boat, set `desired_state = 'idle'` first. Otherwise the Worker
  sees the `stopped` event and starts the sandbox again in a few seconds.
