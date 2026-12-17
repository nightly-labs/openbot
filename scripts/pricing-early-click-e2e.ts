import assert from "node:assert/strict";
import { type ChildProcess, spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import { type Browser, chromium, type Page, type Route } from "playwright-core";

const logger = createOpenBotLogger("pricing-early-click-e2e");

const ROOT = resolve(import.meta.dirname, "..");
const OUT = resolve(ROOT, ".openbot-build/pricing-early-click");
const option = (name: string) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const browserExecutable = option("browser-executable");
const givenOrigin = option("origin");
const SITE_START_TIMEOUT_MS = 180_000;
const HYDRATION_TIMEOUT_MS = 120_000;

interface Target {
  value: string;
  nth: number;
}

const EARLY_CLICKS: Target[] = [
  { value: "month", nth: 0 },
  { value: "usd", nth: 0 },
  { value: "pro", nth: 0 },
  { value: "starter", nth: 1 },
];

const READY_CLICKS: Target[] = [
  { value: "month", nth: 0 },
  { value: "year", nth: 0 },
  { value: "usd", nth: 0 },
  { value: "eur", nth: 0 },
  { value: "pro", nth: 0 },
  { value: "standard", nth: 0 },
  { value: "starter", nth: 1 },
  { value: "team", nth: 0 },
  { value: "none", nth: 1 },
];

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
    const timer = setTimeout(
      () => fail(new Error("The site's development server did not listen in time.")),
      SITE_START_TIMEOUT_MS,
    );
    const read = (chunk: Buffer) => {
      output += chunk.toString();
      if (output.includes(address)) {
        clearTimeout(timer);
        done();
      }
    };
    child.stdout?.on("data", read);
    child.stderr?.on("data", read);
    child.once("exit", () => fail(new Error("The site's development server stopped before it listened.")));
  });
}

const checkedValues = (page: Page) =>
  page.locator("input[type=radio]:checked").evaluateAll((inputs) => inputs.map((input) => input.getAttribute("value")));

declare global {
  interface Window {
    _$HY?: { events: readonly unknown[] | null };
  }
}

const hydrated = () => window._$HY?.events === null;

const isChecked = (target: Target) => {
  const inputs = document.querySelectorAll<HTMLInputElement>(`input[type=radio][value="${target.value}"]`);
  return inputs[target.nth]?.checked === true;
};

const totalText = (page: Page) => page.locator(".order-form-summary").first().innerText();

function optionLabel(page: Page, target: Target) {
  return page
    .locator(`input[type=radio][value="${target.value}"]`)
    .nth(target.nth)
    .locator("xpath=following-sibling::label[1]");
}

async function clickOption(page: Page, target: Target) {
  const label = optionLabel(page, target);
  await label.scrollIntoViewIfNeeded();
  const box = await label.boundingBox();
  assert.ok(box, `No visible label for ${target.value}`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

async function earlyClicks(browser: Browser, origin: string) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  const held: Route[] = [];
  let released = false;
  await page.route("**/*", (route) => {
    if (route.request().resourceType() !== "script" || released) return route.continue();
    held.push(route);
    return undefined;
  });
  await page.goto(`${origin}/pricing`, { waitUntil: "commit" });
  for (const click of EARLY_CLICKS) await optionLabel(page, click).waitFor({ timeout: HYDRATION_TIMEOUT_MS });
  assert.equal(
    await page.evaluate(() => Array.isArray(window._$HY?.events)),
    true,
    "The page has no hydration event capture",
  );
  const before = await checkedValues(page);
  const totalBefore = await totalText(page);
  for (const click of EARLY_CLICKS) {
    assert.equal(await page.evaluate(isChecked, click), false, `${click.value} is already selected`);
    await clickOption(page, click);
  }
  const beforeRelease = await checkedValues(page);
  assert.deepEqual(beforeRelease, before, "A click changed the selection before the page scripts ran");
  await page.screenshot({ path: resolve(OUT, "before-scripts.png") });
  released = true;
  for (const route of held.splice(0)) await route.continue();
  await page.waitForFunction(
    (targets) =>
      targets.every(
        (target) =>
          document.querySelectorAll<HTMLInputElement>(`input[type=radio][value="${target.value}"]`)[target.nth]
            ?.checked === true,
      ),
    EARLY_CLICKS,
    { timeout: HYDRATION_TIMEOUT_MS },
  );
  const after = await checkedValues(page);
  const totalAfter = await totalText(page);
  assert.notEqual(totalAfter, totalBefore, "The prices did not change after the early clicks");
  await page.screenshot({ path: resolve(OUT, "after-scripts.png"), fullPage: true });
  await context.close();
  return { before, beforeRelease, after, pricesChanged: totalAfter !== totalBefore, errors };
}

async function readyClicks(browser: Browser, origin: string) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${origin}/pricing`, { waitUntil: "load" });
  await page.waitForFunction(hydrated, undefined, { timeout: HYDRATION_TIMEOUT_MS });
  const steps: { value: string; checked: (string | null)[] }[] = [];
  for (const target of READY_CLICKS) {
    await clickOption(page, target);
    await page.waitForFunction(isChecked, target, { timeout: 10_000 });
    steps.push({ value: target.value, checked: await checkedValues(page) });
  }
  await context.close();
  return steps;
}

const port = givenOrigin ? 0 : await freePort();
const origin = givenOrigin ?? `http://127.0.0.1:${port}`;
const site = givenOrigin
  ? null
  : spawn(
      process.execPath,
      [
        resolve(ROOT, "scripts/run-development.ts"),
        "api",
        "--host",
        "127.0.0.1",
        "--port",
        String(port),
        "--strictPort",
      ],
      { cwd: ROOT, env: { ...process.env, NO_COLOR: "1" }, stdio: ["ignore", "pipe", "pipe"] },
    );
let siteOutput = "";
site?.stdout?.on("data", (chunk: Buffer) => {
  siteOutput += chunk.toString();
});
site?.stderr?.on("data", (chunk: Buffer) => {
  siteOutput += chunk.toString();
});

try {
  if (site) await waitForSite(site, origin);
  const browser = await chromium.launch(browserExecutable ? { executablePath: browserExecutable } : {});
  try {
    const early = await earlyClicks(browser, origin);
    const ready = await readyClicks(browser, origin);
    const report = { origin, early, ready, screenshots: ["before-scripts.png", "after-scripts.png"] };
    writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
    logger.info(`Passed. Report: ${resolve(OUT, "report.json")}`);
  } finally {
    await browser.close();
  }
} catch (error) {
  if (site) writeFileSync(resolve(OUT, "site-output.log"), siteOutput);
  throw error;
} finally {
  if (site) {
    const running = site.exitCode === null && site.signalCode === null;
    const exited = new Promise<void>((done) => (running ? site.once("exit", () => done()) : done()));
    site.kill("SIGTERM");
    await exited;
  }
}
