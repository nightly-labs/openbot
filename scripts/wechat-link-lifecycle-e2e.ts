import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, type Locator, type Page } from "playwright-core";
import { z } from "zod";

const OUT = resolve(import.meta.dirname, "../.openbot-build/wechat-link-lifecycle-e2e");
const STORY_TITLE = "App/WeChatLinkLifecycle";
const STORY_READY_TIMEOUT_MS = 120_000;

function option(name: string): string | undefined {
  return process.argv.find((argument) => argument.startsWith(`--${name}=`))?.slice(name.length + 3);
}

const storybook = option("storybook")?.replace(/\/$/, "");
const browserExecutable = option("browser-executable");
assert.ok(storybook, "Pass --storybook=<url> from `bun run storybook`.");

interface LifecycleControls {
  confirm: () => void;
  completeSave: () => void;
  saving: () => boolean;
  status: () => string;
  qr: () => string | null;
  connectionCount: () => number;
  cancelCalls: () => number;
}

declare global {
  interface Window {
    __wechatLinkLifecycle: LifecycleControls;
  }
}

interface StoryResult {
  restoredStatus: string;
  restoredConnectionCount: number;
  cancelCalls: number;
  nextQr: string | null;
}

const report: {
  passed: boolean;
  steps: string[];
  stories: Record<string, StoryResult>;
  error?: string;
} = { passed: false, steps: [], stories: {} };

function step(message: string): void {
  report.steps.push(message);
}

async function storyId(name: string): Promise<string> {
  const response = await fetch(`${storybook}/index.json`);
  assert.ok(response.ok, `Storybook index returned ${response.status}.`);
  const index = z
    .object({ entries: z.record(z.string(), z.object({ id: z.string(), title: z.string(), name: z.string() })) })
    .parse(await response.json());
  const entry = Object.values(index.entries).find((item) => item.title === STORY_TITLE && item.name === name);
  assert.ok(entry, `Story ${STORY_TITLE} ${name} is missing.`);
  return entry.id;
}

async function openStory(page: Page, id: string): Promise<void> {
  await page.goto(`${storybook}/iframe.html?id=${id}&viewMode=story`);
  await page.locator("#storybook-root").waitFor({ state: "visible", timeout: STORY_READY_TIMEOUT_MS });
}

async function openWeChatPage(page: Page): Promise<void> {
  const rail = page.getByRole("navigation", { name: "Pages", exact: true });
  const marketplaceButton = rail.getByRole("button", { name: "Marketplace", exact: true });
  await marketplaceButton.waitFor();
  await marketplaceButton.click();
  await page.getByRole("region", { name: "Marketplace", exact: true }).waitFor();
  await page.getByRole("searchbox").fill("WeChat");
  const row = page.getByRole("button", { name: "Open WeChat", exact: true });
  await row.waitFor();
  await row.click();
  await page.getByRole("button", { name: "Connect WeChat", exact: true }).waitFor();
}

async function openWeChatDialog(page: Page): Promise<Locator> {
  const connect = page.getByRole("button", { name: "Connect WeChat", exact: true });
  await connect.waitFor();
  await connect.click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  return dialog;
}

async function waitForStatus(page: Page, status: string): Promise<void> {
  await page.waitForFunction((expected) => window.__wechatLinkLifecycle.status() === expected, status, {
    timeout: 10_000,
  });
}

async function closeDialog(dialog: Locator): Promise<void> {
  await dialog.getByRole("button", { name: "Close", exact: true }).first().click();
  await dialog.waitFor({ state: "detached" });
}

async function closeDuringSave(page: Page, dialog: Locator): Promise<void> {
  await dialog.getByText("Waiting for WeChat confirmation…", { exact: true }).waitFor();
  await dialog.getByText("QR code scanned. Confirm on your phone…", { exact: true }).waitFor({ timeout: 10_000 });
  await page.evaluate(() => window.__wechatLinkLifecycle.confirm());
  await page.waitForFunction(() => window.__wechatLinkLifecycle.saving() === true, undefined, {
    timeout: 10_000,
  });
  assert.equal(await page.evaluate(() => window.__wechatLinkLifecycle.status()), "scanned");
  await closeDialog(dialog);
  assert.equal(await page.evaluate(() => window.__wechatLinkLifecycle.cancelCalls()), 1);
  assert.equal(await page.evaluate(() => window.__wechatLinkLifecycle.status()), "scanned");
  assert.equal(await page.evaluate(() => window.__wechatLinkLifecycle.saving()), true);
}

async function runLinked(id: string, page: Page): Promise<StoryResult> {
  await openStory(page, id);
  await openWeChatPage(page);
  const dialog = await openWeChatDialog(page);
  await closeDuringSave(page, dialog);
  step("linked: the dialog closes while the credential save is pending");
  await page.evaluate(() => window.__wechatLinkLifecycle.completeSave());
  await waitForStatus(page, "linked");
  step("linked: the pending save completes while the dialog is closed");

  const reopened = await openWeChatDialog(page);
  await page.waitForFunction(() => ["linked", "waiting"].includes(window.__wechatLinkLifecycle.status()), undefined, {
    timeout: 10_000,
  });
  assert.equal(await page.evaluate(() => window.__wechatLinkLifecycle.status()), "linked");
  await reopened.getByRole("button", { name: "Add WeChat Orchestrator", exact: true }).first().waitFor();
  await page.getByText("e2e-wechat-bot", { exact: true }).first().waitFor();
  assert.equal(await reopened.getByText("Waiting for WeChat confirmation…", { exact: true }).count(), 0);
  const restoredConnectionCount = await page.evaluate(() => window.__wechatLinkLifecycle.connectionCount());
  assert.equal(restoredConnectionCount, 1);
  step("linked: the reopened dialog shows the saved result, not a new QR");
  await page.screenshot({ path: resolve(OUT, "linked-restored.png") });

  await closeDialog(reopened);
  const next = await openWeChatDialog(page);
  await next.getByText("Waiting for WeChat confirmation…", { exact: true }).waitFor();
  await waitForStatus(page, "waiting");
  const nextQr = await page.evaluate(() => window.__wechatLinkLifecycle.qr());
  assert.equal(nextQr, "qr-2");
  step("linked: a later open starts a fresh link");
  await page.screenshot({ path: resolve(OUT, "linked-next.png") });

  return {
    restoredStatus: "linked",
    restoredConnectionCount,
    cancelCalls: await page.evaluate(() => window.__wechatLinkLifecycle.cancelCalls()),
    nextQr,
  };
}

async function runFailed(id: string, page: Page): Promise<StoryResult> {
  await openStory(page, id);
  await openWeChatPage(page);
  const dialog = await openWeChatDialog(page);
  await closeDuringSave(page, dialog);
  step("failed: the dialog closes while the credential save is pending");
  await page.evaluate(() => window.__wechatLinkLifecycle.completeSave());
  await waitForStatus(page, "failed");
  step("failed: the pending save fails while the dialog is closed");

  const reopened = await openWeChatDialog(page);
  await page.waitForFunction(() => ["failed", "waiting"].includes(window.__wechatLinkLifecycle.status()), undefined, {
    timeout: 10_000,
  });
  assert.equal(await page.evaluate(() => window.__wechatLinkLifecycle.status()), "failed");
  await reopened.getByText("Could not link WeChat", { exact: true }).waitFor();
  assert.equal(await reopened.getByText("Waiting for WeChat confirmation…", { exact: true }).count(), 0);
  const restoredConnectionCount = await page.evaluate(() => window.__wechatLinkLifecycle.connectionCount());
  assert.equal(restoredConnectionCount, 0);
  step("failed: the reopened dialog shows the failure, not a new QR");
  await page.screenshot({ path: resolve(OUT, "failed-restored.png") });

  await reopened.getByRole("button", { name: "Try again", exact: true }).click();
  await reopened.getByText("Waiting for WeChat confirmation…", { exact: true }).waitFor();
  await waitForStatus(page, "waiting");
  const nextQr = await page.evaluate(() => window.__wechatLinkLifecycle.qr());
  assert.equal(nextQr, "qr-2");
  assert.equal(await reopened.getByText("Could not link WeChat", { exact: true }).count(), 0);
  step("failed: Try again starts a fresh link");
  await page.screenshot({ path: resolve(OUT, "failed-next.png") });

  return {
    restoredStatus: "failed",
    restoredConnectionCount,
    cancelCalls: await page.evaluate(() => window.__wechatLinkLifecycle.cancelCalls()),
    nextQr,
  };
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  ...(browserExecutable ? { executablePath: browserExecutable } : {}),
});
try {
  const linkedId = await storyId("Linked");
  const failedId = await storyId("Failed");

  const linkedContext = await browser.newContext({ viewport: { width: 1_280, height: 900 } });
  const linkedPage = await linkedContext.newPage();
  report.stories.linked = await runLinked(linkedId, linkedPage);
  await linkedContext.close();

  const failedContext = await browser.newContext({ viewport: { width: 1_280, height: 900 } });
  const failedPage = await failedContext.newPage();
  report.stories.failed = await runFailed(failedId, failedPage);
  await failedContext.close();

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
  throw error;
} finally {
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await browser.close();
}

process.stdout.write(`${JSON.stringify(report)}\n`);
