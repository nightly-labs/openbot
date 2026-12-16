import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";

const OUT = resolve(import.meta.dirname, "../.openbot-build/web-client-status-during-connect-e2e");
const STORY = "web-workspace--status-ready-during-connect";
const SEND_TIMEOUT_MS = 15_000;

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
const report: { passed: boolean; checks: typeof checks; error?: string } = { passed: false, checks };

const browser = await chromium.launch(
  browserExecutable ? { executablePath: browserExecutable } : { channel: "chrome" },
);
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`${storybook}/iframe.html?id=${STORY}&viewMode=story`);
  const editor = page.locator(".composer [contenteditable='true']").first();
  await editor.waitFor({ timeout: 300_000 });
  await editor.click();
  await page.keyboard.type("Hello after the server is ready");
  await page.getByRole("button", { name: "Send message", exact: true }).first().waitFor({ timeout: 60_000 });
  const enabled = await page
    .waitForFunction(
      () => {
        const button = document.querySelector('button[aria-label="Send message"]');
        return button instanceof HTMLButtonElement && !button.disabled;
      },
      undefined,
      { timeout: SEND_TIMEOUT_MS },
    )
    .then(
      () => true,
      () => false,
    );
  mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: join(OUT, "composer.png") });
  check("Send turns on when a ready status arrives while the connection opens", enabled);
  report.passed = checks.every((entry) => entry.passed);
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await browser.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  for (const entry of checks) process.stdout.write(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
  process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
  if (!report.passed) process.exitCode = 1;
}
