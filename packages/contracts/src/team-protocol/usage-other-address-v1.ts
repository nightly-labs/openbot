import { type AccountUsage, isAccountUsageUnreportedReason } from "../ipc-agent-status";
import { isDynamicRecord } from "../runtime-values";
import type { TeamProtocolV8BaseJsonValue } from "./v8-base";

export const TEAM_USAGE_OTHER_ADDRESS_CAPABILITY = "usage-other-address-v1";

export function usageWithoutOtherAddress(usage: AccountUsage): AccountUsage {
  return usage.limits.some((limit) => limit.unreportedReason !== undefined)
    ? { ...usage, limits: usage.limits.filter((limit) => limit.unreportedReason === undefined) }
    : usage;
}

export function withUsageOtherAddress(
  projected: TeamProtocolV8BaseJsonValue,
  source: unknown,
): TeamProtocolV8BaseJsonValue {
  if (!isDynamicRecord(projected) || !Array.isArray(projected.limits)) return projected;
  if (!isDynamicRecord(source) || !Array.isArray(source.limits)) return projected;
  const sourceLimits: unknown[] = source.limits;
  const limits = projected.limits.map((limit, index) => {
    const from = sourceLimits[index];
    if (!isDynamicRecord(limit) || !isDynamicRecord(from) || from.id !== limit.id) return limit;
    if (limit.primary !== null || limit.secondary !== null || limit.readFailed !== undefined) return limit;
    return isAccountUsageUnreportedReason(from.unreportedReason)
      ? { ...limit, unreportedReason: from.unreportedReason }
      : limit;
  });
  return { ...projected, limits };
}

export function withUsageEventOtherAddress(
  projected: TeamProtocolV8BaseJsonValue,
  source: unknown,
): TeamProtocolV8BaseJsonValue {
  if (!isDynamicRecord(projected) || projected.type !== "usage-changed" || !isDynamicRecord(source)) return projected;
  if (projected.usage === undefined) return projected;
  return { ...projected, usage: withUsageOtherAddress(projected.usage, source.usage) };
}
