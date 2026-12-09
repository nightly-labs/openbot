import { Effect } from "effect";
import { EnvHttpProxyAgent, fetch as proxiedFetch } from "undici";

export interface UsageRequest {
  readonly method?: "GET" | "POST";
  readonly headers: Readonly<Record<string, string>>;
  readonly body?: string;
  readonly redirect?: "error";
  readonly signal: AbortSignal;
}

export interface UsageResponse {
  readonly status: number;
  readonly ok: boolean;
  json(): Promise<unknown>;
}

export type UsageFetch = (url: string, request: UsageRequest) => Promise<UsageResponse>;

const LOOPBACK_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

function proxyVariable(env: NodeJS.ProcessEnv, name: string): string {
  return env[name.toLowerCase()]?.trim() || env[name]?.trim() || "";
}

function httpProxyAddress(value: string): string {
  const protocol = URL.parse(value)?.protocol;
  return protocol === "http:" || protocol === "https:" ? value : "";
}

function usageProxy(env: NodeJS.ProcessEnv) {
  const all = proxyVariable(env, "ALL_PROXY");
  return {
    httpProxy: httpProxyAddress(proxyVariable(env, "HTTP_PROXY") || all),
    httpsProxy: httpProxyAddress(proxyVariable(env, "HTTPS_PROXY") || all),
    noProxy: [proxyVariable(env, "NO_PROXY"), ...LOOPBACK_HOSTS].filter(Boolean).join(","),
  };
}

export function withUsageFetch<A, E, R>(
  env: NodeJS.ProcessEnv,
  use: (fetch: UsageFetch) => Effect.Effect<A, E, R>,
): Effect.Effect<A, E, R> {
  return Effect.acquireUseRelease(
    Effect.sync(() => {
      const proxy = usageProxy(env);
      return proxy.httpProxy || proxy.httpsProxy ? new EnvHttpProxyAgent(proxy) : null;
    }),
    (dispatcher) =>
      use(
        dispatcher
          ? (url, request) => proxiedFetch(url, { ...request, dispatcher })
          : (url, request) => fetch(url, request),
      ),
    (dispatcher) => (dispatcher ? Effect.tryPromise(() => dispatcher.close()).pipe(Effect.ignore) : Effect.void),
  );
}
