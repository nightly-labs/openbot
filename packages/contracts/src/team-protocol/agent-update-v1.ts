import { adminRoute, boolean, fields, identifier, type OptionalRouteCodec, string } from "./admin-wire";

export const AGENT_UPDATE_CAPABILITY = "agent-update-v1";

export const AGENT_UPDATE_ROUTES = {
  marketplace: "/v1/admin/agents/update-marketplace",
  marketplacePinned: "/v1/admin/agents/update-marketplace-pinned",
} as const;

export const AGENT_UPDATE_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [
    AGENT_UPDATE_ROUTES.marketplace,
    adminRoute(
      fields({ agentId: identifier, listingId: identifier, timezone: string(255) }),
      fields({ agentId: identifier, name: string(256) }),
    ),
  ],
  [
    AGENT_UPDATE_ROUTES.marketplacePinned,
    adminRoute(
      fields({
        agentId: identifier,
        listingId: identifier,
        timezone: string(255),
        expectedVersionId: identifier,
        expectedVerified: boolean,
      }),
      fields({ agentId: identifier, name: string(256) }),
    ),
  ],
]);
