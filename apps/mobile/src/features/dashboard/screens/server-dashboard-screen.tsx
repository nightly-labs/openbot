import { agentAccessRank, type DashboardCard } from "@openbot/contracts/ipc";
import { useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { type ReactNode, useCallback, useState } from "react";
import { View } from "react-native";
import { DashboardList } from "@/features/dashboard/components/dashboard-list";
import { useDashboard } from "@/features/dashboard/model/use-dashboard";
import { ServerLoadFailedView } from "@/features/servers/components/server-load-failed-view";
import { ServerUnavailableView } from "@/features/servers/components/server-unavailable-view";
import { useServerUnavailableCause } from "@/features/servers/model/server-unavailable-cause";
import { useAgentAccessLevels } from "@/features/servers/model/use-server-roles";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { LargeTitleScrollView } from "@/shared/components/large-title";
import { useText } from "@/shared/lib/text";
import { LayoutDashboard } from "@/shared/ui/icons";

const EMPTY_ICON_SIZE = 32;
const NO_CARDS: readonly DashboardCard[] = [];

function DashboardNote({ children }: { children: string }) {
  return (
    <View className="px-4 pt-2">
      <Typography.Paragraph className="text-text-secondary">{children}</Typography.Paragraph>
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
  const { t } = useText();
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const { server, online, supported, query, remove, move, askUpdate, canRefresh, refreshCard } = useDashboard(serverId);
  const agents = useMobileWorkspaceSelector((workspace) => workspace.agents);
  const access = useAgentAccessLevels(serverId);
  const unavailable = useServerUnavailableCause(serverId, (checks) => checks.canUseDashboard(serverId), "member");
  const [refreshing, setRefreshing] = useState(false);

  const agentName = useCallback(
    (agentId: string) => agents.find((agent) => agent.serverId === serverId && agent.id === agentId)?.name,
    [agents, serverId],
  );
  const actionsFor = useCallback(
    (card: DashboardCard) => ({
      agentName: agentName(card.agentId),
      canAct:
        online && (!access.limited || agentAccessRank(access.level(card.agentId) ?? "none") >= agentAccessRank("chat")),
      onRefresh: canRefresh ? refreshCard : undefined,
      onAskUpdate: askUpdate,
      onRemove: (removed: DashboardCard) => void remove(removed),
    }),
    [agentName, online, access, askUpdate, remove, canRefresh, refreshCard],
  );
  const refresh = useCallback(() => {
    setRefreshing(true);
    void query.refetch().finally(() => setRefreshing(false));
  }, [query]);

  const title = t("mobile.app.route.dashboard");
  const showsCards = query.data !== undefined && (unavailable === null || unavailable === "offline");
  const note: ReactNode = !server ? (
    <DashboardNote>{t("mobile.server.unavailable")}</DashboardNote>
  ) : showsCards ? (
    query.data?.cards.length === 0 ? (
      <DashboardEmpty />
    ) : null
  ) : unavailable ? (
    <ServerUnavailableView
      serverId={serverId}
      cause={unavailable}
      message={
        unavailable === "update"
          ? t("mobile.server.dashboard.unsupported")
          : unavailable === "offline"
            ? t("mobile.server.dashboard.reconnect")
            : undefined
      }
    />
  ) : query.isError ? (
    <ServerLoadFailedView
      title={t("mobile.server.dashboard.loadFailed")}
      error={query.error}
      retrying={query.isFetching}
      onRetry={refresh}
    />
  ) : (
    <DashboardNote>{t("mobile.server.dashboard.loading")}</DashboardNote>
  );

  return (
    <LargeTitleScrollView
      title={title}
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
