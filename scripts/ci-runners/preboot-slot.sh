#!/bin/bash
set -euo pipefail
source /etc/openbot-ci/config
SLOT=$1
if [ "$SLOT" -gt "$SLOTS" ]; then
  echo "Slot $SLOT is above SLOTS=$SLOTS" >&2
  exit 64
fi
VMS="$STATE/vms"
mkdir -p "$VMS"
FAILURES_FILE="$VMS/slot$SLOT.failures"
FAILURES=$(cat "$FAILURES_FILE" 2>/dev/null || echo 0)
MIN_VM_SECONDS=20
MAX_BACKOFF_SECONDS=300
READY_SECONDS=300
VM_MEMORY_MB=$MEMORY_MB
LABELS=$(printf '%s\n' "$LABEL" ${EXTRA_LABELS:-} | jq -R . | jq -sc .)
if [ "$SLOT" -le "${BIG_SLOTS:-0}" ]; then
  VM_MEMORY_MB=$BIG_MEMORY_MB
  LABELS='["openbot-ci-big"]'
fi
TOKEN=""
RUNNER_ID=""
T_LAST_END=""
declare -A PID BASE T_QEMU

api() {
  curl -fsS -H @<(printf 'Authorization: Bearer %s\n' "$TOKEN") -H "Accept: application/vnd.github+json" \
    -H "X-GitHub-Api-Version: 2022-11-28" "$@"
}

delete_runner() {
  [ -n "$RUNNER_ID" ] || return 0
  local code
  TOKEN=$(/opt/openbot-ci/github-token.sh 2>/dev/null || echo "$TOKEN")
  code=$(api -o /dev/null -w '%{http_code}' -X DELETE "https://api.github.com/orgs/$ORG/actions/runners/$RUNNER_ID" 2>/dev/null || true)
  echo "runner delete: ran=$1 http=${code:-none}"
  RUNNER_ID=""
}

stop_lane() {
  local lane=$1
  [ -n "${PID[$lane]:-}" ] && kill "${PID[$lane]}" 2>/dev/null || true
  [ -n "${BASE[$lane]:-}" ] && rm -f "${BASE[$lane]}".{qcow2,env,result,ready,jit.in,jit.out}
  PID[$lane]=""
}

cleanup() {
  local status=$?
  stop_lane 0
  stop_lane 1
  delete_runner 0
  if [ "$status" -ne 143 ] && [ "$status" -ne 64 ]; then
    echo $((FAILURES + 1)) > "$FAILURES_FILE"
  fi
}
trap cleanup EXIT
trap 'exit 143' TERM INT

backoff() {
  local steps=$((FAILURES > 6 ? 6 : FAILURES))
  local delay=$((10 << (steps - 1)))
  [ "$delay" -gt "$MAX_BACKOFF_SECONDS" ] && delay=$MAX_BACKOFF_SECONDS
  echo "Slot $SLOT waits ${delay}s after $FAILURES failed starts: $1"
  sleep "$delay" &
  wait $!
}

fail() {
  FAILURES=$((FAILURES + 1))
  echo "$FAILURES" > "$FAILURES_FILE"
  backoff "$1"
}

prepare() {
  local lane=$1
  local base="$VMS/slot$SLOT.lane$lane"
  stop_lane "$lane"
  BASE[$lane]=$base
  qemu-img create -q -f qcow2 -b "$(readlink -f "$STATE/images/base.qcow2")" -F qcow2 "$base.qcow2"
  (
    umask 077
    printf 'IP=%s.%d\nGATEWAY=%s\nDNS=%s\nJIT=none\n' "${GATEWAY%.*}" "$((10 + SLOT + 128 * lane))" "$GATEWAY" "$DNS" > "$base.env"
    mkfifo "$base.jit.in" "$base.jit.out"
  )
  truncate -s 16K "$base.env"
  T_QEMU[$lane]=$(date +%s.%2N)
  timeout "$JOB_TIMEOUT" qemu-system-x86_64 -name "$RUNNER_PREFIX-s$SLOT-lane$lane" -machine q35,accel=kvm -cpu host \
    -smp "$VCPUS" -m "$VM_MEMORY_MB" -no-reboot \
    -drive "file=$base.qcow2,if=virtio,cache=unsafe,discard=unmap" \
    -netdev "tap,id=n0,ifname=ocitap$((SLOT + 128 * lane)),script=no,downscript=no" \
    -device "virtio-net-pci,netdev=n0,mac=52:54:00:88:0$lane:$(printf %02x "$SLOT")" \
    -device virtio-balloon-pci,free-page-reporting=on \
    -drive "file=$base.env,if=virtio,format=raw,readonly=on" \
    -device virtio-serial-pci -chardev "pipe,id=jit,path=$base.jit" -device virtserialport,chardev=jit,name=org.openbot.jit \
    -display none -monitor none -serial "file:$VMS/slot$SLOT.console.log" -serial "file:$base.result" &
  PID[$lane]=$!
  ( read -r -t "$READY_SECONDS" line < "$base.jit.out" && [ "$line" = READY ] && : > "$base.ready" ) &
}

go() {
  local lane=$1
  local base=${BASE[$lane]}
  local deadline=$((SECONDS + READY_SECONDS))
  while [ ! -e "$base.ready" ]; do
    kill -0 "${PID[$lane]}" 2>/dev/null || return 1
    [ "$SECONDS" -lt "$deadline" ] || return 1
    sleep 0.2
  done
  T_START=$(date +%s.%2N)
  NAME="$RUNNER_PREFIX-s$SLOT-$(date -u +%Y%m%d%H%M%S)"
  TOKEN=$(/opt/openbot-ci/github-token.sh) || return 1
  local request response jit fd
  request=$(jq -nc --arg name "$NAME" --argjson labels "$LABELS" --argjson group "$RUNNER_GROUP_ID" \
    '{name: $name, runner_group_id: $group, labels: $labels, work_folder: "../work"}') || return 1
  response=$(api -X POST "https://api.github.com/orgs/$ORG/actions/runners/generate-jitconfig" -d "$request") || return 1
  RUNNER_ID=$(jq -er '.runner.id' <<< "$response") || return 1
  jit=$(jq -er '.encoded_jit_config' <<< "$response") || return 1
  T_JIT=$(date +%s.%2N)
  kill -0 "${PID[$lane]}" 2>/dev/null || return 1
  exec {fd}<>"$base.jit.in"
  printf '%s\n' "$jit" >&"$fd"
  exec {fd}>&-
}

finish() {
  local lane=$1
  local base=${BASE[$lane]}
  local pid=${PID[$lane]}
  local qemu_pid peak=0 ticks=0 started=$SECONDS
  qemu_pid=$(pgrep -P "$pid" || true)
  while kill -0 "$pid" 2>/dev/null; do
    if [ -n "$qemu_pid" ]; then
      peak=$(awk '/^VmHWM/ {print $2}' "/proc/$qemu_pid/status" 2>/dev/null || echo "$peak")
      ticks=$(awk '{print $14 + $15}' "/proc/$qemu_pid/stat" 2>/dev/null || echo "$ticks")
    fi
    sleep 10 &
    wait -n "$pid" $! || true
    kill $! 2>/dev/null || true
  done
  wait "$pid" || true
  local t_end result ran=0
  t_end=$(date +%s.%2N)
  result=$(tr -d '\0\r' 2>/dev/null < "$base.result" || true)
  case "$result" in
    *OPENBOT_CI_JOB_RAN*) ran=1 ;;
    *OPENBOT_CI_NO_JOB*) ;;
    *) [ $((SECONDS - started)) -ge "$MIN_VM_SECONDS" ] && ran=1 ;;
  esac
  local guest
  guest=$(sed -n 's/^OPENBOT_CI_STAGES //p' <<< "$result" | tail -1)
  awk -v guest="start=${T_QEMU[$lane]} $guest" -v host="$T_START $T_JIT $t_end ${T_LAST_END:-$T_START}" -v name="$NAME" '
    function d(a, b) { return (a in g && b in g) ? sprintf("%.1fs", g[b] - g[a]) : "-" }
    BEGIN {
      split(host, h, " ")
      n = split(guest, kv, " ")
      for (i = 1; i <= n; i++) { split(kv[i], p, "="); g[p[1] (i == 1 ? "_host" : "")] = p[2] }
      g["vm_end"] = h[3]
      printf "vm stages: runner=%s preboot=1 gap=%.1fs jit=%.1fs boot=%s kernel=%s net=%s listen=%s wait_job=%s job=%s shutdown=%s\n",
        name, h[1] - h[4], h[2] - h[1], d("start_host", "start"), ("booted" in g ? g["booted"] "s" : "-"),
        d("start", "net"), d("runner", "listen"), d("runner", "job"), d("job", "end"), d("end", "vm_end")
    }'
  sed -n 's/^OPENBOT_CI_RUNNER_OUT /runner output: /p' <<< "$result"
  echo "vm stats: runner=$NAME lifetime=$((SECONDS - started))s cpu=$((ticks / $(getconf CLK_TCK)))s peak_rss=$((peak / 1024))MB"
  T_LAST_END=$t_end
  delete_runner "$ran"
  stop_lane "$lane"
  if [ "$ran" -eq 1 ]; then
    FAILURES=0
    rm -f "$FAILURES_FILE"
  else
    fail "the VM ran no job"
  fi
}

[ "$FAILURES" -gt 0 ] && backoff "earlier failed starts"
lane=0
prepare "$lane"
while true; do
  source /etc/openbot-ci/config
  if [ "$SLOT" -gt "$SLOTS" ]; then
    echo "Slot $SLOT is above SLOTS=$SLOTS" >&2
    exit 64
  fi
  if ! go "$lane"; then
    stop_lane "$lane"
    delete_runner 0
    fail "the VM did not get ready, or the runner could not register"
    prepare "$lane"
    continue
  fi
  other=$((1 - lane))
  prepare "$other"
  finish "$lane"
  lane=$other
done
