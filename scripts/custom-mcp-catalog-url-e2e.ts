import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { type Browser, chromium, type Locator, type Page } from "playwright-core";

const OUT = resolve(import.meta.dirname, "../.openbot-build/custom-mcp-catalog-url-e2e");
const LOCAL_STORY = "app--playground";
const JOINED_STORY = "app--joined-server-without-mcp-accounts";
const CONTEXT7_URL = "https://mcp.context7.com/mcp";
const LINEAR_URL = "https://mcp.linear.app/mcp";
const COMPOSIO_URL = "https://connect.composio.dev/mcp";
const MISSING = "This plugin is not in the OpenBot catalog.";

interface Header {
  key: string;
  value: string;
}

interface CustomServer {
  name: string;
  url: string;
  header?: Header;
}

function option(name: string): string | undefined {
  return process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
}

function git(args: string[]): string {
  try {
    return execFileSync("git", args, { cwd: resolve(import.meta.dirname, ".."), encoding: "utf8" }).trim();
  } catch {
    return "";
  }
}

const storybook = option("storybook")?.replace(/\/$/, "");
const browserExecutable = option("browser-executable");

interface Check {
  scenario: string;
  name: string;
  passed: boolean;
  detail?: unknown;
}

interface Report {
  passed: boolean;
  commit: string;
  branch: string;
  uncommitted: string[];
  storybook: string | null;
  stories: string[];
  checks: Check[];
  error: string | null;
}

const checks: Check[] = [];
const report: Report = {
  passed: false,
  commit: git(["rev-parse", "HEAD"]),
  branch: git(["rev-parse", "--abbrev-ref", "HEAD"]),
  uncommitted: git(["status", "--porcelain"]).split("\n").filter(Boolean),
  storybook: storybook ?? null,
  stories: [LOCAL_STORY, JOINED_STORY],
  checks,
  error: null,
};

function checker(scenario: string) {
  return (name: string, passed: boolean, detail?: unknown) => {
    checks.push({ scenario, name, passed, ...(detail === undefined ? {} : { detail }) });
  };
}

async function settled(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const running = document
      .getAnimations()
      .filter((animation) => animation.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY);
    await Promise.all(running.map((animation) => animation.finished.catch(() => undefined)));
  });
}

async function shot(page: Page, name: string): Promise<void> {
  await settled(page);
  await page.screenshot({ path: join(OUT, `${name}.png`) });
}

async function openMarketplace(browser: Browser, story: string): Promise<{ page: Page; marketplace: Locator }> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  await page.goto(`${storybook}/iframe.html?id=${story}&viewMode=story`);
  await page
    .getByRole("navigation", { name: "Pages", exact: true })
    .getByRole("button", { name: "Marketplace", exact: true })
    .click({ timeout: 120_000 });
  const marketplace = page.getByRole("region", { name: "Marketplace", exact: true });
  await marketplace.waitFor();
  return { page, marketplace };
}

function confirmation(page: Page): Locator {
  return page.locator("[role='dialog'], [role='alertdialog']");
}

function appRow(marketplace: Locator, name: string): Locator {
  return marketplace.locator(`.marketplace-app-row-hit[aria-label="Open ${name}"]`);
}

async function heading(marketplace: Locator): Promise<string> {
  const title = marketplace.locator(".marketplace-view h3").first();
  await title.waitFor();
  return (await title.innerText()).trim();
}

async function headerTitle(page: Page): Promise<string> {
  const title = page.locator(".skills-marketplace-topbar .page-header-title");
  await title.waitFor();
  return (await title.innerText()).trim();
}

async function opened(page: Page, marketplace: Locator, name: string): Promise<boolean> {
  return (await heading(marketplace)) === name && (await headerTitle(page)) === name;
}

async function missingShown(marketplace: Locator): Promise<boolean> {
  return (await marketplace.getByText(MISSING, { exact: true }).count()) > 0;
}

async function backToApps(marketplace: Locator): Promise<void> {
  const crumb = marketplace
    .getByRole("navigation", { name: "Location" })
    .getByRole("button", { name: "Apps", exact: true });
  await crumb.click();
  await crumb.waitFor({ state: "detached" });
}

async function openCatalogApp(marketplace: Locator, name: string): Promise<void> {
  await marketplace.getByRole("searchbox").fill(name);
  await appRow(marketplace, name).first().click();
  await marketplace.locator(".marketplace-app-page").waitFor();
}

async function connectCatalogApp(marketplace: Locator, name: string): Promise<void> {
  await openCatalogApp(marketplace, name);
  const connect = marketplace.getByRole("button", { name: `Connect ${name}`, exact: true });
  await connect.click();
  await connect.waitFor({ state: "detached", timeout: 30_000 });
  await backToApps(marketplace);
  await marketplace.getByRole("searchbox").fill("");
}

async function fillHeader(marketplace: Locator, header: Header): Promise<void> {
  const value = marketplace.getByLabel("Header 1 value", { exact: true });
  if ((await value.count()) === 0) await marketplace.getByRole("button", { name: "Add header", exact: true }).click();
  await marketplace.getByLabel("Header 1 key", { exact: true }).fill(header.key);
  await value.fill(header.value);
}

async function saveForm(page: Page, marketplace: Locator): Promise<void> {
  await marketplace.getByRole("button", { name: "Test connection", exact: true }).click();
  await page.waitForFunction(
    () => document.querySelector(".marketplace-server-page [aria-busy='true']") === null,
    undefined,
    { timeout: 30_000 },
  );
  await marketplace.getByRole("button", { name: "Save", exact: true }).click();
  await marketplace.locator(".marketplace-server-page").waitFor({ state: "detached", timeout: 30_000 });
  await marketplace.locator(".marketplace-app-page").waitFor();
}

async function addCustomServer(page: Page, marketplace: Locator, server: CustomServer): Promise<void> {
  await marketplace.getByRole("button", { name: "Add custom", exact: true }).click();
  await marketplace.getByRole("tab", { name: "Streamable HTTP", exact: true }).click();
  await marketplace.getByLabel("Name", { exact: true }).fill(server.name);
  await marketplace.getByLabel("Server URL", { exact: true }).fill(server.url);
  if (server.header) await fillHeader(marketplace, server.header);
  await saveForm(page, marketplace);
}

async function readForm(marketplace: Locator): Promise<{ url: string; header: string | null }> {
  await marketplace.getByRole("button", { name: "Edit", exact: true }).click();
  await marketplace.locator(".marketplace-server-page").waitFor();
  const value = marketplace.getByLabel("Header 1 value", { exact: true });
  return {
    url: await marketplace.getByLabel("Server URL", { exact: true }).inputValue(),
    header: (await value.count()) > 0 ? await value.inputValue() : null,
  };
}

async function currentNavItems(marketplace: Locator): Promise<string[]> {
  return marketplace
    .locator(".marketplace-nav [aria-current='page']")
    .evaluateAll((items) => items.map((item) => item.textContent?.trim() ?? ""));
}

async function customPageOpen(marketplace: Locator): Promise<boolean> {
  return (await marketplace.locator(".marketplace-custom-page").count()) === 1;
}

async function scenario(
  browser: Browser,
  name: string,
  story: string,
  steps: (page: Page, m: Locator) => Promise<void>,
) {
  const check = checker(name);
  const { page, marketplace } = await openMarketplace(browser, story);
  try {
    await steps(page, marketplace);
  } catch (error) {
    await page.screenshot({ path: join(OUT, `${name}-failure.png`) }).catch(() => undefined);
    check("the scenario completes", false, error instanceof Error ? error.message : String(error));
  } finally {
    await page.close();
  }
}

async function contextHeadersAfterConnect(browser: Browser) {
  const name = "1-context7-connected";
  const check = checker(name);
  const custom = {
    name: "Context7 with headers",
    url: CONTEXT7_URL,
    header: { key: "CONTEXT7_API_KEY", value: "first" },
  };
  await scenario(browser, name, LOCAL_STORY, async (page, marketplace) => {
    await connectCatalogApp(marketplace, "Context7");
    await addCustomServer(page, marketplace, custom);
    await shot(page, `${name}-a-after-save`);
    check("Save does not show the missing plugin message", !(await missingShown(marketplace)));
    check(
      "Save opens the saved custom server",
      (await opened(page, marketplace, custom.name)) && (await customPageOpen(marketplace)),
    );
    const current = await currentNavItems(marketplace);
    check(
      "the side panel marks the custom server as the current page",
      current.length === 1 && current[0] === custom.name,
      current,
    );

    const before = await readForm(marketplace);
    check("Edit shows the saved header", before.header === "first", before);
    await fillHeader(marketplace, { key: custom.header.key, value: "second" });
    await saveForm(page, marketplace);
    check(
      "Save after Edit returns to the custom server",
      (await opened(page, marketplace, custom.name)) && (await customPageOpen(marketplace)),
    );
    const after = await readForm(marketplace);
    await shot(page, `${name}-b-edited-header`);
    check("the changed header is saved", after.header === "second", after);
    await marketplace
      .getByRole("navigation", { name: "Location" })
      .getByRole("button", { name: custom.name, exact: true })
      .click();
    await marketplace.locator(".marketplace-custom-page").waitFor();

    const toggle = marketplace.getByRole("switch", { name: `Enable ${custom.name}`, exact: true });
    const control = marketplace.locator(".ui-switch", {
      has: page.getByRole("switch", { name: `Enable ${custom.name}`, exact: true }),
    });
    const turned = (checked: string) =>
      page.waitForFunction(
        ([label, value]) =>
          document.querySelector(`[role='switch'][aria-label='${label}']`)?.getAttribute("aria-checked") === value,
        [`Enable ${custom.name}`, checked],
      );
    await control.click();
    await turned("false");
    await marketplace.locator(".marketplace-custom-page").getByText("Disabled", { exact: true }).first().waitFor();
    check("the switch turns the server off", (await toggle.getAttribute("aria-checked")) === "false");
    await shot(page, `${name}-c-disabled`);
    await control.click();
    await turned("true");
    await marketplace.locator(".marketplace-custom-page").getByText("Enabled", { exact: true }).first().waitFor();
    check("the switch turns the server on", (await toggle.getAttribute("aria-checked")) === "true");

    await backToApps(marketplace);
    await marketplace.getByRole("searchbox").fill(custom.name);
    check("the Apps list shows the custom server", (await appRow(marketplace, custom.name).count()) === 1);
    await marketplace.getByRole("searchbox").fill("");

    await openCatalogApp(marketplace, "Context7");
    const pluginText = await marketplace.locator(".marketplace-app-page").innerText();
    await shot(page, `${name}-d-context7-page`);
    check("Context7 does not take the custom server", !pluginText.includes(custom.name));
    check(
      "Context7 keeps its own connection",
      (await marketplace.getByRole("button", { name: "Connect Context7", exact: true }).count()) === 0,
    );
    await backToApps(marketplace);

    await openCatalogApp(marketplace, custom.name);
    await marketplace.locator(".marketplace-custom-page").getByRole("button", { name: "Remove", exact: true }).click();
    await confirmation(page).getByRole("button", { name: "Remove", exact: true }).click();
    await marketplace.locator(".marketplace-custom-page").waitFor({ state: "detached" });
    await marketplace.getByRole("searchbox").fill(custom.name);
    await shot(page, `${name}-e-removed`);
    check("Remove deletes the custom server", (await appRow(marketplace, custom.name).count()) === 0);
    check("Remove does not show the missing plugin message", !(await missingShown(marketplace)));
  });
}

async function catalogNameWithHeaders(browser: Browser) {
  const name = "2-catalog-name";
  const check = checker(name);
  const custom = { name: "context7", url: CONTEXT7_URL, header: { key: "CONTEXT7_API_KEY", value: "own-key" } };
  await scenario(browser, name, LOCAL_STORY, async (page, marketplace) => {
    await addCustomServer(page, marketplace, custom);
    await shot(page, `${name}-a-after-save`);
    check("Save does not show the missing plugin message", !(await missingShown(marketplace)));
    check(
      "Save opens a custom server, not the Context7 app",
      (await customPageOpen(marketplace)) && (await opened(page, marketplace, custom.name)),
    );
    const form = await readForm(marketplace);
    check("Edit shows the saved header", form.header === custom.header.value, form);
    await backToApps(marketplace);
    await openCatalogApp(marketplace, "Context7");
    check(
      "Context7 stays not connected",
      (await marketplace.getByRole("button", { name: "Connect Context7", exact: true }).count()) === 1,
    );
  });
}

async function linearWithHeaders(browser: Browser) {
  const name = "3-linear-headers";
  const check = checker(name);
  const custom = { name: "Linear with token", url: LINEAR_URL, header: { key: "Authorization", value: "Bearer e2e" } };
  await scenario(browser, name, LOCAL_STORY, async (page, marketplace) => {
    await connectCatalogApp(marketplace, "Linear");
    await addCustomServer(page, marketplace, custom);
    await shot(page, `${name}-a-after-save`);
    check("Save does not show the missing plugin message", !(await missingShown(marketplace)));
    check(
      "Save opens the custom server, not Linear",
      (await customPageOpen(marketplace)) && (await opened(page, marketplace, custom.name)),
    );
    const form = await readForm(marketplace);
    check("Edit shows the saved header", form.header === custom.header.value, form);
    await backToApps(marketplace);
    await openCatalogApp(marketplace, "Linear");
    const pluginText = await marketplace.locator(".marketplace-app-page").innerText();
    await shot(page, `${name}-b-linear-page`);
    check("Linear does not take the custom server", !pluginText.includes(custom.name));
  });
}

async function linearAccount(browser: Browser) {
  const name = "4-linear-account";
  const check = checker(name);
  const account = { name: "Linear work", url: LINEAR_URL };
  await scenario(browser, name, LOCAL_STORY, async (page, marketplace) => {
    await connectCatalogApp(marketplace, "Linear");
    await addCustomServer(page, marketplace, account);
    await shot(page, `${name}-a-after-save`);
    check("Save does not show the missing plugin message", !(await missingShown(marketplace)));
    const pageText = await marketplace.locator(".marketplace-app-page").innerText();
    check(
      "Save opens the Linear app that holds the new account",
      (await opened(page, marketplace, "Linear")) && pageText.includes(account.name),
    );
    const current = await currentNavItems(marketplace);
    check(
      "the side panel marks one Linear row as the current page",
      current.length === 1 && current[0] === "Linear",
      current,
    );
    await marketplace.locator(".marketplace-nav [aria-current='page']").click();
    await marketplace.getByRole("button", { name: "Add another Linear account", exact: true }).waitFor();
    check(
      "the marked side panel row is the Linear app, not the custom Linear server",
      (await opened(page, marketplace, "Linear")) && !(await customPageOpen(marketplace)),
    );

    await marketplace.getByRole("button", { name: `More actions for ${account.name}`, exact: true }).click();
    await page.getByRole("menuitem", { name: "Remove account", exact: true }).click();
    await confirmation(page).getByRole("button", { name: "Remove account", exact: true }).click();
    await confirmation(page).waitFor({ state: "detached" });
    await marketplace
      .getByRole("button", { name: `More actions for ${account.name}`, exact: true })
      .waitFor({ state: "detached" });
    await shot(page, `${name}-b-account-removed`);
    check("Remove account does not show the missing plugin message", !(await missingShown(marketplace)));
    check("Remove account keeps the Linear page", await opened(page, marketplace, "Linear"));

    await marketplace.getByRole("button", { name: "Disconnect", exact: true }).click();
    await confirmation(page).getByRole("button", { name: "Disconnect", exact: true }).click();
    await marketplace.getByRole("button", { name: "Connect Linear", exact: true }).waitFor({ timeout: 30_000 });
    await shot(page, `${name}-c-disconnected`);
    check("Disconnect does not show the missing plugin message", !(await missingShown(marketplace)));
    check("Disconnect keeps the Linear page", await opened(page, marketplace, "Linear"));
  });
}

async function joinedWithoutAccounts(browser: Browser) {
  const name = "5-joined-no-accounts";
  const check = checker(name);
  const custom = { name: "Linear work", url: LINEAR_URL };
  await scenario(browser, name, JOINED_STORY, async (page, marketplace) => {
    await addCustomServer(page, marketplace, custom);
    await shot(page, `${name}-a-after-save`);
    check("Save does not show the missing plugin message", !(await missingShown(marketplace)));
    check(
      "Save opens the custom server",
      (await customPageOpen(marketplace)) && (await opened(page, marketplace, custom.name)),
    );
    const form = await readForm(marketplace);
    check("the saved server has its own account address", form.url.startsWith(`${LINEAR_URL}#account-`), form);
    await backToApps(marketplace);
    await marketplace.getByRole("searchbox").fill(custom.name);
    check("the Apps list shows the custom server", (await appRow(marketplace, custom.name).count()) === 1);
    await shot(page, `${name}-b-apps-list`);
  });
}

async function composioKeyAccount(browser: Browser) {
  const name = "6-composio-key-account";
  const check = checker(name);
  await scenario(browser, name, LOCAL_STORY, async (page, marketplace) => {
    await openCatalogApp(marketplace, "Composio");
    await marketplace.getByRole("button", { name: "Connect Composio", exact: true }).click();
    const addAccount = marketplace.getByRole("button", { name: "Add another Composio account", exact: true });
    await addAccount.waitFor({ timeout: 30_000 });
    await addAccount.click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Use an API key instead", exact: true }).click();
    await dialog.getByLabel("API key").fill("ck_e2e");
    await dialog.getByRole("button", { name: "Connect", exact: true }).click();
    await dialog.waitFor({ state: "detached", timeout: 30_000 });
    await marketplace.getByText("Composio 2", { exact: true }).first().waitFor();
    await shot(page, `${name}-a-key-account`);
    const pageText = await marketplace.locator(".marketplace-app-page").innerText();
    check(
      "Add account with an API key stays on the Composio page",
      (await opened(page, marketplace, "Composio")) && pageText.includes("Composio 2"),
    );
    await backToApps(marketplace);
    await marketplace.getByRole("searchbox").fill("Composio 2");
    check("the API key account is not a custom server", (await appRow(marketplace, "Composio 2").count()) === 0);
  });
}

async function composioOtherHeader(browser: Browser) {
  const name = "7-composio-other-header";
  const check = checker(name);
  const custom = { name: "composio", url: COMPOSIO_URL, header: { key: "X-Tenant", value: "team-e2e" } };
  await scenario(browser, name, LOCAL_STORY, async (page, marketplace) => {
    await addCustomServer(page, marketplace, custom);
    await shot(page, `${name}-a-after-save`);
    check("Save does not show the missing plugin message", !(await missingShown(marketplace)));
    check(
      "a composio server with another header stays custom",
      (await customPageOpen(marketplace)) && (await opened(page, marketplace, custom.name)),
    );
    const form = await readForm(marketplace);
    check("Edit shows the saved header", form.header === custom.header.value, form);
    await backToApps(marketplace);
    await openCatalogApp(marketplace, "Composio");
    check(
      "Composio stays not connected",
      (await marketplace.getByRole("button", { name: "Connect Composio", exact: true }).count()) === 1,
    );
  });
}

let browser: Browser | undefined;
try {
  assert.ok(storybook, "Pass --storybook=<url> from `bun run storybook`.");
  mkdirSync(OUT, { recursive: true });
  browser = await chromium.launch(
    browserExecutable ? { executablePath: browserExecutable, headless: true } : { headless: true },
  );
  await contextHeadersAfterConnect(browser);
  await catalogNameWithHeaders(browser);
  await linearWithHeaders(browser);
  await linearAccount(browser);
  await joinedWithoutAccounts(browser);
  await composioKeyAccount(browser);
  await composioOtherHeader(browser);
  report.passed = checks.length > 0 && checks.every((entry) => entry.passed);
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await browser?.close().catch(() => undefined);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  for (const entry of checks)
    process.stdout.write(`${entry.passed ? "PASS" : "FAIL"} [${entry.scenario}] ${entry.name}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
  process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
  if (!report.passed) process.exitCode = 1;
}
