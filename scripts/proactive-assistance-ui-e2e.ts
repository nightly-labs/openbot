import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { translateFor } from "@openbot/i18n";
import { chromium, type Locator } from "playwright-core";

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
page.setDefaultNavigationTimeout(90000);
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
const settings = page.locator(".follow-up-settings");
const server = main.locator("section").first();
const primary = page.getByRole("group", { name: t("followUps.primary"), exact: true }).locator(":scope > summary");
const primaryAgent = server.getByRole("button", { name: t("followUps.primary"), exact: true });
const tabs = settings.getByRole("tablist", { name: t("followUps.data"), exact: true });
const topicsTab = tabs.getByRole("tab", { name: t("followUps.topicSettings"), exact: true });
const listTab = tabs.getByRole("tab", { name: t("followUps.list"), exact: true });
const alertsTab = tabs.getByRole("tab", { name: t("followUps.alertsTab"), exact: true });
const sourcesTab = tabs.getByRole("tab", { name: t("followUps.sources"), exact: true });
const alerts = settings.getByRole("tabpanel", { name: t("followUps.alertsTab"), exact: true });
const from = alerts.getByRole("button", { name: t("followUps.contactFrom") });
const to = alerts.getByRole("button", { name: t("followUps.contactTo") });
const contact = (area: Locator) => area.getByRole("switch", { name: t("followUps.contact"), exact: true });
const sendSuggestions = contact(server);
const save = server.getByRole("button", { name: t("common.save"), exact: true });
const localAssistance = () => page.evaluate(() => window.openbot.agent.proactiveAssistance("local"));
const list = settings.getByRole("tabpanel", { name: t("followUps.list"), exact: true });
const offer = list.locator("article.follow-up-suggestion").first();
const more = offer.getByRole("button", { name: t("followUps.more") });
const sources = offer.getByRole("button", { name: t("followUps.sources"), exact: true });
const details = server.getByRole("button", { name: t("followUps.budgetButton"), exact: true });
const draft = offer.getByRole("textbox", { name: t("followUps.viewDraft"), exact: true });
const limit = server.getByLabel(t("followUps.dailyBudget"), { exact: true });
const accountLimit = server.getByLabel(t("followUps.sharedBudget"), { exact: true });
const action = (name: string) => page.getByRole("menuitem", { name, exact: true });
async function choose(control: Locator, name: string) {
  await control.click();
  await page.getByRole("option", { name, exact: true }).click();
}
async function feedback(label: string) {
  await more.click();
  await action(label).click();
}
async function checkWidth() {
  const clipped = await settings.evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    return [...element.querySelectorAll("button,summary,input,textarea,blockquote")]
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
  const topics = settings.getByRole("group", { name: t("followUps.topicSettings"), exact: true });
  const topicSwitch = (name: string) => topics.getByRole("switch", { name, exact: true });
  const deadlines = topicSwitch(t("followUps.commitment"));
  const replies = topicSwitch(t("followUps.waiting"));
  const nextSteps = topicSwitch(t("followUps.goal"));
  const ideas = topicSwitch(t("followUps.idea"));
  assert.equal(await topicsTab.getAttribute("aria-selected"), "true");
  for (const control of [deadlines, replies, nextSteps]) {
    assert.ok(await control.isVisible());
    assert.ok(await control.isChecked());
  }
  assert.ok(await ideas.isVisible());
  assert.equal(await ideas.isChecked(), false);
  assert.ok(await draft.isHidden());
  const icons = topics.locator("img.follow-up-topic-icon");
  assert.equal(await icons.count(), 4);
  await icons.evaluateAll(async (images) => {
    await Promise.all(images.map((image) => image instanceof HTMLImageElement && image.decode()));
    await document.fonts.ready;
  });
  await snapshot("overview");
  pass("Proactivity opens with four topic switches. Ideas starts off");
  await topicsTab.press("ArrowRight");
  assert.ok(await listTab.evaluate((button) => document.activeElement === button));
  assert.equal(await topicsTab.getAttribute("aria-selected"), "true");
  await listTab.press("ArrowRight");
  await page.keyboard.press("Enter");
  await settings.getByRole("tabpanel", { name: t("followUps.alertsTab"), exact: true }).waitFor();
  assert.ok(await primary.isHidden());
  const master = settings.getByText(t("followUps.title"), { exact: true });
  const costNotice = settings.getByText(t("followUps.howReviews"), { exact: true });
  await master.click();
  await costNotice.waitFor();
  await topicsTab.click();
  assert.ok(await costNotice.isVisible());
  for (const control of [deadlines, replies, nextSteps, ideas]) assert.equal(await control.isChecked(), false);
  await master.click();
  await deadlines.waitFor();
  for (const control of [deadlines, replies, nextSteps]) assert.ok(await control.isChecked());
  assert.equal(await ideas.isChecked(), false);
  pass("Moving focus past Follow-ups keeps the draft closed");
  pass("The main switch pauses and resumes the selected topics. The cost notice stays visible");
  await ideas.press("Space");
  await topics.getByRole("switch", { name: t("followUps.idea"), checked: true }).waitFor();
  await topics.getByText(t("followUps.idea"), { exact: true }).click();
  await topics.getByRole("switch", { name: t("followUps.idea"), checked: false }).waitFor();
  assert.ok(await deadlines.isChecked());
  pass("The keyboard and the topic label turn Ideas on and off without changing Deadlines");
  await primary.click();
  await primaryAgent.waitFor();
  assert.equal(await primaryAgent.innerText(), "Chief");
  assert.ok(await primaryAgent.getAttribute("aria-describedby"));
  await sendSuggestions.waitFor();
  assert.equal(await sendSuggestions.isChecked(), false);
  await server.getByText(t("followUps.listOnlyHint"), { exact: true }).waitFor();
  assert.equal(await details.getAttribute("aria-expanded"), "false");
  assert.ok((await limit.isHidden()) && (await accountLimit.isHidden()));
  assert.ok(await draft.isHidden());
  await checkWidth();
  await snapshot("primary-settings");
  const beforeMessages = (await localAssistance()).settings;
  assert.equal(beforeMessages.frequency, "active");
  await sendSuggestions.press("Space");
  await server.getByText(t("followUps.paceHint"), { exact: true }).waitFor();
  assert.ok(await sendSuggestions.isChecked());
  assert.ok(await save.isHidden());
  assert.deepEqual((await localAssistance()).settings, { ...beforeMessages, contact: true });
  await server.getByText(t("followUps.contact"), { exact: true }).click();
  await server.getByText(t("followUps.listOnlyHint"), { exact: true }).waitFor();
  assert.deepEqual((await localAssistance()).settings, beforeMessages);
  pass("One switch changes only message permission. The keyboard and label both work");
  await primaryAgent.click();
  const search = page.locator(".ui-search-select-input");
  await search.fill("research");
  const research = page.getByRole("option").filter({ hasText: "Research" });
  await research.waitFor();
  assert.match(await research.innerText(), /claude/);
  await page.keyboard.press("Escape");
  await search.waitFor({ state: "hidden" });
  assert.equal(await primaryAgent.innerText(), "Chief");
  pass("The picker shows the agent name and model during search. Escape keeps the selected agent");
  const local = await page.evaluate(() => window.openbot.agent.proactiveAssistance("local"));
  const joined = await page.evaluate(() => window.openbot.agent.proactiveAssistance("team"));
  assert.equal(local.offers.length, 1);
  assert.equal(joined.offers.length, 0);
  pass("Each server has its own controls. Only one server has the private draft");
  await primary.click();
  await main.waitFor({ state: "hidden" });
  await listTab.click();
  await draft.waitFor();
  const editText = "Edit for the launch review";
  assert.ok((await draft.inputValue()).length > 20);
  assert.equal(await sources.getAttribute("aria-expanded"), "false");
  assert.ok(await offer.locator("blockquote").first().isHidden());
  assert.ok(await action(t("followUps.stop")).isHidden());
  await checkWidth();
  await snapshot("suggestion");
  pass("Follow-ups shows the editable draft first. Feedback and sources stay closed");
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
  const snooze = offer.locator(".follow-up-suggestion-title time");
  await feedback(t("followUps.later"));
  await snooze.waitFor();
  await feedback(t("followUps.unsnooze"));
  await snooze.waitFor({ state: "hidden" });
  assert.equal(await draft.inputValue(), editText);
  pass("The draft remains editable through snooze and resume. The evidence is visible");
  await page.setViewportSize({ width: 380, height: 820 });
  await offer.scrollIntoViewIfNeeded();
  await checkWidth();
  await snapshot("suggestion-narrow");
  await feedback(t("followUps.later"));
  await snooze.waitFor();
  await checkWidth();
  await snapshot("suggestion-snoozed-narrow");
  await feedback(t("followUps.unsnooze"));
  await snooze.waitFor({ state: "hidden" });
  await sources.click();
  await offer.locator("blockquote").first().waitFor({ state: "hidden" });
  assert.equal(await draft.inputValue(), editText);
  pass("The draft and its sources fit in a 380 px window");
  await list.getByRole("button", { name: t("followUps.following"), exact: true }).click();
  const filter = list.getByRole("button", { name: t("followUps.allServers"), exact: true });
  await choose(filter, "OpenBot team");
  await offer.waitFor({ state: "hidden" });
  await choose(filter, t("followUps.allServers"));
  await draft.waitFor();
  await checkWidth();
  pass("The server filter hides the local draft and shows it again for all servers");
  await topicsTab.click();
  await draft.waitFor({ state: "hidden" });
  await primary.click();
  await primaryAgent.waitFor();
  await checkWidth();
  await snapshot("primary-narrow");
  await details.click();
  await accountLimit.waitFor();
  const shared = server.locator(".follow-up-account-limit");
  const cancelAccount = shared.getByRole("button", { name: t("common.cancel"), exact: true });
  const saveAccount = shared.getByRole("button", { name: t("common.save"), exact: true });
  for (const field of [accountLimit, limit])
    assert.equal(await field.getAttribute("placeholder"), t("followUps.noLimit"));
  await accountLimit.fill("1.234");
  assert.ok(await saveAccount.isDisabled());
  assert.ok(await limit.isDisabled());
  assert.ok(await sendSuggestions.isDisabled());
  await cancelAccount.click();
  assert.equal(await accountLimit.inputValue(), "");
  await accountLimit.fill("1,80");
  await alertsTab.click();
  await from.waitFor();
  assert.ok(await to.isVisible());
  assert.ok(await contact(alerts).isHidden());
  await topicsTab.click();
  assert.equal(await accountLimit.inputValue(), "1.80");
  await saveAccount.click();
  await saveAccount.waitFor({ state: "hidden" });
  assert.equal((await localAssistance()).account?.dailyLimitCents, 180);
  assert.equal(await accountLimit.inputValue(), "1.80");
  await accountLimit.fill("");
  await saveAccount.click();
  await saveAccount.waitFor({ state: "hidden" });
  assert.equal((await localAssistance()).account?.dailyLimitCents, null);
  assert.equal(await accountLimit.inputValue(), "");
  pass("The shared dollar budget accepts a decimal comma. Cancel and clear leave the personal budget alone");
  const reserve = server.getByRole("button", { name: t("followUps.keepAvailable") });
  await choose(reserve, "82%");
  const warning = server.getByText(t("followUps.reservePause"), { exact: true });
  await warning.waitFor();
  assert.ok(await accountLimit.isDisabled());
  await choose(reserve, "0%");
  await warning.waitFor({ state: "hidden" });
  await save.waitFor({ state: "hidden" });
  assert.ok(await accountLimit.isEnabled());
  pass("The form warns when the reserve would pause reviews. Reverting the edit restores the controls");
  await primaryAgent.click();
  await search.fill("research");
  await research.click();
  await choose(reserve, "10%");
  const unavailable = server.getByText(t("followUps.reserveUnknown"), { exact: true });
  await unavailable.waitFor();
  await choose(reserve, "0%");
  await unavailable.waitFor({ state: "hidden" });
  assert.ok(await save.isDisabled());
  await server.getByRole("checkbox", { name: t("followUps.unpriced"), exact: true }).check();
  await limit.fill("2.40");
  await server.getByText(t("followUps.priceNeeded"), { exact: true }).waitFor();
  assert.ok(await save.isDisabled());
  await limit.fill("");
  assert.ok(await save.isEnabled());
  await server.getByRole("button", { name: t("common.cancel"), exact: true }).click();
  assert.equal(await primaryAgent.innerText(), "Chief");
  pass("Unknown allowance and missing prices have distinct guidance. A limit requires a known price");
  for (const invalid of ["0", "-1", "1.234", "0.001", "1e2", "1,000.00", "10000.01"]) {
    await limit.fill(invalid);
    assert.ok(await save.isDisabled(), invalid);
    assert.equal(await limit.getAttribute("aria-invalid"), "true");
  }
  for (const [amount, cents] of [
    [".01", 1],
    ["10000", 1_000_000],
    ["", null],
  ] as const) {
    await limit.fill(amount);
    await save.click();
    await save.waitFor({ state: "hidden" });
    assert.equal((await localAssistance()).settings.dailyLimitCents, cents);
  }
  pass("Both budget endpoints save exact cents. Invalid amounts and fractions of a cent cannot be saved");
  await limit.pressSequentially("2.40");
  assert.ok(await save.isEnabled());
  await sendSuggestions.press("Space");
  assert.ok(await sendSuggestions.isChecked());
  await alertsTab.click();
  await main.waitFor({ state: "hidden" });
  await from.waitFor();
  assert.ok(await alerts.getByRole("button", { name: t("followUps.frequency") }).isHidden());
  assert.deepEqual((await localAssistance()).settings, beforeMessages);
  await topicsTab.click();
  assert.equal(await limit.inputValue(), "2.40");
  assert.ok(await sendSuggestions.isChecked());
  await save.click();
  await save.waitFor({ state: "hidden" });
  const active = await localAssistance();
  assert.deepEqual(active.settings, { ...beforeMessages, contact: true, dailyLimitCents: 240 });
  assert.deepEqual(
    (await page.evaluate(() => window.openbot.agent.proactiveAssistance("team"))).settings,
    joined.settings,
  );
  pass("Changing tabs keeps the draft. Save applies the budget and message choice to one server");
  await primary.click();
  await main.waitFor({ state: "hidden" });
  await primary.click();
  await primaryAgent.waitFor();
  assert.ok(await sendSuggestions.isChecked());
  await details.click();
  await limit.waitFor();
  assert.equal(await limit.inputValue(), "2.40");
  await limit.scrollIntoViewIfNeeded();
  await snapshot("settings-narrow");
  await limit.fill("3.50");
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
  for (const control of [primaryAgent, sendSuggestions, save, accountLimit, limit, reserve])
    assert.ok(await control.isDisabled());
  assert.ok(await details.isEnabled());
  assert.equal(await accountLimit.inputValue(), "1.80");
  await retry.click();
  await save.waitFor({ state: "hidden" });
  assert.equal(await limit.inputValue(), "2.40");
  assert.ok(await primaryAgent.isEnabled());
  pass("The account limit from another client appears in dollars. Retry restores the saved personal limit");
  assert.ok(await sendSuggestions.isChecked());
  await sendSuggestions.press("Space");
  await server.getByText(t("followUps.listOnlyHint"), { exact: true }).waitFor();
  const silent = await localAssistance();
  assert.deepEqual(silent.settings, { ...active.settings, contact: false });
  assert.equal(silent.offers.length, 1);
  pass("Turning messages off keeps the budget, the saved preferences and the private draft");
  await primary.click();
  await listTab.click();
  await feedback(t("followUps.stop"));
  await offer.waitFor({ state: "hidden" });
  await topicsTab.click();
  await primary.click();
  const reset = main.getByRole("button", { name: t("followUps.restore"), exact: true });
  await reset.click();
  await reset.waitFor({ state: "hidden" });
  pass("Stop and reset work without sending a draft");
  await choose(primaryAgent, t("followUps.off"));
  await save.click();
  await save.waitFor({ state: "hidden" });
  assert.equal(await primaryAgent.innerText(), t("followUps.off"));
  assert.ok(await sendSuggestions.isHidden());
  await alertsTab.click();
  await alerts.getByRole("button", { name: t("followUps.contactTo") }).waitFor();
  assert.ok(await from.isVisible());
  pass("Turning off the primary agent hides its message switch and keeps alert hours");
  await page.reload({ waitUntil: "domcontentloaded" });
  await listTab.waitFor({ timeout: 30000 });
  await listTab.click();
  await offer.waitFor();
  await checkWidth();
  await feedback(t("followUps.useful"));
  await topicsTab.click();
  await primary.click();
  await reset.waitFor();
  const rated = await page.evaluate(() => window.openbot.agent.proactiveAssistance("local"));
  assert.equal(rated.ratings[0]?.accepted, true);
  await reset.click();
  await reset.waitFor({ state: "hidden" });
  const cleared = await page.evaluate(() => window.openbot.agent.proactiveAssistance("local"));
  assert.deepEqual(cleared.ratings, []);
  pass("A single Useful rating can be reset immediately");
  await page.reload({ waitUntil: "domcontentloaded" });
  await listTab.waitFor({ timeout: 30000 });
  await listTab.click();
  await feedback(t("followUps.skip"));
  await topicsTab.click();
  await primary.click();
  await reset.waitFor();
  const dismissed = await page.evaluate(() => window.openbot.agent.proactiveAssistance("local"));
  assert.equal(dismissed.ratings[0]?.accepted, false);
  assert.deepEqual(dismissed.offers, []);
  assert.deepEqual(dismissed.stopped, []);
  await reset.click();
  await reset.waitFor({ state: "hidden" });
  pass("Dismiss removes only this draft and leaves the topic on");
  const team = main.getByRole("region", { name: "OpenBot team" });
  const teamAgent = team.getByRole("button", { name: t("followUps.primary"), exact: true });
  const teamDetails = team.getByRole("button", { name: t("followUps.budgetButton"), exact: true });
  const teamContact = contact(team);
  const teamBudget = team.getByRole("textbox", { name: t("followUps.dailyBudget"), exact: true });
  const chief = page.getByRole("option").filter({ hasText: "Chief" });
  const saveTeam = team.getByRole("button", { name: t("common.save"), exact: true });
  assert.ok(await teamDetails.isHidden());
  assert.ok(await teamContact.isHidden());
  await teamAgent.click();
  await chief.click();
  await chief.waitFor({ state: "hidden" });
  assert.equal(await teamContact.isChecked(), false);
  await team.getByText(t("followUps.primaryInfo"), { exact: true }).waitFor();
  await teamContact.press("Space");
  assert.equal(await teamContact.isChecked(), true);
  assert.deepEqual(
    (await page.evaluate(() => window.openbot.agent.proactiveAssistance("team"))).settings,
    joined.settings,
  );
  await teamDetails.click();
  await teamBudget.waitFor();
  await saveTeam.click({ trial: true });
  await teamBudget.fill("2.50");
  await team.getByRole("button", { name: t("common.cancel"), exact: true }).click();
  await teamDetails.waitFor({ state: "hidden" });
  assert.ok(await teamBudget.isHidden());
  assert.ok(await teamContact.isHidden());
  assert.equal(await teamAgent.innerText(), t("followUps.off"));
  await teamAgent.click();
  await chief.click();
  await chief.waitFor({ state: "hidden" });
  assert.equal(await teamDetails.getAttribute("aria-expanded"), "false");
  await teamDetails.click();
  assert.equal(await teamBudget.inputValue(), "");
  assert.equal(await teamContact.isChecked(), false);
  pass("Opening a budget shows Save. Cancel restores the first agent setup without a budget");
  await teamDetails.click();
  await teamContact.press("Space");
  await saveTeam.click();
  await saveTeam.waitFor({ state: "hidden" });
  const teamSettings = await page.evaluate(
    async () => (await window.openbot.agent.proactiveAssistance("team")).settings,
  );
  assert.equal(teamSettings.contact, true);
  assert.equal(teamSettings.frequency, "normal");
  assert.equal(teamSettings.dailyLimitCents, null);
  await primary.click();
  await main.waitFor({ state: "hidden" });
  await primary.click();
  await teamContact.waitFor();
  assert.ok(await teamContact.isChecked());
  assert.equal(await sendSuggestions.isChecked(), false);
  await team.getByText(t("followUps.paceHint"), { exact: true }).waitFor();
  await teamContact.press("Space");
  await team.getByText(t("followUps.listOnlyHint"), { exact: true }).waitFor();
  assert.deepEqual((await page.evaluate(() => window.openbot.agent.proactiveAssistance("team"))).settings, {
    ...teamSettings,
    contact: false,
  });
  await teamContact.press("Space");
  await team.getByText(t("followUps.paceHint"), { exact: true }).waitFor();
  assert.equal((await localAssistance()).settings.contact, false);
  pass("A new agent starts private. Each server keeps its own message choice for agents with the same name");
  await primary.click();
  await alertsTab.click();
  await from.waitFor();
  await checkWidth();
  await snapshot("alert-hours");
  await choose(from, "10:00 AM");
  await choose(to, "6:00 PM");
  const toggle = alerts.getByText(t("agentSettings.notificationLevel.title"), { exact: true });
  await toggle.click();
  await from.waitFor({ state: "hidden" });
  assert.ok(await to.isHidden());
  await topicsTab.click();
  await primary.click();
  await teamContact.waitFor();
  assert.ok(await teamContact.isChecked());
  assert.ok(await teamContact.isDisabled());
  await team.getByText(t("followUps.silent"), { exact: true }).waitFor();
  await primary.click();
  await alertsTab.click();
  await toggle.click();
  await from.waitFor();
  assert.equal(await from.innerText(), "10:00 AM");
  assert.equal(await to.innerText(), "6:00 PM");
  await topicsTab.click();
  await primary.click();
  await teamContact.waitFor();
  assert.ok(await teamContact.isEnabled());
  assert.ok(await teamContact.isChecked());
  assert.equal(await sendSuggestions.isChecked(), false);
  await checkWidth();
  pass("Turning alerts off and on keeps the hours and both message choices");
  const permissions = settings.getByRole("tabpanel", { name: t("followUps.sources"), exact: true });
  await sourcesTab.click();
  const localSources = permissions.getByRole("button", { name: `${t("common.edit")} · Local` });
  await localSources.waitFor();
  const noticeText = permissions.getByText(t("followUps.sourceNotice"), { exact: true });
  await noticeText.waitFor();
  assert.ok((await permissions.innerText()).includes(t("followUps.agentChats")));
  const checkedAt = permissions.getByText(t("followUps.justChecked"), { exact: true }).first();
  await checkedAt.waitFor();
  assert.ok(!(await checkedAt.innerText()).includes(t("followUps.clear")));
  await snapshot("sources-status");
  const sourceDetails = permissions.getByRole("button", { name: t("followUps.details"), exact: true });
  assert.equal(await sourceDetails.count(), 0);
  assert.doesNotMatch(await permissions.innerText(), /reviews today|of 12|standard checks a day/iu);
  const noticeSpace = await noticeText.evaluate((text) => {
    const box = text.closest(".follow-up-source-list")?.getBoundingClientRect();
    return box ? box.bottom - text.getBoundingClientRect().bottom : 0;
  });
  assert.ok(noticeSpace >= 8);
  await checkWidth();
  pass("Sources shows permissions and the privacy notice without a daily counter or a Details button");
  await localSources.click();
  const mailbox = permissions.getByRole("button", { name: t("followUps.email"), exact: true });
  const mailAgent = permissions.getByRole("button", { name: t("followUps.mailAgent"), exact: true });
  await choose(mailbox, "la••h · ex••e.com");
  assert.equal(await mailbox.innerText(), "la••h · ex••e.com");
  await choose(mailAgent, "Research");
  assert.equal(await mailAgent.innerText(), "Research");
  await checkWidth();
  const saveSources = permissions.getByRole("button", { name: t("common.save"), exact: true });
  await saveSources.click();
  await localSources.waitFor();
  const mailboxSummary = permissions.getByText(t("email.page.title"), { exact: false });
  await mailboxSummary.waitFor();
  await localSources.click();
  assert.equal(await mailAgent.innerText(), "Research");
  await choose(mailbox, t("followUps.off"));
  await mailAgent.waitFor({ state: "hidden" });
  await saveSources.click();
  const scope = permissions.getByText(t("followUps.scope"), { exact: true });
  await scope.waitFor();
  await permissions.getByRole("button", { name: t("common.cancel"), exact: true }).click();
  await permissions.getByRole("button", { name: t("common.back"), exact: true }).click();
  await mailboxSummary.waitFor();
  await localSources.click();
  await choose(mailbox, t("followUps.off"));
  await saveSources.click();
  await scope.waitFor();
  await saveSources.click();
  await localSources.waitFor();
  assert.ok(await mailboxSummary.isHidden());
  assert.equal((await page.evaluate(() => window.openbot.agent.followUps("local"))).settings.mailboxId, null);
  pass("The source list reflects saved email access. Removing it requires confirmation and supports cancel");
  await page.setViewportSize({ width: 1200, height: 900 });
  const settingsSearch = page.getByRole("searchbox", { name: t("app.settingsPage.search"), exact: true });
  for (const [label, target, query] of [
    [t("followUps.alerts"), alertsTab],
    [t("followUps.primary"), primary, t("followUps.frequency")],
    [t("followUps.primary"), primary, t("followUps.alertFrequency")],
    [t("followUps.primary"), primary],
    [t("followUps.primary"), primary, t("followUps.reachOut")],
    [t("followUps.primary"), primary, t("followUps.contact")],
    [t("followUps.primary"), primary, t("followUps.dailyBudget")],
    [t("followUps.list"), listTab],
    [t("followUps.sources"), sourcesTab],
    [t("followUps.topicSettings"), topicsTab],
    [t("followUps.commitment"), deadlines],
    [t("followUps.waiting"), replies],
    [t("followUps.goal"), nextSteps],
    [t("followUps.idea"), ideas],
  ] as const) {
    await settingsSearch.fill(query ?? label);
    await page
      .locator(".settings-page-result")
      .filter({ has: page.getByText(label, { exact: true }) })
      .click();
    await target.and(page.locator(":focus")).waitFor();
    if ((await target.getAttribute("role")) === "tab") assert.equal(await target.getAttribute("aria-selected"), "true");
    else if (target === primary) await primaryAgent.waitFor();
  }
  pass("Settings search opens the matching tab and focuses the selected topic switch or row");
  url.searchParams.set("id", "settings-proactivity--paused-server");
  await page.goto(url.href, { waitUntil: "domcontentloaded" });
  await deadlines.waitFor({ timeout: 30000 });
  assert.ok(await primary.isHidden());
  for (const key of ["followUps.primary", "followUps.dailyBudget"] as const) {
    await settingsSearch.fill(t(key));
    await page
      .getByRole("status")
      .filter({ hasText: t("app.settingsPage.noResults") })
      .waitFor();
  }
  await settingsSearch.fill(t("followUps.sources"));
  await page
    .locator(".settings-page-result")
    .filter({ has: page.getByText(t("followUps.sources"), { exact: true }) })
    .click();
  await permissions.getByText(t("followUps.paused"), { exact: true }).waitFor();
  const checkTeam = permissions.getByRole("button", { name: `${t("followUps.checkNow")} · OpenBot team` });
  assert.ok(await checkTeam.isHidden());
  await permissions.getByRole("button", { name: `${t("common.edit")} · OpenBot team` }).click();
  await permissions.getByRole("checkbox", { name: t("followUps.allAgents") }).check();
  await saveSources.click();
  await checkTeam.waitFor();
  await permissions.getByText(t("followUps.agentChats"), { exact: true }).waitFor();
  assert.ok((await page.evaluate(() => window.openbot.agent.followUps("team"))).settings.enabled);
  pass("Search hides unsupported controls. Selecting agents resumes checks on a paused joined server");
  url.searchParams.set("id", "settings-proactivity--private-notice");
  await page.goto(url.href, { waitUntil: "domcontentloaded" });
  const notice = page.getByRole("listitem").filter({ hasText: t("followUps.alert") });
  await notice.getByText(t("followUps.alert"), { exact: true }).waitFor({ timeout: 30000 });
  assert.doesNotMatch(await notice.innerText(), /checklist|launch|rollback/i);
  await page.locator(`.window-rail-button[aria-label^="${t("app.rail.settings")}"]`).click();
  await page
    .locator(".settings-modal-nav")
    .getByRole("tab", { name: t("followUps.title"), exact: true })
    .click();
  await primary.click();
  await primaryAgent.waitFor();
  assert.ok(await notice.isVisible());
  pass("The private notice stays visible when the user opens the agent settings");
  await notice.getByRole("button", { name: t("common.open"), exact: true }).click();
  const noticeOffer = page.locator(".follow-up-suggestion").first();
  await noticeOffer.getByRole("textbox", { name: t("followUps.viewDraft") }).waitFor();
  await notice.waitFor({ state: "detached" });
  assert.equal(await listTab.getAttribute("aria-selected"), "true");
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
  url.searchParams.set("id", "settings-proactivity--setting-link");
  await page.goto(url.href, { waitUntil: "domcontentloaded" });
  const card = page.locator(".setting-link-card").filter({ hasText: t("followUps.title") });
  await card.getByRole("button", { name: t("chat.actionCard.open") }).click({ timeout: 30000 });
  await deadlines.waitFor();
  assert.equal(await topicsTab.getAttribute("aria-selected"), "true");
  pass("Open in the chat card goes directly to Proactivity and the topic switches");
  url.searchParams.set("id", "settings-proactivity--offline-server");
  await page.goto(url.href, { waitUntil: "domcontentloaded" });
  const coverage = settings.locator(".follow-up-coverage").filter({
    hasText: t("followUps.serverCount", { included: "2", total: "4" }),
  });
  await coverage.click({ timeout: 30000 });
  const servers = settings.locator(".follow-up-server-list");
  for (const reason of ["followUps.serverOffline", "followUps.updateServer"] as const) {
    await servers.getByText(t(reason), { exact: true }).waitFor();
  }
  assert.equal(await servers.getByRole("switch").count(), 2);
  await snapshot("server-coverage");
  pass("Offline and older servers stay in the total. Both explain why there is no switch");
  await page.setViewportSize({ width: 380, height: 820 });
  url.searchParams.set("id", "settings-proactivity--multiple-servers");
  url.searchParams.set("globals", "locale:pt");
  await page.goto(url.href, { waitUntil: "domcontentloaded" });
  const portuguese = translateFor("pt");
  const firstTab = settings.getByRole("tab", { name: portuguese("followUps.topicSettings"), exact: true });
  await firstTab.waitFor({ timeout: 30000 });
  await firstTab.focus();
  for (const key of [
    "followUps.list",
    "followUps.alertsTab",
    "followUps.sources",
    "followUps.topicSettings",
  ] as const) {
    await page.keyboard.press("ArrowRight");
    const tab = settings.getByRole("tab", { name: portuguese(key), exact: true });
    await tab.and(page.locator(":focus")).waitFor();
    await page.keyboard.press("Enter");
    await settings.getByRole("tabpanel", { name: portuguese(key), exact: true }).waitFor();
    if (key === "followUps.list") await snapshot("tabs-narrow");
  }
  pass("All four Portuguese tabs open with the keyboard in a 380 px window");
  assert.deepEqual(errors, []);
  writeFileSync(join(output, "ui.json"), JSON.stringify({ passed: true, checks, errors }, null, 2));
} catch (error) {
  writeFileSync(join(output, "ui.json"), JSON.stringify({ passed: false, checks, errors }, null, 2));
  await snapshot("ui-failure").catch(() => undefined);
  throw error;
} finally {
  await browser.close();
}
