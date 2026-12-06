import { type NetworkInterfaceInfo, networkInterfaces } from "node:os";

const TAILSCALE_IPV6_PREFIX = "fd7a:115c:a1e0:";
const TAILSCALE_INTERFACE_PREFIX = "tailscale";

function hasTailscaleIpv6(addresses: NetworkInterfaceInfo[]): boolean {
  return addresses.some(
    (address) => address.family === "IPv6" && address.address.toLowerCase().startsWith(TAILSCALE_IPV6_PREFIX),
  );
}

function isTailscaleInterface(name: string, addresses: NetworkInterfaceInfo[]): boolean {
  return name.toLowerCase().startsWith(TAILSCALE_INTERFACE_PREFIX) || hasTailscaleIpv6(addresses);
}

export function isTailscaleConnected(): boolean {
  return Object.values(networkInterfaces()).some((addresses) => (addresses ? hasTailscaleIpv6(addresses) : false));
}

export function isTailscaleIpv4(address: string): boolean {
  const parts = address.split(".");
  if (parts.length !== 4) return false;
  const octets = parts.map((part) => Number(part));
  if (!octets.every((octet) => Number.isInteger(octet) && octet >= 0 && octet <= 255)) return false;
  const [first, second] = octets;
  return first === 100 && second !== undefined && second >= 64 && second <= 127;
}

export function tailscaleIpv4Address(): string | null {
  for (const [name, addresses] of Object.entries(networkInterfaces())) {
    if (!addresses || !isTailscaleInterface(name, addresses)) continue;
    for (const address of addresses) {
      if (address.family === "IPv4" && !address.internal && isTailscaleIpv4(address.address)) return address.address;
    }
  }
  return null;
}
