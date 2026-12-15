import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parsePricingOrder } from "@openbot/contracts/license";
import { chromium } from "playwright-core";

const origin = new URL(process.argv[2] ?? "");
assert(["localhost", "127.0.0.1"].includes(origin.hostname), "Pass the local account service URL.");
const output = resolve(import.meta.dirname, "../.openbot-build/custom-server-checkout");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ locale: "en-US", reducedMotion: "reduce" });
  page.setDefaultTimeout(10000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let available = "uk.object-storage.io";
  const hosts = new Set<string>();
  await page.route(/^https:\/\/[^/]+\.(?:object-storage\.io|vultr\.com)\//, (route) => {
    const host = new URL(route.request().url()).hostname;
    hosts.add(host);
    return host === available ? route.fulfill({ status: 200 }) : route.abort();
  });
  await page.goto(new URL("/pricing", origin).href, { waitUntil: "networkidle" });
  assert.equal(hosts.size, 0);
  await page.getByText("USD", { exact: true }).first().click();
  await page.getByRole("button", { name: "Customize server" }).click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByText("Our team sets up your server after payment. This usually takes 12 hours and can take up to 48 hours.")
    .waitFor();
  const preferred = dialog.getByRole("radio", { name: /London.*Preferred/, checked: true });
  await preferred.waitFor({ state: "attached" });
  assert.equal(hosts.size, 8);
  await dialog.getByText("Amsterdam", { exact: true }).click();
  available = "ca.object-storage.io";
  await dialog.getByRole("button", { name: "Check latency again" }).click();
  await dialog.getByRole("radio", { name: /Montreal.*Preferred/ }).waitFor({ state: "attached" });
  await dialog.getByRole("radio", { name: /Amsterdam/, checked: true }).waitFor({ state: "attached" });
  await dialog.locator('[aria-label="Server size"]').click();
  await page.getByRole("option", { name: /24 vCPU/ }).click();
  await dialog.locator('[aria-label="Extra storage"]').click();
  await page.getByRole("option", { name: /500 GB/ }).click();
  const footer = dialog.locator("footer");
  await footer.getByText("$795", { exact: true }).waitFor();
  await dialog.getByText("London", { exact: true }).click();
  await footer.getByText("$855", { exact: true }).waitFor();
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Continue to Stripe" }).click();
  await page.waitForURL((url) => url.pathname === "/app" && url.searchParams.has("configuration"));
  const params = new URL(page.url()).searchParams;
  const request = Object.fromEntries(params);
  const order = parsePricingOrder(params);
  assert.equal(order?.configuration, "LON-01.24.500.usd");
  params.set("currency", "eur");
  assert.equal(parsePricingOrder(params), null);
  assert.deepEqual(request, {
    start: "server",
    plan: "custom",
    configuration: "LON-01.24.500.usd",
    interval: "month",
    currency: "usd",
  });
  assert.deepEqual(errors, []);
  await mkdir(output, { recursive: true });
  await writeFile(resolve(output, "request.json"), JSON.stringify({ locations: hosts.size, request }, null, 2));
} finally {
  await browser.close();
}
