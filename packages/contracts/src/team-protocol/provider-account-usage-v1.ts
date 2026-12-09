import { isAccountUsageReadFailedReason } from "../ipc-agent-status";
import { isDynamicRecord } from "../runtime-values";
import { PROVIDER_ACCOUNTS_ROUTES } from "./provider-accounts-v1";
import { withUsageGroups } from "./usage-groups-v1";
import { withUsageReadFailedReason } from "./usage-read-failed-reason-v1";
import { withUsageReadFailed } from "./usage-read-failed-v1";
import { withUsageTertiary } from "./usage-tertiary-v1";
import type { TeamProtocolV8BaseJsonValue } from "./v8-base";

export const PROVIDER_ACCOUNT_USAGE_CAPABILITY = "provider-account-usage-v1";

export type ProviderAccountUsageMode = "send" | "receive" | "off";

export function providerAccountUsageSendMode(peerHasCapability: boolean): ProviderAccountUsageMode {
  return peerHasCapability ? "send" : "off";
}

export function isProviderAccountUsageRoute(path: string): boolean {
  return new URL(path, "http://openbot.invalid").pathname === PROVIDER_ACCOUNTS_ROUTES.usage;
}

interface AccountUsageSource {
  limits: unknown[];
}

function sameAccountLimits(projected: TeamProtocolV8BaseJsonValue, source: unknown): AccountUsageSource | null {
  if (!isDynamicRecord(projected) || !Array.isArray(projected.limits)) return null;
  if (!isDynamicRecord(source) || !Array.isArray(source.limits)) return null;
  const projectedLimits: unknown[] = projected.limits;
  const sourceLimits: unknown[] = source.limits;
  return {
    limits: sourceLimits.map((from, index) => {
      const limit = projectedLimits[index];
      return isDynamicRecord(from) && isDynamicRecord(limit) && from.accountId === limit.accountId ? from : null;
    }),
  };
}

function requireReadFailedReasons(decoded: TeamProtocolV8BaseJsonValue, source: unknown): void {
  if (!isDynamicRecord(decoded) || !Array.isArray(decoded.limits)) return;
  if (!isDynamicRecord(source) || !Array.isArray(source.limits)) return;
  const sourceLimits: unknown[] = source.limits;
  decoded.limits.forEach((limit, index) => {
    const from = sourceLimits[index];
    if (!isDynamicRecord(from) || from.readFailedReason === undefined) return;
    if (isDynamicRecord(limit) && limit.readFailed === true && isAccountUsageReadFailedReason(from.readFailedReason))
      return;
    throw new Error("Invalid usage read state.");
  });
}

export function withProviderAccountUsage(
  projected: TeamProtocolV8BaseJsonValue,
  source: unknown,
  mode: ProviderAccountUsageMode,
): TeamProtocolV8BaseJsonValue {
  if (mode === "off") return projected;
  const sending = mode === "send";
  const matched = sameAccountLimits(projected, source);
  const usage = withUsageReadFailed(
    withUsageGroups(withUsageTertiary(projected, matched, sending), matched, sending),
    matched,
    sending,
  );
  if (!sending) requireReadFailedReasons(usage, matched);
  return withUsageReadFailedReason(usage, matched);
}
