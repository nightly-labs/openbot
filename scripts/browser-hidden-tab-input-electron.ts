import "./browser-undrawn-views-platform";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { redactText } from "@openbot/logging";
import { Effect } from "effect";
import { app, BrowserWindow, webContents } from "electron";
import { z } from "zod";
import { BrowserHost } from "../src/backend/browser-host";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { DynamicToolCallParams } from "../src/backend/protocol";

const argument = (name: string) => {
  const value = process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
};
const fixtureRoot = argument("fixture-root");
const reportPath = argument("report-path");
const runId = argument("run-id");

const SCROLL_STEPS = 6;
const SCROLL_DELTA = 120;
const PAGE = `<!doctype html><title>Hidden tab input</title><body style="height:10000px;margin:0"><script>
window.frameTimes = [];
window.wheelTimes = [];
addEventListener('wheel', () => wheelTimes.push(performance.now()), { passive: true });
(function frame(time) { frameTimes.push(time); requestAnimationFrame(frame); })(0);
</script></body>`;

const PageMeasure = z.object({
  scrollY: z.number(),
  wheelTimes: z.array(z.number()),
  frameTimes: z.array(z.number()),
});

const server = createServer((_request, response) => {
  response.setHeader("content-type", "text/html");
  response.end(PAGE);
});

let browser: BrowserHost | undefined;
let window: BrowserWindow | undefined;

void main().catch((error) => {
  process.stderr.write(`${redactText(String(error))}\n`);
  app.exit(1);
});

async function main(): Promise<void> {
  app.setPath("userData", join(fixtureRoot, "profile"));
  app.setPath("sessionData", join(fixtureRoot, "session"));
  if (process.platform === "darwin") app.setActivationPolicy("accessory");
  try {
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address();
    assert(address && typeof address === "object", "Fixture server address missing.");
    await app.whenReady();
    window = new BrowserWindow({
      show: false,
      width: 1280,
      height: 900,
      focusable: false,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
    browser = new BrowserHost(window, join(fixtureRoot, "downloads"), join(fixtureRoot, "tabs.json"));
    const host = browser;
    const tab = await runCauseEffect(host.open(`http://127.0.0.1:${address.port}/`, "fixture-thread", "fixture-agent"));
    const contents = webContents.getAllWebContents().find((item) => item.getURL() === tab.url);
    assert(contents, "Missing fixture contents.");
    await waitUntil(async () => (await contents.executeJavaScript("document.readyState", true)) === "complete");
    await contents.executeJavaScript("frameTimes.length = 0; wheelTimes.length = 0;", true);

    const startedAt = Date.now();
    const result = await Effect.runPromise(
      host.handleDynamicTool({
        namespace: "openbot_browser",
        tool: "run_script",
        arguments: {
          tabId: tab.id,
          script: `for (let step = 0; step < ${SCROLL_STEPS}; step++) await scroll(${SCROLL_DELTA}); return true;`,
          finalSnapshot: false,
        },
        ownerAgentId: "fixture-agent",
        threadId: "fixture-thread",
        turnId: "fixture-turn",
        callId: "hidden-tab-scroll",
      } satisfies DynamicToolCallParams),
    );
    const scriptMs = Date.now() - startedAt;
    const page = PageMeasure.parse(
      await contents.executeJavaScript("({ scrollY, wheelTimes: [...wheelTimes], frameTimes: [...frameTimes] })", true),
    );
    const gaps = (times: number[]) => times.slice(1).map((time, index) => Math.round(time - (times[index] ?? 0)));
    const measured = {
      scriptMs,
      scrollY: page.scrollY,
      wheelEvents: page.wheelTimes.length,
      wheelGapsMs: gaps(page.wheelTimes),
      longestFrameGapMs: Math.max(0, ...gaps(page.frameTimes)),
    };
    assert.equal(result.success, true, "The scroll script failed.");
    assert.equal(
      measured.wheelEvents,
      SCROLL_STEPS,
      `Not every wheel event reached the page: ${JSON.stringify(measured)}`,
    );
    assert.equal(
      measured.scrollY,
      SCROLL_STEPS * SCROLL_DELTA,
      `The page did not scroll fully: ${JSON.stringify(measured)}`,
    );

    await mkdir(dirname(reportPath), { recursive: true });
    await writeFile(
      reportPath,
      `${JSON.stringify(
        {
          status: "passed",
          runId,
          sourceSha: argument("source-sha"),
          electron: process.versions.electron,
          hostPlatform: argument("host-platform"),
          browserPlatform: process.platform,
          ...measured,
          scope:
            "Owned hidden native process, temporary profile, and a loopback page. One run_script call with wheel scrolls on a tab that is not shown.",
        },
        null,
        2,
      )}\n`,
    );
  } catch (error) {
    await mkdir(dirname(reportPath), { recursive: true });
    await writeFile(
      reportPath,
      `${JSON.stringify({ status: "failed", runId, sourceSha: argument("source-sha"), reason: redactText(String(error)) }, null, 2)}\n`,
    );
    process.exitCode = 1;
  } finally {
    if (browser) await runCauseEffect(browser.destroy());
    if (window && !window.isDestroyed()) window.destroy();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    app.exit(Number(process.exitCode ?? 0));
  }
}

async function waitUntil(check: () => Promise<boolean>): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error("The fixture page did not load.");
    await new Promise<void>((resolve) => setImmediate(resolve));
  }
}
