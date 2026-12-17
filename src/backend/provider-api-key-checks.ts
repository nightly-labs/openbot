import { Effect, Schema } from "effect";
import { type Dispatcher, EnvHttpProxyAgent, errors, Pool, fetch as proxiedFetch } from "undici";

const KEY_CHECK_TIMEOUT_MS = 15_000;
const ANTHROPIC_API_URL = "https://api.anthropic.com";
const ANTHROPIC_OAUTH_BETA = "oauth-2025-04-20";
const CLAUDE_SUBSCRIPTION_TOKEN_PREFIX = "sk-ant-oat";
const GEMINI_API_URL = "https://generativelanguage.googleapis.com";

class ProviderKeyCheckFailed extends Schema.TaggedError<ProviderKeyCheckFailed>()("ProviderKeyCheckFailed", {
  cause: Schema.Defect(),
}) {}

type ProviderVariables = Readonly<Record<string, string>>;

const LOOPBACK_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

type ProxyTunnelOptions = Omit<Dispatcher.ConnectOptions, "origin">;
type ProxyTunnelCallback = (err: Error | null, data: Dispatcher.ConnectData) => void;

class SingleTryProxyTunnel extends Pool {
  override connect(options: ProxyTunnelOptions): Promise<Dispatcher.ConnectData>;
  override connect(options: ProxyTunnelOptions, callback: ProxyTunnelCallback): void;
  override connect(options: ProxyTunnelOptions, callback?: ProxyTunnelCallback) {
    if (callback) return super.connect(options, callback);
    return super.connect(options).catch(() => {
      throw new errors.RequestAbortedError("The proxy closed the tunnel.");
    });
  }
}

function proxyVariable(variables: ProviderVariables, name: string): string {
  return (
    variables[name.toLowerCase()]?.trim() ||
    variables[name]?.trim() ||
    process.env[name.toLowerCase()]?.trim() ||
    process.env[name]?.trim() ||
    ""
  );
}

function proxyAddress(value: string): string {
  if (!value) return "";
  const address = value.includes("://") ? value : `http://${value}`;
  const protocol = URL.parse(address)?.protocol;
  return protocol === "http:" || protocol === "https:" ? address : "";
}

function proxyDispatcher(url: string, variables: ProviderVariables): EnvHttpProxyAgent | null {
  const noProxy = proxyVariable(variables, "NO_PROXY");
  if (noProxy === "*") return null;
  const protocol = URL.parse(url)?.protocol;
  const all = proxyVariable(variables, "ALL_PROXY");
  const proxy =
    protocol === "https:"
      ? proxyAddress(proxyVariable(variables, "HTTPS_PROXY") || all)
      : protocol === "http:"
        ? proxyAddress(proxyVariable(variables, "HTTP_PROXY") || all)
        : "";
  if (!proxy) return null;
  return new EnvHttpProxyAgent({
    httpProxy: protocol === "http:" ? proxy : "",
    httpsProxy: protocol === "https:" ? proxy : "",
    noProxy: [noProxy, ...LOOPBACK_HOSTS].filter(Boolean).join(","),
    clientFactory: (origin, options) => new SingleTryProxyTunnel(origin, options),
  });
}

function request(url: string, headers: Readonly<Record<string, string>>, variables: ProviderVariables) {
  return Effect.acquireUseRelease(
    Effect.sync(() => proxyDispatcher(url, variables)),
    (dispatcher) =>
      Effect.tryPromise({
        try: async (signal) => {
          const init = {
            headers: { ...headers, Accept: "application/json" },
            redirect: "error" as const,
            signal: AbortSignal.any([signal, AbortSignal.timeout(KEY_CHECK_TIMEOUT_MS)]),
          };
          const response = dispatcher ? await proxiedFetch(url, { ...init, dispatcher }) : await fetch(url, init);
          await response.body?.cancel().catch(() => undefined);
          return response.status;
        },
        catch: (cause) => new ProviderKeyCheckFailed({ cause }),
      }),
    (dispatcher) => (dispatcher ? Effect.tryPromise(() => dispatcher.destroy()).pipe(Effect.ignore) : Effect.void),
  );
}

const checkKey = Effect.fn("Provider.checkApiKey")(function* (
  url: string,
  headers: Readonly<Record<string, string>>,
  refused: ReadonlySet<number>,
  variables: ProviderVariables,
) {
  const status = yield* request(url, headers, variables);
  if (status >= 200 && status < 300) return true;
  if (refused.has(status)) return false;
  return yield* new ProviderKeyCheckFailed({ cause: new Error(`The key check answered HTTP ${status}.`) });
});

function baseUrl(variables: ProviderVariables, variable: string, fallback: string): string {
  return (variables[variable]?.trim() || process.env[variable]?.trim() || fallback).replace(/\/+$/u, "");
}

export function isClaudeSubscriptionToken(key: string): boolean {
  return key.trim().startsWith(CLAUDE_SUBSCRIPTION_TOKEN_PREFIX);
}

function anthropicKeyHeaders(key: string): Readonly<Record<string, string>> {
  return isClaudeSubscriptionToken(key)
    ? {
        authorization: `Bearer ${key.trim()}`,
        "anthropic-beta": ANTHROPIC_OAUTH_BETA,
        "anthropic-version": "2023-06-01",
      }
    : { "x-api-key": key, "anthropic-version": "2023-06-01" };
}

export function checkAnthropicApiKey(key: string, variables: ProviderVariables) {
  return checkKey(
    `${baseUrl(variables, "ANTHROPIC_BASE_URL", ANTHROPIC_API_URL)}/v1/models?limit=1`,
    anthropicKeyHeaders(key),
    new Set([401, 403]),
    variables,
  );
}

export function checkGeminiApiKey(key: string, variables: ProviderVariables) {
  return checkKey(
    `${baseUrl(variables, "GOOGLE_GEMINI_BASE_URL", GEMINI_API_URL)}/v1beta/models?pageSize=1`,
    { "x-goog-api-key": key },
    new Set([400, 401, 403]),
    variables,
  );
}
