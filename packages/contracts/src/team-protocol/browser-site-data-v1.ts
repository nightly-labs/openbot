import { isDynamicRecord, isString } from "../runtime-values";
import { adminRoute, empty, fields, identifier, type OptionalRouteCodec, string } from "./admin-wire";

export const BROWSER_SITE_DATA_CAPABILITY = "browser-site-data-v1";
export const BROWSER_SITE_DATA_ROUTES = {
  clear: "/v1/browser/site-data/clear",
} as const;

const BROWSER_SITE_DATA_ORIGIN_LIMIT = 2048;

export interface BrowserSiteDataClear {
  tabId: string;
  origin: string;
}

export const BROWSER_SITE_DATA_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [
    BROWSER_SITE_DATA_ROUTES.clear,
    adminRoute(fields({ tabId: identifier, origin: string(BROWSER_SITE_DATA_ORIGIN_LIMIT) }), empty),
  ],
]);

export function decodeBrowserSiteDataClear(input: unknown): BrowserSiteDataClear {
  if (
    !isDynamicRecord(input) ||
    !isString(input.tabId) ||
    !isString(input.origin) ||
    input.tabId.length === 0 ||
    input.origin.length === 0 ||
    input.origin.length > BROWSER_SITE_DATA_ORIGIN_LIMIT
  )
    throw new Error("Invalid browser site data request.");
  return { tabId: input.tabId, origin: input.origin };
}
