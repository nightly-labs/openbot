import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium, type Page } from "playwright-core";

const OUT = resolve(import.meta.dirname, "../.openbot-build/side-panel-missing-file-e2e");
const STORY = "app--playground";
const WAIT_MS = 15_000;
const OWNER = "Chief";
const OTHER = "Research";
const FILE = "brief.md";
const MISSING_TEXT = `Nothing exists at ${FILE} in the agent workspace.`;
const FILE_TAB = ".conversation-panel .side-panel-file-tab";
const BANNER = ".composer-notice[role=alert]";

function option(name: string): string | undefined {
  return process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
}
const storybook = option("storybook")?.replace(/\/$/, "");
const browserExecutable = option("browser-executable");
assert.ok(storybook, "Pass --storybook=<url> from `bun run storybook`.");

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}
const report: { passed: boolean; checks: typeof checks; errors: string[]; error?: string } = {
  passed: false,
  checks,
  errors: [],
};

async function selectAgent(page: Page, name: string): Promise<void> {
  await page.locator(".sidebar").getByText(name, { exact: true }).first().click();
  await page.locator(".conversation-header").getByText(name, { exact: true }).first().waitFor({ timeout: WAIT_MS });
}

async function removeFile(page: Page): Promise<void> {
  await page.evaluate(
    ([file, text]) => {
      const agent = window.openbot.agent;
      const preview = agent.previewWorkspaceFile.bind(agent);
      const list = agent.listWorkspaceDirectory.bind(agent);
      document.documentElement.dataset.e2eMissingReads = "0";
      agent.previewWorkspaceFile = (input) => (input.path === file ? Promise.reject(new Error(text)) : preview(input));
      agent.listWorkspaceDirectory = (input) => {
        if (input.path !== file) return list(input);
        document.documentElement.dataset.e2eMissingReads = String(
          Number(document.documentElement.dataset.e2eMissingReads ?? "0") + 1,
        );
        return Promise.reject(new Error(text));
      };
    },
    [FILE, MISSING_TEXT] as const,
  );
}

function missingReads(page: Page): Promise<number> {
  return page.evaluate(() => Number(document.documentElement.dataset.e2eMissingReads ?? "0"));
}

async function readsReach(page: Page, count: number): Promise<number> {
  await page
    .waitForFunction((want) => Number(document.documentElement.dataset.e2eMissingReads ?? "0") >= want, count, {
      timeout: WAIT_MS,
    })
    .catch(() => undefined);
  await page.evaluate(
    () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  );
  return missingReads(page);
}

async function bannerTexts(page: Page): Promise<string[]> {
  return (await page.locator(BANNER).allInnerTexts()).map((text) => text.trim());
}

async function shot(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: join(OUT, `${name}.png`) });
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(
  browserExecutable ? { executablePath: browserExecutable } : { channel: "chrome" },
);
try {
  const page = await browser.newPage({ viewport: { width: 1700, height: 900 } });
  page.on("pageerror", (error) => report.errors.push(error.stack ?? String(error)));
  await page.goto(`${storybook}/iframe.html?id=${STORY}&viewMode=story`, { timeout: 120_000 });
  await page.locator(".side-panel-toggle").waitFor({ timeout: 60_000 });
  await selectAgent(page, OWNER);

  await page.locator(".side-panel-toggle").click();
  await page.getByRole("button", { name: "Open Files" }).click();
  await page.getByRole("button", { name: "Workspace folder" }).click();
  await page.locator(".conversation-panel").getByText(FILE, { exact: true }).first().click();
  const tab = page.locator(FILE_TAB).filter({ hasText: FILE });
  await tab.waitFor({ timeout: WAIT_MS });
  await page.locator(`${FILE_TAB}[data-selected="true"]`).filter({ hasText: FILE }).waitFor({ timeout: WAIT_MS });
  check("setup: the workspace file opens in a side panel tab", (await tab.count()) === 1);

  await removeFile(page);
  await selectAgent(page, OTHER);
  await selectAgent(page, OWNER);
  const restoreReads = await readsReach(page, 1);
  check("agent switch: the app reads the saved tab again", restoreReads >= 1, { restoreReads });
  const afterRestore = await bannerTexts(page);
  check(
    "agent switch: a saved tab whose file is missing shows no chat error",
    !afterRestore.some((text) => text.includes(FILE)),
    afterRestore,
  );
  check("agent switch: the missing tab stays in the side panel", (await tab.count()) === 1);
  await shot(page, "after-agent-switch");

  await tab.locator(".side-panel-tab-select").click();
  await page
    .locator(BANNER)
    .filter({ hasText: FILE })
    .first()
    .waitFor({ timeout: WAIT_MS })
    .catch(() => undefined);
  const afterClick = await bannerTexts(page);
  check(
    "tab click: a missing file still shows the chat error",
    afterClick.some((text) => text.includes(FILE)),
    afterClick,
  );
  await shot(page, "after-tab-click");

  check("no page errors", report.errors.length === 0, report.errors);
  report.passed = checks.every((entry) => entry.passed);
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await browser.close();
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  for (const entry of checks) process.stdout.write(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
  process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
  if (!report.passed) process.exitCode = 1;
}
