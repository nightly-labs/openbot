import { adminRoute, fields, type OptionalRouteCodec } from "./admin-wire";
import { DIRECTORY_PATH, WORKSPACE_DIRECTORY_RESPONSE } from "./workspace-directory-v1";

export const SHARED_DIRECTORY_CAPABILITY = "shared-directory-v1";

export const SHARED_DIRECTORY_ROUTES = {
  list: "/v1/shared-directory",
} as const;

export const SHARED_DIRECTORY_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [SHARED_DIRECTORY_ROUTES.list, adminRoute(fields({ path: DIRECTORY_PATH }), WORKSPACE_DIRECTORY_RESPONSE)],
]);
