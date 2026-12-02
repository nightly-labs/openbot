import { net } from "electron";

const ONEPASSWORD_DOMAINS = ["1password.com", "1password.eu", "1password.ca"] as const;

function requestUrl(input: string | URL | Request): string {
  if (typeof input === "string") return input;
  return input instanceof URL ? input.href : input.url;
}

export function isOnePasswordHost(url: string): boolean {
  const hostname = URL.parse(url)?.hostname;
  if (!hostname) return false;
  return ONEPASSWORD_DOMAINS.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
}

export function routeOnePasswordFetchThroughSession(): () => void {
  const original = globalThis.fetch;
  const routed: typeof globalThis.fetch = Object.assign(
    (input: string | URL | Request, init?: RequestInit): Promise<Response> =>
      isOnePasswordHost(requestUrl(input))
        ? net.fetch(input instanceof URL ? input.href : input, { ...init, credentials: "omit", cache: "no-store" })
        : original(input, init),
    original,
  );
  globalThis.fetch = routed;
  return () => {
    if (globalThis.fetch === routed) globalThis.fetch = original;
  };
}
