import { adminRoute, fields, identifier, oneOf, string } from "./admin-wire";

export const MESSAGING_STATUS_CAPABILITY = "messaging-status-v1";
export const MESSAGING_STATUS_ROUTE = "/v1/admin/connectors/status-messages";

function texts(limit: number) {
  const text = string(limit);
  return {
    working: text,
    queued: text,
    busy: text,
    delegated: text,
    stopped: text,
    failed: text,
    noAnswer: text,
  };
}

export const MESSAGING_STATUS_CODECS = new Map([
  [
    MESSAGING_STATUS_ROUTE,
    adminRoute(
      fields(
        { platform: oneOf("whatsapp", "slack", "telegram", "discord", "whatsapp-agent"), workspaceId: identifier },
        { texts: fields({}, texts(240)) },
      ),
      fields({ texts: fields(texts(240)), defaults: fields(texts(1024)) }),
    ),
  ],
]);
