import { Effect } from "effect";
import { type LocalAnswerCache, localAnswerCache } from "./truth-local-cache";

type MarketplaceCatalog = "skills" | "agents";

type MarketplaceCacheKey = `${MarketplaceCatalog}:${string}`;

interface MarketplaceCacheBindings {
  readonly CATALOG_CACHE?: string | undefined;
}

type MarketplaceCache = LocalAnswerCache<MarketplaceCacheKey> | null;

const CATALOG_TTL_S = "60";
const CATALOG_REPLICA_LAG_MARGIN_S = 30;

export function marketplaceCache(bindings: MarketplaceCacheBindings): MarketplaceCache {
  return localAnswerCache<MarketplaceCacheKey>({
    mode: bindings.CATALOG_CACHE,
    ttl: CATALOG_TTL_S,
    cacheName: "marketplace-catalog",
    namespace: "marketplace-catalog",
    purgeSettleS: CATALOG_REPLICA_LAG_MARGIN_S,
  });
}

interface CatalogListRequest {
  readonly query?: string | undefined;
  readonly category?: string | undefined;
  readonly featured?: boolean | undefined;
  readonly verified?: boolean | undefined;
  readonly recommended?: boolean | undefined;
  readonly tag?: string | undefined;
  readonly sort?: string | undefined;
  readonly cursor?: string | undefined;
  readonly limit?: number | undefined;
}

export function listCacheKey(input: CatalogListRequest): string {
  const fields = [
    input.query ?? null,
    input.category ?? null,
    input.featured === true,
    input.verified ?? null,
    input.recommended === true,
    input.tag ?? null,
    input.sort ?? null,
    input.cursor ?? null,
    input.limit ?? null,
  ];
  return `list:${JSON.stringify(fields)}`;
}

const catalogWriteKey = (catalog: MarketplaceCatalog): MarketplaceCacheKey => `${catalog}:write`;

export function cachedCatalogAnswer<A, E, R>(
  cache: MarketplaceCache,
  catalog: MarketplaceCatalog,
  request: string,
  read: Effect.Effect<A, E, R>,
): Effect.Effect<A, E, R> {
  if (!cache) return read;
  return Effect.gen(function* () {
    const key: MarketplaceCacheKey = `${catalog}:answer:${request}`;
    const startedAt = Date.now();
    const cached = yield* cache.lookup<A>(key, startedAt, [catalogWriteKey(catalog)]);
    if (cached !== null) return cached;
    const answer = yield* read;
    yield* cache.store(key, answer, startedAt);
    return answer;
  });
}

export function purgeCatalog(cache: MarketplaceCache, catalog: MarketplaceCatalog): Effect.Effect<void> {
  return cache ? Effect.suspend(() => cache.purge([catalogWriteKey(catalog)], Date.now())) : Effect.void;
}
