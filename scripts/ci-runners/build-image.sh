#!/bin/bash
set -euo pipefail
source /etc/openbot-ci/config
IMAGES="$STATE/images"
WORK=$(mktemp -d "$STATE/build.XXXXXX")
trap 'rm -rf "$WORK"' EXIT
mkdir -p "$IMAGES"

CLOUD=https://cloud-images.ubuntu.com/noble/current
curl -fsSL --retry 6 -o "$WORK/SHA256SUMS" "$CLOUD/SHA256SUMS"
curl -fsSL --retry 6 -o "$WORK/cloud.img" "$CLOUD/noble-server-cloudimg-amd64.img"
expected=$(awk '$2 == "*noble-server-cloudimg-amd64.img" {print $1}' "$WORK/SHA256SUMS")
echo "$expected  $WORK/cloud.img" | sha256sum -c -

release=$(curl -fsSL --retry 6 -H @<(printf "Authorization: Bearer %s\n" "$(/opt/openbot-ci/github-token.sh)") \
  https://api.github.com/repos/actions/runner/releases/latest)
RUNNER_VERSION=$(jq -r '.tag_name' <<< "$release" | sed 's/^v//')
RUNNER_SHA256=$(jq -r '.body' <<< "$release" | sed -n 's/.*<!-- BEGIN SHA linux-x64 -->\([0-9a-f]\{64\}\)<!-- END SHA linux-x64 -->.*/\1/p')
[ ${#RUNNER_SHA256} -eq 64 ] || { echo "No runner checksum for $RUNNER_VERSION" >&2; exit 1; }

NAME="base-$(date -u +%Y%m%dT%H%M%SZ).qcow2"
qemu-img convert -O qcow2 "$WORK/cloud.img" "$WORK/$NAME"
qemu-img resize "$WORK/$NAME" "${DISK_GB}G"

BOOT_B64=$(base64 -w0 /opt/openbot-ci/guest-boot.sh)
PROVISION_B64=$(base64 -w0 /opt/openbot-ci/provision-image.sh)
GUARD_B64=$(base64 -w0 /opt/openbot-ci/job-guard.sh)
cat > "$WORK/user-data" <<EOF
#cloud-config
apt:
  primary:
    - arches: [default]
      uri: ${APT_MIRROR:-http://mirror.hetzner.com/ubuntu/packages}
  security:
    - arches: [default]
      uri: ${APT_SECURITY_MIRROR:-http://mirror.hetzner.com/ubuntu/security}
write_files:
  - path: /usr/local/sbin/openbot-ci-boot
    permissions: "0755"
    encoding: b64
    content: $BOOT_B64
  - path: /usr/local/sbin/openbot-ci-job-guard.sh
    permissions: "0755"
    encoding: b64
    content: $GUARD_B64
  - path: /root/openbot-ci-provision
    permissions: "0755"
    encoding: b64
    content: $PROVISION_B64
  - path: /etc/systemd/system/openbot-ci-runner.service
    content: |
      [Unit]
      Description=OpenBot CI ephemeral runner
      Requires=dev-vdb.device
      After=dev-vdb.device
      [Service]
      Type=oneshot
      ExecStart=/usr/local/sbin/openbot-ci-boot
      [Install]
      WantedBy=multi-user.target
  - path: /etc/sudoers.d/runner
    permissions: "0440"
    content: "runner ALL=(ALL) NOPASSWD:ALL\n"
runcmd:
  - [bash, -euxc, '/root/openbot-ci-provision $RUNNER_VERSION $RUNNER_SHA256 && rm /root/openbot-ci-provision && echo OPENBOT_CI_IMAGE_READY > /dev/ttyS0']
power_state:
  mode: poweroff
  condition: true
EOF
printf 'instance-id: build-%s\nlocal-hostname: openbot-ci-build\n' "$(date +%s)" > "$WORK/meta-data"
cat > "$WORK/network-config" <<EOF
version: 2
ethernets:
  build:
    match:
      macaddress: "52:54:00:88:00:fa"
    addresses: [${GATEWAY%.*}.250/24]
    routes:
      - to: default
        via: $GATEWAY
    nameservers:
      addresses: [$(echo $DNS | sed 's/ /, /g')]
EOF
cloud-localds --network-config="$WORK/network-config" "$WORK/seed.iso" "$WORK/user-data" "$WORK/meta-data"

timeout 30m qemu-system-x86_64 -machine q35,accel=kvm -cpu host -smp 8 -m 8192 \
  -drive "file=$WORK/$NAME,if=virtio,cache=unsafe" \
  -drive "file=$WORK/seed.iso,if=virtio,format=raw,readonly=on" \
  -netdev tap,id=n0,ifname=ocitap0,script=no,downscript=no -device virtio-net-pci,netdev=n0,mac=52:54:00:88:00:fa \
  -serial "file:$WORK/console.log" -monitor none -display none || true

if ! grep -q OPENBOT_CI_IMAGE_READY "$WORK/console.log"; then
  cp "$WORK/console.log" "$STATE/last-failed-build.console.log"
  tail -50 "$WORK/console.log"
  exit 1
fi
qemu-img convert -O qcow2 "$WORK/$NAME" "$IMAGES/$NAME"
chmod 0444 "$IMAGES/$NAME"
ln -sfn "$IMAGES/$NAME" "$IMAGES/base.qcow2.new" && mv -T "$IMAGES/base.qcow2.new" "$IMAGES/base.qcow2"

in_use=$(for o in "$STATE"/vms/*.qcow2; do
  if [ -e "$o" ]; then qemu-img info -U --output=json "$o" | jq -r '."full-backing-filename" // empty'; fi
done | sort -u)
ls -1t "$IMAGES"/base-*.qcow2 | tail -n +3 | while read -r old; do
  grep -qxF "$old" <<< "$in_use" || rm -f "$old"
done
echo "Built $IMAGES/$NAME"
