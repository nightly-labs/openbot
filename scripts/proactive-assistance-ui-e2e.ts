import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { translateFor } from "@openbot/i18n";
import { chromium } from "playwright-core";

const output = resolve(import.meta.dirname, "../.openbot-build/proactive-assistance");
mkdirSync(output, { recursive: true });
const address = process.argv.find((arg) => arg.startsWith("--storybook="))?.slice("--storybook=".length);
assert.ok(address, "Pass --storybook=<url> with this worktree's Storybook URL.");
const url = new URL("/iframe.html?id=settings-proactivity--multiple-servers&viewMode=story", address);
assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
const t = translateFor("en");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const checks: string[] = [];
const errors: string[] = [];
const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, locale: "en-US" });
page.setDefaultTimeout(10000);
page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
page.on("console", (message) => {
  if (message.text().includes("REACTIVITY_HALTED")) errors.push("REACTIVITY_HALTED");
});
function pass(message: string) {
  checks.push(message);
  process.stdout.write(`PASS ${message}\n`);
}
const main = page.locator(".follow-up-assistance");
const server = main
  .locator("section")
  .filter({ has: page.locator("article.follow-up-row") })
  .first();
const offer = server.locator("article").first();
const primary = page.getByRole("group", { name: t("followUps.primary"), exact: true }).locator(":scope > summary");
async function snapshot(name: string) {
  await page.screenshot({ path: join(output, `${name}.png`), animations: "disabled" });
}
try {
  await page.goto(url.href, { waitUntil: "domcontentloaded" });
  await primary.waitFor({ timeout: 90000 });
  await primary.click();
  await offer.waitFor();
  const primaryAgent = server.getByRole("combobox", { name: t("followUps.primary"), exact: true });
  assert.equal(await primaryAgent.inputValue(), "chief");
  assert.ok(await primaryAgent.getAttribute("aria-describedby"));
  pass("The primary agent and its help text have separate accessible names");
  const local = await page.evaluate(() => window.openbot.agent.proactiveAssistance("local"));
  const joined = await page.evaluate(() => window.openbot.agent.proactiveAssistance("team"));
  assert.equal(local.offers.length, 1);
  assert.equal(joined.offers.length, 0);
  pass("Each server has its own controls. Only one server has the private draft");
  await offer.getByText(t("followUps.viewDraft"), { exact: true }).click();
  const draft = offer.getByRole("textbox");
  assert.ok((await draft.inputValue()).length > 20);
  await draft.fill("Edit for the launch review");
  await offer.getByText(t("followUps.why"), { exact: true }).click();
  await offer.locator("blockquote").waitFor();
  await snapshot("suggestion");
  const later = offer.getByRole("button", { name: t("followUps.later"), exact: true });
  await later.click();
  await offer.getByRole("button", { name: t("followUps.unsnooze"), exact: true }).click();
  await later.waitFor();
  assert.equal(await draft.inputValue(), "Edit for the launch review");
  pass("The draft remains editable through snooze and resume. The evidence is visible");
  await page.setViewportSize({ width: 380, height: 820 });
  await offer.scrollIntoViewIfNeeded();
  await snapshot("suggestion-narrow");
  pass("Capture the evidence and offer controls in a 380 px window");
  await server.getByText(t("followUps.details"), { exact: true }).click();
  const field = server.getByLabel(t("followUps.limit"), { exact: true });
  const save = server.getByRole("button", { name: t("common.save"), exact: true });
  const reserve = server.getByRole("combobox", { name: t("followUps.reserve"), exact: true });
  await reserve.selectOption("82");
  const warning = server.getByText(t("followUps.reservePause"), { exact: true });
  await warning.waitFor();
  assert.ok(await later.isDisabled());
  await reserve.selectOption("0");
  await warning.waitFor({ state: "hidden" });
  await save.waitFor({ state: "hidden" });
  assert.ok(await later.isEnabled());
  pass("The form warns when the reserve would pause reviews. Reverting the edit restores the controls");
  await primaryAgent.selectOption("research");
  await reserve.selectOption("10");
  const unavailable = server.getByText(t("followUps.reserveUnknown"), { exact: true });
  await unavailable.waitFor();
  await reserve.selectOption("0");
  await unavailable.waitFor({ state: "hidden" });
  assert.ok(await save.isDisabled());
  await server.getByRole("checkbox", { name: t("followUps.unpriced"), exact: true }).check();
  await field.fill("240");
  await server.getByText(t("followUps.priceNeeded"), { exact: true }).waitFor();
  assert.ok(await save.isDisabled());
  await field.fill("");
  assert.ok(await save.isEnabled());
  await server.getByRole("button", { name: t("common.cancel"), exact: true }).click();
  assert.equal(await primaryAgent.inputValue(), "chief");
  pass("Unknown allowance and missing prices have distinct guidance. A limit requires a known price");
  await field.fill("0");
  assert.ok(await save.isDisabled());
  await field.fill("240");
  const send = server.getByText(t("followUps.contact"), { exact: true });
  const pace = server.getByRole("combobox", { name: t("followUps.frequency"), exact: true });
  const guidance = server.getByText(t("followUps.adaptive"), { exact: true });
  await send.click();
  await guidance.waitFor();
  assert.equal(await pace.inputValue(), "normal");
  await pace.selectOption({ label: t("followUps.quiet") });
  await send.click();
  await guidance.waitFor({ state: "hidden" });
  await pace.waitFor({ state: "hidden" });
  await send.click();
  assert.equal(await pace.inputValue(), "quiet");
  await pace.selectOption({ label: t("followUps.active") });
  pass("The pace and its explanation appear only when messages are on. Toggling them keeps the selected pace");
  await save.click();
  await save.waitFor({ state: "hidden" });
  await primary.click();
  await main.waitFor({ state: "hidden" });
  await primary.click();
  await offer.waitFor();
  assert.equal(await pace.inputValue(), "active");
  await guidance.waitFor();
  await server.getByText(t("followUps.details"), { exact: true }).click();
  assert.equal(await field.inputValue(), "240");
  await snapshot("settings-narrow");
  pass("An invalid limit blocks Save. The selected frequency and spending limit survive reopening");
  const section = main.locator("section").first();
  await offer.getByRole("button", { name: t("followUps.stop"), exact: true }).click();
  await main.locator("article").waitFor({ state: "hidden" });
  const reset = main.getByRole("button", { name: t("followUps.restore"), exact: true });
  await reset.click();
  await reset.waitFor({ state: "hidden" });
  pass("Stop and reset work without sending a draft");
  const selector = section.locator("select").first();
  await selector.selectOption("");
  await section.getByRole("button", { name: t("common.save"), exact: true }).click();
  await section.getByRole("button", { name: t("common.save"), exact: true }).waitFor({ state: "hidden" });
  assert.equal(await selector.inputValue(), "");
  pass("The user can turn off the primary agent");
  await page.reload({ waitUntil: "domcontentloaded" });
  await primary.waitFor({ timeout: 30000 });
  await primary.click();
  await offer.waitFor();
  pass("Open the primary agent directly in a 380 px window");
  await offer.getByText(t("followUps.viewDraft"), { exact: true }).click();
  await offer.getByRole("button", { name: t("followUps.useful"), exact: true }).click();
  await reset.waitFor();
  const rated = await page.evaluate(() => window.openbot.agent.proactiveAssistance("local"));
  assert.equal(rated.ratings[0]?.accepted, true);
  await reset.click();
  await reset.waitFor({ state: "hidden" });
  const cleared = await page.evaluate(() => window.openbot.agent.proactiveAssistance("local"));
  assert.deepEqual(cleared.ratings, []);
  pass("A single Useful rating can be reset immediately");
  await page.setViewportSize({ width: 1200, height: 900 });
  url.searchParams.set("id", "settings-proactivity--private-notice");
  await page.goto(url.href, { waitUntil: "domcontentloaded" });
  const notice = page.getByRole("listitem").filter({ hasText: t("followUps.alert") });
  await notice.getByText(t("followUps.alert"), { exact: true }).waitFor({ timeout: 30000 });
  assert.doesNotMatch(await notice.innerText(), /checklist|launch|rollback/i);
  await notice.getByRole("button", { name: t("common.open"), exact: true }).click();
  await page
    .locator(".follow-up-data")
    .getByRole("group", { name: t("followUps.viewDraft") })
    .first()
    .waitFor();
  await notice.waitFor({ state: "detached" });
  pass("Open goes directly from a private notice to the draft on its server");
  assert.deepEqual(errors, []);
  writeFileSync(join(output, "ui.json"), JSON.stringify({ passed: true, checks, errors }, null, 2));
} catch (error) {
  writeFileSync(join(output, "ui.json"), JSON.stringify({ passed: false, checks, errors }, null, 2));
  await snapshot("ui-failure").catch(() => undefined);
  throw error;
} finally {
  await browser.close();
}
