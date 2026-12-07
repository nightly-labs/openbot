import { adminRoute, boolean, empty, fields, type OptionalRouteCodec } from "./admin-wire";

export const HOST_UPDATE_EARLY_ACCESS_CAPABILITY = "host-update-early-access-v1";

export const HOST_UPDATE_EARLY_ACCESS_ROUTES = {
  read: "/v1/admin/host/update/early-access",
  set: "/v1/admin/host/update/early-access/set",
} as const;

const snapshot = fields({ earlyAccess: boolean, stagedRollout: boolean });

export const HOST_UPDATE_EARLY_ACCESS_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [HOST_UPDATE_EARLY_ACCESS_ROUTES.read, adminRoute(empty, snapshot)],
  [HOST_UPDATE_EARLY_ACCESS_ROUTES.set, adminRoute(fields({ earlyAccess: boolean }), snapshot)],
]);
