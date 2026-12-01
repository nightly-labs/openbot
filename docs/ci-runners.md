# CI runners

The free GitHub plan runs at most 20 Linux jobs at the same time, and one CI run starts about 16
jobs. When two or more pull requests run CI, jobs wait in the queue. To decrease the wait, the six
longest CI jobs can run on self-hosted runners with the label `openbot-ci`. The files are in
`scripts/ci-runners/`.

## Which job runs where

| Runners | Jobs |
| --- | --- |
| `openbot-ci` (self-hosted, Linux VMs) | Check, Browser smoke, Signal E2E, Team API and reverse actions E2E, Provider fakes E2E, API |
| `ubuntu-latest` (GitHub) | All other CI jobs, `deploy-production`, all other workflows |
| `self-hosted` Macs | NorbiAI review, Provider live E2E |

The `detect` job in `.github/workflows/ci.yml` sets the output `heavy_runner`. It is `openbot-ci`
only when the repository variable `CI_SELF_HOSTED` is `true` and the run is a push, a manual run, or
a pull request from a branch of this repository that Dependabot did not open. In all other cases it
is `ubuntu-latest`.

To stop using the self-hosted runners, set `CI_SELF_HOSTED` to `false`. The next runs use
`ubuntu-latest`. Do this when the host is down, or jobs wait for an `openbot-ci` runner that does
not come.

The `openbot-ci` runners have only the label `openbot-ci`. They do not have `self-hosted`, so the
NorbiAI review (`runs-on: [self-hosted]`) never runs on them, and the six CI jobs never run on the
Macs.

## How the host works

The host is the SSH host `openbot-ci`. It also runs other services. Do not stop or change them.

- Each slot (`openbot-ci-runner@<n>.service`) is a loop. It asks GitHub for a one-time runner
  configuration (JIT), makes a new disk from the base image, and starts a KVM VM. The VM runs one
  job and stops. Then the slot deletes the disk and the runner, and starts again.
- The VM reads its address and its JIT configuration from a small read-only second disk
  (`/dev/vdb`). The Ubuntu cloud kernel does not have `qemu_fw_cfg`.
- Each VM has 2 CPUs, 7 GB of memory and an 80 GB disk (`/etc/openbot-ci/config`). The job user
  `runner` has `sudo`.
- `openbot-ci-net.service` makes the bridge `ocibr0` (`10.88.0.0/24`) with one isolated port for
  each slot. A VM can open connections to the internet only. It cannot reach the host, private
  address ranges, or another VM. IPv6 is off on the bridge.
- `openbot-ci-image.timer` builds a new base image each Sunday with the newest GitHub Actions
  runner. A running VM keeps its old base image. The build keeps the two newest images and each
  image that a running VM uses.
- The images use `mirror.hetzner.com`: `archive.ubuntu.com` did not answer from the host.

The GitHub token is in `/etc/openbot-ci/github-token` (root, mode 0600). It is a fine-grained
token of the `nightly-labs` organization with the organization permission "Self-hosted runners:
Read and write". It never goes into a VM.

## Install

Copy `scripts/ci-runners/` to the host and run these commands as root. The second command reads
the token: paste it, then type Ctrl-D.

```sh
./install.sh
install -m 600 /dev/stdin /etc/openbot-ci/github-token
systemctl enable --now openbot-ci-net.service
/opt/openbot-ci/build-image.sh
/opt/openbot-ci/probe.sh
systemctl enable --now openbot-ci-runner@{1..12} openbot-ci-image.timer
```

`probe.sh` starts one VM and prints which addresses it can reach. GitHub and npm must be `OPEN`.
All other lines must be `BLOCKED`. It uses the port of slot 12, so stop that slot first when the
slots run.

To change the number of slots, change `SLOTS` in `/etc/openbot-ci/config`, restart
`openbot-ci-net.service`, and enable or disable `openbot-ci-runner@<n>`.

## Operations

```sh
systemctl list-units 'openbot-ci-*'
journalctl -u openbot-ci-runner@3
tail -f /var/lib/openbot-ci/vms/slot3.console.log
systemctl start openbot-ci-image.service
```

A slot that stops removes its runner from GitHub. A runner that a slot could not remove stays
offline in the organization settings; you can delete it there.
