import {
  type AdminDecoder,
  adminRoute,
  boolean,
  fields,
  identifier,
  nullable,
  type OptionalRouteCodec,
  string,
} from "./admin-wire";

export const AGENT_MEMORY_SOURCE_CAPABILITY = "agent-memory-source-v1";

export const AGENT_MEMORY_SOURCE_ROUTES = {
  settings: "/v1/admin/agents/memory-source",
  update: "/v1/admin/agents/memory-source/update",
} as const;

const choice = string(64);
const account = fields({ mcpServerId: identifier, name: string(200), signedIn: boolean });
const settings: AdminDecoder = fields({ memory: choice, account: nullable(account) });

export const AGENT_MEMORY_SOURCE_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [AGENT_MEMORY_SOURCE_ROUTES.settings, adminRoute(fields({ agentId: identifier }), settings)],
  [
    AGENT_MEMORY_SOURCE_ROUTES.update,
    adminRoute(fields({ agentId: identifier, memory: choice }, { mcpServerId: identifier }), settings),
  ],
]);
