import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { translateFor } from "@openbot/i18n";
import { chromium, type Locator, type Page } from "playwright-core";
import { argument, writeReport } from "./channel-e2e-support";

const OUT = resolve(import.meta.dirname, "../.openbot-build/dashboard-sparkline-e2e");
const storybook = argument("storybook");
assert.ok(storybook, "Pass --storybook=<url> with the URL that `bun run storybook` reports.");
const t = translateFor("en");
const amounts = [
  "4,200",
  "4,800",
  "4,600",
  "5,500",
  "5,750",
  "4,900",
  "5,200",
  "6,150",
  "5,800",
  "6,400",
  "7,250",
  "6,800",
  "7,100",
  "7,800",
];
const widths = [1200, 960, 760, 640, 440, 380];
const errors: string[] = [];

function card(page: Page, name: string) {
  return page.getByRole("article", { name, exact: true });
}

async function settle(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
      ),
  );
}

async function openStory(page: Page, id: string, theme?: "light" | "dark") {
  const url = new URL("/iframe.html", storybook);
  url.searchParams.set("id", id);
  url.searchParams.set("viewMode", "story");
  if (theme) url.searchParams.set("globals", `colorScheme:${theme}`);
  await page.goto(url.href, { waitUntil: "domcontentloaded", timeout: 155000 });
}

async function open(page: Page, story: string, theme: "light" | "dark", expected: number) {
  await openStory(page, `features-dashboard--${story}`, theme);
  if (story === "in-the-app") {
    const dashboard = page.getByRole("region", { name: t("dashboard.page.title"), exact: true });
    await dashboard.getByRole("button", { name: t("dashboard.tabs.open") }).press("Enter", { timeout: 155000 });
    await page.getByRole("menuitem", { name: t("dashboard.tabs.cards"), exact: true }).press("Enter");
  }
  await page
    .locator(".dashboard-trend [role=slider] svg")
    .nth(expected - 1)
    .waitFor({ timeout: 155000 });
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
  assert.equal(await page.locator(".dashboard-trend").count(), expected);
}

async function reading(tile: Locator, day: number, amount: string) {
  const date = `Apr ${day}`;
  const slider = tile.getByRole("slider");
  const shown = await tile.locator(".dashboard-stat-value").innerText();
  assert.equal(shown, amount);
  assert.equal(await tile.locator(".dashboard-trend-label").innerText(), date);
  assert.equal(await slider.getAttribute("aria-valuetext"), `${date}, ${amount}`);
}

async function point(tile: Locator, index: number, bar = false) {
  const plot = tile.getByRole("slider");
  await plot.scrollIntoViewIfNeeded();
  const box = await plot.boundingBox();
  assert.ok(box);
  const x = bar ? 2 + ((index + 0.5) * (box.width - 4)) / 14 : 4 + (index * (box.width - 8)) / 13;
  return { x: box.x + x, y: box.y + box.height / 2 };
}

async function layouts(page: Page) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 820 });
    await settle(page);
    const issues = await page.locator(".dashboard-stat[data-form=trend]").evaluateAll((stats) =>
      stats.flatMap((stat) => {
        const tile = stat.closest("article");
        const plot = tile?.querySelector("[role=slider]");
        const svg = plot?.querySelector("svg");
        const texts =
          tile?.querySelectorAll(
            ".dashboard-stat-value,.dashboard-card-title,.dashboard-trend-label,.dashboard-stat-caption",
          ) ?? [];
        if (
          svg &&
          plot &&
          plot.clientHeight >= 24 &&
          Math.abs(svg.width.baseVal.value - plot.clientWidth) <= 1 &&
          Math.abs(svg.height.baseVal.value - plot.clientHeight) <= 1 &&
          stat.scrollHeight <= stat.clientHeight + 1 &&
          document.documentElement.scrollWidth <= window.innerWidth &&
          [...texts].every((node) => node.scrollWidth <= node.clientWidth + 1)
        )
          return [];
        return [tile?.getAttribute("aria-label")];
      }),
    );
    assert.deepEqual(issues, [], `Clipped content at ${width} px: ${issues.join(", ")}`);
  }
  await page.setViewportSize({ width: 1200, height: 820 });
  await settle(page);
}

async function inspect(page: Page) {
  const tile = card(page, "Revenue");
  const slider = tile.getByRole("slider");
  await reading(tile, 14, "$7,800");
  assert.equal(await slider.getAttribute("aria-label"), `Revenue · ${t("dashboard.stat.trend")}`);
  for (const [index, amount] of amounts.entries()) {
    const { x, y } = await point(tile, index);
    await page.mouse.move(x, y);
    await reading(tile, index + 1, `$${amount}`);
    assert.equal(await slider.getAttribute("aria-valuenow"), String(index + 1));
    if (index === 7) await tile.screenshot({ path: join(OUT, "revenue.png") });
  }
  await page.mouse.move(0, 0);
  await reading(tile, 14, "$7,800");
  await slider.press("ArrowLeft");
  await reading(tile, 13, "$7,100");
  await slider.press("Home");
  await reading(tile, 1, "$4,200");
  await slider.press("ArrowRight");
  await reading(tile, 2, "$4,800");
  await slider.press("End");
  await reading(tile, 14, "$7,800");
  await slider.press("Home");
  await slider.press("Escape");
  await reading(tile, 14, "$7,800");
  await slider.press("Home");
  await slider.blur();
  await reading(tile, 14, "$7,800");
  for (const [name, index, amount, bar] of [
    ["Orders", 5, "78", true],
    ["Daily cash flow", 1, "−$150", true],
    ["Daily cash flow", 3, "$0", true],
    ["Conversion", 0, "3.10%", false],
    ["Response time", 0, "325 ms", false],
  ] as const) {
    const other = card(page, name);
    const { x, y } = await point(other, index, bar);
    await page.mouse.move(x, y);
    await reading(other, index + 1, amount);
    if (bar)
      assert.ok(
        await other.locator(".openbot-chart-sparkline-focus.is-visible").getAttribute("d"),
        "Mark the selected bar, including zero.",
      );
    await reading(tile, 14, "$7,800");
  }
  const change = card(page, "Response time").locator(".dashboard-change");
  assert.equal(await change.isVisible(), false);
  await page.mouse.move(0, 0);
  assert.ok(await change.isVisible());
}

async function readDetails(page: Page, tile: Locator) {
  const details = page.getByRole("tooltip");
  await tile.locator(".dashboard-card-title").hover();
  await details.waitFor();
  const text = await details.innerText();
  const trend = tile.locator(".dashboard-trend");
  if (await trend.count()) {
    const tip = await details.boundingBox();
    const body = await trend.boundingBox();
    assert.ok(tip && body && tip.y + tip.height <= body.y, "Keep the sparkline value visible with the update time.");
  }
  await page.mouse.move(0, 0);
  await details.waitFor({ state: "hidden" });
  return text;
}

async function cardDetails(page: Page) {
  const runs = card(page, "Runs this week");
  const spend = card(page, "Spend this month");
  const budget = card(page, "Budget this month · USD");
  const tab = (count: number) => page.getByRole("tab", { name: t("dashboard.page.cards", { count }), exact: true });
  await tab(12).waitFor();
  assert.equal(await runs.locator(".dashboard-card-header").innerText(), "Runs this week");
  assert.equal(await spend.locator(".dashboard-card-header").innerText(), "Spend this month");
  const details = page.getByRole("tooltip");
  for (const [tile, label] of [
    [runs, t("dashboard.card.autoUpdate")],
    [budget, t("dashboard.card.autoUpdateFailed")],
  ] as const) {
    await page.mouse.move(0, 0);
    const mark = tile.getByRole("button", { name: /^Refresh · /u });
    await mark.scrollIntoViewIfNeeded();
    await mark.hover();
    await details.waitFor();
    const message = await details.innerText();
    assert.equal(await mark.getAttribute("aria-description"), label);
    assert.ok(message.includes(tile === budget ? label : t("common.refresh")));
    assert.match(message, /Updated 15 days ago/u);
    await page.mouse.move(0, 0);
    await details.waitFor({ state: "hidden" });
  }
  assert.match(await readDetails(page, runs), /Chief · Updated /u);
  const refresh = runs.getByRole("button", { name: "Refresh · Runs this week", exact: true });
  const retry = budget.getByRole("button", { name: "Refresh · Budget this month · USD", exact: true });
  await refresh.dblclick();
  await runs.locator('button[aria-busy="true"]').waitFor();
  assert.equal(await retry.isEnabled(), true);
  await runs.getByText("413", { exact: true }).waitFor();
  assert.equal(await runs.locator(".dashboard-stat-value").innerText(), "413");
  assert.match(await readDetails(page, runs), /Updated now/u);
  await retry.press("Enter");
  await budget.locator('button[aria-busy="true"]').waitFor();
  await budget.locator('button[data-failed="true"]').waitFor();
  assert.equal(await retry.isEnabled(), true);
  assert.match(await readDetails(page, budget), /Updated 15 days ago/u);
  assert.equal(await runs.locator(".dashboard-stat-value").innerText(), "413");
  await spend.getByRole("button", { name: t("dashboard.card.move", { title: "Spend this month" }) }).press("Shift+Tab");
  await details.waitFor();
  assert.ok(
    (await details.innerText()).includes(t("dashboard.card.request", { request: "Show what we spent this month" })),
  );
  await page.keyboard.press("Escape");
  await details.waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 380, height: 820 });
  await settle(page);
  const values = card(page, "Pipeline").locator(".dashboard-number-value");
  assert.deepEqual(await values.allInnerTexts(), ["42", "17", "6", "$18.4k"]);
  assert.ok(await values.evaluateAll((items) => items.every((item) => item.scrollWidth <= item.clientWidth)));
  await page.setViewportSize({ width: 1200, height: 820 });
  await settle(page);
  await spend.getByRole("button", { name: t("dashboard.card.options", { title: "Spend this month" }) }).press("Enter");
  await page.getByRole("menuitem", { name: t("dashboard.card.remove"), exact: true }).press("Enter");
  await tab(11).waitFor();
  assert.equal(await spend.count(), 0);
}

async function independentRefresh(page: Page) {
  const revenue = card(page, "Revenue");
  const conversion = card(page, "Conversion");
  const refresh = revenue.getByRole("button", { name: "Refresh · Revenue", exact: true });
  const reload = conversion.getByRole("button", { name: "Refresh · Conversion", exact: true });
  const previous = await readDetails(page, conversion);
  const before = await conversion.boundingBox();
  await refresh.press("Enter");
  await revenue.locator('button[aria-busy="true"]').waitFor();
  assert.equal(await reload.isEnabled(), true);
  await revenue.getByText("$8,100", { exact: true }).waitFor();
  await reading(revenue, 15, "$8,100");
  assert.equal(await readDetails(page, conversion), previous);
  assert.deepEqual(await conversion.boundingBox(), before);
  await conversion.locator(".dashboard-card-header").hover();
  await reload.click();
  await conversion.locator('button[aria-busy="true"]').waitFor();
  await conversion.locator('button[aria-busy="true"]').waitFor({ state: "hidden" });
  assert.equal(await readDetails(page, conversion), previous);
  assert.equal(await conversion.locator(".dashboard-stat-value").innerText(), "4.20%");
  await conversion.getByRole("button", { name: "Options for Conversion", exact: true }).click();
  await page.getByRole("menuitem", { name: "Ask Chief to update", exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await reading(revenue, 15, "$8,100");
}

async function controls(page: Page) {
  const tile = card(page, "Revenue");
  const resize = tile.getByRole("button", { name: t("dashboard.card.resize", { title: "Revenue" }) });
  const move = tile.getByRole("button", { name: t("dashboard.card.move", { title: "Revenue" }) });
  const width = () => tile.evaluate((el) => el.clientWidth);
  const initial = await width();
  await resize.press("ArrowRight");
  await settle(page);
  assert.ok((await width()) > initial);
  await resize.press("ArrowLeft");
  await settle(page);
  assert.equal(await width(), initial);
  await move.press("ArrowRight");
  assert.equal(await page.getByRole("article").nth(1).getAttribute("aria-label"), "Revenue");
  await move.press("ArrowLeft");
  assert.equal(await page.getByRole("article").first().getAttribute("aria-label"), "Revenue");
  const other = card(page, "Conversion");
  const previous = await readDetails(page, other);
  assert.match(previous, /Chief · Updated 15 days ago/u);
  await tile.locator(".dashboard-card-header").hover();
  const menu = tile.getByRole("button", { name: t("dashboard.card.options", { title: "Revenue" }) });
  await menu.click();
  const update = page.getByRole("menuitem", { name: t("dashboard.card.askUpdate", { agent: "Chief" }) });
  await update.waitFor();
  await page.keyboard.press("Escape");
  await update.waitFor({ state: "hidden" });
  await menu.press("Enter");
  await update.press("Enter");
  await reading(tile, 15, "$8,100");
  assert.equal(await readDetails(page, other), previous);
  assert.match(await readDetails(page, tile), /Chief · Updated now/u);
  assert.equal(await page.getByText(/Updated /u).count(), 0);
  await tile.getByRole("slider").press("Home");
  await reading(tile, 2, "$4,800");
}

async function touch(page: Page) {
  const tile = card(page, "Revenue");
  const { x, y } = await point(tile, 4);
  await page.touchscreen.tap(x, y);
  await reading(tile, 5, "$5,750");
  const other = await point(card(page, "Conversion"), 0);
  await page.touchscreen.tap(other.x, other.y);
  await reading(card(page, "Conversion"), 1, "3.10%");
  await reading(tile, 14, "$7,800");
  await card(page, "Conversion").getByRole("slider").dispatchEvent("pointercancel", { pointerType: "touch" });
  await reading(card(page, "Conversion"), 14, "4.20%");
}

async function originalTrends(page: Page) {
  for (const size of ["1×1", "2×1", "1×2", "2×2"]) {
    const tile = card(page, `Replies per day ${size}`);
    const label = tile.locator(".dashboard-trend-label");
    const slider = tile.getByRole("slider");
    assert.equal(await label.count(), 0);
    await slider.press("Home");
    assert.equal(await label.innerText(), "1 / 8");
    assert.equal(await tile.locator(".dashboard-stat-value").innerText(), "18");
    await slider.press("Escape");
    assert.equal(await label.count(), 0);
    assert.equal(await tile.locator(".dashboard-stat-value").innerText(), "27");
  }
}

async function grid(page: Page) {
  await openStory(page, "charts-sparkline--dense-grid");
  const plots = page.locator(".openbot-chart-sparkline-plot");
  await plots.nth(199).locator("svg").waitFor({ timeout: 155000 });
  assert.equal(await plots.count(), 200);
  assert.equal(await page.locator(".compact-story-tiles table").count(), 0);
  const readings = page.locator(".compact-story-tile-value");
  const initial = await readings.allTextContents();
  await plots.first().press("Home");
  const selected = await readings.allTextContents();
  assert.notEqual(selected[0], initial[0]);
  assert.deepEqual(selected.slice(1), initial.slice(1));
  await plots.first().press("Escape");
  assert.deepEqual(await readings.allTextContents(), initial);
  await page.setViewportSize({ width: 740, height: 820 });
  await settle(page);
  assert.ok(
    await plots.evaluateAll((items) =>
      items.every((plot) => Math.abs((plot.querySelector("svg")?.width.baseVal.value ?? 0) - plot.clientWidth) <= 1),
    ),
  );
  return page.locator(".compact-story-tiles *").count();
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  let gridElements = 0;
  for (const theme of ["dark", "light"] as const) {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 820 },
      locale: "en-US",
      colorScheme: theme,
      hasTouch: theme === "light",
      reducedMotion: theme === "dark" ? "reduce" : "no-preference",
    });
    page.setDefaultTimeout(9000);
    page.on("pageerror", (error) => errors.push(error.name));
    page.on("console", (event) => {
      if (event.text().includes("REACTIVITY_HALTED")) errors.push("REACTIVITY_HALTED");
    });
    await page.clock.setFixedTime(new Date("2026-12-19T08:30:00Z"));
    await open(page, "sparkline-cards", theme, 6);
    await layouts(page);
    if (theme === "dark") {
      await inspect(page);
      await controls(page);
      await open(page, "sparkline-cards", theme, 6);
      await independentRefresh(page);
      await open(page, "in-the-app", theme, 1);
      await cardDetails(page);
    } else await touch(page);
    await open(page, "number-forms", theme, 8);
    await layouts(page);
    await originalTrends(page);
    if (theme === "dark") gridElements = await grid(page);
    await page.close();
  }
  assert.deepEqual(errors, []);
  const report = {
    themes: ["dark", "light"],
    widths,
    days: amounts.length,
    variants: ["area", "line", "bar"],
    inputs: ["pointer", "keyboard", "touch"],
    sizes: 4,
    controls: [
      "resize",
      "move",
      "dismiss",
      "update",
      "card details",
      "refresh status",
      "per-card time",
      "card count",
      "refresh one card",
      "reload a saved card",
      "separate agent menu action",
      "retry",
      "double click",
    ],
    gridElements,
    errors,
  };
  writeReport("dashboard-sparkline-e2e", report);
  process.stdout.write(`PASS ${JSON.stringify(report)}\n`);
} finally {
  await browser.close();
}
