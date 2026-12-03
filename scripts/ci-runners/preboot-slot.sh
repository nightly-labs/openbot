#!/bin/bash
set -euo pipefail
source /etc/openbot-ci/config
source /opt/openbot-ci/slot-lib.sh
SLOT=$1
if [ "$SLOT" -gt "$SLOTS" ]; then
  echo "Slot $SLOT is above SLOTS=$SLOTS" >&2
  exit 64
fi
VMS="$STATE/vms"
mkdir -p "$VMS"
FAILURES_FILE="$VMS/slot$SLOT.failures"
FAILURES=$(cat "$FAILURES_FILE" 2>/dev/null || echo 0)
READY_SECONDS=300
CODE="/opt/openbot-ci/preboot-slot.sh /opt/openbot-ci/slot-lib.sh"
CODE_TIME=$(stat -c %Y $CODE | sort -n | tail -1)
T_LAST_END=""
declare -A PID BASE T_QEMU
slot_size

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

fail() {
  FAILURES=$((FAILURES + 1))
  echo "$FAILURES" > "$FAILURES_FILE"
  wait_after_failures "$1"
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
    -display none -monitor none -serial "file:$base.console.log" -serial "file:$base.result" &
  PID[$lane]=$!
  ( read -r -t "$READY_SECONDS" line < "$base.jit.out" && [ "$line" = READY ] && : > "$base.ready" ) &
}

go() {
  local lane=$1
  local base=${BASE[$lane]}
  local deadline=$((SECONDS + READY_SECONDS)) fd
  while [ ! -e "$base.ready" ]; do
    kill -0 "${PID[$lane]}" 2>/dev/null || return 1
    [ "$SECONDS" -lt "$deadline" ] || return 1
    sleep 0.2
  done
  T_START=$(date +%s.%2N)
  NAME="$RUNNER_PREFIX-s$SLOT-$(date -u +%Y%m%d%H%M%S)"
  register_runner "$NAME" || return 1
  T_JIT=$(date +%s.%2N)
  kill -0 "${PID[$lane]}" 2>/dev/null || return 1
  exec {fd}<>"$base.jit.in"
  printf '%s\n' "$JIT" >&"$fd"
  exec {fd}>&-
}

finish() {
  local lane=$1
  local base=${BASE[$lane]}
  local started=$SECONDS t_end result ran
  watch_vm "${PID[$lane]}"
  t_end=$(date +%s.%2N)
  result=$(tr -d '\0\r' 2>/dev/null < "$base.result" || true)
  ran=$(vm_ran "$result" $((SECONDS - started)))
  log_vm "$NAME" "$result" "$T_START" "$T_JIT" "${T_QEMU[$lane]}" "$t_end" $((SECONDS - started)) \
    "$(awk -v a="$T_START" -v b="${T_LAST_END:-$T_START}" 'BEGIN { printf "%.2f", a - b }')"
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

[ "$FAILURES" -gt 0 ] && wait_after_failures "earlier failed starts"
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
  if [ "$(stat -c %Y $CODE | sort -n | tail -1)" != "$CODE_TIME" ]; then
    echo "Slot $SLOT restarts to use the new scripts."
    exit 143
  fi
done
