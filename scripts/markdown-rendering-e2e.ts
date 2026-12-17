import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, type Locator, type Page } from "playwright-core";
import {
  parseFinishedChatMarkdown,
  parseStreamingChatMarkdown,
} from "../apps/mobile/src/features/chat/model/chat-markdown-parser";
import { messageChipFileNames } from "../apps/mobile/src/features/chat/model/message-file-target";
import { updateStoryArgs } from "./storybook-args";

const OUT = resolve(import.meta.dirname, "../.openbot-build/markdown-rendering-e2e");
const storybook = process.argv.find((arg) => arg.startsWith("--storybook="))?.slice("--storybook=".length);
const browserExecutable = process.argv
  .find((arg) => arg.startsWith("--browser-executable="))
  ?.slice("--browser-executable=".length);
assert.ok(storybook, "Pass --storybook=<url> with the URL that `bun run storybook` reports.");

const REVIEW = "conversation-messagebody--markdown-review";
const GUIDE = "https://openbot.run/docs";
const TABLE = ["| Check | Result |", "| --- | ---: |", "| [Import][guide] | Passed |", "| Export | Pending |"].join(
  "\n",
);
const report: { passed: boolean; checks: string[]; errors: string[] } = { passed: false, checks: [], errors: [] };

async function open(page: Page, storyId: string, theme = "dark") {
  await page.goto(`${storybook}/iframe.html?id=${storyId}&viewMode=story&globals=colorScheme:${theme}`);
}

function reply(page: Page, body: string, streaming = false) {
  return updateStoryArgs(page, REVIEW, {
    message: { id: "markdown-review", author: "agent", time: "10:00", body, streaming, attachments: [] },
  });
}

async function checkCopy(button: Locator, expected: string) {
  await button.click();
  const actual = await button.page().evaluate(() => navigator.clipboard.readText());
  assert.equal(actual, expected);
}

async function checkReview(page: Page) {
  await open(page, REVIEW);
  const step = page.getByRole("listitem").filter({ hasText: "Return early" });
  await step.getByText("Keep the original order of the other rows.").waitFor();
  const code = step.getByRole("region", { name: "TypeScript code block" });
  await code.getByText("import.ts").waitFor();
  await checkCopy(code.getByRole("button", { name: "Copy code" }), "if (rows.length === 0) {\n  return [];\n}");
  await page.getByRole("checkbox", { name: "Empty file", checked: true }).waitFor();
  await page.getByRole("checkbox", { name: "File with one row", checked: false }).waitFor();
  report.checks.push("Numbered steps keep their code, text and tasks.");

  const example = page.getByRole("region", { name: "Markdown code block" });
  await checkCopy(example.getByRole("button", { name: "Copy code" }), "| Name | Count |\n| --- | ---: |\n| Rows | 0 |");
  await page.getByRole("heading", { name: "Results" }).waitFor();
  assert.equal(await page.getByRole("table").count(), 1);
  assert.equal(await page.getByRole("link", { name: "import guide" }).getAttribute("href"), GUIDE);
  assert.equal(await page.getByRole("table").getByRole("link", { name: "Import" }).getAttribute("href"), GUIDE);
  await checkCopy(page.getByRole("button", { name: "Copy as Markdown" }), TABLE);
  await checkCopy(page.getByRole("button", { name: "Copy as CSV" }), "Check,Result\nImport,Passed\nExport,Pending");
  report.checks.push("A sample table stays in code. The real table keeps its links and both copy formats.");
}

async function checkStreaming(page: Page) {
  const start = ["1. Read the [guide][v].", "", "   ```ts loader.ts", "   const first = 1;", ""].join("\r\n");
  await reply(page, start, true);
  await page.getByText("loader.ts", { exact: true }).waitFor();
  const wrap = (pressed: boolean) => page.getByRole("button", { name: "Wrap long lines", pressed });
  await wrap(true).click();
  const next = [start.trimEnd(), "   const next = 2;", "   ```", "", "2. Save the file.", "", ""].join("\r\n");
  await reply(page, next, true);
  await page.getByRole("listitem").filter({ hasText: "Save the file." }).waitFor();
  await page
    .getByRole("listitem")
    .filter({ hasText: "Read the" })
    .getByRole("region", { name: "TypeScript code block" })
    .filter({ hasText: "const next = 2;" })
    .waitFor();
  await wrap(false).waitFor();
  await reply(page, `${next}[v]: ${GUIDE}`);
  assert.equal(await page.getByRole("link", { name: "guide" }).getAttribute("href"), GUIDE);
  await wrap(false).click();
  await wrap(true).waitFor();
  await checkCopy(page.getByRole("button", { name: "Copy code" }), "const first = 1;\nconst next = 2;");
  report.checks.push(
    "A new list item keeps the wrap setting of the first step. Its link resolves when the reply ends.",
  );
}

async function checkTableBoundaries(page: Page) {
  const table = "| Name | State |\n| :--- | ---: |\n| A\\|B | Yes, ready |";
  const note = "Read the [guide][guide] before you start.";
  const body = `<div>Results</div>\n${table}\n${note}\n\n[guide]: ${GUIDE}`;
  await reply(page, body);
  await page.getByRole("cell", { name: "A|B" }).waitFor();
  assert.equal(await page.getByRole("link", { name: "guide" }).getAttribute("href"), GUIDE);
  await checkCopy(page.getByRole("button", { name: "Copy as Markdown" }), table);
  await checkCopy(page.getByRole("button", { name: "Copy as CSV" }), 'Name,State\nA|B,"Yes, ready"');
  const indented = TABLE.replace(/^/gmu, "    ");
  const withReference = `${indented}\n\n[guide]: ${GUIDE}`;
  await reply(page, withReference);
  assert.equal(await page.getByRole("table").getByRole("link", { name: "Import" }).getAttribute("href"), GUIDE);
  await checkCopy(page.getByRole("button", { name: "Copy as Markdown" }), TABLE);
  report.checks.push("Tables keep escaped pipes, indentation and links. Text after a table stays outside it.");

  const repeated = [`<div>First</div>`, table, "<div>Second</div>", TABLE, `[guide]: ${GUIDE}`].join("\n");
  await reply(page, repeated);
  const linkedCell = page.getByRole("table").getByRole("link", { name: "Import" });
  assert.equal(await linkedCell.getAttribute("href"), GUIDE);
  assert.equal(await page.getByRole("table").count(), 2);
  const fenced = ["<div>Example</div>", "```md", table, "```"].join("\n");
  await reply(page, fenced);
  await checkCopy(page.getByRole("button", { name: "Copy code" }), table);
  assert.equal(await page.getByRole("table").count(), 0);
  await reply(page, `${table}\nUse \\| for a literal pipe.`);
  await page.getByText("Use | for a literal pipe.", { exact: true }).waitFor();
  await checkCopy(page.getByRole("button", { name: "Copy as Markdown" }), table);
  report.checks.push("HTML headings keep each table, code sample, and link definition separate.");

  for (const parse of [parseStreamingChatMarkdown, parseFinishedChatMarkdown]) {
    const sample = ["~~~md", table, "~~~"].join("\n");
    const content = `${sample}\n\n${table}\n${note}\n\n${withReference}`;
    parse(content.slice(0, content.indexOf(note)), true);
    const blocks = parse(content, true).filter((token) => !["space", "def"].includes(token.type));
    assert.deepEqual(
      blocks.map((block) => block.type),
      ["code", "table", "paragraph", "table"],
    );
    assert.equal(blocks[2]?.raw.trim(), note);
    const groups = parse(repeated, true);
    assert.deepEqual(
      groups.map((token) => token.type),
      ["html", "table", "html", "table", "def"],
    );
    assert.equal(groups.links.guide?.href, GUIDE);
    assert.deepEqual(
      parse(fenced, true).map((token) => token.type),
      ["html", "code"],
    );
    assert.deepEqual(
      parse(fenced).map((token) => token.type),
      ["html"],
    );
  }
  report.checks.push("The mobile parser separates code, tables and text during and after a reply.");
}

async function checkImageAfterTable(page: Page) {
  const story = "conversation-messagebody--named-image-file";
  await open(page, story);
  await page.getByRole("img", { name: "logo.svg" }).waitFor();
  const body = [
    TABLE,
    "See `/data/OpenBot/Shared/demo/maczeciarz/` and `banner.svg`.",
    "",
    "~~~txt",
    "Example",
    "~~~",
    "",
    "Keep the other files in `archive/`.",
  ].join("\n");
  await updateStoryArgs(page, story, {
    message: { id: "named-image-file", author: "agent", time: "10:00", body, attachments: [] },
  });
  await page.getByRole("button", { name: "Open shared file banner.svg" }).waitFor();
  await page.getByRole("img", { name: "banner.svg" }).waitFor();
  report.checks.push("A file after a table uses its own folder for the link and image preview.");

  const files = [
    "    | Document | Ready |",
    "    | --- | --- |",
    "    | [guide.pdf](/data/OpenBot/Shared/guide.pdf) | Yes |",
    "",
    "~~~md",
    "[sample.pdf](/data/OpenBot/Shared/sample.pdf)",
    "~~~",
  ].join("\n");
  await updateStoryArgs(page, story, {
    message: { id: "named-image-file", author: "agent", time: "10:00", body: files, attachments: [] },
  });
  await page.getByRole("table").getByRole("button", { name: "Open shared file guide.pdf" }).waitFor();
  assert.deepEqual([...messageChipFileNames(files, "agent")], ["guide.pdf"]);
  report.checks.push("Mobile finds the file in the indented table and skips the link in the code sample.");
}

async function checkDiagramPermission(page: Page) {
  const story = "conversation-filepreviewpanel--markdown";
  await page.route("https://diagram.invalid/**", (route) => route.abort());
  await open(page, story);
  await page.getByRole("heading", { name: "Release notes", exact: true }).first().waitFor();
  const load = page.getByRole("button", { name: "Load diagram" });
  for (const name of ["First", "Second"]) {
    const bytes = new TextEncoder().encode(
      [
        `# ${name}`,
        "",
        "```mermaid",
        "flowchart LR",
        `  A@{ img: "https://diagram.invalid/${name}.svg", label: "Build", h: 40, w: 40 }`,
        "  A --> B[Release]",
        "```",
      ].join("\n"),
    );
    await updateStoryArgs(page, story, {
      preview: { name: `${name}.md`, mimeType: "text/markdown", size: bytes.length, previewKind: "markdown", bytes },
      remoteContent: false,
    });
    await page.getByRole("heading", { name, exact: true }).waitFor();
    await load.waitFor();
    if (name === "First") {
      await load.click();
      await load.waitFor({ state: "hidden" });
    }
  }
  report.checks.push("A different diagram needs a new click when remote content is off.");
}

async function checkLongReply(page: Page) {
  const code = "one two three four five ".repeat(900);
  await reply(page, ["## Labels", "", "```txt labels.txt", code, "```", "", "## End of labels"].join("\n"));
  const expand = page.getByRole("button", { name: "Show full message" });
  const end = page.getByRole("heading", { name: "End of labels" });
  await expand.waitFor();
  assert.equal(await end.count(), 0);
  await expand.click();
  await end.waitFor();
  await checkCopy(page.getByRole("button", { name: "Copy code" }), code);
  await page.getByRole("button", { name: "Show less" }).click();
  await expand.waitFor();
  assert.equal(await end.count(), 0);
  report.checks.push("A long reply can expand and collapse when the preview ends inside a code block.");
}

async function checkOpenFence(page: Page) {
  await open(page, "conversation-messagebody--unclosed-markdown-example", "light");
  const sample = ["```ts", "const total = 42;", "```", "", "| Item | Count |", "| --- | ---: |", "| Rows | 42 |"].join(
    "\n",
  );
  await checkCopy(page.getByRole("button", { name: "Copy code" }), sample);
  assert.equal(await page.getByRole("table").count(), 0);
  report.checks.push("An unfinished example keeps the shorter fence and the table as text.");
}

async function checkFile(page: Page) {
  await open(page, "conversation-filepreviewpanel--markdown-review");
  const first = page.getByRole("heading", { name: "Import review" });
  await first.waitFor();
  const last = page.getByRole("heading", { name: "End of review" });
  const sample = page.getByRole("region", { name: "TypeScript code block" }).filter({ hasText: "batch-120.ts" });
  assert.ok((await sample.textContent())?.includes("readBatch(120)"));
  await last.scrollIntoViewIfNeeded();
  await checkCopy(
    sample.getByRole("button", { name: "Copy code" }),
    [
      "const rows = readBatch(120);",
      "for (const row of rows) {",
      "  if (!row.id || !row.name) {",
      "    report(row);",
      "  }",
      "}",
    ].join("\n"),
  );
  assert.equal(await page.getByRole("link", { name: "import guide" }).getAttribute("href"), GUIDE);
  const source = page.getByRole("button", { name: "Show Markdown source" });
  await source.click();
  await page.getByText("## End of review", { exact: false }).first().waitFor();
  await source.click();
  await first.waitFor();
  await last.scrollIntoViewIfNeeded();
  await page.screenshot({ path: resolve(OUT, "file-end.png") });
  report.checks.push("The last code sample is available before scrolling and after a round trip to source.");
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(
  browserExecutable ? { executablePath: resolve(browserExecutable) } : { channel: "chrome" },
);
try {
  const page = await browser.newPage({ viewport: { width: 840, height: 1280 }, reducedMotion: "reduce" });
  page.on("pageerror", (error) => report.errors.push(error.message));
  await page.addInitScript(() => {
    let value = "";
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          value = text;
        },
        readText: async () => value,
      },
    });
  });
  await checkReview(page);
  await checkStreaming(page);
  await checkTableBoundaries(page);
  await checkLongReply(page);
  await checkImageAfterTable(page);
  await page.setViewportSize({ width: 380, height: 820 });
  await checkOpenFence(page);
  await open(page, "conversation-messagebody--comparison-table");
  await page
    .getByRole("region", { name: "Comparison table" })
    .getByRole("row", { name: "Priority support — ✓" })
    .waitFor();
  report.checks.push("The comparison table keeps its values in a narrow window.");
  await page.setViewportSize({ width: 980, height: 850 });
  await checkFile(page);
  await checkDiagramPermission(page);
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  report.errors.push(error instanceof Error ? error.message : String(error));
  throw error;
} finally {
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  await browser.close();
}
