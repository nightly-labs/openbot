import assert from "node:assert/strict";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { CHART_THEME_COLORS } from "@openbot/contracts/chat-visual";
import { chromium, type Page } from "playwright-core";
import { CHART_VIEW_DOCUMENT } from "../apps/mobile/src/shared/components/chart-view-document.generated";
import { MOCK_DASHBOARD_ALL_CHARTS } from "../src/renderer/src/preview/mock-dashboard";
import { buildChartViewDocument, CHART_VIEW_MODULE, chartViewModule } from "./build-mobile-chart-view";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "mobile-chart-view-e2e");
const PHONE_CARD_WIDTH = 334;
const CHART_HEIGHT = 280;
const STILL_FRAMES = 10;
const WAIT_MS = 15_000;
const PHONE_HEIGHT = 700;
const TAP_CHARTS = ["line", "bar", "funnel", "pie", "waterfall", "boxplot", "composed", "band", "candlestick"] as const;
const VISIBLE_TOOLTIP = ".openbot-chart-tooltip.is-visible";
const SCROLLED_TYPES = new Set(["heatmap", "gantt"]);
const MESSAGE_SHIM =
  "<script>window.openbotTestMessages=[];window.ReactNativeWebView={postMessage:(message)=>window.openbotTestMessages.push(message)};</script>";

type Scheme = "dark" | "light";

interface ChartViewTestInput {
  source: string;
  title: string;
  height: number;
  scheme: Scheme;
  narrow?: boolean;
  scroll?: boolean;
  locale?: string;
  formatLocale?: string;
}

declare global {
  interface Window {
    openbotChartView?: { show: (value: unknown) => void; clear: () => void };
    openbotTestMessages?: string[];
    openbotStillMarkup?: string;
    openbotStillFrames?: number;
  }
}
type ChartResult = { id: string; scheme: Scheme; messages: string[]; width: number; height: number; marks: number };

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];

async function check(name: string, run: () => Promise<unknown> | unknown): Promise<void> {
  try {
    const detail = await run();
    checks.push({ name, passed: true, ...(detail === undefined ? {} : { detail }) });
  } catch (error) {
    checks.push({ name, passed: false, detail: error instanceof Error ? error.message : String(error) });
  }
}

function chartType(source: string): string {
  return /^type: (.+)$/mu.exec(source)?.[1] ?? "";
}

async function openDocument(page: Page, document: string): Promise<() => Promise<string[]>> {
  await page.setContent(document.replace("<head>", `<head>${MESSAGE_SHIM}`), { waitUntil: "load" });
  await page.waitForFunction(() => "openbotChartView" in window);
  return () => page.evaluate(() => [...(window.openbotTestMessages ?? [])]);
}

async function waitForMessage(page: Page, message: string): Promise<void> {
  await page.waitForFunction((expected) => window.openbotTestMessages?.includes(expected) === true, message, {
    timeout: 15_000,
  });
}

async function showChart(page: Page, input: ChartViewTestInput): Promise<void> {
  await page.evaluate((value) => {
    window.openbotChartView?.show(value);
  }, input);
}

function tapPoint(id: string, plot: { x: number; y: number; width: number; height: number }) {
  const center = { x: plot.x + plot.width / 2, y: plot.y + plot.height / 2 };
  if (id !== "pie") return { x: plot.x + plot.width * 0.35, y: plot.y + plot.height * 0.4 };
  return { x: center.x, y: center.y - (Math.min(plot.width, plot.height) / 2) * 0.8 };
}

async function waitForStillChart(page: Page): Promise<void> {
  await page.waitForFunction(
    (frames) => {
      const markup = globalThis.document.querySelector(".chart-view")?.innerHTML ?? "";
      if (markup !== "" && markup === window.openbotStillMarkup)
        window.openbotStillFrames = (window.openbotStillFrames ?? 0) + 1;
      else {
        window.openbotStillMarkup = markup;
        window.openbotStillFrames = 0;
      }
      return window.openbotStillFrames >= frames;
    },
    STILL_FRAMES,
    { polling: "raf", timeout: WAIT_MS },
  );
}

async function tooltipInside(page: Page): Promise<boolean> {
  return page
    .waitForFunction(
      (selector) => {
        const tooltip = globalThis.document.querySelector(selector);
        const chart = globalThis.document.getElementById("chart");
        if (!tooltip || !chart) return false;
        const rect = tooltip.getBoundingClientRect();
        return (
          rect.top >= -1 &&
          rect.left >= -1 &&
          rect.right <= globalThis.document.documentElement.clientWidth + 1 &&
          rect.bottom <= chart.getBoundingClientRect().height + 1
        );
      },
      VISIBLE_TOOLTIP,
      { polling: "raf", timeout: WAIT_MS },
    )
    .then(
      () => true,
      () => false,
    );
}

async function main(): Promise<void> {
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  const document = await buildChartViewDocument();

  await check("generated module is current", async () => {
    assert.equal(await readFile(CHART_VIEW_MODULE, "utf8"), chartViewModule(document));
    assert.equal(CHART_VIEW_DOCUMENT, document);
    return { bytes: document.length };
  });

  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const results: ChartResult[] = [];
  try {
    for (const scheme of ["dark", "light"] as const) {
      for (const card of MOCK_DASHBOARD_ALL_CHARTS.cards) {
        if (card.body.kind !== "chart") continue;
        const source = card.body.source;
        const page = await browser.newPage({
          viewport: { width: PHONE_CARD_WIDTH, height: CHART_HEIGHT + 40 },
          reducedMotion: "reduce",
        });
        const errors: string[] = [];
        const requests: string[] = [];
        page.on("pageerror", (error) => errors.push(String(error)));
        page.on("console", (message) => {
          if (message.type() === "error") errors.push(message.text());
        });
        page.on("request", (request) => {
          if (!request.url().startsWith("data:") && request.url() !== "about:blank") requests.push(request.url());
        });
        const readMessages = await openDocument(page, document);
        await page.evaluate(
          (color) => {
            globalThis.document.body.style.background = color;
          },
          scheme === "dark" ? "#1c1c1e" : "#ffffff",
        );
        await showChart(page, {
          source,
          title: card.title,
          height: CHART_HEIGHT,
          narrow: false,
          scroll: SCROLLED_TYPES.has(chartType(source)),
          locale: "en",
          formatLocale: "en-US",
          scheme,
        });
        await waitForMessage(page, "shown").catch(() => undefined);
        await waitForStillChart(page).catch(() => undefined);
        const messages = await readMessages();
        const box = await page.locator(".chart-view").boundingBox();
        const marks = await page.locator(".chart-view svg path, .chart-view svg rect, .chart-view svg circle").count();
        await page.screenshot({ path: join(OUT, `${card.id}-${scheme}.png`), fullPage: true });
        results.push({
          id: card.id,
          scheme,
          messages,
          width: Math.round(box?.width ?? 0),
          height: Math.round(box?.height ?? 0),
          marks,
        });
        await check(`${card.id} ${scheme} draws`, () => {
          assert.deepEqual(errors, []);
          assert.deepEqual(requests, []);
          assert.ok(messages.includes("ready"), "the page did not post ready");
          assert.ok(messages.includes("shown"), "the page did not post shown");
          assert.ok((box?.width ?? 0) > 0 && (box?.height ?? 0) > 0, "the chart has no size");
          assert.ok(marks > 0, "the chart drew no marks");
        });
        if (card.id === "composed") {
          await check(`The ${scheme} chart uses the same colors as HTML replies and reports`, async () => {
            const differences = await page
              .getByRole("figure")
              .first()
              .evaluate((element, theme) => {
                const style = getComputedStyle(element);
                const color = (value: string) => {
                  const probe = globalThis.document.createElement("span").style;
                  probe.color = value;
                  return probe.color;
                };
                return Object.entries(theme).flatMap(([name, expected]) => {
                  const actual = style.getPropertyValue(name).trim();
                  return actual && color(actual) === color(expected) ? [] : [{ name, actual, expected }];
                });
              }, CHART_THEME_COLORS[scheme]);
            assert.deepEqual(differences, []);
          });
          await check(`The ${scheme} legend hides Plan and restores its original value`, async () => {
            const plan = page.getByRole("button", { name: "Plan", exact: true });
            const plot = page.getByRole("img", { name: card.title });
            const readJune = async () => {
              await plot.press("Home");
              const text = await page.locator(VISIBLE_TOOLTIP).innerText();
              await plot.press("Escape");
              return text;
            };
            const original = await readJune();
            assert.match(original, /Plan\s+45/u);
            await plan.press("Enter");
            const orders = await readJune();
            assert.match(orders, /Orders\s+42/u);
            assert.doesNotMatch(orders, /Plan/u);
            await plan.press("Enter");
            assert.equal(await readJune(), original);
          });
        }
        if (chartType(source) === "gantt") {
          await check(`${card.id} ${scheme} changes the time scale and restores it`, async () => {
            const scales = page.getByRole("radiogroup", { name: "Time scale" });
            const week = scales.getByRole("radio", { name: "Week" });
            const day = scales.getByRole("radio", { name: "Day" });
            assert.ok(await week.isChecked());
            await week.press("ArrowLeft");
            assert.ok(await day.isChecked());
            await day.press("ArrowRight");
            assert.ok(await week.isChecked());
          });
        }
        await page.close();
      }
    }

    for (const id of ["waterfall", "forecast", "brush"]) {
      await check(`${id} lets the reader inspect values with the keyboard`, async () => {
        const card = MOCK_DASHBOARD_ALL_CHARTS.cards.find((candidate) => candidate.id === id);
        assert.ok(card && card.body.kind === "chart");
        const page = await browser.newPage({
          viewport: { width: PHONE_CARD_WIDTH, height: PHONE_HEIGHT },
          reducedMotion: "reduce",
        });
        page.setDefaultTimeout(WAIT_MS);
        try {
          await openDocument(page, document);
          await showChart(page, {
            source: card.body.source,
            title: card.title,
            height: CHART_HEIGHT,
            scheme: "light",
            locale: "en",
            formatLocale: "en-US",
          });
          await waitForMessage(page, "shown");
          const plot = page.getByRole("img", { name: card.title });
          const read = async (key: string) => {
            await plot.press(key);
            return page.locator(VISIBLE_TOOLTIP).innerText();
          };
          if (id === "waterfall") {
            await read("Home");
            const sales = await read("ArrowRight");
            assert.match(sales, /Sales/u);
            assert.match(sales, /600/u);
            assert.match(sales, /1,800/u);
            assert.match(await read("End"), /1,150/u);
          } else if (id === "forecast") {
            assert.match(await read("End"), /Forecast/u);
            assert.match(await read("ArrowLeft"), /Forecast/u);
            const friday = await read("ArrowLeft");
            assert.match(friday, /Fri/u);
            assert.doesNotMatch(friday, /Forecast/u);
            await read("ArrowLeft");
            assert.match(await read("ArrowLeft"), /New route/u);
          } else {
            const first = await read("Home");
            await page.getByRole("slider", { name: "Range start" }).press("ArrowRight");
            assert.notEqual(await read("Home"), first);
            await page.getByRole("button", { name: "Show all" }).click();
            assert.equal(await read("Home"), first);
          }
          await plot.press("Escape");
          await page.locator(VISIBLE_TOOLTIP).waitFor({ state: "hidden" });
        } finally {
          await page.close();
        }
      });
    }

    await check("an invalid chart posts unavailable", async () => {
      const page = await browser.newPage();
      await openDocument(page, document);
      await showChart(page, { source: "not a chart", title: "Broken", height: CHART_HEIGHT, scheme: "dark" });
      await waitForMessage(page, "unavailable");
      await page.close();
    });

    await check("the chart text follows the locale", async () => {
      const page = await browser.newPage({ viewport: { width: PHONE_CARD_WIDTH, height: CHART_HEIGHT + 40 } });
      await openDocument(page, document);
      const funnel = MOCK_DASHBOARD_ALL_CHARTS.cards.find((card) => card.id === "funnel");
      assert.ok(funnel && funnel.body.kind === "chart");
      await showChart(page, {
        source: funnel.body.source,
        title: funnel.title,
        height: CHART_HEIGHT,
        locale: "de",
        formatLocale: "de-DE",
        scheme: "dark",
      });
      await waitForMessage(page, "shown");
      await page
        .waitForFunction(
          () => globalThis.document.querySelector(".chart-view")?.textContent?.includes("Von erster Phase") === true,
          null,
          { timeout: WAIT_MS },
        )
        .catch(() => undefined);
      const text = await page.locator(".chart-view").innerText();
      await page.screenshot({ path: join(OUT, "funnel-de.png") });
      await page.close();
      assert.match(text, /Von erster Phase/u);
    });

    for (const id of TAP_CHARTS) {
      await check(`${id} keeps its tooltip after a tap`, async () => {
        const card = MOCK_DASHBOARD_ALL_CHARTS.cards.find((candidate) => candidate.id === id);
        assert.ok(card && card.body.kind === "chart");
        const context = await browser.newContext({
          viewport: { width: PHONE_CARD_WIDTH, height: PHONE_HEIGHT },
          hasTouch: true,
          isMobile: true,
        });
        const page = await context.newPage();
        await openDocument(page, document);
        await showChart(page, { source: card.body.source, title: card.title, height: CHART_HEIGHT, scheme: "dark" });
        await waitForMessage(page, "shown");
        await waitForStillChart(page);
        const plot = await page.locator(".openbot-chart-plot").first().boundingBox();
        assert.ok(plot, "the chart has no plot");
        const ticker = page.locator(".openbot-chart-ticker");
        assert.equal(await ticker.count(), 0, "the chart built a date label before the first tap");
        const point = tapPoint(id, plot);
        await page.touchscreen.tap(point.x, point.y);
        await waitForMessage(page, "pinned");
        const tooltip = page.locator(VISIBLE_TOOLTIP);
        const shown = await tooltip.waitFor({ state: "attached", timeout: WAIT_MS }).then(
          () => true,
          () => false,
        );
        const inside = await tooltipInside(page);
        const date = page.locator(".openbot-chart-x-pill.is-visible .openbot-chart-ticker");
        if (id === "line" || id === "band" || id === "candlestick") {
          await date.waitFor({ timeout: WAIT_MS });
          assert.ok((await date.boundingBox())?.width, "the date label has no width");
        }
        await page.screenshot({ path: join(OUT, `${id}-tap.png`), animations: "disabled" });
        await page.evaluate(() => window.openbotChartView?.clear());
        const cleared = await tooltip.waitFor({ state: "detached", timeout: WAIT_MS }).then(
          () => true,
          () => false,
        );
        assert.equal(await date.count(), 0, "clear did not hide the date label");
        await context.close();
        assert.ok(shown, "the tap did not keep a tooltip");
        assert.ok(inside, "the tooltip is not inside the page");
        assert.ok(cleared, "clear did not hide the tooltip");
      });
    }

    await check("the page reports the height of a chart with its legend below", async () => {
      const card = MOCK_DASHBOARD_ALL_CHARTS.cards.find((candidate) => candidate.id === "pie");
      assert.ok(card && card.body.kind === "chart");
      const page = await browser.newPage({ viewport: { width: PHONE_CARD_WIDTH, height: PHONE_HEIGHT } });
      await openDocument(page, document);
      await showChart(page, { source: card.body.source, title: card.title, height: CHART_HEIGHT, scheme: "dark" });
      await waitForMessage(page, "shown");
      await waitForStillChart(page);
      const messages = await page.evaluate(() => [...(window.openbotTestMessages ?? [])]);
      const legendBottom = await page.evaluate(() => {
        const legend = globalThis.document.querySelector(".openbot-chart-radial-legend");
        return legend ? Math.ceil(legend.getBoundingClientRect().bottom) : 0;
      });
      await page.close();
      const reported = Math.max(
        0,
        ...messages.flatMap((message) => {
          const height = /^height:(\d+)$/u.exec(message)?.[1];
          return height ? [Number(height)] : [];
        }),
      );
      assert.ok(legendBottom > CHART_HEIGHT, "the legend is not below the ring");
      assert.ok(reported >= legendBottom, `the page reported ${reported} px; the legend ends at ${legendBottom} px`);
      return { reported, legendBottom };
    });
  } finally {
    await browser.close();
  }

  const failed = checks.filter((item) => !item.passed);
  await writeFile(join(OUT, "report.json"), `${JSON.stringify({ checks, results }, null, 2)}\n`);
  process.stdout.write(
    `${checks.length - failed.length}/${checks.length} checks passed. Report: ${join(OUT, "report.json")}\n`,
  );
  for (const item of failed) process.stderr.write(`FAILED ${item.name}: ${String(item.detail)}\n`);
  if (failed.length > 0) process.exit(1);
}

await main();
