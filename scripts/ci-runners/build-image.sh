#!/bin/bash
set -euo pipefail
source /etc/openbot-ci/config
IMAGES="$STATE/images"
WORK=$(mktemp -d "$STATE/build.XXXXXX")
trap 'rm -rf "$WORK"' EXIT
mkdir -p "$IMAGES"

CLOUD=https://cloud-images.ubuntu.com/noble/current
curl -fsSL -o "$WORK/SHA256SUMS" "$CLOUD/SHA256SUMS"
curl -fsSL -o "$WORK/cloud.img" "$CLOUD/noble-server-cloudimg-amd64.img"
expected=$(awk '$2 == "*noble-server-cloudimg-amd64.img" {print $1}' "$WORK/SHA256SUMS")
echo "$expected  $WORK/cloud.img" | sha256sum -c -

release=$(curl -fsSL https://api.github.com/repos/actions/runner/releases/latest)
RUNNER_VERSION=$(jq -r '.tag_name' <<< "$release" | sed 's/^v//')
RUNNER_SHA256=$(jq -r '.body' <<< "$release" | sed -n 's/.*<!-- BEGIN SHA linux-x64 -->\([0-9a-f]\{64\}\)<!-- END SHA linux-x64 -->.*/\1/p')
[ ${#RUNNER_SHA256} -eq 64 ] || { echo "No runner checksum for $RUNNER_VERSION" >&2; exit 1; }

NAME="base-$(date -u +%Y%m%dT%H%M%SZ).qcow2"
qemu-img convert -O qcow2 "$WORK/cloud.img" "$WORK/$NAME"
qemu-img resize "$WORK/$NAME" "${DISK_GB}G"

BOOT_B64=$(base64 -w0 /opt/openbot-ci/guest-boot.sh)
cat > "$WORK/user-data" <<EOF
#cloud-config
apt:
  primary:
    - arches: [default]
      uri: http://mirror.hetzner.com/ubuntu/packages
  security:
    - arches: [default]
      uri: http://mirror.hetzner.com/ubuntu/security
package_update: true
package_upgrade: true
packages:
  - build-essential
  - git
  - git-lfs
  - curl
  - wget
  - jq
  - zip
  - unzip
  - xz-utils
  - zstd
  - python3
  - python3-pip
  - python-is-python3
  - openssh-client
  - openssl
  - sqlite3
  - ffmpeg
  - xvfb
  - xauth
  - xdotool
  - dbus
  - dbus-x11
  - gnome-keyring
  - libsecret-1-0
  - fonts-liberation
  - fonts-dejavu-core
  - fonts-noto-color-emoji
  - rsync
  - file
  - lsof
  - psmisc
  - netcat-openbsd
  - libnss3
  - libnspr4
  - libatk1.0-0t64
  - libatk-bridge2.0-0t64
  - libcups2t64
  - libdrm2
  - libgbm1
  - libgtk-3-0t64
  - libxss1
  - libasound2t64
  - libxkbcommon0
  - libxcomposite1
  - libxdamage1
  - libxrandr2
  - libxfixes3
  - libxtst6
  - libx11-xcb1
  - libxshmfence1
  - libnotify4
  - libgl1
  - libegl1
write_files:
  - path: /usr/local/sbin/openbot-ci-boot
    permissions: "0755"
    encoding: b64
    content: $BOOT_B64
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
  - [bash, -euxc, 'useradd -m -s /bin/bash runner']
  - [bash, -euxc, 'curl -fsSL -o /tmp/runner.tgz https://github.com/actions/runner/releases/download/v$RUNNER_VERSION/actions-runner-linux-x64-$RUNNER_VERSION.tar.gz && echo "$RUNNER_SHA256  /tmp/runner.tgz" | sha256sum -c - && mkdir -p /home/runner/actions-runner && tar xzf /tmp/runner.tgz -C /home/runner/actions-runner && rm /tmp/runner.tgz']
  - [bash, -euxc, '/home/runner/actions-runner/bin/installdependencies.sh']
  - [bash, -euxc, 'printf "ImageOS=ubuntu24\nLANG=C.UTF-8\n" > /home/runner/actions-runner/.env && chown -R runner:runner /home/runner']
  - [bash, -euxc, 'apt-get purge -y snapd unattended-upgrades needrestart || true; apt-get autoremove -y; apt-get clean']
  - [bash, -euxc, 'systemctl disable apt-daily.timer apt-daily-upgrade.timer man-db.timer motd-news.timer systemd-resolved systemd-networkd || true; systemctl mask systemd-networkd-wait-online.service']
  - [bash, -euxc, 'rm -f /etc/netplan/*.yaml /etc/resolv.conf && touch /etc/resolv.conf']
  - [bash, -euxc, 'systemctl enable openbot-ci-runner.service && touch /etc/cloud/cloud-init.disabled']
  - [bash, -euxc, 'echo OPENBOT_CI_IMAGE_READY > /dev/ttyS0']
power_state:
  mode: poweroff
  condition: true
EOF
printf 'instance-id: build-%s\nlocal-hostname: openbot-ci-build\n' "$(date +%s)" > "$WORK/meta-data"
cloud-localds "$WORK/seed.iso" "$WORK/user-data" "$WORK/meta-data"

timeout 30m qemu-system-x86_64 -machine q35,accel=kvm -cpu host -smp 8 -m 8192 \
  -drive "file=$WORK/$NAME,if=virtio,cache=unsafe" \
  -drive "file=$WORK/seed.iso,if=virtio,format=raw,readonly=on" \
  -netdev user,id=n0 -device virtio-net-pci,netdev=n0 \
  -serial "file:$WORK/console.log" -monitor none -display none

grep -q OPENBOT_CI_IMAGE_READY "$WORK/console.log" || { tail -50 "$WORK/console.log"; exit 1; }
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
