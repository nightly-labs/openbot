import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

export const MACHINE_HOSTING = "/root/openbot-hosting";

export const INSTALL_ZSTD =
  "command -v zstd >/dev/null || DEBIAN_FRONTEND=noninteractive apt-get install -y -q -o DPkg::Lock::Timeout=300 zstd >/dev/null";

export interface PoolRelease {
  url: string;
  sha256: string;
}

export function hostingCopy() {
  const archive = execFileSync(
    "tar",
    ["-czf", "-", "--no-xattrs", "--exclude=*.ts", "-C", resolve(import.meta.dirname, ".."), "hosting"],
    { maxBuffer: 16 * 1024 * 1024 },
  );
  return `set -euo pipefail
rm -rf ${MACHINE_HOSTING}
install -d -m 0700 ${MACHINE_HOSTING}
base64 -d <<'OPENBOT_HOSTING' | tar -xz --no-same-owner --strip-components=1 -C ${MACHINE_HOSTING}
${archive.toString("base64")}
OPENBOT_HOSTING
`;
}

const REMOVE_IMAGE_USER = `if [ ! -e /opt/OpenBot ] && [ "$(id -u ubuntu 2>/dev/null)" = 1000 ] && ! pgrep -u ubuntu >/dev/null; then
  userdel -r ubuntu 2>/dev/null || userdel ubuntu
  if getent group ubuntu >/dev/null; then groupdel ubuntu; fi
  sed -i '/^ubuntu /d' /etc/sudoers.d/90-cloud-init-users 2>/dev/null || true
fi`;

function bootstrapCommand(keys: string) {
  return `bash ${MACHINE_HOSTING}/leaseweb-bootstrap.sh '${keys}'`;
}

export function prepareScript(hostname: string, release: PoolRelease, authApi: string, keys: string) {
  return `${hostingCopy()}
${REMOVE_IMAGE_USER}
bash ${MACHINE_HOSTING}/move-from-boat.sh prepare ${hostname} 1000 1000 '${release.url}' ${release.sha256} '${authApi}'
${bootstrapCommand(keys)}
`;
}

export function bootstrapScript(keys: string) {
  return `${hostingCopy()}
${bootstrapCommand(keys)}
`;
}

export function upgradeScript(release: PoolRelease, authApi: string) {
  return `${hostingCopy()}
bash ${MACHINE_HOSTING}/move-from-boat.sh upgrade '${release.url}' ${release.sha256} '${authApi}'
`;
}
