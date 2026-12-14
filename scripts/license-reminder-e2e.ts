import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { LicenseState } from "@openbot/contracts/license";
import { chromium, type Page } from "playwright-core";

const fourMinutes = 4 * 60_000;
const storybook = process.argv.find((arg) => arg.startsWith("--storybook="))?.slice("--storybook=".length);
assert.ok(storybook, "Pass --storybook=<url> from bun run storybook.");
const out = resolve(import.meta.dirname, "../.openbot-build/license-reminder-e2e");
mkdirSync(out, { recursive: true });
const checks: string[] = [];
async function focusWorkspace(page: Page) {
  const editor = page.locator(".composer [contenteditable=true]").first();
  await editor.waitFor();
  await page.locator(".app-loading").waitFor({ state: "detached" });
  await editor.click();
}

const browser = await chromium.launch();
try {
  for (const story of ["app--existing-user", "web-workspace--existing-user"]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const url = new URL("/iframe.html", storybook);
    url.searchParams.set("id", story);
    url.searchParams.set("viewMode", "story");
    const dialog = page.getByRole("dialog", { name: "Using OpenBot for work?" });
    await page.route("**/api/browser/v1/me/license", (route) =>
      route.fulfill({ json: { available: true, currency: "eur", license: null, used: 1, users: [], coveredBy: [] } }),
    );
    await page.clock.install();
    await page.goto(url.href);
    await focusWorkspace(page);
    if (story === "app--existing-user")
      await page.waitForFunction(() => localStorage.getItem("openbot:license-reminder:v1:user-1") !== null);
    assert.equal(await dialog.isVisible(), false);
    if (story === "web-workspace--existing-user") {
      const key = "openbot:license-reminder:v1:preview-account";
      const waitForCount = async (sent: number) =>
        page.waitForFunction(
          ({ key, sent }) => {
            const current = localStorage.getItem(key);
            return current !== null && current !== "shown" && JSON.parse(current).sent === sent;
          },
          { key, sent },
        );
      await waitForCount(99);
      await page.reload();
      await focusWorkspace(page);
      await waitForCount(99);
      await page.keyboard.type("Does this count?");
      await page.keyboard.press("Enter");
      await waitForCount(100);
      assert.equal(await dialog.isVisible(), false);
      await page.reload();
      await focusWorkspace(page);
      checks.push("The joined server contributes 99 earlier sends once. One new send reaches 100.");
    }
    await page.clock.fastForward(fourMinutes - 30_000);
    assert.equal(await dialog.isVisible(), false);
    if (story === "app--existing-user") {
      await page.clock.fastForward(25_000);
      await page.keyboard.type("Draft");
      await page.clock.fastForward(6_000);
      assert.equal(await dialog.isVisible(), false);
      await page.clock.fastForward(16_000);
      checks.push("Typing near the four-minute mark delays the reminder until a pause");
    } else {
      await page.clock.fastForward(35_000);
    }
    await dialog.waitFor();
    checks.push(`${story} waits four minutes and opens on the same visit`);
    await dialog.getByRole("button", { name: "Not now" }).click();
    await page.reload();
    await focusWorkspace(page);
    await page.clock.fastForward(fourMinutes + 5_000);
    assert.equal(await dialog.isVisible(), false);
    checks.push(`${story} uses the original send date and respects dismissal after reload`);
    await page.close();
  }
  for (const [story, account, days, messages] of [
    ["app--expanded-sidebar", "user-1", 7, 20],
    ["web-workspace--personal-email", "preview-account", 14, 100],
  ] as const) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const key = `openbot:license-reminder:v1:${account}`;
    const url = new URL("/iframe.html", storybook);
    url.searchParams.set("id", story);
    url.searchParams.set("viewMode", "story");
    const dialog = page.getByRole("dialog", { name: "Using OpenBot for work?" });
    await page.clock.install();
    const before = { firstSentAt: Date.now() - days * 86_400_000, sent: messages - 1 };
    await page.addInitScript(
      ({ key, before }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(before));
      },
      { key, before },
    );
    const free: LicenseState = { available: true, currency: "eur", license: null, used: 1, users: [], coveredBy: [] };
    let license = free;
    await page.route("**/api/browser/v1/me/license", (route) => route.fulfill({ json: license }));
    await page.route("**/api/browser/v1/me/billing/details", (route) =>
      route.fulfill({ json: { country: "PL", vatId: null } }),
    );
    await page.goto(url.href);
    await focusWorkspace(page);
    await page.keyboard.type("What does the Team license include?");
    await page.keyboard.press("Enter");
    await page.waitForFunction(
      ({ key, messages }) => {
        const saved = localStorage.getItem(key);
        return saved !== null && saved !== "shown" && JSON.parse(saved).sent === messages;
      },
      { key, messages },
    );
    assert.equal(await dialog.isVisible(), false);
    checks.push(`${story} counts message ${messages} without interrupting the chat`);
    const setUsage = (firstSentAt: number) =>
      page.evaluate(
        ({ key, firstSentAt, messages }) => {
          localStorage.setItem(key, JSON.stringify({ firstSentAt, sent: messages }));
        },
        { key, firstSentAt, messages },
      );
    await setUsage(before.firstSentAt + 86_400_000);
    await page.reload();
    await focusWorkspace(page);
    await page.clock.fastForward(fourMinutes + 5_000);
    assert.equal(await dialog.isVisible(), false);
    checks.push(`${story} waits at least ${days} days even after ${messages} messages`);
    await setUsage(before.firstSentAt);
    if (story === "web-workspace--personal-email") {
      const exclusions: [string, Partial<LicenseState>][] = [
        ["A license from another owner", { coveredBy: [{ ownerName: "Owner", ownerEmail: "owner@example.com" }] }],
        [
          "An active license",
          {
            license: {
              subscriptionId: "sub_test1",
              users: 1,
              currency: "eur",
              amount: 1000,
              status: "active",
              currentPeriodEnd: null,
              cancelAtPeriodEnd: false,
            },
          },
        ],
        ["Unavailable billing", { available: false }],
      ];
      for (const [reason, state] of exclusions) {
        license = { ...free, ...state };
        const response = page.waitForResponse("**/api/browser/v1/me/license");
        await page.reload();
        await focusWorkspace(page);
        await page.clock.fastForward(fourMinutes + 5_000);
        await (await response).finished();
        assert.equal(await dialog.isVisible(), false);
        checks.push(`${reason} suppresses the reminder`);
      }
      license = free;
    }
    await page.reload();
    await focusWorkspace(page);
    await page.clock.fastForward(fourMinutes + 5_000);
    await dialog.and(page.locator(":focus")).waitFor();
    await page.screenshot({ path: join(out, `${story}.png`) });
    await dialog.getByRole("button", { name: "Buy a license" }).click();
    const buy = page.getByRole("alertdialog", { name: "Buy a license" });
    await buy.getByRole("button", { name: "Continue to payment" }).waitFor();
    await buy.getByRole("button", { name: "Cancel", exact: true }).click();
    await buy.waitFor({ state: "hidden" });
    await page.reload();
    await focusWorkspace(page);
    await page.clock.fastForward(fourMinutes + 5_000);
    assert.equal(await dialog.isVisible(), false);
    assert.equal(await page.evaluate((key) => localStorage.getItem(key), key), "shown");
    checks.push(`${story} offers a license once and opens the purchase dialog`);
    await page.close();
  }
} finally {
  await browser.close();
  writeFileSync(join(out, "report.json"), JSON.stringify({ checks }, null, 2));
}
