import {
  adminRoute,
  boolean,
  count,
  empty,
  fields,
  list,
  nullable,
  type OptionalRouteCodec,
  oneOf,
  string,
} from "./admin-wire";
import {
  HOST_UPDATE_ERROR_CODES,
  HOST_UPDATE_PHASES,
  HOST_UPDATE_REMOTE_STATES,
  HOST_UPDATE_RESTART_MODES,
  HOST_UPDATE_WAIT_REASON_LIMIT,
  HOST_UPDATE_WAIT_REASONS,
} from "./host-update-v1";

export const HOST_UPDATE_STATUS_V2_CAPABILITY = "host-update-status-v2";
export const HOST_UPDATE_STATUS_V2_ROUTES = {
  admin: "/v1/admin/host/update/status-v2",
  member: "/v1/host/update/status-v2",
} as const;

const status = adminRoute(
  empty,
  fields({
    phase: oneOf(...HOST_UPDATE_PHASES),
    currentVersion: string(64),
    availableVersion: nullable(string(64)),
    progress: nullable(count),
    errorCode: nullable(oneOf(...HOST_UPDATE_ERROR_CODES)),
    remoteUpdates: oneOf(...HOST_UPDATE_REMOTE_STATES),
    autoDownload: boolean,
    autoInstall: boolean,
    restart: nullable(
      fields({
        requestedBy: nullable(string(128)),
        mode: oneOf(...HOST_UPDATE_RESTART_MODES),
        waitingFor: list(oneOf(...HOST_UPDATE_WAIT_REASONS, "temporary-space"), HOST_UPDATE_WAIT_REASON_LIMIT),
      }),
    ),
  }),
);

export const HOST_UPDATE_STATUS_V2_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [HOST_UPDATE_STATUS_V2_ROUTES.admin, status],
  [HOST_UPDATE_STATUS_V2_ROUTES.member, status],
]);
