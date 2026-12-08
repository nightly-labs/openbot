import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { net } from "electron";

const logger = createOpenBotLogger("onepassword-connector");

const ONEPASSWORD_DOMAINS = ["1password.com", "1password.eu", "1password.ca"] as const;
const SDK_CLIENT_HEADER = "x-agilebits-client";
const SDK_CLIENT_PREFIX = "1Password SDK/";

function isOnePasswordHost(url: string): boolean {
  const hostname = URL.parse(url)?.hostname;
  if (!hostname) return false;
  return ONEPASSWORD_DOMAINS.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
}

function isOnePasswordSdkRequest(input: string | URL | Request): input is Request {
  return (
    input instanceof Request &&
    (input.headers.get(SDK_CLIENT_HEADER)?.startsWith(SDK_CLIENT_PREFIX) ?? false) &&
    isOnePasswordHost(input.url)
  );
}

async function fetchThroughSession(request: Request, init: RequestInit | undefined): Promise<Response> {
  try {
    const response = await net.fetch(request, { ...init, credentials: "omit", cache: "no-store" });
    if (!response.url) Object.defineProperty(response, "url", { value: request.url });
    return response;
  } catch (error) {
    if (!(error instanceof Error && error.name === "AbortError"))
      logger.warn("A 1Password request failed.", {
        host: URL.parse(request.url)?.host ?? null,
        cause: toLogValue(error),
      });
    throw error;
  }
}

export function routeOnePasswordFetchThroughSession(): () => void {
  const original = globalThis.fetch;
  const routed: typeof globalThis.fetch = Object.assign(
    (input: string | URL | Request, init?: RequestInit): Promise<Response> =>
      isOnePasswordSdkRequest(input) ? fetchThroughSession(input, init) : original(input, init),
    original,
  );
  globalThis.fetch = routed;
  return () => {
    if (globalThis.fetch === routed) globalThis.fetch = original;
  };
}
