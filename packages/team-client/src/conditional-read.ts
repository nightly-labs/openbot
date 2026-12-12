import {
  CONDITIONAL_READ_NOT_MODIFIED,
  isConditionalReadRevision,
  isConditionalReadRoute,
} from "@openbot/contracts/team-protocol/conditional-read-v1";
import type { TeamProtocolV2Json } from "@openbot/contracts/team-protocol/v2";

const CONDITIONAL_READ_CACHE_ENTRIES = 128;

export interface ConditionalReadEntry<Body> {
  readonly revision: string;
  readonly body: Body;
}

export class ConditionalReadCache<Body = TeamProtocolV2Json> {
  readonly #entries = new Map<string, ConditionalReadEntry<Body>>();

  held(key: string): ConditionalReadEntry<Body> | undefined {
    const entry = this.#entries.get(key);
    if (!entry) return undefined;
    this.#entries.delete(key);
    this.#entries.set(key, entry);
    return entry;
  }

  store(key: string, revision: string, body: Body): void {
    this.#entries.delete(key);
    this.#entries.set(key, { revision, body: structuredClone(body) });
    while (this.#entries.size > CONDITIONAL_READ_CACHE_ENTRIES) {
      const oldest = this.#entries.keys().next().value;
      if (oldest === undefined) return;
      this.#entries.delete(oldest);
    }
  }

  forget(key: string): void {
    this.#entries.delete(key);
  }

  clear(): void {
    this.#entries.clear();
  }

  get size(): number {
    return this.#entries.size;
  }
}

interface ConditionalReadCacheStore<Owner> {
  get(owner: Owner): ConditionalReadCache | undefined;
  set(owner: Owner, cache: ConditionalReadCache): unknown;
}

export function conditionalReadCacheFor<Owner>(
  caches: ConditionalReadCacheStore<Owner>,
  owner: Owner,
): ConditionalReadCache {
  const known = caches.get(owner);
  if (known) return known;
  const cache = new ConditionalReadCache();
  caches.set(owner, cache);
  return cache;
}

export function conditionalReadBody<Body>(entry: ConditionalReadEntry<Body>): Body {
  return structuredClone(entry.body);
}

export function conditionalReadKey(method: string, path: string, body: string): string {
  return `${method.toUpperCase()} ${path} ${body}`;
}

export interface ConditionalRead {
  readonly cache: ConditionalReadCache;
  readonly key: string;
  readonly held: ConditionalReadEntry<TeamProtocolV2Json> | undefined;
}

export function startConditionalRead(
  cache: ConditionalReadCache | undefined,
  method: string,
  path: string,
  body: string,
): ConditionalRead | null {
  if (!cache || !isConditionalReadRoute(method, path)) return null;
  const key = conditionalReadKey(method, path, body);
  return { cache, key, held: cache.held(key) };
}

function rememberConditionalRead(
  conditional: ConditionalRead | null,
  revision: unknown,
  body: TeamProtocolV2Json,
): void {
  if (!conditional) return;
  if (isConditionalReadRevision(revision)) conditional.cache.store(conditional.key, revision, body);
  else conditional.cache.forget(conditional.key);
}

export function conditionalWire(
  conditional: ConditionalRead | null,
  status: number,
  body: TeamProtocolV2Json,
  revision: unknown,
): { status: number; body: TeamProtocolV2Json } | null {
  if (status === CONDITIONAL_READ_NOT_MODIFIED) {
    return conditional?.held === undefined ? null : { status: 200, body: conditionalReadBody(conditional.held) };
  }
  if (status === 200) rememberConditionalRead(conditional, revision, body);
  return { status, body };
}
