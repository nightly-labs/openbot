import { agentNotificationLevelMap, EMPTY_AGENT_NOTIFICATION_LEVELS } from "@openbot/contracts/ipc";
import type { RemoteWorkspacePreferences } from "@openbot/team-client";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import type { MobileChannelStore } from "@/features/channels/model/channel-store";
import {
  effectiveServerNotificationSetting,
  useSyncedNotificationLevels,
} from "@/features/settings/model/notification-levels";
import { mutedUntil, usePushNotificationPreference } from "@/features/settings/model/push-notifications";
import { supportLog, supportLogValue } from "@/features/support/model/support-log";
import { useMobileWorkspaceActions } from "@/features/workspace/context/workspace-store";
import type { LiveWorkspaceStore } from "@/features/workspace/model/live-workspace-store";
import type { MobileAgent, MobileServer } from "@/features/workspace/model/workspace-types";
import { pushNotificationsNative as native } from "./push-notifications-native";

interface AppBadgeSyncProps {
  servers: readonly MobileServer[];
  serversReady: boolean;
  agents: readonly MobileAgent[];
  preferences: Readonly<Record<string, RemoteWorkspacePreferences>>;
}

const BADGE_DELAY_MS = 500;
const UNREAD_KEYS = ["unreadAgentIds", "unreadCounts"] as const;

export function AppBadgeSync({ servers, serversReady, agents, preferences }: AppBadgeSyncProps): null {
  const { liveState, channelStore } = useMobileWorkspaceActions();
  const shown = usePushNotificationPreference((state) =>
    state.ready ? state.enabled && state.permission !== "denied" : null,
  );

  const input = useRef({ servers, agents, preferences });
  const scheduleRef = useRef<(() => void) | null>(null);
  const serverIds = servers.map((server) => server.id).join("\n");

  useEffect(() => {
    input.current = { servers, agents, preferences };
    scheduleRef.current?.();
  }, [servers, agents, preferences]);

  useEffect(() => {
    const setBadge = native?.setBadge;
    if (!setBadge || !serversReady || shown === null) return;
    let sent: number | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const send = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      const count = shown ? unreadTotal({ ...input.current, liveState, channelStore }) : 0;
      if (count === null || count === sent) return;
      sent = count;
      setBadge(count).catch((error: unknown) =>
        supportLog.add("warn", "app", `App icon badge not set: ${supportLogValue(error)}`),
      );
    };
    const schedule = () => {
      timer ??= setTimeout(send, BADGE_DELAY_MS);
    };
    scheduleRef.current = schedule;
    schedule();
    const stopLive = liveState.subscribeKeys(UNREAD_KEYS, schedule);
    const stopChannels = serverIds
      .split("\n")
      .filter(Boolean)
      .map((serverId) => channelStore.subscribe(serverId, schedule));
    const stopPreference = usePushNotificationPreference.subscribe((state, previous) => {
      if (state.servers !== previous.servers) schedule();
    });
    const stopLevels = useSyncedNotificationLevels.subscribe((state, previous) => {
      if (state.servers !== previous.servers) schedule();
    });
    const appState = AppState.addEventListener("change", (state) => {
      sent = null;
      if (state === "active") schedule();
      else send();
    });
    return () => {
      if (scheduleRef.current === schedule) scheduleRef.current = null;
      appState.remove();
      stopPreference();
      stopLevels();
      stopLive();
      for (const stop of stopChannels) stop();
      if (timer) clearTimeout(timer);
    };
  }, [serverIds, serversReady, liveState, channelStore, shown]);

  return null;
}

function unreadTotal({
  servers,
  agents,
  preferences,
  liveState,
  channelStore,
}: Omit<AppBadgeSyncProps, "serversReady"> & {
  liveState: LiveWorkspaceStore;
  channelStore: MobileChannelStore;
}): number | null {
  const { unreadAgentIds, unreadCounts } = liveState.get();
  if (agents.length > 0 && Object.keys(unreadCounts).length === 0) return null;
  const unread = new Set(unreadAgentIds);
  const preference = usePushNotificationPreference.getState();
  const synced = useSyncedNotificationLevels.getState().servers;
  const now = Date.now();
  let total = 0;
  for (const server of servers) {
    const setting = effectiveServerNotificationSetting(preference, synced[server.id], server.id);
    if (setting.level === "nothing" || mutedUntil(setting, now) === Number.POSITIVE_INFINITY) continue;
    const agentLevels = agentNotificationLevelMap(synced[server.id] ?? EMPTY_AGENT_NOTIFICATION_LEVELS);
    const hidden = new Set(preferences[server.id]?.hidden ?? []);
    const hiddenChannels = new Set(preferences[server.id]?.hiddenChannels ?? []);
    for (const agent of agents) {
      if (agent.serverId !== server.id || hidden.has(agent.id) || !unread.has(agent.id)) continue;
      if (agentLevels.get(agent.id) === "nothing") continue;
      total += Math.max(1, unreadCounts[agent.id] ?? 1);
    }
    const channels = channelStore.peek(server.id);
    if (!channels?.supported) continue;
    for (const channel of channels.channels) {
      if (channel.archived || hiddenChannels.has(channel.id)) continue;
      total += channel.unreadCount;
    }
  }
  return total;
}
