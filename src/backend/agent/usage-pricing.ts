import type { UsageTokens } from "@openbot/contracts/ipc";

const EFFECTIVE_DATE = "2026-10-21";
const OPENAI = "https://developers.openai.com/api/docs/pricing";
const CLAUDE = "https://platform.claude.com/docs/en/about-claude/pricing";
const GROK = "https://docs.x.ai/developers/pricing";
const GEMINI = "https://ai.google.dev/gemini-api/docs/pricing";
const DEEPSEEK = "https://api-docs.deepseek.com/quick_start/pricing";
interface Rates {
  input: number;
  cached: number;
  cacheWrite?: number;
  output: number;
}
interface Price {
  source: string;
  verified?: string;
  short: Rates;
  long?: Rates & { from: number };
  change?: { on: string; short: Rates };
  /**
   * A provider that bills a lower rate at set hours of the day. `rates` replace the short rates
   * outside `windows`, which are UTC hours `[from, to)` on the listed weekdays (0 is Sunday). A
   * turn whose time cannot be read keeps the short rates, so the estimate stays conservative.
   */
  offPeak?: {
    rates: Rates;
    windows: ReadonlyArray<readonly [number, number]>;
    weekdays: ReadonlyArray<number>;
  };
}
const OPENAI_LONG = 272_001;
const GROK_LONG = 200_000;
const HAIKU_5_5_LONG = 100_001;
const claude = (input: number, cached: number, output: number): Price => ({
  source: CLAUDE,
  short: { input, cached, cacheWrite: input * 2, output },
});
const ANTIGRAVITY_VERIFIED = "2026-10-28";
const DEEPSEEK_VERIFIED = "2026-11-02";
// DeepSeek's peak hours, and the days they fall on. "Off-peak rates are half of the peak rates":
// weekends are outside these weekdays and are therefore off-peak all day.
const DEEPSEEK_PEAK_WINDOWS: ReadonlyArray<readonly [number, number]> = [
  [1, 4],
  [6, 10],
];
const DEEPSEEK_PEAK_WEEKDAYS = [1, 2, 3, 4, 5];
const deepseek = (input: number, cached: number, output: number): Price => ({
  source: DEEPSEEK,
  verified: DEEPSEEK_VERIFIED,
  short: { input, cached, cacheWrite: 0, output },
  offPeak: {
    rates: { input: input / 2, cached: cached / 2, cacheWrite: 0, output: output / 2 },
    windows: DEEPSEEK_PEAK_WINDOWS,
    weekdays: DEEPSEEK_PEAK_WEEKDAYS,
  },
});
const antigravityClaude = (input: number, cached: number, output: number): Price => ({
  source: CLAUDE,
  verified: ANTIGRAVITY_VERIFIED,
  short: { input, cached, output },
});
const PRICES: Readonly<Record<string, Price>> = {
  "codex:gpt-6-astra": {
    source: OPENAI,
    short: { input: 10, cached: 1, cacheWrite: 12.5, output: 50 },
    long: { from: OPENAI_LONG, input: 20, cached: 2, cacheWrite: 25, output: 75 },
  },
  "codex:gpt-6.2-astra": {
    source: OPENAI,
    verified: "2026-11-17",
    short: { input: 8, cached: 0.4, cacheWrite: 10, output: 40 },
    long: { from: OPENAI_LONG, input: 16, cached: 0.8, cacheWrite: 20, output: 60 },
  },
  "codex:gpt-6.2-sol": {
    source: OPENAI,
    verified: "2026-11-17",
    short: { input: 2, cached: 0.1, cacheWrite: 2.5, output: 10 },
    long: { from: OPENAI_LONG, input: 4, cached: 0.2, cacheWrite: 5, output: 15 },
  },
  "codex:gpt-6.1-sol": {
    source: OPENAI,
    short: { input: 2, cached: 0.1, cacheWrite: 2.5, output: 10 },
    long: { from: OPENAI_LONG, input: 4, cached: 0.2, cacheWrite: 5, output: 15 },
  },
  "codex:gpt-6.1-terra": {
    source: OPENAI,
    short: { input: 1, cached: 0.05, cacheWrite: 1.25, output: 5 },
    long: { from: OPENAI_LONG, input: 2, cached: 0.1, cacheWrite: 2.5, output: 7.5 },
  },
  "codex:gpt-6-sol": {
    source: OPENAI,
    short: { input: 2, cached: 0.2, cacheWrite: 2.5, output: 10 },
    long: { from: OPENAI_LONG, input: 4, cached: 0.4, cacheWrite: 5, output: 15 },
  },
  "codex:gpt-6-luna": {
    source: OPENAI,
    short: { input: 0.1, cached: 0.01, cacheWrite: 0.125, output: 0.5 },
    long: { from: OPENAI_LONG, input: 0.2, cached: 0.02, cacheWrite: 0.25, output: 0.75 },
  },
  "codex:gpt-5.6-sol": {
    source: OPENAI,
    short: { input: 4, cached: 0.4, cacheWrite: 5, output: 20 },
    long: { from: OPENAI_LONG, input: 8, cached: 0.8, cacheWrite: 10, output: 30 },
  },
  "codex:gpt-5.6-terra": {
    source: OPENAI,
    short: { input: 2, cached: 0.2, cacheWrite: 2.5, output: 12 },
    long: { from: OPENAI_LONG, input: 4, cached: 0.4, cacheWrite: 5, output: 18 },
  },
  "codex:gpt-5.6-luna": {
    source: OPENAI,
    short: { input: 0.2, cached: 0.02, cacheWrite: 0.25, output: 1.2 },
    long: { from: OPENAI_LONG, input: 0.4, cached: 0.04, cacheWrite: 0.5, output: 1.8 },
  },
  "codex:gpt-5.5": {
    source: OPENAI,
    short: { input: 5, cached: 0.5, cacheWrite: 5, output: 30 },
    long: { from: OPENAI_LONG, input: 10, cached: 1, cacheWrite: 10, output: 45 },
  },
  "grok:grok-4.6": {
    source: GROK,
    short: { input: 2, cached: 0.5, output: 6 },
    long: { from: GROK_LONG, input: 4, cached: 1, output: 12 },
  },
  "grok:grok-build-0.1": {
    source: GROK,
    short: { input: 1, cached: 0.2, output: 2 },
    long: { from: GROK_LONG, input: 2, cached: 0.4, output: 4 },
  },
  "claude:claude-fable-5-2": { ...claude(8, 0.2, 40), verified: "2026-12-04" },
  "claude:claude-fable-5-1": claude(10, 0.25, 50),
  "claude:claude-fable-5": claude(10, 1, 50),
  "claude:claude-opus-5-5": claude(4, 0.2, 20),
  "claude:claude-opus-5": claude(5, 0.5, 25),
  "claude:claude-opus-4-8": claude(5, 0.5, 25),
  "claude:claude-opus-4-7": claude(5, 0.5, 25),
  "claude:claude-opus-4-6": claude(5, 0.5, 25),
  "claude:claude-sonnet-5-5": claude(2, 0.1, 10),
  "claude:claude-sonnet-5": claude(2, 0.2, 10),
  "claude:claude-sonnet-4-6": claude(3, 0.3, 15),
  "claude:claude-haiku-5-5": {
    source: CLAUDE,
    short: { input: 0.1, cached: 0.01, cacheWrite: 0.2, output: 0.5 },
    long: { from: HAIKU_5_5_LONG, input: 0.5, cached: 0.05, cacheWrite: 1, output: 2.5 },
  },
  "claude:claude-haiku-4-5": claude(1, 0.1, 5),
  "antigravity:gemini-4-argon": {
    source: GEMINI,
    verified: ANTIGRAVITY_VERIFIED,
    short: { input: 2, cached: 0.1, output: 10 },
    change: { on: "2026-12-01", short: { input: 4, cached: 0.2, output: 20 } },
  },
  "antigravity:gemini-4-carbon": {
    source: GEMINI,
    verified: "2026-11-27",
    short: { input: 2, cached: 0.1, output: 10 },
    change: { on: "2026-12-01", short: { input: 4, cached: 0.2, output: 20 } },
  },
  "antigravity:gemini-4-hydrogen": {
    source: GEMINI,
    verified: "2026-11-18",
    short: { input: 1.5, cached: 0.075, output: 7.5 },
  },
  "antigravity:gemini-4-neon": {
    source: GEMINI,
    verified: "2026-11-22",
    short: { input: 3, cached: 0.15, output: 15 },
  },
  "antigravity:gemini-3.8-flash": {
    source: GEMINI,
    verified: ANTIGRAVITY_VERIFIED,
    short: { input: 0.75, cached: 0.075, output: 3.75 },
    change: { on: "2027-01-01", short: { input: 1.5, cached: 0.15, output: 7.5 } },
  },
  "antigravity:claude-opus-5-5": antigravityClaude(4, 0.2, 20),
  "antigravity:claude-sonnet-5-5": antigravityClaude(2, 0.1, 10),
  // DeepSeek, read 2026-11-02: one rate for the whole 1M context, and no cache-write charge. It bills
  // off-peak at half these rates, in UTC hours: 01:00-04:00 and 06:00-10:00 are the peak, Monday to
  // Friday, and every other hour is off-peak. Chinese public holidays are off-peak all day too, and
  // are not modelled here, so a turn on one of those days is priced up to 2x high.
  "deepseek:deepseek-flash": deepseek(0.3, 0.006, 1.2),
  "deepseek:deepseek-v4-pro": deepseek(1.32, 0.044, 3.96),
};

function priceOf(provider: string, model: string): Price | undefined {
  const price = PRICES[`${provider}:${provider === "claude" ? model.replace(/\[1m\]$/, "") : model}`];
  if (price || provider !== "antigravity") return price;
  const effort = /-(minimal|low|medium|high)$/.exec(model);
  return effort ? PRICES[`${provider}:${model.slice(0, effort.index)}`] : undefined;
}
// The machine's own time zone never enters: the schedule is in UTC, and so is every `occurredAt`.
function isOffPeak(schedule: Price["offPeak"], occurredAt: string): boolean {
  if (!schedule) return false;
  const at = new Date(occurredAt);
  if (Number.isNaN(at.getTime())) return false;
  if (!schedule.weekdays.includes(at.getUTCDay())) return true;
  const hour = at.getUTCHours() + at.getUTCMinutes() / 60 + at.getUTCSeconds() / 3600;
  return !schedule.windows.some(([from, to]) => hour >= from && hour < to);
}

export function inputPrice(provider: string, model: string): number | null {
  return priceOf(provider, model)?.short.input ?? null;
}

interface UsageCostEstimate {
  cost: number | null;
  basis: string | null;
}
const TOKEN_KEYS = ["uncachedInput", "cachedInput", "cacheCreation", "output"] as const;

function requestInput(tokens: UsageTokens): number | null {
  const { uncachedInput, cachedInput, cacheCreation } = tokens;
  return uncachedInput === null || cachedInput === null || cacheCreation === null
    ? null
    : uncachedInput + cachedInput + cacheCreation;
}

function estimateEachRequest(
  provider: string,
  model: string,
  tokens: UsageTokens,
  requests: readonly UsageTokens[],
  occurredAt: string,
): UsageCostEstimate {
  const unpriced = { cost: null, basis: null };
  const sumsMatch = TOKEN_KEYS.every(
    (key) =>
      requests.reduce<number | null>((sum, request) => {
        const value = request[key];
        return sum === null || value === null ? null : sum + value;
      }, 0) === tokens[key],
  );
  if (!sumsMatch) return unpriced;
  const estimates = requests.map((request) =>
    estimateUsageCost(provider, model, request, requestInput(request), null, occurredAt),
  );
  let cost = 0;
  const bases = new Set<string>();
  for (const estimate of estimates) {
    if (estimate.cost === null || estimate.basis === null) return unpriced;
    cost += estimate.cost;
    bases.add(estimate.basis);
  }
  const [basis, ...otherBases] = bases;
  return { cost, basis: otherBases.length === 0 ? (basis ?? null) : `[${[...bases].join(",")}]` };
}

export function estimateUsageCost(
  provider: string,
  model: string,
  tokens: UsageTokens,
  lastRequestInputTokens: number | null,
  requests: readonly UsageTokens[] | null = null,
  occurredAt: string = new Date().toISOString(),
): UsageCostEstimate {
  const price = priceOf(provider, model);
  if (
    !price ||
    tokens.uncachedInput === null ||
    tokens.cachedInput === null ||
    tokens.cacheCreation === null ||
    tokens.output === null
  )
    return { cost: null, basis: null };
  const input = tokens.uncachedInput + tokens.cachedInput + tokens.cacheCreation;
  const long = price.long;
  const allRequestsLong =
    long !== undefined &&
    requests !== null &&
    requests.length > 0 &&
    requests.every((request) => (requestInput(request) ?? 0) >= long.from);
  const context =
    !long || input < long.from ? "short" : input === lastRequestInputTokens || allRequestsLong ? "long" : null;
  if (context === null && requests) return estimateEachRequest(provider, model, tokens, requests, occurredAt);
  const changed = price.change && occurredAt >= price.change.on ? price.change : null;
  // DeepSeek lists one rate for the whole context, so its off-peak rates are the short ones halved.
  const offPeak = context === "short" && isOffPeak(price.offPeak, occurredAt);
  const rates =
    context === "short"
      ? offPeak && price.offPeak
        ? price.offPeak.rates
        : (changed?.short ?? price.short)
      : context === "long"
        ? long
        : null;
  if (!rates || (tokens.cacheCreation !== 0 && rates.cacheWrite === undefined)) return { cost: null, basis: null };
  return {
    cost:
      (tokens.uncachedInput * rates.input +
        tokens.cachedInput * rates.cached +
        tokens.cacheCreation * (rates.cacheWrite ?? 0) +
        tokens.output * rates.output) /
      1_000_000,
    basis: JSON.stringify({
      effectiveDate: changed?.on ?? price.verified ?? EFFECTIVE_DATE,
      model,
      context,
      ...(price.offPeak === undefined ? {} : { period: offPeak ? "off-peak" : "peak" }),
      input: rates.input,
      cached: rates.cached,
      ...(rates.cacheWrite === undefined ? {} : { cacheWrite: rates.cacheWrite }),
      output: rates.output,
      source: price.source,
    }),
  };
}
