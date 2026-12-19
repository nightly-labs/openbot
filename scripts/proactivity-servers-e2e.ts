import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { translateFor } from "@openbot/i18n";
import { chromium } from "playwright-core";

const address = process.argv.find((arg) => arg.startsWith("--storybook="))?.slice("--storybook=".length);
assert.ok(address, "Pass --storybook=<url> with this worktree's Storybook URL.");
const url = new URL("/iframe.html?viewMode=story", address);
assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
const output = resolve(import.meta.dirname, "../.openbot-build/proactivity-servers");
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 380, height: 820 }, locale: "en-US" });
const errors: string[] = [];
page.on("pageerror", (error) => errors.push(error.name));
const t = translateFor("en");
const checks: string[] = [];
const settings = page.locator(".follow-up-settings");
const picker = settings.getByRole("group", { name: t("server.rail.label"), exact: true });
const count = (included: number) =>
  picker.getByText(t("followUps.serverCount", { included: String(included), total: "2" }), { exact: true });
async function open(scenario: string) {
  url.searchParams.set("id", `settings-proactivity--${scenario}`);
  await page.goto(url.href, { waitUntil: "domcontentloaded" });
  await picker.waitFor({ timeout: checks.length ? 30000 : 90000 });
  checks.push(scenario);
}
try {
  await open("mixed-support");
  await count(1).click();
  await picker.getByText("OpenBot team", { exact: true }).waitFor();
  await picker.getByText(t("followUps.updateServer"), { exact: true }).waitFor();
  const local = picker.getByRole("switch", { name: "Local" });
  assert.equal(await picker.getByRole("switch").count(), 1);
  await picker.getByText("Local", { exact: true }).click();
  await count(0).waitFor();
  assert.equal(await local.isChecked(), false);
  await picker.getByText("Local", { exact: true }).click();
  await count(1).waitFor();
  assert.ok(await local.isChecked());
  await page.screenshot({ path: resolve(output, "mixed.png") });
  await open("unsupported-server");
  await picker.getByText(t("followUps.unsupportedServer"), { exact: true }).waitFor();
  assert.equal(await settings.getByRole("switch").count(), 0);
  for (const [scenario, reason] of [
    ["pending-support", "common.loading"],
    ["server-sign-in", "error.remote.signInToHostAgain"],
    ["offline-server", "settings.notificationMatrix.offline"],
  ] as const) {
    await open(scenario);
    await picker.getByText(t("server.rail.label"), { exact: true }).click();
    await picker.getByText(t(reason), { exact: true }).waitFor();
    assert.ok(await picker.getByText(t("followUps.updateServer")).isHidden());
    assert.ok(await picker.getByText(t("followUps.all"), { exact: true }).isHidden());
  }
  await open("multiple-servers");
  await picker.getByText(t("followUps.all"), { exact: true }).click();
  await picker.getByRole("switch", { name: "OpenBot team" }).waitFor();
  await page.setViewportSize({ width: 1280, height: 900 });
  await open("many-mixed-servers");
  await picker.getByText(t("server.rail.label"), { exact: true }).click();
  const search = picker.getByRole("searchbox");
  await search.fill("archiv");
  await picker.getByText("Archive", { exact: true }).waitFor();
  await picker.getByText(t("followUps.unsupportedServer")).waitFor();
  assert.equal(await picker.getByRole("switch").count(), 0);
  await search.fill("missing");
  await picker.getByText(t("common.noMatches")).waitFor();
  await search.fill("local");
  await picker.getByRole("switch", { name: "Local" }).waitFor();
  assert.deepEqual(errors, []);
  await writeFile(resolve(output, "report.json"), JSON.stringify({ checks, errors }));
} catch (error) {
  await page.screenshot({ path: resolve(output, "failure.png") });
  throw error;
} finally {
  await browser.close();
}
