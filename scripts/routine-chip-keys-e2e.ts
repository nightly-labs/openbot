import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { translateFor } from "@openbot/i18n";
import { type Browser, chromium, type Page } from "playwright-core";

const ROOT = resolve(import.meta.dirname, "..");
const t = translateFor("en");

interface Check {
  name: string;
  story: string;
  chip: string;
  before: string | null;
  after: string | null;
  menuOpened: boolean;
  passed: boolean;
  error: string | null;
}

interface Report {
  phase: "before" | "after";
  storybook: string;
  passed: boolean;
  checks: Check[];
  pageErrors: string[];
  error: string | null;
}

function errorText(error: unknown): string {
  return error instanceof Error ? (error.stack ?? error.message) : String(error);
}

function storyUrl(base: URL, id: string): string {
  const url = new URL("iframe.html", `${base.href.replace(/\/$/u, "")}/`);
  url.searchParams.set("id", id);
  url.searchParams.set("viewMode", "story");
  return url.href;
}

async function chipText(page: Page, label: string): Promise<string> {
  return (await page.getByRole("button", { name: label }).first().innerText()).trim();
}

async function closedChipKey(
  page: Page,
  base: URL,
  story: string,
  chip: string,
  key: string,
  menuExpected = true,
): Promise<Check> {
  const check: Check = {
    name: `${chip} + ${key}`,
    story,
    chip,
    before: null,
    after: null,
    menuOpened: false,
    passed: false,
    error: null,
  };
  try {
    await page.goto(storyUrl(base, story), { waitUntil: "load" });
    const trigger = page.getByRole("button", { name: chip }).first();
    await trigger.waitFor({ state: "visible", timeout: 120_000 });
    check.before = await chipText(page, chip);
    await trigger.focus();
    await page.keyboard.press(key);
    const listbox = page.getByRole("listbox");
    await listbox.waitFor({ state: "visible", timeout: 3_000 }).then(
      () => {
        check.menuOpened = true;
      },
      () => undefined,
    );
    if (check.menuOpened) {
      await page.keyboard.press("Escape");
      await listbox.waitFor({ state: "detached" });
    }
    check.after = await chipText(page, chip);
    assert.equal(check.after, check.before, "A key on a closed chip must not change its value.");
    if (menuExpected) assert.ok(check.menuOpened, "A key that would change a closed chip must open its menu.");
    check.passed = true;
  } catch (error) {
    check.error = errorText(error);
  }
  return check;
}

async function menuChoice(page: Page, base: URL): Promise<Check> {
  const story = "routines-schedule-card--created";
  const chip = t("routine.picker.frequency");
  const check: Check = {
    name: `${chip} menu choice`,
    story,
    chip,
    before: null,
    after: null,
    menuOpened: false,
    passed: false,
    error: null,
  };
  try {
    await page.goto(storyUrl(base, story), { waitUntil: "load" });
    const trigger = page.getByRole("button", { name: chip }).first();
    await trigger.waitFor({ state: "visible", timeout: 120_000 });
    check.before = await chipText(page, chip);
    await trigger.click();
    await page.getByRole("listbox").waitFor({ state: "visible" });
    check.menuOpened = true;
    await page.getByRole("option", { name: t("routine.kind.weekly"), exact: true }).click();
    await page.getByRole("listbox").waitFor({ state: "detached" });
    check.after = await chipText(page, chip);
    assert.equal(check.after, t("routine.kind.weekly"), "A choice in the open menu must change the value.");
    check.passed = true;
  } catch (error) {
    check.error = errorText(error);
  }
  return check;
}

async function main() {
  const storybook = process.argv.find((arg) => arg.startsWith("--storybook="))?.slice("--storybook=".length);
  const phase = process.argv.find((arg) => arg.startsWith("--phase="))?.slice("--phase=".length);
  assert.ok(storybook, "Pass --storybook=<url> for the running Storybook.");
  assert.ok(phase === "before" || phase === "after", "Pass --phase=before or --phase=after.");
  const base = new URL(storybook);
  assert.ok(base.protocol === "http:" || base.protocol === "https:", "Storybook must use HTTP or HTTPS.");
  const out = resolve(ROOT, ".openbot-build/routine-chip-keys-e2e", phase);
  mkdirSync(out, { recursive: true });
  const report: Report = { phase, storybook: base.href, passed: false, checks: [], pageErrors: [], error: null };
  let browser: Browser | undefined;
  try {
    browser = await chromium.launch({ headless: true, timeout: 30_000 });
    const page = await browser.newPage({ viewport: { width: 1200, height: 860 } });
    page.setDefaultTimeout(10_000);
    page.setDefaultNavigationTimeout(120_000);
    page.on("pageerror", (error) => report.pageErrors.push(errorText(error)));
    const card = "routines-schedule-card--created";
    const frequency = t("routine.picker.frequency");
    for (const key of ["w", "m", "ArrowRight", "ArrowLeft"]) {
      report.checks.push(await closedChipKey(page, base, card, frequency, key));
    }
    report.checks.push(await closedChipKey(page, base, card, frequency, "d", false));
    report.checks.push(
      await closedChipKey(page, base, "routines-schedule-picker--monthly", t("routine.picker.dayOfMonth"), "d"),
    );
    report.checks.push(await menuChoice(page, base));
  } catch (error) {
    report.error = errorText(error);
  } finally {
    await browser?.close().catch((error: unknown) => {
      report.error = [report.error, `Browser close: ${errorText(error)}`].filter(Boolean).join("\n");
    });
    report.passed =
      report.error === null &&
      report.pageErrors.length === 0 &&
      report.checks.length > 0 &&
      report.checks.every((check) => check.passed);
    writeFileSync(resolve(out, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
    process.stdout.write(`${JSON.stringify(report)}\n`);
    if (!report.passed) process.exitCode = 1;
  }
}

await main().catch((error) => {
  process.stderr.write(`${errorText(error)}\n`);
  process.exitCode = 1;
});
