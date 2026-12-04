#!/bin/bash
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)

usage() {
  echo "Usage: $0 check <ssh-host>" >&2
  echo "       $0 install <ssh-host> <runner-prefix> <slots> <big-slots> <slice-memory-max> [apt-mirror apt-security-mirror]" >&2
  echo "Install reads the App key from KEY_FROM (an SSH host with /etc/openbot-ci/github-app.pem, default openbot-ci-2)." >&2
  exit 64
}

remote() { ssh -o BatchMode=yes -o ConnectTimeout=20 "$HOST" "$@"; }

check() {
  remote 'bash -s' <<'EOF'
fail=0
ok() { printf "ok    %s\n" "$1"; }
bad() { printf "FAIL  %s\n" "$1"; fail=1; }
warn() { printf "warn  %s\n" "$1"; }
[ -c /dev/kvm ] && ok "/dev/kvm" || bad "/dev/kvm is missing: the host needs KVM (bare metal or nested virtualization)"
[ "$(sshd -T 2>/dev/null | awk '$1 == "passwordauthentication" {print $2}')" = no ] && ok "SSH key login only" || bad "SSH allows password login"
[ -r /etc/openbot-ci/config ] && . /etc/openbot-ci/config || { bad "no /etc/openbot-ci/config"; exit 1; }
for name in RUNNER_PREFIX SLOTS BIG_SLOTS SLICE_MEMORY_MAX APP_ID APP_INSTALLATION_ID; do
  [ -n "${!name:-}" ] && ok "$name=${!name}" || bad "$name is not set"
done
[ "$(stat -c %a /etc/openbot-ci/github-app.pem 2>/dev/null)" = 600 ] && ok "App key, mode 600" || bad "no App key with mode 600"
token=$(/opt/openbot-ci/github-token.sh 2>/dev/null) || true
[ "${token:0:4}" = ghs_ ] && ok "App installation token" || bad "no App installation token"
[ -e "$STATE/images/base.qcow2" ] && ok "image $(basename "$(readlink -f "$STATE/images/base.qcow2")")" || bad "no base image"
systemctl is-active -q openbot-ci-net.service && ok "openbot-ci-net active" || bad "openbot-ci-net is not active"
systemctl is-enabled -q openbot-ci-image.timer && ok "weekly image timer" || bad "image timer is not enabled"
active=0
for i in $(seq 1 "$SLOTS"); do systemctl is-active -q "openbot-ci-runner@$i" && active=$((active + 1)); done
[ "$active" -eq "$SLOTS" ] && ok "$active of $SLOTS slots active" || bad "$active of $SLOTS slots active"
cap=$(systemctl show -p MemoryMax --value openbot-ci.slice)
[ "$cap" = "$(numfmt --from=iec "$SLICE_MEMORY_MAX")" ] && ok "slice MemoryMax $SLICE_MEMORY_MAX" || bad "slice MemoryMax $cap is not $SLICE_MEMORY_MAX"
if [ -d /etc/needrestart/conf.d ]; then
  [ -r /etc/needrestart/conf.d/openbot-ci.conf ] && ok "needrestart keeps the CI units" || bad "needrestart can restart the CI units and stop running jobs"
fi
failures=$(ls "$STATE/vms" 2>/dev/null | grep -c failures || true)
[ "$failures" -eq 0 ] && ok "no slot in failure backoff" || warn "$failures slots in failure backoff (cleared by their next job)"
exit $fail
EOF
}

install() {
  [ $# -ge 4 ] || usage
  local prefix=$1 slots=$2 big=$3 cap=$4 mirror=${5:-} security=${6:-}
  local key_from=${KEY_FROM:-openbot-ci-2}
  remote 'test -c /dev/kvm' || { echo "$HOST has no /dev/kvm: it cannot run the CI VMs." >&2; exit 1; }
  remote 'mkdir -p /root/openbot-ci-src'
  scp -q "$HERE"/* "$HOST:/root/openbot-ci-src/"
  remote 'cloud-init status --wait >/dev/null 2>&1 || true; while fuser /var/lib/dpkg/lock-frontend >/dev/null 2>&1; do sleep 5; done; cd /root/openbot-ci-src && DEBIAN_FRONTEND=noninteractive ./install.sh'
  remote 'printf "PasswordAuthentication no\nPermitRootLogin prohibit-password\nKbdInteractiveAuthentication no\n" > /etc/ssh/sshd_config.d/10-openbot-ci.conf && sshd -t && systemctl reload ssh'
  ssh -o BatchMode=yes "$key_from" 'cat /etc/openbot-ci/github-app.pem' |
    remote 'umask 077; cat > /etc/openbot-ci/github-app.pem.new && test -s /etc/openbot-ci/github-app.pem.new && mv /etc/openbot-ci/github-app.pem.new /etc/openbot-ci/github-app.pem || { rm -f /etc/openbot-ci/github-app.pem.new; false; }' ||
    { echo "Could not copy the App key from $key_from." >&2; exit 1; }
  local app_id installation
  app_id=$(ssh -o BatchMode=yes "$key_from" '. /etc/openbot-ci/config; echo "$APP_ID"')
  installation=$(ssh -o BatchMode=yes "$key_from" '. /etc/openbot-ci/config; echo "$APP_INSTALLATION_ID"')
  remote "f=/etc/openbot-ci/config; cp -a \$f \$f.bak-\$(date +%Y%m%d-%H%M); sed -i \
    -e 's|^RUNNER_PREFIX=.*|RUNNER_PREFIX=$prefix|' -e 's|^SLOTS=.*|SLOTS=$slots|' -e 's|^BIG_SLOTS=.*|BIG_SLOTS=$big|' \
    -e 's|^SLICE_MEMORY_MAX=.*|SLICE_MEMORY_MAX=$cap|' -e 's|^APP_ID=.*|APP_ID=$app_id|' \
    -e 's|^APP_INSTALLATION_ID=.*|APP_INSTALLATION_ID=$installation|' \$f"
  if [ -n "$mirror" ]; then
    remote "sed -i -e 's|^APT_MIRROR=.*|APT_MIRROR=$mirror|' -e 's|^APT_SECURITY_MIRROR=.*|APT_SECURITY_MIRROR=$security|' /etc/openbot-ci/config"
  fi
  remote 'systemctl enable --now openbot-ci-net.service && /opt/openbot-ci/net.sh'
  if remote ". /etc/openbot-ci/config; systemctl is-active -q \"openbot-ci-runner@\$SLOTS\""; then
    echo "All slots already run: the image build and the isolation probe are skipped."
  else
    local probe=""
    if ! probe=$(remote '. /etc/openbot-ci/config; systemctl start openbot-ci-image.service && systemctl start openbot-ci-runner@1 &&
      for _ in $(seq 1 60); do ping -c1 -W1 "${GATEWAY%.*}.11" >/dev/null 2>&1 && break; sleep 2; done && /opt/openbot-ci/probe.sh') ||
      ! grep -qx 'PROBE github-https OPEN' <<< "$probe" || ! grep -qx 'PROBE npm-registry OPEN' <<< "$probe" \
      || ! grep -qx 'PROBE other-vm BLOCKED' <<< "$probe" || ! grep -q '^CONTROL host reaches' <<< "$probe" \
      || grep -E '^PROBE .* OPEN$' <<< "$probe" | grep -vqxE 'PROBE (github-https|npm-registry) OPEN'; then
      echo "$probe"
      remote 'systemctl stop openbot-ci-runner@1' || true
      echo "The isolation probe did not pass. No slot runs." >&2
      exit 1
    fi
    echo "$probe"
  fi
  remote "systemctl enable --now openbot-ci-image.timer \$(seq -f 'openbot-ci-runner@%g' 1 $slots)"
  check
}

[ $# -ge 2 ] || usage
command=$1
HOST=$2
shift 2
case "$command" in
  check) check ;;
  install) install "$@" ;;
  *) usage ;;
esac
