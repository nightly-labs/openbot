import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium, type Page } from "playwright-core";

const OUT = resolve(import.meta.dirname, "../.openbot-build/question-composer-answer-e2e");
const STORY = "conversation-questionpromptbubble--composer-answer";
const WAIT_MS = 15_000;
const TYPED = "Neither of these. Use short-lived tokens with silent refresh and an audit trail of every sign-in.";

function option(name: string): string | undefined {
  return process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
}
const storybook = option("storybook")?.replace(/\/$/, "");
const browserExecutable = option("browser-executable");
assert.ok(storybook, "Pass --storybook=<url> from `bun run storybook`.");

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}
const report: { passed: boolean; checks: typeof checks; errors: string[]; error?: string } = {
  passed: false,
  checks,
  errors: [],
};

let shots = 0;
async function shot(page: Page, name: string) {
  shots += 1;
  await page.screenshot({ path: join(OUT, `${String(shots).padStart(2, "0")}-${name}.png`) });
}

async function sendFromComposer(page: Page, text: string) {
  await page.getByRole("textbox", { name: "Message", exact: true }).fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
}

async function settled(page: Page) {
  await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running"));
}

async function titleChangesFrom(page: Page, title: string) {
  await page.waitForFunction((previous) => {
    const current = document.querySelector<HTMLElement>(
      ".question-prompt-page[data-pos='current'] .question-prompt-title",
    );
    return current !== null && current.innerText !== previous;
  }, title);
}

const currentPage = (page: Page) =>
  page.locator(".question-prompt-page[data-pos='current'] .question-prompt-title").innerText();

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(
  browserExecutable ? { executablePath: browserExecutable } : { channel: "chrome" },
);
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  page.on("pageerror", (error) => report.errors.push(error.message));
  await page.goto(`${storybook}/iframe.html?id=${STORY}&viewMode=story`, { timeout: 120_000 });
  await page.getByRole("textbox", { name: "Message", exact: true }).waitFor({ timeout: 120_000 });
  const firstTitle = await currentPage(page);
  await shot(page, "card-open");

  const customInput = page.locator(".question-prompt-page[data-pos='current'] .question-prompt-custom-input");
  await sendFromComposer(page, TYPED);
  await page.waitForFunction(
    ([typed, title]) => {
      const current = document.querySelector<HTMLElement>(".question-prompt-page[data-pos='current']");
      const field = current?.querySelector<HTMLInputElement>(".question-prompt-custom-input");
      return (
        field?.value === typed || current?.querySelector<HTMLElement>(".question-prompt-title")?.innerText !== title
      );
    },
    [TYPED, firstTitle] as const,
  );
  await settled(page);
  await shot(page, "after-send");
  const composerAfter = await page.getByRole("textbox", { name: "Message", exact: true }).inputValue();
  const stillOnFirst = (await currentPage(page)) === firstTitle;
  const shownInCard = (await customInput.inputValue().catch(() => "")) === TYPED;
  check("the composer text is cleared after the send", composerAfter === "", { composerAfter });
  check("the card stays on the question that the text answers", stillOnFirst, {
    firstTitle,
    now: await currentPage(page),
  });
  check("the typed text stays visible in the card", shownInCard);

  await page.getByRole("button", { name: "Next", exact: true }).click();
  await titleChangesFrom(page, firstTitle);
  const secondTitle = await currentPage(page);
  await page.getByRole("radio", { name: /Environment file/ }).check({ force: true });
  await titleChangesFrom(page, secondTitle);
  await page.getByRole("radio", { name: /Gradual rollout/ }).check({ force: true });
  await page.locator(".question-prompt-summary").getByText(TYPED).waitFor({ timeout: WAIT_MS });
  await settled(page);
  await shot(page, "answered");
  const summary = await page.locator(".question-prompt-summary").innerText();
  check("the answered card lists the typed text once", summary.split(TYPED).length === 2, { summary });
  check("no page errors", report.errors.length === 0, report.errors);
  report.passed = checks.every((entry) => entry.passed);
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await browser.close();
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  for (const entry of checks) process.stdout.write(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
  process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
  if (!report.passed) process.exitCode = 1;
}
