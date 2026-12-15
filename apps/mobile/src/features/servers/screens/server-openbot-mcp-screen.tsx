import type { McpManagementInput } from "@openbot/contracts/openbot-mcp";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { useLockedAction } from "@/features/servers/model/use-locked-action";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { useText } from "@/shared/lib/text";

export function ServerOpenBotMcpScreen() {
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const available = useMobileWorkspaceSelector((workspace) => workspace.canManageOpenBotMcp(serverId));
  if (!available)
    return (
      <ServerUnavailablePage
        serverId={serverId}
        permits={(checks) => checks.canManageOpenBotMcp(serverId)}
        needed="owner"
      />
    );
  return <IncomingAccess key={serverId} serverId={serverId} />;
}

function IncomingAccess({ serverId }: { serverId: string }) {
  const { t, format, errorMessage } = useText();
  const { manageOpenBotMcp } = useMobileWorkspaceActions();
  const queryClient = useQueryClient();
  const key = queryKeys.openbotMcp(useQueryScope(), serverId);
  const snapshot = useQuery({
    queryKey: key,
    queryFn: () => manageOpenBotMcp({ action: "list" }, serverId),
    gcTime: 0,
    retry: false,
  });
  const action = useLockedAction();
  const state = snapshot.data;
  const busy = action.busy || snapshot.isFetching;
  const error = action.error ?? (snapshot.error && errorMessage(snapshot.error, t("error.mcp.managementFailed")));
  function submit(input: McpManagementInput) {
    void action.perform(
      async () => {
        const updated = await manageOpenBotMcp(input, serverId);
        await queryClient.cancelQueries({ queryKey: key, exact: true });
        queryClient.setQueryData(key, updated);
      },
      (failure) => errorMessage(failure, t("error.mcp.managementFailed")),
    );
  }
  const date = (value: string) => format.date(new Date(value), { dateStyle: "medium", timeStyle: "short" });
  return (
    <SettingsContent>
      <SettingsSection>
        <SettingsRow disclosure={false} disabled={busy} onPress={() => submit({ action: "list" })}>
          <Typography.Paragraph className="text-accent">
            {busy ? t("common.loading") : t("mobile.server.incomingMcp.refresh")}
          </Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      {error ? <SettingsNote>{error}</SettingsNote> : null}
      {state?.approvals.length === 0 ? <SettingsNote>{t("mobile.server.incomingMcp.empty")}</SettingsNote> : null}
      {state?.approvals.map((item) => (
        <SettingsSection key={item.id} title={item.name}>
          <SettingsRow disclosure={false}>
            <Typography.Paragraph>{item.action}</Typography.Paragraph>
            <Typography.Paragraph>{item.summary}</Typography.Paragraph>
            <Typography.Paragraph className="text-grouped-secondary">
              {t("mobile.server.members.expires")} {date(item.expiresAt)}
            </Typography.Paragraph>
          </SettingsRow>
          <SettingsRow
            disclosure={false}
            disabled={busy}
            onPress={() => submit({ action: "decide", id: item.id, approved: true })}
          >
            <Typography.Paragraph className="text-accent">{t("mobile.chat.approval.allow")}</Typography.Paragraph>
          </SettingsRow>
          <SettingsRow
            disclosure={false}
            disabled={busy}
            onPress={() => submit({ action: "decide", id: item.id, approved: false })}
          >
            <Typography.Paragraph className="text-danger-text">{t("mobile.chat.approval.deny")}</Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ))}
      {state?.grants.map((grant) => (
        <SettingsSection key={grant.name} title={grant.name}>
          <SettingsRow disclosure={false}>
            <Typography.Paragraph>{format.list(grant.actions)}</Typography.Paragraph>
            <Typography.Paragraph className="text-grouped-secondary">
              {t("mobile.server.members.expires")} {date(grant.expiresAt)}
            </Typography.Paragraph>
          </SettingsRow>
          <SettingsRow
            disclosure={false}
            disabled={busy}
            onPress={() =>
              showConfirmSheet(
                t("mobile.server.incomingMcp.revoke", { name: grant.name }),
                t("mobile.server.incomingMcp.revocation"),
                [
                  { text: t("common.cancel"), style: "cancel" },
                  {
                    text: t("mobile.server.members.revoke"),
                    style: "destructive",
                    onPress: () => submit({ action: "revoke", name: grant.name }),
                  },
                ],
              )
            }
          >
            <Typography.Paragraph className="text-danger-text">
              {t("mobile.server.members.revoke")}
            </Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ))}
    </SettingsContent>
  );
}
