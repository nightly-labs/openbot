#!/bin/bash
set -euo pipefail
report_job() {
  if compgen -G "/home/runner/actions-runner/_diag/Worker_*.log" > /dev/null; then
    echo OPENBOT_CI_JOB_RAN
  else
    echo OPENBOT_CI_NO_JOB
  fi
}
trap 'report_job > /dev/ttyS1 2>&1 || true; sync; systemctl poweroff --no-block' EXIT

CFG=$(tr -d '\0' < /dev/vdb)
IP=$(sed -n 's/^IP=//p' <<< "$CFG")
GATEWAY=$(sed -n 's/^GATEWAY=//p' <<< "$CFG")
DNS=$(sed -n 's/^DNS=//p' <<< "$CFG")
JIT=$(sed -n 's/^JIT=//p' <<< "$CFG")

NIC=$(ip -o link show | awk -F': ' '$2 != "lo" {print $2; exit}')
ip link set "$NIC" up
ip addr add "$IP/24" dev "$NIC"
ip route add default via "$GATEWAY"
: > /etc/resolv.conf
for server in $DNS; do echo "nameserver $server" >> /etc/resolv.conf; done

for _ in $(seq 1 30); do
  curl -fsS -o /dev/null --max-time 5 https://api.github.com && break
  sleep 2
done

cd /home/runner/actions-runner
runuser -u runner -- ./run.sh --jitconfig "$JIT"
