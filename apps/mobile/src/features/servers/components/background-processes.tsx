import type { BackgroundProcess } from "@openbot/contracts/ipc";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Typography } from "heroui-native";
import Server from "lucide-react-native/icons/server";
import Square from "lucide-react-native/icons/square";
import { useState } from "react";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { AgentDefaultsAvatar } from "@/features/servers/components/agent-defaults-parts";
import { HostSettingLinkRow } from "@/features/servers/components/host-setting-pages";
import { SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { RetryLine } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { useText } from "@/shared/lib/text";

const ICON_SIZE = 26;
const STARTED_FORMAT: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short" };

export function useBackgroundProcesses(serverId: string, online: boolean) {
  const queryScope = useQueryScope();
  const { loadBackgroundProcesses } = useMobileWorkspaceActions();
  const available = useMobileWorkspaceSelector((workspace) => workspace.canManageBackgroundProcesses(serverId));
  const queryKey = queryKeys.backgroundProcesses(queryScope, serverId);
  const query = useQuery({
    queryKey,
    enabled: online && available,
    retry: false,
    staleTime: 0,
    queryFn: () => loadBackgroundProcesses(serverId),
  });
  return { queryKey, query, shown: available && query.data !== null };
}

export function BackgroundProcessesRow({ serverId, online }: { serverId: string; online: boolean }) {
  const { t, format } = useText();
  const { query } = useBackgroundProcesses(serverId, online);
  return (
    <HostSettingLinkRow
      icon={Server}
      title={t("mobile.settings.agents.processes.title")}
      value={query.data ? format.number(query.data.length) : undefined}
      serverId={serverId}
      setting="backgroundProcesses"
    />
  );
}

export function BackgroundProcessesSection({ serverId, online }: { serverId: string; online: boolean }) {
  const { t, format, errorMessage } = useText();
  const queryClient = useQueryClient();
  const { stopBackgroundProcess } = useMobileWorkspaceActions();
  const agents = useMobileWorkspaceSelector((workspace) => workspace.agents);
  const muted = String(useCSSVariable("--openbot-text-grouped-secondary"));
  const { queryKey, query, shown } = useBackgroundProcesses(serverId, online);
  const [stopping, setStopping] = useState<readonly string[]>([]);

  if (!shown) return null;

  const agentOf = (process: BackgroundProcess) =>
    process.agentId === null
      ? undefined
      : agents.find((agent) => agent.serverId === serverId && agent.id === process.agentId);
  const details = (process: BackgroundProcess) =>
    [
      agentOf(process)?.name ?? t("mobile.settings.agents.processes.noAgent"),
      t("mobile.settings.agents.processes.started", { time: format.date(process.startedAt, STARTED_FORMAT) }),
      ...(process.ports.length > 0
        ? [
            t("mobile.settings.agents.processes.ports", {
              count: process.ports.length,
              ports: format.list(process.ports.map(String)),
            }),
          ]
        : []),
    ].join(" · ");

  function failureDetail(cause: unknown): string | undefined {
    const fallback = t("mobile.settings.agents.processes.stopFailed");
    const detail = errorMessage(cause, fallback);
    return detail === fallback ? undefined : detail;
  }

  async function stop(process: BackgroundProcess): Promise<void> {
    setStopping((current) => [...current, process.id]);
    try {
      await stopBackgroundProcess(process.id, serverId);
      void haptics.notification("success");
    } catch (cause) {
      showFailureAlert(cause, "settings", t("mobile.settings.agents.processes.stopFailed"), failureDetail(cause));
    } finally {
      setStopping((current) => current.filter((id) => id !== process.id));
      void queryClient.invalidateQueries({ queryKey, exact: true });
    }
  }

  function confirmStop(process: BackgroundProcess): void {
    showConfirmSheet(t("mobile.settings.agents.processes.stopTitle"), process.command, [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("mobile.settings.agents.processes.stop"),
        style: "destructive",
        onPress: () => void stop(process),
      },
    ]);
  }

  const processes = query.data ?? [];
  const loadFailed = processes.length === 0 && query.isError;
  const message =
    processes.length > 0 || loadFailed
      ? null
      : !online
        ? t("mobile.settings.agents.offline")
        : query.data === undefined
          ? t("common.loading")
          : t("mobile.settings.agents.processes.empty");

  return (
    <SettingsSection footer={t("mobile.settings.agents.processes.description")}>
      {loadFailed ? (
        <View className="px-4 py-2">
          <RetryLine
            message={errorMessage(query.error, t("mobile.settings.agents.processes.loadFailed"))}
            retrying={query.isFetching}
            onRetry={() => void query.refetch()}
          />
        </View>
      ) : null}
      {message ? (
        <SettingsRow disclosure={false}>
          <Typography.Paragraph className="text-grouped-secondary">{message}</Typography.Paragraph>
        </SettingsRow>
      ) : null}
      {processes.map((process) => {
        const agent = agentOf(process);
        return (
          <SettingsRow
            key={process.id}
            disclosure={false}
            supportingText={details(process)}
            leading={
              agent ? (
                <AgentDefaultsAvatar agent={agent} />
              ) : (
                <View style={{ width: ICON_SIZE, alignItems: "center" }}>
                  <Server size={20} color={muted} />
                </View>
              )
            }
            trailing={
              <Button
                isIconOnly
                size="sm"
                variant="ghost"
                isDisabled={!online || stopping.includes(process.id)}
                accessibilityLabel={t("mobile.settings.agents.processes.stopLabel", { pid: String(process.pid) })}
                onPress={() => confirmStop(process)}
              >
                <Square color={muted} fill={muted} size={14} />
              </Button>
            }
          >
            <Typography.Paragraph type="body-sm" numberOfLines={2}>
              {process.command}
            </Typography.Paragraph>
          </SettingsRow>
        );
      })}
    </SettingsSection>
  );
}
