import { TEAM_API_ROUTES } from "../team-api-routes";
import { AGENT_FAST_MODE_ROUTES } from "./agent-fast-mode-v1";
import { AGENT_SPEED_ROUTES } from "./agent-speed-v1";
import { AGENT_USAGE_LIMIT_ROUTES } from "./agent-usage-limit-v1";
import { AGENT_WAITS_ROUTES } from "./agent-waits-v1";
import { CHANNEL_ROUTES } from "./channels-v1";
import { MODEL_STEERING_ROUTES } from "./model-steering-v1";
import { MODEL_VISIBILITY_ROUTES } from "./model-visibility-v1";
import { PROVIDER_MODEL_SOURCE_ROUTES } from "./provider-model-source-v1";

export const CONDITIONAL_READ_CAPABILITY = "conditional-read-v1";
export const SYNC_ONLY_RELOAD_CAPABILITY = "sync-only-reload-v1";

export const CONDITIONAL_READ_CACHE_ENTRIES = 128;
export const CONDITIONAL_READ_NOT_MODIFIED = 304;

const REVISION = /^[A-Za-z0-9_-]{16}$/;

const CONDITIONAL_READ_ROUTES: ReadonlySet<string> = new Set([
  `GET ${TEAM_API_ROUTES.agents.all}`,
  `GET ${TEAM_API_ROUTES.agents.status}`,
  `GET ${TEAM_API_ROUTES.agents.models}`,
  `GET ${CHANNEL_ROUTES.list}`,
  `POST ${AGENT_SPEED_ROUTES.models}`,
  `POST ${AGENT_FAST_MODE_ROUTES.models}`,
  `POST ${MODEL_VISIBILITY_ROUTES.listing}`,
  `POST ${MODEL_STEERING_ROUTES.list}`,
  `POST ${AGENT_USAGE_LIMIT_ROUTES.list}`,
  `POST ${AGENT_WAITS_ROUTES.list}`,
  `POST ${PROVIDER_MODEL_SOURCE_ROUTES.list}`,
]);

export function isConditionalReadRoute(method: string, path: string): boolean {
  return CONDITIONAL_READ_ROUTES.has(`${method.toUpperCase()} ${path}`);
}

export function isConditionalReadRevision(value: unknown): value is string {
  return typeof value === "string" && REVISION.test(value);
}

export function conditionalReadEntityTag(revision: string): string {
  return `"${revision}"`;
}

export function conditionalReadRevisionFromEntityTag(header: string | null | undefined): string | null {
  const value = header?.trim().replace(/^W\//, "");
  const revision = value?.startsWith('"') && value.endsWith('"') ? value.slice(1, -1) : null;
  return isConditionalReadRevision(revision) ? revision : null;
}

export interface ConditionalReadEntry<Body> {
  readonly revision: string;
  readonly body: Body;
}

export function conditionalReadBody<Body>(entry: ConditionalReadEntry<Body>): Body {
  return structuredClone(entry.body);
}

export class ConditionalReadCache<Body> {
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

export function conditionalReadKey(method: string, path: string, body: string): string {
  return `${method.toUpperCase()} ${path} ${body}`;
}
