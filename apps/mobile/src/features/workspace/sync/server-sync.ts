import type { SyncCollectionSpec, SyncLogSpec } from "@openbot/contracts/team-protocol/sync-collections";
import {
  decodeSyncServerMessage,
  SYNC_CAPABILITY,
  type SyncClientMessage,
  syncName,
} from "@openbot/contracts/team-protocol/sync-v1";
import { sourceText } from "@openbot/i18n/source";
import type { RemoteTeamConnectionUpdate } from "@openbot/team-client/remote-peer";
import {
  createSyncClient,
  type SyncClient,
  type SyncCollection,
  type SyncCollectionEntry,
  type SyncLog,
  type SyncLogCheckpoint,
} from "@openbot/team-client/sync-client";
import { supportLog, supportLogValue } from "@/features/support/model/support-log";
import { SYNC_WRITE_SCOPES, type SyncWriteScope, syncWriteScopes } from "./write-scopes";

export interface SyncBinding<Handle> {
  current(): Handle | null;
  subscribe(listener: () => void): () => void;
  barrier(): Promise<void>;
  release(): void;
}

export interface SyncBindingOptions {
  param?: string | null;
  requires?: readonly string[];
  excludes?: readonly string[];
}

export interface SyncLogBindingOptions<Meta> {
  limit?: number;
  requires?: readonly string[];
  maxRows?: number;
  decodeMeta?: (value: unknown) => Meta;
}

export interface SyncSeedEntry {
  readonly key: string;
  readonly version: string;
  readonly value: unknown;
}

export interface SyncSeedLog {
  readonly cursor: string;
  readonly olderCursor: string | null;
  readonly complete: boolean;
  readonly rows: readonly { readonly key: string; readonly order: string; readonly value: unknown }[];
  readonly references: readonly { readonly key: string; readonly value: unknown }[];
}

export class SyncConfirmRefused extends Error {}

type SendSync = (message: SyncClientMessage) => void;

export type ConfirmSync = (serverId: string) => Promise<readonly string[]>;

const MAX_REFUSED_MESSAGES = 3;

type ScopeCounts = Record<SyncWriteScope, number>;

interface Binding {
  readonly requires: readonly string[];
  readonly excludes: readonly string[];
  attach(client: SyncClient | null): void;
  entries(): readonly SyncSeedEntry[] | null;
  checkpoint(): SyncSeedLog | null;
}

interface ServerSync {
  client: SyncClient | null;
  capabilities: ReadonlySet<string>;
  send: SendSync | null;
  confirmed: boolean;
  confirmRefused: boolean;
  needsConfirm: boolean;
  online: boolean;
  active: boolean;
  paused: boolean;
  epoch: number;
  refused: number;
  writes: ScopeCounts;
  settled: ScopeCounts;
  bindings: Map<string, Binding>;
  collectionSeeds: Map<string, readonly SyncSeedEntry[]>;
  logSeeds: Map<string, SyncSeedLog>;
}

interface HandleReaders<Handle> {
  open(client: SyncClient, seeds: ServerSync): Handle;
  entries?(handle: Handle): readonly SyncSeedEntry[] | null;
  checkpoint?(handle: Handle): SyncSeedLog | null;
}

function scopeCounts(): ScopeCounts {
  return { workflows: 0, messages: 0, channels: 0, workspace: 0 };
}

function sameCapabilities(current: ReadonlySet<string>, next: readonly string[]): boolean {
  const unique = new Set(next);
  return unique.size === current.size && [...unique].every((capability) => current.has(capability));
}

function collectionSeed<Entity>(
  spec: SyncCollectionSpec<Entity>,
  entries: readonly SyncSeedEntry[] | undefined,
): SyncCollectionEntry<Entity>[] | undefined {
  if (!entries?.length) return undefined;
  try {
    return entries.map((entry) => ({ key: entry.key, version: entry.version, entity: spec.decode(entry.value) }));
  } catch {
    return undefined;
  }
}

function logSeed<Entity>(
  spec: SyncLogSpec<Entity>,
  seed: SyncSeedLog | undefined,
): SyncLogCheckpoint<Entity> | undefined {
  if (!seed) return undefined;
  try {
    return {
      cursor: seed.cursor,
      olderCursor: seed.olderCursor,
      complete: seed.complete,
      rows: seed.rows.map((row) => ({ key: row.key, order: row.order, entity: spec.decode(row.value) })),
      references: seed.references.map((reference) => [reference.key, spec.decode(reference.value)] as const),
    };
  } catch {
    return undefined;
  }
}

function seedOfCheckpoint<Entity>(checkpoint: SyncLogCheckpoint<Entity> | null): SyncSeedLog | null {
  if (!checkpoint) return null;
  return {
    cursor: checkpoint.cursor,
    olderCursor: checkpoint.olderCursor,
    complete: checkpoint.complete,
    rows: checkpoint.rows.map((row) => ({ key: row.key, order: row.order, value: row.entity })),
    references: checkpoint.references.map(([key, value]) => ({ key, value })),
  };
}

export class MobileServerSync {
  readonly #servers = new Map<string, ServerSync>();
  readonly #confirm: ConfirmSync | null;

  constructor(confirm: ConfirmSync | null = null) {
    this.#confirm = confirm;
  }

  bindCollection<Entity>(
    serverId: string,
    spec: SyncCollectionSpec<Entity>,
    options: SyncBindingOptions = {},
  ): SyncBinding<SyncCollection<Entity>> {
    const param = options.param ?? null;
    const name = syncName(spec.name, param);
    return this.#bind(
      serverId,
      name,
      { requires: options.requires ?? [], excludes: options.excludes ?? [] },
      {
        open: (client, server) => {
          const initial = collectionSeed(spec, server.collectionSeeds.get(name));
          server.collectionSeeds.delete(name);
          return client.collection(spec, param, { initial });
        },
        entries: (handle) =>
          handle.status() === "unavailable"
            ? null
            : handle.entries().map((entry) => ({ key: entry.key, version: entry.version, value: entry.entity })),
      },
    );
  }

  bindLog<Entity, Meta = unknown>(
    serverId: string,
    spec: SyncLogSpec<Entity>,
    param: string,
    options: SyncLogBindingOptions<Meta> = {},
  ): SyncBinding<SyncLog<Entity, Meta>> {
    const name = syncName(spec.name, param);
    const { decodeMeta } = options;
    return this.#bind(
      serverId,
      name,
      { requires: options.requires ?? [], excludes: [] },
      {
        open: (client, server) => {
          const initial = logSeed(spec, server.logSeeds.get(name));
          server.logSeeds.delete(name);
          return client.log(spec, param, {
            limit: options.limit,
            maxRows: options.maxRows,
            initial,
            ...(decodeMeta ? { decodeMeta } : {}),
          });
        },
        checkpoint: (handle) => seedOfCheckpoint(handle.checkpoint()),
      },
    );
  }

  seedCollection(serverId: string, name: string, entries: readonly SyncSeedEntry[]): void {
    const server = this.#server(serverId);
    if (server.client?.has(name)) return;
    server.collectionSeeds.set(name, entries);
  }

  seedLog(serverId: string, name: string, checkpoint: SyncSeedLog): void {
    const server = this.#server(serverId);
    if (server.client?.has(name)) return;
    server.logSeeds.set(name, checkpoint);
  }

  collectionVersions(
    serverId: string,
    names: ReadonlySet<string> | null = null,
  ): ReadonlyMap<string, readonly SyncSeedEntry[]> {
    const server = this.#servers.get(serverId);
    const kept = (name: string) => !names || names.has(name);
    const result = new Map([...(server?.collectionSeeds ?? [])].filter(([name]) => kept(name)));
    for (const [name, binding] of server?.bindings ?? []) {
      if (!kept(name)) continue;
      const entries = binding.entries();
      if (entries) result.set(name, entries);
    }
    return result;
  }

  logCheckpoints(serverId: string): ReadonlyMap<string, SyncSeedLog> {
    const server = this.#servers.get(serverId);
    const result = new Map(server?.logSeeds ?? []);
    for (const [name, binding] of server?.bindings ?? []) {
      const checkpoint = binding.checkpoint();
      if (checkpoint) result.set(name, checkpoint);
    }
    return result;
  }

  noteWrite(serverId: string, method: string, path: string): void {
    const server = this.#servers.get(serverId);
    if (!server) return;
    for (const scope of syncWriteScopes(method, path)) server.writes[scope] += 1;
  }

  async settle(serverId: string, scope: SyncWriteScope): Promise<boolean> {
    const server = this.#servers.get(serverId);
    const client = server?.client;
    if (!server || !client || server.settled[scope] >= server.writes[scope]) return true;
    const target = { ...server.writes };
    const answered = await client.barrier();
    if (!answered) return false;
    for (const settled of SYNC_WRITE_SCOPES)
      server.settled[settled] = Math.max(server.settled[settled], target[settled]);
    return true;
  }

  configure(serverId: string, capabilities: readonly string[], send: SendSync): void {
    const server = this.#server(serverId);
    server.send = send;
    server.online = true;
    server.confirmRefused = false;
    if (!capabilities.includes(SYNC_CAPABILITY)) {
      server.confirmed = false;
      server.capabilities = new Set();
      this.#close(serverId, server);
      return;
    }
    server.capabilities = new Set(capabilities);
    server.confirmed = true;
    server.needsConfirm = false;
    if (!server.client) {
      server.client = createSyncClient({
        send: (message) => this.#send(server, message),
        onError: (error) => supportLog.add("warn", "connection", `${serverId} sync: ${supportLogValue(error)}`),
      });
      server.paused = true;
    }
    for (const binding of server.bindings.values())
      binding.attach(this.#allows(server, binding) ? server.client : null);
    this.#resume(server);
  }

  connection(serverId: string, update: Pick<RemoteTeamConnectionUpdate, "state" | "resync" | "hostOffline">): void {
    const server = this.#servers.get(serverId);
    if (!server) return;
    if (update.state !== "online") {
      this.#offline(server);
      return;
    }
    server.online = true;
    if (update.resync) {
      this.#pause(server);
      return;
    }
    if (!server.confirmed) {
      this.#reconfirm(serverId, server, false);
      return;
    }
    this.#resume(server);
    if (server.needsConfirm) this.#reconfirm(serverId, server, true);
  }

  setActive(serverId: string, active: boolean): void {
    const server = this.#server(serverId);
    if (server.active === active) return;
    server.active = active;
    if (active) this.#resume(server);
    else this.#pause(server);
  }

  transportReset(serverId: string): void {
    const server = this.#servers.get(serverId);
    if (!server) return;
    this.#offline(server);
    server.confirmed = false;
  }

  receive(serverId: string, value: unknown): void {
    const server = this.#servers.get(serverId);
    const client = server?.client;
    if (!server || !client) return;
    let message: ReturnType<typeof decodeSyncServerMessage>;
    try {
      message = decodeSyncServerMessage(value);
    } catch {
      message = null;
    }
    if (message) {
      client.receive(message);
      return;
    }
    server.refused += 1;
    supportLog.add("warn", "connection", `${serverId} sync message refused`);
    this.#pause(server);
    if (server.refused <= MAX_REFUSED_MESSAGES) this.#resume(server);
  }

  remove(serverId: string): void {
    const server = this.#servers.get(serverId);
    if (!server) return;
    this.#disconnect(serverId, server);
    server.collectionSeeds.clear();
    server.logSeeds.clear();
    if (server.bindings.size === 0) this.#servers.delete(serverId);
  }

  retainServers(ids: readonly string[]): void {
    const kept = new Set(ids);
    for (const serverId of [...this.#servers.keys()]) if (!kept.has(serverId)) this.remove(serverId);
  }

  dispose(): void {
    for (const [serverId, server] of this.#servers) {
      this.#disconnect(serverId, server);
      server.collectionSeeds.clear();
      server.logSeeds.clear();
    }
  }

  #disconnect(serverId: string, server: ServerSync): void {
    this.#close(serverId, server);
    server.send = null;
    server.online = false;
    server.confirmed = false;
    server.confirmRefused = false;
    server.epoch += 1;
    server.capabilities = new Set();
  }

  #offline(server: ServerSync): void {
    server.online = false;
    server.needsConfirm = true;
    server.refused = 0;
    server.epoch += 1;
    this.#pause(server);
  }

  #reconfirm(serverId: string, server: ServerSync, background: boolean): void {
    const confirm = this.#confirm;
    const send = server.send;
    if (!confirm || !send || (!server.client && !server.confirmRefused)) return;
    const epoch = server.epoch;
    const current = () =>
      this.#servers.get(serverId) === server && server.epoch === epoch && server.online && server.send === send;
    void confirm(serverId).then(
      (capabilities) => {
        if (!current()) return;
        if (background && sameCapabilities(server.capabilities, capabilities)) server.needsConfirm = false;
        else this.configure(serverId, capabilities, send);
      },
      (error: unknown) => {
        supportLog.add("warn", "connection", `${serverId} sync confirm: ${supportLogValue(error)}`);
        if (!(error instanceof SyncConfirmRefused) || !current()) return;
        server.confirmed = false;
        server.confirmRefused = true;
        this.#close(serverId, server);
      },
    );
  }

  #server(serverId: string): ServerSync {
    let server = this.#servers.get(serverId);
    if (!server) {
      server = {
        client: null,
        capabilities: new Set(),
        send: null,
        confirmed: false,
        confirmRefused: false,
        needsConfirm: true,
        online: false,
        active: true,
        paused: true,
        epoch: 0,
        refused: 0,
        writes: scopeCounts(),
        settled: scopeCounts(),
        bindings: new Map(),
        collectionSeeds: new Map(),
        logSeeds: new Map(),
      };
      this.#servers.set(serverId, server);
    }
    return server;
  }

  #bind<Handle extends { subscribe(listener: () => void): () => void }>(
    serverId: string,
    name: string,
    gate: { requires: readonly string[]; excludes: readonly string[] },
    readers: HandleReaders<Handle>,
  ): SyncBinding<Handle> {
    const listeners = new Set<() => void>();
    let owner: SyncClient | null = null;
    let handle: Handle | null = null;
    let unsubscribe: (() => void) | null = null;
    let released = false;
    const notify = () => {
      for (const listener of [...listeners]) listener();
    };
    const server = this.#server(serverId);
    const binding: Binding = {
      ...gate,
      attach(client) {
        if (client === owner) return;
        unsubscribe?.();
        unsubscribe = null;
        owner?.release(name);
        owner = client;
        handle = client ? readers.open(client, server) : null;
        if (handle) unsubscribe = handle.subscribe(notify);
        notify();
      },
      entries: () => (handle && readers.entries ? readers.entries(handle) : null),
      checkpoint: () => (handle && readers.checkpoint ? readers.checkpoint(handle) : null),
    };
    server.bindings.get(name)?.attach(null);
    server.bindings.set(name, binding);
    if (server.client && this.#allows(server, binding)) binding.attach(server.client);
    return {
      current: () => handle,
      subscribe(listener) {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
      barrier: () => owner?.barrier().then(() => undefined) ?? Promise.resolve(),
      release: () => {
        if (released) return;
        released = true;
        const saved = binding.checkpoint();
        binding.attach(null);
        listeners.clear();
        const current = this.#servers.get(serverId);
        if (current?.bindings.get(name) !== binding) return;
        current.bindings.delete(name);
        if (saved) current.logSeeds.set(name, saved);
        if (!current.client && !current.send && current.bindings.size === 0) this.#servers.delete(serverId);
      },
    };
  }

  #allows(server: ServerSync, binding: Binding): boolean {
    return (
      binding.requires.every((capability) => server.capabilities.has(capability)) &&
      !binding.excludes.some((capability) => server.capabilities.has(capability))
    );
  }

  #send(server: ServerSync, message: SyncClientMessage): Promise<void> {
    const send = server.send;
    if (!send || !server.online) return Promise.reject(new Error(sourceText("error.remote.hostConnectionOffline")));
    try {
      send(message);
      return Promise.resolve();
    } catch (error) {
      return Promise.reject(error);
    }
  }

  #saveCheckpoints(server: ServerSync): void {
    for (const [name, binding] of server.bindings) {
      const saved = binding.checkpoint();
      if (saved) server.logSeeds.set(name, saved);
    }
  }

  #pause(server: ServerSync): void {
    this.#saveCheckpoints(server);
    server.paused = true;
    server.client?.pause();
  }

  #resume(server: ServerSync): void {
    if (!server.client || !server.paused || !server.confirmed || !server.online || !server.active) return;
    server.paused = false;
    server.client.resubscribe();
  }

  #close(serverId: string, server: ServerSync): void {
    const client = server.client;
    if (!client) return;
    this.#saveCheckpoints(server);
    server.client = null;
    server.paused = true;
    for (const binding of server.bindings.values()) binding.attach(null);
    client.dispose();
    supportLog.add("info", "connection", `${serverId} sync closed`);
  }
}
