import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { serializeChatTagReference } from "@openbot/contracts/chat-tag-references";
import { chromium, type Locator } from "playwright-core";
import { updateStoryArgs } from "./storybook-args";

const storybook = process.argv.find((arg) => arg.startsWith("--storybook="))?.slice("--storybook=".length);
assert.ok(storybook, "Pass --storybook=<url> with the URL that bun run storybook reports.");
const out = resolve(import.meta.dirname, "../.openbot-build/chat-triple-click-e2e");
const checks: string[] = [];
const browser = await chromium.launch();
const report = { passed: false, browser: browser.version(), checks };

async function clickWord(block: Locator, word: string, clickCount: number) {
  await block.scrollIntoViewIfNeeded();
  const point = await block.evaluate((element, word) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const start = node.textContent?.indexOf(word) ?? -1;
      if (start < 0) continue;
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, start + word.length);
      const rect = range.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    }
    throw new Error(`Missing word: ${word}`);
  }, word);
  const page = block.page();
  await page.mouse.click(point.x, point.y, { clickCount });
  return page.evaluate(() => window.getSelection()?.getRangeAt(0).toString());
}

try {
  const page = await browser.newPage({ viewport: { width: 380, height: 720 } });
  page.setDefaultTimeout(60_000);
  await page.route("https://**/*", (route) => route.abort());
  const review = "conversation-messagebody--markdown-review";
  await page.goto(`${storybook}/iframe.html?id=${review}&viewMode=story`);
  await page.getByRole("heading", { name: "Import review" }).waitFor();
  const link = "[guide](https://example.com/guide)";
  const body = `Previous paragraph.\n\n**Before** the ${link} and some more words that wrap onto the next line after it.\n\nNext paragraph.`;
  await updateStoryArgs(page, review, { message: { id: "review", author: "agent", time: "10:00", body } });
  const paragraph = page.locator("p").filter({ hasText: "Before the guide" });
  await paragraph.waitFor();
  const expected = "Before the guide and some more words that wrap onto the next line after it.";
  assert.equal(await clickWord(paragraph, "Before", 2), "Before");
  for (const word of ["Before", "after"]) {
    assert.equal(await clickWord(paragraph, word, 3), expected);
    checks.push(`Triple-click "${word}" selects only the wrapped paragraph with the link.`);
  }
  const linkActivated = page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        window.addEventListener("click", (event) => resolve(event.defaultPrevented), { once: true });
      }),
  );
  await paragraph.getByRole("link", { name: "guide" }).click();
  assert.ok(await linkActivated);
  checks.push("A single click still reaches the message link handler.");
  const item = "Read the guide in this step.";
  await updateStoryArgs(page, review, {
    message: {
      id: "list",
      author: "agent",
      time: "10:00",
      body: `- Read the ${link} in this step.\n  - Nested item\n- Other step`,
    },
  });
  const step = page.getByRole("listitem").filter({ hasText: "Read the guide" });
  await step.waitFor();
  assert.equal(await clickWord(step, "step", 3), item);
  checks.push("The selection stops before a nested list.");

  const conversation = "conversation-conversation--rich-conversation";
  const quote = serializeChatTagReference("quote", "quoted words", "review");
  await page.goto(`${storybook}/iframe.html?id=${conversation}&viewMode=story`);
  await page.locator("[data-selection-message-id]").first().waitFor();
  await updateStoryArgs(page, conversation, {
    messages: [
      {
        id: "citation",
        author: "agent",
        time: "10:00",
        kind: "text",
        body: `Read the source [1] before you start.\n\nCheck the ${quote} here.`,
        citations: [{ number: 1, url: "https://example.com", label: "Source" }],
      },
    ],
  });
  const cited = page.locator("p").filter({ hasText: "Read the source" });
  await cited.waitFor();
  assert.equal(await clickWord(cited, "source", 3), await cited.textContent());
  await page.getByRole("button", { name: "Quote", exact: true }).waitFor();
  checks.push("The Quote button appears for the full paragraph with a citation.");
  await page.keyboard.press("Escape");
  const quoted = page.locator("p").filter({ hasText: "Check the quoted words" });
  assert.equal(await clickWord(quoted, "here", 3), "Check the quoted words here.");
  await page.getByRole("button", { name: "Quote", exact: true }).waitFor();
  checks.push("The Quote button appears for the full paragraph with a quote.");

  const composer = "conversation-composereditor--empty";
  await page.goto(`${storybook}/iframe.html?id=${composer}&viewMode=story`);
  const editor = page.getByRole("textbox", { name: "Message Chief" });
  await editor.waitFor();
  await updateStoryArgs(page, composer, { value: `First line\nBefore ${quote} after\nLast line` });
  await editor.getByText("quoted words").waitFor();
  for (const word of ["Before", "after"]) {
    assert.equal(await clickWord(editor, word, 3), "Before quoted words after");
    checks.push(`Triple-click "${word}" selects only the line with the quote.`);
  }
  await page.keyboard.press("ControlOrMeta+a");
  assert.equal(
    await page.evaluate(() => window.getSelection()?.getRangeAt(0).toString()),
    "First line\nBefore quoted words after\nLast line",
  );
  checks.push("Select All includes the other lines.");
  report.passed = true;
} finally {
  mkdirSync(out, { recursive: true });
  writeFileSync(resolve(out, "report.json"), JSON.stringify(report, null, 2));
  await browser.close();
}
