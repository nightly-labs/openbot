#!/bin/bash
set -euo pipefail
export LC_ALL=C

HOME_DIR=/home/user
MOUNT=$HOME_DIR/pool-move-e2e-mount
RCLONE_RELEASE_TAG=v1.68.2

seed() {
  [ "$#" -eq 1 ] && [[ $1 =~ ^[0-9a-f]{64}$ ]] || {
    echo "usage: $0 seed <marker>" >&2
    exit 1
  }
  runuser -u user -- env MARKER="$1" RELEASE="$RCLONE_RELEASE_TAG" bash -s <<'EOF'
set -euo pipefail
cd "$HOME"
fusermount3 -u pool-move-e2e-mount 2>/dev/null || true
pkill -u "$(id -u)" -f pool-move-e2e-flush || true
while pgrep -u "$(id -u)" -f pool-move-e2e-flush >/dev/null; do sleep 0.2; done
rm -f pool-move-e2e-boot.log pool-move-e2e-flush.log
mkdir -p .local/bin pool-move-e2e-source pool-move-e2e-mount .cache/rclone-e2e .cache/pool-move-e2e-dropped
if [ ! -x .local/bin/rclone ]; then
  work=$(mktemp -d)
  curl -fsSL -o "$work/rclone.zip" "https://downloads.rclone.org/$RELEASE/rclone-$RELEASE-linux-amd64.zip"
  unzip -q -j "$work/rclone.zip" "*/rclone" -d "$work"
  install -m 0755 "$work/rclone" .local/bin/rclone
  rm -rf "$work"
fi
printf %s "$MARKER" >pool-move-e2e-source/remote.txt
printf %s "$MARKER" >.cache/rclone-e2e/kept.txt
printf %s "$MARKER" >.cache/pool-move-e2e-dropped/dropped.txt
printf %s "$MARKER" >/tmp/pool-move-e2e-tmp.txt
mkdir -p /tmp/pool-move-e2e-dir
printf %s "$MARKER" >/tmp/pool-move-e2e-dir/inner.txt
cat >.local/bin/pool-move-e2e-boot <<'BOOT'
#!/bin/sh
date +%s >>"$HOME/pool-move-e2e-boot.log"
"$HOME/.local/bin/rclone" mount ":local:$HOME/pool-move-e2e-source" "$HOME/pool-move-e2e-mount" \
  --vfs-cache-mode writes --cache-dir "$HOME/.cache/rclone-e2e" --daemon
setsid sh -c 'trap "echo flushed >>\"\$HOME/pool-move-e2e-flush.log\"; exit 0" TERM; while :; do sleep 1; done' \
  </dev/null >/dev/null 2>&1 &
BOOT
chmod 0755 .local/bin/pool-move-e2e-boot
{
  crontab -l 2>/dev/null | grep -v pool-move-e2e-boot || true
  echo "@reboot $HOME/.local/bin/pool-move-e2e-boot"
} | crontab -
.local/bin/pool-move-e2e-boot
EOF
  for _ in $(seq 30); do
    [ "$(findmnt -n -o FSTYPE -M "$MOUNT" 2>/dev/null)" = fuse.rclone ] && return 0
    sleep 1
  done
  echo "rclone did not mount $MOUNT." >&2
  exit 1
}

value() {
  local text
  text=$("$@" 2>/dev/null) || text=-
  printf '%s' "${text:--}"
}

probe() {
  echo "mount $(value findmnt -n -o FSTYPE -M "$MOUNT")"
  echo "remote $(value runuser -u user -- cat "$MOUNT/remote.txt")"
  echo "root-reads $(ls "$MOUNT" >/dev/null 2>&1 && echo yes || echo no)"
  echo "tmp $(value cat /tmp/pool-move-e2e-tmp.txt)"
  echo "tmp-dir $(value cat /tmp/pool-move-e2e-dir/inner.txt)"
  echo "cache-kept $(value cat "$HOME_DIR/.cache/rclone-e2e/kept.txt")"
  echo "cache-dropped $([ -e "$HOME_DIR/.cache/pool-move-e2e-dropped" ] && echo present || echo absent)"
  echo "flushed $(grep -c flushed "$HOME_DIR/pool-move-e2e-flush.log" 2>/dev/null || true)"
  echo "boots $(wc -l <"$HOME_DIR/pool-move-e2e-boot.log" 2>/dev/null || echo 0)"
  echo "crontab $(crontab -u user -l 2>/dev/null | grep -c '^@reboot .*pool-move-e2e-boot' || true)"
  echo "loop $(pgrep -u user -f pool-move-e2e-flush | wc -l)"
  local report=/var/lib/openbot-move-report
  [ -f "$report" ] || report=$report.checked
  echo "report $([ -f "$report" ] && tr '\n' ';' <"$report" || echo -)"
}

[ "$(id -u)" -eq 0 ] || {
  echo "Run this as root." >&2
  exit 1
}
command=${1:-}
shift || true
case $command in
  seed) seed "$@" ;;
  probe) probe ;;
  *)
    echo "usage: $0 seed <marker> | probe" >&2
    exit 1
    ;;
esac
