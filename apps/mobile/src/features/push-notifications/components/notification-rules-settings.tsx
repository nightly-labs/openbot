import {
  type ChannelSummary,
  NOTIFICATION_AWAY_SECONDS,
  NOTIFICATION_SERVER_SCOPE_ID,
  type NotificationDefaults,
  type NotificationException,
  type NotificationRules,
  type NotificationScope,
} from "@openbot/contracts/ipc";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import {
  defaultNotificationDefaults,
  effectiveNotificationKinds,
  newestNotificationDefaultsOf,
  notificationException,
  sameNotificationDefaults,
  showsOnlyMyAgents,
} from "@openbot/team-client/notification-rules";
import { router } from "expo-router";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { useUniwind } from "uniwind";
import { BloubAvatar } from "@/features/agents/components/bloub-avatar";
import { ChannelAvatar } from "@/features/channels/components/channel-avatar";
import {
  exceptionSummary,
  NotificationKindSections,
  toggledKinds,
} from "@/features/push-notifications/components/notification-rule-parts";
import { ServerMuteRow } from "@/features/push-notifications/components/server-notification-settings";
import {
  useNotificationRulesLoader,
  useNotificationRuleWrites,
  useServerChannels,
} from "@/features/push-notifications/use-notification-rules";
import { ServerAvatar } from "@/features/servers/components/server-avatar";
import { SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { SettingsPicker, SettingsSwitch } from "@/features/settings/components/settings-controls";
import { useLiveActivitiesPreference } from "@/features/settings/model/live-activities";
import { useNotificationRules } from "@/features/settings/model/notification-rules";
import {
  mutedUntil,
  serverNotificationSetting,
  usePushNotificationPreference,
} from "@/features/settings/model/push-notifications";
import { useMobileWorkspace } from "@/features/workspace/context/mobile-workspace-context";
import type { MobileAgent, MobileServer } from "@/features/workspace/model/workspace-types";
import { CoveringMenuView } from "@/shared/components/covering-menu-view";
import { RetryLine } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { isAndroid } from "@/shared/lib/platform";
import type { SaveFailure } from "@/shared/lib/save-failure";
import { useText } from "@/shared/lib/text";
import { Plus } from "@/shared/ui/icons";

const LEAD_SIZE = 32;
const ADD_SEPARATOR = "\n";

const AWAY_KEYS = {
  30: "mobile.settings.notificationRules.away.seconds30",
  60: "mobile.settings.notificationRules.away.minutes1",
  120: "mobile.settings.notificationRules.away.minutes2",
  300: "mobile.settings.notificationRules.away.minutes5",
  600: "mobile.settings.notificationRules.away.minutes10",
} as const satisfies Record<(typeof NOTIFICATION_AWAY_SECONDS)[number], MobileTextKey>;

function exceptionEditorHref(serverId: string, scope: NotificationScope, id: string) {
  return { pathname: "/settings/notification-exception" as const, params: { serverId, scope, id } };
}

export function NotificationExceptionLead({
  server,
  scope,
  agent,
  channel,
  agents,
}: {
  server: MobileServer;
  scope: NotificationScope;
  agent: MobileAgent | undefined;
  channel: ChannelSummary | undefined;
  agents: ReadonlyMap<string, MobileAgent>;
}) {
  if (scope === "server") return <ServerAvatar server={server} size={LEAD_SIZE} showStatus={false} />;
  if (scope === "agent" && agent)
    return (
      <BloubAvatar
        agentId={agent.id}
        serverId={agent.serverId}
        hue={agent.avatarHue}
        color={agent.avatarColor}
        seed={agent.avatarSeed}
        size={LEAD_SIZE}
        animateIdle={false}
      />
    );
  if (scope === "channel" && channel)
    return <ChannelAvatar channel={channel} agents={agents} size={LEAD_SIZE} serverId={server.id} />;
  return null;
}

interface ExceptionEntry {
  key: string;
  server: MobileServer;
  exception: NotificationException;
  name: string;
  agent: MobileAgent | undefined;
  channel: ChannelSummary | undefined;
}

export function NotificationRulesSettings({ servers }: { servers: readonly MobileServer[] }) {
  const text = useText();
  const { t } = text;
  const { theme } = useUniwind();
  const dark = theme === "dark";
  const { agents, canSetOnlyMyAgents } = useMobileWorkspace();
  const { loading, retry } = useNotificationRulesLoader(servers);
  const { writeDefaults, saveDefaults, saveException } = useNotificationRuleWrites();
  const byServer = useNotificationRules((state) => state.servers);
  const loadFailed = useNotificationRules((state) => state.loadFailed);
  const serverIds = useMemo(() => servers.map((server) => server.id), [servers]);
  const channels = useServerChannels(serverIds);
  const writable = useMemo(
    () => servers.filter((server) => server.state === "online" && byServer[server.id]),
    [servers, byServer],
  );
  const newest = useMemo(
    () =>
      newestNotificationDefaultsOf(
        servers.map((server) => ({
          defaults: byServer[server.id]?.defaults,
          keepsOnlyMyAgents: canSetOnlyMyAgents(server.id),
        })),
      ),
    [servers, byServer, canSetOnlyMyAgents],
  );
  const defaults = newest ?? defaultNotificationDefaults();
  const editable = writable.length > 0;
  const onlyMyAgentsShown = writable.some(
    (server) => canSetOnlyMyAgents(server.id) && showsOnlyMyAgents(byServer[server.id]),
  );

  const syncTried = useRef(new Set<string>());
  useEffect(() => {
    if (!newest) return;
    for (const server of writable) {
      const own = byServer[server.id]?.defaults;
      if (!own || own.updatedAt >= newest.updatedAt) continue;
      const sameOnlyMyAgents =
        !canSetOnlyMyAgents(server.id) || Boolean(own.onlyMyAgents) === Boolean(newest.onlyMyAgents);
      if (sameNotificationDefaults(own, newest) && sameOnlyMyAgents) continue;
      const attempt = `${server.id}:${newest.updatedAt}`;
      if (syncTried.current.has(attempt)) continue;
      syncTried.current.add(attempt);
      void writeDefaults(server.id, newest).catch(() => undefined);
    }
  }, [newest, writable, byServer, writeDefaults, canSetOnlyMyAgents]);

  function changeDefaults(change: Partial<Omit<NotificationDefaults, "updatedAt">>): void {
    if (!editable) return;
    void haptics.selection();
    const next = { ...defaults, ...change, updatedAt: Math.max(Date.now(), defaults.updatedAt + 1) };
    saveDefaults(
      writable.map((server) => server.id),
      next,
    );
  }

  const agentsById = useMemo(() => new Map(agents.map((agent) => [`${agent.serverId}:${agent.id}`, agent])), [agents]);
  const membersByServer = (serverId: string) =>
    new Map(agents.filter((agent) => agent.serverId === serverId).map((agent) => [agent.id, agent]));
  const now = Date.now();
  const entries: ExceptionEntry[] = servers.flatMap((server) => {
    const rules = byServer[server.id];
    if (!rules) return [];
    const serverChannels = channels.get(server.id) ?? [];
    const rank = (exception: NotificationException) =>
      exception.scope === "server"
        ? -1
        : exception.scope === "agent"
          ? agents.findIndex((agent) => agent.serverId === server.id && agent.id === exception.id)
          : agents.length + serverChannels.findIndex((channel) => channel.id === exception.id);
    return [...rules.exceptions]
      .sort((left, right) => rank(left) - rank(right))
      .flatMap((exception): ExceptionEntry[] => {
        const key = `${server.id}:${exception.scope}:${exception.id}`;
        if (exception.scope === "server")
          return [{ key, server, exception, name: server.name, agent: undefined, channel: undefined }];
        if (exception.scope === "agent") {
          const agent = agentsById.get(`${server.id}:${exception.id}`);
          return agent ? [{ key, server, exception, name: agent.name, agent, channel: undefined }] : [];
        }
        const channel = serverChannels.find((candidate) => candidate.id === exception.id);
        return channel ? [{ key, server, exception, name: `#${channel.name}`, agent: undefined, channel }] : [];
      });
  });

  const failedServers = servers.filter((server) => !byServer[server.id] && loadFailed.includes(server.id));
  const waiting = servers.some((server) => !byServer[server.id] && loading.has(server.id));

  function addException(serverId: string, scope: NotificationScope, id: string): void {
    const rules = byServer[serverId];
    if (!rules) return;
    void haptics.selection();
    const kinds = effectiveNotificationKinds(rules, {
      agentId: scope === "agent" ? id : null,
      channelId: scope === "channel" ? id : null,
    });
    saveException(serverId, notificationException(scope, id, "custom", kinds));
    router.push(exceptionEditorHref(serverId, scope, id));
  }

  return (
    <>
      <NotificationKindSections
        kinds={defaults.kinds}
        disabled={!editable}
        needsFooter={t("mobile.settings.notificationRules.needsFooter")}
        updatesFooter={t("mobile.settings.notificationRules.updatesFooter")}
        onToggle={(kind, on) => changeDefaults({ kinds: toggledKinds(defaults.kinds, kind, on) })}
      />
      {onlyMyAgentsShown ? (
        <SettingsSection
          title={t("mobile.settings.notificationRules.agents")}
          footer={t("mobile.settings.notificationRules.onlyMyAgentsFooter")}
        >
          <SettingsRow>
            <SettingsSwitch
              value={defaults.onlyMyAgents === true}
              disabled={!editable}
              label={t("mobile.settings.notificationRules.onlyMyAgents")}
              dark={dark}
              onValueChange={(onlyMyAgents) => changeDefaults({ onlyMyAgents })}
            />
          </SettingsRow>
        </SettingsSection>
      ) : null}
      <SettingsSection
        title={t("mobile.settings.notificationRules.exceptionsTitle")}
        footer={t("mobile.settings.notificationRules.exceptionsFooter")}
      >
        {entries.map((entry) => {
          const offline = entry.server.state !== "online";
          const own = exceptionSummary(entry.exception, now, text);
          const summary = offline
            ? t("mobile.settings.notificationRules.offline")
            : (own ?? t("mobile.settings.notificationRules.level.default"));
          return (
            <SettingsRow
              key={entry.key}
              disabled={offline}
              accessibilityLabel={`${entry.name}, ${summary}`}
              leading={
                <NotificationExceptionLead
                  server={entry.server}
                  scope={entry.exception.scope}
                  agent={entry.agent}
                  channel={entry.channel}
                  agents={membersByServer(entry.server.id)}
                />
              }
              onPress={() =>
                router.push(exceptionEditorHref(entry.server.id, entry.exception.scope, entry.exception.id))
              }
            >
              <Typography.Paragraph numberOfLines={1}>{entry.name}</Typography.Paragraph>
              <Typography.Paragraph type="body-xs" className="text-grouped-secondary">
                {summary}
              </Typography.Paragraph>
            </SettingsRow>
          );
        })}
        {failedServers.flatMap((server) => [
          <View key={`${server.id}:error`} className="px-4 py-2">
            <RetryLine
              message={t("mobile.settings.notificationRules.loadFailed", { server: server.name })}
              retrying={loading.has(server.id) || server.state !== "online"}
              onRetry={() => retry(server.id)}
            />
          </View>,
        ])}
        <AddExceptionMenu
          servers={writable}
          disabled={!editable || waiting}
          channels={channels}
          byServer={byServer}
          agents={agents}
          onAdd={addException}
        />
      </SettingsSection>
      <SettingsSection
        title={t("mobile.settings.notificationRules.devicesTitle")}
        footer={t("mobile.settings.notificationRules.awayFooter")}
      >
        <SettingsRow description={t("mobile.settings.notificationRules.awayOnlyHint")}>
          <SettingsSwitch
            value={defaults.phoneOnlyWhenAway}
            disabled={!editable}
            label={t("mobile.settings.notificationRules.awayOnly")}
            dark={dark}
            onValueChange={(phoneOnlyWhenAway) => changeDefaults({ phoneOnlyWhenAway })}
          />
        </SettingsRow>
        <SettingsRow
          disabled={!editable || !defaults.phoneOnlyWhenAway}
          trailing={
            <SettingsPicker<number>
              value={defaults.awayAfterSeconds}
              options={NOTIFICATION_AWAY_SECONDS.map((seconds) => ({ value: seconds, label: t(AWAY_KEYS[seconds]) }))}
              enabled={editable && defaults.phoneOnlyWhenAway}
              dark={dark}
              label={t("mobile.settings.notificationRules.awayAfter")}
              onChange={(awayAfterSeconds) => changeDefaults({ awayAfterSeconds })}
            />
          }
        >
          <Typography.Paragraph>{t("mobile.settings.notificationRules.awayAfter")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      <PhoneMutes servers={servers} />
    </>
  );
}

function PhoneMutes({ servers }: { servers: readonly MobileServer[] }) {
  const { t } = useText();
  const preference = usePushNotificationPreference();
  const liveActivities = useLiveActivitiesPreference();
  const [failure, setFailure] = useState<SaveFailure | null>(null);
  const now = Date.now();
  const muted = servers.filter((server) => mutedUntil(serverNotificationSetting(preference, server.id), now) !== null);
  if (muted.length === 0) return null;
  const enabled =
    preference.ready && !preference.saving && (preference.enabled || (!isAndroid && liveActivities.enabled));
  return (
    <SettingsSection
      title={t("mobile.settings.notificationRules.phoneMuteTitle")}
      failure={failure}
      footer={t("mobile.settings.notificationRules.phoneMuteFooter")}
    >
      {muted.map((server) => (
        <ServerMuteRow
          key={server.id}
          serverId={server.id}
          enabled={enabled}
          label={server.name}
          onError={setFailure}
        />
      ))}
    </SettingsSection>
  );
}

function addActionId(serverId: string, scope: NotificationScope, id: string): string {
  return [serverId, scope, id].join(ADD_SEPARATOR);
}

function AddExceptionMenu({
  servers,
  disabled,
  channels,
  byServer,
  agents,
  onAdd,
}: {
  servers: readonly MobileServer[];
  disabled: boolean;
  channels: ReadonlyMap<string, readonly ChannelSummary[]>;
  byServer: Readonly<Record<string, NotificationRules>>;
  agents: readonly MobileAgent[];
  onAdd: (serverId: string, scope: NotificationScope, id: string) => void;
}) {
  const { t } = useText();
  const accent = String(useThemeColor("accent"));
  const label = t("mobile.settings.notificationRules.add");
  const taken = (serverId: string, scope: NotificationScope, id: string) =>
    byServer[serverId]?.exceptions.some((exception) => exception.scope === scope && exception.id === id) ?? true;
  const actions = servers
    .map((server) => {
      const agentItems = [
        ...(taken(server.id, "server", NOTIFICATION_SERVER_SCOPE_ID)
          ? []
          : [
              {
                id: addActionId(server.id, "server", NOTIFICATION_SERVER_SCOPE_ID),
                title: t("mobile.settings.notifications.wholeServer"),
              },
            ]),
        ...agents
          .filter((agent) => agent.serverId === server.id && !taken(server.id, "agent", agent.id))
          .map((agent) => ({ id: addActionId(server.id, "agent", agent.id), title: agent.name })),
      ];
      const channelItems = (channels.get(server.id) ?? [])
        .filter((channel) => !taken(server.id, "channel", channel.id))
        .map((channel) => ({ id: addActionId(server.id, "channel", channel.id), title: `#${channel.name}` }));
      const groups = [
        {
          id: `agents:${server.id}`,
          title: t("mobile.settings.notificationRules.agents"),
          displayInline: true,
          subactions: agentItems,
        },
        {
          id: `channels:${server.id}`,
          title: t("mobile.settings.notificationRules.channels"),
          displayInline: true,
          subactions: channelItems,
        },
      ].filter((group) => group.subactions.length > 0);
      return { id: `server:${server.id}`, title: server.name, subactions: groups };
    })
    .filter((server) => server.subactions.length > 0);
  const off = disabled || actions.length === 0;
  const row = (
    <SettingsRow
      disabled={off}
      disclosure={false}
      leading={
        <View className="py-1.5 pr-1">
          <Plus size={22} color={accent} />
        </View>
      }
    >
      <Typography.Paragraph className="text-accent">{label}</Typography.Paragraph>
    </SettingsRow>
  );
  if (off)
    return (
      <View accessible accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: true }}>
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {row}
        </View>
      </View>
    );
  return (
    <CoveringMenuView
      accessibilityLabel={label}
      actions={actions}
      onPressAction={({ nativeEvent }) => {
        const [serverId, scope, id] = nativeEvent.event.split(ADD_SEPARATOR);
        if (!serverId || !id || (scope !== "server" && scope !== "agent" && scope !== "channel")) return;
        if (taken(serverId, scope, id)) return;
        onAdd(serverId, scope, id);
      }}
    >
      {row}
    </CoveringMenuView>
  );
}
