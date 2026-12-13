import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, type Locator, type Page } from "playwright-core";

const OUT = resolve(import.meta.dirname, "../.openbot-build/composer-suggestion-key-e2e");
const SUGGESTION = "Run the tests again and show me the failures.";
const storybook = process.argv.find((arg) => arg.startsWith("--storybook="))?.slice("--storybook=".length);
const browserExecutable = process.argv
  .find((arg) => arg.startsWith("--browser-executable="))
  ?.slice("--browser-executable=".length);
assert.ok(storybook, "Pass --storybook=<url> with the URL that `bun run storybook` reports.");

interface ClickResult {
  textAfter: string;
  editorFocused: boolean;
  suggestionShown: boolean;
  cursorBefore: string;
}

interface Report {
  unfocusedClick?: ClickResult;
  focusedClick?: ClickResult;
  assistiveClick?: ClickResult;
  passed: boolean;
}

const report: Report = { passed: false };

async function openStory(page: Page): Promise<{ editor: Locator; key: Locator }> {
  await page.goto(`${storybook}/iframe.html?id=conversation-composereditor--prompt-suggestion&viewMode=story`);
  const editor = page.getByRole("textbox", { name: "Message Chief" });
  await editor.waitFor({ timeout: 60_000 });
  const key = page.getByRole("button", { name: "Use suggested message" });
  await key.waitFor();
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  return { editor, key };
}

async function clickResult(
  page: Page,
  editor: Locator,
  key: Locator,
  click: () => Promise<void>,
): Promise<ClickResult> {
  const cursorBefore = await key.evaluate((element) => getComputedStyle(element).cursor);
  await click();
  return {
    textAfter: await editor.innerText(),
    editorFocused: await editor.evaluate((element) => element.ownerDocument.activeElement === element),
    suggestionShown: await page.locator(".composer-editor-suggestion-text").isVisible(),
    cursorBefore,
  };
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(
  browserExecutable ? { executablePath: resolve(browserExecutable), args: ["--no-sandbox"] } : { channel: "chrome" },
);
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });

  const first = await openStory(page);
  assert.equal(await first.editor.evaluate((element) => element.ownerDocument.activeElement === element), false);
  report.unfocusedClick = await clickResult(page, first.editor, first.key, () => first.key.click());
  assert.equal(report.unfocusedClick.textAfter.trim(), "", "A click while the box has no focus must not insert.");
  assert.equal(report.unfocusedClick.editorFocused, true, "A click while the box has no focus must focus it.");
  assert.equal(report.unfocusedClick.suggestionShown, true, "The suggestion must stay after a focusing click.");
  assert.equal(report.unfocusedClick.cursorBefore, "text");

  report.focusedClick = await clickResult(page, first.editor, first.key, () => first.key.click());
  assert.equal(report.focusedClick.textAfter.trim(), SUGGESTION, "A click while the box has focus must insert.");
  assert.equal(report.focusedClick.editorFocused, true);
  assert.equal(report.focusedClick.cursorBefore, "pointer");

  const second = await openStory(page);
  report.assistiveClick = await clickResult(page, second.editor, second.key, () =>
    second.key.evaluate((element) => {
      if (element instanceof HTMLElement) element.click();
    }),
  );
  assert.equal(report.assistiveClick.textAfter.trim(), SUGGESTION, "A click with no pointer press must insert.");

  report.passed = true;
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
} finally {
  await browser.close();
}
