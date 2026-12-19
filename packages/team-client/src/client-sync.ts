import {
  type AgentEvent,
  type AgentNotificationLevelsSnapshot,
  CHANNEL_CHATS_CAPABILITY,
  type ChannelMessage,
  type ChannelPage,
  type ChannelSummary,
  type ClientAgentSummary,
  type ConversationMessage,
  type ConversationPage,
  type ConversationReadState,
  type CrmCustomer,
  canAdministerServer,
  type HiddenAgentsSnapshot,
  type QueueSnapshot,
  type Routine,
  type SidebarLayoutSnapshot,
  type SidebarPinsSnapshot,
  type TeamRole,
  type WorkflowSummary,
} from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { AGENT_HIDDEN_CAPABILITY } from "@openbot/contracts/team-protocol/agent-hidden-v1";
import { AGENT_NOTIFICATION_LEVELS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-notification-levels-v1";
import { CRM_CAPABILITY } from "@openbot/contracts/team-protocol/crm-v1";
import { SIDEBAR_PINS_CAPABILITY } from "@openbot/contracts/team-protocol/sidebar-pins-v1";
import {
  AGENTS_SYNC_COLLECTION,
  CHANNELS_SYNC_COLLECTION,
  CONVERSATION_READS_SYNC_COLLECTION,
  type ConversationReadEntry,
  CRM_CUSTOMERS_SYNC_COLLECTION,
  HIDDEN_AGENTS_SYNC_COLLECTION,
  NOTIFICATION_LEVELS_SYNC_COLLECTION,
  QUEUE_SYNC_COLLECTION,
  ROUTINES_SYNC_COLLECTION,
  SIDEBAR_LAYOUT_SYNC_COLLECTION,
  SIDEBAR_PINS_SYNC_COLLECTION,
  SYNC_SNAPSHOT_KEY,
  type SyncCollectionSpec,
  type SyncLogSpec,
  WORKFLOWS_SYNC_COLLECTION,
} from "@openbot/contracts/team-protocol/sync-collections";
import { SYNC_LOG_META_CAPABILITY } from "@openbot/contracts/team-protocol/sync-log-meta-v1";
import {
  AGENT_MESSAGES_SYNC_LOG,
  CHANNEL_MESSAGES_SYNC_LOG,
  CHANNEL_PAGE_META_SYNC_COLLECTION,
  type ChannelPageMeta,
  CONVERSATION_PAGE_META_SYNC_COLLECTION,
  type ConversationPageMeta,
} from "@openbot/contracts/team-protocol/sync-logs";
import {
  SYNC_CAPABILITY,
  type SyncClientMessage,
  type SyncServerMessage,
} from "@openbot/contracts/team-protocol/sync-v1";
import { WORKFLOWS_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-v1";
import type { RemoteTeamEvent } from "./remote-peer";
import { createSyncClient, type SyncClient, type SyncCollection, type SyncLog, type SyncLogEntry } from "./sync-client";
import {
  channelPageFromSync,
  channelSyncWindowStale,
  conversationPageFromSync,
  conversationSyncWindowStale,
} from "./sync-pages";
import { markRemoteSync } from "./sync-profile";
import { type SyncWriteScope, WriteBarrierTracker } from "./sync-write-scope";

const PAIR_WINDOW_MS = 2_000;
const CONVERSATION_PAGINATION_CAPABILITY = "conversation-pagination";
const CONVERSATION_LOG_LIMIT = 50;
const CHANNEL_LOG_LIMIT = 100;
const CONVERSATION_LOG_ROWS = 100;
const CHANNEL_LOG_ROWS = 200;
const MAX_AGENT_SCOPES = 8;
type PayloadEventType =
  | "agents-changed"
  | "hidden-agents-changed"
  | "sidebar-pins-changed"
  | "sidebar-layout-changed"
  | "agent-notification-levels-changed";

export type ClientSyncOrder = "agents" | "channels";

export interface AgentsSync {
  client: SyncClient;
  agents: SyncCollection<ClientAgentSummary>;
}

export function createAgentsSync(send: (message: SyncClientMessage) => Promise<void>): AgentsSync {
  const client = createSyncClient({ send });
  const agents = client.collection(AGENTS_SYNC_COLLECTION, null);
  client.resubscribe();
  return { client, agents };
}

export interface ClientSyncOptions {
  capabilities: readonly string[];
  role: TeamRole | null;
  focusedAgentId: string | null;
  focusedChannelId: string | null;
  send(message: SyncClientMessage): Promise<void>;
  emit(event: AgentEvent): void;
  channelsChanged(): void;
  readsChanged(): void;
  inherited?: { agents: AgentsSync; live: boolean };
}

export interface ClientSync {
  receive(message: SyncServerMessage): void;
  pause(): void;
  resubscribe(): void;
  focus(agentId: string | null): void;
  focusChannel(channelId: string | null): void;
  wrote(method: string, path: string): void;
  noteOrder(kind: ClientSyncOrder, ids: readonly string[]): void;
  hostEvent(event: RemoteTeamEvent): boolean;
  channels(): ChannelSummary[] | null;
  agents(): ClientAgentSummary[] | null;
  hiddenAgents(): HiddenAgentsSnapshot | null;
  sidebarPins(): SidebarPinsSnapshot | null;
  sidebarLayout(): SidebarLayoutSnapshot | null;
  notificationLevels(): AgentNotificationLevelsSnapshot | null;
  conversationReads(): Record<string, ConversationReadState> | null;
  queue(agentId: string): QueueSnapshot | null;
  routinesFor(path: string): Routine[] | null;
  conversationPage(agentId: string): Promise<ConversationPage | null>;
  channelPage(channelId: string): Promise<ChannelPage | null>;
  workflows(): Promise<WorkflowSummary[] | null>;
  crmCustomers(): Promise<CrmCustomer[] | null>;
  ready(timeoutMs: number): Promise<void>;
  keepAgents(): AgentsSync | null;
  dispose(): void;
}

function contentKey(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) =>
    isDynamicRecord(item) ? Object.entries(item).sort(([left], [right]) => (left < right ? -1 : 1)) : item,
  );
}

function payloadKey(event: RemoteTeamEvent): [PayloadEventType, string] | null {
  switch (event.type) {
    case "agents-changed":
      return [event.type, contentKey(event.agents)];
    case "hidden-agents-changed":
      return [event.type, contentKey(event.agents)];
    case "sidebar-pins-changed":
      return [
        event.type,
        contentKey({ items: event.items, folderItems: event.folderItems, updatedAt: event.updatedAt }),
      ];
    case "sidebar-layout-changed":
      return [event.type, contentKey(event.layout)];
    case "agent-notification-levels-changed":
      return [event.type, contentKey({ server: event.server, agents: event.agents })];
    default:
      return null;
  }
}

function signalKey(event: RemoteTeamEvent): string | null {
  switch (event.type) {
    case "routines-changed":
      return `${event.type}:${event.agentId}`;
    case "crm-changed":
      return event.type;
    case "queue-invalidated":
      return `${event.type}:${event.agentId}`;
    case "conversation-invalidated":
      return `${event.type}:${event.agentId}`;
    case "channels-changed":
      return `${event.type}:${event.channelId}`;
    default:
      return null;
  }
}

function inOrder<Entity extends { id: string }>(
  values: readonly Entity[],
  order: ReadonlyMap<string, number>,
): Entity[] {
  const rank = (id: string) => order.get(id) ?? order.size;
  return [...values].sort((left, right) => rank(left.id) - rank(right.id));
}

class RecentSyncSignals {
  readonly #arrivals = new Map<string, number[]>();

  fromSync(key: string): void {
    this.#arrivals.set(key, [...this.#fresh(key), Date.now()]);
  }

  hostIsNew(key: string): boolean {
    const fresh = this.#fresh(key);
    const matched = fresh.shift() !== undefined;
    if (fresh.length > 0) this.#arrivals.set(key, fresh);
    else this.#arrivals.delete(key);
    return !matched;
  }

  #fresh(key: string): number[] {
    const now = Date.now();
    return (this.#arrivals.get(key) ?? []).filter((at) => now - at < PAIR_WINDOW_MS);
  }
}

interface Watched<Entity> {
  handle: SyncCollection<Entity>;
  stop(): void;
}

interface WatchedLog<Entity, Meta = unknown> {
  handle: SyncLog<Entity, Meta>;
  stop(): void;
}

interface PageScope<Row, Meta> {
  messages: WatchedLog<Row, Meta> | null;
  meta: Watched<Meta> | null;
}

interface AgentScope {
  agentId: string;
  queue: Watched<QueueSnapshot>;
  routines: Watched<Routine>;
  messages: WatchedLog<ConversationMessage, ConversationPageMeta> | null;
  meta: Watched<ConversationPageMeta> | null;
  lastPage: ConversationPage | null;
}

interface ChannelScope {
  channelId: string;
  messages: WatchedLog<ChannelMessage, ChannelPageMeta>;
  meta: Watched<ChannelPageMeta> | null;
  lastPage: ChannelPage | null;
}

function changedKeys<Entity>(before: ReadonlyMap<string, Entity>, after: ReadonlyMap<string, Entity>): string[] {
  const keys = new Set<string>();
  for (const [key, entity] of after) if (before.get(key) !== entity) keys.add(key);
  for (const key of before.keys()) if (!after.has(key)) keys.add(key);
  return [...keys];
}

function sameRows<Entity>(before: readonly SyncLogEntry<Entity>[], after: readonly SyncLogEntry<Entity>[]): boolean {
  return (
    before.length === after.length &&
    before.every((entry, index) => {
      const next = after[index];
      return next !== undefined && next.key === entry.key && next.order === entry.order && next.entity === entry.entity;
    })
  );
}

export function createClientSync(options: ClientSyncOptions): ClientSync | null {
  const has = (capability: string) => options.capabilities.includes(capability);
  if (!has(SYNC_CAPABILITY)) return null;
  const inherited = options.inherited;
  const client: SyncClient = inherited?.agents.client ?? createSyncClient({ send: options.send });
  const delivered = new Map<PayloadEventType, { key: string; from: "host" | "sync" }>();
  const syncSignals = new RecentSyncSignals();
  const writes = new WriteBarrierTracker();
  const order: Record<ClientSyncOrder, ReadonlyMap<string, number>> = { agents: new Map(), channels: new Map() };
  let disposed = false;

  function emit(event: AgentEvent): void {
    if (disposed) return;
    const payload = payloadKey(event);
    if (payload) {
      const [type, key] = payload;
      if (delivered.get(type)?.key === key) return;
      delivered.set(type, { key, from: "sync" });
      options.emit(event);
      return;
    }
    const signal = signalKey(event);
    if (signal) syncSignals.fromSync(signal);
    options.emit(event);
  }

  function noteOrder(kind: ClientSyncOrder, ids: readonly string[]): void {
    order[kind] = new Map(ids.map((id, index) => [id, index] as const));
  }

  function settled(scope: SyncWriteScope | readonly SyncWriteScope[], reader: string): Promise<boolean> {
    return writes.settle(scope, reader, () => client.barrier());
  }

  function watch<Entity>(
    spec: SyncCollectionSpec<Entity>,
    param: string | null,
    changed: (keys: string[], values: readonly Entity[]) => void,
    existing?: SyncCollection<Entity>,
  ): Watched<Entity> {
    const handle = existing ?? client.collection(spec, param);
    const keyed = (values: readonly Entity[]) => new Map(values.map((entity) => [spec.key(entity), entity] as const));
    let baseline: Map<string, Entity> | null = handle.status() === "synced" ? keyed(handle.values()) : null;
    const stop = handle.subscribe(() => {
      if (handle.status() !== "synced") return;
      const values = handle.values();
      const next = keyed(values);
      const before = baseline;
      baseline = next;
      if (!before) {
        markRemoteSync(`sync:${spec.name}`);
        return;
      }
      const keys = changedKeys(before, next);
      if (keys.length > 0) changed(keys, values);
    });
    return { handle, stop };
  }

  function watchLog<Entity, Meta>(
    spec: SyncLogSpec<Entity>,
    param: string,
    window: { limit: number; maxRows: number },
    decodeMeta: ((value: unknown) => Meta) | undefined,
    changed: () => void,
  ): WatchedLog<Entity, Meta> {
    const handle = client.log(spec, param, { ...window, ...(decodeMeta ? { decodeMeta } : {}) });
    let baseline: {
      rows: readonly SyncLogEntry<Entity>[];
      references: ReadonlyMap<string, Entity>;
      meta: Meta | undefined;
    } | null = null;
    const stop = handle.subscribe(() => {
      if (handle.status() !== "synced") return;
      const next = { rows: handle.rows(), references: handle.references(), meta: handle.meta() };
      const before = baseline;
      baseline = next;
      if (!before) {
        markRemoteSync(`sync:${spec.name}`);
        return;
      }
      if (
        !sameRows(before.rows, next.rows) ||
        changedKeys(before.references, next.references).length > 0 ||
        before.meta !== next.meta
      )
        changed();
    });
    return { handle, stop };
  }

  function synced<Entity>(watched: Watched<Entity> | null): readonly Entity[] | null {
    return watched?.handle.status() === "synced" ? watched.handle.values() : null;
  }

  function snapshot<Entity>(watched: Watched<Entity> | null): Entity | null {
    return watched?.handle.status() === "synced" ? (watched.handle.get(SYNC_SNAPSHOT_KEY) ?? null) : null;
  }

  function snapshotWatch<Entity>(
    spec: SyncCollectionSpec<Entity>,
    event: (value: Entity) => AgentEvent,
  ): Watched<Entity> {
    return watch(spec, null, (_keys, values) => {
      const [value] = values;
      if (value !== undefined) emit(event(value));
    });
  }

  const channels = has(CHANNEL_CHATS_CAPABILITY)
    ? watch(CHANNELS_SYNC_COLLECTION, null, () => options.channelsChanged())
    : null;
  const agents = watch(
    AGENTS_SYNC_COLLECTION,
    null,
    (_keys, values) => {
      retainAgentScopes(new Set(values.map((agent) => agent.id)));
      emit({ type: "agents-changed", agents: inOrder(values, order.agents) });
    },
    inherited?.agents.agents,
  );
  const hiddenAgents = has(AGENT_HIDDEN_CAPABILITY)
    ? snapshotWatch(HIDDEN_AGENTS_SYNC_COLLECTION, (value) => ({ type: "hidden-agents-changed", agents: value.agents }))
    : null;
  const sidebarPins = has(SIDEBAR_PINS_CAPABILITY)
    ? snapshotWatch(SIDEBAR_PINS_SYNC_COLLECTION, (value) => ({
        type: "sidebar-pins-changed",
        items: value.items,
        ...(value.folderItems ? { folderItems: value.folderItems } : {}),
        updatedAt: value.updatedAt,
      }))
    : null;
  const sidebarLayout = snapshotWatch(SIDEBAR_LAYOUT_SYNC_COLLECTION, (layout) => ({
    type: "sidebar-layout-changed",
    layout,
  }));
  const notificationLevels = has(AGENT_NOTIFICATION_LEVELS_CAPABILITY)
    ? snapshotWatch(NOTIFICATION_LEVELS_SYNC_COLLECTION, (value) => ({
        type: "agent-notification-levels-changed",
        server: value.server,
        agents: value.agents,
      }))
    : null;
  const reads: Watched<ConversationReadEntry> = watch(CONVERSATION_READS_SYNC_COLLECTION, null, () =>
    options.readsChanged(),
  );
  let workflows: Watched<WorkflowSummary> | null = null;
  let crmCustomers: Watched<CrmCustomer> | null = null;
  const agentScopes = new Map<string, AgentScope>();
  let focusedAgentId: string | null = null;
  let channelScope: ChannelScope | null = null;

  function release(watched: { handle: { name: string }; stop(): void } | null): void {
    if (!watched) return;
    watched.stop();
    client.release(watched.handle.name);
  }

  function releaseAgentScope(scope: AgentScope): void {
    release(scope.queue);
    release(scope.routines);
    release(scope.messages);
    release(scope.meta);
  }

  function retainAgentScopes(known: ReadonlySet<string>): void {
    for (const [id, scope] of [...agentScopes]) {
      if (known.has(id)) continue;
      agentScopes.delete(id);
      if (focusedAgentId === id) focusedAgentId = null;
      releaseAgentScope(scope);
    }
  }

  function conversationChanged(agentId: string): void {
    const scope = agentScopes.get(agentId) ?? null;
    const meta = scope ? pageMeta(scope) : null;
    emit({ type: "conversation-invalidated", agentId, revision: meta?.revision ?? 0 });
  }

  function channelChanged(channelId: string): void {
    const meta = channelScope?.channelId === channelId ? pageMeta(channelScope) : null;
    emit({ type: "channels-changed", channelId, revision: meta?.channel.revision ?? 0 });
  }

  function touchAgentScope(agentId: string): AgentScope {
    const existing = agentScopes.get(agentId);
    if (existing) {
      agentScopes.delete(agentId);
      agentScopes.set(agentId, existing);
      return existing;
    }
    const queue = watch(QUEUE_SYNC_COLLECTION, agentId, () => emit({ type: "queue-invalidated", agentId }));
    const routines = watch(ROUTINES_SYNC_COLLECTION, agentId, () => emit({ type: "routines-changed", agentId }));
    const paged = has(CONVERSATION_PAGINATION_CAPABILITY);
    const inline = has(SYNC_LOG_META_CAPABILITY);
    const changed = () => conversationChanged(agentId);
    const decodeMeta = inline ? CONVERSATION_PAGE_META_SYNC_COLLECTION.decode : undefined;
    const created: AgentScope = {
      agentId,
      queue,
      routines,
      messages: paged
        ? watchLog(
            AGENT_MESSAGES_SYNC_LOG,
            agentId,
            { limit: CONVERSATION_LOG_LIMIT, maxRows: CONVERSATION_LOG_ROWS },
            decodeMeta,
            changed,
          )
        : null,
      meta: paged && !inline ? watch(CONVERSATION_PAGE_META_SYNC_COLLECTION, agentId, changed) : null,
      lastPage: null,
    };
    agentScopes.set(agentId, created);
    for (const [oldestId, oldest] of agentScopes) {
      if (agentScopes.size <= MAX_AGENT_SCOPES) break;
      if (oldestId === agentId) continue;
      agentScopes.delete(oldestId);
      releaseAgentScope(oldest);
    }
    return created;
  }

  function focus(agentId: string | null): void {
    if (disposed || focusedAgentId === agentId) return;
    focusedAgentId = agentId;
    if (agentId !== null) touchAgentScope(agentId);
  }

  function focusChannel(channelId: string | null): void {
    if (disposed || !has(CHANNEL_CHATS_CAPABILITY) || channelScope?.channelId === channelId) return;
    if (channelScope) {
      release(channelScope.messages);
      release(channelScope.meta);
      channelScope = null;
    }
    if (channelId === null) return;
    const inline = has(SYNC_LOG_META_CAPABILITY);
    const changed = () => channelChanged(channelId);
    const decodeMeta = inline ? CHANNEL_PAGE_META_SYNC_COLLECTION.decode : undefined;
    channelScope = {
      channelId,
      messages: watchLog(
        CHANNEL_MESSAGES_SYNC_LOG,
        channelId,
        { limit: CHANNEL_LOG_LIMIT, maxRows: CHANNEL_LOG_ROWS },
        decodeMeta,
        changed,
      ),
      meta: inline ? null : watch(CHANNEL_PAGE_META_SYNC_COLLECTION, channelId, changed),
      lastPage: null,
    };
  }

  function pageMeta<Row, Meta>(scope: PageScope<Row, Meta>): Meta | null {
    if (scope.meta) return snapshot(scope.meta);
    const log = scope.messages?.handle;
    return log?.status() === "synced" ? (log.meta() ?? null) : null;
  }

  function ready<Row, Meta>(scope: PageScope<Row, Meta>): boolean {
    if (scope.messages?.handle.status() !== "synced") return false;
    return scope.meta ? scope.meta.handle.status() === "synced" : scope.messages.handle.meta() !== undefined;
  }

  async function conversationPage(agentId: string): Promise<ConversationPage | null> {
    const scope = agentScopes.get(agentId);
    if (disposed || !scope || !ready(scope)) return null;
    if (!(await settled("messages", "conversation"))) return null;
    const log = scope.messages?.handle;
    const meta = pageMeta(scope);
    if (agentScopes.get(agentId) !== scope || !log || !meta || !ready(scope)) return null;
    const rows = log.rows().map((row) => row.entity);
    const syncWindow = { olderCursor: log.olderCursor() };
    const page = conversationPageFromSync(rows, meta, log.references(), syncWindow);
    if (page) scope.lastPage = page;
    else if (conversationSyncWindowStale(rows, meta, syncWindow)) scope.lastPage = null;
    return scope.lastPage;
  }

  async function channelPage(channelId: string): Promise<ChannelPage | null> {
    const scope = channelScope;
    if (disposed || scope?.channelId !== channelId || !ready(scope)) return null;
    if (!(await settled(["channels", "messages"], "channel"))) return null;
    const meta = pageMeta(scope);
    if (channelScope !== scope || !meta || !ready(scope)) return null;
    const log = scope.messages.handle;
    const syncWindow = { olderCursor: log.olderCursor() };
    const page = channelPageFromSync(
      log.rows().map((row) => row.entity),
      meta,
      syncWindow,
    );
    if (page) scope.lastPage = page;
    else if (channelSyncWindowStale(meta, syncWindow)) scope.lastPage = null;
    return scope.lastPage;
  }

  focus(options.focusedAgentId);
  focusChannel(options.focusedChannelId);
  const inheritedStatus = agents.handle.status();
  if (!inherited?.live || (inheritedStatus !== "synced" && inheritedStatus !== "syncing")) client.resubscribe();

  return {
    receive: (message) => client.receive(message),
    pause: () => client.pause(),
    resubscribe: () => client.resubscribe(),
    focus,
    focusChannel,
    wrote(method, path) {
      writes.noteWrite(method, path);
    },
    noteOrder,
    hostEvent(event) {
      if (event.type === "agents-changed")
        noteOrder(
          "agents",
          event.agents.map((agent) => agent.id),
        );
      const payload = payloadKey(event);
      if (payload) {
        const [type, key] = payload;
        const last = delivered.get(type);
        delivered.set(type, { key, from: "host" });
        return last?.from !== "sync" || last.key !== key;
      }
      const signal = signalKey(event);
      return signal === null || syncSignals.hostIsNew(signal);
    },
    channels: () => {
      const values = synced(channels);
      return values ? inOrder(values, order.channels) : null;
    },
    agents: () => {
      const values = synced(agents);
      return values ? inOrder(values, order.agents) : null;
    },
    hiddenAgents: () => snapshot(hiddenAgents),
    sidebarPins: () => snapshot(sidebarPins),
    sidebarLayout: () => snapshot(sidebarLayout),
    notificationLevels: () => snapshot(notificationLevels),
    conversationReads() {
      const values = synced(reads);
      if (!values) return null;
      const result: Record<string, ConversationReadState> = {};
      for (const { agentId, ...state } of values) result[agentId] = state;
      return result;
    },
    queue: (agentId) => snapshot(agentScopes.get(agentId)?.queue ?? null),
    routinesFor(path) {
      for (const [agentId, scope] of agentScopes) {
        if (path !== TEAM_API_ROUTES.agent.routines(agentId)) continue;
        const values = synced(scope.routines);
        return values ? [...values] : null;
      }
      return null;
    },
    conversationPage,
    channelPage,
    async workflows() {
      if (disposed || !has(WORKFLOWS_CAPABILITY)) return null;
      if (!workflows) {
        workflows = watch(WORKFLOWS_SYNC_COLLECTION, null, (keys) => {
          for (const workflowId of keys) emit({ type: "workflows-changed", workflowId, fromSync: true });
        });
        return null;
      }
      if (workflows.handle.status() !== "synced") return null;
      if (!(await settled("workflows", "workflows"))) return null;
      const values = synced(workflows);
      return values ? [...values] : null;
    },
    async crmCustomers() {
      if (disposed || !has(CRM_CAPABILITY) || !canAdministerServer(options.role)) return null;
      if (!crmCustomers) {
        crmCustomers = watch(CRM_CUSTOMERS_SYNC_COLLECTION, null, () => emit({ type: "crm-changed" }));
        return null;
      }
      if (crmCustomers.handle.status() !== "synced") return null;
      if (!(await settled("crm", "crm"))) return null;
      const values = synced(crmCustomers);
      return values ? [...values] : null;
    },
    ready(timeoutMs) {
      const handles = [channels, agents, hiddenAgents, sidebarPins, sidebarLayout, notificationLevels, reads].flatMap(
        (watched) => (watched ? [watched.handle] : []),
      );
      const settled = () =>
        disposed ||
        handles.every((handle) => {
          const status = handle.status();
          return status === "synced" || status === "unavailable";
        });
      if (settled()) return Promise.resolve();
      return new Promise((resolve) => {
        const stops: (() => void)[] = [];
        const finish = () => {
          clearTimeout(timer);
          for (const stop of stops) stop();
          resolve();
        };
        const timer = setTimeout(finish, timeoutMs);
        for (const handle of handles)
          stops.push(
            handle.subscribe(() => {
              if (settled()) finish();
            }),
          );
      });
    },
    keepAgents() {
      if (disposed) return null;
      disposed = true;
      for (const watched of [channels, hiddenAgents, sidebarPins, sidebarLayout, notificationLevels, reads])
        release(watched);
      release(workflows);
      release(crmCustomers);
      for (const scope of agentScopes.values()) releaseAgentScope(scope);
      agentScopes.clear();
      focusedAgentId = null;
      if (channelScope) for (const watched of [channelScope.messages, channelScope.meta]) release(watched);
      channelScope = null;
      agents.stop();
      if (agents.handle.status() === "unavailable") {
        client.dispose();
        return null;
      }
      return { client, agents: agents.handle };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      client.dispose();
    },
  };
}
