import type { CreditServerWallet } from "@openbot/contracts/credits";
import { router } from "expo-router";
import { Typography } from "heroui-native";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import Server from "lucide-react-native/icons/server";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";
import { ServerAvatar } from "@/features/servers/components/server-avatar";
import { CreditCountUp } from "@/features/settings/components/credit-count-up";
import { CreditExpiringText } from "@/features/settings/components/credit-expiring-text";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { useCreditMoveHighlight } from "@/features/settings/model/credit-move-highlight";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { useText } from "@/shared/lib/text";
import { MIRROR_IN_RTL } from "@/shared/lib/text-direction";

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
          <CreditServerRow key={wallet.serverId} wallet={wallet} />
        ))}
      </SettingsSection>
    </SettingsContent>
  );
}

function CreditServerRow({ wallet }: { wallet: CreditServerWallet }) {
  const { format } = useText();
  const muted = String(useCSSVariable("--openbot-text-grouped-secondary"));
  const stored = useCreditMoveHighlight((state) => state.highlight);
  const clear = useCreditMoveHighlight((state) => state.clear);
  const highlighted =
    stored && stored.serverId === wallet.serverId && Date.now() - stored.at < HIGHLIGHT_MAX_AGE_MS ? stored : null;
  const server = useMobileWorkspaceSelector((current) => current.servers.find((item) => item.id === wallet.serverId));
  return (
    <SettingsRow
      leading={
        server ? <ServerAvatar server={server} size={ROW_AVATAR_SIZE} showStatus={false} /> : <RowIcon icon={Server} />
      }
      description={wallet.expiring ? <CreditExpiringText expiring={wallet.expiring} /> : undefined}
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
            <ChevronRight size={18} color={muted} strokeWidth={1.5} style={MIRROR_IN_RTL} />
          </View>
        ) : undefined
      }
      onPress={() => router.push({ pathname: "/settings/credits-move", params: { serverId: wallet.serverId } })}
    >
      <Typography.Paragraph numberOfLines={1}>{wallet.name}</Typography.Paragraph>
    </SettingsRow>
  );
}
