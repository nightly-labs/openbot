import { serverRequestLocale } from "../lib/request-locale-headers";
import { siteUrlForPage } from "../lib/site-metadata";

const PAGE_CACHE_NAME = "site-pages";
const SHARED_PAGES = new Set([
  "/",
  "/app",
  "/app-preview",
  "/brand",
  "/changelog",
  "/compare",
  "/contact",
  "/download",
  "/guides",
  "/news",
  "/providers",
  "/teams",
]);
const SHARED_PAGE_FAMILIES = /^\/(compare|download|guides|news|plugins|providers)\/[^/]+$/u;
const LOCALIZED_SHARED_PAGES = /^\/[a-z]{2}\/(contact|teams)$/u;
const PAGE_QUERY_KEYS: Readonly<Record<string, readonly string[]>> = { "/": ["ref"], "/changelog": ["platform"] };
const KEY_PREFIX = "/__openbot-page-cache";
const STORED_CACHE_CONTROL = "public, max-age=3600";
const RELEASE_STATUS_PAGES: ReadonlySet<string> = new Set(["/changelog"]);
const RELEASE_STATUS_CACHE_CONTROL = "public, max-age=300";
const ORIGINAL_CACHE_CONTROL = "X-OpenBot-Page-Cache-Control";
const ORIGINAL_VARY = "X-OpenBot-Page-Cache-Vary";
const ABSENT = "-";

export function sharedPageCache(
  request: Request,
  versionId: string | undefined,
  context: Pick<ExecutionContext, "waitUntil"> | undefined,
) {
  if (!context || typeof caches === "undefined") return null;
  const page = sharedPage(request, versionId);
  if (!page) return null;
  const { key, render, storedCacheControl } = page;
  const cache = caches.open(PAGE_CACHE_NAME);
  return {
    render,
    cached: async () => {
      const stored = await cache.then((pages) => pages.match(key)).catch(() => undefined);
      return stored ? servedPage(stored) : undefined;
    },
    remember: (response: Response) => {
      const stored = storablePage(response, storedCacheControl);
      if (stored) context.waitUntil(cache.then((pages) => pages.put(key, stored)).catch(() => undefined));
    },
  };
}

function sharedPage(
  request: Request,
  versionId: string | undefined,
): { key: Request; render: Request; storedCacheControl: string } | null {
  if (request.method !== "GET" || !versionId || request.headers.has("Authorization")) return null;
  const url = new URL(request.url);
  if (!isSharedPage(url.pathname) || readsQuery(url)) return null;
  const locale = serverRequestLocale(request.headers.get("Cookie"), request.headers.get("Accept-Language"));
  const site = encodeURIComponent(siteUrlForPage(url));
  const key = new Request(
    new URL(`${KEY_PREFIX}/${encodeURIComponent(versionId)}/${site}/${locale}${url.pathname}`, url),
  );
  const storedCacheControl = RELEASE_STATUS_PAGES.has(url.pathname)
    ? RELEASE_STATUS_CACHE_CONTROL
    : STORED_CACHE_CONTROL;
  if (url.search === "") return { key, render: request, storedCacheControl };
  const clean = new URL(url);
  clean.search = "";
  return { key, render: new Request(clean, request), storedCacheControl };
}

function isSharedPage(path: string): boolean {
  return SHARED_PAGES.has(path) || SHARED_PAGE_FAMILIES.test(path) || LOCALIZED_SHARED_PAGES.test(path);
}

function readsQuery(url: URL): boolean {
  const keys = PAGE_QUERY_KEYS[url.pathname] ?? [];
  return keys.some((key) => url.searchParams.has(key));
}

function storablePage(response: Response, storedCacheControl: string): Response | null {
  if (
    response.status !== 200 ||
    response.headers.has("Set-Cookie") ||
    !response.headers.get("Content-Type")?.startsWith("text/html")
  ) {
    return null;
  }
  const stored = new Response(response.clone().body, response);
  stored.headers.set(ORIGINAL_CACHE_CONTROL, response.headers.get("Cache-Control") ?? ABSENT);
  stored.headers.set(ORIGINAL_VARY, response.headers.get("Vary") ?? ABSENT);
  stored.headers.set("Cache-Control", storedCacheControl);
  stored.headers.delete("Vary");
  return stored;
}

function servedPage(stored: Response): Response {
  const served = new Response(stored.body, stored);
  restoreHeader(served, "Cache-Control", ORIGINAL_CACHE_CONTROL);
  restoreHeader(served, "Vary", ORIGINAL_VARY);
  served.headers.delete("Age");
  served.headers.delete("CF-Cache-Status");
  return served;
}

function restoreHeader(response: Response, name: string, original: string) {
  const value = response.headers.get(original);
  response.headers.delete(original);
  if (value === null || value === ABSENT) response.headers.delete(name);
  else response.headers.set(name, value);
}
