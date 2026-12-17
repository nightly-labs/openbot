import {
  isNotificationRules,
  knownNotificationKinds,
  NOTIFICATION_AWAY_SECONDS,
  NOTIFICATION_EXCEPTION_LIMIT,
  NOTIFICATION_RULE_LEVELS,
  NOTIFICATION_SCOPES,
  type NotificationRules,
} from "../ipc-notification-rules";
import { isDynamicRecord } from "../runtime-values";
import {
  type AdminDecoder,
  adminRoute,
  boolean,
  count,
  empty,
  fields,
  identifier,
  list,
  nullable,
  type OptionalRouteCodec,
  oneOf,
} from "./admin-wire";

export const NOTIFICATION_RULES_CAPABILITY = "notification-rules-v1";
export const NOTIFICATION_ONLY_MY_AGENTS_CAPABILITY = "notification-only-my-agents-v1";

export const NOTIFICATION_RULES_ROUTES = {
  read: "/v1/notification-rules",
  defaults: "/v1/notification-rules/defaults",
  exception: "/v1/notification-rules/exception",
  removeException: "/v1/notification-rules/exception/remove",
} as const;

const kinds: AdminDecoder = (value) => {
  const known = knownNotificationKinds(value);
  if (!known) throw new Error("Invalid notification kinds.");
  return known;
};
const awaySeconds: AdminDecoder = (value) => {
  if (!NOTIFICATION_AWAY_SECONDS.some((seconds) => seconds === value)) throw new Error("Invalid away time.");
  return count(value);
};
const devices = fields({ computer: boolean, phone: boolean });
const mute = nullable(fields({ until: nullable(count) }));
const defaults = fields(
  { kinds, phoneOnlyWhenAway: boolean, awayAfterSeconds: awaySeconds, updatedAt: count },
  { onlyMyAgents: boolean },
);
const exception = fields({
  scope: oneOf(...NOTIFICATION_SCOPES),
  id: identifier,
  level: oneOf(...NOTIFICATION_RULE_LEVELS),
  kinds,
  devices,
  mute,
});
const rules = fields(
  { saved: boolean, defaults, exceptions: list(exception, NOTIFICATION_EXCEPTION_LIMIT) },
  { otherMembersAgentIds: list(identifier, NOTIFICATION_EXCEPTION_LIMIT) },
);
const exact =
  (names: string[], decode: AdminDecoder): AdminDecoder =>
  (input) => {
    if (!isDynamicRecord(input) || Object.keys(input).some((key) => !names.includes(key)))
      throw new Error("Invalid notification rules request.");
    return decode(input);
  };

export type NotificationRulesEvent = { type: "notification-rules-changed"; rules: NotificationRules };

export function notificationRulesEvent(input: unknown): NotificationRulesEvent | null {
  if (!isDynamicRecord(input) || input.type !== "notification-rules-changed") return null;
  const decoded = rules(input.rules);
  if (!isNotificationRules(decoded)) throw new Error("Invalid notification rules event.");
  return { type: "notification-rules-changed", rules: decoded };
}

export const NOTIFICATION_RULES_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [NOTIFICATION_RULES_ROUTES.read, adminRoute(empty, rules)],
  [NOTIFICATION_RULES_ROUTES.defaults, adminRoute(exact(["defaults"], fields({ defaults })), rules)],
  [NOTIFICATION_RULES_ROUTES.exception, adminRoute(exact(["exception"], fields({ exception })), rules)],
  [
    NOTIFICATION_RULES_ROUTES.removeException,
    adminRoute(exact(["scope", "id"], fields({ scope: oneOf(...NOTIFICATION_SCOPES), id: identifier })), rules),
  ],
]);
