import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";

const OUT = resolve(import.meta.dirname, "../.openbot-build/chat-html-blocks-e2e");
const storybook = process.argv.find((arg) => arg.startsWith("--storybook="))?.slice("--storybook=".length);
const browserExecutable = process.argv
  .find((arg) => arg.startsWith("--browser-executable="))
  ?.slice("--browser-executable=".length);
assert.ok(storybook, "Pass --storybook=<url> with the URL that `bun run storybook` reports.");

interface Report {
  headings?: string[];
  listItems?: string[];
  links?: { text: string; href: string }[];
  strong?: string[];
  rawBlocks?: string[];
  scriptElements?: number;
  text?: string;
  error?: string;
  passed: boolean;
}

const report: Report = { passed: false };

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(
  browserExecutable ? { executablePath: resolve(browserExecutable), args: ["--no-sandbox"] } : { channel: "chrome" },
);
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
  await page.goto(`${storybook}/iframe.html?id=conversation-messagebody--html-blocks&viewMode=story`);
  const body = page.locator('[data-slot="bubble"]');
  await body.getByRole("heading", { name: "Acceptance criteria" }).waitFor({ timeout: 180_000 });

  report.headings = await body.getByRole("heading").allTextContents();
  report.listItems = await body.getByRole("listitem").allTextContents();
  report.links = await body
    .getByRole("link")
    .evaluateAll((links) =>
      links.map((link) => ({ text: link.textContent ?? "", href: link.getAttribute("href") ?? "" })),
    );
  report.strong = await body.locator("strong").allTextContents();
  report.rawBlocks = await body.locator(".message-markdown-raw-html").allTextContents();
  report.scriptElements = await body.locator("script").count();
  report.text = (await body.textContent()) ?? "";

  assert.deepEqual(report.headings, ["Acceptance criteria"], "The HTML heading must render as a heading.");
  assert.deepEqual(
    report.listItems,
    ["Show <script> as text", "Open the work item"],
    "The HTML list must render as list items, with entities shown as text.",
  );
  assert.ok(
    report.links.some((link) => link.text === "work item" && link.href.startsWith("https://dev.azure.com/")),
    "An https link in the HTML must render as a link.",
  );
  assert.deepEqual(report.strong, ["login"], "Bold HTML text must render as bold.");
  assert.ok(report.text.includes("Fix the login page & signup."), "The paragraph text must read as plain text.");
  const convertedText = report.rawBlocks.reduce((text, raw) => text.replace(raw, ""), report.text);
  for (const tag of ["<h3>", "<p>", "<li>", "<ul>", "<div"]) {
    assert.ok(!convertedText.includes(tag), `The converted block must not show the tag ${tag}.`);
  }
  assert.deepEqual(
    report.rawBlocks,
    [
      '<div class="card"><p>Styled sample</p></div>',
      '<img src="https://example.com/diagram.png">',
      "<div><script>alert(1)</script></div>",
    ],
    "HTML with a class attribute, an image or a script must stay raw text.",
  );
  assert.equal(report.scriptElements, 0, "No script element may reach the page.");
  await body.screenshot({ path: resolve(OUT, "html-blocks.png") });

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
  throw error;
} finally {
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  await browser.close();
}
