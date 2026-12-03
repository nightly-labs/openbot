#!/bin/bash
set -euo pipefail
source /etc/openbot-ci/config
[ "${PREBOOT:-0}" = 1 ] && exec /opt/openbot-ci/preboot-slot.sh "$@"
SLOT=$1
if [ "$SLOT" -gt "$SLOTS" ]; then
  echo "Slot $SLOT is above SLOTS=$SLOTS" >&2
  exit 64
fi
VMS="$STATE/vms"
OVERLAY="$VMS/slot$SLOT.qcow2"
ENVFILE="$VMS/slot$SLOT.env"
RESULT_FILE="$VMS/slot$SLOT.result"
NAME="$RUNNER_PREFIX-s$SLOT-$(date -u +%Y%m%d%H%M%S)"
TOKEN=""
mkdir -p "$VMS"
FAILURES_FILE="$VMS/slot$SLOT.failures"
MIN_VM_SECONDS=20
MAX_BACKOFF_SECONDS=300
FAILURES=$(cat "$FAILURES_FILE" 2>/dev/null || echo 0)
VM_RAN=0

wait_after_failures() {
  local steps=$((FAILURES > 6 ? 6 : FAILURES))
  local delay=$((10 << (steps - 1)))
  [ "$delay" -gt "$MAX_BACKOFF_SECONDS" ] && delay=$MAX_BACKOFF_SECONDS
  echo "Slot $SLOT waits ${delay}s after $FAILURES failed starts"
  sleep "$delay" &
  wait $!
}

record_result() {
  if [ "$1" -eq 0 ] && [ "$VM_RAN" -eq 1 ]; then
    rm -f "$FAILURES_FILE"
  elif [ "$1" -ne 143 ] && [ "$1" -ne 64 ]; then
    echo $((FAILURES + 1)) > "$FAILURES_FILE"
  fi
}

api() {
  curl -fsS -H @<(printf 'Authorization: Bearer %s\n' "$TOKEN") -H "Accept: application/vnd.github+json" \
    -H "X-GitHub-Api-Version: 2022-11-28" "$@"
}

RUNNER_ID=""
cleanup() {
  local status=$?
  rm -f "$OVERLAY" "$ENVFILE" "$RESULT_FILE"
  if [ -n "$RUNNER_ID" ]; then
    local code
    TOKEN=$(/opt/openbot-ci/github-token.sh 2>/dev/null || echo "$TOKEN")
    code=$(api -o /dev/null -w '%{http_code}' -X DELETE "https://api.github.com/orgs/$ORG/actions/runners/$RUNNER_ID" 2>/dev/null || true)
    echo "runner delete: ran=$VM_RAN http=${code:-none}"
  fi
  record_result "$status"
}
trap cleanup EXIT
trap 'exit 143' TERM INT

[ "$FAILURES" -gt 0 ] && wait_after_failures
TOKEN=$(/opt/openbot-ci/github-token.sh)
T_START=$(date +%s.%2N)

VM_MEMORY_MB=$MEMORY_MB
BIG_LABEL=""
if [ "$SLOT" -le "${BIG_SLOTS:-0}" ]; then
  VM_MEMORY_MB=$BIG_MEMORY_MB
  BIG_LABEL=openbot-ci-big
fi
if [ -n "$BIG_LABEL" ]; then
  labels=$(jq -nc --arg label "$BIG_LABEL" '[$label]')
else
  labels=$(printf '%s\n' "$LABEL" ${EXTRA_LABELS:-} | jq -R . | jq -sc .)
fi
request=$(jq -nc --arg name "$NAME" --argjson labels "$labels" --argjson group "$RUNNER_GROUP_ID" \
  '{name: $name, runner_group_id: $group, labels: $labels, work_folder: "../work"}')
response=$(api -X POST "https://api.github.com/orgs/$ORG/actions/runners/generate-jitconfig" -d "$request")
RUNNER_ID=$(jq -r '.runner.id' <<< "$response")
JIT=$(jq -r '.encoded_jit_config' <<< "$response")
T_JIT=$(date +%s.%2N)

BASE=$(readlink -f "$STATE/images/base.qcow2")
rm -f "$OVERLAY" "$RESULT_FILE"
qemu-img create -q -f qcow2 -b "$BASE" -F qcow2 "$OVERLAY"
( umask 077; printf 'IP=%s.%d\nGATEWAY=%s\nDNS=%s\nJIT=%s\n' "${GATEWAY%.*}" "$((10 + SLOT))" "$GATEWAY" "$DNS" "$JIT" > "$ENVFILE" )
truncate -s 16K "$ENVFILE"
T_QEMU=$(date +%s.%2N)

timeout "$JOB_TIMEOUT" qemu-system-x86_64 -name "$NAME" -machine q35,accel=kvm -cpu host \
  -smp "$VCPUS" -m "$VM_MEMORY_MB" -no-reboot \
  -drive "file=$OVERLAY,if=virtio,cache=unsafe,discard=unmap" \
  -netdev "tap,id=n0,ifname=ocitap$SLOT,script=no,downscript=no" \
  -device "virtio-net-pci,netdev=n0,mac=52:54:00:88:00:$(printf %02x "$SLOT")" \
  -device virtio-balloon-pci,free-page-reporting=on \
  -drive "file=$ENVFILE,if=virtio,format=raw,readonly=on" \
  -display none -monitor none -serial "file:$VMS/slot$SLOT.console.log" -serial "file:$RESULT_FILE" &
VM_PID=$!
sleep 1
QEMU_PID=$(pgrep -P "$VM_PID" || true)
STARTED=$SECONDS
PEAK_KB=0
CPU_TICKS=0
while kill -0 "$VM_PID" 2>/dev/null; do
  if [ -n "$QEMU_PID" ]; then
    PEAK_KB=$(awk '/^VmHWM/ {print $2}' "/proc/$QEMU_PID/status" 2>/dev/null || echo "$PEAK_KB")
    CPU_TICKS=$(awk '{print $14 + $15}' "/proc/$QEMU_PID/stat" 2>/dev/null || echo "$CPU_TICKS")
  fi
  sleep 10 &
  wait -n "$VM_PID" $! || true
  kill $! 2>/dev/null || true
done
wait "$VM_PID" || true
T_END=$(date +%s.%2N)
RESULT=$(tr -d '\0\r' 2>/dev/null < "$RESULT_FILE" || true)
case "$RESULT" in
  *OPENBOT_CI_JOB_RAN*) VM_RAN=1 ;;
  *OPENBOT_CI_NO_JOB*) ;;
  *) [ $((SECONDS - STARTED)) -ge "$MIN_VM_SECONDS" ] && VM_RAN=1 ;;
esac
log_stages() {
  local guest
  guest=$(sed -n 's/^OPENBOT_CI_STAGES //p' <<< "$RESULT" | tail -1)
  awk -v guest="start=$T_QEMU $guest" -v host="$T_START $T_JIT $T_QEMU $T_END" -v name="$NAME" '
    function d(a, b) { return (a in g && b in g) ? sprintf("%.1fs", g[b] - g[a]) : "-" }
    BEGIN {
      split(host, h, " ")
      n = split(guest, kv, " ")
      for (i = 1; i <= n; i++) { split(kv[i], p, "="); g[p[1] (i == 1 ? "_host" : "")] = p[2] }
      g["vm_end"] = h[4]
      printf "vm stages: runner=%s jit=%.1fs disk=%.1fs boot=%s kernel=%s net=%s listen=%s wait_job=%s job=%s shutdown=%s\n",
        name, h[2] - h[1], h[3] - h[2], d("start_host", "start"), ("booted" in g ? g["booted"] "s" : "-"),
        d("start", "net"), d("runner", "listen"), d("runner", "job"), d("job", "end"), d("end", "vm_end")
    }'
  sed -n 's/^OPENBOT_CI_RUNNER_OUT /runner output: /p' <<< "$RESULT"
}
log_stages
echo "vm stats: runner=$NAME lifetime=$((SECONDS - STARTED))s cpu=$((CPU_TICKS / $(getconf CLK_TCK)))s peak_rss=$((PEAK_KB / 1024))MB"
