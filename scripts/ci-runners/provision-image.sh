#!/bin/bash
set -euxo pipefail
RUNNER_VERSION=$1
RUNNER_SHA256=$2
export DEBIAN_FRONTEND=noninteractive

apt-get update
apt-get upgrade -y
apt-get install -y \
  build-essential git git-lfs curl wget jq zip unzip xz-utils zstd \
  python3 python3-pip python-is-python3 openssh-client openssl sqlite3 ffmpeg \
  xvfb xauth xdotool dbus dbus-x11 gnome-keyring libsecret-1-0 \
  fonts-liberation fonts-dejavu-core fonts-noto-color-emoji \
  rsync file lsof psmisc netcat-openbsd \
  libnss3 libnspr4 libatk1.0-0t64 libatk-bridge2.0-0t64 libcups2t64 libdrm2 libgbm1 \
  libgtk-3-0t64 libxss1 libasound2t64 libxkbcommon0 libxcomposite1 libxdamage1 libxrandr2 \
  libxfixes3 libxtst6 libx11-xcb1 libxshmfence1 libnotify4 libgl1 libegl1

curl -fsSL https://dl.google.com/linux/linux_signing_key.pub | gpg --dearmor -o /usr/share/keyrings/google-chrome.gpg
echo "deb [arch=amd64 signed-by=/usr/share/keyrings/google-chrome.gpg] https://dl.google.com/linux/chrome/deb/ stable main" \
  > /etc/apt/sources.list.d/google-chrome.list
apt-get update
apt-get install -y google-chrome-stable

useradd -m -s /bin/bash runner
curl -fsSL -o /tmp/runner.tgz \
  "https://github.com/actions/runner/releases/download/v$RUNNER_VERSION/actions-runner-linux-x64-$RUNNER_VERSION.tar.gz"
echo "$RUNNER_SHA256  /tmp/runner.tgz" | sha256sum -c -
mkdir -p /home/runner/actions-runner
tar xzf /tmp/runner.tgz -C /home/runner/actions-runner
rm /tmp/runner.tgz
/home/runner/actions-runner/bin/installdependencies.sh
printf 'ImageOS=ubuntu24\nLANG=C.UTF-8\nACTIONS_RUNNER_HOOK_JOB_STARTED=/usr/local/sbin/openbot-ci-job-guard.sh\n' \
  > /home/runner/actions-runner/.env
chown -R runner:runner /home/runner

apt-get purge -y snapd unattended-upgrades needrestart || true
apt-get autoremove -y
apt-get clean
systemctl disable apt-daily.timer apt-daily-upgrade.timer man-db.timer motd-news.timer \
  systemd-resolved systemd-networkd || true
systemctl mask systemd-networkd-wait-online.service
rm -f /etc/netplan/*.yaml /etc/resolv.conf
touch /etc/resolv.conf
systemctl enable openbot-ci-runner.service
touch /etc/cloud/cloud-init.disabled

test -x /home/runner/actions-runner/bin/Runner.Listener
test -x /usr/local/sbin/openbot-ci-boot
test -x /usr/local/sbin/openbot-ci-job-guard.sh
test -x /opt/google/chrome/chrome
for tool in git jq xvfb-run xdotool sqlite3 ffmpeg python3 zip; do command -v "$tool"; done
