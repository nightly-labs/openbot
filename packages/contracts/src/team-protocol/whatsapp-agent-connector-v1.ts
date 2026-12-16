import {
  adminRoute,
  boolean,
  empty,
  fields,
  identifier,
  list,
  nullable,
  type OptionalRouteCodec,
  oneOf,
  string,
} from "./admin-wire";

export const WHATSAPP_AGENT_CONNECTOR_CAPABILITY = "whatsapp-agent-connector-v1";

export const WHATSAPP_AGENT_CONNECTOR_ROUTES = {
  overview: "/v1/admin/connectors/whatsapp-agent/overview",
  connect: "/v1/admin/connectors/whatsapp-agent/connect",
  disconnect: "/v1/admin/connectors/whatsapp-agent/disconnect",
} as const;

const workspace = fields({ workspaceId: identifier });
const connection = fields({
  workspaceId: identifier,
  platform: oneOf("whatsapp-agent"),
  enabled: boolean,
  state: string(64),
  workspaceName: string(256),
  botUserId: nullable(string(256)),
  missingScopes: list(string(64), 32),
  retryAt: nullable(string(64)),
  credentials: string(64),
  orchestratorAgentId: nullable(identifier),
});

export const WHATSAPP_AGENT_CONNECTOR_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [WHATSAPP_AGENT_CONNECTOR_ROUTES.overview, adminRoute(empty, fields({ connections: list(connection, 32) }))],
  [
    WHATSAPP_AGENT_CONNECTOR_ROUTES.connect,
    adminRoute(
      fields({ token: string(2_048), agentId: identifier }, { replaceWorkspaceId: nullable(identifier) }),
      workspace,
    ),
  ],
  [WHATSAPP_AGENT_CONNECTOR_ROUTES.disconnect, adminRoute(workspace, empty)],
]);
