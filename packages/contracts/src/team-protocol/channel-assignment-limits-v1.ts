import { CHANNEL_ASSIGNMENT_LIMITS_CHANNEL_LIMIT } from "../ipc-channel-assignment-limits";
import { CHANNEL_ASSIGNMENT_LIMIT_MAX, CHANNEL_PARALLEL_LIMIT_MAX } from "../ipc-chat-channels";
import {
  type AdminDecoder,
  adminRoute,
  boolean,
  empty,
  fields,
  identifier,
  list,
  nullable,
  type OptionalRouteCodec,
  string,
} from "./admin-wire";

export const CHANNEL_ASSIGNMENT_LIMITS_CAPABILITY = "channel-assignment-limits-v1";

export const CHANNEL_ASSIGNMENT_LIMITS_ROUTES = {
  settings: "/v1/admin/channels/assignment-limits",
  update: "/v1/admin/channels/assignment-limits/update",
} as const;

const between =
  (maximum: number): AdminDecoder =>
  (input) => {
    if (typeof input !== "number" || !Number.isInteger(input) || input < 1 || input > maximum)
      throw new Error("Invalid channel assignment limit.");
    return input;
  };
const running = between(CHANNEL_PARALLEL_LIMIT_MAX);
const perRequest = between(CHANNEL_ASSIGNMENT_LIMIT_MAX);
const channel = fields({
  id: identifier,
  name: string(200),
  archived: boolean,
  running: nullable(running),
  perRequest: nullable(perRequest),
});
const snapshot = fields({
  defaultRunning: running,
  defaultPerRequest: perRequest,
  maxRunning: running,
  maxPerRequest: perRequest,
  channels: list(channel, CHANNEL_ASSIGNMENT_LIMITS_CHANNEL_LIMIT),
});

export const CHANNEL_ASSIGNMENT_LIMITS_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [CHANNEL_ASSIGNMENT_LIMITS_ROUTES.settings, adminRoute(empty, snapshot)],
  [
    CHANNEL_ASSIGNMENT_LIMITS_ROUTES.update,
    adminRoute(
      fields({ channelId: identifier, running: nullable(running), perRequest: nullable(perRequest) }),
      snapshot,
    ),
  ],
]);
