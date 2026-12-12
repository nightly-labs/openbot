import { createHash } from "node:crypto";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import {
  isSyncKey,
  parseSyncName,
  SYNC_LIMITS,
  type SyncClientMessage,
  type SyncLogReference,
  type SyncLogRow,
  type SyncName,
  type SyncServerMessage,
  type SyncUpsert,
} from "@openbot/contracts/team-protocol/sync-v1";

type MaybePromise<T> = T | Promise<T>;

export type SyncEntries = Iterable<readonly [key: string, value: unknown]>;

export interface SyncHostCollection<Viewer> {
  readonly name: string;
  readonly scoped?: boolean;
  readonly shared?: boolean;
  read(viewer: Viewer, param: string | null): MaybePromise<SyncEntries | null>;
  readKeys?(
    viewer: Viewer,
    param: string | null,
    keys: readonly string[],
  ): MaybePromise<Iterable<readonly [key: string, value: unknown]> | null>;
}

export interface SyncLogWindow {
  readonly rows: readonly SyncLogRow[];
  readonly cursor: string;
  readonly olderCursor: string | null;
  readonly references?: readonly SyncLogReference[];
}

export interface SyncLogDiff {
  readonly rows: readonly SyncLogRow[];
  readonly deletes: readonly string[];
  readonly cursor: string;
  readonly references?: readonly SyncLogReference[];
}

export interface SyncLogPage {
  readonly rows: readonly SyncLogRow[];
  readonly olderCursor: string | null;
  readonly references?: readonly SyncLogReference[];
}

export interface SyncHostLog<Viewer> {
  readonly name: string;
  readonly shared?: boolean;
  readonly sharedMeta?: boolean;
  latest(viewer: Viewer, param: string, limit: number): MaybePromise<SyncLogWindow | null>;
  since(viewer: Viewer, param: string, cursor: string): MaybePromise<SyncLogDiff | "reset" | null>;
  older(viewer: Viewer, param: string, before: string, limit: number): MaybePromise<SyncLogPage | null>;
  meta?(viewer: Viewer, param: string): MaybePromise<unknown>;
}

export interface SyncHubViewer<Viewer> {
  readonly key: string;
  readonly sharedKey?: string;
  readonly value: Viewer;
}

export interface SyncHubClient<Viewer> {
  send(message: SyncServerMessage, text: string): void;
  viewer(): SyncHubViewer<Viewer>;
  bufferedAmount?(): number;
  close?(): void;
}

interface Outgoing {
  readonly message: SyncServerMessage;
  readonly text: string;
}

export const SYNC_SLOW_CLIENT_BYTES = 4 * 1_024 * 1_024;
export const SYNC_STALLED_CLIENT_BYTES = 16 * 1_024 * 1_024;
const SYNC_DRAIN_CHECK_MS = 100;

type PendingKeys = ReadonlySet<string> | "all" | null;

interface CollectionSubscription {
  readonly name: string;
  readonly target: SyncName;
  versions: Map<string, string> | null;
  pending: PendingKeys;
}

interface LogSubscription {
  readonly name: string;
  readonly param: string;
  readonly limit: number;
  cursor: string | null;
  metaVersion: string | null;
  pending: boolean;
}

interface LogMeta {
  readonly value: unknown;
  readonly version: string;
  readonly bytes: number;
  readonly json: string;
}

interface ClientState<Viewer> {
  readonly port: SyncHubClient<Viewer>;
  readonly queue: SerialQueue;
  readonly collections: Map<string, CollectionSubscription>;
  readonly logs: Map<string, LogSubscription>;
  readonly pendingHave: Map<string, Map<string, string>>;
  readonly drop: () => void;
  readonly drainWaiters: (() => void)[];
  drainTimer: ReturnType<typeof setTimeout> | null;
  drainObservedBuffered: number | null;
  closed: boolean;
}

interface ReadRow {
  readonly version: string;
  readonly bytes: number;
  readonly value: unknown;
  readonly json: string;
}

interface ReadUpsert {
  readonly key: string;
  readonly row: ReadRow;
}

type ReadView = Map<string, ReadRow>;
type LogResult = SyncLogDiff | "reset" | null;

interface ReadCache {
  readonly views: Map<string, MaybePromise<ReadView | null>>;
  readonly diffs: Map<string, MaybePromise<LogResult>>;
  readonly windows: Map<string, MaybePromise<SyncLogWindow | null>>;
  readonly changes: Map<string, readonly Outgoing[]>;
  readonly logChanges: WeakMap<SyncLogDiff, Map<string, readonly Outgoing[]>>;
  readonly metas: Map<string, MaybePromise<LogMeta | null>>;
}

function readCache(): ReadCache {
  return {
    views: new Map(),
    diffs: new Map(),
    windows: new Map(),
    changes: new Map(),
    logChanges: new WeakMap(),
    metas: new Map(),
  };
}

type ViewerOf<Viewer> = () => SyncHubViewer<Viewer>;

function viewerMemo<Viewer>(port: SyncHubClient<Viewer>): ViewerOf<Viewer> {
  let viewer: SyncHubViewer<Viewer> | null = null;
  return () => {
    viewer ??= port.viewer();
    return viewer;
  };
}

function cacheViewerKey(viewer: SyncHubViewer<unknown>, shared: boolean | undefined): string {
  return shared ? (viewer.sharedKey ?? viewer.key) : viewer.key;
}

function sendMessage(port: Pick<SyncHubClient<unknown>, "send">, message: SyncServerMessage): void {
  port.send(message, JSON.stringify(message));
}

function syncVersion(json: string): string {
  return createHash("sha256").update(json).digest("base64url").slice(0, 16);
}

function isPromise<T>(value: MaybePromise<T>): value is Promise<T> {
  return value instanceof Promise;
}

function then<T, R>(value: MaybePromise<T>, next: (value: T) => MaybePromise<R>): MaybePromise<R> {
  return isPromise(value) ? value.then(next) : next(value);
}

class SerialQueue {
  #tail: Promise<void> | null = null;
  readonly #onError: (error: unknown) => void;

  constructor(onError: (error: unknown) => void) {
    this.#onError = onError;
  }

  run(task: () => MaybePromise<void>): void {
    if (this.#tail) {
      this.#track(this.#tail.then(task));
      return;
    }
    try {
      const result = task();
      if (isPromise(result)) this.#track(result);
    } catch (error) {
      this.#onError(error);
    }
  }

  #track(work: Promise<void>): void {
    const tail: Promise<void> = work
      .catch((error: unknown) => this.#onError(error))
      .then(() => {
        if (this.#tail === tail) this.#tail = null;
      });
    this.#tail = tail;
  }
}

export class SyncHub<Viewer, Client> {
  readonly #collections = new Map<string, SyncHostCollection<Viewer>>();
  readonly #logs = new Map<string, SyncHostLog<Viewer>>();
  readonly #clients = new Map<Client, ClientState<Viewer>>();
  readonly #dirtyCollections = new Map<string, Set<string> | null>();
  readonly #dirtyLogs = new Set<string>();
  readonly #onError: (error: unknown, collection?: string) => void;
  #flushScheduled = false;
  #subscribeBatch: ReadCache | null = null;

  constructor(
    sources: { collections: readonly SyncHostCollection<Viewer>[]; logs?: readonly SyncHostLog<Viewer>[] },
    onError: (error: unknown, collection?: string) => void,
  ) {
    for (const collection of sources.collections) this.#collections.set(collection.name, collection);
    for (const log of sources.logs ?? []) this.#logs.set(log.name, log);
    this.#onError = onError;
  }

  open(client: Client, port: SyncHubClient<Viewer>): void {
    this.#clients.set(client, {
      port,
      queue: new SerialQueue(this.#onError),
      collections: new Map(),
      logs: new Map(),
      pendingHave: new Map(),
      drop: () => {
        this.close(client);
        port.close?.();
      },
      drainWaiters: [],
      drainTimer: null,
      drainObservedBuffered: null,
      closed: false,
    });
  }

  subscribed(client: Client, name: string): boolean {
    return this.#clients.get(client)?.collections.has(name) === true;
  }

  close(client: Client): void {
    const state = this.#clients.get(client);
    if (!state) return;
    this.#clients.delete(client);
    state.closed = true;
    if (state.drainTimer) clearTimeout(state.drainTimer);
    state.drainTimer = null;
    state.drainObservedBuffered = null;
    state.collections.clear();
    state.logs.clear();
    for (const resume of state.drainWaiters.splice(0)) resume();
  }

  receive(client: Client, message: SyncClientMessage): void {
    const state = this.#clients.get(client);
    if (!state) throw new Error("Sync is not open for this connection.");
    switch (message.type) {
      case "sync-barrier":
        setImmediate(() => {
          if (this.#clients.get(client) !== state) return;
          this.flush();
          this.#queuePending(state, readCache(), false);
          state.queue.run(() =>
            then(this.#ready(state, false), (ready) => {
              if (ready && this.#clients.get(client) === state)
                sendMessage(state.port, { type: "sync-barrier", id: message.id });
            }),
          );
        });
        return;
      case "sync-unsubscribe":
        state.collections.delete(message.collection);
        state.logs.delete(message.collection);
        state.pendingHave.delete(message.collection);
        return;
      case "sync-subscribe":
        this.#subscribe(state, message);
        return;
      case "sync-log-subscribe":
        this.#subscribeLog(state, message);
        return;
      case "sync-log-older":
        this.#older(state, message);
        return;
    }
  }

  changed(name: string, keys?: Iterable<string>): void {
    this.#subscribeBatch = null;
    const target = parseSyncName(name);
    if (!target || !this.#collections.has(target.base)) return;
    const current = this.#dirtyCollections.get(name);
    if (current === null) return;
    if (!keys) this.#dirtyCollections.set(name, null);
    else {
      const set = current ?? new Set<string>();
      for (const key of keys) set.add(key);
      this.#dirtyCollections.set(name, set);
    }
    this.#schedule();
  }

  changedLog(name: string): void {
    this.#subscribeBatch = null;
    const target = parseSyncName(name);
    if (!target || !this.#logs.has(target.base)) return;
    this.#dirtyLogs.add(name);
    this.#schedule();
  }

  changedAll(): void {
    this.#subscribeBatch = null;
    for (const name of this.#collections.keys()) this.#dirtyCollections.set(name, null);
    for (const name of this.#logs.keys()) this.#dirtyLogs.add(name);
    this.#schedule();
  }

  flush(): void {
    this.#subscribeBatch = null;
    if (this.#dirtyCollections.size === 0 && this.#dirtyLogs.size === 0) return;
    const collections = new Map(this.#dirtyCollections);
    const logs = new Set(this.#dirtyLogs);
    this.#dirtyCollections.clear();
    this.#dirtyLogs.clear();
    const cache = readCache();
    for (const state of [...this.#clients.values()]) {
      const viewer = viewerMemo(state.port);
      for (const subscription of state.collections.values()) {
        const keys = dirtyKeys(collections, subscription);
        if (keys === undefined) continue;
        subscription.pending = mergePending(subscription.pending, keys);
        state.queue.run(() => this.#pushCollection(state, subscription, cache, viewer, true));
      }
      for (const subscription of state.logs.values()) {
        const target = parseSyncName(subscription.name);
        if (!target || !(logs.has(subscription.name) || logs.has(target.base))) continue;
        subscription.pending = true;
        state.queue.run(() => this.#pushLog(state, subscription, cache, viewer, true));
      }
    }
  }

  #queuePending(state: ClientState<Viewer>, cache: ReadCache, deferrable: boolean): void {
    const viewer = viewerMemo(state.port);
    for (const subscription of state.collections.values())
      if (subscription.pending !== null)
        state.queue.run(() => this.#pushCollection(state, subscription, cache, viewer, deferrable));
    for (const subscription of state.logs.values())
      if (subscription.pending) state.queue.run(() => this.#pushLog(state, subscription, cache, viewer, deferrable));
  }

  #pushCollection(
    state: ClientState<Viewer>,
    subscription: CollectionSubscription,
    cache: ReadCache,
    viewer: ViewerOf<Viewer>,
    deferrable: boolean,
  ): MaybePromise<void> {
    if (subscription.pending === null || !this.#live(state, subscription)) return;
    return then(this.#ready(state, deferrable), (ready) => {
      const keys = subscription.pending;
      if (!ready || keys === null || !this.#live(state, subscription)) return;
      subscription.pending = null;
      return this.#refresh(state, subscription, keys === "all" ? null : keys, cache, viewer);
    });
  }

  #pushLog(
    state: ClientState<Viewer>,
    subscription: LogSubscription,
    cache: ReadCache,
    viewer: ViewerOf<Viewer>,
    deferrable: boolean,
  ): MaybePromise<void> {
    if (!subscription.pending || !this.#live(state, subscription)) return;
    return then(this.#ready(state, deferrable), (ready) => {
      if (!ready || !subscription.pending || !this.#live(state, subscription)) return;
      subscription.pending = false;
      return this.#advance(state, subscription, cache, viewer);
    });
  }

  #ready(state: ClientState<Viewer>, deferrable: boolean): MaybePromise<boolean> {
    if (state.closed) return false;
    const buffered = bufferedBytes(state.port);
    if (buffered < SYNC_SLOW_CLIENT_BYTES || (!deferrable && buffered < SYNC_STALLED_CLIENT_BYTES)) return true;
    this.#scheduleDrainCheck(state, buffered);
    if (deferrable) return false;
    return new Promise<boolean>((resolve) => {
      state.drainWaiters.push(() => resolve(!state.closed));
    });
  }

  #scheduleDrainCheck(state: ClientState<Viewer>, buffered: number): void {
    if (state.drainTimer) return;
    state.drainObservedBuffered = buffered;
    const timer = setTimeout(() => this.#checkDrain(state), SYNC_DRAIN_CHECK_MS);
    timer.unref?.();
    state.drainTimer = timer;
  }

  #checkDrain(state: ClientState<Viewer>): void {
    state.drainTimer = null;
    if (state.closed) return;
    const previous = state.drainObservedBuffered;
    const buffered = bufferedBytes(state.port);
    const stalled = previous === null || buffered >= previous;
    if (buffered >= SYNC_STALLED_CLIENT_BYTES && stalled) {
      state.drop();
      return;
    }
    if (buffered < SYNC_STALLED_CLIENT_BYTES) for (const resume of state.drainWaiters.splice(0)) resume();
    if (buffered >= SYNC_SLOW_CLIENT_BYTES) {
      this.#scheduleDrainCheck(state, buffered);
      return;
    }
    state.drainObservedBuffered = null;
    this.#queuePending(state, readCache(), true);
  }

  #batchCache(): ReadCache {
    const current = this.#subscribeBatch;
    if (current) return current;
    const batch = readCache();
    this.#subscribeBatch = batch;
    setImmediate(() => {
      if (this.#subscribeBatch === batch) this.#subscribeBatch = null;
    });
    return batch;
  }

  #send(state: ClientState<Viewer>, outgoing: readonly Outgoing[]): void {
    for (const chunk of outgoing) {
      if (state.closed) return;
      state.port.send(chunk.message, chunk.text);
    }
    if (state.drainTimer !== null)
      state.drainObservedBuffered = Math.max(state.drainObservedBuffered ?? 0, bufferedBytes(state.port));
  }

  #schedule(): void {
    if (this.#flushScheduled) return;
    this.#flushScheduled = true;
    queueMicrotask(() => {
      this.#flushScheduled = false;
      this.flush();
    });
  }

  #subscribe(state: ClientState<Viewer>, message: Extract<SyncClientMessage, { type: "sync-subscribe" }>): void {
    const name = message.collection;
    state.collections.delete(name);
    const target = parseSyncName(name);
    const collection = target && this.#collections.get(target.base);
    if (!target || !collection || Boolean(collection.scoped) !== (target.param !== null)) {
      state.pendingHave.delete(name);
      if (!message.more) state.queue.run(() => sendMessage(state.port, { type: "sync-unavailable", collection: name }));
      return;
    }
    const have = state.pendingHave.get(name) ?? new Map<string, string>();
    for (const [key, version] of message.have) have.set(key, version);
    if (pendingEntries(state.pendingHave, name) + have.size > SYNC_LIMITS.haveEntries)
      throw new Error("Sync state is too large.");
    if (message.more) {
      state.pendingHave.set(name, have);
      return;
    }
    state.pendingHave.delete(name);
    const subscription: CollectionSubscription = { name, target, versions: null, pending: null };
    state.collections.set(name, subscription);
    const cache = this.#batchCache();
    state.queue.run(() =>
      this.#guardReady(state, subscription, () =>
        then(this.#readView(collection, target, cache, state.port.viewer()), (view) => {
          if (!this.#live(state, subscription)) return;
          if (!view) return this.#unavailable(state, subscription.name);
          const upserts: ReadUpsert[] = [];
          for (const [key, row] of view) if (have.get(key) !== row.version) upserts.push({ key, row });
          const deletes = [...have.keys()].filter((key) => !view.has(key));
          subscription.versions = versionsOf(view);
          this.#send(state, collectionChunks(name, upserts, deletes));
        }),
      ),
    );
  }

  #refresh(
    state: ClientState<Viewer>,
    subscription: CollectionSubscription,
    keys: ReadonlySet<string> | null,
    cache: ReadCache,
    viewerOf: ViewerOf<Viewer>,
  ): MaybePromise<void> {
    if (!this.#live(state, subscription) || !subscription.versions) return;
    const collection = this.#collections.get(subscription.target.base);
    if (!collection) return;
    return this.#guard(state, subscription, () => {
      const viewer = viewerOf();
      if (keys && collection.readKeys) {
        const list = [...keys].sort();
        const viewKey = keysCacheKey(subscription.target, cacheViewerKey(viewer, collection.shared), list);
        return then(this.#readKeys(collection, subscription.target, list, cache, viewer, viewKey), (rows) => {
          const versions = subscription.versions;
          if (!this.#live(state, subscription) || !versions) return;
          if (!rows) return this.#unavailable(state, subscription.name);
          const upserts: ReadUpsert[] = [];
          const deletes: string[] = [];
          for (const key of list) {
            const row = rows.get(key);
            if (!row) {
              if (versions.delete(key)) deletes.push(key);
              continue;
            }
            if (versions.get(key) === row.version) continue;
            versions.set(key, row.version);
            upserts.push({ key, row });
          }
          if (versions.size > SYNC_LIMITS.haveEntries) throw new Error("Sync collection is too large.");
          if (upserts.length || deletes.length)
            this.#send(state, sharedChanges(cache, viewKey, subscription.name, upserts, deletes));
        });
      }
      const viewKey = viewCacheKey(subscription.target, cacheViewerKey(viewer, collection.shared));
      return then(this.#readView(collection, subscription.target, cache, viewer), (view) => {
        const versions = subscription.versions;
        if (!this.#live(state, subscription) || !versions) return;
        if (!view) return this.#unavailable(state, subscription.name);
        const upserts: ReadUpsert[] = [];
        for (const [key, row] of view) if (versions.get(key) !== row.version) upserts.push({ key, row });
        const deletes = [...versions.keys()].filter((key) => !view.has(key));
        subscription.versions = versionsOf(view);
        if (upserts.length || deletes.length)
          this.#send(state, sharedChanges(cache, viewKey, subscription.name, upserts, deletes));
      });
    });
  }

  #subscribeLog(state: ClientState<Viewer>, message: Extract<SyncClientMessage, { type: "sync-log-subscribe" }>): void {
    const name = message.log;
    state.logs.delete(name);
    const target = parseSyncName(name);
    const log = target && this.#logs.get(target.base);
    if (!target?.param || !log) {
      state.queue.run(() => sendMessage(state.port, { type: "sync-unavailable", collection: name }));
      return;
    }
    const subscription: LogSubscription = {
      name,
      param: target.param,
      limit: message.limit,
      cursor: null,
      metaVersion: null,
      pending: false,
    };
    state.logs.set(name, subscription);
    const cache = this.#batchCache();
    const after = message.after;
    state.queue.run(() =>
      this.#guardReady(state, subscription, () => {
        const viewer = state.port.viewer();
        if (!after) return this.#reset(state, subscription, log, cache, viewer);
        const diff = cached(cache.diffs, `log\n${name}\n${cacheViewerKey(viewer, log.shared)}\n${after}`, () =>
          log.since(viewer.value, subscription.param, after),
        );
        return then(diff, (result) => {
          if (!this.#live(state, subscription)) return;
          if (result === "reset") return this.#reset(state, subscription, log, cache, viewer);
          if (!result) return this.#unavailable(state, name);
          return then(this.#readMeta(log, subscription, viewer, cache), (meta) => {
            if (!this.#live(state, subscription)) return;
            subscription.cursor = result.cursor;
            subscription.metaVersion = meta?.version ?? null;
            this.#send(
              state,
              meta
                ? logChunks(name, result.rows, result.deletes, result.cursor, false, null, result.references, meta)
                : sharedLogChanges(cache, name, result),
            );
          });
        });
      }),
    );
  }

  #reset(
    state: ClientState<Viewer>,
    subscription: LogSubscription,
    log: SyncHostLog<Viewer>,
    cache: ReadCache,
    viewer: SyncHubViewer<Viewer>,
  ): MaybePromise<void> {
    const cacheKey = `latest\n${subscription.name}\n${cacheViewerKey(viewer, log.shared)}\n${subscription.limit}`;
    const latest = cached(cache.windows, cacheKey, () =>
      log.latest(viewer.value, subscription.param, subscription.limit),
    );
    return then(latest, (window) => {
      if (!this.#live(state, subscription)) return;
      if (!window) return this.#unavailable(state, subscription.name);
      return then(this.#readMeta(log, subscription, viewer, cache), (meta) => {
        if (!this.#live(state, subscription)) return;
        subscription.cursor = window.cursor;
        subscription.metaVersion = meta?.version ?? null;
        this.#send(
          state,
          logChunks(
            subscription.name,
            window.rows,
            [],
            window.cursor,
            true,
            window.olderCursor,
            window.references,
            meta,
          ),
        );
      });
    });
  }

  #advance(
    state: ClientState<Viewer>,
    subscription: LogSubscription,
    cache: ReadCache,
    viewerOf: ViewerOf<Viewer>,
  ): MaybePromise<void> {
    const cursor = subscription.cursor;
    if (!this.#live(state, subscription) || cursor === null) return;
    const target = parseSyncName(subscription.name);
    const log = target && this.#logs.get(target.base);
    if (!log) return;
    return this.#guard(state, subscription, () => {
      const viewer = viewerOf();
      const cacheKey = `log\n${subscription.name}\n${cacheViewerKey(viewer, log.shared)}\n${cursor}`;
      const diff = cached(cache.diffs, cacheKey, () => log.since(viewer.value, subscription.param, cursor));
      return then(diff, (result) => {
        if (!this.#live(state, subscription) || subscription.cursor !== cursor) return;
        if (!result) return this.#unavailable(state, subscription.name);
        if (result === "reset") return this.#reset(state, subscription, log, cache, viewer);
        return then(this.#readMeta(log, subscription, viewer, cache), (meta) => {
          if (!this.#live(state, subscription) || subscription.cursor !== cursor) return;
          const changedMeta = meta !== null && meta.version !== subscription.metaVersion ? meta : null;
          if (result.cursor === cursor && result.rows.length === 0 && result.deletes.length === 0 && !changedMeta)
            return;
          subscription.cursor = result.cursor;
          if (!changedMeta) return this.#send(state, sharedLogChanges(cache, subscription.name, result));
          subscription.metaVersion = changedMeta.version;
          this.#send(
            state,
            logChunks(
              subscription.name,
              result.rows,
              result.deletes,
              result.cursor,
              false,
              null,
              result.references,
              changedMeta,
            ),
          );
        });
      });
    });
  }

  #readMeta(
    log: SyncHostLog<Viewer>,
    subscription: LogSubscription,
    viewer: SyncHubViewer<Viewer>,
    cache: ReadCache | null,
  ): MaybePromise<LogMeta | null> {
    const readMeta = log.meta;
    if (!readMeta) return null;
    const read = () => then(readMeta.call(log, viewer.value, subscription.param), logMeta);
    if (!cache) return read();
    return cached(cache.metas, `meta\n${subscription.name}\n${cacheViewerKey(viewer, log.sharedMeta)}`, read);
  }

  #older(state: ClientState<Viewer>, message: Extract<SyncClientMessage, { type: "sync-log-older" }>): void {
    const subscription = state.logs.get(message.log);
    const target = parseSyncName(message.log);
    const log = target && this.#logs.get(target.base);
    if (!subscription || !log) {
      state.queue.run(() => sendMessage(state.port, { type: "sync-unavailable", collection: message.log }));
      return;
    }
    state.queue.run(() =>
      this.#guardReady(state, subscription, () =>
        then(log.older(state.port.viewer().value, subscription.param, message.before, message.limit), (page) => {
          if (!this.#live(state, subscription)) return;
          if (!page) return this.#unavailable(state, message.log);
          this.#send(state, pageChunks(message.log, message.id, page));
        }),
      ),
    );
  }

  #live(state: ClientState<Viewer>, subscription: CollectionSubscription | LogSubscription): boolean {
    if (state.closed) return false;
    return (
      state.collections.get(subscription.name) === subscription || state.logs.get(subscription.name) === subscription
    );
  }

  #unavailable(state: ClientState<Viewer>, name: string): void {
    state.collections.delete(name);
    state.logs.delete(name);
    sendMessage(state.port, { type: "sync-unavailable", collection: name });
  }

  #guardReady(
    state: ClientState<Viewer>,
    subscription: CollectionSubscription | LogSubscription,
    task: () => MaybePromise<void>,
  ): MaybePromise<void> {
    return then(this.#ready(state, false), (ready) => {
      if (ready && this.#live(state, subscription)) return this.#guard(state, subscription, task);
    });
  }

  #guard(
    state: ClientState<Viewer>,
    subscription: CollectionSubscription | LogSubscription,
    task: () => MaybePromise<void>,
  ): MaybePromise<void> {
    const fail = (error: unknown) => {
      this.#onError(error, subscription.name);
      if (this.#live(state, subscription)) this.#unavailable(state, subscription.name);
    };
    try {
      const result = task();
      return isPromise(result) ? result.catch(fail) : result;
    } catch (error) {
      fail(error);
    }
  }

  #readView(
    collection: SyncHostCollection<Viewer>,
    target: SyncName,
    cache: ReadCache,
    viewer: SyncHubViewer<Viewer>,
  ): MaybePromise<ReadView | null> {
    const cacheKey = viewCacheKey(target, cacheViewerKey(viewer, collection.shared));
    return cached(cache.views, cacheKey, () =>
      then(collection.read(viewer.value, target.param), (entries) => (entries ? readRows(entries, true) : null)),
    );
  }

  #readKeys(
    collection: SyncHostCollection<Viewer>,
    target: SyncName,
    keys: readonly string[],
    cache: ReadCache,
    viewer: SyncHubViewer<Viewer>,
    cacheKey: string,
  ): MaybePromise<ReadView | null> {
    const readKeys = collection.readKeys;
    if (!readKeys) return null;
    return cached(cache.views, cacheKey, () =>
      then(readKeys.call(collection, viewer.value, target.param, keys), (entries) => {
        if (!entries) return null;
        const wanted = new Set(keys);
        const present: [string, unknown][] = [];
        for (const [key, value] of entries) if (wanted.has(key) && value != null) present.push([key, value]);
        return readRows(present, false);
      }),
    );
  }
}

function bufferedBytes(port: SyncHubClient<unknown>): number {
  return port.bufferedAmount?.() ?? 0;
}

function viewCacheKey(target: SyncName, viewerKey: string): string {
  return `all\n${target.base}\n${target.param ?? ""}\n${viewerKey}`;
}

function keysCacheKey(target: SyncName, viewerKey: string, keys: readonly string[]): string {
  return `keys\n${target.base}\n${target.param ?? ""}\n${viewerKey}\n${keys.join("\n")}`;
}

function cached<T>(cache: Map<string, MaybePromise<T>>, key: string, read: () => MaybePromise<T>): MaybePromise<T> {
  const existing = cache.get(key);
  if (existing !== undefined) return existing;
  const value = read();
  cache.set(key, value);
  return value;
}

function mergePending(current: PendingKeys, keys: ReadonlySet<string> | null): PendingKeys {
  if (current === "all" || keys === null) return "all";
  return new Set([...(current ?? []), ...keys]);
}

function sharedChanges(
  cache: ReadCache,
  viewKey: string,
  collection: string,
  upserts: readonly ReadUpsert[],
  deletes: readonly string[],
): readonly Outgoing[] {
  const upserted = upserts.map((upsert) => `${upsert.key}\t${upsert.row.version}`).join("\n");
  const signature = `${collection}\n${viewKey}\n${upserted}\n\n${deletes.join("\n")}`;
  const existing = cache.changes.get(signature);
  if (existing) return existing;
  const outgoing = collectionChunks(collection, upserts, deletes);
  cache.changes.set(signature, outgoing);
  return outgoing;
}

function sharedLogChanges(cache: ReadCache, log: string, diff: SyncLogDiff): readonly Outgoing[] {
  const byLog = cache.logChanges.get(diff) ?? new Map<string, readonly Outgoing[]>();
  cache.logChanges.set(diff, byLog);
  const existing = byLog.get(log);
  if (existing) return existing;
  const outgoing = logChunks(log, diff.rows, diff.deletes, diff.cursor, false, null, diff.references);
  byLog.set(log, outgoing);
  return outgoing;
}

function dirtyKeys(
  dirty: ReadonlyMap<string, Set<string> | null>,
  subscription: CollectionSubscription,
): ReadonlySet<string> | null | undefined {
  const exact = dirty.get(subscription.name);
  const base = subscription.target.param === null ? undefined : dirty.get(subscription.target.base);
  if (exact === null || base === null) return null;
  if (exact === undefined && base === undefined) return undefined;
  return new Set([...(exact ?? []), ...(base ?? [])]);
}

function pendingEntries(pending: ReadonlyMap<string, ReadonlyMap<string, string>>, except: string): number {
  let entries = 0;
  for (const [name, have] of pending) if (name !== except) entries += have.size;
  return entries;
}

function versionsOf(view: ReadView): Map<string, string> {
  return new Map([...view].map(([key, row]) => [key, row.version]));
}

function readRows(entries: Iterable<readonly [string, unknown]>, full: boolean): ReadView {
  const view: ReadView = new Map();
  for (const [key, value] of entries) {
    if (!isSyncKey(key) || view.has(key)) throw new Error("Invalid sync key.");
    const json = JSON.stringify(value);
    const bytes = Buffer.byteLength(json);
    if (bytes > SYNC_LIMITS.rowBytes) throw new Error("Sync entity is too large.");
    view.set(key, { version: syncVersion(json), bytes, value, json });
  }
  if (full && view.size > SYNC_LIMITS.haveEntries) throw new Error("Sync collection is too large.");
  return view;
}

function chunked<Item>(items: readonly Item[], size: (item: Item) => number, trailingBytes = 0): Item[][] {
  let current: Item[] = [];
  const chunks: Item[][] = [current];
  let bytes = 0;
  for (const item of items) {
    const itemBytes = size(item);
    if (
      current.length > 0 &&
      (current.length >= SYNC_LIMITS.entriesPerChunk || bytes + itemBytes > SYNC_LIMITS.chunkBytes)
    ) {
      current = [];
      chunks.push(current);
      bytes = 0;
    }
    current.push(item);
    bytes += itemBytes;
  }
  if (trailingBytes > 0 && current.length > 0 && bytes + trailingBytes > SYNC_LIMITS.chunkBytes) chunks.push([]);
  return chunks;
}

type CollectionItem = ReadUpsert | { readonly delete: string };

function collectionItemBytes(item: CollectionItem): number {
  return "delete" in item ? item.delete.length + 3 : item.row.bytes + item.key.length + 64;
}

function collectionChunks(collection: string, upserts: readonly ReadUpsert[], deletes: readonly string[]): Outgoing[] {
  const items: CollectionItem[] = [...upserts, ...deletes.map((key) => ({ delete: key }))];
  const groups = chunked(items, collectionItemBytes);
  const collectionJson = JSON.stringify(collection);
  return groups.map((group, index) => {
    const synced = index === groups.length - 1;
    const chunkUpserts: SyncUpsert[] = [];
    const upsertTexts: string[] = [];
    const chunkDeletes: string[] = [];
    for (const item of group) {
      if ("delete" in item) {
        chunkDeletes.push(item.delete);
        continue;
      }
      chunkUpserts.push({ key: item.key, version: item.row.version, value: item.row.value });
      upsertTexts.push(
        `{"key":${JSON.stringify(item.key)},"version":${JSON.stringify(item.row.version)},"value":${item.row.json}}`,
      );
    }
    return {
      message: {
        type: "sync-changes",
        collection,
        upserts: chunkUpserts,
        deletes: chunkDeletes,
        synced,
      },
      text: `{"type":"sync-changes","collection":${collectionJson},"upserts":[${upsertTexts.join(",")}],"deletes":${JSON.stringify(chunkDeletes)},"synced":${synced}}`,
    };
  });
}

type LogItem =
  | { readonly row: SyncLogRow; readonly json: string; readonly bytes: number }
  | { readonly reference: SyncLogReference; readonly json: string; readonly bytes: number }
  | { readonly delete: string };

function logValue(key: string, value: unknown): { json: string; bytes: number } {
  const json = JSON.stringify(value);
  const bytes = Buffer.byteLength(json);
  if (!isSyncKey(key) || bytes > SYNC_LIMITS.rowBytes) throw new Error("Invalid sync log row.");
  return { json, bytes };
}

function logItems(
  rows: readonly SyncLogRow[],
  deletes: readonly string[],
  references: readonly SyncLogReference[] = [],
): LogItem[] {
  const items: LogItem[] = references.map((reference) => ({
    reference,
    ...logValue(reference.key, reference.value),
  }));
  for (const row of rows) items.push({ row, ...logValue(row.key, row.value) });
  for (const key of deletes) items.push({ delete: key });
  return items;
}

function logItemBytes(item: LogItem): number {
  if ("delete" in item) return item.delete.length + 3;
  if ("reference" in item) return item.bytes + item.reference.key.length + 64;
  return item.bytes + item.row.key.length + item.row.order.length + 64;
}

interface LogGroup {
  readonly rows: SyncLogRow[];
  readonly rowsText: string;
  readonly deletes: string[];
  readonly references: SyncLogReference[] | undefined;
  readonly referencesText: string;
}

function logGroup(items: readonly LogItem[]): LogGroup {
  const rows: SyncLogRow[] = [];
  const rowTexts: string[] = [];
  const deletes: string[] = [];
  const references: SyncLogReference[] = [];
  const referenceTexts: string[] = [];
  for (const item of items) {
    if ("delete" in item) deletes.push(item.delete);
    else if ("reference" in item) {
      references.push(item.reference);
      referenceTexts.push(`{"key":${JSON.stringify(item.reference.key)},"value":${item.json}}`);
    } else {
      rows.push(item.row);
      rowTexts.push(
        `{"key":${JSON.stringify(item.row.key)},"order":${JSON.stringify(item.row.order)},"value":${item.json}}`,
      );
    }
  }
  return {
    rows,
    rowsText: `[${rowTexts.join(",")}]`,
    deletes,
    references: references.length ? references : undefined,
    referencesText: references.length ? `,"references":[${referenceTexts.join(",")}]` : "",
  };
}

function logChunks(
  log: string,
  rows: readonly SyncLogRow[],
  deletes: readonly string[],
  cursor: string,
  reset: boolean,
  olderCursor: string | null,
  references?: readonly SyncLogReference[],
  meta: LogMeta | null = null,
): Outgoing[] {
  const groups = chunked(
    logItems(rows, deletes, references),
    logItemBytes,
    meta ? meta.bytes + LOG_META_OVERHEAD_BYTES : 0,
  );
  const head = `{"type":"sync-log-changes","log":${JSON.stringify(log)},"rows":`;
  const cursorJson = JSON.stringify(cursor);
  const olderJson = JSON.stringify(olderCursor);
  return groups.map((items, index) => {
    const group = logGroup(items);
    const first = index === 0 && reset;
    const synced = index === groups.length - 1;
    const chunkMeta = synced ? meta : null;
    return {
      message: {
        type: "sync-log-changes",
        log,
        rows: group.rows,
        deletes: group.deletes,
        cursor,
        reset: first,
        olderCursor,
        synced,
        ...(group.references ? { references: group.references } : {}),
        ...(chunkMeta ? { meta: chunkMeta.value } : {}),
      },
      text: `${head}${group.rowsText},"deletes":${JSON.stringify(group.deletes)},"cursor":${cursorJson},"reset":${first},"olderCursor":${olderJson},"synced":${synced}${group.referencesText}${chunkMeta ? `,"meta":${chunkMeta.json}` : ""}}`,
    };
  });
}

const LOG_META_OVERHEAD_BYTES = 16;

function logMeta(value: unknown): LogMeta | null {
  if (value === undefined) return null;
  if (!isDynamicRecord(value)) throw new Error("Sync log meta is not a record.");
  const json = JSON.stringify(value);
  const bytes = Buffer.byteLength(json);
  if (bytes > SYNC_LIMITS.metaBytes) throw new Error("Sync log meta is too large.");
  return { value, version: syncVersion(json), bytes, json };
}

function pageChunks(log: string, id: string, page: SyncLogPage): Outgoing[] {
  const groups = chunked(logItems(page.rows, [], page.references), logItemBytes);
  const head = `{"type":"sync-log-page","log":${JSON.stringify(log)},"id":${JSON.stringify(id)},"rows":`;
  const olderJson = JSON.stringify(page.olderCursor);
  return groups.map((items, index) => {
    const group = logGroup(items);
    const done = index === groups.length - 1;
    return {
      message: {
        type: "sync-log-page",
        log,
        id,
        rows: group.rows,
        olderCursor: page.olderCursor,
        done,
        ...(group.references ? { references: group.references } : {}),
      },
      text: `${head}${group.rowsText},"olderCursor":${olderJson},"done":${done}${group.referencesText}}`,
    };
  });
}
