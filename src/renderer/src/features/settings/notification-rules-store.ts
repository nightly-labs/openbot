import type {
  ChannelSummary,
  ClientAgentSummary,
  NotificationDefaults,
  NotificationException,
  NotificationRules,
  NotificationScope,
  ServerSummary,
} from "@openbot/contracts/ipc";
import {
  NOTIFICATION_ONLY_MY_AGENTS_CAPABILITY,
  NOTIFICATION_RULES_CAPABILITY,
} from "@openbot/contracts/team-protocol/notification-rules-v1";
import { AGENTS_SYNC_COLLECTION, CHANNELS_SYNC_COLLECTION } from "@openbot/contracts/team-protocol/sync-collections";
import {
  newestNotificationDefaultsOf,
  putNotificationException,
  removeNotificationException,
  sameNotificationDefaults,
  showsOnlyMyAgents,
} from "@openbot/team-client/notification-rules";
import type { NotificationRulesServer } from "@openbot/ui/features/settings/NotificationRules";
import { createEffect, createMemo, createStore, onSettled } from "solid-js";
import { serverSupportsCapability } from "../servers/server-capabilities";
import { settingsPort } from "./settings-port";

interface NotificationRulesRead {
  rules: NotificationRules | null;
  agents: readonly ClientAgentSummary[];
  channels: readonly ChannelSummary[];
}

export interface NotificationRulesIo {
  read: (serverId: string) => Promise<NotificationRulesRead>;
  setDefaults: (serverId: string, defaults: NotificationDefaults) => Promise<NotificationRules>;
  setException: (serverId: string, exception: NotificationException) => Promise<NotificationRules>;
  removeException: (serverId: string, scope: NotificationScope, id: string) => Promise<NotificationRules>;
}

export interface NotificationRulesServerInfo {
  id: string;
  name: string;
  logoUrl: string | null;
  appearance: NotificationRulesServer["appearance"];
  offline: boolean;
  onlyMyAgents: boolean;
}

interface ServerRulesEntry {
  status: "loading" | "failed" | "ready";
  rules: NotificationRules | null;
  agents: ClientAgentSummary[];
  channels: ChannelSummary[];
}

export function serverKeepsNotificationRules(server: ServerSummary): boolean {
  return serverSupportsCapability(server, NOTIFICATION_RULES_CAPABILITY);
}

export function serverKeepsOnlyMyAgents(server: ServerSummary): boolean {
  return serverSupportsCapability(server, NOTIFICATION_ONLY_MY_AGENTS_CAPABILITY);
}

function plainNotificationException(exception: NotificationException): NotificationException {
  return {
    scope: exception.scope,
    id: exception.id,
    level: exception.level,
    kinds: [...exception.kinds],
    devices: { computer: exception.devices.computer, phone: exception.devices.phone },
    mute: exception.mute === null ? null : { until: exception.mute.until },
  };
}

function plainNotificationDefaults(defaults: NotificationDefaults): NotificationDefaults {
  return {
    kinds: [...defaults.kinds],
    phoneOnlyWhenAway: defaults.phoneOnlyWhenAway,
    awayAfterSeconds: defaults.awayAfterSeconds,
    updatedAt: defaults.updatedAt,
    ...(defaults.onlyMyAgents ? { onlyMyAgents: true } : {}),
  };
}

function plainRules(rules: NotificationRules): NotificationRules {
  return {
    saved: rules.saved,
    defaults: plainNotificationDefaults(rules.defaults),
    exceptions: rules.exceptions.map(plainNotificationException),
    ...(rules.otherMembersAgentIds ? { otherMembersAgentIds: [...rules.otherMembersAgentIds] } : {}),
  };
}

export function createNotificationRulesModel(options: {
  visible: () => boolean;
  servers: () => readonly NotificationRulesServerInfo[];
  io: NotificationRulesIo;
  onRules?: ((serverId: string, rules: NotificationRules) => void) | undefined;
}) {
  const [entries, setEntries] = createStore<Record<string, ServerRulesEntry>>({});
  const generations = new Map<string, number>();
  const replicating = new Set<string>();
  const pending = new Map<string, { id: number; change: (rules: NotificationRules) => NotificationRules }[]>();
  const writeQueues = new Map<string, Promise<void>>();
  let nextChangeId = 0;

  function withPending(serverId: string, rules: NotificationRules): NotificationRules {
    return (pending.get(serverId) ?? []).reduce((shown, entry) => entry.change(shown), plainRules(rules));
  }

  function setRules(serverId: string, rules: NotificationRules): void {
    const shown = withPending(serverId, rules);
    setEntries((draft) => {
      const entry = draft[serverId];
      if (entry) entry.rules = shown;
    });
    options.onRules?.(serverId, shown);
  }

  async function load(serverId: string, showLoading = true): Promise<void> {
    const generation = (generations.get(serverId) ?? 0) + 1;
    generations.set(serverId, generation);
    if (showLoading)
      setEntries((draft) => {
        const previous = draft[serverId];
        draft[serverId] = {
          status: "loading",
          rules: previous?.rules ?? null,
          agents: previous?.agents ?? [],
          channels: previous?.channels ?? [],
        };
      });
    try {
      const read = await options.io.read(serverId);
      if (generations.get(serverId) !== generation) return;
      setEntries((draft) => {
        draft[serverId] = {
          status: "ready",
          rules: read.rules ? withPending(serverId, read.rules) : null,
          agents: [...read.agents],
          channels: [...read.channels],
        };
      });
      if (read.rules) options.onRules?.(serverId, read.rules);
      void replicateDefaults();
    } catch {
      if (generations.get(serverId) !== generation || !showLoading) return;
      setEntries((draft) => {
        const entry = draft[serverId];
        if (entry) entry.status = "failed";
      });
    }
  }

  const onlineServerIds = createMemo(() =>
    options.visible()
      ? options
          .servers()
          .filter((server) => !server.offline)
          .map((server) => server.id)
          .join("\n")
      : "",
  );
  createEffect(onlineServerIds, (ids, previous) => {
    if (!ids) return;
    const before = new Set(previous ? previous.split("\n") : []);
    for (const serverId of ids.split("\n")) if (!before.has(serverId)) void load(serverId);
  });

  function keepsNoRules(serverId: string): boolean {
    const entry = entries[serverId];
    return entry?.status === "ready" && entry.rules === null;
  }

  function writableServerIds(): string[] {
    return options
      .servers()
      .filter((server) => !server.offline && entries[server.id]?.status === "ready" && entries[server.id]?.rules)
      .map((server) => server.id);
  }

  function newestDefaults(serverIds: readonly string[]): NotificationDefaults | null {
    return newestNotificationDefaultsOf(
      serverIds.map((serverId) => ({
        defaults: entries[serverId]?.rules?.defaults,
        keepsOnlyMyAgents: keepsOnlyMyAgents(serverId),
      })),
    );
  }

  function keepsOnlyMyAgents(serverId: string): boolean {
    return options.servers().some((server) => server.id === serverId && server.onlyMyAgents);
  }

  function sameDefaults(serverId: string, current: NotificationDefaults, wanted: NotificationDefaults): boolean {
    return (
      sameNotificationDefaults(current, wanted) &&
      (!keepsOnlyMyAgents(serverId) ||
        current.updatedAt >= wanted.updatedAt ||
        Boolean(current.onlyMyAgents) === Boolean(wanted.onlyMyAgents))
    );
  }

  const onlyMyAgentsAvailable = createMemo(() =>
    writableServerIds().some((serverId) => keepsOnlyMyAgents(serverId) && showsOnlyMyAgents(entries[serverId]?.rules)),
  );

  const defaults = createMemo((): NotificationDefaults | null => newestDefaults(writableServerIds()));

  async function replicateDefaults(): Promise<void> {
    const serverIds = writableServerIds();
    const newest = newestDefaults(serverIds);
    if (!newest) return;
    const wanted = plainNotificationDefaults(newest);
    await Promise.all(
      serverIds.map(async (serverId) => {
        const current = entries[serverId]?.rules?.defaults;
        if (!current || sameDefaults(serverId, current, wanted) || replicating.has(serverId)) return;
        replicating.add(serverId);
        try {
          setRules(serverId, await options.io.setDefaults(serverId, wanted));
        } catch {
          return;
        } finally {
          replicating.delete(serverId);
        }
      }),
    );
  }

  async function writeOptimistic(
    serverId: string,
    change: (rules: NotificationRules) => NotificationRules,
    write: () => Promise<NotificationRules>,
  ): Promise<void> {
    const previous = entries[serverId]?.rules;
    if (!previous) return;
    const id = nextChangeId++;
    const changes = pending.get(serverId) ?? [];
    pending.set(serverId, [...changes, { id, change }]);
    setEntries((draft) => {
      const entry = draft[serverId];
      if (entry) entry.rules = change(plainRules(previous));
    });
    const forget = () => {
      const left = (pending.get(serverId) ?? []).filter((entry) => entry.id !== id);
      if (left.length > 0) pending.set(serverId, left);
      else pending.delete(serverId);
    };
    const run = (writeQueues.get(serverId) ?? Promise.resolve()).then(async () => {
      try {
        const saved = await write();
        forget();
        setRules(serverId, saved);
      } catch (error) {
        forget();
        const fallback = plainRules(previous);
        const restored = await options.io
          .read(serverId)
          .then((read) => read.rules ?? fallback)
          .catch(() => fallback);
        setRules(serverId, restored);
        throw error;
      }
    });
    const queued = run.catch(() => undefined);
    writeQueues.set(serverId, queued);
    void queued.then(() => {
      if (writeQueues.get(serverId) === queued) writeQueues.delete(serverId);
    });
    await run;
  }

  async function setDefaults(next: NotificationDefaults): Promise<void> {
    const newest = defaults()?.updatedAt ?? 0;
    const wanted = { ...plainNotificationDefaults(next), updatedAt: Math.max(Date.now(), newest + 1) };
    const failures: unknown[] = [];
    await Promise.all(
      writableServerIds().map((serverId) =>
        writeOptimistic(
          serverId,
          (rules) => ({ ...rules, saved: true, defaults: wanted }),
          () => options.io.setDefaults(serverId, wanted),
        ).catch((error: unknown) => {
          failures.push(error);
        }),
      ),
    );
    if (failures.length > 0) throw failures[0];
  }

  function setException(serverId: string, exception: NotificationException): Promise<void> {
    const plain = plainNotificationException(exception);
    return writeOptimistic(
      serverId,
      (rules) => putNotificationException(rules, plain),
      () => options.io.setException(serverId, plain),
    );
  }

  function removeException(serverId: string, scope: NotificationScope, id: string): Promise<void> {
    return writeOptimistic(
      serverId,
      (rules) => removeNotificationException(rules, scope, id),
      () => options.io.removeException(serverId, scope, id),
    );
  }

  function applyRules(serverId: string, rules: NotificationRules): void {
    if (!entries[serverId]) return;
    setRules(serverId, rules);
    void replicateDefaults();
  }

  function reloadQuietly(serverId: string): void {
    if (entries[serverId]?.status === "ready") void load(serverId, false);
  }

  const servers = createMemo((): NotificationRulesServer[] =>
    options
      .servers()
      .filter((server) => !keepsNoRules(server.id))
      .map((server) => {
        const entry = entries[server.id];
        return {
          id: server.id,
          name: server.name,
          logoUrl: server.logoUrl,
          appearance: server.appearance,
          offline: server.offline,
          status: entry?.status ?? "loading",
          rules: entry?.rules ?? null,
          agents: (entry?.agents ?? []).map((agent) => ({
            id: agent.id,
            name: agent.name,
            detail: agent.title,
            avatarSeed: agent.avatarSeed,
            avatarHue: agent.avatarHue,
            avatarUrl: agent.avatarUrl,
          })),
          channels: (entry?.channels ?? [])
            .filter((channel) => !channel.archived)
            .map((channel) => ({ id: channel.id, name: channel.name })),
        };
      }),
  );

  return {
    servers,
    defaults,
    onlyMyAgentsAvailable,
    keepsNoRules,
    setDefaults,
    setException,
    removeException,
    applyRules,
    reloadQuietly,
    retry: (serverId: string) => void load(serverId),
  };
}

function serverOffline(server: ServerSummary): boolean {
  return server.kind === "remote" && server.state !== "online";
}

export function createNotificationRulesStore(options: {
  visible: () => boolean;
  servers: () => readonly ServerSummary[];
}) {
  const rulesServers = createMemo(() =>
    [
      ...options.servers().filter((server) => server.kind === "local"),
      ...options.servers().filter((server) => server.kind === "remote"),
    ].filter(serverKeepsNotificationRules),
  );
  const legacyServerIds = createMemo(
    () => new Set(options.servers().flatMap((server) => (serverKeepsNotificationRules(server) ? [] : [server.id]))),
  );
  const model = createNotificationRulesModel({
    visible: options.visible,
    servers: () =>
      rulesServers().map((server) => ({
        id: server.id,
        name: server.name,
        logoUrl: server.logoUrl,
        appearance: server.appearance ?? null,
        offline: serverOffline(server),
        onlyMyAgents: serverKeepsOnlyMyAgents(server),
      })),
    io: {
      read: async (serverId) => {
        const port = settingsPort().agent;
        const [rules, agents, channels] = await Promise.all([
          port.getNotificationRules(serverId),
          port.listAgents(serverId),
          port.listChannels(serverId).catch((): ChannelSummary[] => []),
        ]);
        return { rules, agents, channels };
      },
      setDefaults: (serverId, defaults) => settingsPort().agent.setNotificationDefaults({ defaults }, serverId),
      setException: (serverId, exception) => settingsPort().agent.setNotificationException({ exception }, serverId),
      removeException: (serverId, scope, id) =>
        settingsPort().agent.removeNotificationException({ scope, id }, serverId),
    },
  });

  onSettled(() =>
    settingsPort().agent.onScopedEvent((scoped) => {
      if (scoped.event.type === "notification-rules-changed") model.applyRules(scoped.serverId, scoped.event.rules);
    }),
  );

  onSettled(() =>
    settingsPort().agent.onSyncChanged((change) => {
      if (change.name === AGENTS_SYNC_COLLECTION.name || change.name === CHANNELS_SYNC_COLLECTION.name)
        model.reloadQuietly(change.serverId);
    }),
  );

  return {
    ...model,
    legacyServerIds,
    hasRulesServers: () => rulesServers().length > 0,
  };
}

export type NotificationRulesStore = ReturnType<typeof createNotificationRulesStore>;
