import { adminRoute, boolean, empty, fields, type OptionalRouteCodec } from "./admin-wire";

export const CROSS_CHANNEL_READ_CAPABILITY = "cross-channel-read-v1";

export const CROSS_CHANNEL_READ_ROUTES = {
  settings: "/v1/admin/host/cross-channel-read",
  update: "/v1/admin/host/cross-channel-read/update",
} as const;

const snapshot = fields({ enabled: boolean });

export const CROSS_CHANNEL_READ_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [CROSS_CHANNEL_READ_ROUTES.settings, adminRoute(empty, snapshot)],
  [CROSS_CHANNEL_READ_ROUTES.update, adminRoute(fields({ enabled: boolean }), snapshot)],
]);
