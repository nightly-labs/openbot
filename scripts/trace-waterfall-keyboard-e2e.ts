import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, type Locator } from "playwright-core";

const out = resolve(import.meta.dirname, "../.openbot-build/trace-waterfall-keyboard-e2e");
const storybook = process.argv.find((arg) => arg.startsWith("--storybook="))?.slice("--storybook=".length);
assert.ok(storybook, "Pass --storybook=<url> with the URL reported by bun run storybook.");
const executablePath = process.env.OPENBOT_CHROME_PATH;
const browser = await chromium.launch(executablePath ? { executablePath } : { channel: "chrome" });
const cases: string[] = [];
let passed = false;
try {
  const page = await browser.newPage();
  await page.goto(`${storybook}/iframe.html?id=conversation-tracewaterfall--filtered-keyboard&viewMode=story`);
  const filter = page.getByRole("searchbox");
  const alpha = page.getByRole("button", { name: /^Build alpha(?:,|$)/ });
  const beta = page.getByRole("button", { name: /^Build beta(?:,|$)/ });
  const child = page.getByRole("button", { name: /^Compile(?:,|$)/ });
  const focused = (locator: Locator) => locator.evaluate((element) => element === element.ownerDocument.activeElement);
  await filter.fill("Build");
  await alpha.focus();
  await page.keyboard.press("ArrowRight");
  assert.ok(await focused(alpha), "Right Arrow must not move to an unrelated match.");
  cases.push("A filter-hidden child leaves focus on its parent.");
  await page.keyboard.press("ArrowDown");
  assert.ok(await focused(beta));
  cases.push("Down Arrow still moves to the next visible row.");
  await filter.fill("");
  await alpha.focus();
  await page.keyboard.press("ArrowRight");
  assert.ok(await focused(child));
  cases.push("Right Arrow still moves to a visible child.");
  passed = true;
} finally {
  await browser.close();
  mkdirSync(out, { recursive: true });
  writeFileSync(resolve(out, "report.json"), `${JSON.stringify({ passed, cases }, null, 2)}\n`);
}
