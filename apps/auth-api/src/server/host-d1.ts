import { AsyncLocalStorage } from "node:async_hooks";
import { Effect } from "effect";
import { tickD1Split } from "./d1-split-copy";
import { d1SplitMain, d1SplitMode, positiveSetting } from "./d1-split-mode";
import { d1SplitSettledReads } from "./d1-split-reads";
import { HOST_D1, hostD1QueryTables } from "./host-d1-tables";
import { d1Source, primaryD1, withD1FailureObserver } from "./observed-d1";
import { truthAddBackHostD1Mode } from "./truth-add-back-cuts";
import type { WorkerBindings } from "./types";

export type HostD1Mode = "off" | "shadow" | "compare" | "read" | "write";

export type HostD1Truth = "main" | "host";

export type HostD1ModeBindings = Partial<
  Pick<
    WorkerBindings,
    "HOST_DB" | "HOST_D1_MODE" | "HOST_D1_COMPARE_SAMPLE" | "TRUTH_ADD_BACK_CUTS" | "CF_VERSION_METADATA"
  >
>;

export type HostD1TruthBindings = Partial<Pick<WorkerBindings, "DB">> & HostD1ModeBindings;

export type HostD1CopyBindings = Pick<WorkerBindings, "DB"> &
  HostD1ModeBindings &
  Partial<Pick<WorkerBindings, "HOST_D1_BACKFILL_ROWS">>;

const DEFAULT_BACKFILL_ROWS = 2000;
const TRUTH_TTL_MS = 2_000;
const SETTLED_TRUTH_TTL_MS = 60_000;
const POP_CACHE_NAME = "host-d1-truth";
const POP_CACHE_ORIGIN = "https://openbot.run";
const POP_CACHE_PATH = "/__openbot/host-d1-truth/v1/";
export const HOST_D1_MOVED_TRIES = 8;
const MOVED_BASE_DELAY_MS = 100;
const MOVED_MAX_DELAY_MS = 2_000;
const CAUSE_DEPTH = 4;
const MOVED_ERROR = `${HOST_D1.prefix}_d1_moved`;

interface CachedTruth {
  readonly truth: HostD1Truth;
  readonly at: number;
  readonly ttl: number;
}

interface StateRow {
  readonly truth: string;
  readonly closed: number;
  readonly reverse: number;
  readonly hold: string | null;
  readonly updated_at: number;
  readonly synced_at: number | null;
}

interface HostD1TruthScope {
  readonly split: D1Database;
  readonly truth: HostD1Truth;
  moved: boolean;
}

const truthCache = new WeakMap<D1Database, CachedTruth>();
const truthGeneration = new WeakMap<D1Database, number>();
const sharedTruthCache = new Map<string, CachedTruth>();
let sharedTruthGeneration = 0;
const truthScope = new AsyncLocalStorage<HostD1TruthScope>();

function sharedTruthKey(bindings: HostD1ModeBindings, mode: "read" | "write"): string | null {
  const version = bindings.CF_VERSION_METADATA?.id?.trim();
  return version ? `${version}:${mode}` : null;
}

function popTruthRequest(sharedKey: string): Request {
  return new Request(`${POP_CACHE_ORIGIN}${POP_CACHE_PATH}${encodeURIComponent(sharedKey)}`);
}

function parseCachedTruth(value: unknown): CachedTruth | null {
  if (!value || typeof value !== "object") return null;
  if (!("truth" in value) || !("at" in value) || !("ttl" in value)) return null;
  const { truth, at, ttl } = value;
  if (truth !== "main" && truth !== "host") return null;
  if (typeof at !== "number" || !Number.isFinite(at)) return null;
  if (typeof ttl !== "number" || !Number.isFinite(ttl) || ttl <= 0 || ttl > SETTLED_TRUTH_TTL_MS) return null;
  return { truth, at, ttl };
}

async function openPopCache(): Promise<Cache | null> {
  if (typeof caches === "undefined") return null;
  try {
    return await caches.open(POP_CACHE_NAME);
  } catch {
    return null;
  }
}

async function readPopTruth(sharedKey: string): Promise<CachedTruth | null> {
  const cache = await openPopCache();
  if (!cache) return null;
  try {
    const response = await cache.match(popTruthRequest(sharedKey));
    if (!response) return null;
    const parsed = parseCachedTruth(await response.json());
    if (!parsed) return null;
    const age = Date.now() - parsed.at;
    return age >= 0 && age < parsed.ttl ? parsed : null;
  } catch {
    return null;
  }
}

async function writePopTruth(sharedKey: string, entry: CachedTruth): Promise<void> {
  const cache = await openPopCache();
  if (!cache) return;
  const remainingMs = entry.ttl - Math.max(0, Date.now() - entry.at);
  if (remainingMs <= 0) return;
  const maxAge = Math.max(1, Math.ceil(remainingMs / 1000));
  try {
    await cache.put(
      popTruthRequest(sharedKey),
      new Response(JSON.stringify(entry), {
        headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${maxAge}` },
      }),
    );
  } catch {
    return;
  }
}

async function deletePopTruth(sharedKey: string): Promise<void> {
  const cache = await openPopCache();
  if (!cache) return;
  try {
    await cache.delete(popTruthRequest(sharedKey));
  } catch {
    return;
  }
}

export function forgetHostD1Truth(split: D1Database | undefined): void {
  if (!split) return;
  const key = d1Source(split);
  truthGeneration.set(key, (truthGeneration.get(key) ?? 0) + 1);
  truthCache.delete(key);
  sharedTruthGeneration += 1;
  sharedTruthCache.clear();
}

function isHostD1Moved(error: unknown): boolean {
  let current = error;
  for (let depth = 0; depth < CAUSE_DEPTH; depth += 1) {
    if (typeof current === "string") return current.includes(MOVED_ERROR);
    if (!(current instanceof Error)) return false;
    if (current.message.includes(MOVED_ERROR)) return true;
    current = current.cause;
  }
  return false;
}

function movedDelay(attempt: number): number {
  const ceiling = Math.min(MOVED_MAX_DELAY_MS, MOVED_BASE_DELAY_MS * 2 ** (attempt - 1));
  return ceiling / 2 + Math.random() * (ceiling / 2);
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function isSettledTruth(mode: HostD1Mode, row: StateRow | null): boolean {
  if (row === null || row.closed !== 0 || row.hold !== null) return false;
  if (mode === "write") {
    return (
      row.truth === HOST_D1.prefix && row.reverse === 1 && row.synced_at !== null && row.updated_at <= row.synced_at
    );
  }
  if (mode === "read") return row.truth === "main" && row.reverse === 0;
  return false;
}

async function mainOpen(main: D1Database | undefined): Promise<boolean> {
  if (!main) return false;
  try {
    const row = await d1Source(main)
      .prepare(`SELECT closed FROM ${HOST_D1.prefix}_d1_capture WHERE id = 1`)
      .first<{ closed: number }>();
    return row?.closed !== 1;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return /no such table/i.test(message);
  }
}

export async function resolveHostD1Truth(
  bindings: HostD1TruthBindings,
  options?: { readonly fresh?: boolean },
): Promise<HostD1Truth> {
  const mode = hostD1Mode(bindings);
  const split = bindings.HOST_DB;
  if (!split || (mode !== "read" && mode !== "write")) return "main";
  const key = d1Source(split);
  const sharedKey = sharedTruthKey(bindings, mode);
  const generation = sharedKey ? sharedTruthGeneration : (truthGeneration.get(key) ?? 0);
  const store = (entry: CachedTruth) => {
    if (sharedKey) {
      if (sharedTruthGeneration === generation) sharedTruthCache.set(sharedKey, entry);
      return;
    }
    if ((truthGeneration.get(key) ?? 0) === generation) truthCache.set(key, entry);
  };
  if (!options?.fresh) {
    const cached = sharedKey ? sharedTruthCache.get(sharedKey) : truthCache.get(key);
    if (cached && Date.now() - cached.at < cached.ttl) return cached.truth;
    if (sharedKey) {
      const pop = await readPopTruth(sharedKey);
      if (pop) {
        store(pop);
        return pop.truth;
      }
    }
  }
  try {
    const row = await key
      .prepare(
        `SELECT truth, closed, reverse, hold, updated_at, synced_at FROM ${HOST_D1.prefix}_d1_state WHERE id = 1`,
      )
      .first<StateRow>();
    const truth: HostD1Truth = row?.truth === HOST_D1.prefix ? "host" : "main";
    const ttl = isSettledTruth(mode, row) ? SETTLED_TRUTH_TTL_MS : TRUTH_TTL_MS;
    const entry: CachedTruth = { truth, at: Date.now(), ttl };
    store(entry);
    if (sharedKey && sharedTruthGeneration === generation) await writePopTruth(sharedKey, entry);
    return truth;
  } catch (error) {
    if (sharedKey) sharedTruthCache.delete(sharedKey);
    else truthCache.delete(key);
    if (mode !== "read" || !(await mainOpen(bindings.DB))) throw error;
    store({ truth: "main", at: Date.now(), ttl: TRUTH_TTL_MS });
    return "main";
  }
}

export interface WithHostD1TruthOptions<T> {
  readonly canRetry?: () => boolean;
  readonly onRetry?: (result: T | undefined) => void;
}

export async function withHostD1Truth<T>(
  bindings: HostD1TruthBindings,
  work: (attempt: number) => Promise<T>,
  options?: WithHostD1TruthOptions<T>,
): Promise<T> {
  const mode = hostD1Mode(bindings);
  const split = bindings.HOST_DB;
  if (!split || (mode !== "read" && mode !== "write")) return work(1);
  const key = d1Source(split);
  const sharedKey = sharedTruthKey(bindings, mode);
  for (let attempt = 1; ; attempt += 1) {
    const truth = await resolveHostD1Truth(bindings, attempt > 1 ? { fresh: true } : undefined);
    const scope: HostD1TruthScope = { split: key, truth, moved: false };
    const observe = (error: unknown) => {
      if (!isHostD1Moved(error)) return;
      scope.moved = true;
      forgetHostD1Truth(key);
    };
    try {
      const result = await truthScope.run(scope, () => withD1FailureObserver(observe, () => work(attempt)));
      if (scope.moved && sharedKey) {
        await deletePopTruth(sharedKey);
        forgetHostD1Truth(key);
      }
      if (!scope.moved || attempt >= HOST_D1_MOVED_TRIES || (options?.canRetry && !options.canRetry())) {
        return result;
      }
      options?.onRetry?.(result);
      await wait(movedDelay(attempt));
    } catch (error) {
      observe(error);
      if (scope.moved && sharedKey) {
        await deletePopTruth(sharedKey);
        forgetHostD1Truth(key);
      }
      if (!scope.moved || attempt >= HOST_D1_MOVED_TRIES || (options?.canRetry && !options.canRetry())) {
        throw error;
      }
      options?.onRetry?.(undefined);
      await wait(movedDelay(attempt));
    }
  }
}

export function hostD1(bindings: Pick<WorkerBindings, "DB">): D1Database {
  return bindings.DB;
}

export function hostD1DisplayReads(bindings: Pick<WorkerBindings, "DB"> & HostD1ModeBindings): D1Database {
  const truth = hostD1WriteTruth(bindings);
  if (truth) return truth;
  const split = bindings.HOST_DB;
  if (!split || hostD1Mode(bindings) !== "read") return bindings.DB;
  return d1SplitSettledReads(HOST_D1, split, bindings.DB);
}

function hostD1Setting(bindings: HostD1ModeBindings): string | undefined {
  const own = bindings.HOST_D1_MODE?.trim();
  if (own) return own;
  return truthAddBackHostD1Mode(bindings) ?? undefined;
}

export function hostD1Mode(bindings: HostD1ModeBindings): HostD1Mode {
  return d1SplitMode(bindings.HOST_DB, hostD1Setting(bindings));
}

export function hostD1WriteTruth(bindings: HostD1ModeBindings): D1Database | null {
  const split = bindings.HOST_DB;
  if (!split) return null;
  const mode = hostD1Mode(bindings);
  if (mode !== "read" && mode !== "write") return null;
  const key = d1Source(split);
  const scoped = truthScope.getStore();
  if (scoped && scoped.split === key) return scoped.truth === "host" ? primaryD1(split) : null;
  const sharedKey = sharedTruthKey(bindings, mode);
  const cached = sharedKey ? sharedTruthCache.get(sharedKey) : truthCache.get(key);
  if (cached && Date.now() - cached.at < cached.ttl) return cached.truth === "host" ? primaryD1(split) : null;
  return mode === "write" ? primaryD1(split) : null;
}

export function hostD1Rows(bindings: Pick<WorkerBindings, "DB"> & HostD1ModeBindings): D1Database {
  return hostD1WriteTruth(bindings) ?? hostD1(bindings);
}

interface SampledMain {
  readonly split: D1Database;
  readonly sample: string | undefined;
  readonly database: D1Database;
}

const sampledMains = new WeakMap<D1Database, SampledMain>();

export function hostD1Main(bindings: Pick<WorkerBindings, "DB"> & HostD1ModeBindings): D1Database {
  const split = bindings.HOST_DB;
  const mode = hostD1Mode(bindings);
  if ((mode !== "compare" && mode !== "read") || !split) return bindings.DB;
  const sample = bindings.HOST_D1_COMPARE_SAMPLE;
  const known = sampledMains.get(bindings.DB);
  if (known && known.split === split && known.sample === sample) return known.database;
  const database = d1SplitMain(HOST_D1.prefix, hostD1QueryTables, mode, bindings.DB, split, sample);
  sampledMains.set(bindings.DB, { split, sample, database });
  return database;
}

export const tickHostD1 = Effect.fn("HostD1.tick")(function* (bindings: HostD1CopyBindings, now: number) {
  const mode = hostD1Mode(bindings);
  const clearShared = () => {
    const sharedKey = mode === "read" || mode === "write" ? sharedTruthKey(bindings, mode) : null;
    const clearMemory = Effect.sync(() => {
      forgetHostD1Truth(bindings.HOST_DB);
    });
    if (!sharedKey) return clearMemory;
    return clearMemory.pipe(
      Effect.andThen(Effect.promise(() => deletePopTruth(sharedKey))),
      Effect.andThen(clearMemory),
    );
  };
  return yield* tickD1Split(
    HOST_D1,
    {
      main: bindings.DB,
      split: bindings.HOST_DB,
      mode,
      backfillRows: positiveSetting(bindings.HOST_D1_BACKFILL_ROWS, DEFAULT_BACKFILL_ROWS),
    },
    now,
  ).pipe(
    Effect.tap((result) => (result?.step === "cutover" || result?.step === "rollback" ? clearShared() : Effect.void)),
    Effect.tapError(() => clearShared()),
  );
});
