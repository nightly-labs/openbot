import { newerAccountBookmark } from "@openbot/contracts/account-bookmark";
import type { HostedServerSummary } from "@openbot/contracts/hosted-servers";
import { Effect } from "effect";
import { type TruthAddBackCutBindings, truthAddBackCuts } from "./truth-add-back-cuts";
import { type LocalAnswerCache, localAnswerCache } from "./truth-local-cache";

type HostedListKey = `owner:${string}`;

export type HostedListCache = LocalAnswerCache<HostedListKey>;

interface CachedHostedList {
  readonly servers: HostedServerSummary[];
  readonly bookmark: string | null;
}

const LIST_TTL_S = "5";

export function hostedListCache(bindings: TruthAddBackCutBindings, hostRows: boolean): HostedListCache | null {
  return localAnswerCache<HostedListKey>({
    mode: truthAddBackCuts(bindings).has("hosted-list") ? "on" : "off",
    ttl: LIST_TTL_S,
    cacheName: "hosted-list",
    namespace: hostRows ? "hosted-list-host-d1" : "hosted-list",
  });
}

export function cachedHostedList(
  cache: HostedListCache | null,
  ownerId: string,
  clientBookmark: string | null,
  now: number,
): Effect.Effect<HostedServerSummary[] | null> {
  if (!cache) return Effect.succeed(null);
  return cache
    .lookup<CachedHostedList>(`owner:${ownerId}`, now)
    .pipe(
      Effect.map((entry) =>
        entry && newerAccountBookmark(entry.bookmark, clientBookmark) === entry.bookmark ? entry.servers : null,
      ),
    );
}

export function rememberHostedList(
  cache: HostedListCache | null,
  ownerId: string,
  servers: HostedServerSummary[],
  bookmark: string | null,
  readAt: number,
): Effect.Effect<void> {
  return cache ? cache.store<CachedHostedList>(`owner:${ownerId}`, { servers, bookmark }, readAt) : Effect.void;
}

export function forgetHostedList(cache: HostedListCache | null, ownerId: string, now: number): Effect.Effect<void> {
  return cache ? cache.purge([`owner:${ownerId}`], now) : Effect.void;
}
