#!/bin/bash
set -euo pipefail
source /etc/openbot-ci/config
WAN=$(ip route show default | awk '{print $5; exit}')

ip link show "$BRIDGE" >/dev/null 2>&1 || ip link add "$BRIDGE" type bridge
sysctl -qw "net.ipv6.conf.$BRIDGE.disable_ipv6=1"
ip addr replace "$GATEWAY/24" dev "$BRIDGE"
ip link set "$BRIDGE" up
add_tap() {
  local tap=$1
  ip link show "$tap" >/dev/null 2>&1 || ip tuntap add "$tap" mode tap
  sysctl -qw "net.ipv6.conf.$tap.disable_ipv6=1"
  ip link set "$tap" master "$BRIDGE"
  bridge link set dev "$tap" isolated on
  ip link set "$tap" up
}
for i in $(seq 0 "$SLOTS"); do add_tap "ocitap$i"; done
if [ "${PREBOOT:-0}" = 1 ]; then
  for i in $(seq 1 "$SLOTS"); do add_tap "ocitap$((i + 128))"; done
fi
sysctl -qw net.ipv4.ip_forward=1
if [ -n "${SLICE_MEMORY_MAX:-}" ]; then
  systemctl set-property openbot-ci.slice MemoryMax="$SLICE_MEMORY_MAX"
fi

iptables -N OPENBOT-CI-IN 2>/dev/null || iptables -F OPENBOT-CI-IN
iptables -A OPENBOT-CI-IN -i "$BRIDGE" -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN
iptables -A OPENBOT-CI-IN -i "$BRIDGE" -j DROP
iptables -C INPUT -j OPENBOT-CI-IN 2>/dev/null || iptables -I INPUT 1 -j OPENBOT-CI-IN

iptables -N OPENBOT-CI-FWD 2>/dev/null || iptables -F OPENBOT-CI-FWD
iptables -A OPENBOT-CI-FWD -o "$BRIDGE" -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -A OPENBOT-CI-FWD -i "$BRIDGE" -d 0.0.0.0/8,10.0.0.0/8,100.64.0.0/10,127.0.0.0/8,169.254.0.0/16,172.16.0.0/12,192.168.0.0/16,224.0.0.0/3 -j DROP
iptables -A OPENBOT-CI-FWD -i "$BRIDGE" -o "$WAN" -j ACCEPT
iptables -A OPENBOT-CI-FWD -i "$BRIDGE" -j DROP
iptables -A OPENBOT-CI-FWD -o "$BRIDGE" -j DROP
iptables -C FORWARD -j OPENBOT-CI-FWD 2>/dev/null || iptables -I FORWARD 1 -j OPENBOT-CI-FWD
if iptables -L DOCKER-USER -n >/dev/null 2>&1; then
  iptables -C DOCKER-USER -i "$BRIDGE" -j OPENBOT-CI-FWD 2>/dev/null || iptables -I DOCKER-USER 1 -i "$BRIDGE" -j OPENBOT-CI-FWD
fi

iptables -t nat -C POSTROUTING -s "$SUBNET" -o "$WAN" -j MASQUERADE 2>/dev/null \
  || iptables -t nat -A POSTROUTING -s "$SUBNET" -o "$WAN" -j MASQUERADE
