import { Effect } from "effect";
import { sha256 } from "./crypto";

const CACHE_ORIGIN = "https://openbot.run";
const DEFAULT_TTL_S = 30;
const MAX_TTL_S = 60;

export type TruthAnswerKey =
  | `session:${string}`
  | `user:${string}`
  | `host:${string}`
  | `credential:${string}`
  | `hostsession:${string}`;

export interface TruthLocalCacheBindings {
  readonly TRUTH_LOCAL_CACHE?: string | undefined;
  readonly TRUTH_LOCAL_CACHE_TTL_S?: string | undefined;
}

interface StoredAnswer<T> {
  readonly value: T;
  readonly cachedAt: number;
  readonly cachedUntil: number;
}

interface StoredPurge {
  readonly purgedAt: number;
  readonly cachedUntil: number;
}

type PurgedBy<K extends string, T> = readonly K[] | ((value: T) => readonly K[]);

export interface LocalAnswerCache<K extends string> {
  lookup<T>(key: K, now: number, purgedBy?: PurgedBy<K, T>): Effect.Effect<T | null>;
  store<T>(key: K, value: T, cachedAt: number): Effect.Effect<void>;
  replace<T>(key: K, value: T, now: number): Effect.Effect<void>;
  purge(keys: readonly K[], now: number): Effect.Effect<void>;
}

export type TruthLocalCache = LocalAnswerCache<TruthAnswerKey>;

export interface LocalAnswerCacheOptions {
  readonly mode: string | undefined;
  readonly ttl: string | undefined;
  readonly cacheName: string;
  readonly namespace: string;
  readonly purgeSettleS?: number;
}

function ttlSeconds(value: string | undefined): number {
  const parsed = Number.parseInt(value?.trim() ?? "", 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? Math.min(parsed, MAX_TTL_S) : DEFAULT_TTL_S;
}

function cacheResponse(value: unknown, maxAgeS: number): Response {
  return new Response(JSON.stringify(value), {
    headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${maxAgeS}` },
  });
}

function purgedSince(purge: StoredPurge | null, cachedAt: number, now: number): boolean {
  return purge !== null && now < purge.cachedUntil && purge.purgedAt >= cachedAt;
}

export function localAnswerCache<K extends string>(options: LocalAnswerCacheOptions): LocalAnswerCache<K> | null {
  if (options.mode?.trim() !== "on" || typeof caches === "undefined") return null;
  const ttl = ttlSeconds(options.ttl);
  const ttlMs = ttl * 1000;
  const purgeSettleS = options.purgeSettleS ?? 0;
  const purgeSettleMs = purgeSettleS * 1000;
  const entryPath = `/__openbot/${options.namespace}/v1/`;
  const digestPrefix = `openbot-${options.namespace}:v1:`;

  const openCache = Effect.fn("LocalAnswerCache.open")(function* () {
    return yield* Effect.tryPromise(() => caches.open(options.cacheName)).pipe(Effect.orElseSucceed(() => null));
  });

  const entryRequest = Effect.fn("LocalAnswerCache.entryRequest")(function* (kind: "answer" | "purge", key: K) {
    const digest = yield* sha256(`${digestPrefix}${kind}:${key}`);
    return new Request(`${CACHE_ORIGIN}${entryPath}${kind}/${digest}`);
  });

  const readStored = <T>(kind: "answer" | "purge", key: K): Effect.Effect<T | null> =>
    Effect.gen(function* () {
      const cache = yield* openCache();
      if (!cache) return null;
      const request = yield* entryRequest(kind, key);
      const response = yield* Effect.tryPromise(() => cache.match(request));
      if (!response) return null;
      return yield* Effect.tryPromise(() => response.json<T>());
    }).pipe(Effect.orElseSucceed(() => null));

  const writeStored = (kind: "answer" | "purge", key: K, value: unknown, maxAgeS = ttl): Effect.Effect<void> =>
    Effect.gen(function* () {
      const cache = yield* openCache();
      if (!cache) return;
      const request = yield* entryRequest(kind, key);
      yield* Effect.tryPromise(() => cache.put(request, cacheResponse(value, maxAgeS)));
    }).pipe(Effect.orElseSucceed(() => undefined));

  const deleteStored = (key: K): Effect.Effect<void> =>
    Effect.gen(function* () {
      const cache = yield* openCache();
      if (!cache) return;
      const request = yield* entryRequest("answer", key);
      yield* Effect.tryPromise(() => cache.delete(request));
    }).pipe(Effect.orElseSucceed(() => undefined));

  const readPurges = (keys: readonly K[]) =>
    Effect.forEach(keys, (purgeKey) => readStored<StoredPurge>("purge", purgeKey), { concurrency: "unbounded" });

  const liveValue = <T>(entry: StoredAnswer<T> | null, purges: readonly (StoredPurge | null)[], now: number) => {
    if (!entry || now >= entry.cachedUntil || now < entry.cachedAt) return null;
    return purges.some((purge) => purgedSince(purge, entry.cachedAt, now)) ? null : entry.value;
  };

  const writePurge = (key: K, purgedAt: number, now: number, settleS = 0) =>
    writeStored(
      "purge",
      key,
      { purgedAt, cachedUntil: now + settleS * 1000 + ttlMs } satisfies StoredPurge,
      ttl + settleS,
    );

  return {
    lookup: <T>(key: K, now: number, purgedBy: PurgedBy<K, T> = []) =>
      typeof purgedBy === "function"
        ? readStored<StoredAnswer<T>>("answer", key).pipe(
            Effect.flatMap((entry) =>
              entry
                ? readPurges([key, ...purgedBy(entry.value)]).pipe(
                    Effect.map((purges) => liveValue(entry, purges, now)),
                  )
                : Effect.succeed(null),
            ),
          )
        : Effect.all([readStored<StoredAnswer<T>>("answer", key), readPurges([key, ...purgedBy])], {
            concurrency: "unbounded",
          }).pipe(Effect.map(([entry, purges]) => liveValue(entry, purges, now))),
    store: <T>(key: K, value: T, cachedAt: number) =>
      writeStored("answer", key, { value, cachedAt, cachedUntil: cachedAt + ttlMs } satisfies StoredAnswer<T>),
    replace: <T>(key: K, value: T, now: number) =>
      Effect.all(
        [
          writePurge(key, now - 1, now),
          writeStored("answer", key, { value, cachedAt: now, cachedUntil: now + ttlMs } satisfies StoredAnswer<T>),
        ],
        { concurrency: "unbounded", discard: true },
      ),
    purge: (keys, now) =>
      Effect.forEach(
        keys,
        (key) =>
          Effect.all([deleteStored(key), writePurge(key, now + purgeSettleMs, now, purgeSettleS)], {
            concurrency: "unbounded",
            discard: true,
          }),
        { concurrency: "unbounded", discard: true },
      ),
  };
}

export function truthLocalCache(bindings: TruthLocalCacheBindings): TruthLocalCache | null {
  return localAnswerCache<TruthAnswerKey>({
    mode: bindings.TRUTH_LOCAL_CACHE,
    ttl: bindings.TRUTH_LOCAL_CACHE_TTL_S,
    cacheName: "truth-answers",
    namespace: "truth-answer",
  });
}
