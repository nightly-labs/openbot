import { Stack, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import Check from "lucide-react-native/icons/check";
import { useMemo } from "react";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";
import { BloubAvatar } from "@/features/agents/components/bloub-avatar";
import { ServerLoadFailedView } from "@/features/servers/components/server-load-failed-view";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { mcpAccessAllows, useMcpAccess } from "@/features/servers/model/use-mcp-access";
import { useServerMcp } from "@/features/servers/model/use-server-mcp";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { SaveError } from "@/shared/components/save-error";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";

export function ServerMcpServerAgentsScreen() {
  const { t, errorMessage } = useText();
  const accent = String(useCSSVariable("--openbot-accent"));
  const { serverId, mcpServerId } = useLocalSearchParams<{ serverId: string; mcpServerId: string }>();
  const mcp = useServerMcp(serverId);
  const saved = mcp.list.data?.find((config) => config.id === mcpServerId);
  const access = useMcpAccess(serverId, mcpServerId);
  const allAgents = useMobileWorkspaceSelector((workspace) => workspace.agents);
  const agents = useMemo(() => allAgents.filter((agent) => agent.serverId === serverId), [allAgents, serverId]);
  const { entry, action, snapshot } = access;
  if (!access.available)
    return (
      <ServerUnavailablePage
        serverId={serverId}
        permits={(checks) => checks.canManageMcpAccess(serverId)}
        messages={{ update: t("mobile.server.mcp.accessUnsupported") }}
      />
    );
  if (!saved || !entry) {
    const failed = snapshot.isError ? snapshot : mcp.list.isError ? mcp.list : null;
    return (
      <SettingsContent>
        {failed ? (
          <ServerLoadFailedView
            title={t("mobile.server.mcp.access.loadFailed")}
            error={failed.error}
            retrying={snapshot.isFetching || mcp.list.isFetching}
            onRetry={() => {
              if (snapshot.isError) void snapshot.refetch();
              if (mcp.list.isError) void mcp.list.refetch();
            }}
          />
        ) : (
          <SettingsNote>
            {t(mcp.list.isPending || snapshot.isPending ? "mobile.server.mcp.loading" : "mobile.server.mcp.gone")}
          </SettingsNote>
        )}
      </SettingsContent>
    );
  }

  const shown = new Set(agents.map((agent) => agent.id));
  function toggle(agentId: string): void {
    void haptics.selection();
    void access.save((held) => {
      const on = agents
        .filter((agent) => (agent.id === agentId ? !mcpAccessAllows(held, agent.id) : mcpAccessAllows(held, agent.id)))
        .map((agent) => agent.id);
      const kept = (held.agents ?? []).filter((id) => !shown.has(id));
      return { ...held, agents: on.length === agents.length ? null : [...kept, ...on] };
    });
  }
  function chooseAll(): void {
    if (entry?.agents === null) return;
    void haptics.selection();
    void access.save((held) => ({ ...held, agents: null }));
  }

  return (
    <SettingsContent>
      <Stack.Screen options={{ title: saved.name }} />
      <View className="gap-2">
        <SettingsSection footer={t("mobile.server.mcp.access.allAgentsHint")}>
          <SettingsRow
            checked={entry.agents === null}
            multiple
            disabled={action.isPending}
            disclosure={false}
            trailing={entry.agents === null ? <Check size={18} color={accent} /> : null}
            onPress={chooseAll}
          >
            <Typography.Paragraph>{t("mobile.server.mcp.access.allAgents")}</Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
        <SaveError
          error={action.error ? errorMessage(action.error, t("mobile.server.mcp.saveFailed")) : null}
          cause={action.error}
          className="px-4"
        />
      </View>
      <SettingsSection title={t("mobile.server.mcp.access.agentsOf", { name: saved.name })}>
        {agents.length === 0 ? (
          <SettingsRow disclosure={false}>
            <Typography.Paragraph className="text-grouped-secondary">
              {t("mobile.server.roles.noAgents")}
            </Typography.Paragraph>
          </SettingsRow>
        ) : null}
        {agents.map((agent) => {
          const on = mcpAccessAllows(entry, agent.id);
          return (
            <SettingsRow
              key={agent.id}
              checked={on}
              multiple
              disabled={action.isPending}
              disclosure={false}
              leading={
                <BloubAvatar
                  agentId={agent.id}
                  serverId={agent.serverId}
                  hue={agent.avatarHue}
                  color={agent.avatarColor}
                  seed={agent.avatarSeed}
                  size={32}
                  animateIdle={false}
                />
              }
              trailing={on ? <Check size={18} color={accent} /> : null}
              onPress={() => toggle(agent.id)}
            >
              <Typography.Paragraph numberOfLines={1}>{agent.name}</Typography.Paragraph>
            </SettingsRow>
          );
        })}
      </SettingsSection>
    </SettingsContent>
  );
}
