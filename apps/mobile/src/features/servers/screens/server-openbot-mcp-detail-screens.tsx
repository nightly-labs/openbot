import { mcpLabel } from "@openbot/i18n/mobile";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useState } from "react";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";
import {
  ActionRow,
  copyValue,
  HeaderTextAction,
  useGrantSummary,
} from "@/features/servers/components/openbot-mcp-parts";
import { PasteButton } from "@/features/servers/components/paste-button";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { canInviteServer } from "@/features/servers/model/openbot-mcp-connection";
import { useLockedAction } from "@/features/servers/model/use-locked-action";
import { useOpenBotMcp } from "@/features/servers/model/use-openbot-mcp";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { useText } from "@/shared/lib/text";
import { CircleCheck, Copy, FileCode, Trash2, UserPlus } from "@/shared/ui/icons";

function useAvailable(serverId: string) {
  return useMobileWorkspaceSelector((workspace) => workspace.canManageOpenBotMcp(serverId));
}

function Unavailable({ serverId }: { serverId: string }) {
  return <ServerUnavailablePage serverId={serverId} permits={(checks) => checks.canManageOpenBotMcp(serverId)} />;
}

function useActivityDate() {
  const { format } = useText();
  return (value: string) => format.date(new Date(value), { dateStyle: "medium", timeStyle: "short" });
}

export function ServerOpenBotMcpConnectionScreen() {
  const { t, errorMessage } = useText();
  const { serverId, name } = useLocalSearchParams<{ serverId: string; name: string }>();
  const available = useAvailable(serverId);
  const { state, manage } = useOpenBotMcp(serverId);
  const summary = useGrantSummary(state);
  const date = useActivityDate();
  const action = useLockedAction();
  const [invite, setInvite] = useState<string | null>(null);
  if (!available) return <Unavailable serverId={serverId} />;
  const grant = state?.grants.find((item) => item.name === name);
  if (!state || !grant) return <SettingsContent />;
  const failure = (caught: unknown) => errorMessage(caught, t("error.mcp.managementFailed"));

  function makeInvite() {
    void action.perform(async () => {
      const result = await manage({ action: "invite", name });
      setInvite(result.invite ?? null);
    }, failure);
  }

  function revoke() {
    showConfirmSheet(t("mobile.server.incomingMcp.revoke", { name }), t("mobile.server.incomingMcp.revocation"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("mobile.server.members.revoke"),
        style: "destructive",
        onPress: () =>
          void action.perform(async () => {
            await manage({ action: "revoke", name });
            router.back();
          }, failure),
      },
    ]);
  }

  const resources = summary.resourceText(grant.resourceIds);
  return (
    <SettingsContent>
      <Stack.Screen options={{ title: grant.name }} />
      {action.error ? <SettingsNote>{action.error}</SettingsNote> : null}
      <SettingsSection>
        <SettingsRow disclosure={false} supportingText={t("mobile.server.incomingMcp.permissions")}>
          <Typography.Paragraph>{grant.actions.map(summary.actionLabel).join(", ")}</Typography.Paragraph>
        </SettingsRow>
        <SettingsRow disclosure={false} supportingText={t("mobile.server.incomingMcp.agents")}>
          <Typography.Paragraph>
            {summary.agentsText(grant.agentIds) || t("mobile.server.incomingMcp.noAgents")}
          </Typography.Paragraph>
        </SettingsRow>
        {resources ? (
          <SettingsRow disclosure={false} supportingText={t("mobile.server.incomingMcp.resources")}>
            <Typography.Paragraph>{resources}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
        {grant.expiresAt ? (
          <SettingsRow disclosure={false}>
            <Typography.Paragraph>
              {t("mobile.server.incomingMcp.expires", { date: date(grant.expiresAt) })}
            </Typography.Paragraph>
          </SettingsRow>
        ) : null}
        {grant.url ? (
          <SettingsRow disclosure={false} supportingText={grant.url}>
            <Typography.Paragraph>{t("mobile.server.incomingMcp.serverUrl")}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
      </SettingsSection>
      {grant.url || grant.config ? (
        <SettingsSection>
          {grant.url ? (
            <ActionRow
              icon={Copy}
              label={t("mobile.server.incomingMcp.copyUrl")}
              onPress={() => copyValue(grant.url ?? "")}
            />
          ) : null}
          {grant.config ? (
            <ActionRow
              icon={FileCode}
              label={t("mobile.server.incomingMcp.copyConfig")}
              onPress={() => copyValue(grant.config ?? "")}
            />
          ) : null}
        </SettingsSection>
      ) : null}
      {invite ? (
        <SettingsSection
          title={t("mobile.server.incomingMcp.invitation")}
          footer={t("mobile.server.incomingMcp.invitationHint")}
        >
          <SettingsRow disclosure={false}>
            <Typography.Paragraph numberOfLines={2} ellipsizeMode="middle" className="text-grouped-secondary">
              {invite}
            </Typography.Paragraph>
          </SettingsRow>
          <ActionRow
            icon={Copy}
            label={t("mobile.server.incomingMcp.copyInvitation")}
            onPress={() => copyValue(invite)}
          />
        </SettingsSection>
      ) : null}
      <SettingsSection>
        {canInviteServer(grant, state) && !invite ? (
          <ActionRow
            icon={UserPlus}
            label={t("mobile.server.incomingMcp.inviteServer")}
            disabled={action.busy}
            onPress={makeInvite}
          />
        ) : null}
        <ActionRow
          icon={Trash2}
          tone="danger"
          label={t("mobile.server.members.revoke")}
          disabled={action.busy}
          onPress={revoke}
        />
      </SettingsSection>
    </SettingsContent>
  );
}

export function ServerOpenBotMcpConnectScreen() {
  const { t, errorMessage } = useText();
  const success = String(useCSSVariable("--openbot-success"));
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const available = useAvailable(serverId);
  const serverName = useMobileWorkspaceSelector(
    (workspace) => workspace.servers.find((server) => server.id === serverId)?.name ?? "",
  );
  const { manage } = useOpenBotMcp(serverId);
  const action = useLockedAction();
  const [invite, setInvite] = useState("");
  const [connected, setConnected] = useState(false);
  if (!available) return <Unavailable serverId={serverId} />;

  function connect() {
    const value = invite.trim();
    if (!value) return;
    void action.perform(
      async () => {
        await manage({ action: "redeem", invite: value });
        setInvite("");
        setConnected(true);
      },
      (caught) => errorMessage(caught, t("error.mcp.managementFailed")),
    );
  }

  if (connected)
    return (
      <SettingsContent>
        <HeaderTextAction
          label={t("common.done")}
          onPress={() => router.dismissTo({ pathname: "/server-settings/openbot-mcp", params: { serverId } })}
        />
        <View className="items-center gap-2 px-4">
          <CircleCheck size={48} color={success} />
          <Typography type="h4" className="text-center">
            {t("mobile.server.incomingMcp.connectedTitle")}
          </Typography>
          <Typography.Paragraph className="text-center text-grouped-secondary">
            {t("mobile.server.incomingMcp.connectedHint", { name: serverName })}
          </Typography.Paragraph>
        </View>
      </SettingsContent>
    );
  return (
    <SettingsContent>
      <SheetSaveAction
        dirty={Boolean(invite.trim())}
        canSave={Boolean(invite.trim())}
        pending={action.busy}
        label={t("mobile.server.incomingMcp.connect")}
        onSave={connect}
      />
      {action.error ? <SettingsNote>{action.error}</SettingsNote> : null}
      <SheetFormField
        label={t("mobile.server.incomingMcp.invitation")}
        placeholder={t("mobile.server.incomingMcp.invitationPlaceholder")}
        hint={t("mobile.server.incomingMcp.connectHint")}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
        editable={!action.busy}
        maxLength={16384}
        trailing={<PasteButton disabled={action.busy} onPaste={setInvite} />}
        returnKeyType="go"
        onSubmitEditing={connect}
        value={invite}
        onChangeText={setInvite}
      />
    </SettingsContent>
  );
}

export function ServerOpenBotMcpActivityScreen() {
  const { t } = useText();
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const available = useAvailable(serverId);
  const { state } = useOpenBotMcp(serverId);
  const date = useActivityDate();
  if (!available) return <Unavailable serverId={serverId} />;
  return (
    <SettingsContent>
      {state && state.activity.length === 0 ? (
        <SettingsNote>{t("mobile.server.incomingMcp.noActivity")}</SettingsNote>
      ) : null}
      {!state ? <SettingsNote>{t("common.loading")}</SettingsNote> : null}
      {state && state.activity.length > 0 ? (
        <SettingsSection>
          {state.activity.map((item) => (
            <ActivityRow key={`${item.at}-${item.name}-${item.action}`} item={item} date={date} />
          ))}
        </SettingsSection>
      ) : null}
    </SettingsContent>
  );
}

function ActivityRow({
  item,
  date,
}: {
  item: { at: string; name: string; action: string; outcome: string };
  date: (value: string) => string;
}) {
  const { t } = useText();
  return (
    <SettingsRow
      disclosure={false}
      supportingText={t("mobile.server.incomingMcp.activityMeta", {
        date: date(item.at),
        outcome: mcpLabel(item.outcome),
      })}
    >
      <Typography.Paragraph numberOfLines={2}>
        {t("mobile.server.incomingMcp.activityRow", { name: item.name, action: mcpLabel(item.action) })}
      </Typography.Paragraph>
    </SettingsRow>
  );
}
