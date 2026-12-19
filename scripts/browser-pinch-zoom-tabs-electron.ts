import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { dirname, join } from "node:path";
import { redactText } from "@openbot/logging";
import { app, BrowserWindow, type WebContents, webContents } from "electron";
import { isRecord } from "../src/backend/browser-cdp-values";
import { BrowserHost } from "../src/backend/browser-host";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { parseBrowserToolText } from "./browser-snapshot-text";

const argument = (name: string) => {
  const value = process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
};
const fixtureRoot = argument("fixture-root");
const reportPath = argument("report-path");
const runId = argument("run-id");

const VIEW_BOUNDS = { x: 0, y: 0, width: 1000, height: 700 };

type LimitCall = { contentsId: number; minimum: number; maximum: number };

const limitCalls: LimitCall[] = [];
const cases: string[] = [];
let currentPhase = "entry";
let browser: BrowserHost | undefined;
let server: Server | undefined;

app.on("web-contents-created", (_event, contents) => {
  const setLimits = contents.setVisualZoomLevelLimits.bind(contents);
  contents.setVisualZoomLevelLimits = (minimum: number, maximum: number) => {
    limitCalls.push({ contentsId: contents.id, minimum, maximum });
    return setLimits(minimum, maximum);
  };
});

void main().catch((error) => {
  process.stderr.write(`${redactText(String(error))}\n`);
  app.exit(1);
});

async function main(): Promise<void> {
  app.setPath("userData", join(fixtureRoot, "profile"));
  app.setPath("sessionData", join(fixtureRoot, "session"));
  if (process.platform === "darwin") app.setActivationPolicy("accessory");
  app.on("window-all-closed", () => {});
  const observed: { hiddenCalls?: LimitCall[]; shownCalls?: LimitCall[]; agentOnShownCalls?: LimitCall[] } = {};
  try {
    phase("server");
    server = createServer((_request, response) => {
      response.writeHead(200, { "content-type": "text/html" });
      response.end("<!doctype html><title>Pinch fixture</title><button>Save</button><a href='#next'>Next</a>");
    });
    const port = await listen(server);
    await app.whenReady();
    const window = new BrowserWindow({ show: false, width: 1200, height: 800 });
    browser = new BrowserHost(window, join(fixtureRoot, "downloads"), join(fixtureRoot, "tabs.json"));
    const host = browser;
    let call = 0;
    const tool = async (name: string, args: unknown) => {
      call += 1;
      const result = await runCauseEffect(
        host.handleDynamicTool({
          threadId: "pinch-thread",
          turnId: "pinch-turn",
          callId: `call-${call}`,
          ownerAgentId: "pinch-agent",
          namespace: "openbot_browser",
          tool: name,
          arguments: args,
        }),
      );
      const item = result.contentItems.find((candidate) => candidate.type === "inputText");
      assert(result.success !== false, `${name} failed: ${item?.type === "inputText" ? item.text.slice(0, 200) : ""}`);
      return item?.type === "inputText" ? parseBrowserToolText(item.text) : null;
    };
    const controlEnded = async () => {
      while (host.getControlState().sessions.length > 0) await new Promise((resolve) => setTimeout(resolve, 50));
    };

    phase("hidden-agent-tab");
    const opened = await tool("open", { url: `http://127.0.0.1:${port}/` });
    const tabId = isRecord(opened) ? String(isRecord(opened.tab) ? opened.tab.id : opened.tabId) : "";
    assert(tabId, "The open result has no tab id.");
    const contents = webContents.getAllWebContents().find((candidate) => candidate.getURL().endsWith(`:${port}/`));
    assert(contents, "The tab contents are missing.");
    await settled(contents);
    const callsFor = (from: number) => limitCalls.slice(from).filter((entry) => entry.contentsId === contents.id);
    const lastFor = () => limitCalls.filter((entry) => entry.contentsId === contents.id).at(-1);
    assert.equal(lastFor()?.maximum, 1, "A hidden agent tab allows pinch zoom.");
    const beforeHidden = limitCalls.length;
    await controlEnded();
    const snapshot = await tool("snapshot", { tabId, full: true });
    await controlEnded();
    await tool("snapshot", { tabId });
    await controlEnded();
    const ref =
      isRecord(snapshot) && Array.isArray(snapshot.elements)
        ? snapshot.elements.find((element) => isRecord(element) && element.name === "Save")
        : undefined;
    assert(isRecord(ref) && isRecord(snapshot), "The snapshot has no Save button.");
    await tool("click", { tabId, target: { kind: "ref", ref: ref.ref, revision: snapshot.revision } });
    await controlEnded();
    observed.hiddenCalls = callsFor(beforeHidden);
    assert.deepEqual(observed.hiddenCalls, [], "Agent calls on a hidden tab changed its pinch zoom limits.");
    recordCases("hidden-agent-tab-keeps-its-limits-during-calls");

    phase("shown-tab");
    const beforeShown = limitCalls.length;
    await runCauseEffect(host.activate(tabId));
    await runCauseEffect(host.setVisible({ visible: true, bounds: VIEW_BOUNDS, target: "main" }));
    observed.shownCalls = callsFor(beforeShown);
    assert.equal(lastFor()?.maximum, 5, "A shown tab that no agent drives does not allow pinch zoom.");
    recordCases("shown-tab-allows-pinch-zoom");

    phase("agent-call-on-shown-tab");
    const beforeAgent = limitCalls.length;
    await tool("snapshot", { tabId });
    await controlEnded();
    observed.agentOnShownCalls = callsFor(beforeAgent);
    assert(
      observed.agentOnShownCalls.some((entry) => entry.maximum === 1),
      "An agent call on a shown tab did not block pinch zoom.",
    );
    assert.equal(lastFor()?.maximum, 5, "A shown tab stays blocked after the agent call.");
    recordCases("agent-call-blocks-shown-tab-then-allows");

    phase("hidden-again");
    await runCauseEffect(host.setVisible({ visible: false, target: "main" }));
    assert.equal(lastFor()?.maximum, 1, "A hidden tab allows pinch zoom.");
    recordCases("hidden-tab-blocks-pinch-zoom");

    const report = {
      status: "passed",
      runId,
      sourceSha: argument("source-sha"),
      harnessRuntime: argument("harness-runtime"),
      bunVersion: argument("bun-version"),
      electron: process.versions.electron,
      platform: process.platform,
      cases,
      observed,
      scope:
        "Owned hidden native process and temporary profile. A loopback fixture page opened by an agent tool, then shown and hidden with BrowserHost.setVisible. setVisualZoomLevelLimits calls are recorded per web contents. No network and no provider calls.",
    };
    await mkdir(dirname(reportPath), { recursive: true });
    await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  } catch (error) {
    await mkdir(dirname(reportPath), { recursive: true });
    await writeFile(
      reportPath,
      `${JSON.stringify({ status: "failed", runId, sourceSha: argument("source-sha"), phase: currentPhase, cases, observed, reason: redactText(String(error)) }, null, 2)}\n`,
    );
    process.exitCode = 1;
  } finally {
    phase("native-cleanup");
    if (browser) await runCauseEffect(browser.destroy());
    for (const window of BrowserWindow.getAllWindows()) window.destroy();
    if (server) {
      const open = server;
      await new Promise<void>((resolve) => open.close(() => resolve()));
    }
    app.exit(Number(process.exitCode ?? 0));
  }
}

async function settled(contents: WebContents): Promise<void> {
  while (contents.isLoading()) await new Promise((resolve) => setTimeout(resolve, 50));
  await new Promise((resolve) => setTimeout(resolve, 300));
}

function phase(name: string): void {
  currentPhase = name;
  process.stderr.write(`[pinch-zoom-tabs] ${name}\n`);
}

function recordCases(...names: string[]): void {
  cases.push(...names);
}

function listen(target: Server): Promise<number> {
  return new Promise((resolve, reject) => {
    target.once("error", reject);
    target.listen(0, "127.0.0.1", () => {
      const address = target.address();
      if (address === null || typeof address === "string") reject(new Error("The fixture server has no port."));
      else resolve(address.port);
    });
  });
}
