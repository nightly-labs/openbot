import { adminRoute, boolean, empty, fields, identifier, list, type OptionalRouteCodec, string } from "./admin-wire";

export const WHATSAPP_EVERY_MESSAGE_CAPABILITY = "whatsapp-every-message-v1";

export const WHATSAPP_EVERY_MESSAGE_ROUTES = {
  list: "/v1/admin/connectors/whatsapp/every-message",
  update: "/v1/admin/connectors/whatsapp/every-message/update",
} as const;

const number = fields({ workspaceId: identifier, everyMessage: list(string(128), 200) });
const update = fields({ workspaceId: identifier, groupId: string(128), everyMessage: boolean });

export const WHATSAPP_EVERY_MESSAGE_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [WHATSAPP_EVERY_MESSAGE_ROUTES.list, adminRoute(empty, fields({ numbers: list(number, 32) }))],
  [WHATSAPP_EVERY_MESSAGE_ROUTES.update, adminRoute(update, empty)],
]);
