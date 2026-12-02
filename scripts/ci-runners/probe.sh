#!/bin/bash
set -uo pipefail
source /etc/openbot-ci/config
VMS="$STATE/vms"
OVERLAY="$VMS/probe.qcow2"
ENVFILE="$VMS/probe.env"
MNT=$(mktemp -d)
PUBLIC_IP=$(ip -4 -o addr show "$(ip route show default | awk '{print $5; exit}')" | awk '{print $4}' | cut -d/ -f1 | head -1)
PORTS=$(ss -tlnH | awk '{print $4}' | sed 's/.*://' | sort -un)
BRIDGE_IPS=$(ip -4 -o addr show | awk -v br="$BRIDGE" '$2 != br && $2 != "lo" {split($4, a, "/"); print a[1]}' | grep -v "^$PUBLIC_IP$")
PROBES=""
for port in $PORTS; do
  PROBES+="probe public-ip-$port 'nc -z -w2 $PUBLIC_IP $port'"$'\n'
  PROBES+="probe gateway-$port 'nc -z -w2 $GATEWAY $port'"$'\n'
done
for ip in $BRIDGE_IPS; do
  PROBES+="probe host-address-$ip 'ping -c1 -W2 $ip'"$'\n'
done
OTHER_VM=${GATEWAY%.*}.11
ping -c1 -W2 "$OTHER_VM" >/dev/null 2>&1 && echo "CONTROL host reaches $OTHER_VM" || echo "CONTROL host does not reach $OTHER_VM: the other-vm line proves nothing"

cleanup() {
  umount "$MNT" 2>/dev/null
  qemu-nbd -d /dev/nbd7 >/dev/null 2>&1
  rmdir "$MNT" 2>/dev/null
  rm -f "$OVERLAY" "$ENVFILE" "$VMS/probe.out"
}
trap cleanup EXIT

qemu-img create -q -f qcow2 -b "$(readlink -f "$STATE/images/base.qcow2")" -F qcow2 "$OVERLAY" || exit 1
modprobe nbd max_part=8
qemu-nbd -c /dev/nbd7 "$OVERLAY" || exit 1
for _ in $(seq 1 20); do [ -b /dev/nbd7p1 ] && break; sleep 0.5; done
mount /dev/nbd7p1 "$MNT" || exit 1
cat > "$MNT/usr/local/sbin/openbot-ci-boot" <<EOF
#!/bin/bash
trap "" HUP
exec > /dev/ttyS1 2>&1
trap 'systemctl poweroff --no-block' EXIT
IP=\$(tr -d '\\0' < /dev/vdb | sed -n 's/^IP=//p')
NIC=\$(ip -o link show | awk -F': ' '\$2 != "lo" {print \$2; exit}')
ip link set "\$NIC" up; ip addr add "\$IP/24" dev "\$NIC"; ip route add default via $GATEWAY
printf 'nameserver 1.1.1.1\n' > /etc/resolv.conf
probe() { if timeout 5 bash -c "\$2" >/dev/null 2>&1; then echo "PROBE \$1 OPEN"; else echo "PROBE \$1 BLOCKED"; fi; }
probe github-https 'curl -fsS -o /dev/null https://api.github.com'
probe npm-registry 'curl -fsS -o /dev/null https://registry.npmjs.org/'
probe gateway-ping 'ping -c1 -W2 $GATEWAY'
$PROBES
probe other-vm 'ping -c1 -W2 $OTHER_VM'
echo "PROBE nproc=\$(nproc) mem_mb=\$(free -m | awk '/Mem:/{print \$2}') disk=\$(df -h / | awk 'NR==2{print \$2}')"
echo "PROBE tools \$(for t in git bun node xvfb-run xdotool sqlite3 ffmpeg python3 zip jq; do command -v \$t >/dev/null && printf '%s:ok ' \$t || printf '%s:missing ' \$t; done)"
echo "PROBE runner \$(ls /home/runner/actions-runner/bin/Runner.Listener 2>/dev/null && cat /home/runner/actions-runner/.env | tr '\n' ' ')"
echo PROBE_DONE
EOF
chmod 755 "$MNT/usr/local/sbin/openbot-ci-boot"
umount "$MNT"; qemu-nbd -d /dev/nbd7 >/dev/null; rmdir "$MNT"

( umask 077; printf 'IP=%s.10\nGATEWAY=%s\nDNS=1.1.1.1\nJIT=none\n' "${GATEWAY%.*}" "$GATEWAY" > "$ENVFILE" )
truncate -s 16K "$ENVFILE"
timeout 5m qemu-system-x86_64 -machine q35,accel=kvm -cpu host -smp "$VCPUS" -m "$MEMORY_MB" -no-reboot \
  -drive "file=$OVERLAY,if=virtio,cache=unsafe" \
  -netdev tap,id=n0,ifname=ocitap$SLOTS,script=no,downscript=no -device virtio-net-pci,netdev=n0 \
  -drive "file=$ENVFILE,if=virtio,format=raw,readonly=on" \
  -display none -monitor none -serial "file:$VMS/probe.console.log" -serial "file:$VMS/probe.out"
cat "$VMS/probe.out"
