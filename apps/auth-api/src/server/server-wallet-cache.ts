import { Effect } from "effect";
import { type LocalAnswerCache, localAnswerCache } from "./truth-local-cache";

type ServerWalletCacheKey = `server-wallets:${string}` | `locked-currency:${string}`;

interface ServerWalletCacheBindings {
  readonly SERVER_WALLET_CACHE?: string | undefined;
}

export type ServerWalletCache = LocalAnswerCache<ServerWalletCacheKey>;

export function serverWalletCache(bindings: ServerWalletCacheBindings): ServerWalletCache | null {
  return localAnswerCache<ServerWalletCacheKey>({
    mode: bindings.SERVER_WALLET_CACHE,
    ttl: undefined,
    cacheName: "server-wallets",
    namespace: "server-wallet",
  });
}

export const serverWalletKey = (userId: string): ServerWalletCacheKey => `server-wallets:${userId}`;

export const lockedCurrencyKey = (userId: string): ServerWalletCacheKey => `locked-currency:${userId}`;

export function purgeServerWallets(
  cache: ServerWalletCache | null,
  userIds: readonly string[],
  now: number,
): Effect.Effect<void> {
  return cache && userIds.length > 0 ? cache.purge([...new Set(userIds)].map(serverWalletKey), now) : Effect.void;
}

export function purgeLockedCurrency(
  cache: ServerWalletCache | null,
  userIds: readonly string[],
  now: number,
): Effect.Effect<void> {
  return cache && userIds.length > 0 ? cache.purge([...new Set(userIds)].map(lockedCurrencyKey), now) : Effect.void;
}
