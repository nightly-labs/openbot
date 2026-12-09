import { avatarHeadColor } from "@openbot/brand/bloub-avatar";
import type { RemoteWorkspacePreferences } from "@openbot/team-client";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { useCSSVariable } from "uniwind";
import { useAppLock } from "@/features/app-lock/model/app-lock";
import { appLockEnabled } from "@/features/app-lock/model/app-lock-storage";
import { useShortcutAgent } from "@/features/shortcuts/model/shortcut-agent";
import { shortcutsSupported } from "@/features/shortcuts/shortcuts-native";
import { supportLog, supportLogValue } from "@/features/support/model/support-log";
import { buildWatchSnapshot, WATCH_SNAPSHOT_LIVE_KEYS } from "@/features/watch/model/watch-snapshot";
import { useMobileWorkspaceActions, useMobileWorkspaceSelector } from "@/features/workspace/context/workspace-store";
import { phoneSidebarPins } from "@/features/workspace/model/agent-pins";
import { showsOnline } from "@/features/workspace/model/server-status";
import type { MobileAgent, MobileServer } from "@/features/workspace/model/workspace-types";
import { currentText, type MobileText, useText } from "@/shared/lib/text";
import { resetWidgetLinks } from "./model/widget-links";
import { removeWidgetPictures, syncWidgetPictures, widgetPicture } from "./model/widget-pictures";
import { buildWidgetProps, type ServerRoutines, WIDGET_ROUTINE_LIMIT, type WidgetPropsSet } from "./model/widget-props";
import { widgetKit } from "./widget-kit";
import type { WidgetKit } from "./widget-kit.types";

interface WidgetSyncProps {
  servers: readonly MobileServer[];
  serversReady: boolean;
  agents: readonly MobileAgent[];
  preferences: Readonly<Record<string, RemoteWorkspacePreferences>>;
}

const SEND_DELAY_MS = 600;
const PICTURE_DELAY_MS = 2_500;
const ROUTINE_REFRESH_MS = 15 * 60_000;
const ROUTINE_PAST_MS = 24 * 60 * 60_000;
const ROUTINE_AHEAD_MS = 7 * 24 * 60 * 60_000;
const WIDGET_FALLBACK_ACCENT = "#0A84FF";

let currentSend: (() => void) | null = null;

export function flushWidgets(): void {
  currentSend?.();
}

function contentKey(set: WidgetPropsSet): string {
  return JSON.stringify(set, (key, value: unknown) => (key === "updated" ? undefined : value));
}

function sendWidgets(kit: WidgetKit, set: WidgetPropsSet, now: number): boolean {
  try {
    kit.update(set, now);
    return true;
  } catch (error) {
    supportLog.add("warn", "app", `Widgets not updated: ${supportLogValue(error)}`);
    return false;
  }
}

type AgentOption = { name: string; value: string };

function firstAgentOption(t: MobileText["t"]): AgentOption {
  return { name: t("mobile.widget.agents.first"), value: "first" };
}

function configureAgents(kit: WidgetKit, options: AgentOption[]): void {
  try {
    kit.configure({ agents: options });
  } catch (error) {
    supportLog.add("warn", "app", `Widget options not saved: ${supportLogValue(error)}`);
  }
}

export function resetWidgets(): void {
  resetWidgetLinks();
  const kit = widgetKit();
  if (!kit) return;
  removeWidgetPictures(kit.dir);
  configureAgents(kit, [firstAgentOption(currentText().t)]);
  const now = Date.now();
  sendWidgets(
    kit,
    buildWidgetProps({
      status: "signedOut",
      snapshot: null,
      shortcutAgent: null,
      shortcutAgentChoosable: shortcutsSupported,
      routines: [],
      picture: () => null,
      dir: kit.dir,
      now,
      text: currentText(),
      accent: WIDGET_FALLBACK_ACCENT,
    }),
    now,
  );
}

export function WidgetSync(props: WidgetSyncProps): ReactNode {
  const kit = widgetKit();
  const lockKnown = useAppLock((state) => state.status !== "loading");
  return kit && lockKnown ? <WidgetKitSync kit={kit} {...props} /> : null;
}

function WidgetKitSync({
  kit,
  servers,
  serversReady,
  agents,
  preferences,
}: WidgetSyncProps & { kit: WidgetKit }): null {
  const text = useText();
  const accent = String(useCSSVariable("--openbot-accent"));
  const actions = useMobileWorkspaceActions();
  const liveState = actions.liveState;
  const sidebarByServer = useMobileWorkspaceSelector((current) => current.sidebarByServer);
  const folderPinsByServer = useMobileWorkspaceSelector((current) => current.folderPinsByServer);
  const locked = useAppLock((state) => state.status !== "ready" || appLockEnabled(state.config));
  const shortcutTarget = useShortcutAgent((state) => state.target);
  const lastShortcutRef = useRef<MobileAgent | null>(null);
  const [routines, setRoutines] = useState<readonly ServerRoutines[]>([]);
  const serversRef = useRef(servers);
  serversRef.current = servers;
  const onlineKey = servers
    .filter(showsOnline)
    .map((server) => server.id)
    .join(",");
  const sentKey = useRef<string | null>(null);
  const configuredKey = useRef<string | null>(null);

  const build = useCallback((): WidgetPropsSet => {
    const now = Date.now();
    if (locked) {
      return buildWidgetProps({
        status: "locked",
        snapshot: null,
        shortcutAgent: null,
        shortcutAgentChoosable: shortcutsSupported,
        routines: [],
        picture: () => null,
        dir: kit.dir,
        now,
        text,
        accent,
      });
    }
    const byKey = new Map(agents.map((agent) => [`${agent.serverId}/${agent.id}`, agent]));
    const snapshot = buildWatchSnapshot({
      servers,
      agents,
      hidden: (serverId) => preferences[serverId]?.hidden ?? [],
      hiddenChannels: (serverId) => preferences[serverId]?.hiddenChannels ?? [],
      pins: (serverId) => {
        const current = preferences[serverId];
        return current ? phoneSidebarPins(current) : [];
      },
      folderPins: (serverId) => folderPinsByServer[serverId] ?? [],
      layout: (serverId) => sidebarByServer[serverId]?.layout ?? null,
      paused: false,
      live: liveState.get(),
      conversation: (agentId) => actions.conversationStore.get(agentId),
      avatar: () => undefined,
      faces: () => undefined,
      channels: (serverId) => {
        const state = actions.channelStore.get(serverId);
        return state.supported ? state.channels : [];
      },
      online: showsOnline,
      watchKey: () => undefined,
      serverPicture: () => undefined,
      account: undefined,
      text,
      accent,
    });
    const serverIds = new Set(servers.map((server) => server.id));
    const shortcutKey = shortcutTarget ? `${shortcutTarget.serverId}/${shortcutTarget.agentId}` : null;
    const shortcutServerLoaded = agents.some((agent) => agent.serverId === shortcutTarget?.serverId);
    const shortcutServerKept = shortcutTarget ? serverIds.has(shortcutTarget.serverId) : false;
    const lastShortcut = shortcutServerLoaded || !shortcutServerKept ? null : lastShortcutRef.current;
    const shortcut = shortcutKey
      ? (byKey.get(shortcutKey) ??
        (lastShortcut && `${lastShortcut.serverId}/${lastShortcut.id}` === shortcutKey ? lastShortcut : undefined))
      : undefined;
    lastShortcutRef.current = shortcut ?? null;
    if (shortcutKey && shortcut) byKey.set(shortcutKey, shortcut);
    return buildWidgetProps({
      status: "ready",
      snapshot,
      shortcutAgent: shortcut
        ? {
            serverId: shortcut.serverId,
            agentId: shortcut.id,
            name: shortcut.name,
            color: avatarHeadColor(shortcut.avatarSeed, shortcut.avatarHue, shortcut.avatarColor),
          }
        : null,
      shortcutAgentChoosable: shortcutsSupported,
      routines: routines.filter((item) => serverIds.has(item.serverId)),
      picture: ({ serverId, agentId }) => {
        const agent = byKey.get(`${serverId}/${agentId}`);
        return agent ? widgetPicture(kit.dir, agent) : null;
      },
      dir: kit.dir,
      now,
      text,
      accent,
    });
  }, [
    locked,
    kit,
    agents,
    servers,
    preferences,
    sidebarByServer,
    folderPinsByServer,
    liveState,
    actions,
    text,
    accent,
    routines,
    shortcutTarget,
  ]);
  const buildRef = useRef(build);
  buildRef.current = build;

  const send = useCallback(() => {
    const set = buildRef.current();
    const key = contentKey(set);
    if (key === sentKey.current) return;
    if (sendWidgets(kit, set, Date.now())) sentKey.current = key;
  }, [kit]);

  useEffect(() => {
    if (!serversReady && !locked) return;
    currentSend = send;
    return () => {
      if (currentSend === send) currentSend = null;
    };
  }, [serversReady, locked, send]);

  useEffect(() => {
    if (locked) removeWidgetPictures(kit.dir);
    else syncWidgetPictures(kit.dir, agents);
  }, [kit, agents, locked]);

  useEffect(() => {
    if (locked || !serversReady) return;
    let stopped = false;
    const online = new Set(onlineKey.split(","));
    const load = async () => {
      const now = Date.now();
      const range = {
        from: new Date(now - ROUTINE_PAST_MS).toISOString(),
        to: new Date(now + ROUTINE_AHEAD_MS).toISOString(),
      };
      const loaded = await Promise.all(
        serversRef.current
          .filter((server) => online.has(server.id))
          .map(async (server): Promise<ServerRoutines | null> => {
            try {
              const calendar = await actions.loadRoutineCalendar(range, server.id, undefined, WIDGET_ROUTINE_LIMIT);
              const channels = actions.channelStore.get(server.id).channels;
              return {
                serverId: server.id,
                serverName: server.name,
                calendar,
                channelName: (channelId) => channels.find((channel) => channel.id === channelId)?.name ?? null,
              };
            } catch {
              return null;
            }
          }),
      );
      if (!stopped) setRoutines(loaded.filter((item): item is ServerRoutines => item !== null));
    };
    void load();
    const timer = setInterval(() => void load(), ROUTINE_REFRESH_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [locked, serversReady, onlineKey, actions]);

  useEffect(() => {
    if (!serversReady && !locked) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const schedule = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        send();
      }, SEND_DELAY_MS);
    };
    const unsubscribe = liveState.subscribeKeys(WATCH_SNAPSHOT_LIVE_KEYS, schedule);
    const channelUnsubscribes = servers.map((server) => actions.channelStore.subscribe(server.id, schedule));
    return () => {
      unsubscribe();
      for (const stop of channelUnsubscribes) stop();
      if (timer) clearTimeout(timer);
    };
  }, [serversReady, locked, liveState, servers, actions, send]);

  useEffect(() => {
    if (!serversReady && !locked) return;
    const set = build();
    const now = setTimeout(() => send(), SEND_DELAY_MS);
    const pictures = setTimeout(() => send(), PICTURE_DELAY_MS);
    const options = [
      firstAgentOption(text.t),
      ...(locked
        ? []
        : set.favoriteAgents.agents.map((agent) => ({
            name: agent.server ? `${agent.name} · ${agent.server}` : agent.name,
            value: agent.key,
          }))),
    ];
    const key = JSON.stringify(options);
    if (key !== configuredKey.current) {
      configuredKey.current = key;
      configureAgents(kit, options);
    }
    return () => {
      clearTimeout(now);
      clearTimeout(pictures);
    };
  }, [serversReady, locked, build, send, kit, text]);

  return null;
}
