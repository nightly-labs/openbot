import assert from "node:assert/strict";
import { access, mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { DashboardCardDraft } from "@openbot/contracts/ipc";
import { translateFor } from "@openbot/i18n";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import type { Page } from "playwright-core";
import { DASHBOARD_PAGES_FILE, DashboardPagesStore } from "../src/backend/dashboard-pages-store";
import { DASHBOARD_FILE, DashboardStore } from "../src/backend/dashboard-store";
import { developmentUserDataName, readDevelopmentInstanceId } from "../src/main/development-profile";
import { MOCK_DASHBOARD_ALL_CHARTS, MOCK_DASHBOARD_NUMBER_FORMS } from "../src/renderer/src/preview/mock-dashboard";
import { argument } from "./channel-e2e-support";
import { median } from "./dev-automation/bench-stats";
import { assertMutationAllowed, connectToDevApp, withNarrowDevWindow } from "./dev-automation/cdp-client";
import { readDevInstanceRecords } from "./dev-automation/instance-registry";
import { resolveDevelopmentAppDataRoot } from "./development-state-paths";

const root = resolve(import.meta.dirname, "..");
const out = join(root, ".openbot-build", "dashboard-chart-perf");
const english = translateFor("en");
const service = argument("service") ?? "app";
const label = argument("label") ?? "latest";
const runs = Number(argument("runs") ?? 5);
const timeout = 20_000;
const fixture = process.argv.includes("--fixture");
const reportTitle = "Weekly operations";
const reportCharts = ["forecast", "waterfall", "band", "composed", "boxplot", "brush"];
const denseTitle = (seed: number) => `Daily work by team ${seed}`;
const lastCard = denseTitle(5);

function denseRows(seed: number) {
  return Array.from({ length: 600 }, (_, i) => {
    const date = new Date(Date.UTC(2025, 0, i + 1)).toISOString().slice(0, 10);
    const values = [0, 1, 2].map((j) => Math.round(75 + 20 * Math.sin(i / 7 + j * 2 + seed) + (i % 10)));
    return [date, ...values.map(String)];
  });
}

function denseCard(seed: number): DashboardCardDraft {
  const title = denseTitle(seed);
  const source = [
    "type: line",
    `title: ${title}`,
    "brush: true",
    "target: 90 | Goal",
    "Date,East,North,West",
    ...denseRows(seed).map((row) => row.join(",")),
  ].join("\n");
  return { id: `daily-${seed}`, title, agentId: "chief", body: { kind: "chart", source }, cols: 2, rows: 2 };
}

async function seed(instanceId: string) {
  const { DEVELOPMENT_SEED_MANIFEST_FILE, isDevelopmentProfileActive } = await import("./seed-dev-state");
  const profile = join(resolveDevelopmentAppDataRoot(), developmentUserDataName("app", instanceId));
  await access(join(profile, DEVELOPMENT_SEED_MANIFEST_FILE));
  assert.equal(
    await isDevelopmentProfileActive(profile),
    false,
    "Stop the test app before you add the benchmark data.",
  );
  const store = new DashboardStore(join(profile, DASHBOARD_FILE));
  const pages = new DashboardPagesStore(join(profile, DASHBOARD_PAGES_FILE));
  await Effect.runPromise(store.initialize());
  await Effect.runPromise(pages.initialize());
  assert.equal(store.cardCount(), 0, "Use a new development profile with an empty Dashboard.");
  assert.equal(pages.getSnapshot().pages.length, 0, "Use a new development profile with no saved reports.");
  const charts = MOCK_DASHBOARD_ALL_CHARTS.cards;
  const ordered = reportCharts.map((id) => {
    const card = charts.find((entry) => entry.id === id);
    assert.ok(card);
    return card;
  });
  const stats = MOCK_DASHBOARD_NUMBER_FORMS.cards.filter((card) =>
    ["bar-1x1", "trend-1x1", "ring-1x1", "pair-2x1"].includes(card.id),
  );
  const cards = [
    ...ordered,
    ...stats.map((card) => ({ ...card, id: `stat-${card.id}` })),
    ...charts.filter((card) => !reportCharts.includes(card.id)),
    ...[1, 2, 3, 4, 5].map(denseCard),
  ];
  const blocks = ordered.map(({ body }) => {
    assert.ok(body.kind === "chart");
    return ["```chart", body.source, "```"].join("\n");
  });
  const markdown = [`## ${reportTitle}`, ...blocks].join("\n\n");
  await Effect.runPromise(
    pages.mutate({
      type: "write",
      page: { id: "weekly-operations", agentId: "chief", title: reportTitle, markdown },
    }),
  );
  for (const { id, title, body, cols, rows } of cards) {
    await Effect.runPromise(
      store.mutate({
        type: "add",
        card: { id, agentId: "chief", title, body, ...(cols ? { cols } : {}), ...(rows ? { rows } : {}) },
      }),
    );
  }
  process.stdout.write(`Added ${store.cardCount()} cards and one report to the empty test Dashboard.\n`);
}

async function openCards(page: Page) {
  const dashboard = page.getByRole("button", { name: english("app.rail.dashboard"), exact: true }).first();
  const usage = page.getByRole("button", { name: english("app.rail.usage"), exact: true }).first();
  await usage.click();
  await page.getByRole("region", { name: english("dashboard.page.title"), exact: true }).waitFor({ state: "detached" });
  return dashboard.evaluate(async (button, deadline) => {
    const nextFrame = () => new Promise<void>((ready) => requestAnimationFrame(() => ready()));
    await nextFrame();
    const start = performance.now();
    let last = start;
    let longestFrameMs = 0;
    if (!(button instanceof HTMLElement)) throw new Error("Cannot open the Dashboard.");
    button.click();
    for (;;) {
      await nextFrame();
      const now = performance.now();
      if (now - start > deadline) throw new Error("Open Cards with a chart in the first row before the run.");
      longestFrameMs = Math.max(longestFrameMs, now - last);
      last = now;
      const scroll = document.querySelector(".dashboard-scroll");
      if (!scroll?.querySelector("article figure [role=img] svg, article figure svg[role=img]")) continue;
      await nextFrame();
      const painted = performance.now();
      longestFrameMs = Math.max(longestFrameMs, painted - last);
      return {
        openMs: Math.round(painted - start),
        longestFrameMs: Math.round(longestFrameMs),
        scrollTop: Math.round(scroll.scrollTop),
        cards: scroll.querySelectorAll("article").length,
        charts: scroll.querySelectorAll("article figure").length,
        elements: scroll.querySelectorAll("*").length,
        cells: scroll.querySelectorAll("td").length,
      };
    }
  }, timeout);
}

type OpenSample = Awaited<ReturnType<typeof openCards>>;

async function jumpToLastChart(page: Page) {
  return page.getByRole("article", { name: lastCard, exact: true }).evaluate(async (card, deadline) => {
    const nextFrame = () => new Promise<void>((ready) => requestAnimationFrame(() => ready()));
    const scroll = card.closest(".dashboard-scroll");
    if (!scroll) throw new Error("The card has no scroll container.");
    await nextFrame();
    const start = performance.now();
    scroll.scrollTop = scroll.scrollHeight;
    while (!card.querySelector("figure [role=img] svg")) {
      if (performance.now() - start > deadline) throw new Error("The last chart did not appear.");
      await nextFrame();
    }
    await nextFrame();
    return Math.round(performance.now() - start);
  }, timeout);
}

async function checkReport(page: Page) {
  const selectPage = async (name: string) => {
    await page.getByRole("button", { name: english("dashboard.tabs.open"), exact: true }).press("Enter");
    await page.getByRole("menuitem", { name, exact: true }).press("Enter");
  };
  await selectPage(reportTitle);
  try {
    const report = page.getByRole("article", { name: reportTitle, exact: true });
    const charts = report.locator(".dashboard-doc-chart");
    await charts.last().waitFor();
    assert.equal(await charts.count(), reportCharts.length);
    const tickets = charts.last();
    const slider = tickets.getByRole("slider", { name: english("chart.range.start") });
    await tickets.scrollIntoViewIfNeeded();
    const start = () => slider.getAttribute("aria-valuenow");
    const original = await start();
    await slider.press("ArrowRight");
    const selected = await start();
    assert.notEqual(selected, original);
    const scroller = report.locator(".dashboard-doc-scroll");
    const position = () => scroller.evaluate((element) => element.scrollTop);
    const before = await position();
    await tickets.getByRole("button", { name: english("chat.table.data"), exact: true }).press("Enter");
    const rows = await tickets.getByRole("table").locator("tbody tr").count();
    assert.equal(rows, 50);
    assert.equal(await tickets.getByRole("img").count(), 0);
    await tickets.getByRole("button", { name: english("dashboard.doc.chart"), exact: true }).press("Enter");
    assert.equal(await start(), selected);
    assert.equal(await position(), before);
    await tickets.getByRole("button", { name: english("chart.range.reset") }).click();
    assert.equal(await start(), original);
    return { charts: reportCharts.length, rows, original, selected };
  } finally {
    await selectPage(english("dashboard.tabs.cards"));
    await page.getByRole("article", { name: lastCard, exact: true }).waitFor();
  }
}

async function checkTimeline(page: Page) {
  const timeline = page.getByRole("article", { name: "Launch plan", exact: true });
  const requested = await timeline.evaluate((card) => {
    const scroll = card.closest(".dashboard-scroll");
    if (!scroll) throw new Error("The timeline has no scroll container.");
    scroll.scrollTop += card.getBoundingClientRect().bottom - scroll.getBoundingClientRect().top - 64;
    return scroll.scrollTop;
  });
  const week = timeline.getByRole("radio", { name: english("chart.gantt.scaleWeek") });
  await week.waitFor({ state: "attached" });
  assert.ok(await week.isChecked());
  const actual = await page.locator(".dashboard-scroll").evaluate(async (scroll) => {
    await new Promise<void>((ready) => requestAnimationFrame(() => requestAnimationFrame(() => ready())));
    return scroll.scrollTop;
  });
  assert.equal(actual, requested, "The timeline moved the Dashboard when it came into view.");
  return { requested, actual };
}

async function checkFixture(page: Page) {
  return withNarrowDevWindow(page, async () => {
    const timeline = await checkTimeline(page);
    const scroll = page.locator(".dashboard-scroll");
    await scroll.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    const card = page.getByRole("article", { name: lastCard, exact: true });
    const button = (name: string) => card.getByRole("button", { name, exact: true });
    const plot = card.getByRole("img", { name: lastCard, exact: true });
    await plot.press("End");
    const lastValue = await card.locator(".openbot-chart-tooltip.is-visible").innerText();
    await plot.press("Escape");
    await button(english("chat.table.data")).press("Enter");
    const table = card.getByRole("region", { name: english("chat.table.data"), exact: true }).getByRole("table");
    const expected = denseRows(5);
    const values: string[][] = [];
    const readPage = () =>
      table
        .getByRole("row")
        .evaluateAll((rows) => rows.slice(1).map((row) => Array.from(row.children, (cell) => cell.textContent ?? "")));
    const next = button(english("dashboard.table.next"));
    let previous: string[][] = [];
    while (values.length < expected.length) {
      const current = await readPage();
      assert.ok(current.length > 0);
      values.push(...current);
      if (await next.isDisabled()) break;
      previous = current;
      await next.press("Enter");
    }
    assert.deepEqual(values, expected);
    assert.ok(await next.isDisabled());
    await button(english("dashboard.table.previous")).press("Enter");
    assert.deepEqual(await readPage(), previous);
    await button(english("dashboard.doc.chart")).press("Enter");
    await plot.press("End");
    assert.equal(await card.locator(".openbot-chart-tooltip.is-visible").innerText(), lastValue);
    await plot.press("Escape");
    const overflow = await scroll.evaluate((element) => {
      element.scrollTop = 0;
      return element.scrollWidth - element.clientWidth;
    });
    assert.equal(overflow, 0);
    await page.mouse.move(1, 1);
    const forecast = page.getByRole("article", { name: "Deliveries with a weekend forecast", exact: true });
    const title = await forecast.locator(".dashboard-card-title").evaluate((element) => ({
      width: element.clientWidth,
      overflow: element.scrollWidth - element.clientWidth,
    }));
    assert.ok(title.width > 0);
    assert.equal(title.overflow, 0, "Hidden controls took space from the chart title.");
    const categories = page
      .getByRole("article", { name: "Cash balance · USD", exact: true })
      .locator(".openbot-chart-category");
    await categories.first().waitFor();
    const labels = await categories.evaluateAll((items) =>
      items.map((item) => {
        const { left, right } = item.getBoundingClientRect();
        return { text: item.textContent, left, right };
      }),
    );
    assert.deepEqual(
      labels.map((label) => label.text),
      ["Start", "Sales", "Parts", "Rent", "End"],
    );
    for (const [index, label] of labels.entries()) {
      const prior = labels[index - 1];
      if (prior) assert.ok(label.left >= prior.right, "The waterfall labels overlap.");
    }
    const report = await checkReport(page);
    return {
      timeline,
      rowsRead: values.length,
      overflow,
      first: values[0],
      last: values.at(-1),
      title,
      labels,
      report,
    };
  });
}

async function run() {
  assert.ok(service === "app" || service === "test-client");
  assert.match(label, /^[\w-]+$/u);
  assert.ok(Number.isInteger(runs) && runs >= 1 && runs <= 20);
  const instanceId = readDevelopmentInstanceId(argument("instance"));
  assert.ok(instanceId, "Pass --instance=<id> for your test profile.");
  assertMutationAllowed({
    command: "Dashboard chart performance",
    allowMutations: process.argv.includes("--allow-mutations"),
    instanceNamed: true,
    target: instanceId,
  });
  if (process.argv.includes("--seed")) return seed(instanceId);
  const instance = readDevInstanceRecords().find(
    (entry) => entry.service === service && resolve(entry.projectRoot) === root && entry.instanceId === instanceId,
  );
  assert.ok(instance, "Start the test profile in this worktree.");
  const session = await connectToDevApp(instance.remoteDebuggingPort, createOpenBotLogger("dashboard-chart-perf"), {
    expectedRendererPort: instance.rendererPort,
    ownerPid: instance.pid,
  });
  try {
    const { page } = session;
    page.setDefaultTimeout(timeout);
    const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
    const warmup = await openCards(page);
    if (fixture) await jumpToLastChart(page);
    const samples: OpenSample[] = [];
    const jumps: number[] = [];
    for (let index = 0; index < runs; index += 1) {
      const sample = await openCards(page);
      samples.push(sample);
      if (fixture) {
        assert.equal(sample.cards, 32);
        assert.equal(sample.scrollTop, 0, "The Dashboard must open at the first card.");
        jumps.push(await jumpToLastChart(page));
      }
    }
    const checks = fixture ? await checkFixture(page) : undefined;
    const typical = (key: keyof OpenSample) => median(samples.map((sample) => sample[key]));
    const summary = {
      jumpMs: jumps.length ? median(jumps) : undefined,
      openMs: typical("openMs"),
      longestFrameMs: typical("longestFrameMs"),
      scrollTop: typical("scrollTop"),
      cards: typical("cards"),
      charts: typical("charts"),
      elements: typical("elements"),
      cells: typical("cells"),
    };
    await mkdir(out, { recursive: true });
    const file = join(out, `${service}-${label}.json`);
    await writeFile(
      file,
      `${JSON.stringify({ service, viewport, warmup, samples, jumps, checks, median: summary }, null, 2)}\n`,
    );
    process.stdout.write(`${file}\n${JSON.stringify(summary)}\n`);
  } finally {
    await session.close();
  }
}

await run();
