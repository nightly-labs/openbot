const STATE = "/etc/openbot-pool-prepare";
const HOSTING = "/root/openbot-hosting";
const SELF_PREPARE = "/usr/local/sbin/openbot-pool-self-prepare";
const FIRST_OFFER = "/usr/local/sbin/openbot-pool-first-offer";
const FIRST_OFFER_UNIT = "openbot-pool-first-offer.service";
const LOG = "/var/log/openbot-pool-self-prepare.log";
const RELEASES = "https://github.com/nightly-labs/openbot/releases";

const selfPrepareScript = `#!/bin/bash
set -euo pipefail
export LC_ALL=C DEBIAN_FRONTEND=noninteractive
exec >>${LOG} 2>&1
fail() {
  echo "$*" >&2
  exit 1
}
fetch() {
  curl --fail --location --proto '=https' --proto-redir '=https' --tlsv1.2 --silent --show-error \\
    --retry 10 --retry-all-errors --connect-timeout 20 "$@"
}
echo "Self-prepare started at $(date -u +%FT%TZ)."
. ${STATE}/prepare.env
[[ $HOST =~ ^contabo:([0-9]{1,20})$ ]] || fail "${STATE}/prepare.env has no Contabo host ID."
id=\${BASH_REMATCH[1]}
[[ $AUTH_API =~ ^https://[A-Za-z0-9.-]+$ ]] || fail "${STATE}/prepare.env has no account service."
work=$(mktemp -d /root/openbot-pool-prepare.XXXXXX)
trap 'rm -rf "$work"' EXIT
manifest=$(fetch "${RELEASES}/latest/download/latest-linux.yml")
version=$(sed -n 's/^version: *//p' <<<"$manifest" | head -n 1)
path=$(sed -n 's/^path: *//p' <<<"$manifest" | head -n 1)
sha512=$(sed -n 's/^sha512: *//p' <<<"$manifest" | head -n 1)
[[ $version =~ ^[0-9]+\\.[0-9]+\\.[0-9]+$ ]] || fail "The release manifest has no valid version."
[ "$path" = "OpenBot-$version-x86_64.AppImage" ] || fail "The release manifest names another file."
url="${RELEASES}/download/v$version/$path"
fetch --output "$work/OpenBot.AppImage" "$url"
[ "$(openssl dgst -sha512 -binary "$work/OpenBot.AppImage" | openssl base64 -A)" = "$sha512" ] ||
  fail "The AppImage does not match the release manifest."
chmod 0700 "$work/OpenBot.AppImage"
(cd "$work" && ./OpenBot.AppImage --appimage-extract >/dev/null)
[ -f "$work/squashfs-root/resources/hosting/move-from-boat.sh" ] || fail "Release $version has no hosting files."
grep -q 'contabo' "$work/squashfs-root/resources/hosting/openbot-pool-wait" ||
  fail "Release $version cannot run a Contabo pool machine."
rm -rf ${HOSTING}
install -d -m 0700 ${HOSTING}
cp -R "$work/squashfs-root/resources/hosting/." ${HOSTING}/
sha256=$(sha256sum "$work/OpenBot.AppImage" | cut -d' ' -f1)
if [ ! -e /opt/OpenBot ] && [ "$(id -u ubuntu 2>/dev/null)" = 1000 ] && ! pgrep -u ubuntu >/dev/null; then
  userdel -r ubuntu 2>/dev/null || userdel ubuntu
  if getent group ubuntu >/dev/null; then groupdel ubuntu; fi
  sed -i '/^ubuntu /d' /etc/sudoers.d/90-cloud-init-users 2>/dev/null || true
fi
bash ${HOSTING}/move-from-boat.sh prepare "ctb-$id" 1000 1000 "$url" "$sha256" "$AUTH_API"
bash ${HOSTING}/leaseweb-bootstrap.sh "$(cat ${STATE}/operator-keys)"
cat >/etc/systemd/system/${FIRST_OFFER_UNIT} <<UNIT
[Unit]
Description=OpenBot first pool offer
Wants=network-online.target
After=network-online.target openbot-egress-firewall.service

[Service]
Type=oneshot
ExecStart=${FIRST_OFFER}

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --quiet ${FIRST_OFFER_UNIT}
echo "Self-prepare installed OpenBot $version on $HOST. Restart."
systemctl reboot
`;

const firstOfferScript = `#!/bin/bash
set -euo pipefail
exec >>${LOG} 2>&1
. ${STATE}/prepare.env
bash ${HOSTING}/move-from-boat.sh offer "$HOST" <${STATE}/token
systemctl disable --quiet ${FIRST_OFFER_UNIT}
rm -f /etc/systemd/system/${FIRST_OFFER_UNIT}
rm -rf ${STATE}
echo "First offer of $HOST sent at $(date -u +%FT%TZ)."
`;

export interface ContaboPoolMachine {
  hostId: string;
  token: string;
  authApiUrl: string;
  operatorKeys: readonly string[];
}

export function contaboPoolUserData(machine: ContaboPoolMachine): string {
  const keys = `${machine.operatorKeys.join("\n")}\n`;
  const files = [
    { path: `${STATE}/prepare.env`, mode: "0600", content: `HOST=${machine.hostId}\nAUTH_API=${machine.authApiUrl}\n` },
    { path: `${STATE}/token`, mode: "0600", content: `${machine.token}\n` },
    { path: `${STATE}/operator-keys`, mode: "0600", content: base64(keys) },
    { path: "/root/.ssh/authorized_keys", mode: "0600", content: keys, append: true },
    { path: SELF_PREPARE, mode: "0700", content: selfPrepareScript },
    { path: FIRST_OFFER, mode: "0700", content: firstOfferScript },
  ];
  const entries = files.map(
    (file) =>
      `  - path: ${file.path}\n    permissions: "${file.mode}"\n    encoding: b64\n${file.append ? "    append: true\n" : ""}    content: ${base64(file.content)}`,
  );
  return `#cloud-config
write_files:
${entries.join("\n")}
runcmd:
  - [systemd-run, --unit=openbot-pool-self-prepare, --collect, ${SELF_PREPARE}]
`;
}

function base64(text: string): string {
  let binary = "";
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
}
