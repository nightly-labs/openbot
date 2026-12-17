import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { OpenBotDesktopApi } from "@openbot/contracts/ipc";
import { chromium, type Page } from "playwright-core";

declare global {
  interface Window {
    openbot: OpenBotDesktopApi;
  }
}

const out = resolve(import.meta.dirname, "../.openbot-build/escape-enter-e2e");
const storybook = process.argv.find((arg) => arg.startsWith("--storybook="))?.slice("--storybook=".length);
const executablePath = process.argv
  .find((arg) => arg.startsWith("--browser-executable="))
  ?.slice("--browser-executable=".length);
assert.ok(storybook, "Pass --storybook=<url> with the URL that `bun run storybook` reports.");
const cases: string[] = [];

async function closeAndPressEnter(page: Page) {
  await page.keyboard.press("Escape");
  await page.keyboard.press("Enter");
}

async function thread(page: Page) {
  await page.goto(`${storybook}/iframe.html?id=tasks-tasks-page--default&viewMode=story`);
  const task = page.getByRole("button", { name: /^Summarise the open hiring loops/ });
  const field = page.getByRole("textbox", { name: /Message Chief in this thread/ });
  await task.click();
  const sent = await page.evaluateHandle(() => {
    const agent = window.openbot.agent;
    const messages: string[] = [];
    const send = agent.sendMessage;
    agent.sendMessage = (...args) => {
      messages.push(args[0].text);
      return send(...args);
    };
    return messages;
  });
  await field.fill("Follow up");
  await closeAndPressEnter(page);
  await field.waitFor({ state: "hidden" });
  assert.deepEqual(await sent.jsonValue(), []);
  await task.click();
  await field.fill("Follow up");
  await page.keyboard.press("Enter");
  await page.waitForFunction((messages) => messages.length > 0, sent);
  assert.deepEqual(await sent.jsonValue(), ["Follow up"]);
}

async function email(page: Page) {
  await page.goto(`${storybook}/iframe.html?id=features-email--inbox&viewMode=story`);
  await page.getByRole("button", { name: /Partnership for the Q1 campaign/ }).click();
  await page.getByRole("button", { name: "Suggest replies" }).click();
  const describe = page.getByRole("button", { name: /^Describe/ });
  const field = page.getByRole("textbox", { name: /^Describe/ });
  await describe.click();
  await field.fill("Shorter please");
  const requested = await page.evaluateHandle(() => {
    const mail = window.openbot.email;
    const instructions: string[] = [];
    const suggest = mail.suggest;
    mail.suggest = (...args) => {
      instructions.push(args[0].instruction);
      return suggest(...args);
    };
    return instructions;
  });
  await closeAndPressEnter(page);
  await field.waitFor({ state: "hidden" });
  assert.deepEqual(await requested.jsonValue(), []);
  await describe.click();
  await field.fill("Shorter please");
  await page.keyboard.press("Enter");
  await page.waitForFunction((instructions) => instructions.length > 0, requested);
  assert.deepEqual(await requested.jsonValue(), ["Shorter please"]);
}

async function server(page: Page, payment: boolean) {
  await page.goto(`${storybook}/iframe.html?id=team-add-server-flow--dialog-open&viewMode=story`);
  const plan = page.getByRole("button", { name: "Choose Standard" });
  if (payment) await plan.click();
  const target = payment ? page.getByRole("button", { name: "Open the payment page again" }) : plan;
  await target.focus();
  const action = await target.evaluateHandle((button) => {
    const state = { activated: false };
    button.addEventListener("click", () => {
      state.activated = true;
    });
    return state;
  });
  await closeAndPressEnter(page);
  await page.getByRole("dialog").waitFor({ state: "detached" });
  assert.equal((await action.jsonValue()).activated, false);
}

const browser = await chromium.launch(executablePath ? { executablePath } : { channel: "chrome" });
let passed = false;
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(60_000);
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    await page.emulateMedia({ reducedMotion });
    await thread(page);
    cases.push(`Enter sends a message only in the open thread (${reducedMotion}).`);
    await email(page);
    cases.push(`Enter requests a reply only in the open email field (${reducedMotion}).`);
    await server(page, false);
    cases.push(`Enter does not select a plan after Escape (${reducedMotion}).`);
    await server(page, true);
    cases.push(`Enter does not open the payment page after Escape (${reducedMotion}).`);
  }
  passed = true;
} finally {
  await browser.close();
  mkdirSync(out, { recursive: true });
  const report = `${JSON.stringify({ passed, cases }, null, 2)}\n`;
  writeFileSync(resolve(out, "report.json"), report);
  process.stdout.write(report);
}
