import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { type AppAppearance, type AppAppearancePreference, isAppAppearance } from "@openbot/contracts/app-appearance";
import type { OpenBotDesktopApi } from "@openbot/contracts/ipc";
import { en } from "@openbot/i18n";
import { createOpenBotLogger } from "@openbot/logging";
import type { Page } from "playwright-core";
import { assertMutationAllowed, connectToDevApp } from "./dev-automation/cdp-client";
import { readDevInstanceRecords } from "./dev-automation/instance-registry";

declare global {
  interface Window {
    openbot: OpenBotDesktopApi;
  }
}

const OUT = resolve(import.meta.dirname, "../.openbot-build/appearance");
const CANVAS = { dark: "#141414", light: "#f5f5f6" } as const;
const LABEL = {
  system: en["settings.appearance.theme.system"],
  light: en["settings.appearance.theme.light"],
  dark: en["settings.appearance.theme.dark"],
} as const satisfies Record<AppAppearance, string>;

const instances = readDevInstanceRecords().filter(
  (record) => record.service === "app" && resolve(record.projectRoot) === resolve(process.cwd()),
);
assert.equal(instances.length, 1, "Start one dev app for this worktree first.");
const instance = instances[0];
assert.ok(instance);
assertMutationAllowed({
  command: "appearance-e2e",
  allowMutations: process.argv.includes("--allow-mutations"),
  instanceNamed: true,
  target: instance.instanceId,
});
const logger = createOpenBotLogger("appearance-e2e");
const session = await connectToDevApp(instance.remoteDebuggingPort, logger, {
  expectedRendererPort: instance.rendererPort,
  ownerPid: instance.pid,
});

async function savedPreference(page: Page): Promise<AppAppearancePreference> {
  const preference = await page.evaluate(() => window.openbot.getAppAppearancePreference());
  assert.ok(isAppAppearance(preference.appearance));
  return preference;
}

function settingsTitle(page: Page) {
  return page.getByRole("heading", { level: 1, name: en["app.settingsPage.title"], exact: true });
}

function themeButton(page: Page) {
  return page.getByRole("button", { name: new RegExp(`^${en["settings.appearance.theme.title"]} `) });
}

async function openSettings(page: Page) {
  if (!(await settingsTitle(page).isVisible()))
    await page.keyboard.press(process.platform === "darwin" ? "Meta+Comma" : "Control+Comma");
  await settingsTitle(page).waitFor();
  const appearance = page.getByRole("tab", { name: en["settings.appearance.title"], exact: true });
  await appearance.click();
  await themeButton(page).waitFor();
}

async function closeSettings(page: Page) {
  await settingsTitle(page).focus();
  await page.keyboard.press("Escape");
  await settingsTitle(page).waitFor({ state: "hidden" });
}

async function chooseAppearance(page: Page, next: AppAppearance) {
  await openSettings(page);
  await themeButton(page).click();
  await page.getByRole("option", { name: LABEL[next], exact: true }).click();
  await page.waitForFunction(
    async (expected) => (await window.openbot.getAppAppearancePreference()).appearance === expected,
    next,
  );
}

async function waitForClearPage(page: Page, clear: boolean) {
  await page.waitForFunction(
    (expected) => (getComputedStyle(document.body).backgroundColor === "rgba(0, 0, 0, 0)") === expected,
    clear,
  );
}

async function chooseBackdrop(page: Page, name: string) {
  await openSettings(page);
  await page.getByRole("button", { name: new RegExp(`^${en["settings.chatBackdrop.title"]} `) }).click();
  await page.getByRole("option", { name, exact: true }).click();
}

async function chooseTransparentWindow(page: Page, next: boolean) {
  await openSettings(page);
  const toggle = page.getByRole("switch", { name: en["settings.appearance.transparentWindow.title"] });
  if ((await toggle.isChecked()) !== next)
    await page.getByText(en["settings.appearance.transparentWindow.title"], { exact: true }).click();
  await page.waitForFunction(
    async (expected) => (await window.openbot.getAppAppearancePreference()).transparentWindow === expected,
    next,
  );
  await page.waitForFunction(
    (expected) => localStorage.getItem("openbot.transparentWindow") === String(expected),
    next,
  );
}

async function changeWhileLoading(page: Page, next: boolean) {
  const url = new URL("/appearance-load.svg", page.url()).href;
  const release = Promise.withResolvers<void>();
  const script = await page.addInitScript((src) => {
    document.addEventListener("readystatechange", () => {
      if (document.readyState !== "interactive") return;
      const image = new Image();
      image.hidden = true;
      image.src = src;
      document.body.append(image);
    });
  }, url);
  await page.route(url, async (route) => {
    await release.promise;
    await route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg"/>' });
  });
  try {
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: en["app.rail.settings"], exact: true }).waitFor();
    assert.equal(await page.evaluate(() => document.readyState), "interactive");
    await page.evaluate((transparentWindow) => window.openbot.setAppAppearancePreference({ transparentWindow }), next);
  } finally {
    release.resolve();
    await script.dispose();
    await page.unroute(url);
  }
  await page.waitForLoadState("load");
  await waitForClearPage(page, next);
}

async function captureWindow(page: Page, name: string): Promise<string> {
  const path = resolve(OUT, `${name}.png`);
  await page.screenshot({ path, omitBackground: true });
  return path;
}

function shownPalette(page: Page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    const style = getComputedStyle(root);
    return {
      attribute: root.dataset.openbotColorScheme ?? null,
      canvas: style.getPropertyValue("--openbot-bg-canvas").trim(),
      colorScheme: style.colorScheme,
      bodyBackground: getComputedStyle(document.body).backgroundColor,
      systemLight: matchMedia("(prefers-color-scheme: light)").matches,
    };
  });
}

async function waitForScheme(page: Page, scheme: "light" | "dark") {
  await page.waitForFunction((expected) => document.documentElement.dataset.openbotColorScheme === expected, scheme);
  const shown = await shownPalette(page);
  assert.equal(shown.canvas, CANVAS[scheme], `The canvas token is not the ${scheme} canvas.`);
  assert.equal(shown.colorScheme, scheme, `The root color-scheme is not ${scheme}.`);
  return shown;
}

mkdirSync(OUT, { recursive: true });
const page = session.page;
assert.equal(
  await page.evaluate(() => document.visibilityState),
  "visible",
  "Bring the dev app window to the front first.",
);
const original = await savedPreference(page);
const originalBackdrop = await page.evaluate(() => localStorage.getItem("openbot:chat-backdrop"));
const results = [];
const glass = [];
try {
  if (originalBackdrop !== null) await chooseBackdrop(page, en["settings.chatBackdrop.none"]);
  if (original.transparentWindow)
    await page.evaluate(() => window.openbot.setAppAppearancePreference({ transparentWindow: false }));
  for (const appearance of ["light", "dark"] as const) {
    await chooseAppearance(page, appearance);
    const shown = await waitForScheme(page, appearance);
    await page.screenshot({ path: resolve(OUT, `settings-${appearance}.png`) });
    await closeSettings(page);
    await page.screenshot({ path: resolve(OUT, `workspace-${appearance}.png`) });
    results.push({ appearance, system: null, shown });
  }
  const [light, dark] = results;
  const { platform } = await page.evaluate(() => window.openbot.getAppInfo());
  if (platform === "win32") {
    assert.deepEqual(
      [light?.shown.systemLight, dark?.shown.systemLight],
      [true, false],
      "On Windows, prefers-color-scheme does not follow the theme, so the title bar does not follow it.",
    );
  } else {
    assert.equal(
      light?.shown.systemLight,
      dark?.shown.systemLight,
      "The theme choice changed prefers-color-scheme, so visited websites change with it.",
    );
  }
  await chooseAppearance(page, "system");
  for (const system of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: system });
    const shown = await waitForScheme(page, system);
    await page.screenshot({ path: resolve(OUT, `settings-system-${system}.png`) });
    results.push({ appearance: "system", system, shown });
  }
  await page.emulateMedia({ colorScheme: null });

  if (platform === "darwin") {
    const computerLight = light?.shown.systemLight;
    for (const appearance of ["light", "dark"] as const) {
      await chooseAppearance(page, appearance);
      await chooseTransparentWindow(page, true);
      await waitForClearPage(page, true);
      await closeSettings(page);
      const shown = await waitForScheme(page, appearance);
      assert.equal(shown.bodyBackground, "rgba(0, 0, 0, 0)", "The page under a transparent window is not clear.");
      assert.equal(
        shown.systemLight,
        appearance === "light",
        `While the window is transparent, prefers-color-scheme does not follow ${appearance}.`,
      );
      glass.push({
        appearance,
        transparentWindow: true,
        shown,
        capture: await captureWindow(page, `glass-${appearance}`),
      });
    }
    await chooseTransparentWindow(page, false);
    await waitForClearPage(page, false);
    await closeSettings(page);
    const shown = await waitForScheme(page, "dark");
    assert.notEqual(
      shown.bodyBackground,
      "rgba(0, 0, 0, 0)",
      "The page is still clear after Transparent window is off.",
    );
    assert.equal(
      shown.systemLight,
      computerLight,
      "With Transparent window off, websites do not follow the computer again.",
    );
    glass.push({
      appearance: "dark",
      transparentWindow: false,
      shown,
      capture: await captureWindow(page, "solid-dark"),
    });
    await chooseBackdrop(page, en["settings.chatBackdrop.snowfall"]);
    await waitForClearPage(page, true);
    await chooseTransparentWindow(page, true);
    await chooseTransparentWindow(page, false);
    await waitForClearPage(page, true);
    glass.push({ transparentWindow: false, backdrop: "snowfall", shown: await shownPalette(page) });
    await chooseTransparentWindow(page, true);
    await chooseBackdrop(page, en["settings.chatBackdrop.none"]);
    await waitForClearPage(page, true);
    await chooseTransparentWindow(page, false);
    await waitForClearPage(page, false);
    await closeSettings(page);
    for (const transparentWindow of [true, false]) {
      await changeWhileLoading(page, transparentWindow);
      glass.push({ transparentWindow, changedWhileLoading: true, shown: await shownPalette(page) });
    }
  }
} finally {
  await page.emulateMedia({ colorScheme: null });
  await page.evaluate((preference) => window.openbot.setAppAppearancePreference(preference), original);
  const restoreBackdrop = await page.evaluate((saved) => {
    const key = "openbot:chat-backdrop";
    if (localStorage.getItem(key) === saved) return false;
    if (saved === null) localStorage.removeItem(key);
    else localStorage.setItem(key, saved);
    return true;
  }, originalBackdrop);
  if (restoreBackdrop) await page.reload();
  const backdropRestored = await page.evaluate(
    (saved) => localStorage.getItem("openbot:chat-backdrop") === saved,
    originalBackdrop,
  );
  const report = { original, hadBackdrop: originalBackdrop !== null, backdropRestored, results, glass };
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await session.close();
  assert.ok(backdropRestored, "The original backdrop was not restored.");
}
logger.info(`Checked Light, Dark, System and Transparent window. Wrote ${resolve(OUT, "report.json")}.`);
