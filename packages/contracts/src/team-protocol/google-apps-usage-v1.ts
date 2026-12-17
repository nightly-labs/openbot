import {
  decodeGoogleAppsUsage,
  GOOGLE_APPS_STOPS,
  type GoogleAppsUsage,
  isGoogleAppsLimit,
  isGoogleAppsMonth,
} from "../google-apps-usage";
import {
  type AdminDecoder,
  adminRoute,
  count,
  empty,
  fields,
  nullable,
  type OptionalRouteCodec,
  oneOf,
} from "./admin-wire";

export const GOOGLE_APPS_USAGE_CAPABILITY = "google-apps-usage-v1";

export const GOOGLE_APPS_USAGE_ROUTES = {
  usage: "/v1/admin/host/google-apps-usage",
  limit: "/v1/admin/host/google-apps-usage/limit",
} as const;

const month: AdminDecoder = (value) => {
  if (!isGoogleAppsMonth(value)) throw new Error("Invalid Google apps month.");
  return value;
};

const limit: AdminDecoder = (value) => {
  if (!isGoogleAppsLimit(value)) throw new Error("Invalid Google apps limit.");
  return value;
};

const snapshot = fields({
  month,
  resetsAt: count,
  freeCalls: count,
  callsPerCredit: count,
  calls: fields({ gmail: count, calendar: count, drive: count }),
  paidCredits: count,
  limitCredits: nullable(limit),
  stopped: nullable(oneOf(...GOOGLE_APPS_STOPS)),
});

export const GOOGLE_APPS_USAGE_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [GOOGLE_APPS_USAGE_ROUTES.usage, adminRoute(empty, snapshot)],
  [GOOGLE_APPS_USAGE_ROUTES.limit, adminRoute(fields({ limitCredits: nullable(limit) }), snapshot)],
]);

export function decodeGoogleAppsUsageResponse(value: unknown): GoogleAppsUsage {
  return decodeGoogleAppsUsage(value);
}
