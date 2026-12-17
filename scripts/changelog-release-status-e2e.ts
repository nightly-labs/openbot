import assert from "node:assert/strict";
import { type ChildProcess, spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { isNewerRelease } from "@openbot/contracts/release-version";
import { createOpenBotLogger } from "@openbot/logging";
import { chromium } from "playwright-core";

const logger = createOpenBotLogger("changelog-release-status-e2e");

const ROOT = resolve(import.meta.dirname, "..");
const OUT = resolve(ROOT, ".openbot-build/changelog-release-status");
const CHANGELOG = resolve(ROOT, "CHANGELOG.md");
const MANIFEST_URL = "https://github.com/openbot-hub/openbot/releases/latest/download/latest-linux.yml";
const UNPUBLISHED_VERSION = "99.0.0";
const UNPUBLISHED_DATE = "2099-01-01";
const UNPUBLISHED_ANCHOR = "v99-0-0";
const WAIT_MS = 60_000;
const ACTIVE_LATEST = ".changelog-latest .changelog-swap-panel:not([inert]) .changelog-latest-version";
const option = (name: string) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const browserExecutable = option("browser-executable");

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const freePort = () =>
  new Promise<number>((done, fail) => {
    const server = createServer();
    server.once("error", fail);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      assert.ok(address && typeof address === "object");
      server.close(() => done(address.port));
    });
  });

function waitForSite(child: ChildProcess, address: string): Promise<void> {
  return new Promise((done, fail) => {
    let output = "";
    const read = (chunk: Buffer) => {
      output += chunk.toString();
      if (output.includes(address)) done();
    };
    child.stdout?.on("data", read);
    child.stderr?.on("data", read);
    child.once("exit", () => fail(new Error("The site's development server stopped before it listened.")));
  });
}

async function publishedVersion(): Promise<string> {
  const manifest = await (await fetch(MANIFEST_URL)).text();
  const version = /^version:\s*["']?([^\s"']+)["']?\s*$/m.exec(manifest)?.[1];
  assert.ok(version, "The published update manifest has no version.");
  return version;
}

interface ShownPage {
  latest: string | null;
  anchors: string[];
}

async function shownPage(origin: string): Promise<ShownPage> {
  const html = await (await fetch(`${origin}/changelog`)).text();
  const latest = /class="changelog-latest-version"[^>]*>([^<]+)</.exec(html)?.[1]?.trim() ?? null;
  const anchors = [...html.matchAll(/<article[^>]*\bid="(v[0-9-]+)"/g)].map((match) => match[1] ?? "");
  return { latest, anchors };
}

async function waitForSitemapDate(origin: string, date: string): Promise<void> {
  const deadline = Date.now() + WAIT_MS;
  while (Date.now() < deadline) {
    const sitemap = await (await fetch(`${origin}/sitemap.xml`)).text();
    if (sitemap.includes(`<lastmod>${date}`)) return;
    await new Promise((done) => setImmediate(done));
  }
  throw new Error(`The site did not load the changed changelog (no sitemap date ${date}).`);
}

function withUnpublishedSection(source: string): string {
  const unreleased = "## [Unreleased]\n";
  assert.ok(source.includes(unreleased), "CHANGELOG.md has no Unreleased section.");
  return source.replace(
    unreleased,
    `${unreleased}\n## [${UNPUBLISHED_VERSION}] - ${UNPUBLISHED_DATE}\n\n### Fixed\n\n- A release that is not published yet.\n`,
  );
}

const original = readFileSync(CHANGELOG, "utf8");
const port = await freePort();
const origin = `http://127.0.0.1:${port}`;
const site = spawn(
  process.execPath,
  [resolve(ROOT, "scripts/run-development.ts"), "api", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
  { cwd: ROOT, env: { ...process.env, NO_COLOR: "1" }, stdio: ["ignore", "pipe", "pipe"] },
);
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    writeFileSync(CHANGELOG, original);
    site.kill("SIGTERM");
    process.exit(1);
  });
}
let siteOutput = "";
site.stdout?.on("data", (chunk: Buffer) => {
  siteOutput += chunk.toString();
});
site.stderr?.on("data", (chunk: Buffer) => {
  siteOutput += chunk.toString();
});

try {
  await waitForSite(site, origin);
  const published = await publishedVersion();

  const before = await shownPage(origin);
  assert.equal(before.latest, published, "The latest release on /changelog is not the published release.");

  writeFileSync(CHANGELOG, withUnpublishedSection(original));
  await waitForSitemapDate(origin, UNPUBLISHED_DATE);
  const during = await shownPage(origin);
  assert.equal(during.latest, published, "An unpublished release shows as the latest release.");
  assert.ok(!during.anchors.includes(UNPUBLISHED_ANCHOR), "An unpublished release shows on /changelog.");
  assert.ok(
    during.anchors.every((anchor) => !isNewerRelease(anchor.slice(1).replaceAll("-", "."), published)),
    `A release newer than ${published} shows on /changelog: ${during.anchors.slice(0, 3).join(", ")}`,
  );

  const browser = await chromium.launch(
    browserExecutable ? { executablePath: browserExecutable } : { channel: "chrome" },
  );
  const errors: string[] = [];
  let hydrated: { latest: string; mobileLatest: string; unpublished: number };
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.goto(`${origin}/changelog`);
    const latest = page.locator(ACTIVE_LATEST);
    await latest.waitFor();
    await page.getByRole("navigation", { name: "Apps" }).getByRole("link", { name: "Mobile" }).click();
    await page.waitForURL(/platform=mobile/);
    const mobileLatest = (await page.locator(ACTIVE_LATEST).textContent())?.trim() ?? "";
    await page.getByRole("navigation", { name: "Apps" }).getByRole("link", { name: "Desktop" }).click();
    await page.waitForURL((url) => url.searchParams.get("platform") !== "mobile");
    hydrated = {
      latest: (await latest.textContent())?.trim() ?? "",
      mobileLatest,
      unpublished: await page.locator(`#${UNPUBLISHED_ANCHOR}`).count(),
    };
    await page.screenshot({ path: resolve(OUT, "changelog.png") });
  } finally {
    await browser.close();
  }
  assert.equal(hydrated.latest, published, "The page in the browser shows a different latest release.");
  assert.equal(hydrated.unpublished, 0, "The page in the browser shows the unpublished release.");
  assert.ok(hydrated.mobileLatest !== "", "The Mobile tab shows no latest release.");
  assert.deepEqual(errors, [], `The page logged errors: ${errors.join(" | ")}`);

  const report = {
    published,
    before: { latest: before.latest, newest: before.anchors.slice(0, 3) },
    during: { latest: during.latest, newest: during.anchors.slice(0, 3) },
    hydrated,
  };
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  logger.info(`Passed. Report: ${resolve(OUT, "report.json")}`);
} finally {
  writeFileSync(CHANGELOG, original);
  writeFileSync(resolve(OUT, "site-output.log"), siteOutput);
  site.kill("SIGTERM");
}
