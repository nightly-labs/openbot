import { type AdminDecoder, adminRoute, fields, identifier, nullable, type OptionalRouteCodec } from "./admin-wire";

export const AGENT_EMAIL_CAPABILITY = "agent-email-v1";

export const AGENT_EMAIL_ROUTES = {
  update: "/v1/admin/agents/email/update",
} as const;

const settings: AdminDecoder = fields({ emailAccountId: nullable(identifier) });

export const AGENT_EMAIL_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [
    AGENT_EMAIL_ROUTES.update,
    adminRoute(fields({ agentId: identifier, emailAccountId: nullable(identifier) }), settings),
  ],
]);
