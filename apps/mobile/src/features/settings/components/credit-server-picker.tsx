import type { CreditServerWallet } from "@openbot/contracts/credits";
import { router } from "expo-router";
import { Typography } from "heroui-native";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";
import { ServerAvatar } from "@/features/servers/components/server-avatar";
import { CreditCountUp } from "@/features/settings/components/credit-count-up";
import { CreditExpiringText } from "@/features/settings/components/credit-expiring-text";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { useCreditMoveHighlight } from "@/features/settings/model/credit-move-highlight";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { useText } from "@/shared/lib/text";
import { MIRROR_IN_RTL } from "@/shared/lib/text-direction";
import { ChevronRight, Server } from "@/shared/ui/icons";

const ROW_AVATAR_SIZE = 20;
const HIGHLIGHT_MAX_AGE_MS = 5000;

export function CreditServerPicker({ wallets }: { wallets: readonly CreditServerWallet[] }) {
  const { t } = useText();
  return (
    <SettingsContent>
      <SettingsSection
        title={t("mobile.settings.credits.move.choose")}
        footer={t("mobile.settings.credits.serversFooter")}
      >
        {wallets.map((wallet) => (
          <CreditServerRow key={wallet.serverId} wallet={wallet} action="move" />
        ))}
      </SettingsSection>
    </SettingsContent>
  );
}

export function CreditServerRow({ wallet, action }: { wallet: CreditServerWallet; action: "move" | "switch" }) {
  const { t, format } = useText();
  const muted = String(useCSSVariable("--openbot-text-grouped-secondary"));
  const stored = useCreditMoveHighlight((state) => state.highlight);
  const clear = useCreditMoveHighlight((state) => state.clear);
  const highlighted =
    action === "move" && stored && stored.serverId === wallet.serverId && Date.now() - stored.at < HIGHLIGHT_MAX_AGE_MS
      ? stored
      : null;
  const server = useMobileWorkspaceSelector((current) => current.servers.find((item) => item.id === wallet.serverId));
  const current = useMobileWorkspaceSelector((workspace) => workspace.activeServer.id === wallet.serverId);
  const { selectServer } = useMobileWorkspaceActions();
  const canSwitch = action === "switch" && server && !server.hidden && !current;
  const open = () => {
    if (action === "move") {
      router.push({ pathname: "/settings/credits-move", params: { serverId: wallet.serverId } });
    } else if (canSwitch) {
      selectServer(wallet.serverId);
      router.dismissTo("/connected");
    }
  };
  return (
    <SettingsRow
      leading={
        server ? <ServerAvatar server={server} size={ROW_AVATAR_SIZE} showStatus={false} /> : <RowIcon icon={Server} />
      }
      description={wallet.expiring ? <CreditExpiringText expiring={wallet.expiring} /> : undefined}
      supportingText={
        canSwitch
          ? t("mobile.settings.credits.switch")
          : action === "switch" && current
            ? t("mobile.settings.credits.current")
            : undefined
      }
      value={highlighted ? undefined : format.number(wallet.balance)}
      trailing={
        highlighted ? (
          <View className="flex-row items-center gap-2">
            <CreditCountUp
              paragraph
              align="right"
              value={wallet.balance}
              from={highlighted.serverFrom}
              highlightId={highlighted.id}
              className="text-grouped-secondary"
              onDone={clear}
            />
            <ChevronRight size={18} color={muted} style={MIRROR_IN_RTL} />
          </View>
        ) : undefined
      }
      onPress={action === "move" || canSwitch ? open : undefined}
    >
      <Typography.Paragraph numberOfLines={1}>{wallet.name}</Typography.Paragraph>
    </SettingsRow>
  );
}
