import type { HostProviderAccountModels, HostProviderAccounts } from "../ipc-agent-status";
import { withHostProviderAccountModels } from "../ipc-provider-admin";
import { isDynamicRecord } from "../runtime-values";
import {
  type ProviderAccountPoolStrategyRow,
  withProviderAccountPoolStrategies,
} from "./provider-account-pool-strategy-v1";

export const PROVIDER_ACCOUNTS_EVENTS_CAPABILITY = "provider-accounts-events-v1";

export const PROVIDER_ACCOUNTS_PARTS = ["accounts", "models", "pools", "poolStrategies", "liveVoice"] as const;

export type ProviderAccountsPart = (typeof PROVIDER_ACCOUNTS_PARTS)[number];

export type ProviderAccountsReload = "all" | readonly ProviderAccountsPart[];

export type ProviderAccountsEvent = { type: "provider-accounts-changed"; parts: ProviderAccountsReload };

export interface HostProviderAccountParts {
  accounts: HostProviderAccounts;
  models: HostProviderAccountModels | null;
  pools: NonNullable<HostProviderAccounts["pools"]> | null;
  poolStrategies: ProviderAccountPoolStrategyRow[] | null;
  liveVoice: { accountId: string | null } | null;
}

const PART_NAMES: readonly string[] = PROVIDER_ACCOUNTS_PARTS;
const PARTS_LIMIT = 32;
const PART_NAME_LIMIT = 64;

function isProviderAccountsPart(value: string): value is ProviderAccountsPart {
  return PART_NAMES.includes(value);
}

export function providerAccountsReload(value: unknown): ProviderAccountsReload | null {
  if (value === "all") return "all";
  if (!Array.isArray(value) || value.length === 0 || value.length > PARTS_LIMIT) return null;
  const parts: ProviderAccountsPart[] = [];
  let unknownPart = false;
  for (const part of value) {
    if (typeof part !== "string" || part.length === 0 || part.length > PART_NAME_LIMIT) return null;
    if (!isProviderAccountsPart(part)) unknownPart = true;
    else if (!parts.includes(part)) parts.push(part);
  }
  return unknownPart ? "all" : parts;
}

export function isProviderAccountsReload(value: unknown): value is ProviderAccountsReload {
  const reload = providerAccountsReload(value);
  return (
    reload !== null && (reload === "all" ? value === "all" : Array.isArray(value) && reload.length === value.length)
  );
}

export function providerAccountsEvent(value: unknown): ProviderAccountsEvent | null {
  if (!isDynamicRecord(value) || value.type !== "provider-accounts-changed") return null;
  const parts = providerAccountsReload(value.parts);
  return parts === null ? null : { type: "provider-accounts-changed", parts };
}

export function providerAccountPartsToLoad(
  reload: ProviderAccountsReload,
  previous: HostProviderAccountParts | null,
): ReadonlySet<ProviderAccountsPart> {
  return new Set(previous === null || reload === "all" ? PROVIDER_ACCOUNTS_PARTS : reload);
}

export function mergeHostProviderAccountParts(parts: HostProviderAccountParts): HostProviderAccounts {
  const withModels = parts.models ? withHostProviderAccountModels(parts.accounts, parts.models) : parts.accounts;
  const withPools = parts.pools
    ? {
        ...withModels,
        pools: parts.poolStrategies
          ? withProviderAccountPoolStrategies(parts.pools, parts.poolStrategies)
          : parts.pools,
      }
    : withModels;
  return parts.liveVoice ? { ...withPools, liveVoiceAccount: parts.liveVoice.accountId } : withPools;
}
