import type { ImageSize } from "@openbot/contracts/image-size";
import type { AttachmentSizeLookup } from "@openbot/contracts/team-protocol/attachment-dimensions-v1";
import type { AttachmentThumbhashLookup } from "@openbot/contracts/team-protocol/attachment-thumbhash-v1";
import { Effect, Semaphore } from "effect";
import { IMAGE_HEADER_READ_CONCURRENCY, readImageHeaderSize } from "../../backend/image-header-size";

const CACHE_LIMIT = 4_096;
const MISS_RETRY_MS = 30_000;
const THUMBHASH_CONCURRENCY = 2;

export interface AttachmentSizeSources {
  known: (attachmentIds: ReadonlySet<string>) => ReadonlyMap<string, ImageSize>;
  paths: (attachmentIds: ReadonlySet<string>) => ReadonlyMap<string, string>;
}

export interface AttachmentThumbhashSources {
  paths: (attachmentIds: ReadonlySet<string>) => ReadonlyMap<string, string>;
  make: (attachmentId: string, path: string) => Effect.Effect<string | null, unknown>;
}

interface AttachmentFactSources<T> {
  known?: (attachmentIds: ReadonlySet<string>) => ReadonlyMap<string, T>;
  paths: (attachmentIds: ReadonlySet<string>) => ReadonlyMap<string, string>;
  read: (attachmentId: string, path: string) => Effect.Effect<T | null, unknown>;
  concurrency: number;
}

interface CachedFact<T> {
  fact: T | null;
  retryAt: number | null;
}

function lookup<T>(
  read: (attachmentIds: ReadonlySet<string>) => ReadonlyMap<string, T>,
  attachmentIds: ReadonlySet<string>,
): ReadonlyMap<string, T> {
  return Effect.runSync(
    Effect.try(() => read(attachmentIds)).pipe(Effect.orElseSucceed((): ReadonlyMap<string, T> => new Map())),
  );
}

function createAttachmentFactCache<T>(
  sources: AttachmentFactSources<T>,
  now: () => number,
): (attachmentIds: ReadonlySet<string>) => ReadonlyMap<string, T> {
  const facts = new Map<string, CachedFact<T>>();
  const reading = new Set<string>();
  const readPermits = Semaphore.makeUnsafe(sources.concurrency);
  const remember = (attachmentId: string, entry: CachedFact<T>) => {
    facts.delete(attachmentId);
    facts.set(attachmentId, entry);
    if (facts.size <= CACHE_LIMIT) return;
    const oldest = facts.keys().next().value;
    if (oldest !== undefined) facts.delete(oldest);
  };
  const fill = (attachmentId: string, path: string) => {
    reading.add(attachmentId);
    void Effect.runPromise(
      sources.read(attachmentId, path).pipe(
        Semaphore.withPermit(readPermits),
        Effect.match({
          onFailure: () => remember(attachmentId, { fact: null, retryAt: now() + MISS_RETRY_MS }),
          onSuccess: (fact) => remember(attachmentId, { fact, retryAt: null }),
        }),
        Effect.ensuring(Effect.sync(() => reading.delete(attachmentId))),
      ),
    );
  };
  return (attachmentIds) => {
    const found = new Map(sources.known ? lookup(sources.known, attachmentIds) : []);
    const unknown = new Set<string>();
    for (const attachmentId of attachmentIds) {
      if (found.has(attachmentId)) continue;
      const cached = facts.get(attachmentId);
      if (cached && (cached.retryAt === null || now() < cached.retryAt)) {
        if (cached.fact !== null) found.set(attachmentId, cached.fact);
      } else if (!reading.has(attachmentId)) unknown.add(attachmentId);
    }
    if (unknown.size === 0) return found;
    const paths = lookup(sources.paths, unknown);
    for (const attachmentId of unknown) {
      const path = paths.get(attachmentId);
      if (path === undefined) remember(attachmentId, { fact: null, retryAt: now() + MISS_RETRY_MS });
      else fill(attachmentId, path);
    }
    return found;
  };
}

export function createAttachmentSizeCache(sources: AttachmentSizeSources, now = Date.now): AttachmentSizeLookup {
  return createAttachmentFactCache(
    {
      known: sources.known,
      paths: sources.paths,
      read: (_attachmentId, path) => readImageHeaderSize(path),
      concurrency: IMAGE_HEADER_READ_CONCURRENCY,
    },
    now,
  );
}

export function createAttachmentThumbhashCache(
  sources: AttachmentThumbhashSources,
  now = Date.now,
): AttachmentThumbhashLookup {
  return createAttachmentFactCache(
    { paths: sources.paths, read: sources.make, concurrency: THUMBHASH_CONCURRENCY },
    now,
  );
}
