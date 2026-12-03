import {
  type AgentNotificationLevelsSnapshot,
  CHANNEL_CHATS_CAPABILITY,
  type ChannelMessage,
  type ChannelPage,
  type ChannelSummary,
  type ClientAgentSummary,
  type ConversationMessage,
  type ConversationPage,
  type ConversationReadState,
  CRM_LIMITS,
  type CrmCustomer,
  type CrmCustomerPage,
  type CrmCustomerPageInput,
  decodeChannelSummaries,
  type HiddenAgentsSnapshot,
  type QueueSnapshot,
  type Routine,
  type SidebarLayoutSnapshot,
  type SidebarPinsSnapshot,
  type WorkflowSummary,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { AGENT_HIDDEN_CAPABILITY, AGENT_HIDDEN_ROUTES } from "@openbot/contracts/team-protocol/agent-hidden-v1";
import {
  AGENT_NOTIFICATION_LEVELS_CAPABILITY,
  AGENT_NOTIFICATION_LEVELS_ROUTES,
} from "@openbot/contracts/team-protocol/agent-notification-levels-v1";
import { CHANNEL_ROUTES } from "@openbot/contracts/team-protocol/channels-v1";
import { CRM_CAPABILITY, CRM_ROUTES } from "@openbot/contracts/team-protocol/crm-v1";
import { type TeamCurrentCapability, teamCapabilitiesForProtocol } from "@openbot/contracts/team-protocol/current";
import { QUEUE_WELCOME_CAPABILITY } from "@openbot/contracts/team-protocol/queue-welcome-v1";
import {
  SIDEBAR_FOLDERS_CAPABILITY,
  SIDEBAR_FOLDERS_ROUTES,
} from "@openbot/contracts/team-protocol/sidebar-folders-v1";
import { SIDEBAR_PINS_CAPABILITY, SIDEBAR_PINS_ROUTES } from "@openbot/contracts/team-protocol/sidebar-pins-v1";
import {
  AGENTS_SYNC_COLLECTION,
  CHANNELS_SYNC_COLLECTION,
  CONVERSATION_READS_SYNC_COLLECTION,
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
  wireSyncBody,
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
  isSyncName,
  SYNC_CAPABILITY,
  type SyncClientMessage,
  type SyncServerMessage,
  syncName,
} from "@openbot/contracts/team-protocol/sync-v1";
import { TEAM_PROTOCOL_V10 } from "@openbot/contracts/team-protocol/v10";
import { WORKFLOWS_CAPABILITY, WORKFLOWS_ROUTES } from "@openbot/contracts/team-protocol/workflows-v1";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { decodeRemoteCrmCustomerPage } from "@openbot/team-client/crm-decoding";
import { createSyncClient, type SyncClient, type SyncCollection, type SyncLog } from "@openbot/team-client/sync-client";
import { channelPageFromSync, conversationPageFromSync } from "@openbot/team-client/sync-pages";
import { type SyncWriteScope, WriteBarrierTracker } from "@openbot/team-client/sync-write-scope";
import { decodeRemoteWorkflowList } from "@openbot/team-client/workflow-decoding";
import { Effect } from "effect";
import {
  decodeAgentNotificationLevelsFromHost,
  decodeAgentSummaries,
  decodeHiddenAgentsFromHost,
  decodeQueueSnapshot,
  decodeRoutines,
  decodeSidebarLayoutSnapshot,
  decodeSidebarPinsFromHost,
} from "./remote-agent-decoding";
import { decodeConversationPageFromHost, decodeConversationReadStates } from "./remote-conversation-decoding";
import { decodeChannelPageFromHost } from "./remote-host-decoding";
import { decodeRemoteBody } from "./remote-server-http";
import { addRemotePreviewUrls } from "./remote-server-urls";

const logger = createOpenBotLogger("remote-sync");

const REMOTE_SYNC_SCOPES_PER_SERVER = 8;
export const REMOTE_SYNC_CONVERSATION_ROWS = 50;
const REMOTE_SYNC_CONVERSATION_PAGE_ROWS = 100;
const REMOTE_SYNC_CHANNEL_ROWS = 100;
const REMOTE_SYNC_CHANNEL_PAGE_ROWS = 200;

const SYNC_HOST_PROTOCOL = TEAM_PROTOCOL_V10;
const SYNC_HOST_CAPABILITIES = teamCapabilitiesForProtocol(SYNC_HOST_PROTOCOL);

export interface RemoteServerSyncOptions {
  supports(serverId: string, capability: TeamCurrentCapability): boolean;
  send(serverId: string, message: SyncClientMessage): Promise<void>;
  onChanged(serverId: string, name: string, channelResetVersion?: number): void;
  focused(serverId: string): boolean;
}

export interface ConversationReadRow {
  readonly agentId: string;
  readonly state: ConversationReadState;
}

export function syncedOrRequest<Value, Failure>(
  synced: Value | null,
  request: () => Effect.Effect<Value, Failure>,
): Effect.Effect<Value, Failure> {
  return synced === null ? request() : Effect.succeed(synced);
}

type DesktopSpec<Entity> = (serverId: string) => SyncCollectionSpec<Entity>;

interface RemoteSyncRegistration {
  readonly name: string;
  readonly capability: TeamCurrentCapability;
  open(
    serverId: string,
    client: SyncClient,
    changed: (name: string, channelResetVersion?: number) => void,
    supports: (capability: TeamCurrentCapability) => boolean,
  ): void;
  activate?(serverId: string): void;
  close(serverId: string): void;
}

interface PendingList {
  readonly client: SyncClient;
  readonly changed: (name: string) => void;
}

interface ArrangedList<Entity> {
  readonly source: readonly Entity[];
  readonly values: readonly Entity[];
}

interface HttpRow {
  readonly method: string;
  readonly path: string;
  readonly body: unknown;
}

function decodeAsHttp<Body>(row: HttpRow, decode: (value: unknown) => Body, queueWelcome = false): Body {
  return decodeRemoteBody(
    row.method,
    row.path,
    200,
    row.body,
    SYNC_HOST_PROTOCOL,
    SYNC_HOST_CAPABILITIES,
    decode,
    queueWelcome,
  );
}

function withRemotePreviewUrls<Entity>(spec: SyncCollectionSpec<Entity>, serverId: string): SyncCollectionSpec<Entity> {
  return { ...spec, decode: (row) => addRemotePreviewUrls(spec.decode(row), serverId) };
}

function single<Entity>(list: readonly Entity[]): Entity {
  const [entity, ...rest] = list;
  if (entity === undefined || rest.length > 0) throw new Error("Invalid sync row.");
  return entity;
}

function listSpec<Entity>(
  base: { readonly name: string; readonly scoped?: boolean },
  key: (entity: Entity) => string,
  read: (row: unknown) => Entity,
  compare?: (left: Entity, right: Entity) => number,
): SyncCollectionSpec<Entity> {
  return {
    name: base.name,
    ...(base.scoped ? { scoped: true } : {}),
    key,
    decode: read,
    ...(compare ? { compare } : {}),
  };
}

function snapshotSpec<Entity>(base: { readonly name: string }, read: (row: unknown) => Entity) {
  return listSpec(base, () => SYNC_SNAPSHOT_KEY, read);
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function newestFirst(left: { updatedAt: string; id: string }, right: { updatedAt: string; id: string }): number {
  return compareText(right.updatedAt, left.updatedAt) || compareText(left.id, right.id);
}

class PrependedOrder {
  readonly #keys = new Map<string, readonly string[]>();

  arrange<Entity>(serverId: string, values: readonly Entity[], key: (entity: Entity) => string): Entity[] {
    const keys = values.map(key);
    const known = this.#keys.get(serverId);
    const present = new Set(keys);
    const knownSet = new Set(known ?? []);
    const next = known
      ? [...keys.filter((candidate) => !knownSet.has(candidate)).reverse(), ...known.filter((k) => present.has(k))]
      : keys;
    this.#keys.set(serverId, next);
    const byKey = new Map(values.map((entity) => [key(entity), entity]));
    return next.flatMap((candidate) => {
      const entity = byKey.get(candidate);
      return entity === undefined ? [] : [entity];
    });
  }

  forget(serverId: string): void {
    this.#keys.delete(serverId);
  }
}

interface RemoteSyncedListOptions {
  readonly order?: PrependedOrder;
  readonly lazy?: boolean;
}

const LAZY: RemoteSyncedListOptions = { lazy: true };

class RemoteSyncedList<Entity> implements RemoteSyncRegistration {
  readonly name: string;
  readonly capability: TeamCurrentCapability;
  readonly #spec: DesktopSpec<Entity>;
  readonly #order: PrependedOrder | null;
  readonly #lazy: boolean;
  readonly #handles = new Map<string, SyncCollection<Entity>>();
  readonly #pending = new Map<string, PendingList>();
  readonly #arranged = new Map<string, ArrangedList<Entity>>();
  readonly #listeners = new Set<(serverId: string, values: readonly Entity[]) => void>();

  constructor(
    name: string,
    capability: TeamCurrentCapability,
    spec: DesktopSpec<Entity>,
    options: RemoteSyncedListOptions = {},
  ) {
    this.name = name;
    this.capability = capability;
    this.#spec = spec;
    this.#order = options.order ?? null;
    this.#lazy = options.lazy ?? false;
  }

  open(serverId: string, client: SyncClient, changed: (name: string) => void): void {
    if (this.#lazy) this.#pending.set(serverId, { client, changed });
    else this.#start(serverId, client, changed);
  }

  activate(serverId: string): void {
    const pending = this.#pending.get(serverId);
    if (!pending) return;
    this.#pending.delete(serverId);
    this.#start(serverId, pending.client, pending.changed);
  }

  close(serverId: string): void {
    this.#handles.delete(serverId);
    this.#pending.delete(serverId);
    this.#arranged.delete(serverId);
    this.#order?.forget(serverId);
  }

  onSynced(listener: (serverId: string, values: readonly Entity[]) => void): void {
    this.#listeners.add(listener);
  }

  isOpen(serverId: string): boolean {
    return this.#handles.has(serverId);
  }

  settled(serverId: string): Effect.Effect<boolean> {
    return Effect.callback<boolean>((resume) => {
      const handle = this.#handles.get(serverId);
      if (!handle) return resume(Effect.succeed(false));
      const check = () => {
        const status = handle.status();
        if (status === "synced") resume(Effect.succeed(true));
        else if (status !== "syncing") resume(Effect.succeed(false));
      };
      const unsubscribe = handle.subscribe(check);
      check();
      return Effect.sync(unsubscribe);
    });
  }

  values(serverId: string): Entity[] | null {
    this.activate(serverId);
    const handle = this.#handles.get(serverId);
    if (handle?.status() !== "synced") return null;
    return [...this.#arrange(serverId, handle, this.#spec(serverId).key)];
  }

  value(serverId: string): Entity | null {
    return this.values(serverId)?.[0] ?? null;
  }

  #start(serverId: string, client: SyncClient, changed: (name: string) => void): void {
    const spec = this.#spec(serverId);
    const handle = client.collection(withRemotePreviewUrls(spec, serverId));
    handle.subscribe(() => {
      const status = handle.status();
      if (status === "unavailable") {
        this.#order?.forget(serverId);
        this.#arranged.delete(serverId);
      }
      if (status !== "synced") return;
      const values = this.#arrange(serverId, handle, spec.key);
      for (const listener of this.#listeners) listener(serverId, values);
      changed(handle.name);
    });
    this.#handles.set(serverId, handle);
  }

  #arrange(serverId: string, handle: SyncCollection<Entity>, key: (entity: Entity) => string): readonly Entity[] {
    const source = handle.values();
    const cached = this.#arranged.get(serverId);
    if (cached?.source === source) return cached.values;
    const values = this.#order ? this.#order.arrange(serverId, source, key) : source;
    this.#arranged.set(serverId, { source, values });
    return values;
  }
}

interface ScopedServer<Entity> {
  readonly client: SyncClient;
  readonly changed: (name: string) => void;
  readonly handles: Map<string, SyncCollection<Entity>>;
}

class RemoteSyncedScopes<Entity> implements RemoteSyncRegistration {
  readonly name: string;
  readonly capability: TeamCurrentCapability;
  readonly #spec: (serverId: string, param: string) => SyncCollectionSpec<Entity>;
  readonly #servers = new Map<string, ScopedServer<Entity>>();
  readonly #listeners = new Set<(serverId: string, param: string, values: readonly Entity[]) => void>();

  constructor(
    name: string,
    capability: TeamCurrentCapability,
    spec: (serverId: string, param: string) => SyncCollectionSpec<Entity>,
  ) {
    this.name = name;
    this.capability = capability;
    this.#spec = spec;
  }

  open(serverId: string, client: SyncClient, changed: (name: string) => void): void {
    this.#servers.set(serverId, { client, changed, handles: new Map() });
  }

  close(serverId: string): void {
    this.#servers.delete(serverId);
  }

  values(serverId: string, param: string): Entity[] | null {
    const server = this.#servers.get(serverId);
    if (!server || !isSyncName(`${this.name}:${param}`)) return null;
    const handle = server.handles.get(param) ?? this.#subscribe(serverId, server, param);
    server.handles.delete(param);
    server.handles.set(param, handle);
    for (const [oldest] of server.handles) {
      if (server.handles.size <= REMOTE_SYNC_SCOPES_PER_SERVER) break;
      this.#release(server, oldest);
    }
    return handle.status() === "synced" ? [...handle.values()] : null;
  }

  value(serverId: string, param: string): Entity | null {
    return this.values(serverId, param)?.[0] ?? null;
  }

  isSynced(serverId: string, param: string): boolean {
    return this.#servers.get(serverId)?.handles.get(param)?.status() === "synced";
  }

  onSynced(listener: (serverId: string, param: string, values: readonly Entity[]) => void): void {
    this.#listeners.add(listener);
  }

  retain(serverId: string, params: ReadonlySet<string>): void {
    const server = this.#servers.get(serverId);
    if (!server) return;
    for (const param of [...server.handles.keys()]) if (!params.has(param)) this.#release(server, param);
  }

  #subscribe(serverId: string, server: ScopedServer<Entity>, param: string): SyncCollection<Entity> {
    const handle = server.client.collection(withRemotePreviewUrls(this.#spec(serverId, param), serverId), param);
    handle.subscribe(() => {
      if (handle.status() !== "synced") return;
      for (const listener of this.#listeners) listener(serverId, param, handle.values());
      server.changed(handle.name);
    });
    return handle;
  }

  #release(server: ScopedServer<Entity>, param: string): void {
    server.handles.delete(param);
    server.client.release(syncName(this.name, param));
  }
}

interface RemoteSyncedPagesOptions<Row, Meta, Page> {
  readonly log: SyncLogSpec<Row>;
  readonly meta: SyncCollectionSpec<Meta>;
  readonly rows: number;
  readonly maxRows?: number;
  readonly notifyOnReset?: true;
  build(param: string, log: SyncLog<Row>, meta: Meta): Page | null;
}

interface PageScope<Row, Page> {
  page: Page | null;
  log: SyncLog<Row>;
  rewindowing: boolean;
  changes: Set<string>;
  synced(): boolean;
  current(): Page | null;
}

interface PagedServer<Row, Page> {
  readonly client: SyncClient;
  readonly changed: (name: string, channelResetVersion?: number) => void;
  readonly inlineMeta: boolean;
  readonly scopes: Map<string, PageScope<Row, Page>>;
}

function logEntities<Row>(log: SyncLog<Row>): Row[] {
  return log.rows().map((row) => row.entity);
}

class RemoteSyncedPages<Row, Meta, Page> implements RemoteSyncRegistration {
  readonly name: string;
  readonly capability: TeamCurrentCapability;
  readonly #options: RemoteSyncedPagesOptions<Row, Meta, Page>;
  readonly #servers = new Map<string, PagedServer<Row, Page>>();
  readonly #listeners = new Set<(serverId: string, param: string, page: Page) => void>();

  constructor(capability: TeamCurrentCapability, options: RemoteSyncedPagesOptions<Row, Meta, Page>) {
    this.name = options.log.name;
    this.capability = capability;
    this.#options = options;
  }

  open(
    serverId: string,
    client: SyncClient,
    changed: (name: string, channelResetVersion?: number) => void,
    supports: (capability: TeamCurrentCapability) => boolean,
  ): void {
    this.#servers.set(serverId, {
      client,
      changed,
      inlineMeta: supports(SYNC_LOG_META_CAPABILITY),
      scopes: new Map(),
    });
  }

  close(serverId: string): void {
    this.#servers.delete(serverId);
  }

  latest(serverId: string, param: string): Page | null {
    const server = this.#servers.get(serverId);
    if (!server || !isSyncName(`${this.name}:${param}`) || !isSyncName(`${this.#options.meta.name}:${param}`))
      return null;
    const scope = server.scopes.get(param) ?? this.#subscribe(serverId, server, param);
    server.scopes.delete(param);
    server.scopes.set(param, scope);
    for (const [oldest] of server.scopes) {
      if (server.scopes.size <= REMOTE_SYNC_SCOPES_PER_SERVER) break;
      this.#release(server, oldest);
    }
    return scope.current();
  }

  isSynced(serverId: string, param: string): boolean {
    return (this.#servers.get(serverId)?.scopes.get(param)?.current() ?? null) !== null;
  }

  resetVersion(serverId: string, param: string): number | undefined {
    return this.#servers.get(serverId)?.scopes.get(param)?.log.resetVersion() || undefined;
  }

  onPage(listener: (serverId: string, param: string, page: Page) => void): void {
    this.#listeners.add(listener);
  }

  retain(serverId: string, params: ReadonlySet<string>): void {
    const server = this.#servers.get(serverId);
    if (!server) return;
    for (const param of [...server.scopes.keys()]) if (!params.has(param)) this.#release(server, param);
  }

  #subscribe(serverId: string, server: PagedServer<Row, Page>, param: string): PageScope<Row, Page> {
    const meta = server.inlineMeta ? null : server.client.collection(this.#options.meta, param);
    let lastResetVersion = 0;
    const openLog = (): SyncLog<Row, Meta> => {
      const opened = server.client.log<Row, Meta>(
        this.#options.log,
        param,
        meta === null
          ? { limit: this.#options.rows, decodeMeta: this.#options.meta.decode }
          : { limit: this.#options.rows },
      );
      opened.subscribe(() => {
        if (scope.log === opened) schedule(opened.name);
      });
      return opened;
    };
    const keepLatest = (): boolean => {
      const snapshot = scope.synced() ? (meta === null ? log.meta() : meta.get(SYNC_SNAPSHOT_KEY)) : undefined;
      const page = snapshot === undefined ? null : this.#build(serverId, param, log, snapshot);
      if (page === null) return false;
      scope.page = page;
      for (const listener of this.#listeners) listener(serverId, param, page);
      return true;
    };
    const rebuild = () => {
      const [name] = scope.changes;
      scope.changes.clear();
      if (server.scopes.get(param) !== scope || this.#servers.get(serverId) !== server) return;
      const resetVersion = log.resetVersion();
      const reset = this.#options.notifyOnReset && resetVersion > 0 && resetVersion !== lastResetVersion;
      lastResetVersion = resetVersion;
      const unavailable = log.status() === "unavailable" || meta?.status() === "unavailable";
      if (reset || unavailable) {
        scope.page = null;
        scope.rewindowing = false;
      }
      if (!unavailable && keepLatest()) {
        scope.rewindowing = false;
        if (!reset && name !== undefined) server.changed(name);
      }
      if (reset) server.changed(log.name, resetVersion);
      if (!unavailable && log.status() === "synced" && this.#tooLong(log)) {
        server.client.release(log.name);
        scope.rewindowing = scope.page !== null;
        log = openLog();
        scope.log = log;
      }
    };
    const schedule = (name: string) => {
      if (scope.changes.size === 0) queueMicrotask(rebuild);
      scope.changes.add(name);
    };
    let log = openLog();
    const scope: PageScope<Row, Page> = {
      page: null,
      log,
      rewindowing: false,
      changes: new Set(),
      synced: () => log.status() === "synced" && (meta === null || meta.status() === "synced"),
      current: () =>
        scope.synced() || (scope.rewindowing && (meta === null || meta.status() === "synced")) ? scope.page : null,
    };
    meta?.subscribe(() => schedule(meta.name));
    return scope;
  }

  #tooLong(log: SyncLog<Row>): boolean {
    return this.#options.maxRows !== undefined && log.rows().length > this.#options.maxRows;
  }

  #build(serverId: string, param: string, log: SyncLog<Row>, meta: Meta): Page | null {
    try {
      return addRemotePreviewUrls(this.#options.build(param, log, meta), serverId);
    } catch (error) {
      logger.warn("Remote sync could not rebuild a page:", toLogValue(error));
      return null;
    }
  }

  #release(server: PagedServer<Row, Page>, param: string): void {
    server.scopes.delete(param);
    server.client.release(syncName(this.name, param));
    if (!server.inlineMeta) server.client.release(syncName(this.#options.meta.name, param));
  }
}

interface WireChannelPageMeta {
  readonly wire: DynamicRecord;
  readonly meta: ChannelPageMeta;
}

interface ServerSync {
  readonly client: SyncClient;
  readonly names: string;
  readonly writes: WriteBarrierTracker;
  online: boolean;
}

export class RemoteServerSync {
  readonly #options: RemoteServerSyncOptions;
  readonly #servers = new Map<string, ServerSync>();
  readonly #registrations: RemoteSyncRegistration[] = [];

  readonly channels = this.#list(
    new RemoteSyncedList<ChannelSummary>(CHANNELS_SYNC_COLLECTION.name, CHANNEL_CHATS_CAPABILITY, () =>
      listSpec(
        CHANNELS_SYNC_COLLECTION,
        (channel) => channel.id,
        (row) =>
          single(decodeAsHttp({ method: "GET", path: CHANNEL_ROUTES.list, body: [row] }, decodeChannelSummaries)),
      ),
    ),
  );

  readonly agents = this.#list(
    new RemoteSyncedList<ClientAgentSummary>(
      AGENTS_SYNC_COLLECTION.name,
      SYNC_CAPABILITY,
      () =>
        listSpec(
          AGENTS_SYNC_COLLECTION,
          (agent) => agent.id,
          (row) =>
            single(
              decodeAsHttp({ method: "GET", path: TEAM_API_ROUTES.agents.all, body: [row] }, decodeAgentSummaries),
            ),
        ),
      { order: new PrependedOrder() },
    ),
  );

  readonly hiddenAgents = this.#list(
    new RemoteSyncedList<HiddenAgentsSnapshot>(HIDDEN_AGENTS_SYNC_COLLECTION.name, AGENT_HIDDEN_CAPABILITY, () =>
      snapshotSpec(HIDDEN_AGENTS_SYNC_COLLECTION, (row) =>
        decodeAsHttp({ method: "POST", path: AGENT_HIDDEN_ROUTES.read, body: row }, decodeHiddenAgentsFromHost),
      ),
    ),
  );

  readonly sidebarPins = this.#list(
    new RemoteSyncedList<SidebarPinsSnapshot>(
      SIDEBAR_PINS_SYNC_COLLECTION.name,
      SIDEBAR_PINS_CAPABILITY,
      () =>
        snapshotSpec(SIDEBAR_PINS_SYNC_COLLECTION, (row) =>
          decodeAsHttp({ method: "POST", path: SIDEBAR_PINS_ROUTES.read, body: row }, decodeSidebarPinsFromHost),
        ),
      LAZY,
    ),
  );

  readonly sidebarLayout = this.#list(
    new RemoteSyncedList<SidebarLayoutSnapshot>(
      SIDEBAR_LAYOUT_SYNC_COLLECTION.name,
      SYNC_CAPABILITY,
      (serverId) => {
        const folders = this.#options.supports(serverId, SIDEBAR_FOLDERS_CAPABILITY);
        return snapshotSpec(SIDEBAR_LAYOUT_SYNC_COLLECTION, (row) =>
          decodeAsHttp(
            folders
              ? { method: "POST", path: SIDEBAR_FOLDERS_ROUTES.read, body: row }
              : { method: "GET", path: TEAM_API_ROUTES.sidebarLayout.state, body: row },
            decodeSidebarLayoutSnapshot,
          ),
        );
      },
      LAZY,
    ),
  );

  readonly notificationLevels = this.#list(
    new RemoteSyncedList<AgentNotificationLevelsSnapshot>(
      NOTIFICATION_LEVELS_SYNC_COLLECTION.name,
      AGENT_NOTIFICATION_LEVELS_CAPABILITY,
      () =>
        snapshotSpec(NOTIFICATION_LEVELS_SYNC_COLLECTION, (row) =>
          decodeAsHttp(
            { method: "POST", path: AGENT_NOTIFICATION_LEVELS_ROUTES.read, body: row },
            decodeAgentNotificationLevelsFromHost,
          ),
        ),
    ),
  );

  readonly conversationReads = this.#list(
    new RemoteSyncedList<ConversationReadRow>(CONVERSATION_READS_SYNC_COLLECTION.name, SYNC_CAPABILITY, () =>
      listSpec(
        CONVERSATION_READS_SYNC_COLLECTION,
        (entry) => entry.agentId,
        (row) => {
          if (!isDynamicRecord(row) || typeof row.agentId !== "string") throw new Error("Invalid sync row.");
          const { agentId, ...state } = row;
          const reads = decodeAsHttp(
            { method: "GET", path: TEAM_API_ROUTES.agents.conversationReads, body: { [agentId]: state } },
            decodeConversationReadStates,
          );
          const decoded = reads[agentId];
          if (!decoded || Object.keys(reads).length !== 1) throw new Error("Invalid sync row.");
          return { agentId, state: decoded };
        },
      ),
    ),
  );

  readonly routines = this.#list(
    new RemoteSyncedScopes<Routine>(ROUTINES_SYNC_COLLECTION.name, SYNC_CAPABILITY, (_serverId, agentId) =>
      listSpec<Routine>(
        ROUTINES_SYNC_COLLECTION,
        (routine) => routine.id,
        (row) =>
          single(
            decodeAsHttp({ method: "GET", path: TEAM_API_ROUTES.agent.routines(agentId), body: [row] }, decodeRoutines),
          ),
        newestFirst,
      ),
    ),
  );

  readonly workflows = this.#list(
    new RemoteSyncedList<WorkflowSummary>(
      WORKFLOWS_SYNC_COLLECTION.name,
      WORKFLOWS_CAPABILITY,
      () =>
        listSpec<WorkflowSummary>(
          WORKFLOWS_SYNC_COLLECTION,
          (workflow) => workflow.id,
          (row) =>
            single(
              decodeAsHttp(
                { method: "POST", path: WORKFLOWS_ROUTES.list, body: { workflows: [row] } },
                decodeRemoteWorkflowList,
              ),
            ),
          newestFirst,
        ),
      LAZY,
    ),
  );

  readonly crmCustomers = this.#list(
    new RemoteSyncedList<CrmCustomer>(
      CRM_CUSTOMERS_SYNC_COLLECTION.name,
      CRM_CAPABILITY,
      () =>
        listSpec(
          CRM_CUSTOMERS_SYNC_COLLECTION,
          (customer) => customer.id,
          (row) =>
            single(
              decodeAsHttp(
                { method: "POST", path: CRM_ROUTES.customers, body: { customers: [row], next: null } },
                decodeRemoteCrmCustomerPage,
              ).customers,
            ),
          (left, right) => left.number - right.number,
        ),
      LAZY,
    ),
  );

  readonly queues = this.#list(
    new RemoteSyncedScopes<QueueSnapshot>(QUEUE_SYNC_COLLECTION.name, SYNC_CAPABILITY, (serverId, agentId) =>
      snapshotSpec(QUEUE_SYNC_COLLECTION, (row) =>
        decodeAsHttp(
          { method: "GET", path: TEAM_API_ROUTES.agent.queue(agentId), body: row },
          decodeQueueSnapshot,
          this.#options.supports(serverId, QUEUE_WELCOME_CAPABILITY),
        ),
      ),
    ),
  );

  readonly agentPages = this.#list(
    new RemoteSyncedPages<ConversationMessage, ConversationPageMeta, ConversationPage>(SYNC_CAPABILITY, {
      log: AGENT_MESSAGES_SYNC_LOG,
      meta: CONVERSATION_PAGE_META_SYNC_COLLECTION,
      rows: REMOTE_SYNC_CONVERSATION_ROWS,
      maxRows: REMOTE_SYNC_CONVERSATION_PAGE_ROWS,
      build: (agentId, log, meta) => {
        const page = conversationPageFromSync(logEntities(log), meta, log.references(), {
          olderCursor: log.olderCursor(),
          limit: REMOTE_SYNC_CONVERSATION_PAGE_ROWS,
        });
        if (!page) return null;
        const path = TEAM_API_ROUTES.agent.conversationPage(agentId);
        return decodeAsHttp({ method: "GET", path, body: wireSyncBody(path, page) }, decodeConversationPageFromHost);
      },
    }),
  );

  readonly channelPages = this.#list(
    new RemoteSyncedPages<ChannelMessage, WireChannelPageMeta, ChannelPage>(CHANNEL_CHATS_CAPABILITY, {
      log: CHANNEL_MESSAGES_SYNC_LOG,
      meta: snapshotSpec(CHANNEL_PAGE_META_SYNC_COLLECTION, (row) => {
        const meta = CHANNEL_PAGE_META_SYNC_COLLECTION.decode(row);
        if (!isDynamicRecord(row)) throw new Error("Invalid sync row.");
        return { wire: row, meta };
      }),
      rows: REMOTE_SYNC_CHANNEL_ROWS,
      maxRows: REMOTE_SYNC_CHANNEL_PAGE_ROWS,
      notifyOnReset: true,
      build: (_channelId, log, { wire, meta }) => {
        const page = channelPageFromSync(logEntities(log), meta, { olderCursor: log.olderCursor() });
        if (!page) return null;
        const decoded = decodeAsHttp(
          { method: "POST", path: CHANNEL_ROUTES.read, body: { ...wire, messages: page.messages } },
          decodeChannelPageFromHost,
        );
        const syncResetVersion = log.resetVersion();
        return syncResetVersion ? { ...decoded, syncResetVersion } : decoded;
      },
    }),
  );

  constructor(options: RemoteServerSyncOptions) {
    this.#options = options;
    this.agents.onSynced((serverId, agents) => {
      const agentIds = new Set(agents.map((agent) => agent.id));
      this.routines.retain(serverId, agentIds);
      this.queues.retain(serverId, agentIds);
      this.agentPages.retain(serverId, agentIds);
    });
    this.channels.onSynced((serverId, channels) => {
      const ids = new Set(channels.map((channel) => channel.id));
      this.channelPages.retain(serverId, ids);
    });
  }

  wrote(serverId: string, method: string, path: string): void {
    this.#servers.get(serverId)?.writes.noteWrite(method, path);
  }

  settled<Value>(
    serverId: string,
    scope: SyncWriteScope | readonly SyncWriteScope[],
    reader: string,
    read: () => Value | null,
  ): Effect.Effect<Value | null> {
    return Effect.suspend(() => {
      const entry = this.#servers.get(serverId);
      const value = read();
      if (value === null || !entry?.writes.pending(scope, reader)) return Effect.succeed(value);
      if (!entry.online) return Effect.succeed(null);
      return Effect.promise(() => entry.writes.settle(scope, reader, () => entry.client.barrier())).pipe(
        Effect.map((settled) => (settled && this.#servers.get(serverId) === entry ? read() : null)),
      );
    });
  }

  settledOrRequest<Value, Failure>(
    serverId: string,
    scope: SyncWriteScope | readonly SyncWriteScope[],
    reader: string,
    read: () => Value | null,
    request: () => Effect.Effect<Value, Failure>,
  ): Effect.Effect<Value, Failure> {
    return this.settled(serverId, scope, reader, read).pipe(
      Effect.flatMap((synced) => syncedOrRequest(synced, request)),
    );
  }

  latestChannelPage(serverId: string, channelId: string): ChannelPage | null {
    return this.channelPages.latest(serverId, channelId);
  }

  channelResetVersion(serverId: string, channelId: string): number | undefined {
    return this.channelPages.resetVersion(serverId, channelId);
  }

  latestConversationPage(
    serverId: string,
    agentId: string,
    limit = REMOTE_SYNC_CONVERSATION_ROWS,
  ): ConversationPage | null {
    if (limit < REMOTE_SYNC_CONVERSATION_ROWS) return null;
    const page = this.agentPages.latest(serverId, agentId);
    return page && (page.messages.length >= limit || !page.pageInfo.hasOlder) ? page : null;
  }

  conversationReadRecord(serverId: string): Record<string, ConversationReadState> | null {
    const rows = this.conversationReads.values(serverId);
    return rows && Object.fromEntries(rows.map((row) => [row.agentId, row.state]));
  }

  crmCustomerPage(serverId: string, input: CrmCustomerPageInput): CrmCustomerPage | null {
    const all = this.crmCustomers.values(serverId);
    if (!all) return null;
    const after = input.after ?? 0;
    const rows = all.filter((customer) => customer.number > after).slice(0, CRM_LIMITS.page + 1);
    const customers = rows.slice(0, CRM_LIMITS.page);
    return { customers, next: rows.length > CRM_LIMITS.page ? (customers.at(-1)?.number ?? null) : null };
  }

  activate(serverId: string): void {
    if (!this.#servers.has(serverId)) return;
    for (const registration of this.#registrations) registration.activate?.(serverId);
  }

  prepareOnline(serverId: string): SyncClientMessage[] {
    const entry = this.#servers.get(serverId);
    return entry && !entry.online ? entry.client.prepareResubscribe() : [];
  }

  online(serverId: string, initialSyncAccepted = false): void {
    const enabled = this.#options.supports(serverId, SYNC_CAPABILITY)
      ? this.#registrations.filter((registration) => this.#options.supports(serverId, registration.capability))
      : [];
    const names = [
      ...enabled.map((registration) => registration.name),
      String(this.#options.supports(serverId, SIDEBAR_FOLDERS_CAPABILITY)),
      String(this.#options.supports(serverId, SYNC_LOG_META_CAPABILITY)),
    ].join("\n");
    const current = this.#servers.get(serverId);
    if (current && current.names !== names) this.forget(serverId);
    if (enabled.length === 0) return;
    const entry = this.#servers.get(serverId) ?? this.#open(serverId, enabled, names);
    entry.online = true;
    if (!entry.client.resumePrepared(initialSyncAccepted)) entry.client.resubscribe();
  }

  offline(serverId: string): void {
    const entry = this.#servers.get(serverId);
    if (!entry) return;
    entry.online = false;
    entry.client.pause();
  }

  reset(serverId: string): void {
    const entry = this.#servers.get(serverId);
    if (!entry) return;
    entry.writes.clear();
    if (entry.online) entry.client.resubscribe();
  }

  receive(serverId: string, message: SyncServerMessage): void {
    this.#servers.get(serverId)?.client.receive(message);
  }

  forget(serverId: string): void {
    const entry = this.#servers.get(serverId);
    if (!entry) return;
    this.#servers.delete(serverId);
    entry.writes.clear();
    for (const registration of this.#registrations) registration.close(serverId);
    entry.client.dispose();
  }

  stop(): void {
    for (const serverId of [...this.#servers.keys()]) this.forget(serverId);
  }

  #list<Registration extends RemoteSyncRegistration>(registration: Registration): Registration {
    this.#registrations.push(registration);
    return registration;
  }

  #open(serverId: string, enabled: readonly RemoteSyncRegistration[], names: string): ServerSync {
    const client = createSyncClient({
      send: (message) => this.#options.send(serverId, message),
      onError: (error) => logger.warn("Remote sync stopped for a collection:", toLogValue(error)),
    });
    for (const registration of enabled)
      registration.open(
        serverId,
        client,
        (name, version) => this.#options.onChanged(serverId, name, version),
        (capability) => this.#options.supports(serverId, capability),
      );
    const entry: ServerSync = { client, names, writes: new WriteBarrierTracker(), online: false };
    this.#servers.set(serverId, entry);
    if (this.#options.focused(serverId)) this.activate(serverId);
    return entry;
  }
}
