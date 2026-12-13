import { isUsageSavingsProvider, type UsagePlanChoices, usagePlanIds } from "@openbot/ui/features/usage/usage-savings";
import { z } from "zod";

export type UsagePlansByServer = Record<string, UsagePlanChoices>;

const USAGE_PLANS_STORAGE_KEY = "openbot:usage-plans:v1";

type UsagePlansStorage = Pick<Storage, "getItem" | "setItem">;

const plansSchema = z.record(z.string(), z.record(z.string(), z.string()).catch({}));

function validChoices(choices: Record<string, string>): UsagePlanChoices {
  const valid: UsagePlanChoices = {};
  for (const [provider, planId] of Object.entries(choices))
    if (isUsageSavingsProvider(provider) && usagePlanIds(provider).includes(planId)) valid[provider] = planId;
  return valid;
}

export function readUsagePlans(storage: UsagePlansStorage = window.localStorage): UsagePlansByServer {
  try {
    const parsed = plansSchema.safeParse(JSON.parse(storage.getItem(USAGE_PLANS_STORAGE_KEY) ?? "{}"));
    if (!parsed.success) return {};
    return Object.fromEntries(
      Object.entries(parsed.data).flatMap(([serverId, choices]) =>
        serverId.trim() ? [[serverId, validChoices(choices)]] : [],
      ),
    );
  } catch {
    return {};
  }
}

export function writeUsagePlans(plans: UsagePlansByServer, storage: UsagePlansStorage = window.localStorage): void {
  try {
    storage.setItem(USAGE_PLANS_STORAGE_KEY, JSON.stringify(plans));
  } catch {}
}

const USAGE_SAVINGS_COLLAPSED_STORAGE_KEY = "openbot:usage-savings-collapsed:v1";

export function readUsageSavingsCollapsed(storage: UsagePlansStorage = window.localStorage): boolean {
  try {
    return storage.getItem(USAGE_SAVINGS_COLLAPSED_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function writeUsageSavingsCollapsed(collapsed: boolean, storage: UsagePlansStorage = window.localStorage): void {
  try {
    storage.setItem(USAGE_SAVINGS_COLLAPSED_STORAGE_KEY, String(collapsed));
  } catch {}
}
