#!/usr/bin/env bash
# Launch the local-only OpenBot fork without touching /opt/openbot or the
# currently running app. Uses an isolated user-data directory by default.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ELECTRON="$ROOT/node_modules/electron/dist/electron"

# Isolated data dir. To use a copy of the real profile instead, set
# OPENBOT_USER_DATA_DIR to a backed-up copy path before running this script.
USER_DATA_DIR="${OPENBOT_USER_DATA_DIR:-$ROOT/.local-only-user-data}"
mkdir -p "$USER_DATA_DIR"

export OPENBOT_LOCAL_ONLY=1

exec "$ELECTRON" \
  --no-sandbox \
  --user-data-dir="$USER_DATA_DIR" \
  "$ROOT/out/main/start.js" "$@"
