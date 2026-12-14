import type { RemoteWorkspacePreferences } from "@openbot/team-client";
import { useEffect } from "react";
import { AppState } from "react-native";
import type { MobileChannelStore } from "@/features/channels/model/channel-store";
import { usePushNotificationPreference } from "@/features/settings/model/push-notifications";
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

  useEffect(() => {
    const setBadge = native?.setBadge;
    if (!setBadge || !serversReady || shown === null) return;
    let sent: number | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const send = () => {
      timer = null;
      const count = shown ? unreadTotal({ servers, agents, preferences, liveState, channelStore }) : 0;
      if (count === null || count === sent) return;
      sent = count;
      setBadge(count).catch((error: unknown) =>
        supportLog.add("warn", "app", `App icon badge not set: ${supportLogValue(error)}`),
      );
    };
    const schedule = () => {
      timer ??= setTimeout(send, BADGE_DELAY_MS);
    };
    schedule();
    const stopLive = liveState.subscribeKeys(UNREAD_KEYS, schedule);
    const stopChannels = servers.map((server) => channelStore.subscribe(server.id, schedule));
    const appState = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      sent = null;
      schedule();
    });
    return () => {
      appState.remove();
      stopLive();
      for (const stop of stopChannels) stop();
      if (timer) clearTimeout(timer);
    };
  }, [servers, serversReady, agents, preferences, liveState, channelStore, shown]);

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
  let total = 0;
  for (const server of servers) {
    const hidden = new Set(preferences[server.id]?.hidden ?? []);
    const hiddenChannels = new Set(preferences[server.id]?.hiddenChannels ?? []);
    for (const agent of agents) {
      if (agent.serverId !== server.id || hidden.has(agent.id) || !unread.has(agent.id)) continue;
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
