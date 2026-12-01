#!/bin/bash
set -uo pipefail
source /etc/openbot-ci/config
VMS="$STATE/vms"
OVERLAY="$VMS/probe.qcow2"
ENVFILE="$VMS/probe.env"
MNT=$(mktemp -d)
PUBLIC_IP=$(ip -4 -o addr show "$(ip route show default | awk '{print $5; exit}')" | awk '{print $4}' | cut -d/ -f1)

qemu-img create -q -f qcow2 -b "$(readlink -f "$STATE/images/base.qcow2")" -F qcow2 "$OVERLAY"
modprobe nbd max_part=8
qemu-nbd -c /dev/nbd7 "$OVERLAY"
sleep 1
mount /dev/nbd7p1 "$MNT"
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
probe gateway-ssh 'nc -z -w3 $GATEWAY 22'
probe gateway-iota-8080 'nc -z -w3 $GATEWAY 8080'
probe gateway-ping 'ping -c1 -W2 $GATEWAY'
probe public-ip-ssh 'nc -z -w3 $PUBLIC_IP 22'
probe public-ip-iota-8080 'nc -z -w3 $PUBLIC_IP 8080'
probe public-ip-metrics-9184 'nc -z -w3 $PUBLIC_IP 9184'
probe docker0-gateway 'nc -z -w3 172.17.0.1 22'
probe other-vm 'ping -c1 -W2 10.88.0.11'
echo "PROBE nproc=\$(nproc) mem_mb=\$(free -m | awk '/Mem:/{print \$2}') disk=\$(df -h / | awk 'NR==2{print \$2}')"
echo "PROBE tools \$(for t in git bun node xvfb-run xdotool sqlite3 ffmpeg python3 zip jq; do command -v \$t >/dev/null && printf '%s:ok ' \$t || printf '%s:missing ' \$t; done)"
echo "PROBE runner \$(ls /home/runner/actions-runner/bin/Runner.Listener 2>/dev/null && cat /home/runner/actions-runner/.env | tr '\n' ' ')"
echo PROBE_DONE
EOF
chmod 755 "$MNT/usr/local/sbin/openbot-ci-boot"
umount "$MNT"; qemu-nbd -d /dev/nbd7 >/dev/null; rmdir "$MNT"

( umask 077; printf 'IP=10.88.0.10\nGATEWAY=%s\nDNS=1.1.1.1\nJIT=none\n' "$GATEWAY" > "$ENVFILE" )
truncate -s 16K "$ENVFILE"
timeout 5m qemu-system-x86_64 -machine q35,accel=kvm -cpu host -smp "$VCPUS" -m "$MEMORY_MB" -no-reboot \
  -drive "file=$OVERLAY,if=virtio,cache=unsafe" \
  -netdev tap,id=n0,ifname=ocitap12,script=no,downscript=no -device virtio-net-pci,netdev=n0 \
  -drive "file=$ENVFILE,if=virtio,format=raw,readonly=on" \
  -display none -monitor none -serial "file:$VMS/probe.console.log" -serial "file:$VMS/probe.out"
cat "$VMS/probe.out"; rm -f "$VMS/probe.out"
rm -f "$OVERLAY" "$ENVFILE"
