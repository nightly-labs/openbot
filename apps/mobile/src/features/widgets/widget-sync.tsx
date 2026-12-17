import { avatarHeadColor } from "@openbot/brand/bloub-avatar";
import { ROUTINE_MINIMUM_INTERVAL_MINUTES } from "@openbot/contracts/ipc";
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
import { useAppForeground } from "@/shared/lib/use-app-foreground";
import { CustomWidgetSync, resetCustomWidget } from "./custom-widget-sync";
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
const ROUTINE_RUNS_PER_ROUTINE =
  WIDGET_ROUTINE_LIMIT + Math.ceil(ROUTINE_REFRESH_MS / (ROUTINE_MINIMUM_INTERVAL_MINUTES * 60_000));
const WIDGET_FALLBACK_ACCENT = "#0A84FF";

let currentSend: (() => void) | null = null;

export function flushWidgets(): void {
  currentSend?.();
}

const SEND_INTERVAL_MS = 5_000;
const FOREGROUND_SEND_INTERVAL_MS = 2 * 60_000;
const WIDGET_KINDS = ["needsYou", "favoriteAgents", "recentChats", "routines", "agentActions"] as const;

type WidgetKind = (typeof WIDGET_KINDS)[number];
type SentWidgets = Partial<Record<WidgetKind, { key: string; updated: string }>>;

function contentKey(props: WidgetPropsSet[WidgetKind]): string {
  return JSON.stringify(props, (key, value: unknown) => (key === "updated" ? undefined : value));
}

function changedWidgets(
  set: WidgetPropsSet,
  sent: SentWidgets,
  held: readonly WidgetKind[],
): { parts: Partial<WidgetPropsSet>; next: SentWidgets } {
  const keys = WIDGET_KINDS.filter((kind) => !held.includes(kind)).map((kind) => ({
    kind,
    key: contentKey(set[kind]),
    updated: set[kind].updated,
  }));
  if (keys.every(({ kind, key }) => sent[kind]?.key === key)) return { parts: {}, next: sent };
  const parts: Partial<WidgetPropsSet> = {};
  const next: SentWidgets = { ...sent };
  for (const { kind, key, updated } of keys) {
    const previous = sent[kind];
    if (previous?.key === key && previous.updated === updated) continue;
    Object.assign(parts, { [kind]: set[kind] });
    next[kind] = { key, updated };
  }
  return { parts, next };
}

function sendWidgets(kit: WidgetKit, set: Partial<WidgetPropsSet>, now: number): boolean {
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
  resetCustomWidget(kit);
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
  return kit && lockKnown ? (
    <>
      <WidgetKitSync kit={kit} {...props} />
      <CustomWidgetSync kit={kit} servers={props.servers} serversReady={props.serversReady} agents={props.agents} />
    </>
  ) : null;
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
  const routinesRef = useRef(routines);
  routinesRef.current = routines;
  const routinesLoadedAt = useRef(new Map<string, number>());
  const routinesLoading = useRef(new Map<string, symbol>());
  const reloadRoutines = useRef(() => {});
  const serversRef = useRef(servers);
  serversRef.current = servers;
  const onlineKey = servers
    .filter(showsOnline)
    .map((server) => server.id)
    .join(",");
  const sentWidgets = useRef<SentWidgets>({});
  const sentAt = useRef(Date.now());
  const foreground = useAppForeground();
  const foregroundRef = useRef(foreground);
  foregroundRef.current = foreground;
  const configuredKey = useRef<string | null>(null);

  const build = useCallback(
    (withPictures = true): WidgetPropsSet => {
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
        routines: routines.flatMap((item) => {
          const server = servers.find((candidate) => candidate.id === item.serverId);
          return server && showsOnline(server) ? [{ ...item, serverName: server.name }] : [];
        }),
        picture: ({ serverId, agentId }) => {
          const agent = withPictures ? byKey.get(`${serverId}/${agentId}`) : undefined;
          return agent ? widgetPicture(kit.dir, agent) : null;
        },
        dir: kit.dir,
        now,
        text,
        accent,
      });
    },
    [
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
    ],
  );
  const buildRef = useRef(build);
  buildRef.current = build;

  const send = useCallback(() => {
    const set = buildRef.current();
    const now = Date.now();
    const routineServersKept = routinesRef.current.every((item) =>
      serversRef.current.some((server) => server.id === item.serverId),
    );
    const shownRoutines = routinesRef.current.filter((item) =>
      showsOnline(serversRef.current.find((server) => server.id === item.serverId)),
    );
    const routinesOutdated =
      routineServersKept &&
      set.routines.status === "ready" &&
      shownRoutines.some((item) => item.calendar.routines.length > 0) &&
      shownRoutines.some((item) => now - (routinesLoadedAt.current.get(item.serverId) ?? 0) > ROUTINE_REFRESH_MS);
    if (routinesOutdated) reloadRoutines.current();
    const { parts, next } = changedWidgets(set, sentWidgets.current, routinesOutdated ? ["routines"] : []);
    if (Object.keys(parts).length === 0) return;
    if (!sendWidgets(kit, parts, now)) return;
    sentWidgets.current = next;
    sentAt.current = now;
  }, [kit]);

  useEffect(() => {
    if (!foreground && (serversReady || locked)) send();
  }, [foreground, serversReady, locked, send]);

  const sentLock = useRef<boolean | null>(null);
  useEffect(() => {
    if (!serversReady && !locked) return;
    const previous = sentLock.current;
    sentLock.current = locked;
    if (previous === locked || (previous === null && !locked)) return;
    send();
  }, [serversReady, locked, send]);

  useEffect(() => {
    if (!serversReady && !locked) return;
    currentSend = send;
    return () => {
      if (currentSend === send) currentSend = null;
    };
  }, [serversReady, locked, send]);

  const picturesSynced = useRef(false);
  useEffect(() => {
    if (locked) removeWidgetPictures(kit.dir);
    else if (serversReady && (agents.length > 0 || servers.length === 0 || picturesSynced.current)) {
      syncWidgetPictures(kit.dir, agents);
      picturesSynced.current = true;
    }
  }, [kit, agents, locked, serversReady, servers.length]);

  useEffect(() => {
    const kept = new Set(servers.map((server) => server.id));
    for (const serverId of routinesLoadedAt.current.keys()) {
      if (!kept.has(serverId)) routinesLoadedAt.current.delete(serverId);
    }
    setRoutines((current) =>
      current.every((item) => kept.has(item.serverId)) ? current : current.filter((item) => kept.has(item.serverId)),
    );
  }, [servers]);

  useEffect(() => {
    if (locked || !serversReady) return;
    const run = Symbol("routines");
    const online = new Set(onlineKey.split(","));
    const stale = (serverId: string, now: number) =>
      now - (routinesLoadedAt.current.get(serverId) ?? 0) > ROUTINE_REFRESH_MS;
    const load = async (due: (serverId: string, now: number) => boolean) => {
      const now = Date.now();
      const targets = serversRef.current.filter(
        (server) => online.has(server.id) && routinesLoading.current.get(server.id) !== run && due(server.id, now),
      );
      if (targets.length === 0) return;
      for (const server of targets) routinesLoading.current.set(server.id, run);
      const range = {
        from: new Date(now - ROUTINE_PAST_MS).toISOString(),
        to: new Date(now + ROUTINE_AHEAD_MS).toISOString(),
      };
      const loaded = await Promise.all(
        targets.map(async (server): Promise<ServerRoutines | null> => {
          try {
            const calendar = await actions.loadRoutineCalendar(range, server.id, undefined, ROUTINE_RUNS_PER_ROUTINE);
            return {
              serverId: server.id,
              serverName: server.name,
              calendar,
              channelName: (channelId) =>
                actions.channelStore.get(server.id).channels.find((channel) => channel.id === channelId)?.name ?? null,
            };
          } catch {
            return null;
          } finally {
            if (routinesLoading.current.get(server.id) === run) routinesLoading.current.delete(server.id);
          }
        }),
      );
      const kept = new Set(serversRef.current.map((server) => server.id));
      const fresh = loaded.filter(
        (item): item is ServerRoutines =>
          item !== null && kept.has(item.serverId) && (routinesLoadedAt.current.get(item.serverId) ?? 0) <= now,
      );
      const expired = targets.filter((server, index) => loaded[index] === null && stale(server.id, Date.now()));
      if (fresh.length === 0 && expired.length === 0) return;
      for (const item of fresh) routinesLoadedAt.current.set(item.serverId, now);
      for (const server of expired) routinesLoadedAt.current.delete(server.id);
      const replaced = new Set([...fresh.map((item) => item.serverId), ...expired.map((server) => server.id)]);
      setRoutines((current) => [
        ...current.filter((item) => !replaced.has(item.serverId) && kept.has(item.serverId)),
        ...fresh,
      ]);
    };
    const loadStale = () => void load(stale);
    reloadRoutines.current = loadStale;
    loadStale();
    const timer = setInterval(() => void load(() => true), ROUTINE_REFRESH_MS);
    return () => {
      reloadRoutines.current = () => {};
      clearInterval(timer);
    };
  }, [locked, serversReady, onlineKey, actions]);

  useEffect(() => {
    if (!serversReady && !locked) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const schedule = () => {
      if (timer) return;
      const interval = foreground ? FOREGROUND_SEND_INTERVAL_MS : SEND_INTERVAL_MS;
      const wait = Math.max(SEND_DELAY_MS, sentAt.current + interval - Date.now());
      timer = setTimeout(() => {
        timer = null;
        send();
      }, wait);
    };
    const unsubscribe = liveState.subscribeKeys(WATCH_SNAPSHOT_LIVE_KEYS, schedule);
    const channelUnsubscribes = servers.map((server) => actions.channelStore.subscribe(server.id, schedule));
    return () => {
      unsubscribe();
      for (const stop of channelUnsubscribes) stop();
      if (timer) clearTimeout(timer);
    };
  }, [serversReady, locked, liveState, servers, actions, send, foreground]);

  useEffect(() => {
    if (!serversReady && !locked) return;
    const set = build(false);
    const interval = foregroundRef.current ? FOREGROUND_SEND_INTERVAL_MS : SEND_INTERVAL_MS;
    const after = (delay: number) => Math.max(delay, sentAt.current + interval - Date.now());
    const now = setTimeout(() => send(), after(SEND_DELAY_MS));
    const pictures = setTimeout(() => send(), after(PICTURE_DELAY_MS));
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
