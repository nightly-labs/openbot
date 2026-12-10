const LOCAL_NAME_SUFFIXES = [".localhost", ".local", ".lan", ".home.arpa", ".internal"];

function isLocalIpv4(host: string): boolean {
  const parts = host.split(".");
  if (parts.length !== 4 || !parts.every((part) => /^\d{1,3}$/u.test(part) && Number(part) <= 255)) return false;
  const [a = 0, b = 0] = parts.map(Number);
  return (
    a === 127 ||
    a === 10 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

function isLocalIpv6(address: string): boolean {
  if (address === "::1") return true;
  const mapped = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/u.exec(address);
  if (mapped) {
    const high = Number.parseInt(mapped[1] ?? "", 16);
    const low = Number.parseInt(mapped[2] ?? "", 16);
    return isLocalIpv4(`${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`);
  }
  const first = address.startsWith("::") ? 0 : Number.parseInt(address.split(":")[0] ?? "", 16);
  return (first & 0xfe00) === 0xfc00 || (first & 0xffc0) === 0xfe80;
}

export function isLocalNetworkHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/u, "");
  if (!host) return false;
  if (host.startsWith("[") && host.endsWith("]")) return isLocalIpv6(host.slice(1, -1));
  if (/^[\d.]+$/u.test(host)) return isLocalIpv4(host);
  return host === "localhost" || !host.includes(".") || LOCAL_NAME_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

export function isHttpSignInOrigin(url: URL): boolean {
  return url.protocol === "https:" || (url.protocol === "http:" && isLocalNetworkHost(url.hostname));
}
