import type { AnalyticsAgent } from "@openbot/contracts/ipc";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { AgentProviderAvatar } from "@/features/agents/components/agent-provider-avatar";
import { AgentUsageReport, type UsageAgentRow } from "@/features/agents/components/agent-usage-report";
import { UsageLoading } from "@/features/agents/components/usage-motion";
import { lastUsageDays, UsageRangePicker } from "@/features/agents/components/usage-range-picker";
import { mobileAnalytics } from "@/features/analytics/mobile-analytics";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { MachineUsageSummary } from "@/features/servers/components/machine-usage-summary";
import { PlanLimitsSummary } from "@/features/servers/components/plan-limits-summary";
import { ServerUnavailableView } from "@/features/servers/components/server-unavailable-view";
import { SettingsNote } from "@/features/settings/components/settings-content";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { LargeTitleScrollView } from "@/shared/components/large-title";
import { RetryLine } from "@/shared/components/states/state-views";
import { useText } from "@/shared/lib/text";

const AGENT_AVATAR_SIZE = 36;

export function ServerUsageScreen() {
  const { t } = useText();
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const queryScope = useQueryScope();
  const server = useMobileWorkspaceSelector((workspace) => workspace.servers.find((item) => item.id === serverId));
  const agents = useMobileWorkspaceSelector((workspace) => workspace.agents);
  const { loadHostAnalytics } = useMobileWorkspaceActions();
  const online = server?.state === "online";
  const serverAgents = agents.filter((agent) => agent.serverId === serverId);
  const [range, setRange] = useState(() => lastUsageDays());
  useEffect(() => {
    mobileAnalytics.track("usage_viewed", { scope: "server" });
  }, []);
  const usage = useQuery({
    queryKey: queryKeys.serverUsage(queryScope, serverId, range),
    queryFn: () => loadHostAnalytics(range, serverId),
    enabled: online,
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });
  function agentRow(row: AnalyticsAgent): UsageAgentRow {
    const agent = serverAgents.find((item) => item.id === row.agentId);
    return agent
      ? {
          ...row,
          name: agent.name,
          avatar: <AgentProviderAvatar agent={agent} size={AGENT_AVATAR_SIZE} />,
          onPress: () =>
            router.push({
              pathname: "/agent-info/[agentId]/usage",
              params: { agentId: agent.id, serverId: agent.serverId, ...range },
            }),
        }
      : { ...row, name: row.agentId };
  }

  const title = t("mobile.app.route.usage");
  if (!server)
    return (
      <LargeTitleScrollView title={title} contentContainerClassName="px-4 pt-3">
        <SettingsNote>{t("mobile.server.unavailable")}</SettingsNote>
      </LargeTitleScrollView>
    );

  return (
    <LargeTitleScrollView title={title} caption={server.name} contentContainerClassName="px-4 pt-3">
      <View className="gap-4">
        <MachineUsageSummary serverId={server.id} />
        <PlanLimitsSummary serverId={server.id} />
        <UsageRangePicker range={range} onChange={setRange} />
        {!online ? (
          <ServerUnavailableView
            serverId={server.id}
            cause="offline"
            message={t("mobile.agent.info.usage.reconnect")}
          />
        ) : usage.isPending ? (
          <Typography.Paragraph>{t("mobile.agent.info.usage.loading")}</Typography.Paragraph>
        ) : usage.isError ? (
          <RetryLine
            message={t("mobile.agent.info.usage.failed")}
            retrying={usage.isFetching}
            onRetry={() => void usage.refetch()}
          />
        ) : usage.data ? (
          <UsageLoading loading={usage.isPlaceholderData}>
            <AgentUsageReport result={usage.data} agents={usage.data.agents.map(agentRow)} />
          </UsageLoading>
        ) : (
          <ServerUnavailableView serverId={server.id} cause="update" message={t("mobile.server.usage.unsupported")} />
        )}
      </View>
    </LargeTitleScrollView>
  );
}
