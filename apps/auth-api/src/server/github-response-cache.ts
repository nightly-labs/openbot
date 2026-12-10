import { Effect, Option, Schema } from "effect";
import { decodeBase64Url, deriveSecret, encodeBase64Url, sha256 } from "./crypto";

interface GitHubCachedResponse {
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
const IV_BYTES = 12;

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

function entryKey(key: string) {
  return deriveSecret(key, "openbot-github-response:aes-gcm:v1").pipe(
    Effect.flatMap((secret) =>
      Effect.tryPromise(() =>
        crypto.subtle.importKey("raw", decodeBase64Url(secret), "AES-GCM", false, ["encrypt", "decrypt"]),
      ),
    ),
  );
}

function seal(key: string, plain: string) {
  return Effect.gen(function* () {
    const aes = yield* entryKey(key);
    const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
    const sealed = yield* Effect.tryPromise(() =>
      crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, new TextEncoder().encode(plain)),
    );
    return `${encodeBase64Url(iv)}.${encodeBase64Url(new Uint8Array(sealed))}`;
  });
}

function open(key: string, stored: string) {
  return Effect.gen(function* () {
    const [iv, sealed] = stored.split(".");
    if (!iv || !sealed) return null;
    const aes = yield* entryKey(key);
    const plain = yield* Effect.tryPromise(() =>
      crypto.subtle.decrypt({ name: "AES-GCM", iv: decodeBase64Url(iv) }, aes, decodeBase64Url(sealed)),
    );
    return new TextDecoder().decode(plain);
  });
}

export function edgeGitHubResponseCache(): GitHubResponseCache {
  const get = Effect.fn("GitHubResponseCache.get")(
    function* (key: string) {
      const cache = yield* openCache();
      if (!cache) return null;
      const request = yield* cacheRequest(key);
      const response = yield* Effect.tryPromise(() => cache.match(request));
      if (!response) return null;
      const plain = yield* open(key, yield* Effect.tryPromise(() => response.text()));
      if (plain === null) return null;
      return Option.getOrNull(decodeStored(plain));
    },
    Effect.orElseSucceed(() => null),
  );

  const put = Effect.fn("GitHubResponseCache.put")(
    function* (key: string, stored: GitHubCachedResponse) {
      const cache = yield* openCache();
      if (!cache) return;
      const request = yield* cacheRequest(key);
      const sealed = yield* seal(key, JSON.stringify({ etag: stored.etag, value: stored.value }));
      yield* Effect.tryPromise(() =>
        cache.put(
          request,
          new Response(sealed, {
            headers: { "Content-Type": "text/plain", "Cache-Control": `public, max-age=${CACHE_MAX_AGE_S}` },
          }),
        ),
      );
    },
    (operation) => Effect.ignore(operation),
  );

  return { get, put };
}
