import { router } from "expo-router";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { type UnavailableCause, UnavailableView } from "@/shared/components/states/state-views";
import { useText } from "@/shared/lib/text";

export function ServerUnavailableView({
  serverId,
  cause,
  title,
  message,
}: {
  serverId: string;
  cause: UnavailableCause;
  title?: string;
  message?: string;
}) {
  const { t } = useText();
  const canOpenUpdates = useMobileWorkspaceSelector((workspace) => workspace.serverUpdateAccess(serverId) !== null);
  const offersUpdates = cause === "update" && canOpenUpdates;
  return (
    <UnavailableView
      cause={cause}
      title={title}
      message={message}
      actionLabel={offersUpdates ? t("mobile.server.openUpdates") : undefined}
      onAction={
        offersUpdates ? () => router.push({ pathname: "/server-settings/updates", params: { serverId } }) : undefined
      }
    />
  );
}
