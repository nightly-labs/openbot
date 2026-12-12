import { Effect, Option, Schema } from "effect";
import { type AccountRateLimitsReadResult, type AccountRateLimitWindowResult, getArray } from "./protocol";

const MINIMAX_GLOBAL_API = "https://api.minimax.io";
const MINIMAX_USAGE_TIMEOUT_MS = 10_000;
const FIVE_HOUR_WINDOW_MINS = 300;
const WEEKLY_WINDOW_MINS = 10_080;

const NO_USAGE: AccountRateLimitsReadResult = { rateLimits: null, rateLimitsByLimitId: null };

class MiniMaxUsageFailed extends Schema.TaggedError<MiniMaxUsageFailed>()("MiniMaxUsageFailed", {
  cause: Schema.Defect(),
}) {}

const Remain = Schema.Struct({
  current_interval_used_percent: Schema.optional(Schema.String),
  current_interval_status: Schema.optional(Schema.Finite),
  end_time: Schema.optional(Schema.Finite),
  current_weekly_used_percent: Schema.optional(Schema.String),
  current_weekly_status: Schema.optional(Schema.Finite),
  weekly_end_time: Schema.optional(Schema.Finite),
});

const Response = Schema.Struct({
  model_remains: Schema.optional(Schema.Array(Schema.Unknown)),
  base_resp: Schema.optional(Schema.Struct({ status_code: Schema.optional(Schema.Finite) })),
});

export function minimaxApiBase(env: NodeJS.ProcessEnv): string {
  return env.MINIMAX_API_BASE_URL?.trim() || MINIMAX_GLOBAL_API;
}

function percentText(value: string | undefined): number | null {
  const match = value?.trim().match(/^(\d+(?:\.\d+)?)\s*%?$/u);
  if (!match?.[1]) return null;
  return Math.max(0, Math.min(100, Number(match[1])));
}

function window(
  usedPercent: number | null,
  status: number | undefined,
  resetsAtMs: number | undefined,
  windowDurationMins: number,
): AccountRateLimitWindowResult | null {
  if (usedPercent === null || status === 3) return null;
  return {
    usedPercent,
    windowDurationMins,
    resetsAt: resetsAtMs !== undefined && resetsAtMs > 0 ? resetsAtMs / 1_000 : null,
  };
}

function minimaxRateLimits(value: unknown): AccountRateLimitsReadResult {
  const decoded = Schema.decodeUnknownOption(Response)(value);
  if (Option.isNone(decoded)) return NO_USAGE;
  const entry = getArray(decoded.value, "model_remains")[0];
  const remains = Schema.decodeUnknownOption(Remain)(entry ?? {});
  if (Option.isNone(remains)) return NO_USAGE;
  const primary = window(
    percentText(remains.value.current_interval_used_percent),
    remains.value.current_interval_status,
    remains.value.end_time,
    FIVE_HOUR_WINDOW_MINS,
  );
  const secondary = window(
    percentText(remains.value.current_weekly_used_percent),
    remains.value.current_weekly_status,
    remains.value.weekly_end_time,
    WEEKLY_WINDOW_MINS,
  );
  if (!primary && !secondary) return NO_USAGE;
  return {
    rateLimits: { limitId: "minimax", primary, secondary },
    rateLimitsByLimitId: null,
  };
}

const fetchRemains = Effect.fn("MiniMax.fetchRemains")(function* (apiBase: string, key: string) {
  return yield* Effect.acquireUseRelease(
    Effect.sync(() => new AbortController()),
    (controller) =>
      Effect.gen(function* () {
        const response = yield* Effect.tryPromise({
          try: () =>
            fetch(`${apiBase}/backend/account/token_plan/remains_percent`, {
              headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
              redirect: "error",
              signal: AbortSignal.any([controller.signal, AbortSignal.timeout(MINIMAX_USAGE_TIMEOUT_MS)]),
            }),
          catch: (cause) => new MiniMaxUsageFailed({ cause }),
        });
        if (response.status === 401 || response.status === 403 || response.status === 404) return null;
        if (!response.ok)
          return yield* new MiniMaxUsageFailed({
            cause: new Error(`MiniMax usage returned HTTP ${response.status}.`),
          });
        return yield* Effect.tryPromise({
          try: (): Promise<unknown> => response.json(),
          catch: (cause) => new MiniMaxUsageFailed({ cause }),
        });
      }),
    (controller) => Effect.sync(() => controller.abort()),
  );
});

export const readMiniMaxUsage = Effect.fn("MiniMax.readUsage")(function* (env: NodeJS.ProcessEnv) {
  const key = env.MCODE_PROVIDER_API_KEY?.trim();
  if (!key) return NO_USAGE;
  const usage = yield* fetchRemains(minimaxApiBase(env), key);
  return usage === null ? NO_USAGE : minimaxRateLimits(usage);
});

export const checkMiniMaxApiKey = Effect.fn("MiniMax.checkKey")(function* (key: string) {
  const response = yield* fetchRemains(minimaxApiBase(process.env), key).pipe(
    Effect.mapError((failure) => ({ cause: failure.cause })),
  );
  if (response === null) return false;
  const decoded = Schema.decodeUnknownOption(Response)(response);
  if (Option.isNone(decoded))
    return yield* Effect.fail({ cause: new Error("The MiniMax usage answer did not decode.") });
  return decoded.value.base_resp?.status_code === 0;
});
