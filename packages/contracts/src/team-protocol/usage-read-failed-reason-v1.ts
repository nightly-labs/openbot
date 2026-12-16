import { isAccountUsageReadFailedReason } from "../ipc-agent-status";
import { isDynamicRecord } from "../runtime-values";
import type { TeamProtocolV8BaseJsonValue } from "./v8-base";

export const TEAM_USAGE_READ_FAILED_REASON_CAPABILITY = "usage-read-failed-reason-v1";

export function withUsageReadFailedReason(
  projected: TeamProtocolV8BaseJsonValue,
  source: unknown,
): TeamProtocolV8BaseJsonValue {
  if (!isDynamicRecord(projected) || !Array.isArray(projected.limits)) return projected;
  if (!isDynamicRecord(source) || !Array.isArray(source.limits)) return projected;
  const sourceLimits: unknown[] = source.limits;
  const limits = projected.limits.map((limit, index) => {
    const from = sourceLimits[index];
    if (!isDynamicRecord(limit) || limit.readFailed !== true || !isDynamicRecord(from) || from.id !== limit.id)
      return limit;
    return isAccountUsageReadFailedReason(from.readFailedReason)
      ? { ...limit, readFailedReason: from.readFailedReason }
      : limit;
  });
  return { ...projected, limits };
}

export function withUsageEventReadFailedReason(
  projected: TeamProtocolV8BaseJsonValue,
  source: unknown,
): TeamProtocolV8BaseJsonValue {
  if (!isDynamicRecord(projected) || projected.type !== "usage-changed" || !isDynamicRecord(source)) return projected;
  if (projected.usage === undefined) return projected;
  return { ...projected, usage: withUsageReadFailedReason(projected.usage, source.usage) };
}
