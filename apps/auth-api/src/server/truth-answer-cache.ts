import { Effect, Option, Schema } from "effect";
import { sha256 } from "./crypto";

export interface TruthAnswerCache {
  readonly get: (key: string, now: number, maxAgeMs: number) => Effect.Effect<string | null>;
  readonly put: (key: string, value: string, now: number) => Effect.Effect<void>;
}

interface StoredAnswer {
  readonly value: string;
  readonly storedAt: number;
}

const CACHE_NAME = "truth-answers";
const CACHE_URL = "https://openbot.run/__openbot/truth-answers/v1/";
const CACHE_MAX_AGE_S = 60;
const MEMO_LIMIT = 10_000;
const REWRITE_GAP_MS = 10_000;

const decodeStored = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Struct({ value: Schema.String, storedAt: Schema.Number })),
);

function openCache(): Effect.Effect<Cache | null> {
  if (typeof caches === "undefined") return Effect.succeed(null);
  return Effect.tryPromise(() => caches.open(CACHE_NAME)).pipe(Effect.orElseSucceed(() => null));
}

function cacheRequest(key: string) {
  return sha256(`openbot-truth-answer:v1:${key}`).pipe(Effect.map((digest) => new Request(`${CACHE_URL}${digest}`)));
}

export function locationTruthAnswerCache(memoLimit: number = MEMO_LIMIT): TruthAnswerCache {
  const memo = new Map<string, StoredAnswer>();
  const remember = (key: string, answer: StoredAnswer) => {
    memo.delete(key);
    memo.set(key, answer);
    if (memo.size <= memoLimit) return;
    const oldest = memo.keys().next();
    if (!oldest.done) memo.delete(oldest.value);
  };

  const get = Effect.fn("TruthAnswerCache.get")(
    function* (key: string, now: number, maxAgeMs: number) {
      const fresh = (answer: StoredAnswer | null | undefined) =>
        answer && answer.storedAt <= now && now - answer.storedAt <= maxAgeMs ? answer.value : null;
      const known = fresh(memo.get(key));
      if (known !== null) return known;
      const cache = yield* openCache();
      if (!cache) return null;
      const request = yield* cacheRequest(key);
      const response = yield* Effect.tryPromise(() => cache.match(request));
      if (!response) return null;
      const stored = Option.getOrNull(decodeStored(yield* Effect.tryPromise(() => response.text())));
      const value = fresh(stored);
      if (stored && value !== null) remember(key, stored);
      return value;
    },
    Effect.orElseSucceed(() => null),
  );

  const put = Effect.fn("TruthAnswerCache.put")(
    function* (key: string, value: string, now: number) {
      const known = memo.get(key);
      remember(key, { value, storedAt: now });
      if (known && known.value === value && now - known.storedAt < REWRITE_GAP_MS) return;
      const cache = yield* openCache();
      if (!cache) return;
      const request = yield* cacheRequest(key);
      yield* Effect.tryPromise(() =>
        cache.put(
          request,
          new Response(JSON.stringify({ value, storedAt: now } satisfies StoredAnswer), {
            headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${CACHE_MAX_AGE_S}` },
          }),
        ),
      );
    },
    (operation) => Effect.ignore(operation),
  );

  return { get, put };
}
