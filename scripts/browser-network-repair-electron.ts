import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer, type Server, type ServerResponse } from "node:http";
import { dirname, join } from "node:path";
import { redactText } from "@openbot/logging";
import { app, BrowserWindow } from "electron";
import { BrowserHost } from "../src/backend/browser-host";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { DynamicToolResult } from "../src/backend/protocol";
import { repairStalledNetworkService } from "../src/main/network-service-repair";

const argument = (name: string) => {
  const value = process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
};
const fixtureRoot = argument("fixture-root");
const reportPath = argument("report-path");
const runId = argument("run-id");

const NETWORK_SERVICE = "network.mojom.NetworkService";
const PAGE_TITLE = "Network repair fixture";
const LATE_OPEN_DELAY_MS = 25_000;

const cases: string[] = [];
const observed: Record<string, string | number> = {};
const heldResponses = new Set<ServerResponse>();
const site = createServer((request, response) => {
  if (request.url?.startsWith("/never")) {
    heldResponses.add(response);
    return;
  }
  response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  response.end(`<!doctype html><title>${PAGE_TITLE}</title><p>Page ${request.url}</p>`);
});

let browser: BrowserHost | undefined;
let window: BrowserWindow | undefined;
let stoppedPid: number | undefined;
let currentPhase = "entry";
let sequence = 0;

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
    assert(
      process.platform !== "win32",
      "This fixture stops the network service with SIGSTOP; run it on Linux or macOS.",
    );
    const origin = `http://127.0.0.1:${await listen(site)}`;
    await app.whenReady();
    phase("electron-ready");
    window = new BrowserWindow({
      show: false,
      width: 1024,
      height: 768,
      focusable: false,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
    browser = new BrowserHost(window, join(fixtureRoot, "downloads"), join(fixtureRoot, "tabs.json"), {
      repairNetworkService: repairStalledNetworkService,
    });
    const host = browser;
    const agentOpen = (url: string) =>
      runCauseEffect(
        host.handleDynamicTool({
          namespace: "openbot_browser",
          tool: "open",
          arguments: { url },
          ownerAgentId: "fixture-agent",
          threadId: "fixture-thread",
          turnId: "fixture-turn",
          callId: `open-${++sequence}`,
        }),
      ).then(
        (result) => ({ success: result.success, text: resultText(result) }),
        (error: unknown) => ({ success: false, text: error instanceof Error ? error.message : String(error) }),
      );

    phase("healthy-open");
    const first = await agentOpen(`${origin}/first`);
    assert(first.success, `A healthy open failed: ${first.text}`);
    const firstPid = networkServicePid();
    observed.firstNetworkServicePid = firstPid;
    recordCases("healthy-open-works");

    phase("slow-site-keeps-service");
    const slow = await agentOpen(`${origin}/never`);
    observed.slowSite = slow.text;
    assert(!slow.success, "A site that never answers did not fail.");
    assert.match(slow.text, /Navigation timed out/u, `A site that never answers gave another error: ${slow.text}`);
    assert.equal(networkServicePid(), firstPid, "A slow site restarted the network service.");
    recordCases("slow-site-keeps-timeout-error-and-network-service");

    phase("stalled-service-repairs");
    stoppedPid = firstPid;
    process.kill(firstPid, "SIGSTOP");
    const repairing = agentOpen(`${origin}/after-stall`);
    await new Promise((resolve) => setTimeout(resolve, LATE_OPEN_DELAY_MS));
    const lateOpen = agentOpen(`${origin}/late-during-stall`);
    const [repaired, late] = await Promise.all([repairing, lateOpen]);
    observed.afterStall = repaired.text.slice(0, 400);
    observed.lateDuringStall = late.text.slice(0, 400);
    assert(repaired.success, `An open with a stopped network service failed: ${repaired.text}`);
    assert(repaired.text.includes(PAGE_TITLE), "The repaired open did not read the fixture page.");
    assert(late.success, `A second open that started during the stall failed: ${late.text}`);
    assert(late.text.includes(PAGE_TITLE), "The second open did not read the fixture page.");
    const secondPid = networkServicePid();
    observed.secondNetworkServicePid = secondPid;
    assert.notEqual(secondPid, firstPid, "The stopped network service was not replaced.");
    assert(!processAlive(firstPid), "The stopped network service is still alive.");
    stoppedPid = undefined;
    recordCases("stopped-network-service-is-replaced-and-open-succeeds", "open-that-started-during-the-stall-succeeds");

    phase("later-open");
    const later = await agentOpen(`${origin}/later`);
    assert(later.success, `An open after the repair failed: ${later.text}`);
    assert.equal(networkServicePid(), secondPid, "A healthy open after the repair restarted the service again.");
    recordCases("open-after-repair-uses-new-service");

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
        "Owned hidden native process and temporary profile. A loopback HTTP server serves fixture pages and holds /never without an answer. SIGSTOP on the Chromium network service utility process stands in for a suspended process. BrowserHost agent open tool with the main-process repair. No network and no provider calls.",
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
    if (stoppedPid !== undefined && processAlive(stoppedPid)) process.kill(stoppedPid, "SIGCONT");
    for (const response of heldResponses) response.destroy();
    if (browser) await runCauseEffect(browser.destroy());
    if (window && !window.isDestroyed()) window.destroy();
    site.closeAllConnections();
    await new Promise<void>((resolve) => site.close(() => resolve()));
    app.exit(Number(process.exitCode ?? 0));
  }
}

function networkServicePid(): number {
  const service = app
    .getAppMetrics()
    .find((metric) => metric.type === "Utility" && metric.serviceName === NETWORK_SERVICE);
  assert(service, "The network service process is missing.");
  return service.pid;
}

function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function resultText(result: DynamicToolResult): string {
  return result.contentItems.map((item) => (item.type === "inputText" ? item.text : "")).join("\n");
}

function listen(server: Server): Promise<number> {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (address === null || typeof address === "string") reject(new Error("The fixture server has no port."));
      else resolve(address.port);
    });
  });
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
