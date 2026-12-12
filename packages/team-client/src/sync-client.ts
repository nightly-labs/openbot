import type { SyncCollectionSpec, SyncLogSpec } from "@openbot/contracts/team-protocol/sync-collections";
import { CHANNEL_MESSAGES_SYNC_LOG } from "@openbot/contracts/team-protocol/sync-logs";
import {
  isSyncKey,
  isSyncVersion,
  SYNC_LIMITS,
  type SyncClientMessage,
  type SyncKeyVersion,
  type SyncServerMessage,
  syncName,
} from "@openbot/contracts/team-protocol/sync-v1";

export type SyncStatus = "idle" | "syncing" | "synced" | "stale" | "unavailable";

export interface SyncMutation<Entity, Result> {
  key: string;
  apply(current: Entity | undefined): Entity | undefined;
  run(): Promise<Result>;
}

export interface SyncLogEntry<Entity> {
  readonly key: string;
  readonly order: string;
  readonly entity: Entity;
}

export interface SyncCollectionEntry<Entity> {
  readonly key: string;
  readonly version: string;
  readonly entity: Entity;
}

export interface SyncLogCheckpoint<Entity> {
  readonly cursor: string;
  readonly olderCursor: string | null;
  readonly complete: boolean;
  readonly rows: readonly SyncLogEntry<Entity>[];
  readonly references: readonly (readonly [string, Entity])[];
}

export interface SyncCollectionOptions<Entity> {
  initial?: readonly SyncCollectionEntry<Entity>[];
}

export interface SyncLogMutation<Entity, Result> {
  key: string;
  apply(current: SyncLogEntry<Entity> | undefined): SyncLogEntry<Entity> | undefined;
  run(): Promise<Result>;
}

interface SyncHandle {
  readonly name: string;
  status(): SyncStatus;
  subscribe(listener: () => void): () => void;
}

export interface SyncCollection<Entity> extends SyncHandle {
  values(): readonly Entity[];
  get(key: string): Entity | undefined;
  entries(): readonly SyncCollectionEntry<Entity>[];
  mutate<Result>(mutation: SyncMutation<Entity, Result>): Promise<Result>;
}

export type SyncLogAbortReason = "timeout" | "aborted" | "reset" | "offline" | "closed";

export class SyncLogAbortError extends Error {
  readonly reason: SyncLogAbortReason;

  constructor(reason: SyncLogAbortReason) {
    super(`Sync log page request ended: ${reason}.`);
    this.name = "SyncLogAbortError";
    this.reason = reason;
  }
}

export interface SyncLogLoadOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

export interface SyncLogOptions<Entity = unknown, Meta = unknown> {
  limit?: number;
  maxRows?: number;
  decodeMeta?: (value: unknown) => Meta;
  initial?: SyncLogCheckpoint<Entity>;
}

export interface SyncLog<Entity, Meta = unknown> extends SyncHandle {
  rows(): readonly SyncLogEntry<Entity>[];
  meta(): Meta | undefined;
  get(key: string): SyncLogEntry<Entity> | undefined;
  hasOlder(): boolean;
  olderCursor(): string | null;
  resetVersion(): number;
  references(): ReadonlyMap<string, Entity>;
  loadOlder(limit?: number, options?: SyncLogLoadOptions): Promise<void>;
  checkpoint(): SyncLogCheckpoint<Entity> | null;
  mutate<Result>(mutation: SyncLogMutation<Entity, Result>): Promise<Result>;
}

export interface SyncClientOptions {
  send(message: SyncClientMessage): Promise<void>;
  barrierTimeoutMs?: number;
  pageTimeoutMs?: number;
  onError?(error: unknown): void;
}

export interface SyncClient {
  collection<Entity>(
    spec: SyncCollectionSpec<Entity>,
    param?: string | null,
    options?: SyncCollectionOptions<Entity>,
  ): SyncCollection<Entity>;
  log<Entity, Meta = unknown>(
    spec: SyncLogSpec<Entity>,
    param: string,
    options?: SyncLogOptions<Entity, Meta>,
  ): SyncLog<Entity, Meta>;
  has(name: string): boolean;
  release(name: string): void;
  receive(message: SyncServerMessage): void;
  resubscribe(): void;
  prepareResubscribe(): SyncClientMessage[];
  resumePrepared(accepted: boolean): boolean;
  pause(): void;
  barrier(): Promise<boolean>;
  dispose(): void;
}

interface Runtime {
  subscribe(): void;
  receive(message: SyncServerMessage): void;
  unavailable(): void;
  pause(): void;
  close(): void;
}

interface PendingBarrier {
  resolve(answered: boolean): void;
  timer: ReturnType<typeof setTimeout>;
}

interface PendingCollectionBatch<Entity> {
  readonly upserts: Map<string, { version: string; entity: Entity }>;
  readonly deletes: Set<string>;
}

interface PendingLogBatch<Entity, Meta> {
  readonly reset: boolean;
  readonly olderCursor: string | null;
  readonly rows: Map<string, SyncLogEntry<Entity>>;
  readonly deletes: Set<string>;
  readonly references: Map<string, Entity>;
  meta: { value: Meta } | null;
  cursor: string;
}

interface PendingPage<Entity> {
  readonly rows: SyncLogEntry<Entity>[];
  readonly references: (readonly [string, Entity])[];
  resolve(): void;
  reject(error: Error): void;
  cleanup(): void;
}

const DEFAULT_BARRIER_TIMEOUT_MS = 10_000;
const DEFERRED_SEND_LIMIT = 4_096;
const DEFAULT_LOG_LIMIT = 50;
let lastLogResetVersion = 0;

function compareEntries(left: SyncLogEntry<unknown>, right: SyncLogEntry<unknown>): number {
  if (left.order !== right.order) return left.order < right.order ? -1 : 1;
  return left.key < right.key ? -1 : left.key > right.key ? 1 : 0;
}

function boundedLimit(limit: number | undefined): number {
  return Math.max(1, Math.min(SYNC_LIMITS.logRows, Math.floor(limit ?? DEFAULT_LOG_LIMIT)));
}

function isBoundedText(value: unknown, limit: number): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= limit;
}

function seededCollection<Entity>(
  spec: SyncCollectionSpec<Entity>,
  initial: readonly SyncCollectionEntry<Entity>[] | undefined,
): Map<string, { version: string; entity: Entity }> {
  const base = new Map<string, { version: string; entity: Entity }>();
  if (!initial || initial.length > SYNC_LIMITS.haveEntries) return base;
  try {
    for (const entry of initial) {
      if (!isSyncKey(entry.key) || !isSyncVersion(entry.version) || base.has(entry.key)) return new Map();
      if (spec.key(entry.entity) !== entry.key) return new Map();
      base.set(entry.key, { version: entry.version, entity: entry.entity });
    }
  } catch {
    return new Map();
  }
  return base;
}

function isValidCheckpoint<Entity>(spec: SyncLogSpec<Entity>, initial: SyncLogCheckpoint<Entity>): boolean {
  if (!isBoundedText(initial.cursor, SYNC_LIMITS.cursor)) return false;
  if (initial.olderCursor !== null && !isBoundedText(initial.olderCursor, SYNC_LIMITS.cursor)) return false;
  if (typeof initial.complete !== "boolean" || initial.complete !== (initial.olderCursor === null)) return false;
  if (initial.rows.length > SYNC_LIMITS.haveEntries || initial.references.length > SYNC_LIMITS.haveEntries)
    return false;
  try {
    const keys = new Set<string>();
    for (const row of initial.rows) {
      if (!isSyncKey(row.key) || !isBoundedText(row.order, SYNC_LIMITS.order) || keys.has(row.key)) return false;
      if (spec.key(row.entity) !== row.key) return false;
      keys.add(row.key);
    }
    for (const [key, entity] of initial.references) if (!isSyncKey(key) || spec.key(entity) !== key) return false;
  } catch {
    return false;
  }
  return true;
}

function windowRows(limit: number, maxRows: number | undefined): number | null {
  if (maxRows === undefined || !Number.isFinite(maxRows)) return null;
  return Math.max(limit, Math.floor(maxRows));
}

class Listeners {
  readonly #listeners = new Set<() => void>();

  add(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  notify(): void {
    for (const listener of [...this.#listeners]) listener();
  }

  clear(): void {
    this.#listeners.clear();
  }
}

class Overlays<Value> {
  readonly #byKey = new Map<string, ((current: Value | undefined) => Value | undefined)[]>();

  keys(): Iterable<string> {
    return this.#byKey.keys();
  }

  isEmpty(): boolean {
    return this.#byKey.size === 0;
  }

  apply(key: string, value: Value | undefined): Value | undefined {
    let current = value;
    for (const overlay of this.#byKey.get(key) ?? []) current = overlay(current);
    return current;
  }

  add(key: string, overlay: (current: Value | undefined) => Value | undefined): () => void {
    this.#byKey.set(key, [...(this.#byKey.get(key) ?? []), overlay]);
    return () => {
      const kept = (this.#byKey.get(key) ?? []).filter((item) => item !== overlay);
      if (kept.length) this.#byKey.set(key, kept);
      else this.#byKey.delete(key);
    };
  }
}

export function createSyncClient(options: SyncClientOptions): SyncClient {
  const runtimes = new Map<string, Runtime>();
  const barriers = new Map<string, PendingBarrier>();
  const barrierTimeoutMs = options.barrierTimeoutMs ?? DEFAULT_BARRIER_TIMEOUT_MS;
  const pageTimeoutMs = options.pageTimeoutMs ?? DEFAULT_BARRIER_TIMEOUT_MS;
  let nextRequest = 0;
  let started = false;
  let disposed = false;
  let deferred: { initial: SyncClientMessage[]; later: SyncClientMessage[]; overflow: boolean } | null = null;

  function report(error: unknown): void {
    options.onError?.(error);
  }

  function requestId(prefix: string): string {
    nextRequest += 1;
    return `${prefix}${nextRequest.toString(36)}`;
  }

  function send(message: SyncClientMessage): Promise<void> {
    if (disposed) return Promise.resolve();
    if (deferred) {
      if (deferred.later.length < DEFERRED_SEND_LIMIT) deferred.later.push(message);
      else deferred.overflow = true;
      return Promise.resolve();
    }
    return options.send(message).catch((error: unknown) => {
      report(error);
      throw error;
    });
  }

  function sendQuietly(message: SyncClientMessage): void {
    void send(message).catch(() => undefined);
  }

  function settleBarrier(id: string, answered: boolean): void {
    const pending = barriers.get(id);
    if (!pending) return;
    barriers.delete(id);
    clearTimeout(pending.timer);
    pending.resolve(answered);
  }

  function barrier(): Promise<boolean> {
    if (disposed) return Promise.resolve(false);
    const id = requestId("b");
    return new Promise<boolean>((resolve) => {
      barriers.set(id, { resolve, timer: setTimeout(() => settleBarrier(id, false), barrierTimeoutMs) });
      send({ type: "sync-barrier", id }).catch(() => settleBarrier(id, false));
    });
  }

  async function withOverlay<Result>(
    status: () => SyncStatus,
    changed: () => void,
    add: () => () => void,
    run: () => Promise<Result>,
  ): Promise<Result> {
    const remove = add();
    changed();
    try {
      const result = await run();
      const current = status();
      if (current === "synced" || current === "syncing") await barrier();
      return result;
    } finally {
      remove();
      if (!disposed) changed();
    }
  }

  function createCollection<Entity>(
    spec: SyncCollectionSpec<Entity>,
    name: string,
    initial: readonly SyncCollectionEntry<Entity>[] | undefined,
  ): { runtime: Runtime; handle: SyncCollection<Entity> } {
    const base = seededCollection(spec, initial);
    const overlays = new Overlays<Entity>();
    const listeners = new Listeners();
    let status: SyncStatus = "idle";
    let broken = false;
    let pending: PendingCollectionBatch<Entity> | null = null;
    let snapshot: readonly Entity[] | null = null;

    function changed(): void {
      snapshot = null;
      listeners.notify();
    }

    function view(key: string): Entity | undefined {
      return overlays.apply(key, base.get(key)?.entity);
    }

    function viewList(): Entity[] {
      if (overlays.isEmpty()) return Array.from(base.values(), (entry) => entry.entity);
      const list: Entity[] = [];
      for (const key of new Set([...base.keys(), ...overlays.keys()])) {
        const entity = view(key);
        if (entity !== undefined) list.push(entity);
      }
      return list;
    }

    function values(): readonly Entity[] {
      if (snapshot) return snapshot;
      const list = viewList();
      if (spec.compare) list.sort(spec.compare);
      snapshot = list;
      return list;
    }

    function fail(error: unknown): void {
      report(error);
      broken = true;
      status = "unavailable";
      pending = null;
      base.clear();
      sendQuietly({ type: "sync-unsubscribe", collection: name });
      changed();
    }

    function commit(batch: PendingCollectionBatch<Entity>): void {
      for (const key of batch.deletes) base.delete(key);
      for (const [key, entry] of batch.upserts) base.set(key, entry);
      status = "synced";
      changed();
    }

    const handle: SyncCollection<Entity> = {
      name,
      status: () => status,
      values,
      get: view,
      entries: () => [...base].map(([key, entry]) => ({ key, version: entry.version, entity: entry.entity })),
      subscribe: (listener) => listeners.add(listener),
      mutate: (mutation) =>
        withOverlay(
          () => status,
          changed,
          () => overlays.add(mutation.key, (current) => mutation.apply(current)),
          () => mutation.run(),
        ),
    };

    const runtime: Runtime = {
      subscribe() {
        if (broken) return;
        pending = null;
        if (base.size > SYNC_LIMITS.haveEntries) base.clear();
        status = "syncing";
        const have: SyncKeyVersion[] = [...base].map(([key, entry]) => [key, entry.version] as const);
        const chunks: SyncKeyVersion[][] = [];
        for (let start = 0; start < have.length; start += SYNC_LIMITS.entriesPerChunk)
          chunks.push(have.slice(start, start + SYNC_LIMITS.entriesPerChunk));
        if (chunks.length === 0) chunks.push([]);
        chunks.forEach((chunk, index) => {
          sendQuietly({ type: "sync-subscribe", collection: name, have: chunk, more: index < chunks.length - 1 });
        });
        changed();
      },
      receive(message) {
        if (message.type !== "sync-changes" || status === "unavailable" || status === "idle" || status === "stale")
          return;
        const decoded: { key: string; version: string; entity: Entity }[] = [];
        try {
          for (const upsert of message.upserts) {
            const entity = spec.decode(upsert.value);
            if (spec.key(entity) !== upsert.key) throw new Error("Sync entity key does not match.");
            decoded.push({ key: upsert.key, version: upsert.version, entity });
          }
        } catch (error) {
          fail(error);
          return;
        }
        pending ??= { upserts: new Map(), deletes: new Set() };
        const batch = pending;
        for (const key of message.deletes) {
          batch.upserts.delete(key);
          batch.deletes.add(key);
        }
        for (const entry of decoded) {
          batch.deletes.delete(entry.key);
          batch.upserts.set(entry.key, { version: entry.version, entity: entry.entity });
        }
        if (batch.upserts.size + batch.deletes.size > SYNC_LIMITS.haveEntries) {
          fail(new Error("Sync change batch is too large."));
          return;
        }
        if (!message.synced) return;
        pending = null;
        commit(batch);
      },
      unavailable() {
        status = "unavailable";
        pending = null;
        base.clear();
        changed();
      },
      pause() {
        pending = null;
        if (status !== "synced" && status !== "syncing") return;
        status = "stale";
        changed();
      },
      close() {
        status = "idle";
        pending = null;
        listeners.clear();
      },
    };
    return { runtime, handle };
  }

  function createLog<Entity, Meta>(
    spec: SyncLogSpec<Entity>,
    name: string,
    limit: number,
    maxRows: number | null,
    decodeMeta: ((value: unknown) => Meta) | undefined,
    initial: SyncLogCheckpoint<Entity> | undefined,
  ): { runtime: Runtime; handle: SyncLog<Entity, Meta> } {
    let base = new Map<string, SyncLogEntry<Entity>>();
    let references = new Map<string, Entity>();
    const overlays = new Overlays<SyncLogEntry<Entity>>();
    const listeners = new Listeners();
    const pages = new Map<string, PendingPage<Entity>>();
    let status: SyncStatus = "idle";
    let broken = false;
    let cursor: string | null = null;
    let meta: Meta | undefined;
    let olderCursor: string | null = null;
    let resetVersion = 0;
    let complete = false;
    let awaitingReset = false;
    let hasLoadedOlder = false;
    let rewindowing = false;
    let pending: PendingLogBatch<Entity, Meta> | null = null;
    let loading: Promise<void> | null = null;
    let snapshot: readonly SyncLogEntry<Entity>[] | null = null;
    let referenceSnapshot: ReadonlyMap<string, Entity> | null = null;
    if (initial && isValidCheckpoint(spec, initial)) {
      for (const row of initial.rows) base.set(row.key, { key: row.key, order: row.order, entity: row.entity });
      for (const [key, entity] of initial.references) references.set(key, entity);
      cursor = initial.cursor;
      olderCursor = initial.olderCursor;
      complete = initial.complete;
    }

    function changed(): void {
      snapshot = null;
      referenceSnapshot = null;
      listeners.notify();
    }

    function checkpoint(): SyncLogCheckpoint<Entity> | null {
      if (status !== "synced" || cursor === null) return null;
      return { cursor, olderCursor, complete, rows: [...base.values()], references: [...references] };
    }

    function referenceView(): ReadonlyMap<string, Entity> {
      referenceSnapshot ??= new Map(references);
      return referenceSnapshot;
    }

    function view(key: string): SyncLogEntry<Entity> | undefined {
      return overlays.apply(key, base.get(key));
    }

    function viewList(): SyncLogEntry<Entity>[] {
      if (overlays.isEmpty()) return [...base.values()];
      const list: SyncLogEntry<Entity>[] = [];
      for (const key of new Set([...base.keys(), ...overlays.keys()])) {
        const entry = view(key);
        if (entry !== undefined) list.push(entry);
      }
      return list;
    }

    function rows(): readonly SyncLogEntry<Entity>[] {
      if (snapshot) return snapshot;
      const list = viewList();
      list.sort(compareEntries);
      snapshot = list;
      return list;
    }

    function oldestOrder(): string | null {
      let oldest: string | null = null;
      for (const entry of base.values()) if (oldest === null || entry.order < oldest) oldest = entry.order;
      return oldest;
    }

    function decodeRows(list: readonly { key: string; order: string; value: unknown }[]): SyncLogEntry<Entity>[] {
      return list.map((row) => {
        const entity = spec.decode(row.value);
        if (spec.key(entity) !== row.key) throw new Error("Sync entity key does not match.");
        return { key: row.key, order: row.order, entity };
      });
    }

    function decodeReferences(list: readonly { key: string; value: unknown }[] = []): (readonly [string, Entity])[] {
      return list.map((reference) => {
        const entity = spec.decode(reference.value);
        if (spec.key(entity) !== reference.key) throw new Error("Sync entity key does not match.");
        return [reference.key, entity];
      });
    }

    function settlePage(id: string, error: SyncLogAbortError | null): void {
      const page = pages.get(id);
      if (!page) return;
      pages.delete(id);
      page.cleanup();
      if (error) page.reject(error);
      else page.resolve();
    }

    function dropPages(reason: SyncLogAbortReason): void {
      for (const id of [...pages.keys()]) settlePage(id, new SyncLogAbortError(reason));
      loading = null;
    }

    function discardBatch(): void {
      pending = null;
      rewindowing = false;
    }

    function fail(error: unknown): void {
      report(error);
      broken = true;
      status = "unavailable";
      discardBatch();
      base.clear();
      references.clear();
      resetVersion = ++lastLogResetVersion;
      cursor = null;
      meta = undefined;
      dropPages("closed");
      sendQuietly({ type: "sync-unsubscribe", collection: name });
      changed();
    }

    function startLoad(
      id: string,
      before: string,
      pageLimit: number | undefined,
      options: SyncLogLoadOptions,
    ): Promise<void> {
      return new Promise<void>((resolve, reject) => {
        const signal = options.signal;
        const onAbort = () => settlePage(id, new SyncLogAbortError("aborted"));
        const timer = setTimeout(
          () => settlePage(id, new SyncLogAbortError("timeout")),
          options.timeoutMs ?? pageTimeoutMs,
        );
        signal?.addEventListener("abort", onAbort, { once: true });
        const cleanup = () => {
          clearTimeout(timer);
          signal?.removeEventListener("abort", onAbort);
        };
        pages.set(id, { rows: [], references: [], resolve, reject, cleanup });
        send({ type: "sync-log-older", log: name, id, before, limit: boundedLimit(pageLimit ?? limit) }).catch(
          (error: unknown) => {
            if (!pages.has(id)) return;
            pages.delete(id);
            cleanup();
            reject(error instanceof Error ? error : new Error("Sync request failed."));
          },
        );
      });
    }

    function loadOlder(pageLimit?: number, options: SyncLogLoadOptions = {}): Promise<void> {
      if (loading) return loading;
      if (olderCursor === null || complete) return Promise.resolve();
      if (status !== "synced") return Promise.reject(new SyncLogAbortError("offline"));
      if (options.signal?.aborted) return Promise.reject(new SyncLogAbortError("aborted"));
      const request = startLoad(requestId("p"), olderCursor, pageLimit, options).finally(() => {
        if (loading === request) loading = null;
      });
      loading = request;
      void request.catch(() => undefined);
      return request;
    }

    function receivePage(message: Extract<SyncServerMessage, { type: "sync-log-page" }>): void {
      const page = pages.get(message.id);
      if (!page) return;
      try {
        page.rows.push(...decodeRows(message.rows));
        page.references.push(...decodeReferences(message.references));
      } catch (error) {
        fail(error);
        return;
      }
      if (!message.done) return;
      for (const entry of page.rows) {
        if (base.has(entry.key)) continue;
        base.set(entry.key, entry);
        hasLoadedOlder = true;
      }
      for (const [key, entity] of page.references) references.set(key, entity);
      olderCursor = message.olderCursor;
      complete = message.olderCursor === null;
      settlePage(message.id, null);
      changed();
    }

    function addToBatch(
      batch: PendingLogBatch<Entity, Meta>,
      message: Extract<SyncServerMessage, { type: "sync-log-changes" }>,
      decoded: readonly SyncLogEntry<Entity>[],
      decodedReferences: readonly (readonly [string, Entity])[],
      decodedMeta: { value: Meta } | null,
    ): void {
      for (const key of message.deletes) {
        batch.rows.delete(key);
        batch.references.delete(key);
        batch.deletes.add(key);
      }
      for (const entry of decoded) {
        batch.rows.set(entry.key, entry);
        if (batch.references.has(entry.key)) batch.references.set(entry.key, entry.entity);
      }
      for (const [key, entity] of decodedReferences) batch.references.set(key, entity);
      if (decodedMeta) batch.meta = decodedMeta;
      batch.cursor = message.cursor;
    }

    const invalidateOnResetStart = spec.name === CHANNEL_MESSAGES_SYNC_LOG.name;

    function commitReset(batch: PendingLogBatch<Entity, Meta>): void {
      if (!invalidateOnResetStart) {
        resetVersion = ++lastLogResetVersion;
        dropPages("reset");
      }
      base = new Map(batch.rows);
      references = new Map(batch.references);
      meta = batch.meta ? batch.meta.value : undefined;
      olderCursor = batch.olderCursor;
      complete = batch.olderCursor === null;
      hasLoadedOlder = false;
      rewindowing = false;
    }

    function commitDiff(batch: PendingLogBatch<Entity, Meta>): void {
      for (const key of batch.deletes) {
        base.delete(key);
        references.delete(key);
      }
      const oldest = complete ? null : oldestOrder();
      for (const entry of batch.rows.values()) {
        if (references.has(entry.key)) references.set(entry.key, entry.entity);
        if (oldest === null || base.has(entry.key) || entry.order >= oldest) base.set(entry.key, entry);
      }
      for (const [key, entity] of batch.references) references.set(key, entity);
      if (batch.meta) meta = batch.meta.value;
    }

    function rewindowIfLong(): void {
      if (maxRows === null || base.size <= maxRows || hasLoadedOlder || loading || rewindowing) return;
      rewindowing = true;
      send({ type: "sync-log-subscribe", log: name, after: null, limit }).catch(() => {
        rewindowing = false;
      });
    }

    function receiveChanges(message: Extract<SyncServerMessage, { type: "sync-log-changes" }>): void {
      if (pending === null && awaitingReset && !message.reset) return;
      if (pending !== null && message.reset) {
        fail(new Error("Sync log reset is not the first chunk of a batch."));
        return;
      }
      let decoded: SyncLogEntry<Entity>[];
      let decodedReferences: (readonly [string, Entity])[];
      let decodedMeta: { value: Meta } | null = null;
      try {
        decoded = decodeRows(message.rows);
        decodedReferences = decodeReferences(message.references);
        if (decodeMeta && message.meta !== undefined) decodedMeta = { value: decodeMeta(message.meta) };
      } catch (error) {
        fail(error);
        return;
      }
      awaitingReset = false;
      pending ??= {
        reset: message.reset,
        olderCursor: message.olderCursor,
        rows: new Map(),
        deletes: new Set(),
        references: new Map(),
        meta: null,
        cursor: message.cursor,
      };
      const batch = pending;
      addToBatch(batch, message, decoded, decodedReferences, decodedMeta);
      if (batch.rows.size + batch.deletes.size + batch.references.size > SYNC_LIMITS.haveEntries) {
        fail(new Error("Sync log change batch is too large."));
        return;
      }
      if (message.reset && invalidateOnResetStart) {
        resetVersion = ++lastLogResetVersion;
        status = "syncing";
        cursor = null;
        base.clear();
        references.clear();
        meta = undefined;
        olderCursor = null;
        dropPages("reset");
        if (!message.synced) changed();
      }
      if (!message.synced) return;
      pending = null;
      if (batch.reset) commitReset(batch);
      else commitDiff(batch);
      cursor = batch.cursor;
      status = "synced";
      changed();
      if (!batch.reset) rewindowIfLong();
    }

    const handle: SyncLog<Entity, Meta> = {
      name,
      status: () => status,
      rows,
      meta: () => meta,
      get: view,
      hasOlder: () => status === "synced" && olderCursor !== null && !complete,
      olderCursor: () => olderCursor,
      resetVersion: () => resetVersion,
      references: referenceView,
      loadOlder,
      checkpoint,
      subscribe: (listener) => listeners.add(listener),
      mutate: (mutation) =>
        withOverlay(
          () => status,
          changed,
          () => overlays.add(mutation.key, (current) => mutation.apply(current)),
          () => mutation.run(),
        ),
    };

    const runtime: Runtime = {
      subscribe() {
        if (broken) return;
        discardBatch();
        status = "syncing";
        awaitingReset = cursor === null;
        dropPages("offline");
        sendQuietly({ type: "sync-log-subscribe", log: name, after: cursor, limit });
        changed();
      },
      receive(message) {
        if (status === "unavailable" || status === "idle" || status === "stale") return;
        if (message.type === "sync-log-page") receivePage(message);
        else if (message.type === "sync-log-changes") receiveChanges(message);
      },
      unavailable() {
        status = "unavailable";
        discardBatch();
        base.clear();
        references.clear();
        resetVersion = ++lastLogResetVersion;
        cursor = null;
        meta = undefined;
        dropPages("offline");
        changed();
      },
      pause() {
        discardBatch();
        if (status !== "synced" && status !== "syncing") return;
        status = "stale";
        dropPages("offline");
        changed();
      },
      close() {
        status = "idle";
        discardBatch();
        dropPages("closed");
        listeners.clear();
      },
    };
    return { runtime, handle };
  }

  function subscribeAll(): void {
    if (disposed) return;
    started = true;
    for (const runtime of runtimes.values()) runtime.subscribe();
    for (const id of barriers.keys()) sendQuietly({ type: "sync-barrier", id });
  }

  function register<Handle extends SyncHandle>(created: { runtime: Runtime; handle: Handle }): Handle {
    if (runtimes.has(created.handle.name)) throw new Error("A sync handle with this name already exists.");
    runtimes.set(created.handle.name, created.runtime);
    if (started && !disposed) created.runtime.subscribe();
    return created.handle;
  }

  return {
    collection<Entity>(
      spec: SyncCollectionSpec<Entity>,
      param?: string | null,
      collectionOptions?: SyncCollectionOptions<Entity>,
    ): SyncCollection<Entity> {
      return register(createCollection(spec, syncName(spec.name, param), collectionOptions?.initial));
    },
    log<Entity, Meta = unknown>(
      spec: SyncLogSpec<Entity>,
      param: string,
      logOptions?: SyncLogOptions<Entity, Meta>,
    ): SyncLog<Entity, Meta> {
      const limit = boundedLimit(logOptions?.limit);
      return register(
        createLog(
          spec,
          syncName(spec.name, param),
          limit,
          windowRows(limit, logOptions?.maxRows),
          logOptions?.decodeMeta,
          logOptions?.initial,
        ),
      );
    },
    has: (name) => runtimes.has(name),
    release(name: string): void {
      const runtime = runtimes.get(name);
      if (!runtime) return;
      runtimes.delete(name);
      runtime.close();
      if (started) sendQuietly({ type: "sync-unsubscribe", collection: name });
    },
    receive(message: SyncServerMessage): void {
      if (disposed) return;
      switch (message.type) {
        case "sync-barrier":
          settleBarrier(message.id, true);
          return;
        case "sync-unavailable":
          runtimes.get(message.collection)?.unavailable();
          return;
        case "sync-changes":
          runtimes.get(message.collection)?.receive(message);
          return;
        case "sync-log-changes":
        case "sync-log-page":
          runtimes.get(message.log)?.receive(message);
          return;
      }
    },
    resubscribe(): void {
      deferred = null;
      subscribeAll();
    },
    prepareResubscribe(): SyncClientMessage[] {
      if (disposed) return [];
      deferred = { initial: [], later: [], overflow: false };
      subscribeAll();
      if (deferred.overflow) {
        deferred = null;
        return [];
      }
      deferred = { initial: deferred.later, later: [], overflow: false };
      return [...deferred.initial];
    },
    resumePrepared(accepted: boolean): boolean {
      const prepared = deferred;
      if (!prepared || disposed) return false;
      deferred = null;
      if (prepared.overflow) {
        subscribeAll();
        return true;
      }
      for (const message of accepted ? prepared.later : [...prepared.initial, ...prepared.later]) sendQuietly(message);
      return true;
    },
    pause(): void {
      deferred = null;
      for (const runtime of runtimes.values()) runtime.pause();
    },
    barrier,
    dispose(): void {
      if (disposed) return;
      deferred = null;
      disposed = true;
      for (const id of [...barriers.keys()]) settleBarrier(id, false);
      for (const runtime of runtimes.values()) runtime.close();
    },
  };
}
