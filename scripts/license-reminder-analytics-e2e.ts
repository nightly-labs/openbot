import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { OpenBotDesktopApi } from "@openbot/contracts/ipc";
import { ANALYTICS_GENERATIONS } from "@openbot/telemetry";
import { chromium } from "playwright-core";
import { z } from "zod";

const storybook = process.argv.find((arg) => arg.startsWith("--storybook="))?.slice("--storybook=".length);
assert.ok(storybook, "Pass --storybook=<url> from bun run storybook.");
const url = new URL("/iframe.html?id=app--existing-user&viewMode=story", storybook);
const out = resolve(import.meta.dirname, "../.openbot-build/license-reminder-analytics-e2e");
mkdirSync(out, { recursive: true });
const eventSchema = z.object({
  type: z.literal("track"),
  payload: z.object({
    name: z.enum(["license_action", "sales_contact_clicked"]),
    profileId: z.string(),
    properties: z.record(z.string(), z.unknown()),
  }),
});
const cases = {
  not_now: ["reminder_shown", "reminder_dismissed"],
  escape: ["reminder_shown", "reminder_dismissed"],
  outside: ["reminder_shown", "reminder_dismissed"],
  cancel: ["reminder_shown", "buy_opened", "buy_dismissed"],
  checkout: ["reminder_shown", "buy_opened", "checkout_clicked", "checkout_opened"],
  failed: ["reminder_shown", "buy_opened", "checkout_clicked", "checkout_opened"],
  contact: ["reminder_shown", "buy_opened", "sales_contact_clicked"],
};
const checks: string[] = [];
const browser = await chromium.launch();
try {
  for (const [choice, expected] of Object.entries(cases)) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await page.clock.install();
    await page.addInitScript((choice) => {
      let api: OpenBotDesktopApi | undefined;
      Object.defineProperty(window, "openbot", {
        configurable: true,
        get: () => api,
        set: (value: OpenBotDesktopApi | undefined) => {
          api = value;
          if (!value) return;
          const info = value.getAppInfo;
          value.getAppInfo = async () => ({
            ...(await info()),
            analyticsCaptureUrl: `${location.origin}/capture`,
            analyticsInstallId: "anonymous-test",
          });
          value.getAnalyticsPreference = async () => ({ enabled: choice !== "escape" });
          if (choice === "failed")
            value.license.openCheckout = async () => {
              throw new Error("private-test-value");
            };
          if (choice === "contact") {
            const state = value.license.getState;
            value.license.getState = async () => ({ ...(await state()), used: 26 });
            value.openExternal = async () => {};
          }
        },
      });
    }, choice);
    const events: z.infer<typeof eventSchema>["payload"][] = [];
    const last = expected.at(-1);
    await page.route("**/capture/**", (route) => {
      const event = eventSchema.safeParse(route.request().postDataJSON());
      if (event.success) events.push(event.data.payload);
      return route.fulfill({ json: {} });
    });
    await page.goto(url.href);
    await page.waitForFunction(() => localStorage.getItem("openbot:license-reminder:v1:user-1") !== null);
    await page.clock.fastForward(245_000);
    const reminder = page.getByRole("dialog", { name: "Using OpenBot for work?" });
    await reminder.and(page.locator(":focus")).waitFor();
    const received = page.waitForResponse((response) => {
      if (!response.url().startsWith(`${url.origin}/capture/`)) return false;
      const latest = events.at(-1);
      return (latest?.properties.action ?? latest?.name) === last;
    });
    if (choice === "escape") await page.keyboard.press("Escape");
    else if (choice === "outside") await page.mouse.click(10, 10);
    else if (choice === "not_now") await reminder.getByRole("button", { name: "Not now" }).click();
    else {
      await reminder.getByRole("button", { name: "Buy a license" }).click();
      const buy = page.getByRole("alertdialog", { name: "Buy a license" });
      const name = choice === "contact" ? "Contact us" : choice === "cancel" ? "Cancel" : "Continue to payment";
      await buy.getByRole("button", { name, exact: true }).click();
      if (choice === "checkout" || choice === "cancel") await buy.waitFor({ state: "hidden" });
    }
    await received;
    await reminder.waitFor({ state: "hidden" });
    assert.deepEqual(
      events.map((event) => event.properties.action ?? event.name),
      expected,
    );
    for (const { name, profileId, properties } of events) {
      assert.equal(profileId, choice === "escape" ? "anonymous-test" : "user-1");
      assert.equal(properties.entry_point, name === "license_action" ? "reminder" : "license_reminder");
      assert.equal(properties.event_schema_version, ANALYTICS_GENERATIONS.desktop);
      assert.equal(properties.surface, "desktop");
      if (properties.action === "reminder_dismissed") assert.equal(properties.dismiss_method, choice);
      if (properties.action === "checkout_opened") {
        assert.equal(properties.result, choice === "failed" ? "failed" : "succeeded");
        assert.equal(properties.failure_code, choice === "failed" ? "checkout_failed" : undefined);
      }
      assert.doesNotMatch(JSON.stringify(properties), /private-test-value|@|user-1|firstSentAt|sentCount/);
    }
    checks.push(choice);
    await page.close();
  }
} finally {
  await browser.close();
  writeFileSync(join(out, "report.json"), JSON.stringify({ checks }, null, 2));
}
