import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { isDynamicRecord, isNumber } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger } from "@openbot/logging";
import { type Browser, type CDPSession, chromium, type Page } from "playwright-core";
import { type Spread, spread } from "./dev-automation/bench-stats";
import { startRenderRecording } from "./dev-automation/render-metrics";

const logger = createOpenBotLogger("long-transcript-perf-e2e");
const ROOT = resolve(import.meta.dirname, "..");
const STORY = "web-workspace--long-conversation";
const SCROLL = ".conversation-scroll";
const RENDERED_MESSAGE = "[data-chat-search-message]";
const STREAM_TOKENS = 2000;
const WHEEL_STEPS = 60;
const WHEEL_PIXELS = 500;
const HISTORY_WHEEL_PIXELS = 1500;
const QUIET_ROUNDS = 4;

function option(name: string): string | undefined {
  return process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
}

const storybook = option("storybook")?.replace(/\/$/, "");
assert.ok(storybook, "Pass --storybook=<url> with the URL that `bun run storybook` reports.");
const sizes = (option("messages") ?? "160,1000,5000").split(",").map(Number);
assert.ok(
  sizes.every((size) => Number.isInteger(size) && size >= 2 && size % 2 === 0),
  "--messages takes even whole numbers.",
);
const runs = Number(option("runs") ?? "3");
assert.ok(Number.isInteger(runs) && runs >= 1, "--runs takes a whole number, 1 or more.");
const content = option("content") ?? "rich";
assert.ok(content === "rich" || content === "plain" || content === "steps", "--content takes rich, plain or steps.");
const cpuSlowdown = Number(option("cpu") ?? "1");
assert.ok(Number.isFinite(cpuSlowdown) && cpuSlowdown >= 1, "--cpu takes a slowdown factor, 1 or more.");
const outName = option("out") ?? "long-transcript-perf";
assert.match(outName, /^\w[\w.-]*$/, "--out takes a folder name, not a path.");
const OUT = resolve(ROOT, ".openbot-build", outName);
const browserExecutable = option("browser-executable");
const phases = new Set((option("phases") ?? "history,wheel,stream").split(","));
assert.ok(
  [...phases].every((phase) => phase === "history" || phase === "wheel" || phase === "stream"),
  "--phases takes history, wheel and stream.",
);
assert.ok(!phases.has("wheel") || phases.has("history"), "--phases=wheel needs history: it scrolls down from the top.");
const streamTokens = Number(option("tokens") ?? String(STREAM_TOKENS));
assert.ok(Number.isInteger(streamTokens) && streamTokens >= 1, "--tokens takes a whole number, 1 or more.");

type Samples = Record<string, number[]>;

function record(samples: Samples, key: string, value: number): void {
  samples[key] ??= [];
  samples[key].push(Math.round(value));
}

async function memory(session: CDPSession): Promise<{ heapMb: number; nodes: number }> {
  await session.send("HeapProfiler.collectGarbage");
  const { metrics } = await session.send("Performance.getMetrics");
  const value = (name: string) => metrics.find((metric) => metric.name === name)?.value ?? 0;
  return { heapMb: value("JSHeapUsedSize") / 1_048_576, nodes: value("Nodes") };
}

async function olderCalls(page: Page): Promise<number> {
  const calls = await page.evaluate("({ ...globalThis.openbotWebBench.calls })");
  assert.ok(isDynamicRecord(calls), "The bench call counts are not an object.");
  return isNumber(calls.conversationOlder) ? calls.conversationOlder : 0;
}

const renderedMessages = (page: Page) =>
  page.evaluate<number, string>((selector) => document.querySelectorAll(selector).length, RENDERED_MESSAGE);

async function idle(page: Page): Promise<void> {
  await page.evaluate("globalThis.openbotWebBench.idle()");
  await page.evaluate("new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))");
}

async function recordRender(samples: Samples, prefix: string, stop: () => Promise<{ values: Record<string, number> }>) {
  const { values } = await stop();
  for (const [key, value] of Object.entries(values)) record(samples, `${prefix}.${key.replace("render.", "")}`, value);
}

async function pointAtConversation(page: Page): Promise<void> {
  const box = await page.locator(SCROLL).boundingBox();
  assert.ok(box, "The conversation scroll area has no box.");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
}

const firstRenderedId = (page: Page) =>
  page.evaluate<string | null, string>(
    (selector) => document.querySelector(selector)?.getAttribute("data-chat-search-message") ?? null,
    RENDERED_MESSAGE,
  );

async function wheelStep(page: Page, pixels: number): Promise<number> {
  const before = performance.now();
  await page.mouse.wheel(0, pixels);
  await page.evaluate("new Promise((resolve) => requestAnimationFrame(resolve))");
  return performance.now() - before;
}

function recordSteps(samples: Samples, prefix: string, steps: number[]): void {
  const sorted = [...steps].sort((left, right) => left - right);
  record(samples, `${prefix}.steps`, steps.length);
  record(samples, `${prefix}.stepMedianMs`, sorted[Math.floor(sorted.length / 2)] ?? 0);
  record(samples, `${prefix}.stepP95Ms`, sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0);
  record(samples, `${prefix}.stepMaxMs`, sorted.at(-1) ?? 0);
}

async function loadAllHistory(page: Page, size: number, samples: Samples, prefix: string): Promise<void> {
  await pointAtConversation(page);
  const steps: number[] = [];
  const stop = await startRenderRecording(page, { frames: true, callCounts: false });
  const started = performance.now();
  let quiet = 0;
  let loaded = await olderCalls(page);
  while (quiet < QUIET_ROUNDS) {
    steps.push(await wheelStep(page, -HISTORY_WHEEL_PIXELS));
    const now = await olderCalls(page);
    const atTop = (await firstRenderedId(page)) === "bench-0";
    if (now > loaded) {
      loaded = now;
      quiet = 0;
    } else if (atTop) {
      quiet += 1;
    }
    assert.ok(steps.length < size * 4, `The history did not reach the top after ${steps.length} wheel steps.`);
  }
  await idle(page);
  record(samples, `${prefix}.wallMs`, performance.now() - started);
  await recordRender(samples, prefix, stop);
  record(samples, `${prefix}.pages`, loaded);
  recordSteps(samples, prefix, steps.slice(0, -QUIET_ROUNDS));
  assert.ok(loaded >= Math.ceil(size / 50) - 1, `Only ${loaded} older pages loaded for ${size} messages.`);
}

async function wheelDown(page: Page, samples: Samples, prefix: string): Promise<void> {
  await pointAtConversation(page);
  const steps: number[] = [];
  const stop = await startRenderRecording(page, { frames: true, callCounts: false });
  for (let step = 0; step < WHEEL_STEPS; step++) steps.push(await wheelStep(page, WHEEL_PIXELS));
  await idle(page);
  await recordRender(samples, prefix, stop);
  recordSteps(samples, prefix, steps);
}

async function stream(page: Page, samples: Samples, prefix: string, marker: string): Promise<void> {
  await page.locator(SCROLL).evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await idle(page);
  const stop = await startRenderRecording(page, { frames: true, callCounts: false });
  const started = performance.now();
  await page.evaluate(([tokens, text]) => globalThis.openbotWebBench.stream(tokens, text), [
    streamTokens,
    marker,
  ] as const);
  await page.getByText(marker).first().waitFor({ timeout: 60_000 });
  record(samples, `${prefix}.wallMs`, performance.now() - started);
  await recordRender(samples, prefix, stop);
}

async function measureSize(browser: Browser, size: number, samples: Samples): Promise<void> {
  const url = `${storybook}/iframe.html?id=${STORY}&viewMode=story&benchMessages=${size}&benchContent=${content}`;
  const lastQuestion = `Question ${size - 2}:`;
  for (let run = 0; run < runs; run++) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const session = await page.context().newCDPSession(page);
    await session.send("Performance.enable");
    if (cpuSlowdown > 1) await session.send("Emulation.setCPUThrottlingRate", { rate: cpuSlowdown });
    try {
      const prefix = `n${size}`;
      await page.goto(url);
      await page.waitForFunction("globalThis.openbotWebBench !== undefined", undefined, { timeout: 120_000 });
      await page.evaluate("globalThis.openbotWebBench.ready");
      await page.getByText(lastQuestion).first().waitFor({ timeout: 120_000 });
      await idle(page);
      record(samples, `${prefix}.open.ms`, await page.evaluate<number>("performance.now()"));
      const opened = await memory(session);
      record(samples, `${prefix}.open.heapMb`, opened.heapMb);
      record(samples, `${prefix}.open.domNodes`, opened.nodes);
      record(samples, `${prefix}.open.renderedMessages`, await renderedMessages(page));

      if (phases.has("history")) {
        await loadAllHistory(page, size, samples, `${prefix}.history`);
        const loaded = await memory(session);
        record(samples, `${prefix}.history.heapMb`, loaded.heapMb);
        record(samples, `${prefix}.history.domNodes`, loaded.nodes);
        record(samples, `${prefix}.history.renderedMessages`, await renderedMessages(page));
      }
      if (phases.has("wheel")) await wheelDown(page, samples, `${prefix}.wheel`);
      if (phases.has("stream"))
        await stream(page, samples, `${prefix}.stream`, `long-transcript-marker-${size}-${run}-${Date.now()}`);
      logger.info(
        `${size} messages, run ${run + 1}/${runs}: open ${samples[`${prefix}.open.ms`]?.at(-1)} ms, history ${samples[`${prefix}.history.wallMs`]?.at(-1)} ms, stream script ${samples[`${prefix}.stream.scriptMs`]?.at(-1)} ms`,
      );
    } finally {
      await session.detach().catch(() => undefined);
      await page.close();
    }
  }
}

declare global {
  var openbotWebBench: { stream(tokens: number, marker: string, other?: boolean): Promise<void> };
}

const samples: Samples = {};
const browser = await chromium.launch(
  browserExecutable ? { executablePath: browserExecutable } : { channel: "chrome" },
);
try {
  const warmUp = await browser.newPage();
  await warmUp.goto(`${storybook}/iframe.html?id=${STORY}&viewMode=story`);
  await warmUp.getByText("Question 158:").first().waitFor({ timeout: 300_000 });
  await warmUp.close();
  for (const size of sizes) await measureSize(browser, size, samples);
} finally {
  await browser.close();
}

const metrics: Record<string, Spread> = {};
for (const [key, values] of Object.entries(samples)) {
  const summary = spread(values);
  if (summary) metrics[key] = summary;
}
const report = {
  label: outName,
  createdAt: new Date().toISOString(),
  commit: execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim(),
  runs,
  content,
  cpuSlowdown,
  sizes,
  phases: [...phases],
  streamTokens,
  metrics,
};
mkdirSync(OUT, { recursive: true });
writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
const lines = Object.entries(metrics).map(([key, value]) => `${key}: ${value.median} (${value.min}–${value.max})`);
logger.info(`${resolve(OUT, "report.json")}\n${lines.join("\n")}`);
