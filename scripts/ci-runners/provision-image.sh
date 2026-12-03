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

curl -fsSL --retry 6 https://dl.google.com/linux/linux_signing_key.pub | gpg --dearmor -o /usr/share/keyrings/google-chrome.gpg
echo "deb [arch=amd64 signed-by=/usr/share/keyrings/google-chrome.gpg] https://dl.google.com/linux/chrome/deb/ stable main" \
  > /etc/apt/sources.list.d/google-chrome.list
curl -fsSL --retry 6 https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /usr/share/keyrings/docker.gpg
echo "deb [arch=amd64 signed-by=/usr/share/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu noble stable" \
  > /etc/apt/sources.list.d/docker.list
apt-get update
apt-get install -y google-chrome-stable docker-ce-cli docker-compose-plugin

useradd -m -s /bin/bash runner
curl -fsSL --retry 6 -o /tmp/runner.tgz \
  "https://github.com/actions/runner/releases/download/v$RUNNER_VERSION/actions-runner-linux-x64-$RUNNER_VERSION.tar.gz"
echo "$RUNNER_SHA256  /tmp/runner.tgz" | sha256sum -c -
mkdir -p /home/runner/actions-runner
tar xzf /tmp/runner.tgz -C /home/runner/actions-runner
rm /tmp/runner.tgz
/home/runner/actions-runner/bin/installdependencies.sh
TOOLS=/opt/hostedtoolcache
ARCHIVES=/opt/actionarchivecache
printf 'ImageOS=ubuntu24\nLANG=C.UTF-8\nACTIONS_RUNNER_HOOK_JOB_STARTED=/usr/local/sbin/openbot-ci-job-guard.sh\nAGENT_TOOLSDIRECTORY=%s\nRUNNER_TOOL_CACHE=%s\nACTIONS_RUNNER_ACTION_ARCHIVE_CACHE=%s\n' \
  "$TOOLS" "$TOOLS" "$ARCHIVES" > /home/runner/actions-runner/.env

WARM=/home/runner/work/openbot/openbot
mkdir -p "$(dirname "$WARM")"
git clone --depth 1 https://github.com/nightly-labs/openbot "$WARM"
NODE_MAJOR=$(tr -dc '0-9' < "$WARM/.nvmrc")
BUN_VERSION=$(sed -n 's/^ *bun-version: *//p' "$WARM/.github/actions/setup-bun/action.yml")

grep -rhoE 'uses: [A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+(/[A-Za-z0-9_./-]+)?@[0-9a-f]{40}' "$WARM/.github" \
  | sed -E 's#^uses: ([^/]+)/([^/@]+)[^@]*@([0-9a-f]{40})$#\1 \2 \3#' | sort -u > /tmp/actions.txt
while read -r owner repo sha; do
  mkdir -p "$ARCHIVES/${owner}_${repo}"
  curl -fsSL --retry 6 -o "$ARCHIVES/${owner}_${repo}/$sha.tar.gz" "https://codeload.github.com/$owner/$repo/tar.gz/$sha"
done < /tmp/actions.txt
rm /tmp/actions.txt

NODE_DIST="https://nodejs.org/dist/latest-v$NODE_MAJOR.x"
curl -fsSL --retry 6 -o /tmp/node-sums.txt "$NODE_DIST/SHASUMS256.txt"
NODE_FILE=$(awk '$2 ~ /^node-v[0-9.]+-linux-x64\.tar\.xz$/ {print $2}' /tmp/node-sums.txt)
NODE_VERSION=$(sed -E 's/^node-v([0-9.]+)-linux-x64\.tar\.xz$/\1/' <<< "$NODE_FILE")
curl -fsSL --retry 6 -o "/tmp/$NODE_FILE" "$NODE_DIST/$NODE_FILE"
(cd /tmp && grep " $NODE_FILE\$" node-sums.txt | sha256sum -c -)
mkdir -p "$TOOLS/node/$NODE_VERSION/x64"
tar xJf "/tmp/$NODE_FILE" -C "$TOOLS/node/$NODE_VERSION/x64" --strip-components=1
touch "$TOOLS/node/$NODE_VERSION/x64.complete"
rm /tmp/node-sums.txt "/tmp/$NODE_FILE"

BUN_DIST="https://github.com/oven-sh/bun/releases/download/bun-v$BUN_VERSION"
curl -fsSL --retry 6 -o /tmp/bun-linux-x64.zip "$BUN_DIST/bun-linux-x64.zip"
curl -fsSL --retry 6 -o /tmp/bun-sums.txt "$BUN_DIST/SHASUMS256.txt"
(cd /tmp && grep " bun-linux-x64.zip\$" bun-sums.txt | sha256sum -c -)
unzip -q -o /tmp/bun-linux-x64.zip -d /tmp/bun
install -D -m 755 /tmp/bun/bun-linux-x64/bun /home/runner/.bun/bin/bun
rm -rf /tmp/bun /tmp/bun-linux-x64.zip /tmp/bun-sums.txt

chown -R runner:runner /home/runner "$TOOLS" "$WARM"
runuser -u runner -- env HOME=/home/runner \
  PATH="$TOOLS/node/$NODE_VERSION/x64/bin:/home/runner/.bun/bin:$PATH" \
  bash -euxc "cd $WARM && bun install --frozen-lockfile && git clean -ffdxq"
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
docker compose version
test -x /home/runner/.bun/bin/bun
test -d /home/runner/.bun/install/cache
test "$(runuser -u runner -- git -C /home/runner/work/openbot/openbot config --get remote.origin.url)" = https://github.com/nightly-labs/openbot
ls /opt/hostedtoolcache/node/*/x64.complete
ls /opt/actionarchivecache/actions_checkout/*.tar.gz
for tool in git jq xvfb-run xdotool sqlite3 ffmpeg python3 zip; do command -v "$tool"; done
