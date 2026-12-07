import { Effect, Schema } from "effect";

const KEY_CHECK_TIMEOUT_MS = 15_000;
const ANTHROPIC_API_URL = "https://api.anthropic.com";
const GEMINI_API_URL = "https://generativelanguage.googleapis.com";

class ProviderKeyCheckFailed extends Schema.TaggedError<ProviderKeyCheckFailed>()("ProviderKeyCheckFailed", {
  cause: Schema.Defect(),
}) {}

const checkKey = Effect.fn("Provider.checkApiKey")(function* (
  url: string,
  headers: Readonly<Record<string, string>>,
  refused: ReadonlySet<number>,
) {
  const response = yield* Effect.tryPromise({
    try: (signal) =>
      fetch(url, {
        headers: { ...headers, Accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.any([signal, AbortSignal.timeout(KEY_CHECK_TIMEOUT_MS)]),
      }),
    catch: (cause) => new ProviderKeyCheckFailed({ cause }),
  });
  yield* Effect.promise(() => response.body?.cancel() ?? Promise.resolve()).pipe(Effect.ignore);
  if (response.ok) return true;
  if (refused.has(response.status)) return false;
  return yield* new ProviderKeyCheckFailed({ cause: new Error(`The key check answered HTTP ${response.status}.`) });
});

type ProviderVariables = Readonly<Record<string, string>>;

function baseUrl(variables: ProviderVariables, variable: string, fallback: string): string {
  return (variables[variable]?.trim() || process.env[variable]?.trim() || fallback).replace(/\/+$/u, "");
}

export function checkAnthropicApiKey(key: string, variables: ProviderVariables) {
  return checkKey(
    `${baseUrl(variables, "ANTHROPIC_BASE_URL", ANTHROPIC_API_URL)}/v1/models?limit=1`,
    { "x-api-key": key, "anthropic-version": "2023-06-01" },
    new Set([401, 403]),
  );
}

export function checkGeminiApiKey(key: string, variables: ProviderVariables) {
  return checkKey(
    `${baseUrl(variables, "GOOGLE_GEMINI_BASE_URL", GEMINI_API_URL)}/v1beta/models?pageSize=1`,
    { "x-goog-api-key": key },
    new Set([400, 401, 403]),
  );
}
