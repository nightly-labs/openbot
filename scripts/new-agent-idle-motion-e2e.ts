import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, type Page } from "playwright-core";
import { INPUT_REST_MS } from "../packages/ui/src/recent-input";

const OUT = resolve(import.meta.dirname, "../.openbot-build/new-agent-idle-motion-e2e");
const option = (name: string) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const storybook = option("storybook");
const browserExecutable = option("browser-executable");
assert.ok(storybook, "Pass --storybook=<url> with the URL that `bun run storybook` reports.");

const STORY = "setup-firstagentsetup--default";
const PANEL = ".first-agent-setup-panel";
const START_TIME = new Date("2026-01-05T09:00:00Z").getTime();
const SAMPLE_MS = 1_000;
const SETTLE_MS = 500;
const STRAY_FRAME_REQUESTS = 1;

interface MotionWatch {
  changes: number;
  frames: number;
}

declare global {
  interface Window {
    motionWatch?: MotionWatch;
  }
}

interface MotionSample {
  avatarChanges: number;
  frameRequests: number;
  runningCssAnimations: number;
}

interface Report {
  restMs: number;
  inUse?: MotionSample;
  afterRest?: MotionSample;
  pausedLater?: MotionSample;
  afterPointerMove?: MotionSample;
  beforeKeyPress?: MotionSample;
  afterKeyPress?: MotionSample;
  hiddenWindow?: MotionSample;
  reducedMotion?: MotionSample;
  passed: boolean;
}

const report: Report = { restMs: INPUT_REST_MS, passed: false };

async function watchMotion(page: Page): Promise<void> {
  await page.evaluate((panelSelector) => {
    const state = { changes: 0, frames: 0 };
    window.motionWatch = state;
    const panel = document.querySelector(panelSelector);
    if (!panel) throw new Error("The New agent page is not on screen.");
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.target instanceof Element && record.target.closest(".agent-avatar")) state.changes += 1;
      }
    });
    observer.observe(panel, { subtree: true, attributes: true, childList: true, characterData: true });
    const request = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => {
      state.frames += 1;
      return request(callback);
    };
  }, PANEL);
}

async function sample(page: Page, durationMs: number): Promise<MotionSample> {
  await page.evaluate(() => {
    const state = window.motionWatch;
    if (!state) throw new Error("The motion watch is not installed.");
    state.changes = 0;
    state.frames = 0;
  });
  await page.clock.runFor(durationMs);
  return page.evaluate((panelSelector) => {
    const state = window.motionWatch;
    if (!state) throw new Error("The motion watch is not installed.");
    const panel = document.querySelector(panelSelector);
    const runningCssAnimations = document
      .getAnimations()
      .filter(
        (animation) =>
          animation.playState === "running" &&
          animation.effect instanceof KeyframeEffect &&
          animation.effect.target instanceof Element &&
          panel?.contains(animation.effect.target) === true &&
          animation.effect.getComputedTiming().iterations === Number.POSITIVE_INFINITY,
      ).length;
    return { avatarChanges: state.changes, frameRequests: state.frames, runningCssAnimations };
  }, PANEL);
}

async function openStory(page: Page): Promise<void> {
  await page.clock.install({ time: START_TIME });
  await page.goto(`${storybook}/iframe.html?id=${STORY}&viewMode=story`);
  await page.locator(PANEL).waitFor();
  await page.locator(`${PANEL} .first-agent-suggestion-card .agent-avatar`).first().waitFor();
  await watchMotion(page);
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + 100);
}

function assertMoving(name: string, motion: MotionSample): void {
  assert.ok(motion.avatarChanges > 0, `${name}: the avatars did not move (${JSON.stringify(motion)}).`);
}

function assertStill(name: string, motion: MotionSample): void {
  assert.equal(motion.avatarChanges, 0, `${name}: the avatars still moved (${JSON.stringify(motion)}).`);
  assert.ok(
    motion.frameRequests <= STRAY_FRAME_REQUESTS,
    `${name}: an animation frame loop still ran (${JSON.stringify(motion)}).`,
  );
  assert.equal(motion.runningCssAnimations, 0, `${name}: a CSS animation still ran (${JSON.stringify(motion)}).`);
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(
  browserExecutable ? { executablePath: resolve(browserExecutable), args: ["--no-sandbox"] } : { channel: "chrome" },
);
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  await openStory(page);
  const panelBox = await page.locator(PANEL).boundingBox();
  assert.ok(panelBox, "The New agent page has no size.");
  const pointer = { x: panelBox.x + panelBox.width / 2, y: panelBox.y + 40 };

  await page.mouse.move(pointer.x, pointer.y);
  report.inUse = await sample(page, SAMPLE_MS);
  assertMoving("While in use", report.inUse);

  await page.clock.runFor(INPUT_REST_MS + SETTLE_MS);
  report.afterRest = await sample(page, SAMPLE_MS);
  assertStill(`${INPUT_REST_MS} ms after the last input`, report.afterRest);
  report.pausedLater = await sample(page, 10 * SAMPLE_MS);
  assertStill("Ten seconds later", report.pausedLater);
  await page.screenshot({ path: resolve(OUT, "paused.png") });

  await page.mouse.move(pointer.x + 20, pointer.y + 10);
  report.afterPointerMove = await sample(page, SAMPLE_MS);
  assertMoving("After a pointer move", report.afterPointerMove);

  await page.locator(`${PANEL} input`).first().focus();
  await page.clock.runFor(INPUT_REST_MS + SETTLE_MS);
  report.beforeKeyPress = await sample(page, SAMPLE_MS);
  assertStill("Focused field with no input", report.beforeKeyPress);
  await page.keyboard.press("A");
  report.afterKeyPress = await sample(page, SAMPLE_MS);
  assertMoving("After a key press", report.afterKeyPress);

  await page.evaluate(() => window.dispatchEvent(new FocusEvent("blur")));
  await page.clock.runFor(SETTLE_MS);
  report.hiddenWindow = await sample(page, SAMPLE_MS);
  assertStill("After the window lost focus", report.hiddenWindow);

  const reduced = await browser.newPage({ viewport: { width: 1200, height: 800 }, reducedMotion: "reduce" });
  await openStory(reduced);
  await reduced.mouse.move(pointer.x, pointer.y);
  report.reducedMotion = await sample(reduced, SAMPLE_MS);
  assertStill("With reduced motion", report.reducedMotion);

  report.passed = true;
} finally {
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  await browser.close();
}
