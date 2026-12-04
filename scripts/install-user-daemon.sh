#!/bin/bash
set -euo pipefail

SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd)
BINARY=""
ENABLE_LINGER=0

fail() {
  echo "$*" >&2
  exit 1
}

usage() {
  cat <<'EOF'
Installs OpenBot as a per-user systemd daemon on any Linux distribution, sharing
your existing ~/.config/OpenBot data and desktop keyring.

Usage:
  ./scripts/install-user-daemon.sh [--binary <path-to-AppImage-or-openbot>] [--linger]
EOF
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    --binary)
      [ "$#" -ge 2 ] || fail "Provide a path after --binary."
      BINARY=$2
      shift 2
      ;;
    --linger)
      ENABLE_LINGER=1
      shift
      ;;
    -h | --help)
      usage
      exit 0
      ;;
    *)
      fail "Unknown option: $1"
      ;;
  esac
done

[ "$(uname -s)" = Linux ] || fail "This installer is for Linux."
[ "$(id -u)" -ne 0 ] || fail "Run this as your regular desktop user, not root."
command -v systemctl >/dev/null 2>&1 || fail "systemd is required."
command -v xvfb-run >/dev/null 2>&1 || fail "xvfb-run is required (install xorg-server-xvfb on Arch/Omarchy or xvfb on Ubuntu/Debian/Fedora)."

if [ -z "$BINARY" ]; then
  BINARY=$(ls -1t "$HOME"/Applications/OpenBot-*.AppImage 2>/dev/null | head -n 1 || true)
fi
[ -n "$BINARY" ] && [ -x "$BINARY" ] || fail "Could not find an executable OpenBot binary. Pass --binary <path>."

install -d -m 0755 "$HOME/.local/libexec" "$HOME/.local/bin" "$HOME/.config/systemd/user"
install -d -m 0700 "$HOME/.config/openbot-user-daemon"
printf '%s
' "$(readlink -f "$BINARY")" >"$HOME/.config/openbot-user-daemon/binary"

install -m 0755 "$SCRIPT_DIR/hosting/openbot-user-daemon" "$HOME/.local/libexec/openbot-user-daemon"
install -m 0755 "$SCRIPT_DIR/hosting/openbot-user-cli" "$HOME/.local/bin/openbot-daemon"
install -m 0644 "$SCRIPT_DIR/hosting/openbot-user.service" "$HOME/.config/systemd/user/openbot.service"

systemctl --user daemon-reload
systemctl --user enable openbot.service
if [ "$ENABLE_LINGER" -eq 1 ] && command -v loginctl >/dev/null 2>&1; then
  loginctl enable-linger "$USER" || true
fi

echo "Installed OpenBot user daemon for $USER using $BINARY."
echo "Close the desktop OpenBot window first, then run: openbot-daemon start"
