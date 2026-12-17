const ICE_SERVER_URL = /^(stun|turns?):([a-z0-9.-]{1,253})((?::\d{1,5})?(?:\?transport=(?:udp|tcp))?)$/iu;
const ADDRESS = /\b\d{1,3}(?:\.\d{1,3}){3}\b|\[?\b[0-9a-f]{0,4}(?::[0-9a-f]{0,4}){2,7}\b\]?/giu;

function isServiceHost(name: string): boolean {
  return name === "openbot.run" || name.endsWith(".openbot.run");
}

export function iceServerErrorDetail(url: string, errorCode: number, errorText: string): string {
  const parts = ICE_SERVER_URL.exec(url);
  const name = parts?.[2]?.toLowerCase() ?? "";
  const server = parts ? `${parts[1]}:${isServiceHost(name) ? name : "[host]"}${parts[3]}` : "unknown server";
  const text = errorText.replace(ADDRESS, "[address]").trim().slice(0, 120);
  return `${server} ${errorCode}${text ? ` ${text}` : ""}`;
}

const ICE_ROUTE = /^[a-z]{1,8}\/[a-z]{1,8} -> [a-z]{1,8}\/[a-z]{1,8}$/u;

interface IceCandidateStats {
  candidateType?: string;
  protocol?: string;
  relayProtocol?: string;
}

function candidateProtocol(candidate: IceCandidateStats | null | undefined): string {
  const relayed = candidate?.candidateType === "relay" ? candidate.relayProtocol : undefined;
  return relayed ?? candidate?.protocol ?? "unknown";
}

function candidateRoute(candidate: IceCandidateStats | null | undefined): string {
  return `${candidate?.candidateType ?? "unknown"}/${candidateProtocol(candidate)}`;
}

export function iceCandidateRoute(
  local: IceCandidateStats | null | undefined,
  remote: IceCandidateStats | null | undefined,
): string {
  return `${candidateRoute(local)} -> ${candidateRoute(remote)}`;
}

export function knownIceCandidateRoute(route: string | undefined): string {
  return route === "websocket" || (route && ICE_ROUTE.test(route)) ? route : "unknown";
}

export function isPrivateNetworkAddress(address: string): boolean {
  const name = address.toLowerCase();
  if (name.endsWith(".local")) return true;
  if (name.includes(":")) return /^f[cd][0-9a-f]{2}:/u.test(name);
  const octets = name.split(".").map(Number);
  if (octets.length !== 4 || octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) return false;
  const [first = 0, second = 0] = octets;
  return (
    first === 10 ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168) ||
    (first === 100 && second >= 64 && second <= 127)
  );
}

export function isTailscaleAddress(address: string): boolean {
  const name = address.toLowerCase();
  if (name.startsWith("fd7a:115c:a1e0:")) return true;
  const octets = name.split(".").map(Number);
  const [first = 0, second = 0] = octets;
  return octets.length === 4 && first === 100 && second >= 64 && second <= 127;
}

interface CandidateLine {
  type: string;
  address: string;
}

function candidateLine(line: string): CandidateLine | null {
  const fields = line.replace(/^a=/u, "").trim().split(/\s+/u);
  const address = fields[4];
  const type = fields[7];
  return fields[6] === "typ" && address && type ? { type: type.toLowerCase(), address } : null;
}

export function isPrivateHostCandidate(line: string): boolean {
  const candidate = candidateLine(line);
  return candidate?.type === "host" && isPrivateNetworkAddress(candidate.address);
}

export function onlyPrivateHostCandidates(lines: Iterable<string>): boolean {
  let found = false;
  for (const line of lines) {
    if (!isPrivateHostCandidate(line)) return false;
    found = true;
  }
  return found;
}

export function candidateAddressCounts(addresses: Iterable<string>): string {
  let privateCount = 0;
  let tailscale = 0;
  for (const address of addresses) {
    if (isPrivateNetworkAddress(address)) privateCount += 1;
    if (isTailscaleAddress(address)) tailscale += 1;
  }
  return `private ${privateCount}, Tailscale ${tailscale}`;
}

export function candidateLineAddresses(lines: Iterable<string>): string[] {
  const addresses: string[] = [];
  for (const line of lines) {
    const candidate = candidateLine(line);
    if (candidate?.type === "host") addresses.push(candidate.address);
  }
  return addresses;
}

export interface IceCandidateTally {
  host: number;
  srflx: number;
  prflx: number;
  relay: number;
  private: number;
  tailscale: number;
}

export function tallyIceCandidates(
  reports: Iterable<unknown>,
  kind: "local-candidate" | "remote-candidate",
): IceCandidateTally {
  const tally: IceCandidateTally = { host: 0, srflx: 0, prflx: 0, relay: 0, private: 0, tailscale: 0 };
  for (const report of reports) {
    if (typeof report !== "object" || report === null || !("type" in report) || report.type !== kind) continue;
    const type = "candidateType" in report ? report.candidateType : undefined;
    if (type === "host" || type === "srflx" || type === "prflx" || type === "relay") tally[type] += 1;
    const address = "address" in report ? report.address : "ip" in report ? report.ip : undefined;
    if (type !== "host" || typeof address !== "string") continue;
    if (isPrivateNetworkAddress(address)) tally.private += 1;
    if (isTailscaleAddress(address)) tally.tailscale += 1;
  }
  return tally;
}

export function iceCandidateTallyText(tally: IceCandidateTally): string {
  return `host ${tally.host}, srflx ${tally.srflx}, prflx ${tally.prflx}, relay ${tally.relay} (private ${tally.private}, Tailscale ${tally.tailscale})`;
}
