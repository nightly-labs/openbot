import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { translateFor } from "@openbot/i18n";
import { type Browser, chromium, type Locator, type Page } from "playwright-core";

const ROOT = resolve(import.meta.dirname, "..");
const SOURCES = [
  "packages/ui/src/components/QuestionPromptBubble.tsx",
  "packages/ui/src/features/conversation/styles/question-prompt.css",
];
const HEBREW_QUESTION = "האם להגדיר Quantum 225 ו-SD9 במטריצה?";
const HEBREW_DETAIL = "ה-SD9 מחובר ל-Quantum 225 דרך MADI, עם 64 ערוצים.";
const HEBREW_OPTION = "כן, להגדיר את Quantum 225";
const HEBREW_DESCRIPTION = "להעתיק את 32 הערוצים הראשונים ל-SD9.";
const ENGLISH_QUESTION = "Which outputs should go to the SD9?";
const MULTI_LINE_DETAIL = "The SD9 has 16 outputs.";
const ENGLISH_OPTION = "Outputs 1-8";
const HEBREW_SECOND_OPTION = "יציאות 9-16";
const CODE_FIRST_QUESTION = "SD9 צריך את יציאות ה-AUX?";
const PERSISTED_ANSWER = "יציאות 1-8 ל-SD9, ו-17 לחדר הבקרה.";
const HEBREW_TYPED = "לחבר גם את Stagebox 2 ל-SD9.";
const MIXED_TYPED = "כן, דרך AUX 3-4 בלבד.";
const ENGLISH_TYPED = "Patch outputs 1-8 to SD9";
const SINGLE_QUESTION = "Want me to send that reply?";
const SINGLE_OPTION = "Send that reply";

type Direction = "ltr" | "rtl";
type Locale = "en" | "he";
type Checker = (name: string, expected: string, actual: string) => void;

interface CaseReport {
  name: string;
  story: string;
  locale: Locale;
  url: string;
  passed: boolean;
  checks: Array<{ name: string; expected: string; actual: string; passed: boolean }>;
  screenshots: string[];
  pageErrors: string[];
  errors: string[];
}

interface Case {
  name: string;
  story: string;
  locale: Locale;
  run: (context: {
    page: Page;
    check: Checker;
    t: ReturnType<typeof translateFor>;
    shot: (name: string) => Promise<void>;
  }) => Promise<void>;
}

function errorText(error: unknown): string {
  return error instanceof Error ? (error.stack ?? error.message) : String(error);
}

async function textStyle(locator: Locator) {
  await locator.waitFor({ state: "visible" });
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return { direction: style.direction, unicodeBidi: style.unicodeBidi };
  });
}

async function expectDirection(check: Checker, name: string, locator: Locator, direction: Direction) {
  const style = await textStyle(locator);
  check(`${name}: direction`, direction, style.direction);
}

async function expectParagraphs(check: Checker, name: string, locator: Locator, direction: Direction) {
  const style = await textStyle(locator);
  check(`${name}: direction`, direction, style.direction);
  check(`${name}: unicode-bidi`, "plaintext", style.unicodeBidi);
}

async function expectInput(check: Checker, name: string, input: Locator, value: string, direction: Direction) {
  await input.fill(value);
  await expectDirection(check, name, input, direction);
}

async function finishAnimations(page: Page) {
  await page.waitForFunction(
    async () => {
      await document.fonts.ready;
      await Promise.all(
        document
          .getAnimations()
          .filter(
            (animation) =>
              (animation.playState === "running" || animation.pending) &&
              Number.isFinite(animation.effect?.getComputedTiming().endTime),
          )
          .map((animation) => animation.finished.catch(() => undefined)),
      );
      return true;
    },
    undefined,
    { timeout: 15_000 },
  );
}

const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const answer = (page: Page, text: string) => page.getByRole("listitem").getByText(text, { exact: true });

async function checkFirstPage(page: Page, check: Checker, uiDirection: Direction) {
  await expectParagraphs(check, "Hebrew title", heading(page, HEBREW_QUESTION), "rtl");
  await expectParagraphs(check, "Hebrew detail", page.getByText(HEBREW_DETAIL, { exact: true }), "rtl");
  await expectDirection(check, "Hebrew option", page.getByText(HEBREW_OPTION, { exact: true }), "rtl");
  await expectDirection(check, "Hebrew option description", page.getByText(HEBREW_DESCRIPTION, { exact: true }), "rtl");
  const input = page.getByRole("textbox");
  await expectInput(check, "Custom answer, empty", input, "", uiDirection);
  await expectInput(check, "Custom answer, English", input, ENGLISH_TYPED, "ltr");
  await expectInput(check, "Custom answer, Hebrew", input, HEBREW_TYPED, "rtl");
  await expectInput(check, "Custom answer, right-to-left mark", input, "\u200f2 x SD9", "rtl");
}

const cases: Case[] = [
  {
    name: "answer-flow-en",
    story: "mixed-direction",
    locale: "en",
    run: async ({ page, check, t, shot }) => {
      await checkFirstPage(page, check, "ltr");
      await page.getByRole("textbox").fill(HEBREW_TYPED);
      await shot("page-1");
      await page.getByRole("button", { name: t("prompt.question.next"), exact: true }).click();
      await expectParagraphs(check, "English title", heading(page, ENGLISH_QUESTION), "ltr");
      await expectParagraphs(
        check,
        "Multi-line detail, English then Hebrew",
        page.getByText(MULTI_LINE_DETAIL, { exact: false }),
        "ltr",
      );
      await expectDirection(check, "English option", page.getByText(ENGLISH_OPTION, { exact: true }), "ltr");
      await expectDirection(check, "Hebrew option", page.getByText(HEBREW_SECOND_OPTION, { exact: true }), "rtl");
      await shot("page-2");
      await page.getByRole("radio", { name: HEBREW_SECOND_OPTION }).click();
      await expectParagraphs(check, "Title that starts with code", heading(page, CODE_FIRST_QUESTION), "rtl");
      const input = page.getByRole("textbox");
      await input.fill(MIXED_TYPED);
      await expectDirection(check, "Mixed custom answer", input, "rtl");
      await input.press("Enter");
      await expectDirection(check, "Sent Hebrew custom answer", answer(page, HEBREW_TYPED), "rtl");
      await expectDirection(check, "Sent Hebrew option", answer(page, HEBREW_SECOND_OPTION), "rtl");
      await expectDirection(check, "Sent mixed custom answer", answer(page, MIXED_TYPED), "rtl");
      await expectParagraphs(check, "Summary Hebrew title", heading(page, HEBREW_QUESTION), "rtl");
      await expectParagraphs(check, "Summary English title", heading(page, ENGLISH_QUESTION), "ltr");
      await shot("answered");
    },
  },
  {
    name: "cancel-flow-en",
    story: "mixed-direction",
    locale: "en",
    run: async ({ page, check, t, shot }) => {
      await page.getByRole("button", { name: t("prompt.question.cancel"), exact: true }).click();
      await page
        .getByRole("status")
        .filter({ hasText: t("prompt.question.cancelled") })
        .waitFor({ state: "visible" });
      await expectDirection(check, "Closed Hebrew option", answer(page, HEBREW_OPTION), "rtl");
      await expectDirection(check, "Closed English option", answer(page, ENGLISH_OPTION), "ltr");
      await expectDirection(check, "Closed Hebrew second option", answer(page, HEBREW_SECOND_OPTION), "rtl");
      await expectParagraphs(check, "Closed Hebrew title", heading(page, HEBREW_QUESTION), "rtl");
      await shot("cancelled");
    },
  },
  {
    name: "answer-page-he",
    story: "mixed-direction",
    locale: "he",
    run: async ({ page, check, shot }) => {
      await checkFirstPage(page, check, "rtl");
      await page.getByRole("textbox").fill(ENGLISH_TYPED);
      await shot("page-1");
    },
  },
  {
    name: "persisted-en",
    story: "persisted-mixed-direction",
    locale: "en",
    run: async ({ page, check, shot }) => {
      await expectParagraphs(check, "Hebrew title", heading(page, HEBREW_QUESTION), "rtl");
      await expectParagraphs(check, "English title", heading(page, ENGLISH_QUESTION), "ltr");
      await expectParagraphs(check, "Title that starts with code", heading(page, CODE_FIRST_QUESTION), "rtl");
      await expectDirection(check, "Hebrew option answer", answer(page, HEBREW_OPTION), "rtl");
      await expectDirection(check, "Hebrew custom answer", answer(page, PERSISTED_ANSWER), "rtl");
      await shot("summary");
    },
  },
  {
    name: "persisted-he",
    story: "persisted-mixed-direction",
    locale: "he",
    run: async ({ page, check, shot }) => {
      await expectParagraphs(check, "Hebrew title", heading(page, HEBREW_QUESTION), "rtl");
      await expectParagraphs(check, "English title", heading(page, ENGLISH_QUESTION), "ltr");
      await expectDirection(check, "Hebrew custom answer", answer(page, PERSISTED_ANSWER), "rtl");
      await shot("summary");
    },
  },
  {
    name: "english-en",
    story: "single-question",
    locale: "en",
    run: async ({ page, check, shot }) => {
      await expectParagraphs(check, "English title", heading(page, SINGLE_QUESTION), "ltr");
      await expectDirection(check, "English option", page.getByText(SINGLE_OPTION, { exact: true }), "ltr");
      const input = page.getByRole("textbox");
      await expectInput(check, "Custom answer, empty", input, "", "ltr");
      await expectInput(check, "Custom answer, English", input, ENGLISH_TYPED, "ltr");
      await shot("page-1");
    },
  },
  {
    name: "english-he",
    story: "single-question",
    locale: "he",
    run: async ({ page, check, shot }) => {
      await expectParagraphs(check, "English title", heading(page, SINGLE_QUESTION), "ltr");
      const input = page.getByRole("textbox");
      await expectInput(check, "Custom answer, English", input, ENGLISH_TYPED, "ltr");
      await expectInput(check, "Custom answer, empty", input, "", "rtl");
      await shot("page-1");
    },
  },
];

function option(name: string): string | undefined {
  return process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
}

async function main() {
  const storybook = option("storybook");
  const phase = option("phase");
  const browserExecutable = option("browser-executable");
  assert.ok(storybook, "Pass --storybook=<url> for the running Storybook.");
  assert.ok(phase === "before" || phase === "after", "Pass --phase=before or --phase=after.");
  const base = new URL(storybook);
  assert.ok(base.protocol === "http:" || base.protocol === "https:", "Storybook must use HTTP or HTTPS.");
  const out = resolve(ROOT, ".openbot-build/question-card-direction-e2e", phase);
  mkdirSync(out, { recursive: true });
  const reports: CaseReport[] = cases.map((entry) => {
    const url = new URL("iframe.html", `${base.href.replace(/\/$/u, "")}/`);
    url.searchParams.set("id", `conversation-questionpromptbubble--${entry.story}`);
    url.searchParams.set("viewMode", "story");
    url.searchParams.set("globals", `locale:${entry.locale}`);
    return {
      name: entry.name,
      story: entry.story,
      locale: entry.locale,
      url: url.href,
      passed: false,
      checks: [],
      screenshots: [],
      pageErrors: [],
      errors: [],
    };
  });
  const errors: string[] = [];
  let browser: Browser | undefined;
  try {
    browser = await chromium.launch({
      ...(browserExecutable ? { executablePath: resolve(browserExecutable) } : { channel: "chrome" }),
      headless: true,
      timeout: 30_000,
    });
    for (const [index, entry] of cases.entries()) {
      const result = reports[index];
      if (!result) throw new Error("Missing case report.");
      const page = await browser.newPage({ viewport: { width: 1200, height: 860 } });
      page.setDefaultTimeout(10_000);
      page.setDefaultNavigationTimeout(30_000);
      page.on("pageerror", (error) => result.pageErrors.push(errorText(error)));
      const check: Checker = (name, expected, actual) => {
        result.checks.push({ name, expected, actual, passed: expected === actual });
      };
      const shot = async (name: string) => {
        await finishAnimations(page);
        const filename = `${entry.name}-${name}.png`;
        await page.screenshot({ path: resolve(out, filename), fullPage: true, timeout: 15_000 });
        result.screenshots.push(filename);
      };
      try {
        const response = await page.goto(result.url, { waitUntil: "load" });
        if (!response?.ok()) result.errors.push(`Story navigation returned ${response?.status() ?? "no response"}.`);
        await page.getByRole("form").first().waitFor({ state: "visible" });
        await finishAnimations(page);
        await entry.run({ page, check, t: translateFor(entry.locale), shot });
      } catch (error) {
        result.errors.push(errorText(error));
        await shot("error").catch((shotError: unknown) => result.errors.push(`Screenshot: ${errorText(shotError)}`));
      } finally {
        await page.close().catch((error: unknown) => result.errors.push(`Page close: ${errorText(error)}`));
        result.errors.push(...result.checks.filter((item) => !item.passed).map((item) => `${item.name}: failed`));
        result.errors.push(...result.pageErrors.map((error) => `pageerror: ${error}`));
        result.passed = result.errors.length === 0 && result.checks.length > 0 && result.screenshots.length > 0;
      }
    }
  } catch (error) {
    errors.push(errorText(error));
  } finally {
    await browser?.close().catch((error: unknown) => errors.push(`Browser close: ${errorText(error)}`));
    errors.push(...reports.filter((result) => !result.passed).map((result) => `${result.name}: failed`));
    const report = {
      phase,
      storybook: base.href,
      sources: SOURCES.map((path) => ({
        path,
        sha256: createHash("sha256")
          .update(readFileSync(resolve(ROOT, path)))
          .digest("hex"),
      })),
      passed: errors.length === 0,
      cases: reports,
      error: errors.length > 0 ? errors.join("\n") : null,
    };
    writeFileSync(resolve(out, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
    process.stdout.write(`${JSON.stringify({ phase, passed: report.passed, out })}\n`);
    if (!report.passed) process.exitCode = 1;
  }
}

await main().catch((error) => {
  process.stderr.write(`${errorText(error)}\n`);
  process.exitCode = 1;
});
