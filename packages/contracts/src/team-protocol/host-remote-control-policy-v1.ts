import { adminRoute, boolean, empty, fields, type OptionalRouteCodec, oneOf } from "./admin-wire";

export const HOST_REMOTE_CONTROL_POLICY_CAPABILITY = "host-remote-control-policy-v1";

export const HOST_REMOTE_CONTROL_POLICY_ROUTES = {
  settings: "/v1/admin/host/remote-control-policy",
  update: "/v1/admin/host/remote-control-policy/update",
} as const;

const policy = { access: oneOf("owner", "admins", "members"), askOnHost: boolean };
const settings = fields({ ...policy, askAvailable: boolean });

export const HOST_REMOTE_CONTROL_POLICY_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [HOST_REMOTE_CONTROL_POLICY_ROUTES.settings, adminRoute(empty, settings)],
  [HOST_REMOTE_CONTROL_POLICY_ROUTES.update, adminRoute(fields(policy), settings)],
]);
