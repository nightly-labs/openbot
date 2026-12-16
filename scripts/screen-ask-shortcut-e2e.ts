import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { resolve } from "node:path";
import { promisify } from "node:util";
import { resolveLocale, translateFor } from "@openbot/i18n";
import {
  defaultShortcut,
  parseShortcutOverrides,
  shortcutText,
} from "@openbot/ui/features/settings/keyboard-shortcuts";
import type { Page } from "playwright-core";
import { argument, connectChannelE2e, waitFor, writeReport } from "./channel-e2e-support";
import { findBrowserProcessId } from "./dev-automation/cdp-client";

const service = argument("service") ?? "app";
assert.ok(service === "app" || service === "test-client", "Use --service=app or --service=test-client.");
const name = `screen-ask-shortcut-${service}`;
const expectConflict = process.argv.includes("--default-in-use");
const testMenuBar = process.argv.includes("--menu-bar");
const testWelcome = process.argv.includes("--welcome");
assert.ok(!testWelcome || process.platform === "darwin", "--welcome requires macOS.");
assert.ok(!testMenuBar || process.platform === "darwin", "--menu-bar requires macOS.");
const client = await connectChannelE2e(name, service);
const { page } = client;
page.setDefaultTimeout(8_000);
const report = {
  passed: false,
  service,
  cancelled: false,
  recorded: false,
  preventedReassignment: false,
  restoredAfterReload: false,
  welcome: testWelcome ? false : null,
  menuBarWithShortcutOff: testMenuBar ? false : null,
  reset: expectConflict ? null : false,
  conflictKeptPrevious: expectConflict ? false : null,
  conflictNoticeReturned: expectConflict ? false : null,
  resetAll: false,
  preferencesRestored: false,
};
const enableKey = "openbot:screen-ask-shortcut";
const shortcutsKey = "openbot:keyboard-shortcuts";
const welcomeKey = "openbot:screen-ask-welcome";
const keys = [enableKey, shortcutsKey, "openbot:screen-ask-taken-shown", welcomeKey];
const saved = await page.evaluate((names) => names.map((key) => ({ key, value: localStorage.getItem(key) })), keys);
const t = translateFor(resolveLocale("system", await page.evaluate(() => document.documentElement.lang)));
const platform = process.platform === "darwin" || process.platform === "win32" ? process.platform : "linux";
const developmentShortcut = shortcutText(
  defaultShortcut("askScreen", { platform, browser: false, development: true }),
  platform,
  t,
);
const title = t("agent.screenAsk.title");
const record = page.getByRole("button", { name: t("settings.shortcuts.change", { command: title }), exact: true });
const toggle = page.getByRole("switch", { name: title, exact: true });
const resetScreen = page
  .locator('[data-settings-row="agent.screenAsk.title"]')
  .getByRole("button", { name: t("settings.shortcuts.reset"), exact: true });
const tab = page.getByRole("tab", { name: t("settings.tab.keyboard.title"), exact: true });
const closeSettings = page.getByRole("button", { name: t("common.close"), exact: true });

async function openSettings() {
  if (!(await tab.isVisible())) await page.getByRole("button", { name: t("app.rail.settings"), exact: true }).click();
  await tab.click();
  await record.waitFor();
}

async function binding() {
  const values = await page.evaluate(
    ({ enableKey, shortcutsKey }) => ({
      enabled: localStorage.getItem(enableKey) !== "off",
      shortcuts: localStorage.getItem(shortcutsKey),
    }),
    { enableKey, shortcutsKey },
  );
  return { enabled: values.enabled, shortcut: parseShortcutOverrides(values.shortcuts).askScreen };
}

async function savedShortcuts() {
  return parseShortcutOverrides(await page.evaluate((key) => localStorage.getItem(key), shortcutsKey));
}

function savedBinding(enabled: boolean, code?: string | null) {
  return waitFor(
    page,
    "saved screen shortcut",
    binding,
    (value) => value.enabled === enabled && (code === undefined || (value.shortcut?.code ?? null) === code),
    5_000,
  );
}

async function startRecording() {
  await record.click();
  await record.getByText(t("settings.shortcuts.recording"), { exact: true }).waitFor();
}

async function checkDefaultConflict() {
  await page
    .getByRole("alert")
    .filter({ hasText: t("agent.screenAsk.taken", { shortcut: developmentShortcut }) })
    .waitFor();
}

async function shownPicker(): Promise<Page> {
  const found = await waitFor(
    page,
    "the screen selection window",
    async () => {
      for (const item of page.context().pages()) {
        if (!item.url().includes("surface=screen-ask")) continue;
        const shown = await item
          .evaluate(() => document.querySelector("canvas.screen-ask-image:not([hidden])") !== null)
          .catch(() => false);
        if (shown) return item;
      }
      return null;
    },
    (item) => item !== null,
    30_000,
  );
  assert.ok(found);
  return found;
}

async function checkMenuBar() {
  await closeSettings.click();
  const browser = page.context().browser();
  assert.ok(browser);
  const session = await browser.newBrowserCDPSession();
  const { processInfo } = await session.send("SystemInfo.getProcessInfo").finally(() => session.detach());
  const pid = findBrowserProcessId(processInfo);
  assert.ok(pid, "No Electron process for this development instance.");
  const helper = resolve(import.meta.dirname, "screen-ask-menu.swift");
  const [picker] = await Promise.all([
    shownPicker(),
    promisify(execFile)("/usr/bin/swift", [helper, String(pid), title], { timeout: 25_000 }),
  ]);
  try {
    await picker.getByRole("button", { name: t("common.cancel"), exact: true }).waitFor();
    const closed = picker.waitForEvent("close");
    await picker.keyboard.press("Escape").catch((error) => {
      if (!picker.isClosed()) throw error;
    });
    await closed;
  } finally {
    if (!picker.isClosed()) await picker.close();
  }
}

async function checkWelcome() {
  await closeSettings.click();
  const target = await page.evaluate(async (key) => {
    localStorage.removeItem(key);
    const server = (await window.openbot.servers.list()).find((item) => item.active);
    if (!server) throw new Error("Select the development server.");
    const [agent] = await window.openbot.agent.listAgents(server.id);
    if (!agent) throw new Error("Create a development agent.");
    return { serverId: server.id, agentId: agent.id };
  }, welcomeKey);
  const initial = await binding();
  const key = initial.shortcut?.code === "KeyJ" ? "u" : "j";
  const code = `Key${key.toUpperCase()}`;
  for (const first of [true, false]) {
    await page.evaluate((target) => window.openbot.screenAsk.open(target), target);
    const picker = await shownPicker();
    try {
      const change = picker.getByRole("button", { name: t("settings.shortcuts.change", { command: title }) });
      if (first) {
        if (!initial.shortcut) await picker.getByText(developmentShortcut, { exact: true }).waitFor();
        await change.click();
        await picker.keyboard.press("Escape");
        await change.getByText(t("settings.shortcuts.recording")).waitFor({ state: "hidden" });
        assert.deepEqual(await binding(), initial);
        await change.click();
        await picker.keyboard.press(`Control+Alt+Shift+${key}`);
        const saved = await savedBinding(true, code);
        assert.deepEqual(saved.shortcut, { code, ctrl: true, alt: true, shift: true, meta: false });
        await picker.getByRole("button", { name: t("agent.screenAsk.startSelection"), exact: true }).click();
      }
      await picker.getByRole("button", { name: t("common.cancel"), exact: true }).waitFor();
      assert.equal(await change.count(), 0);
    } finally {
      if (!picker.isClosed()) await picker.close();
    }
  }
  assert.equal((await binding()).shortcut?.code, code);
}

try {
  await openSettings();
  if (!(await toggle.isChecked())) await toggle.press("Space");
  const original = await savedBinding(true);
  await startRecording();
  await page.keyboard.press("j");
  await page.getByText(t("settings.shortcuts.refused.invalid"), { exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await page.getByText(t("settings.shortcuts.refused.invalid"), { exact: true }).waitFor({ state: "hidden" });
  assert.deepEqual(await savedBinding(true), original);
  report.cancelled = true;

  const key = original.shortcut?.code === "KeyJ" ? "u" : "j";
  const code = `Key${key.toUpperCase()}`;
  await startRecording();
  await page.keyboard.press(`Control+Alt+Shift+${key}`);
  const custom = await savedBinding(true, code);
  assert.deepEqual(custom.shortcut, { code, ctrl: true, alt: true, shift: true, meta: false });
  report.recorded = true;
  const search = t("settings.shortcuts.command.globalSearch");
  const recordSearch = page.getByRole("button", {
    name: t("settings.shortcuts.change", { command: search }),
    exact: true,
  });
  await recordSearch.click();
  await page.keyboard.press(`Control+Alt+Shift+${key}`);
  const warning = page.getByText(t("settings.shortcuts.refused.taken", { command: title }), { exact: true });
  await warning.waitFor();
  await page.keyboard.press("Escape");
  await warning.waitFor({ state: "hidden" });
  assert.deepEqual(await savedBinding(true, code), custom);
  report.preventedReassignment = true;
  await page.reload();
  await openSettings();
  assert.deepEqual(await savedBinding(true, code), custom);
  report.restoredAfterReload = true;

  await toggle.press("Space");
  await savedBinding(false);
  if (testMenuBar) {
    await checkMenuBar();
    report.menuBarWithShortcutOff = true;
    await openSettings();
  }
  await toggle.press("Space");
  assert.deepEqual(await savedBinding(true, code), custom);
  await resetScreen.click();
  if (expectConflict) {
    await checkDefaultConflict();
    assert.deepEqual(await savedBinding(true, code), custom);
    report.conflictKeptPrevious = true;
  } else {
    const reset = await savedBinding(true, null);
    assert.equal(reset.shortcut, undefined);
    await page.getByText(developmentShortcut, { exact: true }).waitFor();
    report.reset = true;
    await startRecording();
    await page.keyboard.press(`Control+Alt+Shift+${key}`);
    assert.deepEqual(await savedBinding(true, code), custom);
  }

  await recordSearch.click();
  await page.keyboard.press("Control+Alt+Shift+y");
  await waitFor(page, "custom search shortcut", savedShortcuts, (value) => value.globalSearch?.code === "KeyY", 5_000);
  await page.getByRole("button", { name: t("settings.shortcuts.resetAll"), exact: true }).click();
  const remaining = await waitFor(
    page,
    "reset all shortcuts",
    savedShortcuts,
    (value) => !value.globalSearch && (expectConflict || !value.askScreen),
    5_000,
  );
  assert.deepEqual(remaining, expectConflict ? { askScreen: custom.shortcut } : {});
  if (expectConflict) await checkDefaultConflict();
  report.resetAll = true;
  if (expectConflict) {
    const choose = page.getByRole("button", { name: t("agent.screenAsk.takenNotice.action"), exact: true });
    for (let attempt = 0; attempt < 2; attempt++) {
      await toggle.press("Space");
      await savedBinding(false);
      await resetScreen.click();
      await savedBinding(false, null);
      await toggle.press("Space");
      await checkDefaultConflict();
      await choose.click();
      await choose.waitFor({ state: "hidden" });
      await startRecording();
      await page.keyboard.press(`Control+Alt+Shift+${key}`);
      assert.deepEqual(await savedBinding(true, code), custom);
    }
    report.conflictNoticeReturned = true;
  }
  if (testWelcome) {
    await checkWelcome();
    report.welcome = true;
  }
} finally {
  try {
    await page.evaluate((items) => {
      for (const { key, value } of items) {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
      }
    }, saved);
    await page.reload();
    await page.getByRole("button", { name: t("app.rail.settings"), exact: true }).waitFor();
    assert.deepEqual(
      await page.evaluate((names) => names.map((key) => ({ key, value: localStorage.getItem(key) })), keys),
      saved,
    );
    report.preferencesRestored = true;
  } finally {
    report.passed =
      report.preferencesRestored &&
      report.welcome !== false &&
      report.resetAll &&
      (report.reset === true || (report.conflictKeptPrevious === true && report.conflictNoticeReturned === true));
    process.stdout.write(`${writeReport(name, report)}\n`);
    await client.close();
  }
}
