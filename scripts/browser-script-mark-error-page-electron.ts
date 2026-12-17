import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { dirname, join } from "node:path";
import { redactText } from "@openbot/logging";
import { app, BrowserWindow, session, webContents } from "electron";
import { type AgentScriptTab, BrowserHost } from "../src/backend/browser-host";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { DynamicToolCallParams } from "../src/backend/protocol";
import { waitForPresentedFrame } from "./browser-smoke-frames";

const argument = (name: string) => {
  const value = process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
};
const fixtureRoot = argument("fixture-root");
const reportPath = argument("report-path");
const runId = argument("run-id");

const SHARED_PARTITION = "persist:openbot-browser";
const SITE = "https://login.openbot.test";
const SCRIPT_AGENT = { agentId: "script-agent", threadId: "script-thread" };
const SIGN_IN_AGENT = { agentId: "sign-in-agent", threadId: "sign-in-thread" };

const cases: string[] = [];
interface FillCheck {
  agentScriptedOrigin: boolean;
  agentScriptTabs: AgentScriptTab[];
}
const observed: {
  beforeScript?: FillCheck;
  afterScript?: FillCheck;
  failedLoad?: { failure: string; url: string | undefined };
  afterFailedLoad?: FillCheck;
  afterSignInReload?: FillCheck;
  afterSecondScript?: FillCheck;
} = {};
let browser: BrowserHost | undefined;
let window: BrowserWindow | undefined;
let currentPhase = "entry";
let callSequence = 0;

void main().catch((error) => {
  process.stderr.write(`${redactText(String(error))}\n`);
  app.exit(1);
});

function params(
  owner: { agentId: string; threadId: string },
  tool: string,
  args: DynamicToolCallParams["arguments"],
): DynamicToolCallParams {
  return {
    namespace: "openbot_browser",
    tool,
    arguments: args,
    ownerAgentId: owner.agentId,
    threadId: owner.threadId,
    turnId: `${owner.threadId}-turn`,
    callId: `script-mark-${++callSequence}`,
  };
}

async function closedPortAddress(): Promise<string> {
  const server = createServer();
  const port = await new Promise<number>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (address && typeof address === "object") resolve(address.port);
      else reject(new Error("No fixture port."));
    });
  });
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return `http://127.0.0.1:${port}/`;
}

async function main(): Promise<void> {
  app.setPath("userData", join(fixtureRoot, "profile"));
  app.setPath("sessionData", join(fixtureRoot, "session"));
  if (process.platform === "darwin") app.setActivationPolicy("accessory");
  try {
    const unreachable = await closedPortAddress();
    await app.whenReady();
    phase("electron-ready");
    window = new BrowserWindow({
      width: 1024,
      height: 768,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
    await window.loadURL("about:blank");
    browser = new BrowserHost(window, join(fixtureRoot, "downloads"), join(fixtureRoot, "tabs.json"));
    const host = browser;
    await runCauseEffect(host.setVisible({ visible: true, bounds: { x: 0, y: 0, width: 1024, height: 768 } }));

    phase("fixture-site");
    await session.fromPartition(SHARED_PARTITION, { cache: true }).protocol.handle("https", (request) => {
      const url = new URL(request.url);
      if (url.origin !== SITE) return new Response("Not found", { status: 404 });
      return new Response(
        url.pathname === "/login"
          ? `<!doctype html><form><label>Password<input id="password" type="password" autocomplete="current-password"></label><button id="submit">Sign in</button></form>`
          : "<!doctype html><p>Home</p>",
        { headers: { "Content-Type": "text/html" } },
      );
    });

    const open = async (owner: typeof SCRIPT_AGENT, path: string) => {
      const tab = await runCauseEffect(host.open(`${SITE}${path}`, owner.threadId, owner.agentId));
      const contents = webContents.getAllWebContents().find((entry) => entry.getURL() === tab.url);
      assert(contents, `Missing the fixture page ${path}.`);
      await waitForPresentedFrame(contents);
      return tab;
    };
    const signInTab = await open(SIGN_IN_AGENT, "/login");
    const scriptTab = await open(SCRIPT_AGENT, "/home");

    const prepareSignIn = async () => {
      const prepared = await runCauseEffect(
        host.prepareSecret(
          params(SIGN_IN_AGENT, "submit_secret", {
            tabId: signInTab.id,
            method: "password",
            targets: [{ kind: "css", selector: "#password" }],
            submission: "click",
            submitTarget: { kind: "css", selector: "#submit" },
          }),
        ),
      );
      const result: FillCheck = {
        agentScriptedOrigin: prepared.agentScriptedOrigin,
        agentScriptTabs: prepared.agentScriptTabs,
      };
      prepared.cancel();
      return result;
    };

    phase("no-script");
    const clean = await prepareSignIn();
    observed.beforeScript = clean;
    assert.equal(clean.agentScriptedOrigin, false, "The sign-in page was marked before any agent script ran.");
    recordCase("sign-in-fills-before-any-agent-script");

    phase("script-runs");
    await runCauseEffect(
      host.handleDynamicTool(params(SCRIPT_AGENT, "evaluate", { tabId: scriptTab.id, expression: "document.title" })),
    );
    const blocked = await prepareSignIn();
    observed.afterScript = blocked;
    assert.equal(
      blocked.agentScriptedOrigin,
      true,
      "An agent script in another tab of the site did not block the fill.",
    );
    assert.deepEqual(
      blocked.agentScriptTabs,
      [{ tabId: null, ownerAgentId: SCRIPT_AGENT.agentId }],
      "The block did not name the tab of the agent that ran the script.",
    );
    recordCase("script-in-another-agent-tab-blocks-and-names-it");

    phase("script-tab-load-fails");
    const failure = await runCauseEffect(host.loadUrl(scriptTab.id, unreachable)).then(
      () => "loaded",
      (error: unknown) => String(error),
    );
    const failedTab = host.listTabs().find((tab) => tab.id === scriptTab.id);
    observed.failedLoad = { failure: redactText(failure), url: failedTab?.url };
    assert.notEqual(failure, "loaded", "The load of a closed port did not fail.");
    assert.equal(failedTab?.url, unreachable, "The script tab does not show the failed address.");
    const left = await prepareSignIn();
    observed.afterFailedLoad = left;
    assert.deepEqual(left.agentScriptTabs, [], "The fill still names the tab that left the site.");
    await runCauseEffect(
      host.handleDynamicTool(params(SIGN_IN_AGENT, "navigate", { tabId: signInTab.id, direction: "reload" })),
    );
    const released = await prepareSignIn();
    observed.afterSignInReload = released;
    assert.equal(
      released.agentScriptedOrigin,
      false,
      "A tab that shows an error page of another address still blocks the fill on the site it left.",
    );
    recordCase("error-page-in-script-tab-releases-the-site");

    phase("script-again");
    await runCauseEffect(host.loadUrl(scriptTab.id, `${SITE}/home`));
    await runCauseEffect(
      host.handleDynamicTool(params(SCRIPT_AGENT, "evaluate", { tabId: scriptTab.id, expression: "document.title" })),
    );
    const blockedAgain = await prepareSignIn();
    observed.afterSecondScript = blockedAgain;
    assert.equal(
      blockedAgain.agentScriptedOrigin,
      true,
      "A new agent script on the site did not block the fill again.",
    );
    recordCase("new-script-after-return-blocks-again");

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
        "Owned native process and temporary profile. Two agents share the browser profile. A session protocol handler serves the fixture site; a closed loopback port gives the failed load. BrowserHost open, evaluate, loadUrl and prepareSecret. No network and no provider calls.",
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
    if (browser) await runCauseEffect(browser.destroy());
    if (window && !window.isDestroyed()) window.destroy();
    app.exit(Number(process.exitCode ?? 0));
  }
}

function phase(name: string): void {
  currentPhase = name;
}

function recordCase(name: string): void {
  cases.push(name);
}
