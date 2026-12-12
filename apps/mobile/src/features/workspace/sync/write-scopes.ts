import { AGENT_HIDDEN_ROUTES } from "@openbot/contracts/team-protocol/agent-hidden-v1";
import { AGENT_NOTIFICATION_LEVELS_ROUTES } from "@openbot/contracts/team-protocol/agent-notification-levels-v1";
import { CHANNEL_ROUTES } from "@openbot/contracts/team-protocol/channels-v1";
import { CRM_ROUTES } from "@openbot/contracts/team-protocol/crm-v1";
import { SIDEBAR_FOLDERS_ROUTES } from "@openbot/contracts/team-protocol/sidebar-folders-v1";
import { SIDEBAR_PINS_ROUTES } from "@openbot/contracts/team-protocol/sidebar-pins-v1";
import { WORKFLOWS_ROUTES } from "@openbot/contracts/team-protocol/workflows-v1";

export const SYNC_WRITE_SCOPES = ["workflows", "messages", "channels", "workspace"] as const;

export type SyncWriteScope = (typeof SYNC_WRITE_SCOPES)[number];

const READ_ONLY_POSTS: ReadonlySet<string> = new Set([
  AGENT_HIDDEN_ROUTES.read,
  AGENT_NOTIFICATION_LEVELS_ROUTES.read,
  SIDEBAR_PINS_ROUTES.read,
  SIDEBAR_FOLDERS_ROUTES.read,
  WORKFLOWS_ROUTES.list,
  WORKFLOWS_ROUTES.get,
  WORKFLOWS_ROUTES.versions,
  WORKFLOWS_ROUTES.versionGraph,
  WORKFLOWS_ROUTES.runs,
  WORKFLOWS_ROUTES.run,
  CHANNEL_ROUTES.list,
  CHANNEL_ROUTES.read,
  CHANNEL_ROUTES.memories,
  CHANNEL_ROUTES.routines,
  CHANNEL_ROUTES.routineRuns,
  CRM_ROUTES.overview,
  CRM_ROUTES.customers,
  CRM_ROUTES.payments,
  CRM_ROUTES.activity,
  CRM_ROUTES.settings,
]);

const WORKSPACE_WRITE_PREFIXES = [
  AGENT_HIDDEN_ROUTES.read,
  AGENT_NOTIFICATION_LEVELS_ROUTES.read,
  SIDEBAR_PINS_ROUTES.read,
  SIDEBAR_FOLDERS_ROUTES.read,
].map((route) => `${route}/`);

function routeOf(path: string): string {
  const end = path.search(/[?#]/u);
  return end === -1 ? path : path.slice(0, end);
}

export function syncWriteScopes(method: string, path: string): readonly SyncWriteScope[] {
  const verb = method.toUpperCase();
  if (verb === "GET" || verb === "HEAD" || verb === "OPTIONS") return [];
  const route = routeOf(path);
  if (READ_ONLY_POSTS.has(route)) return [];
  if (route.startsWith("/v1/workflows/")) return ["workflows"];
  if (route.startsWith(`${CHANNEL_ROUTES.list}/`)) return ["channels"];
  if (WORKSPACE_WRITE_PREFIXES.some((prefix) => route.startsWith(prefix))) return ["workspace"];
  return SYNC_WRITE_SCOPES;
}
