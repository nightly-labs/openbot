import { isPrivateNetworkAddress } from "@openbot/team-client/ice-diagnostics";

export function isPrivateNetworkCandidate(candidate: string): boolean {
  const fields = candidate.replace(/^a=/u, "").trim().split(/\s+/u);
  const address = fields[4];
  const type = fields[7];
  if (fields[6] !== "typ" || type !== "host" || !address) return false;
  return isPrivateNetworkAddress(address);
}

export function privateNetworkSdp(sdp: string): string {
  return sdp
    .split(/\r\n/u)
    .filter((line) => !line.startsWith("a=candidate:") || isPrivateNetworkCandidate(line))
    .join("\r\n");
}
