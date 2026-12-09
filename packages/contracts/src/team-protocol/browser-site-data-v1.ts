import { adminRoute, empty, fields, identifier, type OptionalRouteCodec } from "./admin-wire";

export const BROWSER_SITE_DATA_CAPABILITY = "browser-site-data-v1";
export const BROWSER_SITE_DATA_ROUTES = {
  clear: "/v1/browser/site-data/clear",
} as const;

export const BROWSER_SITE_DATA_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [BROWSER_SITE_DATA_ROUTES.clear, adminRoute(fields({ tabId: identifier }), empty)],
]);
