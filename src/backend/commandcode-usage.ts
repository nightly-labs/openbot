import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Effect, Option, Schema } from "effect";
import { commandCodeHomeDirectory } from "./process-confinement";
import type { AccountRateLimitsReadResult, AccountRateLimitWindowResult } from "./protocol";

const COMMAND_CODE_API_ENDPOINTS = {
  prod: "https://api.commandcode.ai",
  staging: "https://staging-api.commandcode.ai",
  local: "http://localhost:9090",
} as const;
const WHOAMI_PATH = "/alpha/whoami";
const CREDITS_PATH = "/alpha/billing/credits";
const COMMAND_CODE_USAGE_TIMEOUT_MS = 10_000;
const FIVE_HOUR_WINDOW_MINS = 300;
const WEEKLY_WINDOW_MINS = 10_080;

const NO_USAGE: AccountRateLimitsReadResult = { rateLimits: null, rateLimitsByLimitId: null };

class CommandCodeUsageFailed extends Schema.TaggedError<CommandCodeUsageFailed>()("CommandCodeUsageFailed", {
  cause: Schema.Defect(),
}) {}

/**
 * The CLI picks its API host from `--local`/`--staging`, then `COMMANDCODE_API_ENV`, then prod, and
 * with `COMMANDCODE_SANDBOX=true` a custom `COMMANDCODE_API_URL` wins outright. ACP is launched
 * without argv flags, so only the environment can move it. `local` also honours a port offset that
 * lives in `dev-ports.json`; that file is not part of the provider state, so this reader leaves the
 * local host at its default port.
 *
 * The override is a raw environment string, so it can be malformed (`not-a-url`) or missing its
 * scheme (`127.0.0.1:1234`). Validate it here instead of letting a later `new URL` throw outside the
 * Effect: an uncaught throw is a defect, and the runtime reads usage for every provider in one
 * `Effect.forEach`, so one defect would blank the usage panel for all of them. A bad override counts
 * as absent, so the environment default applies and production stays the fallback.
 */
function commandCodeApiEndpoint(env: NodeJS.ProcessEnv = process.env): string {
  const custom = env.COMMANDCODE_API_URL?.trim();
  if (env.COMMANDCODE_SANDBOX === "true" && custom && isHttpUrl(custom)) return custom.replace(/\/+$/u, "");
  const selected = env.COMMANDCODE_API_ENV?.trim();
  const apiEnv = selected === "local" || selected === "staging" || selected === "prod" ? selected : "prod";
  return COMMAND_CODE_API_ENDPOINTS[apiEnv];
}

function isHttpUrl(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const { protocol } = new URL(value);
  return protocol === "https:" || protocol === "http:";
}

// The CLI keeps one credential file per API environment: prod reads `auth.json`, while staging and
// local read `auth.staging.json` and `auth.local.json`. Reading the wrong one silently answers "no
// usage" for a signed-in account.
const COMMAND_CODE_AUTH_FILES = {
  prod: "auth.json",
  staging: "auth.staging.json",
  local: "auth.local.json",
} as const;

function commandCodeApiEnv(env: NodeJS.ProcessEnv = process.env): keyof typeof COMMAND_CODE_AUTH_FILES {
  const selected = env.COMMANDCODE_API_ENV?.trim();
  return selected === "local" || selected === "staging" ? selected : "prod";
}

const CommandCodeAuth = Schema.Struct({ apiKey: Schema.optional(Schema.NullOr(Schema.String)) });
const decodeCommandCodeAuth = Schema.decodeUnknownOption(Schema.fromJsonString(CommandCodeAuth));

const readCommandCodeUsageKey = Effect.fn("CommandCode.readUsageKey")(function* (env: NodeJS.ProcessEnv = process.env) {
  const fromEnvironment = env.COMMAND_CODE_API_KEY?.trim();
  if (fromEnvironment) return fromEnvironment;
  const text = yield* Effect.tryPromise({
    try: () => readFile(join(commandCodeHomeDirectory(env), COMMAND_CODE_AUTH_FILES[commandCodeApiEnv(env)]), "utf8"),
    catch: (cause) => new CommandCodeUsageFailed({ cause }),
  }).pipe(Effect.option);
  if (Option.isNone(text)) return null;
  const auth = decodeCommandCodeAuth(text.value);
  return Option.isSome(auth) && auth.value.apiKey ? auth.value.apiKey : null;
});

const fetchCommandCode = Effect.fn("CommandCode.fetchUsage")(function* (url: string, apiKey: string) {
  return yield* Effect.acquireUseRelease(
    Effect.sync(() => new AbortController()),
    (controller) =>
      Effect.gen(function* () {
        const response = yield* Effect.tryPromise({
          try: () =>
            fetch(url, {
              headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
              redirect: "error",
              signal: AbortSignal.any([controller.signal, AbortSignal.timeout(COMMAND_CODE_USAGE_TIMEOUT_MS)]),
            }),
          catch: (cause) => new CommandCodeUsageFailed({ cause }),
        });
        if (response.status === 401 || response.status === 403) return null;
        if (!response.ok)
          return yield* new CommandCodeUsageFailed({
            cause: new Error(`Command Code usage returned HTTP ${response.status}.`),
          });
        return yield* Effect.tryPromise({
          try: (): Promise<unknown> => response.json(),
          catch: (cause) => new CommandCodeUsageFailed({ cause }),
        });
      }),
    (controller) => Effect.sync(() => controller.abort()),
  );
});

const Whoami = Schema.Struct({
  org: Schema.optional(
    Schema.NullOr(
      Schema.Struct({
        id: Schema.optional(Schema.NullOr(Schema.String)),
      }),
    ),
  ),
});
const decodeWhoami = Schema.decodeUnknownOption(Whoami);

function commandCodeOrgId(value: unknown): string | null {
  const decoded = decodeWhoami(value);
  if (Option.isNone(decoded)) return null;
  return decoded.value.org?.id?.trim() || null;
}

const Count = Schema.Finite;
const WindowUsage = Schema.Struct({
  used: Count,
  cap: Count,
  resetAt: Schema.optional(Schema.NullOr(Count)),
});
const CreditsResponse = Schema.Struct({
  credits: Schema.optional(
    Schema.Struct({
      monthlyCredits: Schema.optional(Schema.NullOr(Count)),
      purchasedCredits: Schema.optional(Schema.NullOr(Count)),
      freeCredits: Schema.optional(Schema.NullOr(Count)),
    }),
  ),
  windowLimits: Schema.optional(
    Schema.Struct({
      fiveHour: Schema.optional(Schema.NullOr(WindowUsage)),
      weekly: Schema.optional(Schema.NullOr(WindowUsage)),
    }),
  ),
});

function usageWindow(
  window: typeof WindowUsage.Type | null | undefined,
  windowDurationMins: number,
): AccountRateLimitWindowResult | null {
  if (!window || !Number.isFinite(window.cap) || window.cap <= 0) return null;
  return {
    usedPercent: Math.max(0, Math.min(100, (window.used / window.cap) * 100)),
    windowDurationMins,
    resetsAt:
      typeof window.resetAt === "number" && Number.isFinite(window.resetAt) ? Math.floor(window.resetAt / 1_000) : null,
  };
}

export function commandCodeRateLimits(value: unknown): AccountRateLimitsReadResult {
  const decoded = Schema.decodeUnknownOption(CreditsResponse)(value);
  if (Option.isNone(decoded)) return NO_USAGE;
  const credits = decoded.value.credits;
  const windows = decoded.value.windowLimits;
  const primary = usageWindow(windows?.fiveHour, FIVE_HOUR_WINDOW_MINS);
  const secondary = usageWindow(windows?.weekly, WEEKLY_WINDOW_MINS);
  if (!primary && !secondary) return NO_USAGE;
  // Only purchased and free credits bypass the plan windows. Monthly plan credits are the window allowance itself.
  const available = credits
    ? [credits.purchasedCredits, credits.freeCredits].some((amount) => typeof amount === "number" && amount > 0)
    : undefined;
  return {
    rateLimits: {
      limitId: "commandcode",
      primary,
      secondary,
      ...(available === undefined ? {} : { credits: { available } }),
    },
    rateLimitsByLimitId: null,
  };
}

// `endpoint` is already validated in `commandCodeApiEndpoint`; the guard here keeps a future caller
// from turning a bad base into a defect, which is a typed failure instead.
function apiUrl(endpoint: string, path: string, params: Record<string, string> = {}): string | null {
  const base = URL.canParse(`${endpoint}${path}`) ? new URL(`${endpoint}${path}`) : null;
  if (!base) return null;
  for (const [name, value] of Object.entries(params)) base.searchParams.set(name, value);
  return base.toString();
}

export const readCommandCodeUsage = Effect.fn("CommandCode.readUsage")(function* (
  env: NodeJS.ProcessEnv = process.env,
) {
  const apiKey = yield* readCommandCodeUsageKey(env);
  if (!apiKey) return NO_USAGE;
  const endpoint = commandCodeApiEndpoint(env);
  const whoamiUrl = apiUrl(endpoint, WHOAMI_PATH, { limits: "1" });
  if (!whoamiUrl) return NO_USAGE;
  const whoami = yield* fetchCommandCode(whoamiUrl, apiKey).pipe(Effect.option);
  if (Option.isSome(whoami) && whoami.value === null) return NO_USAGE;
  const orgId = Option.isSome(whoami) ? commandCodeOrgId(whoami.value) : null;
  const creditsUrl = apiUrl(endpoint, CREDITS_PATH, orgId ? { orgId } : {});
  if (!creditsUrl) return NO_USAGE;
  const credits = yield* fetchCommandCode(creditsUrl, apiKey);
  return credits === null ? NO_USAGE : commandCodeRateLimits(credits);
});
