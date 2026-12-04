import {
  NOTIFICATION_RULE_LEVELS,
  NOTIFICATION_SERVER_SCOPE_ID,
  type NotificationDevice,
  type NotificationException,
  type NotificationKind,
  type NotificationRuleLevel,
  type NotificationRules,
  type NotificationScope,
} from "@openbot/contracts/ipc";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import {
  effectiveNotificationKinds,
  findNotificationException,
  kindsForLevel,
  notificationException,
  notificationMuteActive,
  removeNotificationException as withoutNotificationException,
} from "@openbot/team-client/notification-rules";
import { Stack } from "expo-router";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import Check from "lucide-react-native/icons/check";
import Trash2 from "lucide-react-native/icons/trash";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { useUniwind } from "uniwind";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { useChannelList } from "@/features/channels/components/use-channels";
import {
  deviceLabel,
  exceptionSummary,
  muteEndText,
  NotificationKindSections,
  RULE_LEVEL_KEYS,
  toggledKinds,
} from "@/features/push-notifications/components/notification-rule-parts";
import { NotificationExceptionLead } from "@/features/push-notifications/components/notification-rules-settings";
import {
  useNotificationRulesLoader,
  useNotificationRuleWrites,
} from "@/features/push-notifications/use-notification-rules";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { SettingsPicker, SettingsSwitch } from "@/features/settings/components/settings-controls";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { useNotificationRules } from "@/features/settings/model/notification-rules";
import { useMobileWorkspace, useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import type { MobileServer } from "@/features/workspace/model/workspace-types";
import { haptics } from "@/shared/lib/haptics";
import { currentText, useText } from "@/shared/lib/text";

const HOUR_MS = 60 * 60 * 1000;
const TOMORROW_HOUR = 8;
const DEVICES: readonly NotificationDevice[] = ["computer", "phone"];

type MuteChoice = "current" | "off" | "hour" | "eight-hours" | "tomorrow" | "forever";

function levelHint(level: NotificationRuleLevel) {
  if (level === "needs-me") return "mobile.settings.notificationRules.level.needsMeHint" as const;
  if (level === "custom") return "mobile.settings.notificationRules.level.customHint" as const;
  return null;
}

const SCOPE_TEXT = {
  agent: {
    sendTo: "mobile.settings.notificationRules.sendToFooter.agent",
    mute: "mobile.settings.notificationRules.muteFooter.agent",
    note: "mobile.settings.notificationRules.note.agent",
  },
  server: {
    sendTo: "mobile.settings.notificationRules.sendToFooter.server",
    mute: "mobile.settings.notificationRules.muteFooter.server",
    note: "mobile.settings.notificationRules.note.server",
  },
  channel: {
    sendTo: "mobile.settings.notificationRules.sendToFooter.channel",
    mute: "mobile.settings.notificationRules.muteFooter.channel",
    note: null,
  },
} as const satisfies Record<
  NotificationScope,
  { sendTo: MobileTextKey; mute: MobileTextKey; note: MobileTextKey | null }
>;

function tomorrowMorning(now: number): number {
  const date = new Date(now);
  date.setDate(date.getDate() + 1);
  date.setHours(TOMORROW_HOUR, 0, 0, 0);
  return date.getTime();
}

function muteFor(choice: MuteChoice, now: number): NotificationException["mute"] {
  switch (choice) {
    case "hour":
      return { until: now + HOUR_MS };
    case "eight-hours":
      return { until: now + 8 * HOUR_MS };
    case "tomorrow":
      return { until: tomorrowMorning(now) };
    case "forever":
      return { until: null };
    default:
      return null;
  }
}

function targetOf(scope: NotificationScope, id: string) {
  return {
    agentId: scope === "agent" ? id : null,
    channelId: scope === "channel" ? id : null,
  };
}

function kindsBefore(rules: NotificationRules | undefined, exception: NotificationException): NotificationKind[] {
  switch (exception.level) {
    case "custom":
      return exception.kinds;
    case "default":
      return rules
        ? effectiveNotificationKinds(
            withoutNotificationException(rules, exception.scope, exception.id),
            targetOf(exception.scope, exception.id),
          )
        : [];
    default:
      return kindsForLevel(exception.level);
  }
}

export function NotificationExceptionEditor({
  serverId,
  scope,
  id,
  onRemoved,
}: {
  serverId: string;
  scope: NotificationScope;
  id: string;
  onRemoved?: () => void;
}) {
  const text = useText();
  const { t, format } = text;
  const { theme } = useUniwind();
  const dark = theme === "dark";
  const accent = String(useThemeColor("accent"));
  const { servers, agents } = useMobileWorkspace();
  const { updateAgent } = useMobileWorkspaceActions();
  const server = servers.find((candidate) => candidate.id === serverId);
  const loaderServers = useMemo(() => (server ? [server] : []), [server]);
  const { loading, retry } = useNotificationRulesLoader(loaderServers);
  const { saveException, removeException } = useNotificationRuleWrites();
  const rules = useNotificationRules((state) => state.servers[serverId]);
  const loadFailed = useNotificationRules((state) => state.loadFailed.includes(serverId));
  const channels = useChannelList(serverId);
  const [turningOn, setTurningOn] = useState(false);
  const agent = scope === "agent" ? agents.find((item) => item.serverId === serverId && item.id === id) : undefined;
  const channel = scope === "channel" ? channels.find((item) => item.id === id) : undefined;
  const stored = rules ? findNotificationException(rules, scope, id) : undefined;
  const exception = stored ?? notificationException(scope, id, "default");
  const online = server?.state === "online";
  const editable = Boolean(rules && online);
  const name =
    scope === "server" ? (server?.name ?? "") : scope === "agent" ? (agent?.name ?? "") : `#${channel?.name ?? ""}`;
  const now = Date.now();

  if (!server) return <SettingsContent />;

  function save(next: NotificationException): void {
    if (!editable) return;
    void haptics.selection();
    saveException(serverId, next);
  }

  function selectLevel(level: NotificationRuleLevel): void {
    if (level === exception.level) return;
    save({ ...exception, level, kinds: level === "custom" ? kindsBefore(rules, exception) : exception.kinds });
  }

  function selectMute(choice: MuteChoice): void {
    if (choice === "current") return;
    save({ ...exception, mute: muteFor(choice, Date.now()) });
  }

  async function turnOnAgent(agentId: string): Promise<void> {
    setTurningOn(true);
    try {
      await updateAgent({ agentId, notifications: true }, serverId);
      void haptics.notification("success");
    } catch (cause) {
      void haptics.notification("error");
      const current = currentText();
      showFailureAlert(
        cause,
        "settings",
        current.t("mobile.settings.notificationRules.saveFailed"),
        current.errorMessage(cause, current.t("mobile.settings.notificationRules.saveFailedBody")),
      );
    } finally {
      setTurningOn(false);
    }
  }

  const muted = notificationMuteActive(exception, now);
  const mutedUntil = muted ? (exception.mute?.until ?? null) : null;
  const muteChoice: MuteChoice = !muted ? "off" : mutedUntil === null ? "forever" : "current";
  const scopeText = SCOPE_TEXT[scope];
  const muteState = !muted
    ? t(scopeText.mute)
    : mutedUntil === null
      ? t("mobile.settings.notificationRules.footerMutedForever")
      : t("mobile.settings.notificationRules.footerMutedUntil", { time: muteEndText(mutedUntil, format) });
  const muteFooter = [`${muteState} ${t("mobile.settings.notificationRules.muteExempt")}`]
    .concat(scopeText.note ? [t(scopeText.note)] : [])
    .join("\n\n");
  const serverException =
    scope !== "server" && rules ? findNotificationException(rules, "server", NOTIFICATION_SERVER_SCOPE_ID) : undefined;
  const serverSummary = serverException ? exceptionSummary(serverException, now, text) : null;
  const defaultFooter = serverSummary
    ? t("mobile.settings.notificationRules.defaultFromServer", { summary: serverSummary })
    : t("mobile.settings.notificationRules.defaultFooter");

  return (
    <SettingsContent>
      <Stack.Screen options={{ title: name }} />
      <View className="flex-row items-center gap-3 px-4">
        <NotificationExceptionLead
          server={server}
          scope={scope}
          agent={agent}
          channel={channel}
          agents={new Map(agents.filter((item) => item.serverId === serverId).map((item) => [item.id, item]))}
        />
        <Typography.Paragraph type="body-sm" numberOfLines={2} className="min-w-0 shrink text-grouped-secondary">
          {scope === "server"
            ? t("mobile.settings.notificationRules.head.server")
            : t(
                scope === "agent"
                  ? "mobile.settings.notificationRules.head.agent"
                  : "mobile.settings.notificationRules.head.channel",
                { server: server.name },
              )}
        </Typography.Paragraph>
      </View>
      <EditorStatus
        server={server}
        loaded={rules !== undefined}
        failed={loadFailed}
        retrying={loading.has(serverId)}
        onRetry={() => retry(serverId)}
      />
      {agent?.notifications === false ? (
        <SettingsSection footer={t("mobile.settings.notifications.offForEveryone")}>
          <SettingsRow disclosure={false} disabled={!online || turningOn} onPress={() => void turnOnAgent(agent.id)}>
            <Typography.Paragraph className="text-accent">
              {t("mobile.settings.notifications.turnOn")}
            </Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
      <SettingsSection title={t("mobile.settings.notifications.title")} footer={defaultFooter}>
        {NOTIFICATION_RULE_LEVELS.map((level) => {
          const hint = levelHint(level);
          const checked = exception.level === level;
          return (
            <SettingsRow
              key={level}
              checked={checked}
              disabled={!editable}
              disclosure={false}
              supportingText={hint ? t(hint) : undefined}
              trailing={checked ? <Check size={18} color={accent} /> : null}
              onPress={() => selectLevel(level)}
            >
              <Typography.Paragraph>{t(RULE_LEVEL_KEYS[level])}</Typography.Paragraph>
            </SettingsRow>
          );
        })}
      </SettingsSection>
      {exception.level === "custom" ? (
        <NotificationKindSections
          kinds={exception.kinds}
          disabled={!editable}
          onToggle={(kind, on) => save({ ...exception, kinds: toggledKinds(exception.kinds, kind, on) })}
        />
      ) : null}
      <SettingsSection title={t("mobile.settings.notificationRules.sendTo")} footer={t(scopeText.sendTo)}>
        {DEVICES.map((device) => (
          <SettingsRow key={device}>
            <SettingsSwitch
              value={exception.devices[device]}
              disabled={!editable || exception.level === "nothing"}
              label={deviceLabel(device, text)}
              dark={dark}
              onValueChange={(on) => save({ ...exception, devices: { ...exception.devices, [device]: on } })}
            />
          </SettingsRow>
        ))}
      </SettingsSection>
      <SettingsSection title={t("mobile.settings.notifications.mute")} footer={muteFooter}>
        <SettingsRow
          trailing={
            <SettingsPicker<MuteChoice>
              value={muteChoice}
              options={[
                ...(muteChoice === "current" && mutedUntil !== null
                  ? [
                      {
                        value: "current" as const,
                        label: t("mobile.settings.notifications.mute.until", { time: muteEndText(mutedUntil, format) }),
                      },
                    ]
                  : []),
                { value: "off", label: t("mobile.settings.notifications.mute.off") },
                { value: "hour", label: t("mobile.settings.notifications.mute.for1Hour") },
                { value: "eight-hours", label: t("mobile.settings.notifications.mute.for8Hours") },
                { value: "tomorrow", label: t("mobile.settings.notificationRules.mute.untilTomorrow") },
                { value: "forever", label: t("mobile.settings.notifications.mute.untilTurnedOn") },
              ]}
              enabled={editable}
              dark={dark}
              label={t("mobile.settings.notifications.mute")}
              onChange={selectMute}
            />
          }
        >
          <Typography.Paragraph>{t("mobile.settings.notifications.mute")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      {stored ? (
        <SettingsSection footer={t("mobile.settings.notificationRules.removeFooter", { name })}>
          <SettingsRow
            leading={<RowIcon icon={Trash2} tone="danger" />}
            disclosure={false}
            disabled={!editable}
            onPress={() => {
              void haptics.notification("warning");
              removeException(serverId, scope, id);
              onRemoved?.();
            }}
          >
            <Typography.Paragraph className="text-danger-text">
              {t("mobile.settings.notificationRules.remove")}
            </Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
    </SettingsContent>
  );
}

function EditorStatus({
  server,
  loaded,
  failed,
  retrying,
  onRetry,
}: {
  server: MobileServer;
  loaded: boolean;
  failed: boolean;
  retrying: boolean;
  onRetry: () => void;
}) {
  const { t } = useText();
  if (server.state !== "online")
    return (
      <SettingsSection>
        <SettingsRow>
          <Typography.Paragraph className="text-grouped-secondary">
            {t("mobile.settings.notificationRules.editorOffline", { server: server.name })}
          </Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
    );
  if (loaded || !failed) return null;
  return (
    <SettingsSection>
      <SettingsRow>
        <Typography.Paragraph className="text-danger-text">
          {t("mobile.settings.notificationRules.loadFailed", { server: server.name })}
        </Typography.Paragraph>
      </SettingsRow>
      <SettingsRow disclosure={false} disabled={retrying} onPress={onRetry}>
        <Typography.Paragraph className="text-accent">
          {t("mobile.settings.notificationRules.retry")}
        </Typography.Paragraph>
      </SettingsRow>
    </SettingsSection>
  );
}
