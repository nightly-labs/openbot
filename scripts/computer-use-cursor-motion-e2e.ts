import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, type Page } from "playwright-core";

const OUT = resolve(import.meta.dirname, "../.openbot-build/computer-use-cursor-motion-e2e");
const STORY = "computer-use-windowhighlight--agent-cursor-motion";
const VIEWPORT = { width: 1400, height: 900 };
const SETTLED = 0.5;

function option(name: string): string | undefined {
  return process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
}

const storybook = option("storybook");
assert.ok(storybook, "Pass --storybook=<url> with the URL that `bun run storybook` reports.");
const reportName = option("name") ?? "report";
const enforce = !process.argv.includes("--measure-only");

interface Point {
  x: number;
  y: number;
}

interface Sample extends Point {
  t: number;
  opacity: number;
  frame: Point;
}

interface MoveMetrics {
  distancePx: number;
  settleMs: number;
  framesInMotion: number;
  stalledFrames: number;
  maxStepPx: number;
  peakSpeedPxPerMs: number;
  maxSpeedJumpPxPerMs: number;
  overshootPx: number;
  endErrorPx: number;
}

interface RetargetMetrics {
  speedBeforePxPerMs: number;
  speedAfterPxPerMs: number;
  speedRatio: number;
  turnDegrees: number;
}

declare global {
  interface Window {
    cursorSamples: Sample[];
    cursorSampling: number;
    cursorTurns: number[];
    cursorRings: number;
  }
}

interface Report {
  story: string;
  passed: boolean;
  short?: MoveMetrics;
  long?: MoveMetrics;
  retarget?: MoveMetrics & { atRetarget: RetargetMetrics };
  chain?: MoveMetrics & { retargets: RetargetMetrics[]; minRetargetSpeedRatio: number };
  windowDrag?: { frames: number; maxOffsetDriftPx: number; glidesRunningAfterDrag: number };
  hideShow?: { hiddenOpacity: number; shownOpacity: number; positionDriftPx: number };
  covered?: { coveredCursorPixels: number; openCursorPixels: number };
  presses?: { samePointPresses: number; samePointRings: number; glideRings: number; ringsBeforeArrival: number };
  errors: string[];
}

const report: Report = { story: STORY, passed: false, errors: [] };

const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

async function startSampling(page: Page): Promise<void> {
  await page.evaluate(() => {
    const target = window;
    target.cursorSamples = [];
    target.cursorSampling = (target.cursorSampling || 0) + 1;
    const generation = target.cursorSampling;
    const pointer = () =>
      document.querySelector(".computer-use-agent-cursor-pointer") ??
      document.querySelector(".computer-use-agent-cursor");
    const step = (t: number) => {
      if (target.cursorSampling !== generation) return;
      const element = pointer();
      const root = document.querySelector(".computer-use-agent-cursor");
      const frame = document.querySelector(".highlight-story-floating");
      if (element && root && frame) {
        const box = element.getBoundingClientRect();
        const frameBox = frame.getBoundingClientRect();
        target.cursorSamples.push({
          t,
          x: box.left,
          y: box.top,
          opacity: Number(getComputedStyle(root).opacity),
          frame: { x: frameBox.left, y: frameBox.top },
        });
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

async function watchTurns(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.cursorTurns = [];
    document.addEventListener("pointerdown", (event) => window.cursorTurns.push(event.timeStamp), true);
  });
}

async function watchRings(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.cursorRings = 0;
    new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element && node.classList.contains("computer-use-agent-cursor-ripple"))
            window.cursorRings += 1;
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
  });
}

async function ringsGone(page: Page): Promise<void> {
  await page.waitForFunction(() => !document.querySelector(".computer-use-agent-cursor-ripple"), undefined, {
    timeout: 3_000,
  });
}

async function cursorPixels(page: Page, point: Point): Promise<number> {
  const size = 60;
  const png = await page.screenshot({
    clip: { x: point.x - size / 2, y: point.y - size / 2, width: size, height: size },
  });
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d");
    if (!context) return -1;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height).data;
    let count = 0;
    for (let index = 0; index < pixels.length; index += 4) {
      const [red = 0, green = 0, blue = 0] = [pixels[index], pixels[index + 1], pixels[index + 2]];
      if (blue > 200 && red < 120 && green > 100 && green < 190) count += 1;
    }
    return count;
  }, png.toString("base64"));
}

async function stopSampling(page: Page): Promise<Sample[]> {
  return page.evaluate(() => {
    const target = window;
    target.cursorSampling += 1;
    return target.cursorSamples;
  });
}

async function now(page: Page): Promise<number> {
  return page.evaluate(() => new Promise<number>((done) => requestAnimationFrame(done)));
}

async function cursorAt(page: Page): Promise<Point> {
  return page.evaluate(() => {
    const element =
      document.querySelector(".computer-use-agent-cursor-pointer") ??
      document.querySelector(".computer-use-agent-cursor");
    const box = element?.getBoundingClientRect();
    return { x: box?.left ?? Number.NaN, y: box?.top ?? Number.NaN };
  });
}

async function waitSettled(page: Page, target: Point): Promise<void> {
  await page.waitForFunction(
    ({ x, y, limit }) => {
      const samples = window.cursorSamples;
      const tail = samples.slice(-6);
      return tail.length === 6 && tail.every((sample) => Math.hypot(sample.x - x, sample.y - y) <= limit);
    },
    { x: target.x, y: target.y, limit: SETTLED },
    { timeout: 5_000 },
  );
}

async function waitCovered(page: Page, from: Point, to: Point, fraction: number): Promise<void> {
  await page.waitForFunction(
    ({ from, to, fraction }) => {
      const samples = window.cursorSamples;
      const last = samples.at(-1);
      if (!last) return false;
      const total = Math.hypot(to.x - from.x, to.y - from.y) || 1;
      const along = ((last.x - from.x) * (to.x - from.x) + (last.y - from.y) * (to.y - from.y)) / total;
      return along / total >= fraction;
    },
    { from, to, fraction },
    { timeout: 5_000 },
  );
}

function frameVelocity(samples: Sample[], index: number): Point {
  const a = samples[index - 1];
  const b = samples[index];
  if (!a || !b) return { x: 0, y: 0 };
  const dt = b.t - a.t || 1;
  return { x: (b.x - a.x) / dt, y: (b.y - a.y) / dt };
}

function meanVelocity(samples: Sample[], from: number, to: number): Point {
  const a = samples[from - 1];
  const b = samples[to];
  if (!a || !b) return { x: 0, y: 0 };
  const dt = b.t - a.t || 1;
  return { x: (b.x - a.x) / dt, y: (b.y - a.y) / dt };
}

function retargetMetrics(samples: Sample[], at: number): RetargetMetrics {
  const index = samples.findIndex((sample) => sample.t > at);
  const before = meanVelocity(samples, index - 3, index - 1);
  const after = meanVelocity(samples, index + 1, index + 3);
  const speedBefore = Math.hypot(before.x, before.y);
  const slowestAfter = Math.min(
    ...[index, index + 1, index + 2].map((frame) => {
      const velocity = frameVelocity(samples, frame);
      return Math.hypot(velocity.x, velocity.y);
    }),
  );
  const speedAfter = Math.hypot(after.x, after.y);
  const cos = (before.x * after.x + before.y * after.y) / ((speedBefore || 1) * (speedAfter || 1));
  return {
    speedBeforePxPerMs: round(speedBefore),
    speedAfterPxPerMs: round(slowestAfter),
    speedRatio: round(slowestAfter / (speedBefore || 1)),
    turnDegrees: round((Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI),
  };
}

function moveMetrics(samples: Sample[], start: number, from: Point, to: Point): MoveMetrics {
  const moving = samples.filter((sample) => sample.t >= start);
  let maxStep = 0;
  let peakSpeed = 0;
  let maxSpeedJump = 0;
  let previousSpeed = 0;
  let settledAt = start;
  let framesInMotion = 0;
  let stalledFrames = 0;
  let moved = false;
  for (let index = 1; index < moving.length; index += 1) {
    const a = moving[index - 1];
    const b = moving[index];
    if (!a || !b) continue;
    const step = distance(a, b);
    const speed = step / (b.t - a.t || 1);
    if (step > 0.01) {
      framesInMotion += 1;
      settledAt = b.t;
      moved = true;
    } else if (moved && distance(b, to) > SETTLED) {
      stalledFrames += 1;
    }
    maxStep = Math.max(maxStep, step);
    peakSpeed = Math.max(peakSpeed, speed);
    if (index > 1) maxSpeedJump = Math.max(maxSpeedJump, Math.abs(speed - previousSpeed));
    previousSpeed = speed;
  }
  const length = distance(from, to) || 1;
  const direction = { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
  const overshoot = Math.max(
    0,
    ...moving.map((sample) => (sample.x - to.x) * direction.x + (sample.y - to.y) * direction.y),
  );
  const end = moving.at(-1) ?? from;
  return {
    distancePx: round(distance(from, to)),
    settleMs: round(settledAt - start),
    framesInMotion,
    stalledFrames,
    maxStepPx: round(maxStep),
    peakSpeedPxPerMs: round(peakSpeed),
    maxSpeedJumpPxPerMs: round(maxSpeedJump),
    overshootPx: round(overshoot),
    endErrorPx: round(distance(end, to)),
  };
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function check(condition: boolean, message: string): void {
  if (!condition) report.errors.push(message);
}

async function clickAt(page: Page, point: Point): Promise<number> {
  await page.mouse.click(point.x, point.y);
  return page.evaluate(() => window.cursorTurns.at(-1) ?? Number.NaN);
}

async function moveTo(page: Page, to: Point): Promise<{ samples: Sample[]; start: number; from: Point }> {
  const from = await cursorAt(page);
  await startSampling(page);
  const start = await clickAt(page, to);
  await waitSettled(page, to);
  await now(page);
  return { samples: await stopSampling(page), start, from };
}

async function shortAndLong(page: Page): Promise<void> {
  const short = await moveTo(page, { x: 340, y: 300 });
  report.short = moveMetrics(short.samples, short.start, short.from, { x: 340, y: 300 });
  const long = await moveTo(page, { x: 1250, y: 780 });
  report.long = moveMetrics(long.samples, long.start, long.from, { x: 1250, y: 780 });
  for (const [name, metrics] of [
    ["short", report.short],
    ["long", report.long],
  ] as const) {
    check(metrics.endErrorPx <= SETTLED, `${name}: the cursor stops ${metrics.endErrorPx} px from the target.`);
    check(metrics.stalledFrames === 0, `${name}: the cursor stops for ${metrics.stalledFrames} frames on its way.`);
    check(metrics.overshootPx <= 2, `${name}: the cursor goes ${metrics.overshootPx} px past the target.`);
  }
}

async function retarget(page: Page): Promise<void> {
  const first = { x: 200, y: 700 };
  const second = { x: 1200, y: 220 };
  const from = await cursorAt(page);
  await startSampling(page);
  const start = await clickAt(page, first);
  await waitCovered(page, from, first, 0.45);
  const turn = await clickAt(page, second);
  await waitSettled(page, second);
  await now(page);
  const samples = await stopSampling(page);
  const atRetarget = retargetMetrics(samples, turn);
  report.retarget = { ...moveMetrics(samples, start, from, second), atRetarget };
  check(
    atRetarget.speedRatio >= 0.4,
    `retarget: the speed falls from ${atRetarget.speedBeforePxPerMs} to ${atRetarget.speedAfterPxPerMs} px/ms when the target changes.`,
  );
  check(report.retarget.stalledFrames === 0, `retarget: the cursor stops for ${report.retarget.stalledFrames} frames.`);
  check(report.retarget.endErrorPx <= SETTLED, "retarget: the cursor does not stop on the second target.");
}

async function chain(page: Page): Promise<void> {
  const stops = [
    { x: 600, y: 300 },
    { x: 900, y: 600 },
    { x: 500, y: 760 },
    { x: 1100, y: 400 },
  ];
  let from = await cursorAt(page);
  await startSampling(page);
  const start = await clickAt(page, stops[0] ?? from);
  const turns: number[] = [];
  for (let index = 1; index < stops.length; index += 1) {
    const previous = stops[index - 1] ?? from;
    const next = stops[index] ?? previous;
    await waitCovered(page, from, previous, 0.35);
    from = await cursorAt(page);
    turns.push(await clickAt(page, next));
  }
  const last = stops.at(-1) ?? from;
  await waitSettled(page, last);
  await now(page);
  const samples = await stopSampling(page);
  const retargets = turns.map((turn) => retargetMetrics(samples, turn));
  const minRetargetSpeedRatio = Math.min(...retargets.map((metrics) => metrics.speedRatio));
  report.chain = { ...moveMetrics(samples, start, from, last), retargets, minRetargetSpeedRatio };
  check(minRetargetSpeedRatio >= 0.5, `chain: the speed falls to ${minRetargetSpeedRatio} of its value at a retarget.`);
}

async function windowDrag(page: Page): Promise<void> {
  const title = page.locator(".highlight-story-floating .highlight-story-titlebar");
  const box = await title.boundingBox();
  assert.ok(box, "The window title bar has no box.");
  const grip = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await startSampling(page);
  await now(page);
  await page.mouse.move(grip.x, grip.y);
  await page.mouse.down();
  await page.mouse.move(grip.x + 320, grip.y + 140, { steps: 24 });
  await page.mouse.up();
  await now(page);
  await now(page);
  const samples = await stopSampling(page);
  const first = samples[0];
  assert.ok(first, "No samples during the window drag.");
  const offset = { x: first.x - first.frame.x, y: first.y - first.frame.y };
  const drift = Math.max(
    ...samples.map((sample) => distance(offset, { x: sample.x - sample.frame.x, y: sample.y - sample.frame.y })),
  );
  const glidesRunningAfterDrag = await page.evaluate(
    () =>
      document
        .getAnimations()
        .filter((animation) => animation.effect instanceof KeyframeEffect && animation.playState === "running").length,
  );
  report.windowDrag = { frames: samples.length, maxOffsetDriftPx: round(drift), glidesRunningAfterDrag };
  check(drift <= 1.5, `window drag: the cursor drifts ${round(drift)} px from its place in the window.`);
}

async function hideShow(page: Page): Promise<void> {
  const before = await cursorAt(page);
  await page.getByRole("button", { name: "Hide cursor" }).click();
  const hiddenOpacity = await page
    .waitForFunction(
      () => {
        const root = document.querySelector(".computer-use-agent-cursor");
        const opacity = root ? Number(getComputedStyle(root).opacity) : 1;
        return opacity < 0.02 ? opacity : false;
      },
      undefined,
      { timeout: 2_000 },
    )
    .then((handle) => handle.jsonValue())
    .catch(() => 1);
  await page.getByRole("button", { name: /cursor/ }).click();
  const shownOpacity = await page
    .waitForFunction(
      () => {
        const root = document.querySelector(".computer-use-agent-cursor");
        const opacity = root ? Number(getComputedStyle(root).opacity) : 0;
        return opacity > 0.98 ? opacity : false;
      },
      undefined,
      { timeout: 2_000 },
    )
    .then((handle) => handle.jsonValue())
    .catch(() => 0);
  const after = await cursorAt(page);
  report.hideShow = {
    hiddenOpacity: round(Number(hiddenOpacity)),
    shownOpacity: round(Number(shownOpacity)),
    positionDriftPx: round(distance(before, after)),
  };
  check(Number(hiddenOpacity) < 0.02, "hide: the cursor does not fade out.");
  check(Number(shownOpacity) > 0.98, "show: the cursor does not come back.");
  check(distance(before, after) <= 1, "show: the cursor does not come back at its last place.");
}

async function boxOf(page: Page, selector: string) {
  const box = await page.locator(selector).boundingBox();
  assert.ok(box, `${selector} has no box.`);
  return box;
}

async function coveredArea(page: Page): Promise<void> {
  const notes = await boxOf(page, ".highlight-story-floating");
  const user = await boxOf(page, ".highlight-story-user-window");
  const left = Math.max(notes.x, user.x);
  const top = Math.max(notes.y, user.y);
  const right = Math.min(notes.x + notes.width, user.x + user.width);
  const bottom = Math.min(notes.y + notes.height, user.y + user.height);
  assert.ok(right - left > 80 && bottom - top > 60, "The user window does not cover the agent window in the story.");
  const hiddenPoint = { x: Math.round((left + right) / 2), y: Math.round((top + bottom) / 2) };
  const openPoint = { x: Math.round(notes.x + 110), y: Math.round(notes.y + 110) };
  await moveTo(page, hiddenPoint);
  await ringsGone(page);
  const coveredCursorPixels = await cursorPixels(page, hiddenPoint);
  await moveTo(page, openPoint);
  await ringsGone(page);
  const openCursorPixels = await cursorPixels(page, openPoint);
  report.covered = { coveredCursorPixels, openCursorPixels };
  check(coveredCursorPixels === 0, `covered: ${coveredCursorPixels} cursor pixels show on the user's window.`);
  check(openCursorPixels > 40, `covered: only ${openCursorPixels} cursor pixels show in the open part of the window.`);
}

async function presses(page: Page): Promise<void> {
  const here = await cursorAt(page);
  await ringsGone(page);
  await page.evaluate(() => {
    window.cursorRings = 0;
  });
  const samePointPresses = 3;
  for (let press = 1; press <= samePointPresses; press += 1) {
    await page.mouse.click(here.x, here.y);
    await page
      .waitForFunction((count) => window.cursorRings >= count, press, { timeout: 2_000 })
      .catch(() => undefined);
  }
  const samePointRings = await page.evaluate(() => window.cursorRings);
  const far = { x: here.x + 420, y: here.y + 380 };
  await startSampling(page);
  await clickAt(page, far);
  await waitCovered(page, here, far, 0.5);
  const ringsBeforeArrival = (await page.evaluate(() => window.cursorRings)) - samePointRings;
  await waitSettled(page, far);
  await page
    .waitForFunction((count) => window.cursorRings > count, samePointRings, { timeout: 2_000 })
    .catch(() => undefined);
  await stopSampling(page);
  const glideRings = (await page.evaluate(() => window.cursorRings)) - samePointRings;
  report.presses = { samePointPresses, samePointRings, glideRings, ringsBeforeArrival };
  check(
    samePointRings === samePointPresses,
    `presses: ${samePointRings} rings for ${samePointPresses} clicks at one point.`,
  );
  check(ringsBeforeArrival === 0, "presses: the ring shows before the cursor arrives.");
  check(glideRings === 1, `presses: ${glideRings} rings for one click after a move.`);
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: VIEWPORT });
  await page.goto(`${storybook}/iframe.html?id=${STORY}&viewMode=story`);
  await page.locator(".computer-use-agent-cursor").waitFor({ state: "attached" });
  await watchTurns(page);
  await watchRings(page);
  for (const scenario of [shortAndLong, retarget, chain, coveredArea, presses, windowDrag, hideShow]) {
    try {
      await scenario(page);
    } catch (cause) {
      report.errors.push(`${scenario.name}: ${cause instanceof Error ? cause.message.split("\n")[0] : String(cause)}`);
    }
  }
  await page.screenshot({ path: resolve(OUT, `${reportName}.png`) });
  report.passed = report.errors.length === 0;
  if (enforce) assert.equal(report.errors.length, 0, report.errors.join("\n"));
} finally {
  writeFileSync(resolve(OUT, `${reportName}.json`), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  await browser.close();
}
