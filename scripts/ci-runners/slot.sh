#!/bin/bash
set -euo pipefail
source /etc/openbot-ci/config
[ "${PREBOOT:-0}" = 1 ] && exec /opt/openbot-ci/preboot-slot.sh "$@"
source /opt/openbot-ci/slot-lib.sh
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
mkdir -p "$VMS"
FAILURES_FILE="$VMS/slot$SLOT.failures"
FAILURES=$(cat "$FAILURES_FILE" 2>/dev/null || echo 0)
VM_RAN=0

record_result() {
  if [ "$1" -eq 0 ] && [ "$VM_RAN" -eq 1 ]; then
    rm -f "$FAILURES_FILE"
  elif [ "$1" -ne 143 ] && [ "$1" -ne 64 ]; then
    echo $((FAILURES + 1)) > "$FAILURES_FILE"
  fi
}

cleanup() {
  local status=$?
  rm -f "$OVERLAY" "$ENVFILE" "$RESULT_FILE"
  delete_runner "$VM_RAN"
  record_result "$status"
}
trap cleanup EXIT
trap 'exit 143' TERM INT

[ "$FAILURES" -gt 0 ] && wait_after_failures
T_START=$(date +%s.%2N)
slot_size
register_runner "$NAME"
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
STARTED=$SECONDS
watch_vm "$VM_PID"
T_END=$(date +%s.%2N)
RESULT=$(tr -d '\0\r' 2>/dev/null < "$RESULT_FILE" || true)
VM_RAN=$(vm_ran "$RESULT" $((SECONDS - STARTED)))
log_vm "$NAME" "$RESULT" "$T_START" "$T_JIT" "$T_QEMU" "$T_END" $((SECONDS - STARTED))
