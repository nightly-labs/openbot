import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";

const output = resolve(import.meta.dirname, "../.openbot-build/notification-levels-refresh-e2e");
const storybook = process.argv.find((arg) => arg.startsWith("--storybook="))?.slice("--storybook=".length);
assert.ok(storybook, "Pass --storybook=<url> with the URL reported by bun run storybook.");
const browser = await chromium.launch({ channel: "chrome" });
let passed = false;
try {
  const page = await browser.newPage();
  await page.goto(`${storybook}/iframe.html?id=settings-notification-matrix--stale-level-read&viewMode=story`);
  await page.getByRole("button", { name: "Release delayed agent list" }).click();
  const row = page.getByRole("tablist", { name: "Notifications from Notification fixture agent" });
  await row.waitFor();
  assert.equal(await row.getByRole("tab", { name: "Nothing" }).getAttribute("aria-selected"), "true");
  assert.equal(await row.getByRole("tab", { name: "All" }).getAttribute("aria-selected"), "false");
  passed = true;
} finally {
  await browser.close();
  mkdirSync(output, { recursive: true });
  writeFileSync(resolve(output, "report.json"), `${JSON.stringify({ passed }, null, 2)}\n`);
}
