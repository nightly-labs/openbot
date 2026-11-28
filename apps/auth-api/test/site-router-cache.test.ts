import { hostedSiteBlockKey, hostedSiteDeploymentPrefix, hostedSiteRouteKey } from "@openbot/contracts/hosted-sites";
import { Effect } from "effect";
import { describe, expect, it } from "vitest";
import {
  routeRequest,
  SITE_ASSET_CACHE_CONTROL,
  SITE_METADATA_CACHE_TTL_SECONDS,
  type SiteBucket,
  type SiteObjectBody,
  type SiteRouterEnv,
  type SiteRouterRuntime,
} from "../../site-router/src/index";

function createFakeObject(body: string, etag = '"v1"'): SiteObjectBody {
  const bytes = new TextEncoder().encode(body);
  return {
    size: bytes.byteLength,
    httpEtag: etag,
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(bytes);
        controller.close();
      },
    }),
    json: async () => JSON.parse(body),
  };
}

function createMemoryCache() {
  const entries = new Map<string, Response>();
  const cacheKey = (request: RequestInfo | URL) =>
    typeof request === "string" ? request : request instanceof URL ? request.toString() : request.url;
  const cache: Pick<Cache, "match" | "put"> = {
    match: async (request) => {
      const found = entries.get(cacheKey(request));
      return found ? found.clone() : undefined;
    },
    put: async (request, response) => {
      entries.set(cacheKey(request), response.clone());
    },
  };
  return { cache, keys: () => [...entries.keys()] };
}

function createRuntime() {
  const asset = createMemoryCache();
  const pending: Promise<void>[] = [];
  const runtime: SiteRouterRuntime = {
    assetCache: asset.cache,
    schedule: (work) => {
      pending.push(Effect.runPromise(work));
    },
  };
  return {
    runtime,
    flush: async () => {
      await Promise.all(pending.splice(0));
    },
    cacheKeys: asset.keys,
  };
}

describe("site-router metadata edge cache and asset cache headers", () => {
  it("caches block markers and route manifests per hostname with short TTL and sets bounded asset max-age", async () => {
    const now = 1_700_000_000_000;
    const siteA = "alpha.openbot.site";
    const siteB = "beta.openbot.site";
    const prefixA = hostedSiteDeploymentPrefix("site-a", "dep-1");
    const prefixB = hostedSiteDeploymentPrefix("site-b", "dep-2");
    const cssKeyA = `${prefixA}app.css`;
    const htmlKeyA = `${prefixA}index.html`;
    const cssKeyB = `${prefixB}app.css`;

    const r2Objects = new Map<string, { body: string; etag?: string }>([
      [
        hostedSiteRouteKey(siteA),
        {
          body: JSON.stringify({
            version: 1,
            status: "active",
            siteId: "site-a",
            deploymentId: "dep-1",
            expiresAt: now + 60_000,
            spaFallback: false,
            files: {
              "app.css": { key: cssKeyA, size: 12, mimeType: "text/css" },
              "index.html": { key: htmlKeyA, size: 11, mimeType: "text/html" },
            },
          }),
        },
      ],
      [
        hostedSiteRouteKey(siteB),
        {
          body: JSON.stringify({
            version: 1,
            status: "active",
            siteId: "site-b",
            deploymentId: "dep-2",
            expiresAt: now + 60_000,
            spaFallback: false,
            files: {
              "app.css": { key: cssKeyB, size: 12, mimeType: "text/css" },
            },
          }),
        },
      ],
      [cssKeyA, { body: "body{a:1234}", etag: '"css-a"' }],
      [htmlKeyA, { body: "<h1>hi</h1>", etag: '"html-a"' }],
      [cssKeyB, { body: "body{b:5678}", etag: '"css-b"' }],
    ]);

    const reads: string[] = [];
    const bucket: SiteBucket = {
      get: async (key) => {
        reads.push(key);
        const found = r2Objects.get(key);
        return found ? createFakeObject(found.body, found.etag) : null;
      },
    };
    const env: SiteRouterEnv = { SITES: bucket, SITE_SERVE_ENABLED: "true" };
    const { runtime, flush } = createRuntime();

    const first = await Effect.runPromise(routeRequest(new Request(`https://${siteA}/app.css`), env, now, runtime));
    await flush();
    expect(first.status).toBe(200);
    expect(first.headers.get("Cache-Control")).toBe(SITE_ASSET_CACHE_CONTROL);
    expect(await first.text()).toBe("body{a:1234}");
    expect(reads).toEqual([hostedSiteBlockKey(siteA), hostedSiteRouteKey(siteA), cssKeyA]);

    reads.length = 0;
    const second = await Effect.runPromise(
      routeRequest(new Request(`https://${siteA}/app.css`), env, now + 5_000, runtime),
    );
    await flush();
    expect(second.status).toBe(200);
    expect(second.headers.get("Cache-Control")).toBe(SITE_ASSET_CACHE_CONTROL);
    expect(await second.text()).toBe("body{a:1234}");
    expect(reads).toEqual([]);

    const html = await Effect.runPromise(routeRequest(new Request(`https://${siteA}/`), env, now + 5_000, runtime));
    expect(html.status).toBe(200);
    expect(html.headers.get("Cache-Control")).toBe("no-store");
    expect(reads).toEqual([htmlKeyA]);

    reads.length = 0;
    r2Objects.set(hostedSiteBlockKey(siteB), { body: "blocked" });
    const blockedB = await Effect.runPromise(
      routeRequest(new Request(`https://${siteB}/app.css`), env, now + 5_000, runtime),
    );
    await flush();
    expect(blockedB.status).toBe(451);

    reads.length = 0;
    const stillActiveA = await Effect.runPromise(
      routeRequest(new Request(`https://${siteA}/app.css`), env, now + 10_000, runtime),
    );
    expect(stillActiveA.status).toBe(200);
    expect(reads).toEqual([]);

    r2Objects.set(hostedSiteBlockKey(siteA), { body: "blocked" });
    const afterTtlA = await Effect.runPromise(
      routeRequest(
        new Request(`https://${siteA}/app.css`),
        env,
        now + SITE_METADATA_CACHE_TTL_SECONDS * 1_000 + 1,
        runtime,
      ),
    );
    await flush();
    expect(afterTtlA.status).toBe(451);
  });

  it("enforces manifest expiry immediately even when the route manifest is served from edge cache", async () => {
    const now = 1_700_000_000_000;
    const site = "expiring.openbot.site";
    const prefix = hostedSiteDeploymentPrefix("site-e", "dep-1");
    const cssKey = `${prefix}app.css`;
    const manifest = JSON.stringify({
      version: 1,
      status: "active",
      siteId: "site-e",
      deploymentId: "dep-1",
      expiresAt: now + 5_000,
      spaFallback: false,
      files: {
        "app.css": { key: cssKey, size: 10, mimeType: "text/css" },
      },
    });
    const env: SiteRouterEnv = {
      SITE_SERVE_ENABLED: "true",
      SITES: {
        get: async (key) => {
          if (key === hostedSiteRouteKey(site)) return createFakeObject(manifest);
          if (key === cssKey) return createFakeObject("body{c:1;}", '"css-e"');
          return null;
        },
      },
    };
    const { runtime, flush } = createRuntime();

    const active = await Effect.runPromise(routeRequest(new Request(`https://${site}/app.css`), env, now, runtime));
    await flush();
    expect(active.status).toBe(200);

    const expired = await Effect.runPromise(
      routeRequest(new Request(`https://${site}/app.css`), env, now + 5_000, runtime),
    );
    expect(expired.status).toBe(410);
  });
});
