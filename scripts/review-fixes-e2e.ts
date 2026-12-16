import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, type Page } from "playwright-core";

const out = resolve(import.meta.dirname, "../.openbot-build/review-fixes-e2e");
const storybook = process.argv.find((arg) => arg.startsWith("--storybook="))?.slice("--storybook=".length);
assert.ok(storybook, "Pass --storybook=<url> with the URL that `bun run storybook` reports.");
const cases: string[] = [];

async function open(page: Page, id: string) {
  await page.goto(`${storybook}/iframe.html?id=${id}&viewMode=story`);
}

function submitCalls(): number {
  const preview = window.__STORYBOOK_PREVIEW__;
  if (!preview || !("currentRender" in preview)) return 0;
  const render = preview.currentRender;
  if (typeof render !== "object" || render === null || !("story" in render)) return 0;
  const story = render.story;
  if (typeof story !== "object" || story === null || !("initialArgs" in story)) return 0;
  const args = story.initialArgs;
  if (typeof args !== "object" || args === null || !("onSubmit" in args)) return 0;
  const onSubmit = args.onSubmit;
  if (typeof onSubmit !== "function" || !("mock" in onSubmit)) return 0;
  const mock = onSubmit.mock;
  if (typeof mock !== "object" || mock === null || !("calls" in mock)) return 0;
  return Array.isArray(mock.calls) ? mock.calls.length : 0;
}

async function heldEnterOnMention(page: Page) {
  await open(page, "conversation-composereditor--empty");
  const field = page.getByRole("textbox").first();
  await field.waitFor();
  await field.click();
  await page.keyboard.type("@");
  const option = page.getByRole("option").first();
  await option.waitFor();
  await page.keyboard.down("Enter");
  await option.waitFor({ state: "detached" });
  for (let repeat = 0; repeat < 5; repeat += 1) {
    await field.dispatchEvent("keydown", {
      key: "Enter",
      code: "Enter",
      repeat: true,
      bubbles: true,
      cancelable: true,
    });
  }
  await page.keyboard.up("Enter");
  assert.equal(await page.evaluate(submitCalls), 0);
  await page.keyboard.type(" hello");
  await page.keyboard.press("Enter");
  await page.waitForFunction(submitCalls);
}

async function ambientPause(page: Page, id: string, selector: string) {
  await open(page, id);
  const target = page.locator(selector).first();
  await target.waitFor({ state: "attached" });
  const playState = () =>
    target.evaluate(
      (element, pseudo) => getComputedStyle(element, pseudo).animationPlayState,
      selectorPseudo(selector),
    );
  assert.equal(await playState(), "running");
  await page.evaluate(() => document.documentElement.setAttribute("data-openbot-ambient-motion-paused", ""));
  assert.equal(await playState(), "paused");
}

async function avatarColorRollback(page: Page) {
  await open(page, "settings-shared-agent-form--save-failure");
  await page.getByRole("button", { name: "Edit agent avatar" }).click();
  const colors = page.getByRole("group", { name: "Avatar color" }).getByRole("button");
  await colors.first().waitFor();
  const pressed = () => colors.evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-pressed")));
  const before = await pressed();
  const choice = before.findIndex((state) => state !== "true");
  assert.ok(choice >= 0);
  await colors.nth(choice).click();
  await page.waitForFunction(
    (expected) =>
      JSON.stringify(
        [...document.querySelectorAll('[aria-label="Avatar color"] button')].map((button) =>
          button.getAttribute("aria-pressed"),
        ),
      ) === expected,
    JSON.stringify(before),
  );
}

function selectorPseudo(selector: string): string | null {
  return selector.endsWith("::before") ? "::before" : selector.endsWith("::after") ? "::after" : null;
}

const browser = await chromium.launch({ channel: "chrome" });
let passed = false;
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(30_000);
  await heldEnterOnMention(page);
  cases.push("Holding Enter to pick a mention does not send; a later Enter sends.");
  await avatarColorRollback(page);
  cases.push("A failed avatar color save returns the editor to the saved color.");
  await ambientPause(page, "servers-hosted-server-upsell--modal", ".hosted-upsell-laptop-lid");
  cases.push("Hosted server upsell animation pauses with ambient motion.");
  await ambientPause(page, "conversation-creditsholdcard--balance", ".credits-rail-spin");
  cases.push("Credits glow pauses with ambient motion.");
  passed = true;
} finally {
  await browser.close();
  mkdirSync(out, { recursive: true });
  const report = `${JSON.stringify({ passed, cases }, null, 2)}\n`;
  writeFileSync(resolve(out, "report.json"), report);
  process.stdout.write(report);
}
