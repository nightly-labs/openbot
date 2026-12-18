import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { redactText } from "@openbot/logging";
import { Effect } from "effect";
import { app, BrowserWindow, type WebContents, webContents } from "electron";
import { BrowserHost } from "../src/backend/browser-host";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { DynamicToolCallParams, DynamicToolResult } from "../src/backend/protocol";

const argument = (name: string) => {
  const value = process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
};
const fixtureRoot = argument("fixture-root");
const reportPath = argument("report-path");
const runId = argument("run-id");

const THREAD_ID = "fixture-thread";
const NOT_RECEIVED = /The click did not reach the page/u;
const PAGE = `<!doctype html><html><body>
<button id="go" onclick="this.textContent='Done'">Start</button>
<button id="leave" onmousedown="location.href='/next'">Leave</button>
<button id="off" disabled onclick="this.textContent='Done'">Off</button>
<script>
window.fixtureEvents = [];
for (const type of ["pointerdown", "mousedown", "click"])
  addEventListener(type, (event) => { if (event.isTrusted) window.fixtureEvents.push(type); }, true);
</script>
</body></html>`;
const framesPage = (port: number) => `<!doctype html><html><body>
<div id="wrap" style="width:300px;height:120px"><iframe src="http://localhost:${port}/inner?wrap" style="width:300px;height:120px;border:0"></iframe></div>
<iframe id="frame" src="http://localhost:${port}/inner" style="width:300px;height:120px"></iframe>
<div style="position:relative;width:300px;height:80px">
<button id="covered" onclick="this.textContent='Hit'">Covered</button>
<iframe id="cover" srcdoc="<p>Cover</p>" style="position:absolute;left:0;top:0;width:300px;height:80px;border:0;background:white"></iframe>
</div>
</body></html>`;
const INNER_PAGE = `<!doctype html><html><body style="margin:0">
<button style="width:100%;height:120px" onclick="window.innerClicks = (window.innerClicks || 0) + 1">Inner</button>
</body></html>`;
const SWALLOW_PAGE = `<!doctype html><html><body>
<script>
for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"])
  addEventListener(type, (event) => event.stopImmediatePropagation(), true);
</script>
<button id="swallowed" onfocus="this.textContent='Focused'">Swallowed</button>
</body></html>`;

const cases: string[] = [];
interface ClickObservation {
  success: boolean;
  text: string;
  events?: string[];
}
const observations: Partial<
  Record<
    | "droppedClick"
    | "droppedScriptClick"
    | "disabledClick"
    | "wrapperClick"
    | "frameClick"
    | "coveredClick"
    | "swallowedClick",
    ClickObservation
  >
> = {};
const server = createServer((request, response) => {
  response.setHeader("content-type", "text/html; charset=utf-8");
  const address = server.address();
  const port = address && typeof address === "object" ? address.port : 0;
  if (request.url === "/next") response.end("<!doctype html><p>Next page</p>");
  else if (request.url === "/frames") response.end(framesPage(port));
  else if (request.url?.startsWith("/inner")) response.end(INNER_PAGE);
  else if (request.url === "/swallow") response.end(SWALLOW_PAGE);
  else response.end(PAGE);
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
    const origin = `http://127.0.0.1:${address.port}`;
    await app.whenReady();
    phase("electron-ready");
    window = new BrowserWindow({
      show: false,
      width: 1000,
      height: 700,
      focusable: false,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
    browser = new BrowserHost(window, join(fixtureRoot, "downloads"), join(fixtureRoot, "tabs.json"));
    const host = browser;

    const call = (tool: string, args: DynamicToolCallParams["arguments"]): Promise<DynamicToolResult> =>
      Effect.runPromise(
        host.handleDynamicTool({
          namespace: "openbot_browser",
          tool,
          arguments: args,
          ownerAgentId: "fixture-agent",
          threadId: THREAD_ID,
          turnId: "fixture-turn",
          callId: `dropped-click-${++sequence}`,
        } satisfies DynamicToolCallParams),
      );
    const text = (result: DynamicToolResult): string => {
      const item = result.contentItems.find((content) => content.type === "inputText");
      assert(item?.type === "inputText", "Missing tool result text.");
      return item.text;
    };

    const tab = await runCauseEffect(host.open(`${origin}/`, THREAD_ID, "fixture-agent"));
    const tabId = tab.id;
    const contents = webContents.getAllWebContents().find((item) => item.getURL() === tab.url);
    assert(contents, "Missing fixture contents.");
    const page = <T>(expression: string): Promise<T> => contents.executeJavaScript(expression, true);
    const resetPage = () =>
      page<boolean>(
        "(() => { window.fixtureEvents.length = 0; document.querySelector('#go').textContent = 'Start'; return true; })()",
      );
    const dropInput = (ignore: boolean) => dropPageInput(contents, ignore);

    phase("cases");

    {
      const result = await call("click", { tabId, target: { kind: "css", selector: "#go" } });
      assert.equal(result.success, true, text(result));
      assert.equal(await page<string>("document.querySelector('#go').textContent"), "Done");
      assert((await page<string[]>("window.fixtureEvents")).includes("click"));
      recordCases("click-that-reaches-the-page-succeeds");
    }

    {
      await resetPage();
      await dropInput(true);
      const result = await call("click", { tabId, target: { kind: "css", selector: "#go" } });
      await dropInput(false);
      observations.droppedClick = { success: result.success, text: text(result) };
      assert.equal(result.success, false, text(result));
      assert.match(text(result), NOT_RECEIVED);
      assert.equal(await page<string>("document.querySelector('#go').textContent"), "Start");
      assert.deepEqual(await page<string[]>("window.fixtureEvents"), []);
      recordCases("dropped-click-fails-instead-of-reporting-success");
    }

    {
      await resetPage();
      await dropInput(true);
      const result = await call("run_script", {
        tabId,
        finalSnapshot: false,
        script:
          "try { await click('#go'); return 'clicked'; } catch (error) { return String((error && error.message) || error); }",
      });
      await dropInput(false);
      observations.droppedScriptClick = { success: result.success, text: text(result) };
      assert.match(text(result), NOT_RECEIVED);
      assert.doesNotMatch(text(result), /"clicked"/u);
      assert.equal(await page<string>("document.querySelector('#go').textContent"), "Start");
      recordCases("dropped-script-click-throws");
    }

    {
      await resetPage();
      const result = await call("click", { tabId, target: { kind: "css", selector: "#go" } });
      assert.equal(result.success, true, text(result));
      assert.equal(await page<string>("document.querySelector('#go').textContent"), "Done");
      recordCases("click-works-again-after-input-returns");
    }

    {
      await resetPage();
      const result = await call("click", { tabId, target: { kind: "css", selector: "#off" } });
      observations.disabledClick = {
        success: result.success,
        text: text(result).slice(0, 400),
        events: await page<string[]>("window.fixtureEvents"),
      };
      assert.equal(result.success, true, text(result));
      assert.equal(await page<string>("document.querySelector('#off').textContent"), "Off");
      recordCases("disabled-button-click-is-not-reported-as-dropped");
    }

    {
      const result = await call("click", { tabId, target: { kind: "css", selector: "#leave" } });
      assert.equal(result.success, true, text(result));
      await waitUntil(async () => contents.getURL() === `${origin}/next`);
      recordCases("click-that-navigates-on-press-succeeds");
    }

    {
      const opened = await call("navigate", { tabId, url: `${origin}/frames` });
      assert.equal(opened.success, true, text(opened));
      const innerFrame = () => contents.mainFrame.frames.find((frame) => frame.url.endsWith("/inner"));
      const wrappedFrame = () => contents.mainFrame.frames.find((frame) => frame.url.endsWith("/inner?wrap"));
      for (const frame of [innerFrame, wrappedFrame])
        await waitUntil(async () =>
          Boolean(
            await frame()?.executeJavaScript(
              "document.readyState === 'complete' && !!document.querySelector('button')",
            ),
          ),
        );
      const wrapped = await call("click", { tabId, target: { kind: "css", selector: "#wrap" } });
      observations.wrapperClick = { success: wrapped.success, text: text(wrapped).slice(0, 400) };
      assert.doesNotMatch(text(wrapped), NOT_RECEIVED);
      assert.equal(wrapped.success, true, text(wrapped));
      const wrappedInner = wrappedFrame();
      assert(wrappedInner, "Missing wrapped frame.");
      await waitUntil(async () => (await wrappedInner.executeJavaScript("window.innerClicks || 0")) === 1);
      const again = await call("click", { tabId, target: { kind: "css", selector: "#wrap" } });
      assert.doesNotMatch(text(again), NOT_RECEIVED);
      assert.equal(again.success, true, text(again));
      await waitUntil(async () => (await wrappedInner.executeJavaScript("window.innerClicks || 0")) === 2);
      recordCases("click-on-a-frame-wrapper-is-not-reported-as-dropped");
      const result = await call("click", { tabId, target: { kind: "css", selector: "#frame" } });
      observations.frameClick = { success: result.success, text: text(result).slice(0, 400) };
      assert.doesNotMatch(text(result), NOT_RECEIVED);
      assert.equal(result.success, true, text(result));
      const inner = innerFrame();
      assert(inner, "Missing inner frame.");
      await waitUntil(async () => (await inner.executeJavaScript("window.innerClicks || 0")) === 1);
      recordCases("click-on-a-frame-element-is-not-reported-as-dropped");
    }

    {
      const result = await call("click", { tabId, target: { kind: "css", selector: "#covered" } });
      observations.coveredClick = { success: result.success, text: text(result).slice(0, 400) };
      assert.doesNotMatch(text(result), NOT_RECEIVED);
      recordCases("click-into-a-covering-frame-is-not-reported-as-dropped");
    }

    {
      const opened = await call("navigate", { tabId, url: `${origin}/swallow` });
      assert.equal(opened.success, true, text(opened));
      const result = await call("click", { tabId, target: { kind: "css", selector: "#swallowed" } });
      observations.swallowedClick = { success: result.success, text: text(result).slice(0, 400) };
      assert.equal(await page<string>("document.querySelector('#swallowed').textContent"), "Focused");
      assert.doesNotMatch(text(result), NOT_RECEIVED);
      recordCases("click-that-the-page-stops-early-is-not-reported-as-dropped");
    }

    const report = {
      status: "passed",
      runId,
      sourceSha: argument("source-sha"),
      electron: process.versions.electron,
      platform: process.platform,
      cases,
      observations,
      scope:
        "Owned hidden native process, temporary profile, and a loopback page. BrowserHost tool calls only. CDP Input.setIgnoreInputEvents drops the input. No provider calls.",
    };
    await mkdir(dirname(reportPath), { recursive: true });
    await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  } catch (error) {
    await mkdir(dirname(reportPath), { recursive: true });
    await writeFile(
      reportPath,
      `${JSON.stringify({ status: "failed", runId, sourceSha: argument("source-sha"), phase: currentPhase, cases, observations, reason: redactText(String(error)) }, null, 2)}\n`,
    );
    process.exitCode = 1;
  } finally {
    phase("native-cleanup");
    if (browser) await runCauseEffect(browser.destroy());
    if (window && !window.isDestroyed()) window.destroy();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    app.exit(Number(process.exitCode ?? 0));
  }
}

async function dropPageInput(contents: WebContents, ignore: boolean): Promise<void> {
  if (!contents.debugger.isAttached()) contents.debugger.attach("1.3");
  await contents.debugger.sendCommand("Input.setIgnoreInputEvents", { ignore });
}

async function waitUntil(check: () => Promise<boolean>): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error(`State did not change in phase ${currentPhase}.`);
    await new Promise<void>((resolve) => setImmediate(resolve));
  }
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
