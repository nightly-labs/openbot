import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { net } from "electron";

const logger = createOpenBotLogger("onepassword-connector");

const ONEPASSWORD_DOMAINS = ["1password.com", "1password.eu", "1password.ca"] as const;

function requestUrl(input: string | URL | Request): string {
  if (typeof input === "string") return input;
  return input instanceof URL ? input.href : input.url;
}

function isOnePasswordHost(url: string): boolean {
  const hostname = URL.parse(url)?.hostname;
  if (!hostname) return false;
  return ONEPASSWORD_DOMAINS.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
}

async function fetchThroughSession(input: string | URL | Request, init: RequestInit | undefined): Promise<Response> {
  const url = requestUrl(input);
  try {
    const response = await net.fetch(input instanceof URL ? input.href : input, {
      ...init,
      credentials: "omit",
      cache: "no-store",
    });
    if (!response.url) Object.defineProperty(response, "url", { value: url });
    return response;
  } catch (error) {
    if (!(error instanceof Error && error.name === "AbortError"))
      logger.warn("A 1Password request failed.", { host: URL.parse(url)?.host ?? null, cause: toLogValue(error) });
    throw error;
  }
}

export function routeOnePasswordFetchThroughSession(): () => void {
  const original = globalThis.fetch;
  const routed: typeof globalThis.fetch = Object.assign(
    (input: string | URL | Request, init?: RequestInit): Promise<Response> =>
      isOnePasswordHost(requestUrl(input)) ? fetchThroughSession(input, init) : original(input, init),
    original,
  );
  globalThis.fetch = routed;
  return () => {
    if (globalThis.fetch === routed) globalThis.fetch = original;
  };
}
