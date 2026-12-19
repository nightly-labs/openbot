import { analyticsDate, type HostAnalytics } from "@openbot/contracts/ipc";
import { usageProviders } from "./usage-format";

export const API_KEY_PLAN_ID = "api-key";

export interface UsageSubscriptionPlan {
  id: string;
  name: string;
  monthlyUsd: number;
}

export const usageSubscriptionPlans = {
  codex: [
    { id: "chatgpt-free", name: "ChatGPT Free", monthlyUsd: 0 },
    { id: "chatgpt-go", name: "ChatGPT Go", monthlyUsd: 8 },
    { id: "chatgpt-plus", name: "ChatGPT Plus", monthlyUsd: 20 },
    { id: "chatgpt-pro-100", name: "ChatGPT Pro", monthlyUsd: 100 },
    { id: "chatgpt-pro", name: "ChatGPT Pro", monthlyUsd: 200 },
    { id: "chatgpt-pro-500", name: "ChatGPT Pro", monthlyUsd: 500 },
  ],
  claude: [
    { id: "claude-pro", name: "Claude Pro", monthlyUsd: 20 },
    { id: "claude-max-5x", name: "Claude Max", monthlyUsd: 100 },
    { id: "claude-max-20x", name: "Claude Ultra", monthlyUsd: 200 },
  ],
  antigravity: [
    { id: "google-ai-plus", name: "Google AI Plus", monthlyUsd: 4.99 },
    { id: "google-ai-pro", name: "Google AI Pro", monthlyUsd: 19.99 },
    { id: "google-ai-ultra", name: "Google AI Ultra", monthlyUsd: 99.99 },
    { id: "google-ai-ultra-20x", name: "Google AI Ultra", monthlyUsd: 199.99 },
  ],
  grok: [
    { id: "supergrok", name: "SuperGrok", monthlyUsd: 30 },
    { id: "x-super", name: "X Super", monthlyUsd: 100 },
    { id: "x-ultra", name: "X Ultra", monthlyUsd: 200 },
    { id: "supergrok-heavy", name: "SuperGrok Heavy", monthlyUsd: 300 },
  ],
} as const satisfies Record<string, readonly UsageSubscriptionPlan[]>;

export type UsageSavingsProvider = keyof typeof usageSubscriptionPlans;
export type UsagePlanChoices = Partial<Record<UsageSavingsProvider, string>>;

const DEFAULT_PLAN_IDS: UsagePlanChoices = {
  codex: "chatgpt-plus",
  claude: "claude-pro",
  grok: "supergrok",
};

export function isUsageSavingsProvider(value: string): value is UsageSavingsProvider {
  return Object.hasOwn(usageSubscriptionPlans, value);
}

export function usagePlanIds(provider: UsageSavingsProvider): string[] {
  return [...usageSubscriptionPlans[provider].map((plan) => plan.id), API_KEY_PLAN_ID];
}

export function usagePlanId(provider: UsageSavingsProvider, choices: UsagePlanChoices): string | null {
  const chosen = choices[provider];
  return chosen && usagePlanIds(provider).includes(chosen) ? chosen : (DEFAULT_PLAN_IDS[provider] ?? null);
}

export function usageSubscriptionPlan(provider: UsageSavingsProvider, planId: string): UsageSubscriptionPlan | null {
  return usageSubscriptionPlans[provider].find((plan) => plan.id === planId) ?? null;
}

export interface UsageProviderSavings {
  provider: UsageSavingsProvider;
  planId: string;
  plan: UsageSubscriptionPlan | null;
  apiUsd: number;
  paidUsd: number;
  savedUsd: number | null;
}

function periodMonths(days: number): number {
  return days >= 365 ? 12 : days / 30;
}

function collectionStartDate(result: HostAnalytics): string | null {
  const started = new Date(result.collectionStartedAt);
  if (Number.isNaN(started.getTime())) return null;
  try {
    return analyticsDate(started, result.timeZone);
  } catch {
    return null;
  }
}

function collectedDates(result: HostAnalytics): string[] {
  const all = result.daily.map((day) => day.date);
  const started = collectionStartDate(result);
  if (!started) return all;
  const firstCost = result.providerDaily
    .filter((cell) => (cell.estimatedCostUsd ?? 0) > 0)
    .reduce<string | null>((first, cell) => (first === null || cell.date < first ? cell.date : first), null);
  const from = firstCost !== null && firstCost < started ? firstCost : started;
  const collected = all.filter((date) => date >= from);
  return collected.length > 0 ? collected : all;
}

function paidOffDay(result: HostAnalytics, dates: readonly string[], covered: ReadonlySet<string>, planUsd: number) {
  if (planUsd <= 0) return null;
  const daily = new Map<string, number>();
  for (const date of dates) daily.set(date, 0);
  for (const cell of result.providerDaily)
    if (covered.has(cell.provider) && daily.has(cell.date))
      daily.set(cell.date, (daily.get(cell.date) ?? 0) + (cell.estimatedCostUsd ?? 0));
  let total = 0;
  let day = 0;
  for (const [date, cost] of daily) {
    total += cost;
    day += 1;
    if (total >= planUsd) return { date, day };
  }
  return null;
}

export function usageSavings(result: HostAnalytics, choices: UsagePlanChoices) {
  const dates = collectedDates(result);
  const days = Math.max(1, dates.length);
  const months = periodMonths(days);
  const rows: UsageProviderSavings[] = usageProviders(result.models)
    .flatMap((row) => {
      if (!isUsageSavingsProvider(row.provider) || !row.cost) return [];
      const planId = usagePlanId(row.provider, choices) ?? API_KEY_PLAN_ID;
      const plan = usageSubscriptionPlan(row.provider, planId);
      const apiUsd = row.cost;
      const paidUsd = plan ? plan.monthlyUsd * months : apiUsd;
      return [{ provider: row.provider, planId, plan, apiUsd, paidUsd, savedUsd: plan ? apiUsd - paidUsd : null }];
    })
    .sort((a, b) => b.apiUsd - a.apiUsd);
  const covered = rows.filter((row) => row.plan !== null);
  const coveredApiUsd = covered.reduce((sum, row) => sum + row.apiUsd, 0);
  const planUsd = covered.reduce((sum, row) => sum + row.paidUsd, 0);
  const savedUsd = coveredApiUsd - planUsd;
  return {
    rows,
    covered,
    days,
    coveredApiUsd,
    planUsd,
    savedUsd,
    dailyUsd: savedUsd / days,
    yearlyUsd: days >= 365 ? savedUsd : (savedUsd / days) * 365,
    multiple: planUsd > 0 ? coveredApiUsd / planUsd : null,
    paidOff:
      covered.length > 0 ? paidOffDay(result, dates, new Set(covered.map((row) => row.provider)), planUsd) : null,
  };
}

export type UsageSavings = ReturnType<typeof usageSavings>;
