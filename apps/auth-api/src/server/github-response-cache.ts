import { Effect, Option, Schema } from "effect";
import { sha256 } from "./crypto";

export interface GitHubCachedResponse {
  readonly etag: string;
  readonly value: string;
}

export interface GitHubResponseCache {
  readonly get: (key: string) => Effect.Effect<GitHubCachedResponse | null>;
  readonly put: (key: string, response: GitHubCachedResponse) => Effect.Effect<void>;
}

const CACHE_NAME = "github-responses";
const CACHE_URL = "https://openbot.run/__openbot/github-responses/v1/";
const CACHE_MAX_AGE_S = 8 * 60 * 60;

const decodeStored = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Struct({ etag: Schema.String, value: Schema.String })),
);

function openCache(): Effect.Effect<Cache | null> {
  if (typeof caches === "undefined") return Effect.succeed(null);
  return Effect.tryPromise(() => caches.open(CACHE_NAME)).pipe(Effect.orElseSucceed(() => null));
}

function cacheRequest(key: string) {
  return sha256(`openbot-github-response:v1:${key}`).pipe(Effect.map((digest) => new Request(`${CACHE_URL}${digest}`)));
}

export function edgeGitHubResponseCache(): GitHubResponseCache {
  const get = Effect.fn("GitHubResponseCache.get")(
    function* (key: string) {
      const cache = yield* openCache();
      if (!cache) return null;
      const request = yield* cacheRequest(key);
      const response = yield* Effect.tryPromise(() => cache.match(request));
      if (!response) return null;
      return Option.getOrNull(decodeStored(yield* Effect.tryPromise(() => response.text())));
    },
    Effect.orElseSucceed(() => null),
  );

  const put = Effect.fn("GitHubResponseCache.put")(
    function* (key: string, stored: GitHubCachedResponse) {
      const cache = yield* openCache();
      if (!cache) return;
      const request = yield* cacheRequest(key);
      yield* Effect.tryPromise(() =>
        cache.put(
          request,
          new Response(JSON.stringify({ etag: stored.etag, value: stored.value }), {
            headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${CACHE_MAX_AGE_S}` },
          }),
        ),
      );
    },
    (operation) => Effect.ignore(operation),
  );

  return { get, put };
}
