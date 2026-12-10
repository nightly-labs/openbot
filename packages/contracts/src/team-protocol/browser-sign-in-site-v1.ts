import type { OptionalRouteCodec } from "./admin-wire";
import { BROWSER_SIGN_IN_STORAGE_IMPORT_CODEC } from "./browser-sign-in-storage-v1";

export const BROWSER_SIGN_IN_SITE_CAPABILITY = "browser-sign-in-site-v1";
export const BROWSER_SIGN_IN_SITE_ROUTES = {
  import: "/v1/browser/sign-in/site",
} as const;

export const BROWSER_SIGN_IN_SITE_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [BROWSER_SIGN_IN_SITE_ROUTES.import, BROWSER_SIGN_IN_STORAGE_IMPORT_CODEC],
]);
