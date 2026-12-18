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
await page.addInitScript(() => {
  let copied = "";
  Object.defineProperty(navigator, "clipboard", {
    value: {
      writeText: async (value: string) => {
        copied = value;
      },
      readText: async () => copied,
    },
  });
});
page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
page.on("console", (message) => {
  if (/REACTIVITY_HALTED|PRIMITIVE_IN_EFFECT_CALLBACK/.test(message.text())) errors.push(message.text().slice(0, 200));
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
const more = offer.getByRole("button", { name: t("followUps.more") });
const sources = offer.getByRole("button", { name: t("followUps.sources"), exact: true });
const details = server.getByRole("button", { name: t("followUps.details"), exact: true });
const draft = offer.getByRole("textbox", { name: t("followUps.viewDraft"), exact: true });
const limit = server.getByLabel(t("followUps.limit"), { exact: true });
const accountLimit = server.getByLabel(t("followUps.accountLimit"), { exact: true });
const action = (name: string) => page.getByRole("menuitem", { name, exact: true });
async function checkWidth() {
  const clipped = await main.evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    return [...element.querySelectorAll("button,select,input,textarea,blockquote")]
      .filter((control) => {
        const rect = control.getBoundingClientRect();
        return (
          rect.width > 1 &&
          (rect.left < Math.max(bounds.left, 0) - 1 || rect.right > Math.min(bounds.right, window.innerWidth) + 1)
        );
      })
      .map((control) => control.getAttribute("aria-label") ?? control.tagName);
  });
  assert.deepEqual(clipped, []);
}
async function snapshot(name: string) {
  await page.screenshot({ path: join(output, `${name}.png`), animations: "disabled" });
}
try {
  await page.goto(url.href, { waitUntil: "domcontentloaded" });
  await primary.waitFor({ timeout: 90000 });
  const topics = page.getByRole("group", { name: t("followUps.topicSettings"), exact: true });
  const topicSummary = topics.locator(":scope > summary");
  const idea = topics.getByText(t("followUps.idea"), { exact: true });
  assert.ok(await idea.isHidden());
  assert.ok((await topicSummary.innerText()).includes(t("followUps.commitment")));
  await snapshot("overview");
  await topicSummary.click();
  await page.getByText(t("followUps.howReviews"), { exact: true }).waitFor();
  await idea.click();
  await topicSummary.getByText(t("followUps.idea"), { exact: false }).waitFor();
  await idea.click();
  await topicSummary.getByText(t("followUps.idea"), { exact: false }).waitFor({ state: "hidden" });
  await topicSummary.click();
  await idea.waitFor({ state: "hidden" });
  assert.ok((await topicSummary.innerText()).includes(t("followUps.commitment")));
  pass("Topics shows the active choices. Turning Ideas on and off updates the summary");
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
  await draft.waitFor();
  const editText = "Edit for the launch review";
  assert.ok((await draft.inputValue()).length > 20);
  assert.equal(await sources.getAttribute("aria-expanded"), "false");
  assert.equal(await details.getAttribute("aria-expanded"), "false");
  assert.ok(await offer.locator("blockquote").first().isHidden());
  assert.ok((await limit.isHidden()) && (await accountLimit.isHidden()));
  assert.ok(await action(t("followUps.stop")).isHidden());
  await checkWidth();
  await snapshot("suggestion");
  pass("The editable draft appears first. Costs, feedback and sources stay closed");
  const copy = offer.getByRole("button", { name: t("common.copy"), exact: true });
  await draft.fill("");
  assert.ok(await copy.isDisabled());
  await draft.fill(editText);
  await copy.click();
  await offer.getByRole("button", { name: t("common.copied"), exact: true }).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), editText);
  pass("Copy uses the edited text and is disabled for an empty draft");
  await more.focus();
  await page.keyboard.press("Enter");
  await action(t("followUps.useful")).waitFor();
  await action(t("followUps.skip")).waitFor();
  await action(t("followUps.stop")).waitFor();
  await page.keyboard.press("Escape");
  await action(t("followUps.stop")).waitFor({ state: "hidden" });
  await page.waitForFunction(() => document.activeElement?.closest(".follow-up-suggestion-heading") != null);
  pass("The keyboard opens the menu. Escape closes it and restores focus");
  await sources.click();
  await offer.locator("blockquote").first().waitFor();
  const openMessage = offer.getByRole("button", { name: t("followUps.openChat") }).first();
  assert.equal(
    await openMessage.getAttribute("aria-describedby"),
    await offer.locator("blockquote").first().getAttribute("id"),
  );
  await snapshot("suggestion-sources");
  const later = offer.getByRole("button", { name: t("followUps.later"), exact: true });
  await later.click();
  await offer.getByRole("button", { name: t("followUps.unsnooze"), exact: true }).click();
  await later.waitFor();
  assert.equal(await draft.inputValue(), editText);
  pass("The draft remains editable through snooze and resume. The evidence is visible");
  await page.setViewportSize({ width: 380, height: 820 });
  await offer.scrollIntoViewIfNeeded();
  await checkWidth();
  await snapshot("suggestion-narrow");
  await later.click();
  const resume = offer.getByRole("button", { name: t("followUps.unsnooze"), exact: true });
  await resume.waitFor();
  await checkWidth();
  await snapshot("suggestion-snoozed-narrow");
  await resume.click();
  await sources.click();
  await offer.locator("blockquote").first().waitFor({ state: "hidden" });
  assert.equal(await draft.inputValue(), editText);
  pass("Capture the evidence and offer controls in a 380 px window");
  await details.click();
  await accountLimit.waitFor();
  const shared = server.locator(".follow-up-account-limit");
  await accountLimit.fill("180");
  await shared.getByRole("button", { name: t("common.cancel"), exact: true }).click();
  assert.equal(await accountLimit.inputValue(), "");
  await accountLimit.fill("180");
  const saveAccount = shared.getByRole("button", { name: t("common.save"), exact: true });
  await saveAccount.click();
  await saveAccount.waitFor({ state: "hidden" });
  assert.equal(await accountLimit.inputValue(), "180");
  await accountLimit.fill("");
  await saveAccount.click();
  await saveAccount.waitFor({ state: "hidden" });
  assert.equal(await accountLimit.inputValue(), "");
  pass("Details shows both limits. A server owner can cancel, save and clear the account limit");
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
  await limit.fill("240");
  await server.getByText(t("followUps.priceNeeded"), { exact: true }).waitFor();
  assert.ok(await save.isDisabled());
  await limit.fill("");
  assert.ok(await save.isEnabled());
  await server.getByRole("button", { name: t("common.cancel"), exact: true }).click();
  assert.equal(await primaryAgent.inputValue(), "chief");
  pass("Unknown allowance and missing prices have distinct guidance. A limit requires a known price");
  await limit.fill("0");
  assert.ok(await save.isDisabled());
  await limit.fill("240");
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
  assert.ok(await pace.getAttribute("aria-describedby"));
  await details.click();
  await guidance.waitFor();
  await checkWidth();
  assert.equal(await limit.inputValue(), "240");
  await snapshot("settings-narrow");
  pass("An invalid limit blocks Save. The selected frequency and spending limit survive reopening");
  await details.click();
  await pace.selectOption("quiet");
  await save.waitFor();
  await page.evaluate(async () => {
    const api = window.openbot.agent;
    const { revision, account } = await api.proactiveAssistance("local");
    if (!account) throw new Error("Missing test account");
    await api.changeProactiveAssistance(
      { kind: "account", revision, accountRevision: account.revision, dailyLimitCents: 180 },
      "local",
    );
  });
  const retry = server.getByRole("button", { name: t("common.retry"), exact: true });
  await retry.waitFor();
  const contact = server.getByLabel(t("followUps.contact"), { exact: true });
  for (const control of [primaryAgent, contact, pace, save]) assert.ok(await control.isDisabled());
  assert.ok(await details.isEnabled());
  await details.click();
  assert.equal(await accountLimit.inputValue(), "180");
  for (const control of [accountLimit, limit, reserve]) assert.ok(await control.isDisabled());
  await details.click();
  await retry.click();
  await save.waitFor({ state: "hidden" });
  assert.equal(await pace.inputValue(), "active");
  for (const control of [primaryAgent, contact, pace]) assert.ok(await control.isEnabled());
  pass("Details shows a new account limit during an edit conflict. Retry restores the saved settings");
  const section = main.locator("section").first();
  await more.click();
  await action(t("followUps.stop")).click();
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
  await checkWidth();
  await more.click();
  await action(t("followUps.useful")).click();
  await reset.waitFor();
  const rated = await page.evaluate(() => window.openbot.agent.proactiveAssistance("local"));
  assert.equal(rated.ratings[0]?.accepted, true);
  await reset.click();
  await reset.waitFor({ state: "hidden" });
  const cleared = await page.evaluate(() => window.openbot.agent.proactiveAssistance("local"));
  assert.deepEqual(cleared.ratings, []);
  pass("A single Useful rating can be reset immediately");
  await page.reload({ waitUntil: "domcontentloaded" });
  await primary.waitFor({ timeout: 30000 });
  await primary.click();
  await offer.waitFor();
  await more.click();
  await action(t("followUps.skip")).click();
  await reset.waitFor();
  const dismissed = await page.evaluate(() => window.openbot.agent.proactiveAssistance("local"));
  assert.equal(dismissed.ratings[0]?.accepted, false);
  assert.deepEqual(dismissed.offers, []);
  assert.deepEqual(dismissed.stopped, []);
  await reset.click();
  await reset.waitFor({ state: "hidden" });
  pass("Dismiss removes only this draft and leaves the topic on");
  await page.setViewportSize({ width: 1200, height: 900 });
  url.searchParams.set("id", "settings-proactivity--private-notice");
  await page.goto(url.href, { waitUntil: "domcontentloaded" });
  const notice = page.getByRole("listitem").filter({ hasText: t("followUps.alert") });
  await notice.getByText(t("followUps.alert"), { exact: true }).waitFor({ timeout: 30000 });
  assert.doesNotMatch(await notice.innerText(), /checklist|launch|rollback/i);
  await notice.getByRole("button", { name: t("common.open"), exact: true }).click();
  const noticeOffer = page.locator(".follow-up-suggestion").first();
  await noticeOffer.getByRole("textbox", { name: t("followUps.viewDraft") }).waitFor();
  await notice.waitFor({ state: "detached" });
  pass("Open goes directly from a private notice to the draft on its server");
  await noticeOffer.getByRole("button", { name: t("followUps.sources"), exact: true }).click();
  const evidence = await noticeOffer.locator("blockquote").first().innerText();
  await noticeOffer
    .getByRole("button", { name: t("followUps.openChat") })
    .first()
    .click();
  await noticeOffer.waitFor({ state: "hidden" });
  await page.locator("[data-chat-search-message]").filter({ hasText: evidence }).first().waitFor();
  pass("The time next to a quote opens the original message in chat");
  assert.deepEqual(errors, []);
  writeFileSync(join(output, "ui.json"), JSON.stringify({ passed: true, checks, errors }, null, 2));
} catch (error) {
  writeFileSync(join(output, "ui.json"), JSON.stringify({ passed: false, checks, errors }, null, 2));
  await snapshot("ui-failure").catch(() => undefined);
  throw error;
} finally {
  await browser.close();
}
