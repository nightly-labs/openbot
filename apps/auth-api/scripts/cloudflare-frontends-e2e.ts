import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  isNewerMobileVersion,
  MOBILE_CHANGELOG_PATH,
  parseMobileReleaseNotes,
} from "@openbot/contracts/mobile-features";
import { createTestHarness } from "wrangler";
import { parseChangelog } from "../src/lib/changelog";
import { CONTENT_COLLECTIONS } from "../src/lib/content";
import { articlePath } from "../src/lib/content-collection";

const root = resolve(import.meta.dirname, "../../..");
const report = join(root, ".openbot-build/cloudflare-frontends");
const checks: { path: string; status: number }[] = [];

async function check(response: Pick<Response, "status" | "text">, path: string, expected: number) {
  assert.equal(response.status, expected, path);
  checks.push({ path, status: response.status });
  return response.text();
}

if (process.argv.includes("--preview")) {
  const preview = createTestHarness({ root, workers: [{ configPath: "apps/auth-api/dist/server/wrangler.json" }] });
  try {
    await preview.listen();
    const response = await preview.getWorker().fetch("https://preview.example.test/api/browser/session");
    const body = await check(response, "/api/browser/session", 401);
    assert.match(body, /"sign_in_required"/u);
  } finally {
    await preview.close();
  }
  await mkdir(report, { recursive: true });
  await writeFile(join(report, "preview.json"), JSON.stringify(checks, null, 2));
  process.exit(0);
}

const web = createTestHarness({ root, workers: [{ configPath: "apps/web/wrangler.jsonc" }] });
try {
  const { url } = await web.listen();
  for (const path of ["/app", "/app?invite=example"]) {
    const response = await fetch(new URL(path, url), { redirect: "manual" });
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("x-frame-options"), "DENY");
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    const html = await check(response, path, 200);
    const script = /src="(\/app-assets\/assets\/[^"]+\.js)"/u.exec(html)?.[1];
    assert.ok(script);
    const asset = await fetch(new URL(script, url));
    assert.match(asset.headers.get("content-type") ?? "", /javascript/);
    await check(asset, script, 200);
  }
  await check(await fetch(new URL("/api/browser/live", url)), "/api/browser/live", 404);
} finally {
  await web.close();
}

const site = createTestHarness({
  root,
  workers: [
    { configPath: "apps/landing/dist/server/wrangler.json" },
    {
      configPath: "apps/auth-api/dist/server/wrangler.json",
      bindingOverrides: { EMAIL_RELAY: "openbot-auth-api", MEDIA_GATEWAY: "openbot-auth-api" },
      secrets: {
        EMAIL_SMTP_PASSWORD: "test",
        SKILLS_ADMIN_TOKEN: "test",
        SITE_REPORT_HASH_SECRET: "test",
        REMOTE_TICKET_PRIVATE_JWK: "{}",
        REMOTE_TICKET_PUBLIC_JWKS: "{}",
        REMOTE_AUTH_WEBHOOK_SECRET: "test",
      },
    },
  ],
});
try {
  const { url } = await site.listen();
  for (const collection of CONTENT_COLLECTIONS) {
    const paths = [
      collection.indexRoute,
      ...collection.articles.map((article) => articlePath(collection, article.slug)),
    ];
    for (const path of paths) {
      const file = await readFile(join(root, "apps/landing/dist/client", `${path}.html`), "utf8");
      const response = await fetch(new URL(path, url), { redirect: "manual" });
      assert.equal(response.headers.get("x-content-type-options"), "nosniff");
      const body = await check(response, path, 200);
      assert.ok(body === file, `The static page did not reach the client at ${path}.`);
    }
  }
  const account = site.getWorker("openbot-auth-api");
  for (const path of ["/app", "/app/"]) {
    const link = await account.fetch(`https://api.openbot.run${path}?from=transfer`, { redirect: "manual" });
    assert.equal(link.headers.get("location"), "https://openbot.run/app?from=transfer");
    await check(link, `api.openbot.run${path}`, 308);
  }
  const live = await account.fetch("https://api.openbot.run/health/live");
  assert.deepEqual(JSON.parse(await check(live, "/health/live", 200)), { service: "openbot-auth-api", status: "ok" });
  const mobile = parseChangelog(await readFile(join(root, "apps/mobile/CHANGELOG.md"), "utf8"), { stores: true });
  for (const platform of ["ios", "android"]) {
    const available = mobile.flatMap((release) => {
      const date = release.stores.find((store) => store.store === platform)?.date;
      return date ? [{ version: release.version, date }] : [];
    });
    const previous = available[1];
    assert.ok(previous);
    for (const after of ["", previous.version]) {
      const path = `${MOBILE_CHANGELOG_PATH}?platform=${platform}${after ? `&after=${after}` : ""}`;
      const response = await account.fetch(`https://api.openbot.run${path}`);
      const releases = parseMobileReleaseNotes(JSON.parse(await check(response, path, 200)));
      assert.ok(releases);
      const expected = available.filter(({ version }) => !after || isNewerMobileVersion(version, after));
      assert.deepEqual(
        releases.map(({ version, date }) => ({ version, date })),
        expected.slice(0, 10),
      );
      if (!after) assert.ok(releases.some((release) => release.groups.some((group) => group.items.length > 0)));
    }
  }
  const unsupported = `${MOBILE_CHANGELOG_PATH}?platform=desktop`;
  const empty = await account.fetch(`https://api.openbot.run${unsupported}`);
  assert.deepEqual(JSON.parse(await check(empty, unsupported, 200)), { releases: [] });
  const session = await account.fetch("https://openbot.run/api/browser/session");
  assert.equal(session.headers.get("content-type")?.includes("application/json"), true);
  await check(session, "/api/browser/session", 401);
  const logout = await account.fetch("https://openbot.run/api/browser/logout", {
    method: "POST",
    headers: { Origin: "https://openbot.run", "X-OpenBot-Browser": "1", "Content-Type": "application/json" },
    body: "{}",
  });
  assert.match(logout.headers.get("set-cookie") ?? "", /__Host-openbot-web=;.*Max-Age=0/u);
  assert.deepEqual(JSON.parse(await check(logout, "/api/browser/logout", 200)), { signedOut: true });
  const refused = await account.fetch("https://openbot.run/api/browser/logout", {
    method: "POST",
    headers: { Origin: "https://example.test", "X-OpenBot-Browser": "1", "Content-Type": "application/json" },
    body: "{}",
  });
  await check(refused, "/api/browser/logout", 403);
  const joinPage = await account.fetch("https://openbot.run/join");
  assert.equal(joinPage.headers.get("referrer-policy"), "no-referrer");
  await check(joinPage, "/join", 200);
  await check(await account.fetch("https://openbot.run/pricing"), "/pricing", 200);
  const missingArtifact = await account.fetch("https://openbot.run/artifacts/invalid_label");
  assert.match(missingArtifact.headers.get("cache-control") ?? "", /no-store/u);
  await check(missingArtifact, "/artifacts/invalid_label", 404);
  await check(await account.fetch("https://openbot.run/near/sign"), "/near/sign", 404);
  const publicSite = site.getWorker("openbot-landing");
  for (const path of ["/changelog", "/changelog?platform=mobile"]) {
    await check(await publicSite.fetch(`https://openbot.run${path}`), path, 200);
  }
  await check(await publicSite.fetch("https://openbot.run/app-preview"), "/app-preview", 200);
  await check(await publicSite.fetch("https://openbot.run/health/live"), "/health/live", 404);
} finally {
  await site.close();
}

const siteWithoutAccountMethods = createTestHarness({
  root,
  workers: [{ configPath: "apps/landing/dist/server/wrangler.json", bindingOverrides: { ACCOUNT: "openbot-landing" } }],
});
try {
  await siteWithoutAccountMethods.listen();
  const landing = siteWithoutAccountMethods.getWorker();
  for (const path of ["/pricing", "/credits", "/?ref=abcdefgh"]) {
    const response = await landing.fetch(`https://openbot.run${path}`, { redirect: "manual" });
    await check(response, `without account methods ${path}`, 200);
    if (path === "/credits" || path === "/pricing") assert.equal(response.headers.get("cache-control"), "no-store");
  }
} finally {
  await siteWithoutAccountMethods.close();
}

await mkdir(report, { recursive: true });
await writeFile(join(report, "report.json"), JSON.stringify(checks, null, 2));
