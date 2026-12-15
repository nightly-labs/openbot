import { type AdminDecoder, adminRoute, boolean, fields, identifier, type OptionalRouteCodec } from "./admin-wire";

export const AGENT_EMAIL_SEND_CAPABILITY = "agent-email-send-v1";

export const AGENT_EMAIL_SEND_ROUTES = {
  settings: "/v1/admin/agents/email-send",
  update: "/v1/admin/agents/email-send/update",
} as const;

const settings: AdminDecoder = fields({ emailEnabled: boolean, sendWithoutAsking: boolean });

export const AGENT_EMAIL_SEND_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [AGENT_EMAIL_SEND_ROUTES.settings, adminRoute(fields({ agentId: identifier }), settings)],
  [AGENT_EMAIL_SEND_ROUTES.update, adminRoute(fields({ agentId: identifier, sendWithoutAsking: boolean }), settings)],
]);
