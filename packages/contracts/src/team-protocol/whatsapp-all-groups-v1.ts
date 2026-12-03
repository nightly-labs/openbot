import { adminRoute, fields, identifier, list, type OptionalRouteCodec, string } from "./admin-wire";

export const WHATSAPP_ALL_GROUPS_CAPABILITY = "whatsapp-all-groups-v1";

export const WHATSAPP_ALL_GROUPS_ROUTES = {
  list: "/v1/admin/connectors/whatsapp/groups/all",
} as const;

export const WHATSAPP_ALL_GROUPS_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [
    WHATSAPP_ALL_GROUPS_ROUTES.list,
    adminRoute(
      fields({ workspaceId: identifier }),
      fields({ groups: list(fields({ id: string(128), name: string(256) }), 2_000) }),
    ),
  ],
]);
