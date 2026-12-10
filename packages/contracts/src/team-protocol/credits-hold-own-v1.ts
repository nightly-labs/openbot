import { adminRoute, fields, identifier, nullable, type OptionalRouteCodec } from "./admin-wire";
import { hold, requestId } from "./media-approval-choice-v1";

export const CREDITS_HOLD_OWN_CAPABILITY = "credits-hold-own-v1";

export const CREDITS_HOLD_OWN_ROUTES = {
  use: "/v1/agent-approvals/media/hold/own",
} as const;

export const CREDITS_HOLD_OWN_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [
    CREDITS_HOLD_OWN_ROUTES.use,
    adminRoute(fields({ agentId: identifier, requestId }), fields({ hold: nullable(hold) })),
  ],
]);
