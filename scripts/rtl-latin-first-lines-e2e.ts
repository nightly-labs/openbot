import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, type Locator, type Page } from "playwright-core";

const OUT = resolve(import.meta.dirname, "../.openbot-build/rtl-latin-first-lines-e2e");
const storybook = process.argv.find((arg) => arg.startsWith("--storybook="))?.slice("--storybook=".length);
const browserExecutable = process.argv
  .find((arg) => arg.startsWith("--browser-executable="))
  ?.slice("--browser-executable=".length);
assert.ok(storybook, "Pass --storybook=<url> with the URL that `bun run storybook` reports.");

interface LineCase {
  name: string;
  selector: string;
  text: string;
  firstWord: string;
  nextWord: string;
  expected: "ltr" | "rtl";
}

interface LineResult extends LineCase {
  dir: string | null;
  unicodeBidi: string;
  firstWordLeft: number;
  nextWordLeft: number;
  readsAs: "ltr" | "rtl";
}

const messageCases: LineCase[] = [
  {
    name: "Latin-first Arabic paragraph",
    selector: ".message-markdown p",
    text: "OpenBot يعمل الآن",
    firstWord: "OpenBot",
    nextWord: "يعمل",
    expected: "rtl",
  },
  {
    name: "Arabic paragraph that starts with an English term and has inline code",
    selector: ".message-markdown p",
    text: "API v2 هو",
    firstWord: "API",
    nextWord: "هو",
    expected: "rtl",
  },
  {
    name: "English paragraph",
    selector: ".message-markdown p",
    text: "Run npm install first.",
    firstWord: "Run",
    nextWord: "npm",
    expected: "ltr",
  },
  {
    name: "Arabic-first paragraph",
    selector: ".message-markdown p",
    text: "مرحبا، هذا",
    firstWord: "مرحبا",
    nextWord: "هذا",
    expected: "rtl",
  },
  {
    name: "Arabic paragraph that starts with a strong left-to-right emoji",
    selector: ".message-markdown p",
    text: "🆕 جديد",
    firstWord: "🆕",
    nextWord: "جديد",
    expected: "rtl",
  },
  {
    name: "English paragraph that starts with a strong left-to-right emoji",
    selector: ".message-markdown p",
    text: "🆕 New",
    firstWord: "🆕",
    nextWord: "New",
    expected: "ltr",
  },
  {
    name: "Arabic list item that starts with a strong left-to-right emoji",
    selector: ".message-markdown li",
    text: "🆓 مجاني",
    firstWord: "🆓",
    nextWord: "مجاني",
    expected: "rtl",
  },
  {
    name: "Latin-first Arabic task item",
    selector: ".message-markdown li",
    text: "OpenBot يعمل الآن على ويندوز",
    firstWord: "OpenBot",
    nextWord: "يعمل",
    expected: "rtl",
  },
  {
    name: "Latin-first Arabic table cell",
    selector: ".message-data-table td",
    text: "API v2 هو الإصدار المطلوب",
    firstWord: "API",
    nextWord: "هو",
    expected: "rtl",
  },
];

async function readLine(page: Page, line: LineCase): Promise<LineResult> {
  const measured = await page.evaluate((input) => {
    const element = Array.from(document.querySelectorAll<HTMLElement>(input.selector)).find((candidate) =>
      candidate.textContent?.trim().startsWith(input.text),
    );
    if (!element) throw new Error(`No ${input.selector} starts with ${input.text}.`);
    const wordLeft = (word: string) => {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const start = node.textContent?.indexOf(word) ?? -1;
        if (start < 0) continue;
        const range = document.createRange();
        range.setStart(node, start);
        range.setEnd(node, start + word.length);
        return range.getBoundingClientRect().left;
      }
      throw new Error(`No text ${word} in ${input.text}.`);
    };
    const bidiHolder = element.querySelector<HTMLElement>(":scope > .message-markdown-task-body") ?? element;
    return {
      dir: element.getAttribute("dir"),
      unicodeBidi: getComputedStyle(bidiHolder).unicodeBidi,
      firstWordLeft: wordLeft(input.firstWord),
      nextWordLeft: wordLeft(input.nextWord),
    };
  }, line);
  const readsAs = measured.firstWordLeft > measured.nextWordLeft ? "rtl" : "ltr";
  return { ...line, ...measured, readsAs };
}

async function readComposer(
  editor: Locator,
  text: string,
  firstWord: string,
  nextWord: string,
  expected: "ltr" | "rtl",
) {
  await editor.click();
  await editor.press("ControlOrMeta+a");
  await editor.press("Backspace");
  await editor.page().keyboard.insertText(text);
  await editor
    .page()
    .waitForFunction(({ value }) => document.querySelector(".composer-editor-surface")?.textContent === value, {
      value: text,
    });
  const measured = await editor.evaluate(
    (element, words) => {
      const node = Array.from(element.childNodes).find((child) => child.nodeType === Node.TEXT_NODE);
      if (!node?.textContent) throw new Error("The message box has no text.");
      const wordLeft = (word: string) => {
        const start = node.textContent?.indexOf(word) ?? -1;
        const range = document.createRange();
        range.setStart(node, start);
        range.setEnd(node, start + word.length);
        return range.getBoundingClientRect().left;
      };
      return {
        dir: element.getAttribute("dir"),
        unicodeBidi: getComputedStyle(element).unicodeBidi,
        firstWordLeft: wordLeft(words.firstWord),
        nextWordLeft: wordLeft(words.nextWord),
      };
    },
    { firstWord, nextWord },
  );
  const readsAs: "ltr" | "rtl" = measured.firstWordLeft > measured.nextWordLeft ? "rtl" : "ltr";
  return { name: `Message box: ${text}`, text, expected, ...measured, readsAs };
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(
  browserExecutable ? { executablePath: resolve(browserExecutable), args: ["--no-sandbox"] } : { channel: "chrome" },
);
const report: {
  passed: boolean;
  lines: { name: string; expected: "ltr" | "rtl"; readsAs: "ltr" | "rtl" }[];
  error: string | null;
} = { passed: false, lines: [], error: null };
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
  await page.goto(
    `${storybook}/iframe.html?id=conversation-messagebody--arabic-latin-first-lines&viewMode=story&globals=locale:ar`,
  );
  await page.locator(".message-data-table td").first().waitFor({ timeout: 60_000 });
  await page.evaluate(() => {
    document.documentElement.dir = "rtl";
  });
  for (const line of messageCases) report.lines.push(await readLine(page, line));
  await page.screenshot({ path: resolve(OUT, "message.png"), fullPage: true });

  await page.goto(`${storybook}/iframe.html?id=conversation-composereditor--long-multiline-draft&viewMode=story`);
  await page.evaluate(() => {
    document.documentElement.dir = "rtl";
  });
  const editor = page.getByRole("textbox", { name: "Message Chief" });
  await editor.waitFor({ timeout: 60_000 });
  report.lines.push(await readComposer(editor, "OpenBot يعمل الآن على ويندوز", "OpenBot", "يعمل", "rtl"));
  report.lines.push(await readComposer(editor, "Run npm install first.", "Run", "npm", "ltr"));
  await page.screenshot({ path: resolve(OUT, "composer.png") });

  for (const line of report.lines) {
    assert.equal(line.readsAs, line.expected, `${line.name} must read ${line.expected}.`);
  }
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await browser.close();
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
