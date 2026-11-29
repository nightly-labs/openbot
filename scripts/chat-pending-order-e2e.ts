import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, type Page } from "playwright-core";

const storybook = process.argv.find((arg) => arg.startsWith("--storybook="))?.slice("--storybook=".length);
assert.ok(storybook, "Pass --storybook=<url> for the running Storybook instance.");
const stories = [
  "conversation-conversation--reply-before-sent-message-sync",
  "conversation-conversation--reply-before-sent-message-sync-long-history",
];
const rows =
  '[data-chat-search-message^="pending:"], [data-chat-search-message^="request-"], [data-chat-search-message^="answer-request-"]';
const texts = ["Synthetic first request", "Answer 1", "Synthetic second request", "Answer 2"];

async function checkOrder(page: Page, expected: string[]): Promise<string[]> {
  const shown = await page.locator(rows).evaluateAll((elements) =>
    elements.map((element) => ({
      id: element.getAttribute("data-chat-search-message")?.replace(/^pending:.+/, "pending"),
      text: element.textContent ?? "",
      top: element.getBoundingClientRect().top,
    })),
  );
  assert.deepEqual(
    shown.map((row) => row.id),
    expected,
  );
  for (const [index, row] of shown.entries()) {
    assert.ok(row.text.includes(texts[index] ?? ""), "The row should contain the expected request or answer.");
    const previous = shown[index - 1];
    assert.ok(!previous || previous.top < row.top, "Rows should appear in reading order.");
  }
  return expected;
}

const reports = [];
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  for (const story of stories) {
    await page.goto(`${storybook}/iframe.html?id=${story}&viewMode=story`);
    const composer = page.locator(".composer [contenteditable='true']");
    const receive = page.getByRole("button", { name: "Receive next saved message" });
    const expected: string[] = [];
    const stages: string[][] = [];
    for (const [n, text] of [
      [1, "Synthetic first request"],
      [2, "Synthetic second request"],
    ] as const) {
      await composer.fill(text);
      await composer.press("Enter");
      await page.locator(`[data-chat-search-message="answer-request-${n}"]`).waitFor();
      expected.push("pending", `answer-request-${n}`);
      stages.push(await checkOrder(page, [...expected]));
    }
    for (const n of [1, 2]) {
      await receive.click();
      await page.locator(`[data-chat-search-message="request-${n}"]`).waitFor();
      expected[(n - 1) * 2] = `request-${n}`;
      stages.push(await checkOrder(page, [...expected]));
    }
    reports.push({ story, stages });
  }
} finally {
  await browser.close();
}
const out = resolve(import.meta.dirname, "../.openbot-build/chat-pending-order-e2e");
await mkdir(out, { recursive: true });
await writeFile(resolve(out, "report.json"), JSON.stringify(reports, null, 2));
