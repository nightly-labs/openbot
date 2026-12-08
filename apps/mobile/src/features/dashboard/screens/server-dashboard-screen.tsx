import type { DashboardCard } from "@openbot/contracts/ipc";
import { useLocalSearchParams } from "expo-router";
import { Button, Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import LayoutDashboard from "lucide-react-native/icons/layout-dashboard";
import { type ReactNode, useCallback, useState } from "react";
import { View } from "react-native";
import { DashboardList } from "@/features/dashboard/components/dashboard-list";
import { useDashboard } from "@/features/dashboard/model/use-dashboard";
import { useAgentAccessLevels } from "@/features/servers/model/use-server-roles";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { LargeTitleScrollView } from "@/shared/components/large-title";
import { useText } from "@/shared/lib/text";

const EMPTY_ICON_SIZE = 32;
const NO_CARDS: readonly DashboardCard[] = [];

function DashboardNote({ children, action }: { children: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View className="gap-2 px-4 pt-2">
      <Typography.Paragraph className="text-text-secondary">{children}</Typography.Paragraph>
      {action ? (
        <Button variant="ghost" className="self-start" onPress={action.onPress}>
          <Button.Label>{action.label}</Button.Label>
        </Button>
      ) : null}
    </View>
  );
}

function DashboardEmpty() {
  const { t } = useText();
  const [muted] = useThemeColor(["muted"]);
  return (
    <View className="items-center gap-3 px-8 pt-16">
      <LayoutDashboard color={String(muted)} size={EMPTY_ICON_SIZE} />
      <Typography.Paragraph className="text-center text-text-secondary">
        {t("mobile.server.dashboard.empty")}
      </Typography.Paragraph>
    </View>
  );
}

export function ServerDashboardScreen() {
  const { t, errorMessage } = useText();
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const { server, online, supported, query, remove, move, askUpdate } = useDashboard(serverId);
  const agents = useMobileWorkspaceSelector((workspace) => workspace.agents);
  const access = useAgentAccessLevels(serverId);
  const [refreshing, setRefreshing] = useState(false);

  const agentName = useCallback(
    (agentId: string) => agents.find((agent) => agent.serverId === serverId && agent.id === agentId)?.name,
    [agents, serverId],
  );
  const actionsFor = useCallback(
    (card: DashboardCard) => ({
      agentName: agentName(card.agentId),
      canAct: online && access.level(card.agentId) !== "view",
      onAskUpdate: askUpdate,
      onRemove: (removed: DashboardCard) => void remove(removed),
    }),
    [agentName, online, access, askUpdate, remove],
  );
  const refresh = useCallback(() => {
    setRefreshing(true);
    void query.refetch().finally(() => setRefreshing(false));
  }, [query]);

  const title = t("mobile.app.route.dashboard");
  const note: ReactNode = !server ? (
    <DashboardNote>{t("mobile.server.unavailable")}</DashboardNote>
  ) : !supported ? (
    <DashboardNote>{t("mobile.server.dashboard.unsupported")}</DashboardNote>
  ) : query.data ? (
    query.data.cards.length === 0 ? (
      <DashboardEmpty />
    ) : null
  ) : !online ? (
    <DashboardNote>{t("mobile.server.dashboard.reconnect")}</DashboardNote>
  ) : query.isError ? (
    <DashboardNote action={{ label: t("mobile.server.dashboard.retry"), onPress: refresh }}>
      {errorMessage(query.error, t("mobile.server.dashboard.loadFailed"))}
    </DashboardNote>
  ) : (
    <DashboardNote>{t("mobile.server.dashboard.loading")}</DashboardNote>
  );

  return (
    <LargeTitleScrollView
      title={title}
      caption={server?.name}
      renderScroll={(scrollProps, largeTitle) => (
        <DashboardList
          scrollProps={scrollProps}
          largeTitle={largeTitle}
          note={note}
          cards={query.data?.cards ?? NO_CARDS}
          actionsFor={actionsFor}
          onMove={move}
          refreshing={refreshing}
          onRefresh={supported && online && query.data ? refresh : null}
        />
      )}
    />
  );
}
