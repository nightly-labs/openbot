import { adminRoute, empty, fields, nullable, type OptionalRouteCodec, string } from "./admin-wire";

export const WEBHOOK_DOMAIN_CAPABILITY = "webhook-domain-v1";

export const WEBHOOK_DOMAIN_ROUTES = {
  settings: "/v1/admin/events/webhook-domain",
  update: "/v1/admin/events/webhook-domain/update",
} as const;

export const WEBHOOK_DOMAIN_MAX_LENGTH = 253;

const settings = fields({ domain: nullable(string(WEBHOOK_DOMAIN_MAX_LENGTH)) });

export const WEBHOOK_DOMAIN_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [WEBHOOK_DOMAIN_ROUTES.settings, adminRoute(empty, settings)],
  [WEBHOOK_DOMAIN_ROUTES.update, adminRoute(settings, settings)],
]);
