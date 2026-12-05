import type { IngressRoute } from "@openbot/contracts/signal-protocol/ingress-queue";
import { Effect } from "effect";
import { type LocalAnswerCache, localAnswerCache } from "./truth-local-cache";

export type SignalRouteCacheKey =
  | `route:${string}`
  | `host-routes:${string}`
  | `signal-home:${string}`
  | `ingress-home:${string}`;

export interface SignalRouteCacheBindings {
  readonly SIGNAL_ROUTE_CACHE?: string | undefined;
  readonly SIGNAL_ROUTE_CACHE_TTL_S?: string | undefined;
}

export type SignalRouteCache = LocalAnswerCache<SignalRouteCacheKey>;

export interface CachedRouteHost {
  readonly hostId: string | null;
}

export interface CachedSignalHome {
  readonly home: string | null;
}

export function signalRouteCache(bindings: SignalRouteCacheBindings): SignalRouteCache | null {
  return localAnswerCache<SignalRouteCacheKey>({
    mode: bindings.SIGNAL_ROUTE_CACHE,
    ttl: bindings.SIGNAL_ROUTE_CACHE_TTL_S,
    cacheName: "signal-routes",
    namespace: "signal-route",
  });
}

export function routeCacheKey(route: IngressRoute): SignalRouteCacheKey {
  if (route.platform === "slack") return `route:slack:${route.appId}:${route.teamId}`;
  if (route.platform === "discord") return `route:discord:${route.guildId}`;
  if (route.platform === "telegram") return `route:telegram:${route.botId}:${route.chatId}`;
  return `route:webhook:${route.routeId}`;
}

export const hostRoutesKey = (hostId: string): SignalRouteCacheKey => `host-routes:${hostId}`;
export const signalHomeKey = (hostId: string): SignalRouteCacheKey => `signal-home:${hostId}`;
export const ingressHomeKey = (hostId: string): SignalRouteCacheKey => `ingress-home:${hostId}`;

export function hostCacheKeys(hostId: string): SignalRouteCacheKey[] {
  return [hostRoutesKey(hostId), signalHomeKey(hostId), ingressHomeKey(hostId)];
}

export function routeHostPurgedBy(value: CachedRouteHost): SignalRouteCacheKey[] {
  return value.hostId === null ? [] : [hostRoutesKey(value.hostId)];
}

export function purgeSignalRoutes(
  cache: SignalRouteCache | null,
  keys: readonly SignalRouteCacheKey[],
  now: number,
): Effect.Effect<void> {
  return cache && keys.length > 0 ? cache.purge(keys, now) : Effect.void;
}
