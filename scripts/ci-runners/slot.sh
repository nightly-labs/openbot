#!/bin/bash
set -euo pipefail
source /etc/openbot-ci/config
SLOT=$1
VMS="$STATE/vms"
OVERLAY="$VMS/slot$SLOT.qcow2"
ENVFILE="$VMS/slot$SLOT.env"
NAME="openbot-ci-$SLOT-$(date -u +%Y%m%d%H%M%S)"
TOKEN=$(cat /etc/openbot-ci/github-token)
mkdir -p "$VMS"

api() {
  curl -fsS -H "Authorization: Bearer $TOKEN" -H "Accept: application/vnd.github+json" \
    -H "X-GitHub-Api-Version: 2022-11-28" "$@"
}

RUNNER_ID=""
cleanup() {
  rm -f "$OVERLAY" "$ENVFILE"
  [ -n "$RUNNER_ID" ] && api -X DELETE "https://api.github.com/orgs/$ORG/actions/runners/$RUNNER_ID" >/dev/null 2>&1 || true
}
trap cleanup EXIT
trap 'exit 143' TERM INT

request=$(jq -nc --arg name "$NAME" --arg label "$LABEL" --argjson group "$RUNNER_GROUP_ID" \
  '{name: $name, runner_group_id: $group, labels: [$label], work_folder: "_work"}')
response=$(api -X POST "https://api.github.com/orgs/$ORG/actions/runners/generate-jitconfig" -d "$request")
RUNNER_ID=$(jq -r '.runner.id' <<< "$response")
JIT=$(jq -r '.encoded_jit_config' <<< "$response")

BASE=$(readlink -f "$STATE/images/base.qcow2")
rm -f "$OVERLAY"
qemu-img create -q -f qcow2 -b "$BASE" -F qcow2 "$OVERLAY"
( umask 077; printf 'IP=10.88.0.%d\nGATEWAY=%s\nDNS=%s\nJIT=%s\n' "$((10 + SLOT))" "$GATEWAY" "$DNS" "$JIT" > "$ENVFILE" )
truncate -s 16K "$ENVFILE"

timeout "$JOB_TIMEOUT" qemu-system-x86_64 -name "$NAME" -machine q35,accel=kvm -cpu host \
  -smp "$VCPUS" -m "$MEMORY_MB" -no-reboot \
  -drive "file=$OVERLAY,if=virtio,cache=unsafe,discard=unmap" \
  -netdev "tap,id=n0,ifname=ocitap$SLOT,script=no,downscript=no" \
  -device "virtio-net-pci,netdev=n0,mac=52:54:00:88:00:$(printf %02x "$SLOT")" \
  -device virtio-balloon-pci,free-page-reporting=on \
  -drive "file=$ENVFILE,if=virtio,format=raw,readonly=on" \
  -display none -monitor none -serial "file:$VMS/slot$SLOT.console.log" &
wait $!
