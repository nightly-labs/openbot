# CI runners

The free GitHub plan runs at most 20 Linux jobs at the same time, and one CI run starts about 16
jobs. When two or more pull requests run CI, jobs wait in the queue. Other workflows, such as
Contribution policy and CLA, use the same 20 places. To remove the wait, the CI jobs can run on
self-hosted runners with the label `openbot-ci`. The files are in
`scripts/ci-runners/`.

## Which job runs where

| Runners | Jobs |
| --- | --- |
| `openbot-ci` (self-hosted, Linux VMs) | All CI jobs except `detect`, `all-checks-pass`, `mobile-runtime` and `deploy-production`, and except the overflow lanes when the self-hosted queue is long (see below). Also Changelog, and Vulnerability scan except its daily run and its `track` job |
| `ubuntu-latest` (GitHub) | `detect`, `all-checks-pass` and `mobile-runtime` (each takes less than 20 s, and a self-hosted queue before the first and after the last job adds to each run), `deploy-production` (production secrets), CLA and Contribution policy (`pull_request_target`), the NorbiAI `authorize` job, scheduled runs, all other workflows |
| `self-hosted` Macs | NorbiAI review, Provider live E2E |

The `detect` job in `.github/workflows/ci.yml` runs on `ubuntu-latest`. It sets the output
`ci_runner` to `openbot-ci` only when the repository variable `CI_SELF_HOSTED` is `true` and the run is a push, a manual run, or
a pull request from a branch of this repository that Dependabot did not open. In all other cases it
is `ubuntu-latest`. The other jobs use `ci_runner`.

To stop using the self-hosted runners, set `CI_SELF_HOSTED` to `false`. The next runs use
`ubuntu-latest`. Do this when the host is down, or jobs wait for an `openbot-ci` runner that does
not come.

A pull request from a fork runs the workflow files of the fork, so it can ask for `openbot-ci`
itself. The Default runner group, which has these runners and the Macs, accepts only
`openbot-hub/openbot` (organization settings, Actions, Runner groups). Each VM also checks each
job before it starts: the runner calls
`job-guard.sh` (`ACTIONS_RUNNER_HOOK_JOB_STARTED`), which accepts only `openbot-hub/openbot` and
only a push, a manual run, or a pull request from a branch of this repository that Dependabot did
not open. For all other jobs it stops the job before the first step. Keep the repository setting
"Require approval for all external contributors" for fork pull request workflows too.

The `openbot-ci` runners have only the label `openbot-ci`. They do not have `self-hosted`, so the
NorbiAI review (`runs-on: [self-hosted]`) never runs on them, and the CI jobs never run on the
Macs.

## Speed

- **Shards.** API runs in 7 shards, Signal E2E and Team API and reverse actions E2E in 3, and
  Provider fakes E2E and Browser smoke in 2. Tests (desktop) runs in 1: two shards of 0.5 and 2 minutes
  spent 30 % of their time on setup on a big slot. Each test step has `matrix.shard == <n> || matrix.shard == 0` in its `if:`; the steps were spread by
  their measured times. Give a new test step the shard with the least time. API reads the scripts
  of `check:api` from `package.json`: shard 1 runs the first and the last script (the typecheck and
  the preview build) and half of the tests that use that build (`--no-build`). Shard 5 builds the
  Worker again (`api:build:check`, about 30 s) and runs the other half: the build needs 6 GB, so
  shards 1 and 5 use big slots. Each of the two halves takes about 405 s, and shards 1 and 5 run
  no test that does not use the build. The other test steps are in shards 2, 3, 4 and 6, and `load`
  starts each of these shards with the time of its steps. `load` also counts the steps that some
  runs skip (revocation latency, auth event push and Live Activity send window), so these shards
  can end earlier. Shards 2, 3, 4, 6 and 7 share the other scripts of `check:api`,
  the longest first, by the times in `weight` (other scripts count 2 s). The times are medians of
  3 green runs on `main` on 2026-12-16. With 5 shards, the slowest API shard took 14.2 minutes (p50)
  while all other jobs ended in 8.6 minutes: shard 1 ran 620 s of fixed tests, and `check:api`
  ignored that time. With 7 shards, each shard has 440 to 490 s of tests. When you add or move a
  test step, change `load`.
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
- **Overflow to GitHub.** The repository is public, so `ubuntu-latest` costs nothing, and the
  organization can run 20 such jobs at the same time. `detect` counts the self-hosted jobs that
  wait and the GitHub-hosted jobs (every job without an `openbot-ci`, `openbot-ci-big` or `self-hosted` label, such as release builds on macOS or Windows) that run or wait in the other runs of all workflows (step "Choose the runner of the
  overflow lanes", output `overflow_runner`). When 4 or more self-hosted jobs wait and the 8 jobs of
  the overflow lanes still fit under 18 GitHub-hosted jobs, the overflow lanes of this run use
  `ubuntu-latest`: Signal E2E and Team API and reverse actions E2E (3 shards each, the largest small
  lanes), and Tests (desktop) and Storybook build (big slots, which wait the longest). They keep
  their shards. The step summary gives the counts. When the step fails, the lanes stay on
  `ci_runner`. Change `BACKLOG_MIN`, `GITHUB_MAX` or `OVERFLOW_JOBS` in the step to tune it.
  These lanes take the same time on GitHub as on the self-hosted slots, or less (6 hours on
  2026-12-04, p50: Signal E2E 4.2 and 4.2 minutes, Team API and reverse actions E2E 3.9 and 4.4,
  Tests (desktop) 2.4 and 2.4, Storybook build 1.2 and 1.4). `BACKLOG_MIN` went from 8 to 4 that
  day: at 42 runs an hour all hosts were 79 to 87 % busy, small jobs waited 3.0 minutes and big jobs
  4.8 minutes (p90), and GitHub ran about 5 jobs at a time. `GITHUB_MAX` stays at 18, so `detect`
  and the other GitHub-hosted jobs of each run still start at once.
- **Pre-boot (`PREBOOT=1`).** A host with this config value runs `preboot-slot.sh` for each slot (`slot.sh`
  starts it). It keeps two VMs, in two lanes (ports `ocitap<n>` and `ocitap<n + 128>`, addresses
  `.<10 + n>` and `.<138 + n>`). While one VM runs a job, the other boots, starts its network, writes
  `READY` to the virtio-serial port `org.openbot.jit` and waits. When the job ends, the slot asks GitHub
  for a JIT configuration and writes it to that port, so the next runner starts about 1 s after the
  last job. The waiting VM has no runner, so a slot never takes two jobs. A VM that does not get
  ready in 300 s, or that runs no job, counts as a failure with the usual backoff. The guest uses
  the port only when it exists, so an image works with and without `PREBOOT`. Each slot keeps one
  more VM (about 0.7 GB while it waits): use it only where `SLICE_MEMORY_MAX` has that room. To turn
  it on, set `PREBOOT=1`, rebuild the image (`systemctl start openbot-ci-image.service`: an image
  from before the change does not write `READY`, so each VM fails), and run `/opt/openbot-ci/net.sh`
  (it adds the second taps) before the slots restart. Each lane has its own console log,
  `slot<n>.lane<l>.console.log`. After each job the loop restarts itself when `preboot-slot.sh` or
  `slot-lib.sh` changed, so a new version takes effect without stopping a job. On
  `openbot-ci-4` (nested VMs, 11 s boot) the next job started about 4 s after the last one ended,
  against about 17 s without it.
- **Few short jobs.** Each job costs about 35 s of runner time before its first step: the VM
  turnaround (18 s) and the job setup (17 s). Jobs of less than 2 minutes are steps of a longer job
  of the same lane: Local scripts CLI E2E is in Team API routes E2E, and Share extension page E2E and
  Mobile update server E2E are in Surfaces. Their test steps have `if: ${{ !cancelled() }}`, so one
  failure does not hide the others.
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

The Hetzner hosts also run a validator or a node. Do not stop or change those services. `openbot-ci-4` runs only the runners. The runners get
what is left after the peak memory use of the last 7 days (sysstat), with headroom.

| SSH host | CPU, memory | Also runs | `SLOTS` | `BIG_SLOTS` | `SLICE_MEMORY_MAX` | `RUNNER_PREFIX` |
| --- | --- | --- | --- | --- | --- | --- |
| `openbot-ci` | Ryzen 9 5950X, 128 GB | IOTA node (peak 27 GB) | 25 | 6 | `90G` | `openbot-ci-1` |
| `openbot-ci-2` | Ryzen 7 3700X, 64 GB | IOTA node (peak 20 GB) | 9 | 3 | `33G` | `openbot-ci-2` |
| `openbot-ci-3` | Ryzen 7 1700X, 64 GB, SATA | Canton validator (peak 18 GB, caps 20 + 8 GB) | 10 | 0 | `32G` | `openbot-ci-3` |
| `openbot-ci-4` | Contabo Cloud VDS XXL (`V16`): EPYC 7282, 12 cores and 24 threads, 94 GB, NVMe | nothing | 12 | 6 | `80G` | `openbot-ci-4` |

There are two VM sizes. Slots 1 to `BIG_SLOTS` have `BIG_MEMORY_MB` (7 GB) and only the label
`openbot-ci-big`, so other jobs cannot take them; the other slots have `MEMORY_MB` (4 GB). Three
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

On 2026-12-03 the slots went from 23, 8 and 8 to 25, 9 and 10, with limits of 90, 33 and 32 GB.
The Canton participant and validator used at most 10.4 and 6.5 GB (`VmHWM`), so `openbot-ci-3`
still keeps its validator peak plus 50 % and 4 GB. `openbot-ci-2` and `openbot-ci` keep 4 to 9 GB
less than that rule for the IOTA node; the CI VMs have `OOMScoreAdjust=500`, so under memory
pressure the kernel stops a CI VM first. The two new slots on `openbot-ci` are a trial: its CPU was
at 93 to 95 % (p95) before them, and its jobs took 14 % longer than on the other hosts.

On 2026-12-04 `openbot-ci-4` went from 2 to 4 big slots. In the busy hours the big jobs waited
longer than the small ones: in 2 hours, API shard 5 waited 9.1 minutes (p90), API shard 1 7.0 and
Check 5.3, while small jobs waited 3.1 minutes and `openbot-ci` ran at 95 % CPU (p95). On
`openbot-ci-4` the CPU was at 54 % (p95) and the slice peak was 47.5 GB. Each slot there has two
VMs (pre-boot), so the 2 new big slots add at most 4 × 3 GB to the peak: 59.5 GB, below `80G`.
Later that day the big queue stayed long (p90 4.7 minutes over 30 minutes) while the GitHub
overflow had cut the small queue to 1.9 minutes. All 13 big slots were full in 18 % of the samples:
each run asks for 5 big jobs at the same time. The slice peak on `openbot-ci-4` was 55.2 GB, so it
went to 6 big slots, at most 12 GB more: 67.2 GB, below `80G`.

All small slots take the same jobs. An earlier label `openbot-ci-fast` kept the long jobs off the
1700X (`Check API` took 784 s there, and 542 s on the 3700X), but with the shards each part takes
3 to 5 minutes, and the label made the long jobs wait up to 5 minutes for a slot while short jobs
used the other hosts' slots. `EXTRA_LABELS` in the config can still add labels.

The runner units are in `openbot-ci.slice` with `CPUWeight=50` and `MemoryMax=$SLICE_MEMORY_MAX`
(`net.sh` sets it). After a VM ends, systemd starts the slot again in 1 s, and it never stops
restarting a slot (`StartLimitIntervalSec=0`). When a slot cannot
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
| unit restart | 2–3 s | 2.1 s, then 1.1 s with `RestartSec=1` |
| VMs that ran no job | 7–20 % | 0 % |
| Total | about 85 s | 15–20 s |

The slot waits for the VM with `wait -n`, so it sees the end at once and not at its next 10 s poll.
The guest stops with a forced poweroff after it writes its report: its disk is deleted, so a clean
shutdown has no use. Closing the serial port waits until the report is sent. The image build
downloads use `curl --retry`, because the CI VMs of the host share its address and
`codeload.github.com` can answer 429.

### Capacity

Measured on 2026-12-03 (10 Lilith slots and three developers):

| Item | Value |
| --- | --- |
| CI runs in a busy hour (10:00 to 18:00) | about 33, at most 43 |
| Self-hosted slot time in a busy hour | about 2400 slot-minutes, at most 3028 |
| Slot time of a full run (all lanes, including 35 s of setup for each job) | about 89 minutes (94 before the faster `i18n:check`) |
| One slot at 90 % use | 54 slot-minutes an hour |
| Slots on 2026-12-03 evening | 56 (25, 9, 10 and 12) |

Three times the pull requests need about 7200 slot-minutes in a busy hour: about 133 slots, or
fewer when a run costs less. The GitHub overflow adds up to 18 GitHub-hosted jobs. Size a new host
by its CPU and memory: about 1.5 CPU threads for each slot (`openbot-ci` with 32 threads is at
93 to 95 % CPU with 23 to 25 slots), and 4 GB for each small slot and 7 GB for each big slot in
`SLICE_MEMORY_MAX`. A host with no other service keeps about 10 % of its memory for itself; a host
with a node or validator keeps the service peak plus 50 % and 4 GB. Jobs on the nested VMs of
`openbot-ci-4` took about as long as on `openbot-ci-2` and `openbot-ci-3`; their boot took 11 s
instead of 6 s.

Ubuntu's automatic updates (`unattended-upgrades`) run `needrestart`, which restarts the services
that use an upgraded library. On 2026-12-04 at 06:51 it restarted all ten slots of `openbot-ci-3`
after a libssl and util-linux update, and every running job stopped. `install.sh` therefore installs
`needrestart.conf` as `/etc/needrestart/conf.d/openbot-ci.conf`, which keeps the `openbot-ci-*`
units out of these restarts. Each slot uses the new libraries from its next VM on, and running jobs
finish. `ci-host.sh check` fails on a host with `needrestart` and without this file.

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
- The images use the Ubuntu mirror in `APT_MIRROR` and `APT_SECURITY_MIRROR` (default `mirror.hetzner.com`: `archive.ubuntu.com` did not answer from the Hetzner hosts). A host outside Hetzner sets `http://archive.ubuntu.com/ubuntu` and `http://security.ubuntu.com/ubuntu`.

The hosts get GitHub tokens from the private GitHub App `openbot-hub-ci-runners` (App ID `6211649`, installed
on `openbot-hub`, ID in `APP_INSTALLATION_ID`). Its only permission is the organization permission "Self-hosted
runners: Read and write". Its private key is in `/etc/openbot-ci/github-app.pem` (root, mode 0600),
and `APP_ID` and `APP_INSTALLATION_ID` in `/etc/openbot-ci/config` select it.
`/opt/openbot-ci/github-token.sh` makes an installation token, keeps it in
`$STATE/github-app-token` until 15 minutes before it expires (tokens last 1 hour), and prints it.
`slot.sh` gets a token at the start and again before it deletes the runner, because a job can run
longer than one token. An App token does not expire with a person's token and does not use a
person's API limit. When the App fails, the script writes a warning and uses the old fine-grained
token in `/etc/openbot-ci/github-token`, which expires on 2026-12-31. No token goes into a VM.

## Install

From a computer with SSH access to the new host and to a runner host that has the App key, run:

```sh
scripts/ci-runners/ci-host.sh install <ssh-host> <runner-prefix> <slots> <big-slots> <slice-memory-max> \
  [<apt-mirror> <apt-security-mirror>]
scripts/ci-runners/ci-host.sh check <ssh-host>
```

`install` stops when the host has no `/dev/kvm`. It copies `scripts/ci-runners/`, runs `install.sh`,
allows only key login over SSH, copies the App key and its IDs from `KEY_FROM` (default
`openbot-ci-2`; an empty copy never replaces the key), writes the config, runs `net.sh` (taps and
slice limit for the new `SLOTS`), and builds the image. It then starts slot 1, waits until the host
reaches its VM, and runs the isolation probe; it starts the other slots only when GitHub and npm are
`OPEN`, the `CONTROL` line says that the host reaches slot 1, and every other line is `BLOCKED`.
When the probe fails, it stops slot 1 again. It can run again on a host whose last slot runs: it
then keeps the image and skips the probe. `check` lists what a working host needs (KVM, key-only SSH, config, App key and token,
image, network, timer, all slots active, slice limit) and exits with 1 when a line fails.
On 2026-12-03, `openbot-ci` still allowed SSH password login; it also runs the IOTA node, so
change it only with whoever runs that node.

The manual steps follow. The host needs KVM inside it: bare metal, or a VM with nested virtualization (Contabo VDS has it;
Contabo Cloud VPS and Leaseweb VPS do not). Check `ls /dev/kvm` and `grep -c svm /proc/cpuinfo`
first. Allow only key login over SSH (`PasswordAuthentication no` in `/etc/ssh/sshd_config.d/`),
because the host keeps the App key. Copy `scripts/ci-runners/` to the host and run these commands
as root. Set `SLOTS`, `BIG_SLOTS`, `SLICE_MEMORY_MAX` and `RUNNER_PREFIX` in
`/etc/openbot-ci/config` after `install.sh`, the Ubuntu mirror (`APT_MIRROR`,
`APT_SECURITY_MIRROR`) when the host is not at Hetzner, and `APP_ID` and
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

With `PREBOOT=1`, the console logs are `slot3.lane0.console.log` and `slot3.lane1.console.log`.

A slot that stops removes its runner from GitHub. A runner that a slot could not remove stays
offline in the organization settings; you can delete it there.
