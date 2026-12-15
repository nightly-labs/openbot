import { Effect, Option, Schema } from "effect";
import {
  type AccountRateLimitGroupResult,
  type AccountRateLimitsReadResult,
  type AccountRateLimitWindowResult,
  bindingWindow,
} from "./protocol";

const QUOTA_PATH = "/teamclaude/quota";
const QUOTA_TIMEOUT_MS = 10_000;
const NOT_TEAMCLAUDE_WAIT_MS = 10 * 60_000;
const NOT_FOUND_STATUS = 404;
const FIVE_HOUR_BUCKET = "fiveHour";
const SHARED_WEEK_BUCKET = "weeklyShared";
const WEEK_BUCKET_PREFIX = "weekly";
const FIVE_HOUR_WINDOW_MINS = 300;
const WEEK_WINDOW_MINS = 10_080;

const Bucket = Schema.Struct({
  utilization: Schema.Number,
  resetAt: Schema.optional(Schema.NullOr(Schema.Number)),
  nextResetAt: Schema.optional(Schema.NullOr(Schema.Number)),
});

const Buckets = Schema.Record(Schema.String, Schema.Unknown);
type Buckets = typeof Buckets.Type;

const Account = Schema.Struct({
  name: Schema.String,
  disabled: Schema.optional(Schema.Boolean),
  buckets: Schema.optional(Buckets),
});

const Quota = Schema.Struct({
  accounts: Schema.Array(Account),
  aggregate: Schema.optional(Buckets),
});
export type TeamClaudeQuota = typeof Quota.Type;

const decodeBucket = Schema.decodeUnknownOption(Bucket);
const decodeQuota = Schema.decodeUnknownOption(Schema.fromJsonString(Quota));

type UsageWindow = AccountRateLimitWindowResult & { usedPercent: number };

const notTeamClaudeUntil = new Map<string, number>();

export function teamClaudeQuotaUrl(baseUrl: string): string | null {
  const url = URL.parse(baseUrl.trim());
  if (!url || (url.protocol !== "http:" && url.protocol !== "https:") || url.hostname === "api.anthropic.com")
    return null;
  return `${url.origin}${url.pathname.replace(/\/+$/, "")}${QUOTA_PATH}`;
}

function usageWindow(value: unknown, windowDurationMins: number): UsageWindow | null {
  const bucket = decodeBucket(value);
  if (Option.isNone(bucket)) return null;
  const reset = bucket.value.resetAt ?? bucket.value.nextResetAt ?? null;
  return {
    usedPercent: Math.round(bucket.value.utilization * 1_000) / 10,
    windowDurationMins,
    resetsAt: reset === null ? null : reset / 1_000,
  };
}

function weeklyWindow(buckets: Buckets, model: string | null): UsageWindow | null {
  const modelName = model?.toLowerCase() ?? "";
  return Object.entries(buckets)
    .filter(([name]) => {
      if (name === SHARED_WEEK_BUCKET) return true;
      const family = name.startsWith(WEEK_BUCKET_PREFIX) ? name.slice(WEEK_BUCKET_PREFIX.length).toLowerCase() : "";
      return family !== "" && modelName.includes(family);
    })
    .map(([, bucket]) => usageWindow(bucket, WEEK_WINDOW_MINS))
    .reduce<UsageWindow | null>(
      (chosen, window) => (window ? (chosen ? bindingWindow(chosen, window) : window) : chosen),
      null,
    );
}

export function teamClaudeRateLimits(quota: TeamClaudeQuota, model: string | null): AccountRateLimitsReadResult | null {
  const groups: AccountRateLimitGroupResult[] = quota.accounts
    .filter((account) => account.disabled !== true)
    .map((account) => ({
      name: account.name,
      models: [],
      primary: usageWindow(account.buckets?.[FIVE_HOUR_BUCKET], FIVE_HOUR_WINDOW_MINS),
      secondary: weeklyWindow(account.buckets ?? {}, model),
    }))
    .filter((group) => group.primary || group.secondary);
  const aggregate = quota.aggregate ?? {};
  const primary = usageWindow(aggregate[FIVE_HOUR_BUCKET], FIVE_HOUR_WINDOW_MINS);
  const secondary = weeklyWindow(aggregate, model);
  if (groups.length === 0 && !primary && !secondary) return null;
  return { rateLimits: { limitId: "claude", primary, secondary }, rateLimitsByLimitId: null, groups };
}

export const readTeamClaudeUsage = Effect.fn("TeamClaude.readUsage")(function* (
  baseUrl: string,
  key: string | null,
  model: string | null,
) {
  const url = teamClaudeQuotaUrl(baseUrl);
  if (!url || (notTeamClaudeUntil.get(url) ?? 0) > Date.now()) return null;
  const answer = yield* Effect.tryPromise(async (signal) => {
    const response = await fetch(url, {
      headers: { ...(key ? { "x-api-key": key } : {}), Accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(QUOTA_TIMEOUT_MS)]),
    });
    if (response.ok) return { status: response.status, text: await response.text() };
    await response.body?.cancel().catch(() => undefined);
    return { status: response.status, text: null };
  }).pipe(Effect.option);
  if (Option.isNone(answer)) return null;
  const { status, text } = answer.value;
  if (text === null && status !== NOT_FOUND_STATUS) return null;
  const quota = text === null ? Option.none() : decodeQuota(text);
  if (Option.isNone(quota)) {
    notTeamClaudeUntil.set(url, Date.now() + NOT_TEAMCLAUDE_WAIT_MS);
    return null;
  }
  notTeamClaudeUntil.delete(url);
  return teamClaudeRateLimits(quota.value, model);
});
