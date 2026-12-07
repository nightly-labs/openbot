#!/bin/bash
set -euo pipefail
RUNNER_DIR=/home/runner/actions-runner
RUNNER_OUT=/var/log/openbot-ci-runner.log
STAGES="booted=$(cut -d' ' -f1 /proc/uptime) start=$(date +%s.%2N)"
stage() { STAGES="$STAGES $1=$(date +%s.%2N)"; }

job_start() {
  local worker stamp
  worker=$(compgen -G "$RUNNER_DIR/_diag/Worker_*.log" | head -1) || return 0
  stamp=$(basename "$worker" | sed -n 's/^Worker_\([0-9]\{8\}\)-\([0-9]\{2\}\)\([0-9]\{2\}\)\([0-9]\{2\}\)-utc\.log$/\1 \2:\3:\4/p')
  [ -n "$stamp" ] && echo " job=$(date -u -d "$stamp" +%s)"
}

output_time() {
  local stamp
  stamp=$(sed -n "s/^\([0-9-]\{10\} [0-9:]\{8\}\)Z: $1.*/\1/p" "$RUNNER_OUT" 2>/dev/null | head -1)
  [ -n "$stamp" ] && echo " $2=$(date -u -d "$stamp" +%s)"
}

report_job() {
  stage end
  if compgen -G "$RUNNER_DIR/_diag/Worker_*.log" > /dev/null; then
    echo OPENBOT_CI_JOB_RAN
  else
    echo OPENBOT_CI_NO_JOB
    tail -n 8 "$RUNNER_OUT" 2>/dev/null | tr -cd '[:print:]\n' | sed 's/^/OPENBOT_CI_RUNNER_OUT /'
  fi
  echo "OPENBOT_CI_STAGES $STAGES$(job_start)$(output_time "Listening for Jobs" listen)"
}
trap 'report_job > /dev/ttyS1 2>&1 || true; sync; systemctl poweroff --force --force' EXIT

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
  curl -sS -o /dev/null --max-time 5 https://api.github.com && break
  sleep 1
done
stage net

JIT_PORT=/dev/virtio-ports/org.openbot.jit
if [ -e "$JIT_PORT" ]; then
  exec {port}<>"$JIT_PORT"
  echo READY >&"$port"
  stage ready
  read -r JIT <&"$port"
  exec {port}>&-
fi

cd "$RUNNER_DIR"
stage runner
runuser -u runner -- ./run.sh --jitconfig "$JIT" > "$RUNNER_OUT" 2>&1
