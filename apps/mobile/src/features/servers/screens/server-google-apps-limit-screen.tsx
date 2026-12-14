import { GOOGLE_APPS_LIMIT_MAX, isGoogleAppsLimit } from "@openbot/contracts/google-apps-usage";
import { useLocalSearchParams } from "expo-router";
import { HostAmountForm, wholeNumberOf } from "@/features/servers/components/host-amount-form";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { useGoogleAppsUsage } from "@/features/servers/model/use-google-apps-usage";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { useText } from "@/shared/lib/text";

export function ServerGoogleAppsLimitScreen() {
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const available = useMobileWorkspaceSelector((workspace) => workspace.canManageGoogleAppsUsage(serverId));
  if (!available)
    return (
      <ServerUnavailablePage serverId={serverId} permits={(checks) => checks.canManageGoogleAppsUsage(serverId)} />
    );
  return <GoogleAppsLimitForm serverId={serverId} />;
}

function GoogleAppsLimitForm({ serverId }: { serverId: string }) {
  const { t, format } = useText();
  const { setGoogleAppsLimit } = useMobileWorkspaceActions();
  const setting = useGoogleAppsUsage(serverId);
  return (
    <HostAmountForm
      label={t("mobile.server.googleApps.limitAmount")}
      unit={t("mobile.server.googleApps.creditsUnit")}
      saved={setting.value?.limitCredits ?? undefined}
      parse={(text) => wholeNumberOf(text, isGoogleAppsLimit)}
      invalidMessage={t("mobile.server.googleApps.limitInvalid", { max: format.number(GOOGLE_APPS_LIMIT_MAX) })}
      setting={setting}
      send={(limitCredits) => setGoogleAppsLimit({ limitCredits }, serverId)}
    />
  );
}
