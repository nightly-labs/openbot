import {
  type GoogleAppsUsage,
  googleAppsAllowance,
  googleAppsCallTotal,
  googleAppsPace,
} from "@openbot/contracts/google-apps-usage";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { useHostSetting } from "@/features/servers/model/use-host-setting";
import { useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { useText } from "@/shared/lib/text";

const DAY_MS = 86_400_000;

export interface GoogleAppsMonth {
  total: number;
  allowance: number;
  freeUsed: number;
  paidUsed: number;
  limitCalls: number | null;
  pacedCalls: number | null;
  lastDay: number;
}

export function googleAppsMonthView(usage: GoogleAppsUsage, now: number): GoogleAppsMonth {
  const total = googleAppsCallTotal(usage.calls);
  return {
    total,
    allowance: googleAppsAllowance(usage),
    freeUsed: Math.min(total, usage.freeCalls),
    paidUsed: Math.max(0, total - usage.freeCalls),
    limitCalls: usage.limitCredits === null ? null : usage.freeCalls + usage.limitCredits * usage.callsPerCredit,
    pacedCalls: total > 0 ? googleAppsPace(usage, now).pacedCalls : null,
    lastDay: usage.resetsAt - DAY_MS,
  };
}

export function useGoogleAppsUsage(serverId: string) {
  const { t } = useText();
  const { loadGoogleAppsUsage } = useMobileWorkspaceActions();
  return useHostSetting(
    queryKeys.googleAppsUsage(useQueryScope(), serverId),
    () => loadGoogleAppsUsage(serverId),
    t("mobile.server.googleApps.loadFailed"),
    t("mobile.server.googleApps.limitSaveFailed"),
  );
}
