import {
  MESSAGING_LIMITS,
  type MessagingConnection,
  type WhatsAppAccount,
  type WhatsAppFailureNotices,
  type WhatsAppOverview,
  type WhatsAppPairingRequest,
  type WhatsAppSender,
} from "@openbot/contracts/ipc";
import { APP_LANGUAGE_OPTIONS } from "@openbot/i18n/languages";
import { errorReference } from "@openbot/user-errors";
import type { UseQueryResult } from "@tanstack/react-query";
import { router } from "expo-router";
import { Typography } from "heroui-native";
import { Fragment, useState } from "react";
import { Alert } from "react-native";
import { useCSSVariable, useUniwind } from "uniwind";
import { BloubAvatarThumbnail } from "@/features/agents/components/bloub-avatar";
import { ConnectorError, ConnectorHeader, ConnectorLoading } from "@/features/servers/components/connector-header";
import {
  CONNECTION_KIND_KEYS,
  CONNECTOR_STATUS_KEYS,
  connectionKind,
  maskedWhatsAppNumber,
  telegramOrchestrator,
  whatsappAttentionCount,
  whatsappNumberName,
  whatsappPhoneNumber,
  whatsappStatus,
} from "@/features/servers/model/connectors";
import { useConnectorAction } from "@/features/servers/model/use-server-connectors";
import {
  SettingsContent,
  SettingsGroupRow,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { SettingsPicker, SettingsSwitch } from "@/features/settings/components/settings-controls";
import { useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import type { MobileAgent, MobileServer } from "@/features/workspace/model/workspace-types";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { type MobileText, useText } from "@/shared/lib/text";
import { UserRound, UsersRound } from "@/shared/ui/icons";
import { MessagingStatusRows } from "./messaging-status-rows";

const AVATAR_SIZE = 32;
const ICON_SIZE = 20;

interface DeniedRequest {
  serverId: string;
  workspaceId: string;
  request: WhatsAppPairingRequest;
}

function requestName(request: WhatsAppPairingRequest): string {
  return request.name || maskedWhatsAppNumber(request.senderId);
}

function numberNote({ t, format }: MobileText, connection: MessagingConnection, account: WhatsAppAccount | undefined) {
  if (connection.retryAt)
    return t("mobile.server.connectors.whatsapp.retryAt", {
      time: format.date(new Date(connection.retryAt), { hour: "numeric", minute: "2-digit" }),
    });
  switch (connection.state) {
    case "invalid_token":
      return t("mobile.server.connectors.whatsapp.helpLoggedOut");
    case "secret_storage_unavailable":
      return t("mobile.server.connectors.whatsapp.helpKeysUnreadable");
    case "error":
      return t("mobile.server.connectors.whatsapp.helpError");
    default:
      return account?.ownNumber === false
        ? t("mobile.server.connectors.whatsapp.dedicatedNote")
        : t("mobile.server.connectors.whatsapp.ownNumberNote");
  }
}

function FailureNoticeSettings({
  notices,
  busy,
  onChange,
}: {
  notices: WhatsAppFailureNotices;
  busy: boolean;
  onChange: (notices: Partial<WhatsAppFailureNotices>) => void;
}) {
  const { t } = useText();
  const { theme } = useUniwind();
  const title = t("mobile.server.connectors.whatsapp.failureLanguage");
  const languages = APP_LANGUAGE_OPTIONS.map(({ id, label }) => ({
    value: id,
    label: id === "system" ? t("mobile.settings.language.system") : label,
  }));
  return (
    <>
      <SettingsGroupRow>
        <SettingsRow supportingText={t("mobile.server.connectors.whatsapp.privateGroupFailuresDescription")}>
          <SettingsSwitch
            value={notices.privateGroups}
            label={t("mobile.server.connectors.whatsapp.privateGroupFailures")}
            dark={theme === "dark"}
            disabled={busy}
            onValueChange={(privateGroups) => onChange({ privateGroups })}
          />
        </SettingsRow>
      </SettingsGroupRow>
      <SettingsGroupRow>
        <SettingsRow
          trailing={
            <SettingsPicker
              value={notices.language}
              options={languages}
              enabled={!busy}
              dark={theme === "dark"}
              label={title}
              onChange={(language) => onChange({ language })}
            />
          }
        >
          <Typography.Paragraph>{title}</Typography.Paragraph>
        </SettingsRow>
      </SettingsGroupRow>
    </>
  );
}

export function WhatsAppConnectorPage({
  server,
  query,
  agents,
}: {
  server: MobileServer;
  query: UseQueryResult<WhatsAppOverview>;
  agents: readonly MobileAgent[];
}) {
  const text = useText();
  const { t, errorMessage } = text;
  const { theme } = useUniwind();
  const muted = String(useCSSVariable("--openbot-text-grouped-secondary"));
  const {
    disconnectWhatsAppNumber,
    reconnectWhatsAppNumber,
    setWhatsAppEnabled,
    setWhatsAppOwnNumber,
    setWhatsAppWorkingMessage,
    setWhatsAppStatusReactions,
    setWhatsAppFailureNotices,
    setWhatsAppSenderReadOnly,
    setWhatsAppGroupEveryMessage,
    addWhatsAppOrchestrator,
    removeWhatsAppSender,
    answerWhatsAppRequest,
  } = useMobileWorkspaceActions();
  const action = useConnectorAction(query.refetch);
  const [denied, setDenied] = useState<DeniedRequest | null>(null);
  const reference = query.isError ? errorReference(query.error) : null;
  const overview = reference === "http/401" || reference === "http/403" ? undefined : query.data;
  if (!overview) return <ConnectorLoading query={query} />;
  const { connections, accounts } = overview;
  const serverId = server.id;
  const status = whatsappStatus(connections, agents);
  const attention = whatsappAttentionCount(connections, agents);
  const orchestrator = telegramOrchestrator(connections, agents);
  const account = (workspaceId: string) => accounts.find((entry) => entry.workspaceId === workspaceId);
  const linked = connections.flatMap((connection) => {
    const settings = account(connection.workspaceId);
    return settings ? [{ connection, account: settings }] : [];
  });
  const rowLabel = (label: string, name: string) => t("mobile.server.connectors.rowAction", { action: label, name });
  const run = (operation: () => Promise<unknown>) =>
    void action.perform(async () => {
      await operation();
    });
  const openLink = () => router.push({ pathname: "/server-settings/whatsapp-link", params: { serverId } });

  const disconnect = (connection: MessagingConnection) => {
    const number = whatsappNumberName(connection);
    const deletes = connections.length === 1 && orchestrator !== null;
    const body = [
      t("mobile.server.connectors.whatsapp.disconnectBody", { number }),
      t("mobile.server.connectors.whatsapp.disconnectEffect", { number }),
      t(
        deletes
          ? "mobile.server.connectors.whatsapp.removeEffectDeleted"
          : "mobile.server.connectors.whatsapp.removeEffectKept",
      ),
    ].join("\n\n");
    showConfirmSheet(t("mobile.server.connectors.whatsapp.disconnectTitle", { number }), body, [
      { text: t("mobile.server.connectors.whatsapp.keep"), style: "cancel" },
      {
        text: t("mobile.server.connectors.disconnect"),
        style: "destructive",
        onPress: () => run(() => disconnectWhatsAppNumber({ workspaceId: connection.workspaceId }, serverId)),
      },
    ]);
  };
  const senderOptions = (workspaceId: string, sender: WhatsAppSender, name: string) =>
    Alert.alert(name, senderDetail(sender), [
      { text: t("common.cancel"), style: "cancel" as const },
      ...(sender.kind !== "group" || sender.everyMessage === undefined || sender.readOnly
        ? []
        : [
            {
              text: t(
                sender.everyMessage
                  ? "mobile.server.connectors.whatsapp.answerMentionsOnly"
                  : "mobile.server.connectors.whatsapp.answerEveryMessage",
              ),
              onPress: () =>
                run(() =>
                  setWhatsAppGroupEveryMessage(
                    { workspaceId, groupId: sender.id, everyMessage: !sender.everyMessage },
                    serverId,
                  ),
                ),
            },
          ]),
      ...(sender.readOnly === undefined
        ? []
        : [
            {
              text: t(
                sender.readOnly
                  ? "mobile.server.connectors.whatsapp.allowWork"
                  : "mobile.server.connectors.whatsapp.makeReadOnly",
              ),
              onPress: () =>
                run(() =>
                  setWhatsAppSenderReadOnly({ workspaceId, senderId: sender.id, readOnly: !sender.readOnly }, serverId),
                ),
            },
          ]),
      {
        text: t("mobile.server.connectors.whatsapp.removeSender"),
        style: "destructive" as const,
        onPress: () => run(() => removeWhatsAppSender({ workspaceId, senderId: sender.id }, serverId)),
      },
    ]);
  const senderDetail = (sender: WhatsAppSender) => {
    if (sender.readOnly) return t("mobile.server.connectors.whatsapp.readOnlyDetail");
    if (sender.kind === "group" && sender.everyMessage)
      return t("mobile.server.connectors.whatsapp.everyMessageDetail");
    return undefined;
  };
  const senderRowText = (sender: WhatsAppSender, kind: string) => {
    if (sender.readOnly) return t("mobile.server.connectors.whatsapp.senderReadOnlyRow", { kind });
    if (sender.kind === "group" && sender.everyMessage)
      return t("mobile.server.connectors.whatsapp.senderEveryMessageRow", { kind });
    return kind;
  };
  const answerRequest = (workspaceId: string, request: WhatsAppPairingRequest) => {
    const answer = (approve: boolean) =>
      run(async () => {
        await answerWhatsAppRequest({ workspaceId, code: request.code, approve }, serverId);
        if (!approve) setDenied({ serverId, workspaceId, request });
      });
    Alert.alert(
      requestName(request),
      t("mobile.server.connectors.whatsapp.requestDetail", {
        code: request.code,
        number: maskedWhatsAppNumber(request.senderId),
      }),
      [
        { text: t("common.cancel"), style: "cancel" },
        { text: t("mobile.server.connectors.whatsapp.deny"), style: "destructive", onPress: () => answer(false) },
        { text: t("mobile.server.connectors.whatsapp.approve"), onPress: () => answer(true) },
      ],
    );
  };
  const deniedIn = (workspaceId: string, settings: WhatsAppAccount) => {
    if (!denied || denied.serverId !== serverId || denied.workspaceId !== workspaceId) return null;
    const senderId = denied.request.senderId;
    const answered =
      settings.pendingRequests.some((request) => request.senderId === senderId) ||
      settings.allowedSenders.some((sender) => sender.id === senderId);
    return answered ? null : denied.request;
  };
  const failure = action.error
    ? errorMessage(
        action.error,
        t("mobile.server.connectors.actionFailed", { name: t("mobile.server.connectors.whatsapp.title") }),
      )
    : query.isError
      ? errorMessage(query.error, t("mobile.server.connectors.readFailed"))
      : null;

  return (
    <SettingsContent>
      <ConnectorHeader
        id="whatsapp"
        status={
          attention > 0
            ? t("mobile.server.connectors.whatsapp.attention", { count: attention })
            : t(CONNECTOR_STATUS_KEYS[status])
        }
        attention={attention > 0}
        description={t("mobile.server.connectors.whatsapp.description")}
      />
      <ConnectorError message={failure} cause={action.error ?? query.error} />
      {connections.map((connection, index) => {
        const kind = connectionKind(connection);
        const name = whatsappNumberName(connection);
        const settings = account(connection.workspaceId);
        return (
          <SettingsSection
            rowsDrawSeparators
            key={JSON.stringify([serverId, connection.platform, connection.workspaceId])}
            title={index === 0 ? t("mobile.server.connectors.whatsapp.numbersTitle") : undefined}
          >
            <SettingsGroupRow>
              <SettingsRow
                disclosure={false}
                supportingText={numberNote(text, connection, settings)}
                trailing={
                  <Typography.Paragraph
                    type="body-xs"
                    className={kind === "attention" ? "text-warning-text" : "text-grouped-secondary"}
                  >
                    {t(CONNECTION_KIND_KEYS[kind])}
                  </Typography.Paragraph>
                }
              >
                <Typography.Paragraph>{name}</Typography.Paragraph>
              </SettingsRow>
            </SettingsGroupRow>
            {kind === "live" || kind === "paused" ? (
              <SettingsGroupRow>
                <SettingsRow>
                  <SettingsSwitch
                    value={connection.enabled}
                    disabled={action.busy}
                    label={t("mobile.server.connectors.answerMessages")}
                    dark={theme === "dark"}
                    onValueChange={(enabled) =>
                      run(() => setWhatsAppEnabled({ workspaceId: connection.workspaceId, enabled }, serverId))
                    }
                  />
                </SettingsRow>
              </SettingsGroupRow>
            ) : null}
            {settings ? (
              <SettingsGroupRow>
                <SettingsRow supportingText={t("mobile.server.connectors.whatsapp.ownNumberDescription")}>
                  <SettingsSwitch
                    value={settings.ownNumber}
                    disabled={action.busy}
                    label={t("mobile.server.connectors.whatsapp.ownNumber")}
                    dark={theme === "dark"}
                    onValueChange={(ownNumber) =>
                      run(() => setWhatsAppOwnNumber({ workspaceId: connection.workspaceId, ownNumber }, serverId))
                    }
                  />
                </SettingsRow>
              </SettingsGroupRow>
            ) : null}
            {settings && settings.workingMessage !== undefined ? (
              <SettingsGroupRow>
                <SettingsRow supportingText={t("mobile.server.connectors.whatsapp.workingMessageDescription")}>
                  <SettingsSwitch
                    value={settings.workingMessage}
                    disabled={action.busy}
                    label={t("mobile.server.connectors.whatsapp.workingMessage")}
                    dark={theme === "dark"}
                    onValueChange={(workingMessage) =>
                      run(() =>
                        setWhatsAppWorkingMessage({ workspaceId: connection.workspaceId, workingMessage }, serverId),
                      )
                    }
                  />
                </SettingsRow>
              </SettingsGroupRow>
            ) : null}
            {settings && settings.statusReactions !== undefined ? (
              <SettingsGroupRow>
                <SettingsRow supportingText={t("mobile.server.connectors.whatsapp.statusReactionsDescription")}>
                  <SettingsSwitch
                    value={settings.statusReactions}
                    disabled={action.busy}
                    label={t("mobile.server.connectors.whatsapp.statusReactions")}
                    dark={theme === "dark"}
                    onValueChange={(statusReactions) =>
                      run(() =>
                        setWhatsAppStatusReactions({ workspaceId: connection.workspaceId, statusReactions }, serverId),
                      )
                    }
                  />
                </SettingsRow>
              </SettingsGroupRow>
            ) : null}
            {settings?.failureNotices ? (
              <FailureNoticeSettings
                notices={settings.failureNotices}
                busy={action.busy}
                onChange={(failureNotices) =>
                  run(() =>
                    setWhatsAppFailureNotices({ workspaceId: connection.workspaceId, failureNotices }, serverId),
                  )
                }
              />
            ) : null}
            <MessagingStatusRows
              serverId={serverId}
              connection={connection}
              noticeLanguage={settings?.failureNotices?.language}
              disabled={action.busy}
            />
            {connection.state === "invalid_token" || connection.state === "secret_storage_unavailable" ? (
              <SettingsGroupRow>
                <SettingsRow
                  disclosure={false}
                  disabled={action.busy}
                  accessibilityLabel={rowLabel(t("mobile.server.connectors.whatsapp.linkAgain"), name)}
                  onPress={openLink}
                >
                  <Typography.Paragraph className="text-accent">
                    {t("mobile.server.connectors.whatsapp.linkAgain")}
                  </Typography.Paragraph>
                </SettingsRow>
              </SettingsGroupRow>
            ) : kind === "attention" ? (
              <SettingsGroupRow>
                <SettingsRow
                  disclosure={false}
                  disabled={action.busy}
                  accessibilityLabel={rowLabel(t("mobile.server.connectors.reconnect"), name)}
                  onPress={() => run(() => reconnectWhatsAppNumber({ workspaceId: connection.workspaceId }, serverId))}
                >
                  <Typography.Paragraph className="text-accent">
                    {t("mobile.server.connectors.reconnect")}
                  </Typography.Paragraph>
                </SettingsRow>
              </SettingsGroupRow>
            ) : null}
            <SettingsGroupRow>
              <SettingsRow
                disclosure={false}
                disabled={action.busy}
                accessibilityLabel={rowLabel(t("mobile.server.connectors.disconnect"), name)}
                onPress={() => disconnect(connection)}
              >
                <Typography.Paragraph className="text-danger-text">
                  {t("mobile.server.connectors.disconnect")}
                </Typography.Paragraph>
              </SettingsRow>
            </SettingsGroupRow>
          </SettingsSection>
        );
      })}
      <SettingsSection footer={connections.length > 0 ? t("mobile.server.connectors.whatsapp.note") : undefined}>
        <SettingsRow disclosure={false} disabled={action.busy} onPress={openLink}>
          <Typography.Paragraph className="text-accent">
            {t(
              connections.length === 0
                ? "mobile.server.connectors.whatsapp.linkTitle"
                : "mobile.server.connectors.whatsapp.linkNumber",
            )}
          </Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      {connections.length > 0 ? (
        <SettingsSection
          title={t("mobile.server.connectors.whatsapp.orchestratorTitle")}
          footer={t("mobile.server.connectors.whatsapp.orchestratorDescription")}
        >
          {orchestrator ? (
            <SettingsRow
              disclosure={false}
              supportingText={orchestrator.title || undefined}
              leading={
                <BloubAvatarThumbnail
                  agentId={orchestrator.id}
                  serverId={orchestrator.serverId}
                  hue={orchestrator.avatarHue}
                  color={orchestrator.avatarColor}
                  seed={orchestrator.avatarSeed}
                  size={AVATAR_SIZE}
                />
              }
            >
              <Typography.Paragraph>{orchestrator.name}</Typography.Paragraph>
            </SettingsRow>
          ) : (
            <SettingsRow disclosure={false} supportingText={t("mobile.server.connectors.whatsapp.orchestratorNone")}>
              <Typography.Paragraph>{t("mobile.server.connectors.noAgent")}</Typography.Paragraph>
            </SettingsRow>
          )}
          {orchestrator ? null : (
            <SettingsRow
              disclosure={false}
              disabled={action.busy}
              onPress={() => run(() => addWhatsAppOrchestrator(serverId))}
            >
              <Typography.Paragraph className="text-accent">
                {t("mobile.server.connectors.whatsapp.addAgent")}
              </Typography.Paragraph>
            </SettingsRow>
          )}
        </SettingsSection>
      ) : null}
      {linked.map(({ connection, account: settings }) => {
        const workspaceId = connection.workspaceId;
        const number = whatsappNumberName(connection);
        const senders = settings.allowedSenders;
        const atCap = senders.length >= MESSAGING_LIMITS.allowedSenders;
        const deniedRequest = deniedIn(workspaceId, settings);
        const addSender = (pathname: "/server-settings/whatsapp-contact" | "/server-settings/whatsapp-group") =>
          router.push({ pathname, params: { serverId, workspaceId } });
        return (
          <Fragment key={workspaceId}>
            <SettingsSection
              title={t("mobile.server.connectors.whatsapp.sendersTitle", { number })}
              footer={
                atCap
                  ? t("mobile.server.connectors.whatsapp.sendersLimit", { count: MESSAGING_LIMITS.allowedSenders })
                  : t("mobile.server.connectors.whatsapp.sendersDescription")
              }
            >
              {senders.map((sender) => {
                const name = sender.name || whatsappPhoneNumber(sender.id);
                const Icon = sender.kind === "group" ? UsersRound : UserRound;
                const kind =
                  sender.kind === "group"
                    ? t("mobile.server.connectors.whatsapp.senderGroup")
                    : whatsappPhoneNumber(sender.id);
                return (
                  <SettingsRow
                    key={sender.id}
                    disclosure={sender.readOnly !== undefined}
                    disabled={action.busy}
                    accessibilityLabel={
                      sender.readOnly === undefined
                        ? rowLabel(t("mobile.server.connectors.whatsapp.removeSender"), name)
                        : name
                    }
                    leading={<Icon size={ICON_SIZE} color={muted} />}
                    supportingText={senderRowText(sender, kind)}
                    trailing={
                      sender.readOnly === undefined ? (
                        <Typography.Paragraph type="body-xs" className="text-danger-text">
                          {t("mobile.server.connectors.whatsapp.removeSender")}
                        </Typography.Paragraph>
                      ) : undefined
                    }
                    onPress={() => senderOptions(workspaceId, sender, name)}
                  >
                    <Typography.Paragraph>{name}</Typography.Paragraph>
                  </SettingsRow>
                );
              })}
              {senders.length === 0 ? (
                <SettingsRow disclosure={false}>
                  <Typography.Paragraph className="text-grouped-secondary">
                    {t("mobile.server.connectors.whatsapp.sendersEmpty")}
                  </Typography.Paragraph>
                </SettingsRow>
              ) : null}
              <SettingsRow
                disclosure={false}
                disabled={action.busy || atCap}
                onPress={() => addSender("/server-settings/whatsapp-contact")}
              >
                <Typography.Paragraph className="text-accent">
                  {t("mobile.server.connectors.whatsapp.addContact")}
                </Typography.Paragraph>
              </SettingsRow>
              <SettingsRow
                disclosure={false}
                disabled={action.busy || atCap}
                onPress={() => addSender("/server-settings/whatsapp-group")}
              >
                <Typography.Paragraph className="text-accent">
                  {t("mobile.server.connectors.whatsapp.addGroup")}
                </Typography.Paragraph>
              </SettingsRow>
            </SettingsSection>
            {!settings.ownNumber || settings.pendingRequests.length > 0 ? (
              <SettingsSection
                title={t("mobile.server.connectors.whatsapp.requestsTitle", { number })}
                footer={t("mobile.server.connectors.whatsapp.requestsDescription")}
              >
                {settings.pendingRequests.map((request) => (
                  <SettingsRow
                    key={request.code}
                    disclosure={false}
                    disabled={action.busy}
                    leading={<UserRound size={ICON_SIZE} color={muted} />}
                    supportingText={t("mobile.server.connectors.whatsapp.requestDetail", {
                      code: request.code,
                      number: maskedWhatsAppNumber(request.senderId),
                    })}
                    onPress={() => answerRequest(workspaceId, request)}
                  >
                    <Typography.Paragraph>{requestName(request)}</Typography.Paragraph>
                  </SettingsRow>
                ))}
                {deniedRequest ? (
                  <SettingsRow
                    disclosure={false}
                    leading={<UserRound size={ICON_SIZE} color={muted} />}
                    supportingText={t("mobile.server.connectors.whatsapp.deniedDetail")}
                  >
                    <Typography.Paragraph>
                      {t("mobile.server.connectors.whatsapp.denied", { name: requestName(deniedRequest) })}
                    </Typography.Paragraph>
                  </SettingsRow>
                ) : null}
                {settings.pendingRequests.length === 0 && !deniedRequest ? (
                  <SettingsRow disclosure={false}>
                    <Typography.Paragraph className="text-grouped-secondary">
                      {t("mobile.server.connectors.whatsapp.requestsEmpty")}
                    </Typography.Paragraph>
                  </SettingsRow>
                ) : null}
              </SettingsSection>
            ) : null}
          </Fragment>
        );
      })}
    </SettingsContent>
  );
}
