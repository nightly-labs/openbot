#!/bin/bash
set -euo pipefail
umask 077

USER_NAME=user
USER_HOME=/home/$USER_NAME
APP=$USER_HOME/.config/OpenBot
KEYRING=/srv/openbot-hosted/keyrings/login.keyring
PASSWORD=$USER_HOME/.config/openbot-hosted/keyring-password
RECORD=$APP/openbot-watch-relay-key-v1.json
SIGN_INS=(
  "$USER_HOME/.codex/auth.json"
  "$USER_HOME/.claude/.credentials.json"
  "$USER_HOME/.gemini/oauth_creds.json"
)
STORES=(
  "$APP/openbot-vault-v1.json"
  "$APP/openbot-watch-relay-key-v1.json"
  "$APP/openbot-provider-credentials-v1.json"
  "$APP/openbot-messaging-credentials-v1.json"
  "$APP/openbot-custom-providers-v1.json"
  "$APP/openbot-mcp-oauth-v1.json"
  "$APP/openbot-mcp-oauth-proxy-v1.json"
  "$APP/openbot-ingress-queue-key-v1.json"
  "$APP/secret-storage.key"
)

seed() {
  local marker=$1 file
  [[ $marker =~ ^[0-9a-f]{64}$ ]] || { echo "The marker is not valid." >&2; exit 2; }
  for file in "${SIGN_INS[@]}"; do
    runuser -u "$USER_NAME" -- sh -c 'umask 077 && mkdir -p "$(dirname "$1")" && printf "{\"pool_move_e2e\":\"%s\"}\n" "$2" >"$1"' _ "$file" "$marker"
  done
}

decrypt_record() {
  work=$(mktemp -d /run/pool-move-secrets.XXXXXX)
  trap 'rm -rf "$work"' EXIT
  chmod 0755 "$work"
  install -d -o "$USER_NAME" -g "$USER_NAME" -m 0700 "$work/home"
  install -o "$USER_NAME" -g "$USER_NAME" -m 0600 "$KEYRING" "$work/home/login.keyring"
  install -o "$USER_NAME" -g "$USER_NAME" -m 0600 "$PASSWORD" "$work/home/keyring-password"
  install -o "$USER_NAME" -g "$USER_NAME" -m 0600 "$RECORD" "$work/home/record.json"
  cat >"$work/probe.py" <<'PY'
import base64, hashlib, json, os, subprocess
from gi.repository import Gio, GLib

bus = Gio.bus_get_sync(Gio.BusType.SESSION, None)

def call(path, interface, method, signature, values, reply):
    return bus.call_sync("org.freedesktop.secrets", path, interface, method, GLib.Variant(signature, values),
                         GLib.VariantType(reply), Gio.DBusCallFlags.NONE, 5000, None).unpack()

items = call("/org/freedesktop/secrets/collection/login", "org.freedesktop.Secret.Collection", "SearchItems",
             "(a{ss})", ({"xdg:schema": "chrome_libsecret_os_crypt_password_v2"},), "(ao)")[0]
print("keyring-items", len(items))
with open(os.environ["HOME"] + "/record.json") as file:
    blob = base64.b64decode(json.load(file)["privateKey"])
print("record-format", blob[:3].decode("latin-1") if blob[:3] in (b"v10", b"v11") else "other")
if not items or not blob.startswith(b"v11"):
    print("record-decrypts no")
else:
    session = call("/org/freedesktop/secrets", "org.freedesktop.Secret.Service", "OpenSession", "(sv)",
                   ("plain", GLib.Variant("s", "")), "(vo)")[1]
    secret = bytes(call(items[0], "org.freedesktop.Secret.Item", "GetSecret", "(o)", (session,), "((oayays))")[0][2])
    key = hashlib.pbkdf2_hmac("sha1", secret, b"saltysalt", 1, 16)
    opened = subprocess.run(["openssl", "enc", "-d", "-aes-128-cbc", "-K", key.hex(), "-iv", "20" * 16],
                            input=blob[3:], capture_output=True)
    readable = opened.returncode == 0 and opened.stdout.decode("utf-8", "replace").isprintable()
    print("record-decrypts", hashlib.sha256(opened.stdout).hexdigest() if readable else "failed")
PY
  chmod 0644 "$work/probe.py"
  runuser -u "$USER_NAME" -- env -i PATH=/usr/bin:/bin HOME="$work/home" XDG_DATA_HOME="$work/home/data" \
    XDG_RUNTIME_DIR="$work/home" dbus-run-session -- bash -c '
      mkdir -p "$XDG_DATA_HOME/keyrings"
      cp "$HOME/login.keyring" "$XDG_DATA_HOME/keyrings/login.keyring"
      printf login >"$XDG_DATA_HOME/keyrings/default"
      gnome-keyring-daemon --unlock --components=secrets <"$HOME/keyring-password" >/dev/null 2>&1
      gnome-keyring-daemon --start --components=secrets >/dev/null 2>&1
      python3 -I "$1"' _ "$work/probe.py"
}

probe() {
  local file
  for file in "${SIGN_INS[@]}" "${STORES[@]}"; do
    if [ -f "$file" ]; then echo "file $file $(sha256sum "$file" | cut -c1-64)"; else echo "file $file missing"; fi
  done
  decrypt_record
}

case ${1:-} in
  seed) seed "${2:-}" ;;
  probe) probe ;;
  *)
    echo "usage: $0 seed <marker> | probe" >&2
    exit 2
    ;;
esac
