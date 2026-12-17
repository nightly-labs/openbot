import {
  type AgentNotificationLevelsSnapshot,
  agentNotificationLevelMap,
  type ClientAgentSummary,
  type NotificationRules,
  type ServerNotificationLevel,
  type ServerSummary,
} from "@openbot/contracts/ipc";
import type {
  NotificationMatrixAgents,
  NotificationMatrixServer,
} from "@openbot/ui/features/settings/NotificationMatrix";
import { currentText } from "@openbot/ui/text";
import { createEffect, createMemo, createStore } from "solid-js";
import { createNotificationRulesModel, serverKeepsOnlyMyAgents } from "../settings/notification-rules-store";
import { isHostAgentPicture, shownAgentPicture } from "./web-agent-pictures";
import type { createWebServerNotifications } from "./web-notification-preferences";
import type { WebWorkspaceRuntime } from "./web-runtime";

interface HostLevelsEntry {
  status: "loading" | "failed" | "ready";
  agents: ClientAgentSummary[];
  levels: AgentNotificationLevelsSnapshot | null;
  pictures: Record<string, string>;
}

export function createWebNotificationSettings(options: {
  visible: () => boolean;
  servers: () => readonly ServerSummary[];
  runtime: Pick<
    WebWorkspaceRuntime,
    | "notificationSettings"
    | "setHostAgentNotificationLevel"
    | "setOwnServerNotificationLevel"
    | "updateAgent"
    | "notificationRulesSettings"
    | "setNotificationDefaults"
    | "setNotificationException"
    | "removeNotificationException"
    | "hostAgentPicture"
  >;
  openHostId: () => string | null;
  notifications: ReturnType<typeof createWebServerNotifications>;
  setLocalLevel: (hostId: string, level: ServerNotificationLevel) => void;
  setMuted: (hostId: string, muted: boolean, durationMs?: number) => void;
  onLevelsWritten: (hostId: string, levels: AgentNotificationLevelsSnapshot) => void;
  onRulesWritten: (hostId: string, rules: NotificationRules) => void;
}) {
  const [entries, setEntries] = createStore<Record<string, HostLevelsEntry>>({});
  const generations = new Map<string, number>();
  const unsupported = () => new Error(currentText().t("error.team.notificationRulesUnsupported"));
  const rules = createNotificationRulesModel({
    visible: options.visible,
    servers: () =>
      options.servers().map((server) => ({
        id: server.id,
        name: server.name,
        logoUrl: server.logoUrl,
        appearance: server.appearance ?? null,
        offline: server.state !== "online",
        onlyMyAgents: serverKeepsOnlyMyAgents(server),
      })),
    io: {
      read: async (hostId) => {
        const read = options.runtime.notificationRulesSettings;
        return read ? read(hostId) : { rules: null, agents: [], channels: [] };
      },
      setDefaults: async (hostId, defaults) => {
        const write = options.runtime.setNotificationDefaults;
        if (!write) throw unsupported();
        return write(hostId, { defaults });
      },
      setException: async (hostId, exception) => {
        const write = options.runtime.setNotificationException;
        if (!write) throw unsupported();
        return write(hostId, { exception });
      },
      removeException: async (hostId, scope, id) => {
        const write = options.runtime.removeNotificationException;
        if (!write) throw unsupported();
        return write(hostId, { scope, id });
      },
    },
    onRules: options.onRulesWritten,
  });
  const rulesHostIds = createMemo(() => new Set(rules.servers().map((server) => server.id)));

  function rememberLevels(hostId: string, levels: AgentNotificationLevelsSnapshot | null): void {
    setEntries((draft) => {
      const entry = draft[hostId];
      if (entry) entry.levels = levels;
    });
    options.notifications.setSyncedLevel(hostId, levels?.server ?? null);
  }

  async function load(hostId: string): Promise<void> {
    const read = options.runtime.notificationSettings;
    const generation = (generations.get(hostId) ?? 0) + 1;
    generations.set(hostId, generation);
    setEntries((draft) => {
      draft[hostId] = {
        status: "loading",
        agents: draft[hostId]?.agents ?? [],
        levels: draft[hostId]?.levels ?? null,
        pictures: draft[hostId]?.pictures ?? {},
      };
    });
    try {
      if (!read) return markFailed(hostId, generation);
      const { agents, levels } = await read(hostId);
      if (generations.get(hostId) !== generation) return;
      setEntries((draft) => {
        draft[hostId] = { status: "ready", agents, levels, pictures: draft[hostId]?.pictures ?? {} };
      });
      options.notifications.setSyncedLevel(hostId, levels?.server ?? null);
      void loadPictures(hostId, generation, agents);
    } catch {
      markFailed(hostId, generation);
    }
  }

  async function loadPictures(hostId: string, generation: number, agents: readonly ClientAgentSummary[]) {
    const read = options.runtime.hostAgentPicture;
    if (!read) return;
    for (const agent of agents) {
      const source = agent.avatarUrl;
      const key = `${agent.id} ${source}`;
      if (!isHostAgentPicture(source) || entries[hostId]?.pictures[key]) continue;
      const url = await read(hostId, agent.id, source).catch(() => null);
      if (generations.get(hostId) !== generation) return;
      if (!url) continue;
      setEntries((draft) => {
        const entry = draft[hostId];
        if (entry) entry.pictures[key] = url;
      });
    }
  }

  function markFailed(hostId: string, generation: number): void {
    if (generations.get(hostId) !== generation) return;
    setEntries((draft) => {
      const entry = draft[hostId];
      if (entry) entry.status = "failed";
    });
  }

  const onlineHostIds = createMemo(() =>
    options.visible()
      ? options
          .servers()
          .filter((server) => server.state === "online")
          .map((server) => server.id)
          .join("\n")
      : "",
  );
  createEffect(onlineHostIds, (ids, previous) => {
    if (!ids) return;
    const before = new Set(previous ? previous.split("\n") : []);
    for (const hostId of ids.split("\n")) if (!before.has(hostId)) void load(hostId);
  });

  function keepsLevels(hostId: string): boolean | null {
    const entry = entries[hostId];
    if (entry?.status !== "ready") return null;
    return entry.levels !== null;
  }

  function matrixAgents(hostId: string): NotificationMatrixAgents {
    const entry = entries[hostId];
    if (!entry || entry.status === "loading") return { status: "loading" };
    if (entry.status === "failed") return { status: "failed" };
    const levels = entry.levels;
    if (!levels) return { status: "unsupported" };
    const own = agentNotificationLevelMap(levels);
    const open = hostId === options.openHostId();
    return {
      status: "ready",
      agents: entry.agents
        .filter((agent) => agent.notifications || open)
        .map((agent) => ({
          id: agent.id,
          name: agent.name,
          detail: agent.title,
          avatarSeed: agent.avatarSeed,
          avatarHue: agent.avatarHue,
          avatarUrl: shownAgentPicture(agent.avatarUrl, entry.pictures[`${agent.id} ${agent.avatarUrl}`]),
          level: own.get(agent.id) ?? null,
        })),
    };
  }

  const matrixServers = createMemo((): NotificationMatrixServer[] =>
    options
      .servers()
      .filter((server) => !rulesHostIds().has(server.id))
      .map((server) => ({
        id: server.id,
        name: server.name,
        logoUrl: server.logoUrl,
        level: server.notificationLevel,
        muted: server.notificationsMuted,
        mutedUntil: server.notificationsMutedUntil,
        offline: server.state !== "online",
        deviceOnly: keepsLevels(server.id) === false,
        agents: matrixAgents(server.id),
      })),
  );

  async function setServerLevel(hostId: string, level: ServerNotificationLevel): Promise<void> {
    const write = options.runtime.setOwnServerNotificationLevel;
    if (keepsLevels(hostId) !== false && write) rememberLevels(hostId, await write(hostId, level));
    options.setLocalLevel(hostId, level);
  }

  async function setAgentLevel(hostId: string, agentId: string, level: ServerNotificationLevel | null): Promise<void> {
    const write = options.runtime.setHostAgentNotificationLevel;
    if (!write) return;
    const levels = await write(hostId, { agentId, level });
    rememberLevels(hostId, levels);
    options.onLevelsWritten(hostId, levels);
    const agent = entries[hostId]?.agents.find((candidate) => candidate.id === agentId);
    if (level === null || !agent || agent.notifications || hostId !== options.openHostId()) return;
    await options.runtime.updateAgent({ agentId, notifications: true });
    setEntries((draft) => {
      const turnedOn = draft[hostId]?.agents.find((candidate) => candidate.id === agentId);
      if (turnedOn) turnedOn.notifications = true;
    });
  }

  async function mute(hostId: string, durationMs: number | null): Promise<void> {
    if (durationMs === null) options.setMuted(hostId, true);
    else options.setMuted(hostId, true, durationMs);
  }

  async function unmute(hostId: string): Promise<void> {
    options.setMuted(hostId, false);
  }

  return {
    matrixServers,
    setServerLevel,
    setAgentLevel,
    mute,
    unmute,
    retry: (hostId: string) => void load(hostId),
    applyLevels: rememberLevels,
    rules,
  };
}

export type WebNotificationSettings = ReturnType<typeof createWebNotificationSettings>;
