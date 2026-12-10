import { INPUT_LIMITS } from "../input-limits";
import { adminRoute, boolean, empty, fields, type OptionalRouteCodec, string } from "./admin-wire";

export const HOST_SHARED_INSTRUCTIONS_CAPABILITY = "host-shared-instructions-v1";

export const HOST_SHARED_INSTRUCTIONS_ROUTES = {
  settings: "/v1/admin/host/shared-instructions",
  update: "/v1/admin/host/shared-instructions/update",
} as const;

const text = string(INPUT_LIMITS.sharedInstructionsText);
const snapshot = fields({ enabled: boolean, aboutUser: text, rules: text });

export const HOST_SHARED_INSTRUCTIONS_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [HOST_SHARED_INSTRUCTIONS_ROUTES.settings, adminRoute(empty, snapshot)],
  [HOST_SHARED_INSTRUCTIONS_ROUTES.update, adminRoute(snapshot, snapshot)],
]);
