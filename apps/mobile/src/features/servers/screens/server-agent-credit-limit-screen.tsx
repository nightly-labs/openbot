import { isMediaApprovalCredits } from "@openbot/contracts/ipc";
import { useLocalSearchParams } from "expo-router";
import { HostAmountForm, wholeNumberOf } from "@/features/servers/components/host-amount-form";
import { useMediaApprovalCredits } from "@/features/servers/components/server-learning-rows";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { useText } from "@/shared/lib/text";

export function ServerAgentCreditLimitScreen() {
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const available = useMobileWorkspaceSelector((workspace) => workspace.canManageMediaApprovalCredits(serverId));
  if (!available)
    return (
      <ServerUnavailablePage serverId={serverId} permits={(checks) => checks.canManageMediaApprovalCredits(serverId)} />
    );
  return <CreditLimitForm serverId={serverId} />;
}

function CreditLimitForm({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { setMediaApprovalCredits } = useMobileWorkspaceActions();
  const setting = useMediaApprovalCredits(serverId);
  return (
    <HostAmountForm
      label={t("mobile.server.settings.mediaApprovalCredits")}
      unit={t("mobile.server.settings.mediaApprovalCreditsUnit")}
      saved={setting.value?.credits}
      parse={(text) => wholeNumberOf(text, isMediaApprovalCredits)}
      invalidMessage={t("error.team.mediaApprovalCreditsInvalid")}
      setting={setting}
      send={(credits) => setMediaApprovalCredits({ credits }, serverId)}
    />
  );
}
