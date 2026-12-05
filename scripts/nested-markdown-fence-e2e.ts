import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, type Locator, type Page } from "playwright-core";
import { parseChatMarkdownDocument } from "../apps/mobile/src/features/chat/model/chat-markdown-parser";

const OUT = resolve(import.meta.dirname, "../.openbot-build/nested-markdown-fence-e2e");
const storybook = process.argv.find((arg) => arg.startsWith("--storybook="))?.slice("--storybook=".length);
const browserExecutable = process.argv
  .find((arg) => arg.startsWith("--browser-executable="))
  ?.slice("--browser-executable=".length);
assert.ok(storybook, "Pass --storybook=<url> with the URL that `bun run storybook` reports.");

const FENCE = "```";
const NESTED_README = ["# Setup", "", `${FENCE}bash`, "npm install", FENCE, "", "Then run it."].join("\n");
const NESTED_BODY = ["Here is the README:", "", `${FENCE}markdown`, NESTED_README, FENCE, "", "Done."].join("\n");
const THEN_CODE_BODY = [
  `${FENCE}md`,
  `${FENCE}bash`,
  FENCE,
  "",
  "Between the blocks.",
  "",
  `${FENCE}js`,
  "run();",
  FENCE,
].join("\n");

const THEN_COMMAND_README = ["# Setup", `${FENCE}bash`, "npm i", FENCE, "Then run it."].join("\n");
const THEN_COMMAND_BODY = [
  `${FENCE}markdown`,
  THEN_COMMAND_README,
  FENCE,
  "",
  "Run:",
  `${FENCE}bash`,
  "npm start",
  FENCE,
].join("\n");

interface StoryResult {
  codeBlocks: number;
  copied: string[];
  textOutsideCode: string;
}

interface MobileResult {
  codeTexts: string[];
  paragraphs: string[];
}

interface Report {
  desktopNested?: StoryResult;
  desktopThenCode?: StoryResult;
  mobileNested?: MobileResult;
  mobileThenCode?: MobileResult;
  mobileThenCommand?: MobileResult;
  error?: string;
  passed: boolean;
}

const report: Report = { passed: false };

function readMobile(body: string): MobileResult {
  const tokens = parseChatMarkdownDocument(body);
  return {
    codeTexts: tokens.flatMap((token) => (token.type === "code" ? [token.text] : [])),
    paragraphs: tokens.flatMap((token) => (token.type === "paragraph" ? [token.text] : [])),
  };
}

declare global {
  interface Window {
    recordCopiedText(text: string): Promise<void>;
  }
}

let copyWaiter: ((text: string) => void) | undefined;

async function copyFrom(button: Locator): Promise<string> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const copied = new Promise<string>((resolveCopy, rejectCopy) => {
    copyWaiter = resolveCopy;
    timer = setTimeout(() => rejectCopy(new Error("Copy code did not write to the clipboard.")), 30_000);
  });
  await button.click();
  return copied.finally(() => clearTimeout(timer));
}

async function readStory(page: Page, id: string): Promise<StoryResult> {
  await page.goto(`${storybook}/iframe.html?id=${id}&viewMode=story`);
  const copyButtons = page.getByRole("button", { name: "Copy code" });
  await copyButtons.first().waitFor({ timeout: 60_000 });
  const copied: string[] = [];
  for (const button of await copyButtons.all()) copied.push(await copyFrom(button));
  const textOutsideCode = await page.locator('[data-slot="bubble"]').evaluate((bubble) => {
    const copy = bubble.cloneNode(true);
    if (!(copy instanceof Element)) return "";
    for (const code of copy.querySelectorAll("pre")) code.remove();
    return copy.textContent ?? "";
  });
  return { codeBlocks: copied.length, copied, textOutsideCode };
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(
  browserExecutable ? { executablePath: resolve(browserExecutable), args: ["--no-sandbox"] } : { channel: "chrome" },
);
try {
  report.mobileNested = readMobile(NESTED_BODY);
  assert.deepEqual(
    report.mobileNested.codeTexts,
    [NESTED_README],
    "Mobile: one code block must hold the whole README.",
  );
  assert.deepEqual(
    report.mobileNested.paragraphs,
    ["Here is the README:", "Done."],
    "Mobile: only the text around the block must be outside it.",
  );

  report.mobileThenCode = readMobile(THEN_CODE_BODY);
  assert.deepEqual(
    report.mobileThenCode.codeTexts,
    [`${FENCE}bash`, "run();"],
    "Mobile: two separate blocks must stay separate.",
  );

  report.mobileThenCommand = readMobile(THEN_COMMAND_BODY);
  assert.deepEqual(
    report.mobileThenCommand.codeTexts,
    [THEN_COMMAND_README, "npm start"],
    "Mobile: a README block followed by a command block must stay two whole blocks.",
  );

  const context = await browser.newContext({ viewport: { width: 900, height: 700 } });
  await context.exposeFunction("recordCopiedText", (text: string) => copyWaiter?.(text));
  await context.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: (text: string) => window.recordCopiedText(text) },
    });
  });
  const page = await context.newPage();

  report.desktopNested = await readStory(page, "conversation-messagebody--nested-markdown-code-block");
  assert.deepEqual(report.desktopNested.copied, [NESTED_README], "Desktop: Copy code must copy the whole README.");
  assert.ok(report.desktopNested.textOutsideCode.includes("Done."), "Desktop: the text after the block must show.");
  assert.ok(
    !report.desktopNested.textOutsideCode.includes("Then run it."),
    "Desktop: the README text must stay in the block.",
  );
  await page.locator('[data-slot="bubble"]').screenshot({ path: resolve(OUT, "nested-markdown.png") });

  report.desktopThenCode = await readStory(page, "conversation-messagebody--markdown-code-block-then-code");
  assert.deepEqual(
    report.desktopThenCode.copied,
    [`${FENCE}bash`, "run();"],
    "Desktop: two separate blocks must stay separate.",
  );
  assert.ok(
    report.desktopThenCode.textOutsideCode.includes("Between the blocks."),
    "Desktop: the text between blocks must show.",
  );
  await page.locator('[data-slot="bubble"]').screenshot({ path: resolve(OUT, "markdown-then-code.png") });

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
  throw error;
} finally {
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  await browser.close();
}
