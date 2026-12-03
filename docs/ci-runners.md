# CI runners

The free GitHub plan runs at most 20 Linux jobs at the same time, and one CI run starts about 16
jobs. When two or more pull requests run CI, jobs wait in the queue. Other workflows, such as
Contribution policy and CLA, use the same 20 places. To remove the wait, the CI jobs can run on
self-hosted runners with the label `openbot-ci`. The files are in
`scripts/ci-runners/`.

## Which job runs where

| Runners | Jobs |
| --- | --- |
| `openbot-ci` (self-hosted, Linux VMs) | All CI jobs except `deploy-production`. Also Changelog, and Vulnerability scan except its daily run and its `track` job |
| `ubuntu-latest` (GitHub) | `deploy-production` (production secrets), CLA and Contribution policy (`pull_request_target`), the NorbiAI `authorize` job, scheduled runs, all other workflows |
| `self-hosted` Macs | NorbiAI review, Provider live E2E |

The `detect` job in `.github/workflows/ci.yml` runs on, and sets the output `ci_runner` to,
`openbot-ci` only when the repository variable `CI_SELF_HOSTED` is `true` and the run is a push, a manual run, or
a pull request from a branch of this repository that Dependabot did not open. In all other cases it
is `ubuntu-latest`. The other jobs use `ci_runner`.

To stop using the self-hosted runners, set `CI_SELF_HOSTED` to `false`. The next runs use
`ubuntu-latest`. Do this when the host is down, or jobs wait for an `openbot-ci` runner that does
not come.

A pull request from a fork runs the workflow files of the fork, so it can ask for `openbot-ci`
itself. The Default runner group, which has these runners and the Macs, accepts only
`nightly-labs/openbot` (organization settings, Actions, Runner groups). Each VM also checks each
job before it starts: the runner calls
`job-guard.sh` (`ACTIONS_RUNNER_HOOK_JOB_STARTED`), which accepts only `nightly-labs/openbot` and
only a push, a manual run, or a pull request from a branch of this repository that Dependabot did
not open. For all other jobs it stops the job before the first step. Keep the repository setting
"Require approval for all external contributors" for fork pull request workflows too.

The `openbot-ci` runners have only the label `openbot-ci`. They do not have `self-hosted`, so the
NorbiAI review (`runs-on: [self-hosted]`) never runs on them, and the CI jobs never run on the
Macs.

## Speed

- **Shards.** Signal E2E and Team API and reverse actions E2E run in 3 shards, Provider fakes E2E and
  Browser smoke in 2, and API in 4. Each test step has `matrix.shard == <n> || matrix.shard == 0` in its `if:`; the steps were spread by
  their measured times. Give a new test step the shard with the least time. API reads the scripts
  of `check:api` from `package.json`: shard 1 runs the first and the last script (the typecheck and
  the preview build) and the tests that use that build (`--no-build`). The host truth test runs
  in shard 4, and `load` starts that shard with its time. Shards 2 to 4 share the other
  scripts, the longest first, by the times in `weight` (other scripts count 10 s).
  Artifact names end in the shard number, except `cloudflare-preview`, which only shard 1 uploads.
  On `ubuntu-latest` (forks, Dependabot, `CI_SELF_HOSTED=false`) the matrix is `[0]`, and each
  condition is `matrix.shard == <n> || matrix.shard == 0`, so one job runs all steps, as before the
  shards. The API step stops when a part of `check:api` is not `bun run <name>`.
  `bun run check:ci-shards` (in the Check job) fails when a step after the setup of a sharded
  job does not use `matrix.shard`, because such a step runs in each shard, and its artifact upload
  fails in all shards but one. `bun run check:ci-shards --fix` gives each such step the shard with
  the fewest steps (API: shard 1, which has the Worker build for `--no-build` tests), and upload
  steps go with the test before them. The pre-commit hook runs it when `ci.yml` is staged, so a new
  test step needs no manual shard.
- **Skip what already passed.** In a pull request from a branch of this repository that Dependabot
  did not open, `detect` computes a key for each job: the lane flags and a hash of all files except
  Markdown in the head commit of the pull request (`HEAD^2` of the merge commit; `check` uses its
  whole tree). The lane path rules are not used for this, because a job runs files outside its
  lane (Signal E2E runs `apps/auth-api/scripts`). Pull requests from forks cannot save or use these
  entries. The key does not use the merge
  commit: `main` changes many times each hour, so a merge-commit key almost never repeats. Thus a
  skipped job does not test the newest `main` again; each push to `main` runs all jobs. A job that
  passes saves an empty cache entry `ci-pass-<job>-<hash>-<shard>` (`.github/actions/ci-pass`).
  On the next push, `detect` lists these entries and skips each job that has an entry for each
  shard. A push to `main` runs all jobs. When the lookup fails, no job is skipped.
- **Warm image.** The image has Node from `.nvmrc` in `/opt/hostedtoolcache`, the Bun version of
  `setup-bun`, a Bun package cache and the Electron cache from a `bun install` of `main`, Google
  Chrome, the Docker CLI with the compose plugin, and a clone of the repository at
  `/home/runner/work/openbot/openbot`, so `actions/checkout` fetches only new objects. It also
  has the archive of each action that `.github` pins (`/opt/actionarchivecache`,
  `ACTIONS_RUNNER_ACTION_ARCHIVE_CACHE`), so the runner does not download them.

## Hosts

Each host also runs a validator or a node. Do not stop or change those services. The runners get
what is left after the peak memory use of the last 7 days (sysstat), with headroom.

| SSH host | CPU, memory | Also runs | `SLOTS` | `BIG_SLOTS` | `SLICE_MEMORY_MAX` | `RUNNER_PREFIX` |
| --- | --- | --- | --- | --- | --- | --- |
| `openbot-ci` | Ryzen 9 5950X, 128 GB | IOTA node (peak 27 GB) | 23 | 6 | `82G` | `openbot-ci-1` |
| `openbot-ci-2` | Ryzen 7 3700X, 64 GB | IOTA node (peak 20 GB) | 8 | 3 | `29G` | `openbot-ci-2` |
| `openbot-ci-3` | Ryzen 7 1700X, 64 GB, SATA | Canton validator (peak 13 GB, caps 20 + 8 GB) | 8 | 0 | `26G` | `openbot-ci-3` |

There are two VM sizes. Slots 1 to `BIG_SLOTS` have `BIG_MEMORY_MB` (7 GB) and only the label
`openbot-ci-big`, so other jobs cannot take them; the other slots have `MEMORY_MB` (4 GB). Two
hosts have big slots, so one host down does not stop the big jobs. The memory a job used (`vm stats`,
with the guest file cache) decides its size: API shard 1 (typecheck and build) 7.0 GB, Storybook
6.6 GB, Check 5.9 GB and Tests (desktop) 4.5 GB ask for `openbot-ci-big`; all other jobs used at
most 3.5 GB. The host keeps the node or validator peak plus 50 % and 4 GB, and `SLICE_MEMORY_MAX`
is the rest. The slots can ask for more than `SLICE_MEMORY_MAX`, because VMs seldom use all their
memory at the same time: the highest slice use plus the full size of each added VM must stay below
it. With 16 and 6 slots, the slice used at most 44.6 GB and 19.4 GB (60 s samples, 2026-12-01), so
`openbot-ci` got 7 more slots (2 more big) and `openbot-ci-2` 2 more (2 more big).
`openbot-ci-2` breaks this rule: 3 big and 5 small VMs ask for 41 GB, 14 GB more than before. On
2026-12-02 its slice reached the `29G` limit (peak 29.0 GB, 1580 `max` events in `memory.events`).
The kernel took back guest file cache and stopped no VM (`oom_kill` 0). Do not add slots there; when
`oom_kill` goes above 0, go back to 2 big slots or raise the limit. On
2026-12-02 the big slots were full in 90 % of the samples and the small slots in 66 %, with a slice
peak of 63.7 GB on `openbot-ci`. Two other settings on `openbot-ci` did worse. With 23 slots and
10 big, it ran at 96 % CPU (p95) with CPU pressure 26 % (p95), and its slowest jobs took 58 %
longer than at night: the big jobs (API shard 1, Storybook, Tests) use the most CPU. With 20 slots
and 8 big, small jobs waited up to 27 minutes (p90 13 minutes) at the busy hour while the CPU was
at 72 % (p95). It went back to 23 slots and 6 big: there, small jobs waited 1.9 minutes (p90) at
83 % CPU (p95). Memory is not the limit there, CPU is, and more big slots cost the most CPU.
`openbot-ci-3` was
the busiest host (all slots full in 86 % of the samples) with low disk wait (IO pressure p95 0.8 %)
and a slice peak of 16.5 GB, so it got 2 more small slots. When the slice is full, the kernel stops a
CI VM, not the node: the job fails and runs again. Host 3 has no big slots, because the Canton
database shares its SATA disks. Watch its IO pressure before you add more.

All small slots take the same jobs. An earlier label `openbot-ci-fast` kept the long jobs off the
1700X (`Check API` took 784 s there, and 542 s on the 3700X), but with the shards each part takes
3 to 5 minutes, and the label made the long jobs wait up to 5 minutes for a slot while short jobs
used the other hosts' slots. `EXTRA_LABELS` in the config can still add labels.

The runner units are in `openbot-ci.slice` with `CPUWeight=50` and `MemoryMax=$SLICE_MEMORY_MAX`
(`net.sh` sets it). After a VM ends, systemd starts the slot again in 2 s. When a slot cannot
register or start a VM, or the VM ran no job, `slot.sh` counts a failure in
`$STATE/vms/slot<N>.failures` and waits 10 s before the next start, then longer, up to 5 minutes,
so a GitHub outage or a broken image does not use up the token's API limit. A VM that ran a job
clears the count. The guest writes `OPENBOT_CI_JOB_RAN` (a runner `Worker_*.log` exists) or
`OPENBOT_CI_NO_JOB` to its second serial port, `$STATE/vms/slot<N>.result`. An image from before
this marker writes nothing; then a VM that ran 20 s or more counts as a job. Do not use `RestartSteps` for this: systemd counts each normal exit too and never resets
the count, so after 6 jobs each slot waited 5 minutes between jobs. All slots together get one third of
the CPU when `system.slice`, where the other services run, also needs it. The units have
`OOMScoreAdjust=500`, so when the host is out of memory, the kernel stops a CI VM and not the other
services. After each VM, the slot writes a `vm stats:` line to its journal with the CPU time and the
peak memory of the VM. Use these lines before you add slots.

The slot also writes a `vm stages:` line with the time of each step: `jit` (the GitHub API call),
`disk`, `boot` (VM start to the guest boot script), `kernel` (guest uptime at that point), `net`
(network check), `wait_job` (runner start to job start), `job`, and `shutdown` (runner end to VM end).
The guest writes its times to the second serial port with the job marker. For a VM that ran no job,
the slot also writes the last lines of the runner output (`runner output:`). The `runner delete:`
line gives the HTTP status of the runner removal. The guest network check accepts any HTTP answer
from `api.github.com`: requests without a token have a limit of 60 an hour for each IP address, all
VMs of a host share one address, and with `curl -f` each VM waited about 70 s after the limit.

Time between two jobs on one slot, p50 on 2026-12-03 (84 VMs, all three hosts):

| Step | Before | After |
| --- | --- | --- |
| `jit` + `disk` | 1.1 s | 1.1 s |
| `boot` (firmware, kernel, systemd) | 6 s | 5.6–7.6 s |
| `net` | up to 69 s | 0.2–0.4 s |
| runner start to `Listening for Jobs` | not measured | 2.9–3.6 s |
| `wait_job` (includes the line above) | 20–69 s | 6.0–7.5 s |
| `shutdown` and the slot noticing it | 8–9 s | 0.1–1.6 s |
| unit restart | 2–3 s | 2.1 s |
| VMs that ran no job | 7–20 % | 0 % |
| Total | about 85 s | 15–20 s |

The slot waits for the VM with `wait -n`, so it sees the end at once and not at its next 10 s poll.
The guest stops with a forced poweroff after it writes its report: its disk is deleted, so a clean
shutdown has no use. Closing the serial port waits until the report is sent. The image build
downloads use `curl --retry`, because the CI VMs of the host share its address and
`codeload.github.com` can answer 429.

## How a host works

- Each slot (`openbot-ci-runner@<n>.service`) is a loop. It asks GitHub for a one-time runner
  configuration (JIT), makes a new disk from the base image, and starts a KVM VM. The VM runs one
  job and stops. Then the slot deletes the disk and the runner, and starts again.
- The VM reads its address and its JIT configuration from a small read-only second disk
  (`/dev/vdb`). The Ubuntu cloud kernel does not have `qemu_fw_cfg`.
- Each VM has 4 CPUs, 4 or 7 GB of memory and an 80 GB disk (`/etc/openbot-ci/config`). The job user
  `runner` has `sudo`. Runner names are `<RUNNER_PREFIX>-s<slot>-<time>`.
- `openbot-ci-net.service` makes the bridge `ocibr0` (`10.88.0.0/24`) with one isolated port for
  each slot. A VM can open connections to the internet only. It cannot reach the host, private
  address ranges, Docker networks, or another VM. IPv6 is off on the bridge. When Docker is
  installed, `DOCKER-USER` also sends VM traffic to the same rules.
- `openbot-ci-image.timer` builds a new base image each Sunday with the newest GitHub Actions
  runner. `provision-image.sh` runs in the build VM, and the build keeps the image only when the
  script completes. The build VM uses the isolated port `ocitap0` (address `.250`), so the same
  firewall applies to the dependency scripts that run in it. A running VM keeps its old base image. The build keeps the two newest images and each
  image that a running VM uses.
- The images use `mirror.hetzner.com`: `archive.ubuntu.com` did not answer from the host.

The hosts get GitHub tokens from the GitHub App `ob-ci-runners` (App ID `6043542`, installation
`188671712` on `nightly-labs`). Its only permission is the organization permission "Self-hosted
runners: Read and write". Its private key is in `/etc/openbot-ci/github-app.pem` (root, mode 0600),
and `APP_ID` and `APP_INSTALLATION_ID` in `/etc/openbot-ci/config` select it.
`/opt/openbot-ci/github-token.sh` makes an installation token, keeps it in
`$STATE/github-app-token` until 15 minutes before it expires (tokens last 1 hour), and prints it.
`slot.sh` gets a token at the start and again before it deletes the runner, because a job can run
longer than one token. An App token does not expire with a person's token and does not use a
person's API limit. When the App fails, the script writes a warning and uses the old fine-grained
token in `/etc/openbot-ci/github-token`, which expires on 2026-12-31. No token goes into a VM.

## Install

Copy `scripts/ci-runners/` to the host and run these commands as root. Set `SLOTS` and
`RUNNER_PREFIX` in `/etc/openbot-ci/config` after `install.sh`, and set `APP_ID` and
`APP_INSTALLATION_ID`. Copy the App private key to `/etc/openbot-ci/github-app.pem` with mode 0600
(for example `ssh <host> 'install -m 600 /dev/stdin /etc/openbot-ci/github-app.pem' < key.pem`).

```sh
./install.sh
systemctl enable --now openbot-ci-net.service
/opt/openbot-ci/build-image.sh
systemctl start openbot-ci-runner@1
/opt/openbot-ci/probe.sh
systemctl enable --now openbot-ci-image.timer
systemctl enable --now $(seq -f 'openbot-ci-runner@%g' 1 "$(. /etc/openbot-ci/config; echo "$SLOTS")")
```

`probe.sh` starts one VM on the port of the last slot and prints which addresses it can reach:
each port that the host listens on, each other address of the host, and the VM of slot 1. GitHub
and npm must be `OPEN`. All other lines must be `BLOCKED`. The `CONTROL` line shows that the host
reaches slot 1, so `other-vm BLOCKED` proves that VMs cannot reach each other. When all slots run,
stop the last slot first.

To change the number of slots, change `SLOTS` in `/etc/openbot-ci/config`, run
`/opt/openbot-ci/net.sh`, and enable or disable `openbot-ci-runner@<n>`. A slot above `SLOTS`
stops and does not restart. Do not restart
`openbot-ci-net.service` while jobs run: the slots require it and restart with it.

## Operations

```sh
systemctl list-units 'openbot-ci-*'
journalctl -u openbot-ci-runner@3
journalctl -u 'openbot-ci-runner@*' -o cat | grep 'vm stats'
tail -f /var/lib/openbot-ci/vms/slot3.console.log
systemctl start openbot-ci-image.service
```

A slot that stops removes its runner from GitHub. A runner that a slot could not remove stays
offline in the organization settings; you can delete it there.
