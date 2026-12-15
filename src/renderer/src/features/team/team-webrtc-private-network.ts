import { isPrivateHostCandidate } from "@openbot/team-client/ice-diagnostics";

export function privateNetworkSdp(sdp: string): string {
  return sdp
    .split(/\r\n/u)
    .filter((line) => !line.startsWith("a=candidate:") || isPrivateHostCandidate(line))
    .join("\r\n");
}
