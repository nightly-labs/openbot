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
