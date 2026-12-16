import { Effect } from "effect";
import { type LocalAnswerCache, localAnswerCache } from "./truth-local-cache";

type HostedAbsenceKey = `route-absent:${string}` | `absent:${string}` | `reservation-free:${string}`;

export interface HostedAbsenceBindings {
  readonly HOSTED_SERVER_D1_CUTS?: string | undefined;
}

export type HostedAbsenceCache = LocalAnswerCache<HostedAbsenceKey>;

const ABSENCE_TTL_S = "60";

export function hostedServerD1Cuts(bindings: HostedAbsenceBindings): boolean {
  return bindings.HOSTED_SERVER_D1_CUTS?.trim() === "on";
}

export function hostedAbsenceCache(bindings: HostedAbsenceBindings): HostedAbsenceCache | null {
  return localAnswerCache<HostedAbsenceKey>({
    mode: bindings.HOSTED_SERVER_D1_CUTS,
    ttl: ABSENCE_TTL_S,
    cacheName: "hosted-absence",
    namespace: "hosted-absence",
  });
}

function known(cache: HostedAbsenceCache | null, key: HostedAbsenceKey, now: number): Effect.Effect<boolean> {
  return cache ? cache.lookup<true>(key, now).pipe(Effect.map((value) => value === true)) : Effect.succeed(false);
}

function remember(cache: HostedAbsenceCache | null, keys: readonly HostedAbsenceKey[], now: number) {
  return cache
    ? Effect.forEach(keys, (key) => cache.store(key, true, now), { concurrency: "unbounded", discard: true })
    : Effect.void;
}

export function knownRouteAbsent(
  cache: HostedAbsenceCache | null,
  hostId: string,
  now: number,
): Effect.Effect<boolean> {
  return known(cache, `route-absent:${hostId}`, now);
}

export function rememberRouteAbsent(
  cache: HostedAbsenceCache | null,
  hostId: string,
  now: number,
): Effect.Effect<void> {
  return remember(cache, [`route-absent:${hostId}`], now);
}

export function knownAbsent(cache: HostedAbsenceCache | null, serverId: string, now: number): Effect.Effect<boolean> {
  return known(cache, `absent:${serverId}`, now);
}

export function rememberAbsent(cache: HostedAbsenceCache | null, serverId: string, now: number): Effect.Effect<void> {
  return remember(cache, [`absent:${serverId}`, `route-absent:${serverId}`], now);
}

export function knownReservationFree(
  cache: HostedAbsenceCache | null,
  hostId: string,
  now: number,
): Effect.Effect<boolean> {
  return known(cache, `reservation-free:${hostId}`, now);
}

export function rememberReservationFree(
  cache: HostedAbsenceCache | null,
  hostId: string,
  now: number,
): Effect.Effect<void> {
  return remember(cache, [`reservation-free:${hostId}`, `absent:${hostId}`, `route-absent:${hostId}`], now);
}
