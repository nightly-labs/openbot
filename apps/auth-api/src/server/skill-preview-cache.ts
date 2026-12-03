import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";

const CACHE_NAME = "skill-previews";
const CACHE_ORIGIN = "https://openbot.run";
const ENTRY_PATH = "/__openbot/skill-preview/v1/";
const STORED_CACHE_CONTROL = "public, max-age=604800";
const MEMO_LIMIT = 200;

export interface SkillDetailPreview {
  instructions: string;
  examplePrompt?: string;
}

const memo = new Map<string, SkillDetailPreview>();

function remember(bundleSha256: string, preview: SkillDetailPreview) {
  memo.delete(bundleSha256);
  memo.set(bundleSha256, preview);
  if (memo.size <= MEMO_LIMIT) return;
  const oldest = memo.keys().next();
  if (!oldest.done) memo.delete(oldest.value);
}

const openCache = Effect.fn("SkillPreviewCache.open")(function* () {
  if (typeof caches === "undefined") return null;
  return yield* Effect.tryPromise(() => caches.open(CACHE_NAME)).pipe(Effect.orElseSucceed(() => null));
});

function entryRequest(bundleSha256: string): Request {
  return new Request(`${CACHE_ORIGIN}${ENTRY_PATH}${encodeURIComponent(bundleSha256)}`);
}

function storedPreview(value: unknown): SkillDetailPreview | null {
  if (!isDynamicRecord(value) || !isString(value.instructions)) return null;
  if (value.examplePrompt === undefined) return { instructions: value.instructions };
  return isString(value.examplePrompt)
    ? { instructions: value.instructions, examplePrompt: value.examplePrompt }
    : null;
}

const readStored = Effect.fn("SkillPreviewCache.read")(function* (cache: Cache, request: Request) {
  const response = yield* Effect.tryPromise(() => cache.match(request)).pipe(Effect.orElseSucceed(() => undefined));
  if (!response) return null;
  return storedPreview(yield* Effect.tryPromise(() => response.json()).pipe(Effect.orElseSucceed(() => null)));
});

export function cachedSkillPreview<E, R>(
  bundleSha256: string,
  inspect: Effect.Effect<SkillDetailPreview, E, R>,
): Effect.Effect<SkillDetailPreview, E, R> {
  return Effect.gen(function* () {
    const remembered = memo.get(bundleSha256);
    if (remembered) return remembered;
    const cache = yield* openCache();
    const request = entryRequest(bundleSha256);
    const stored = cache ? yield* readStored(cache, request) : null;
    if (stored) {
      remember(bundleSha256, stored);
      return stored;
    }
    const preview = yield* inspect;
    remember(bundleSha256, preview);
    if (cache) {
      const response = new Response(JSON.stringify(preview), {
        headers: { "Content-Type": "application/json", "Cache-Control": STORED_CACHE_CONTROL },
      });
      yield* Effect.tryPromise(() => cache.put(request, response)).pipe(Effect.ignore);
    }
    return preview;
  });
}
