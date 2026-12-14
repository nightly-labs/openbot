import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { redactText } from "@openbot/logging";
import { Effect } from "effect";
import { app, BrowserWindow, type WebContents, webContents } from "electron";
import { z } from "zod";
import { BrowserHost } from "../src/backend/browser-host";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { DynamicToolCallParams, DynamicToolResult } from "../src/backend/protocol";
import { parseBrowserToolText } from "./browser-snapshot-text";

const argument = (name: string) => {
  const value = process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
};
const fixtureRoot = argument("fixture-root");
const reportPath = argument("report-path");
const runId = argument("run-id");

const FREEZE_MS = 3_000;
const STILL_WINDOW_MS = 2_500;
const STATE_DEADLINE_MS = 20_000;
const VIEW_BOUNDS = { x: 0, y: 0, width: 800, height: 600 };
const OWNERS = [{ id: "fixture-agent", threadId: "fixture-thread" }];

const TIMER_PAGE = `<!doctype html><meta charset="utf-8"><title>tick 0</title>
<main><p id="out">Idle timer page</p></main>
<script>
  let ticks = 0;
  window.lifecycle = [];
  document.addEventListener("freeze", () => window.lifecycle.push("freeze"));
  document.addEventListener("resume", () => window.lifecycle.push("resume"));
  window.readTicks = () => ticks;
  setInterval(() => {
    ticks += 1;
    document.title = "tick " + ticks;
  }, 50);
</script>`;

const STORE_PAGE = `<!doctype html><meta charset="utf-8"><title>tick 0</title>
<main><p>Store page</p></main>
<script>
  let ticks = 0;
  window.versionChanges = 0;
  window.readTicks = () => ticks;
  window.holdStore = () => new Promise((resolve, reject) => {
    const request = indexedDB.open("store");
    request.onupgradeneeded = () => request.result.createObjectStore("items");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        window.versionChanges += 1;
        db.close();
        setTimeout(() => window.holdStore(), 100);
      };
      resolve(db.version);
    };
  });
  window.upgradeStore = (version) => new Promise((resolve) => {
    const request = indexedDB.open("store", version);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("items")) request.result.createObjectStore("items");
    };
    request.onerror = () => resolve("error");
    request.onsuccess = () => {
      request.result.close();
      resolve("success");
    };
  });
  setInterval(() => {
    ticks += 1;
    document.title = "tick " + ticks;
  }, 50);
</script>`;

const LAUNCH_PAGE = `<!doctype html><meta charset="utf-8"><title>launcher</title>
<a id="independent" href="/timer?independent" target="_blank">independent</a>
<a id="linked" href="/timer?linked" target="_blank" rel="opener">linked</a>`;

const scriptSchema = z.object({
  status: z.literal("completed"),
  value: z.object({
    before: z.number(),
    after: z.number(),
    lifecycle: z.array(z.string()),
  }),
});

const cases: string[] = [];
const measurements: Record<string, number | string | boolean> = {};
const server = createServer((request, response) => {
  response.setHeader("Content-Type", "text/html; charset=utf-8");
  response.end(request.url === "/launch" ? LAUNCH_PAGE : TIMER_PAGE);
});
const storeServer = createServer((_request, response) => {
  response.setHeader("Content-Type", "text/html; charset=utf-8");
  response.end(STORE_PAGE);
});

let browser: BrowserHost | undefined;
let window: BrowserWindow | undefined;
let sequence = 0;
let currentPhase = "entry";

void main().catch((error) => {
  process.stderr.write(`${redactText(String(error))}\n`);
  app.exit(1);
});

async function main(): Promise<void> {
  app.setPath("userData", join(fixtureRoot, "profile"));
  app.setPath("sessionData", join(fixtureRoot, "session"));
  if (process.platform === "darwin") app.setActivationPolicy("accessory");
  phase("entry-start");
  try {
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address();
    assert(address && typeof address === "object", "Fixture server address missing.");
    const timerUrl = `http://127.0.0.1:${address.port}/timer`;
    await new Promise<void>((resolve, reject) => {
      storeServer.once("error", reject);
      storeServer.listen(0, "127.0.0.1", resolve);
    });
    const storeAddress = storeServer.address();
    assert(storeAddress && typeof storeAddress === "object", "Store server address missing.");
    const storeOrigin = `http://127.0.0.1:${storeAddress.port}`;
    await app.whenReady();
    phase("electron-ready");
    window = new BrowserWindow({
      show: false,
      width: 1024,
      height: 768,
      focusable: false,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
    const statePath = join(fixtureRoot, "tabs.json");
    let lowMemory = false;
    const hostOptions = {
      idleMemoryLow: Effect.sync(() => lowMemory),
      tabSleep: { sweepMs: 100, awakeGraceMs: 10 * 60_000, freezeMs: FREEZE_MS, lowMemoryMs: 0 },
    };
    browser = new BrowserHost(window, join(fixtureRoot, "downloads"), statePath, hostOptions);
    const host = browser;
    const params = (tool: string, args: DynamicToolCallParams["arguments"]): DynamicToolCallParams => ({
      namespace: "openbot_browser",
      tool,
      arguments: args,
      ownerAgentId: "fixture-agent",
      threadId: "fixture-thread",
      turnId: "fixture-turn",
      callId: `idle-freeze-${++sequence}`,
    });
    const call = (target: BrowserHost, tool: string, args: DynamicToolCallParams["arguments"]) =>
      runCauseEffect(target.handleDynamicTool(params(tool, args)));

    phase("idle-selected-tab-freezes");
    const tab = await runCauseEffect(host.open(timerUrl, "fixture-thread", "fixture-agent"));
    assert.equal(host.activeTabId, tab.id, "The opened tab is not the selected tab.");
    const contents = timerContents(timerUrl);
    const openedTicks = ticks(contents);
    await waitForTicks(contents, (value) => value > openedTicks, "The new tab did not run its timer.");
    recordCases("new-tab-runs-timer");
    const frozenAfterMs = await waitForStill(contents, "The idle selected tab was not frozen.");
    measurements.freezeObservedMs = frozenAfterMs;
    measurements.frozenTicks = ticks(contents);
    recordCases("idle-unseen-selected-tab-freezes", "freeze-outlives-debugger-detach");

    phase("agent-call-thaws");
    const result = scriptSchema.parse(
      parseBrowserToolText(
        text(
          await call(host, "run_script", {
            tabId: tab.id,
            script: `
              const before = await evaluate("readTicks()");
              await sleep(500);
              const after = await evaluate("readTicks()");
              const lifecycle = await evaluate("window.lifecycle");
              return { before, after, lifecycle };
            `,
          }),
        ),
      ),
    );
    measurements.ticksDuringCall = result.value.after - result.value.before;
    measurements.lifecycle = result.value.lifecycle.join(",");
    assert(result.value.after > result.value.before, "The page timer did not run during the agent call.");
    assert(
      result.value.lifecycle.includes("freeze") && result.value.lifecycle.at(-1) === "resume",
      `The page did not see a freeze and a resume: ${result.value.lifecycle.join(",")}`,
    );
    recordCases("agent-call-thaws-tab", "page-sees-freeze-and-resume");
    const image = await runCauseEffect(host.screenshot(tab.id));
    assert(image.startsWith("data:image/") && image.length > 1_000, "The thawed tab gave no screenshot.");
    recordCases("thawed-tab-draws-screenshot");

    phase("idle-tab-freezes-again");
    measurements.refreezeObservedMs = await waitForStill(contents, "The tab was not frozen again after the call.");
    recordCases("tab-freezes-again-after-use");

    phase("shown-tab-stays-awake");
    await runCauseEffect(host.setVisible({ visible: true, bounds: VIEW_BOUNDS }));
    const shownTicks = ticks(contents);
    await waitForTicks(contents, (value) => value > shownTicks, "The shown tab did not thaw.");
    const awakeFrom = ticks(contents);
    const awakeUntil = Date.now() + FREEZE_MS + STILL_WINDOW_MS;
    await waitForTicks(
      contents,
      (value) => value > awakeFrom && Date.now() >= awakeUntil,
      "The shown selected tab was frozen.",
      awakeUntil + STATE_DEADLINE_MS,
    );
    recordCases("shown-selected-tab-stays-awake");
    await runCauseEffect(host.setVisible({ visible: false }));

    phase("restore-unwatched");
    await runCauseEffect(host.destroy());
    browser = undefined;
    const restored = new BrowserHost(window, join(fixtureRoot, "downloads"), statePath, hostOptions);
    browser = restored;
    await runCauseEffect(restored.restore(OWNERS));
    assert.equal(restored.activeTabId, tab.id, "The selected tab was not restored.");
    assert(
      !liveContents().some((item) => item.getURL() === timerUrl || item.isLoading()),
      "The restored selected tab loaded its page while no person watched it.",
    );
    recordCases("restore-keeps-unwatched-selected-tab-unloaded");
    await runCauseEffect(restored.setVisible({ visible: true, bounds: VIEW_BOUNDS }));
    const shown = await waitForContents(timerUrl, "The restored tab did not load when shown.");
    const shownFrom = ticks(shown);
    await waitForTicks(shown, (value) => value > shownFrom, "The restored shown tab did not run.");
    recordCases("restored-tab-loads-when-shown");
    await runCauseEffect(restored.setVisible({ visible: false }));
    const snapshot = parseBrowserToolText(text(await call(restored, "snapshot", { tabId: tab.id, image: "never" })));
    assert(
      z.object({ url: z.literal(timerUrl) }).safeParse(snapshot).success,
      "The agent snapshot of the restored tab failed.",
    );
    recordCases("restored-tab-answers-agent");

    phase("page-opened-tab-freezes");
    const origin = new URL(timerUrl).origin;
    const launcherTab = await runCauseEffect(restored.open(`${origin}/launch`, "fixture-thread", "fixture-agent"));
    const launcher = await waitForContents(`${origin}/launch`, "The launcher tab did not load.");
    const openFromPage = async (linkId: string, url: string) => {
      await call(restored, "snapshot", { tabId: launcherTab.id, image: "never" });
      await launcher.executeJavaScript(`document.getElementById(${JSON.stringify(linkId)}).click()`, true);
      const opened = await waitForContents(url, `The page did not open ${url}.`);
      const openedFrom = ticks(opened);
      await waitForTicks(opened, (value) => value > openedFrom, `The tab at ${url} did not run its timer.`);
      const tabId = restored.activeTabId;
      assert(tabId, `The tab at ${url} is not the selected tab.`);
      return { contents: opened, tabId };
    };
    const independent = await openFromPage("independent", `${origin}/timer?independent`);
    assert.equal(independent.contents.opener, null, "The target=_blank tab kept a link to its opener.");
    measurements.pageOpenedFreezeObservedMs = await waitForStill(
      independent.contents,
      "The idle tab that a page opened was not frozen.",
    );
    recordCases("idle-page-opened-tab-freezes");
    const thawed = scriptSchema.parse(
      parseBrowserToolText(
        text(
          await call(restored, "run_script", {
            tabId: independent.tabId,
            script: `
              const before = await evaluate("readTicks()");
              await sleep(500);
              const after = await evaluate("readTicks()");
              const lifecycle = await evaluate("window.lifecycle");
              return { before, after, lifecycle };
            `,
          }),
        ),
      ),
    );
    assert(thawed.value.after > thawed.value.before, "The page-opened tab did not run during the agent call.");
    recordCases("agent-call-thaws-page-opened-tab");

    phase("linked-tab-stays-awake");
    const linked = await openFromPage("linked", `${origin}/timer?linked`);
    assert(linked.contents.opener, "The rel=opener tab has no link to its opener.");
    const linkedFrom = ticks(linked.contents);
    const linkedUntil = Date.now() + FREEZE_MS + STILL_WINDOW_MS;
    await waitForTicks(
      linked.contents,
      (value) => value > linkedFrom && Date.now() >= linkedUntil,
      "The tab with a live link to its opener was frozen.",
      linkedUntil + STATE_DEADLINE_MS,
    );
    recordCases("linked-page-opened-tab-stays-awake");

    phase("low-memory-sleep");
    lowMemory = true;
    await once(shown, "destroyed", { signal: AbortSignal.timeout(STATE_DEADLINE_MS) });
    assert(!linked.contents.isDestroyed() && !launcher.isDestroyed(), "A linked tab went to sleep.");
    recordCases("low-memory-unloads-idle-tab", "low-memory-keeps-linked-tabs-loaded");
    await runCauseEffect(restored.close(linked.tabId));
    if (!launcher.isDestroyed()) await once(launcher, "destroyed", { signal: AbortSignal.timeout(STATE_DEADLINE_MS) });
    lowMemory = false;
    assert(!independent.contents.isDestroyed(), "An independent popup went to sleep.");
    assert.equal(restored.activeTabId, launcherTab.id);
    recordCases("opener-can-sleep-after-last-linked-popup-closes");

    phase("close-hidden-selection");
    await runCauseEffect(restored.close(independent.tabId));
    await runCauseEffect(restored.close(launcherTab.id));
    assert.equal(restored.activeTabId, tab.id);
    assert.equal(restored.tabProcessIds().length, 0, "Closing a hidden tab loaded its replacement.");
    recordCases("hidden-replacement-stays-asleep");
    await runCauseEffect(restored.setVisible({ visible: true, bounds: VIEW_BOUNDS }));
    await waitForContents(timerUrl, "The replacement tab did not load when shown.");
    recordCases("shown-replacement-loads");
    await runCauseEffect(restored.setVisible({ visible: false }));

    phase("same-site-frozen-tab-releases-storage");
    const holderUrl = `${storeOrigin}/store?holder`;
    await runCauseEffect(restored.open(holderUrl, "other-thread", "other-agent"));
    const holder = await waitForContents(holderUrl, "The store tab of the other agent did not load.");
    assert.equal(await holder.executeJavaScript("window.holdStore()", true), 1);
    measurements.storeHolderFreezeObservedMs = await waitForStill(
      holder,
      "The idle store tab of the other agent was not frozen.",
    );
    recordCases("idle-tab-holding-site-storage-freezes");
    const visitorUrl = `${storeOrigin}/store?visitor`;
    const visitorTab = await runCauseEffect(restored.open(visitorUrl, "fixture-thread", "fixture-agent"));
    const visitor = await waitForContents(visitorUrl, "The store tab of this agent did not load.");
    assert.equal(
      await upgradeStore(visitor, 2, "The store upgrade waited on the frozen tab of another agent."),
      "success",
    );
    assert(
      (await holder.executeJavaScript("window.versionChanges", true)) >= 1,
      "The frozen store tab did not close its connection.",
    );
    recordCases("opening-same-site-thaws-frozen-tab-of-other-agent");
    await waitForStill(visitor, "The idle store tab of this agent was not frozen.");
    await waitForStill(holder, "The store tab of the other agent was not frozen again when the site was idle.");
    recordCases("same-site-tabs-freeze-again-when-idle");
    await call(restored, "snapshot", { tabId: visitorTab.id, image: "never" });
    assert.equal(
      await upgradeStore(visitor, 3, "The store upgrade after an agent call waited on a frozen tab."),
      "success",
    );
    recordCases("agent-call-thaws-frozen-tab-of-same-site");

    const report = {
      status: "passed",
      runId,
      sourceSha: argument("source-sha"),
      harnessRuntime: argument("harness-runtime"),
      bunVersion: argument("bun-version"),
      electron: process.versions.electron,
      platform: process.platform,
      cases,
      measurements,
      scope:
        "Owned hidden native process, temporary profile, and loopback timer and IndexedDB pages. BrowserHost idle sweep with a short freeze delay, run_script, screenshot, setVisible, restore, tabs that a page opened with and without an opener link, and a frozen tab of another agent that holds the site storage. No provider calls.",
    };
    await mkdir(dirname(reportPath), { recursive: true });
    await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  } catch (error) {
    await mkdir(dirname(reportPath), { recursive: true });
    await writeFile(
      reportPath,
      `${JSON.stringify({ status: "failed", runId, sourceSha: argument("source-sha"), phase: currentPhase, cases, measurements, reason: redactText(String(error)) }, null, 2)}\n`,
    );
    process.exitCode = 1;
  } finally {
    phase("native-cleanup");
    if (browser) await runCauseEffect(browser.destroy());
    if (window && !window.isDestroyed()) window.destroy();
    server.closeAllConnections();
    storeServer.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await new Promise<void>((resolve) => storeServer.close(() => resolve()));
    app.exit(Number(process.exitCode ?? 0));
  }
}

function liveContents(): WebContents[] {
  return webContents.getAllWebContents().filter((item) => !item.isDestroyed());
}

function timerContents(url: string): WebContents {
  const contents = liveContents().find((item) => item.getURL() === url);
  assert(contents, "Missing the contents of the timer tab.");
  return contents;
}

function ticks(contents: WebContents): number {
  const value = /^tick (\d+)$/u.exec(contents.getTitle())?.[1];
  return value === undefined ? 0 : Number(value);
}

function nextTitle(contents: WebContents, untilMs: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      contents.off("page-title-updated", done);
      resolve();
    };
    const timer = setTimeout(done, Math.max(0, untilMs - Date.now()));
    contents.on("page-title-updated", done);
  });
}

async function waitForTicks(
  contents: WebContents,
  predicate: (value: number) => boolean,
  message: string,
  deadline = Date.now() + STATE_DEADLINE_MS,
): Promise<void> {
  while (!predicate(ticks(contents))) {
    if (Date.now() >= deadline) throw new Error(message);
    await nextTitle(contents, Math.min(deadline, Date.now() + 250));
  }
}

async function waitForStill(contents: WebContents, message: string): Promise<number> {
  const startedAt = Date.now();
  const deadline = startedAt + STATE_DEADLINE_MS;
  let value = ticks(contents);
  let stillSince = Date.now();
  while (Date.now() - stillSince < STILL_WINDOW_MS) {
    if (Date.now() >= deadline) throw new Error(message);
    await nextTitle(contents, Math.min(deadline, stillSince + STILL_WINDOW_MS));
    const current = ticks(contents);
    if (current !== value) {
      value = current;
      stillSince = Date.now();
    }
  }
  return stillSince - startedAt;
}

async function waitForContents(url: string, message: string): Promise<WebContents> {
  const deadline = Date.now() + STATE_DEADLINE_MS;
  for (;;) {
    const contents = liveContents().find((item) => item.getURL() === url && !item.isLoading());
    if (contents) return contents;
    if (Date.now() >= deadline) throw new Error(message);
    await new Promise<void>((resolve) => setTimeout(resolve, 100));
  }
}

async function upgradeStore(contents: WebContents, version: number, message: string): Promise<string> {
  const outcome = await Promise.race([
    contents.executeJavaScript(`window.upgradeStore(${version})`, true),
    new Promise<never>((_resolve, reject) => setTimeout(() => reject(new Error(message)), STATE_DEADLINE_MS).unref()),
  ]);
  return z.string().parse(outcome);
}

function text(result: DynamicToolResult): string {
  const item = result.contentItems.find((content) => content.type === "inputText");
  assert(item?.type === "inputText", "Missing fixture tool text.");
  return item.text;
}

function phase(name: string): void {
  currentPhase = name;
  process.stdout.write(`${JSON.stringify({ runId, phase: name, status: "running" })}\n`);
}

function recordCases(...names: string[]): void {
  for (const name of names) {
    cases.push(name);
    process.stdout.write(`${JSON.stringify({ runId, case: name, status: "passed" })}\n`);
  }
}
