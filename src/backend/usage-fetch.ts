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

function proxyAddress(value: string): string {
  if (!value) return "";
  const address = value.includes("://") ? value : `http://${value}`;
  const protocol = URL.parse(address)?.protocol;
  return protocol === "http:" || protocol === "https:" ? address : "";
}

function usageDispatchers(env: NodeJS.ProcessEnv): ReadonlyMap<string, EnvHttpProxyAgent> {
  const noProxy = proxyVariable(env, "NO_PROXY");
  if (noProxy === "*") return new Map();
  const bypass = [noProxy, ...LOOPBACK_HOSTS].filter(Boolean).join(",");
  const all = proxyVariable(env, "ALL_PROXY");
  const httpsProxy = proxyAddress(proxyVariable(env, "HTTPS_PROXY") || all);
  const httpProxy = proxyAddress(proxyVariable(env, "HTTP_PROXY") || all);
  const dispatchers = new Map<string, EnvHttpProxyAgent>();
  if (httpsProxy) dispatchers.set("https:", new EnvHttpProxyAgent({ httpProxy: "", httpsProxy, noProxy: bypass }));
  if (httpProxy) dispatchers.set("http:", new EnvHttpProxyAgent({ httpProxy, httpsProxy: "", noProxy: bypass }));
  return dispatchers;
}

export function withUsageFetch<A, E, R>(
  env: NodeJS.ProcessEnv,
  use: (fetch: UsageFetch) => Effect.Effect<A, E, R>,
): Effect.Effect<A, E, R> {
  return Effect.acquireUseRelease(
    Effect.sync(() => usageDispatchers(env)),
    (dispatchers) =>
      use((url, request) => {
        const dispatcher = dispatchers.get(URL.parse(url)?.protocol ?? "");
        return dispatcher ? proxiedFetch(url, { ...request, dispatcher }) : fetch(url, request);
      }),
    (dispatchers) =>
      Effect.forEach(
        dispatchers.values(),
        (dispatcher) => Effect.tryPromise(() => dispatcher.destroy()).pipe(Effect.ignore),
        {
          discard: true,
        },
      ),
  );
}
