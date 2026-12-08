import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, type Page } from "playwright-core";

const OUT = resolve(import.meta.dirname, "../.openbot-build/browser-dock-error-e2e");
const storybook = process.argv.find((arg) => arg.startsWith("--storybook="))?.slice("--storybook=".length);
const browserExecutable = process.argv
  .find((arg) => arg.startsWith("--browser-executable="))
  ?.slice("--browser-executable=".length);
assert.ok(storybook, "Pass --storybook=<url> with the URL that `bun run storybook` reports.");

const STORY_ID = "conversation-browserdock--notes-not-sent";
const HELD = "Chief cannot take messages now. Go back to the chat to see why.";
const LONG = `${"The server refused the message because the request was not valid ".repeat(14)}End`;

interface Report {
  cases: string[];
  error?: string;
  passed: boolean;
}

const report: Report = { cases: [], passed: false };

async function openStory(page: Page, args?: string): Promise<void> {
  const query = args === undefined ? "" : `&args=${args}`;
  await page.goto(`${storybook}/iframe.html?id=${STORY_ID}&viewMode=story${query}`);
  await page.locator(".browser-dock").waitFor({ timeout: 180_000 });
}

async function noteTexts(page: Page): Promise<string[]> {
  return page.locator(".browser-dock-note-text").allTextContents();
}

async function composerInsideWindow(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const composer = document.querySelector(".browser-dock-composer");
    if (!composer) return false;
    const box = composer.getBoundingClientRect();
    return box.left >= 0 && box.right <= window.innerWidth && box.top >= 0;
  });
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(
  browserExecutable ? { executablePath: resolve(browserExecutable), args: ["--no-sandbox"] } : { channel: "chrome" },
);
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 720 } });
  await openStory(page);

  const alert = page.getByRole("alert");
  await alert.waitFor();
  assert.equal((await alert.textContent())?.trim(), HELD);
  assert.deepEqual(await noteTexts(page), ["Make this button larger", "The price here is wrong"]);
  const send = page.getByRole("button", { name: "Send message" });
  assert.ok(await send.isEnabled(), "Send must stay clickable while the box shows why the notes did not go.");
  await page.screenshot({ path: resolve(OUT, "held.png") });
  report.cases.push("The box shows why the notes did not go, keeps both notes, and keeps Send clickable.");

  await openStory(page, "error:!null");
  await page.locator(".browser-dock-note").first().waitFor();
  assert.equal(await alert.count(), 0, "The box must show no error line when there is no reason.");
  assert.deepEqual(await noteTexts(page), ["Make this button larger", "The price here is wrong"]);
  report.cases.push("With no reason, the box shows the notes and no error line.");

  await openStory(page, `error:${encodeURIComponent(LONG).replaceAll("%20", "+")}`);
  await alert.waitFor();
  assert.equal((await alert.textContent())?.trim(), LONG);
  assert.ok(await composerInsideWindow(page), "A long error must wrap inside the window.");
  await page.screenshot({ path: resolve(OUT, "long.png") });
  report.cases.push("A long error wraps, and the box stays inside the window.");

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
  throw error;
} finally {
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  await browser.close();
}
