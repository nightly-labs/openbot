import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { redactText } from "@openbot/logging";
import { app, BrowserWindow } from "electron";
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

const CLOSE_MS = 1_500;
const KEPT_WINDOW_MS = CLOSE_MS * 3;
const STATE_DEADLINE_MS = 20_000;
const VIEW_BOUNDS = { x: 0, y: 0, width: 800, height: 600 };
const AGENT_ID = "fixture-agent";
const THREAD_ID = "fixture-thread";
const ROOM_THREAD_ID = "fixture-room-thread";
const OTHER_THREAD_ID = "fixture-other-thread";
const OWNERS = [{ id: AGENT_ID, threadId: THREAD_ID }];

const PAGE = `<!doctype html><meta charset="utf-8"><title>idle close</title>
<main><label>Draft <input id="draft" type="text"></label></main>`;
const LAUNCH_PAGE = `<!doctype html><meta charset="utf-8"><title>launcher</title>
<main><a id="popup" href="/popup-draft" target="_blank" rel="opener">Open popup</a></main>`;

const openedSchema = z.object({ tabId: z.string().min(1) });

const cases: string[] = [];
const measurements: Record<string, number> = {};
const server = createServer((request, response) => {
  response.setHeader("Content-Type", "text/html; charset=utf-8");
  response.end(request.url?.startsWith("/launch") ? LAUNCH_PAGE : PAGE);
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
      width: 1024,
      height: 768,
      focusable: false,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
    const statePath = join(fixtureRoot, "tabs.json");
    const running = new Set<string>([THREAD_ID]);
    const agentChat = () => ({ agentId: AGENT_ID, sideThread: null });
    const idleOptions = {
      agentChat,
      runningThreadIds: () => running,
      tabSleep: { sweepMs: 100, awakeGraceMs: 10 * 60_000, freezeMs: 10 * 60_000, closeMs: CLOSE_MS },
    };
    browser = new BrowserHost(window, join(fixtureRoot, "downloads"), statePath, idleOptions);
    const host = browser;

    phase("running-chat-keeps-tab");
    const idleTab = await agentOpen(host, THREAD_ID, `${origin}/idle`);
    await stayOpen(host, idleTab, "A tab of a running chat closed.");
    recordCases("running-chat-keeps-idle-tab");

    phase("idle-tab-closes");
    const personTab = await runCauseEffect(host.open(`${origin}/person`, THREAD_ID, AGENT_ID));
    const draftTab = await agentOpen(host, THREAD_ID, `${origin}/draft`);
    const keptTab = await agentOpen(host, THREAD_ID, `${origin}/kept`, true);
    const typed = await call(host, THREAD_ID, "type", {
      tabId: draftTab,
      target: { kind: "css", selector: "#draft" },
      text: "Unsent note",
    });
    assert(typed.success, `The fixture could not type into the draft tab: ${text(typed)}`);
    const idleSince = Date.now();
    running.delete(THREAD_ID);
    await waitForClosed(host, idleTab, "An idle tab of an idle chat stayed open.");
    measurements.idleCloseObservedMs = Date.now() - idleSince;
    recordCases("idle-agent-tab-closes");
    const closedAnswer = await call(host, THREAD_ID, "snapshot", { tabId: idleTab, image: "never" });
    assert(!closedAnswer.success, "A tool call on a closed tab succeeded.");
    assert.match(text(closedAnswer), /no one used it for some time/u, "The agent got no reason for the closed tab.");
    recordCases("agent-learns-why-tab-closed");
    await stayOpen(host, personTab.id, "A tab that the person opened closed.");
    recordCases("person-opened-tab-stays");
    assert(isOpen(host, draftTab), "A tab with typed text closed.");
    recordCases("tab-with-typed-text-stays");
    assert(isOpen(host, keptTab), "A tab that the agent opened with keep closed.");
    recordCases("kept-agent-tab-stays");

    phase("shown-tab-stays");
    running.add(THREAD_ID);
    const shownTab = await agentOpen(host, THREAD_ID, `${origin}/shown`);
    await runCauseEffect(host.activate(shownTab));
    await runCauseEffect(host.setVisible({ visible: true, bounds: VIEW_BOUNDS }));
    running.delete(THREAD_ID);
    await stayOpen(host, shownTab, "The tab that the person looks at closed.");
    recordCases("shown-selected-tab-stays");
    await runCauseEffect(host.setVisible({ visible: false }));
    await waitForClosed(host, shownTab, "A tab stayed open after the person stopped looking at it.");
    recordCases("tab-closes-after-person-stops-looking");

    phase("same-agent-running-chat-keeps-tab");
    running.add(THREAD_ID);
    const sharedAgentTab = await agentOpen(host, THREAD_ID, `${origin}/shared-agent`);
    running.add(OTHER_THREAD_ID);
    running.delete(THREAD_ID);
    await stayOpen(host, sharedAgentTab, "A tab closed while another chat of its agent ran.");
    recordCases("running-chat-of-same-agent-keeps-tab");
    running.delete(OTHER_THREAD_ID);
    await waitForClosed(host, sharedAgentTab, "A tab stayed open after the chats of its agent stopped.");
    recordCases("tab-closes-after-agent-chats-stop");

    phase("popup-typed-text-keeps-opener");
    running.add(THREAD_ID);
    const launcherTab = await agentOpen(host, THREAD_ID, `${origin}/launch`);
    const clicked = await call(host, THREAD_ID, "click", {
      tabId: launcherTab,
      target: { kind: "css", selector: "#popup" },
    });
    assert(clicked.success, `The fixture could not open the popup: ${text(clicked)}`);
    const popupTab = await waitForPopup(host, launcherTab);
    const popupTyped = await call(host, THREAD_ID, "type", {
      tabId: popupTab,
      target: { kind: "css", selector: "#draft" },
      text: "Unsent popup note",
    });
    assert(popupTyped.success, `The fixture could not type into the popup: ${text(popupTyped)}`);
    await runCauseEffect(host.setVisible({ visible: false }));
    running.delete(THREAD_ID);
    await stayOpen(host, launcherTab, "A tab closed while its popup held typed text.");
    assert(isOpen(host, popupTab), "A popup with typed text closed.");
    recordCases("popup-with-typed-text-keeps-opener");

    phase("restore-keeps-person-tab");
    await runCauseEffect(host.destroy());
    browser = undefined;
    const restored = new BrowserHost(window, join(fixtureRoot, "downloads"), statePath, idleOptions);
    browser = restored;
    await runCauseEffect(restored.restore(OWNERS));
    assert(isOpen(restored, personTab.id), "The tab that the person opened was not restored.");
    await stayOpen(restored, personTab.id, "A restored tab that the person opened closed.");
    recordCases("restored-person-tab-stays");
    assert(isOpen(restored, keptTab), "The tab that the agent kept was not restored.");
    await stayOpen(restored, keptTab, "A restored tab that the agent kept closed.");
    recordCases("restored-kept-tab-stays");
    await runCauseEffect(restored.destroy());
    browser = undefined;

    phase("tab-limit-makes-room");
    running.add(ROOM_THREAD_ID);
    const limited = new BrowserHost(window, join(fixtureRoot, "downloads"), join(fixtureRoot, "room-tabs.json"), {
      agentChat,
      runningThreadIds: () => running,
      tabLimit: () => 2,
      tabSleep: { sweepMs: 100, awakeGraceMs: 10 * 60_000, freezeMs: 10 * 60_000, closeMs: 10 * 60_000, roomMs: 0 },
    });
    browser = limited;
    const first = await agentOpen(limited, ROOM_THREAD_ID, `${origin}/first`);
    const second = await agentOpen(limited, ROOM_THREAD_ID, `${origin}/second`);
    await call(limited, ROOM_THREAD_ID, "snapshot", { tabId: second, image: "never" });
    const third = await agentOpen(limited, ROOM_THREAD_ID, `${origin}/third`);
    assert(!isOpen(limited, first), "The least recently used tab stayed open at the tab limit.");
    assert(isOpen(limited, second) && isOpen(limited, third), "A recently used tab closed at the tab limit.");
    recordCases("tab-limit-closes-least-recent-tab", "tab-limit-opens-new-tab");
    const roomAnswer = await call(limited, ROOM_THREAD_ID, "snapshot", { tabId: first, image: "never" });
    assert.match(text(roomAnswer), /make room for a new tab/u, "The agent got no reason for the tab-limit close.");
    recordCases("agent-learns-tab-limit-close");
    const badOpen = await call(limited, ROOM_THREAD_ID, "open", { url: "ftp://example.invalid/file" });
    assert(!badOpen.success, "The fixture opened a tab with a URL that the browser refuses.");
    assert(isOpen(limited, second) && isOpen(limited, third), "A failed open closed a tab at the tab limit.");
    recordCases("failed-open-at-limit-keeps-tabs");
    await assert.rejects(
      runCauseEffect(limited.open(`${origin}/person-at-limit`, ROOM_THREAD_ID, AGENT_ID)),
      "A tab that the person opened at the limit closed a tab of a running chat.",
    );
    assert(isOpen(limited, second) && isOpen(limited, third), "A person's open closed a tab of a running chat.");
    recordCases("person-open-at-limit-keeps-running-chat-tabs");
    for (const tabId of [second, third]) {
      const draft = await call(limited, ROOM_THREAD_ID, "type", {
        tabId,
        target: { kind: "css", selector: "#draft" },
        text: "Keep me",
      });
      assert(draft.success, `The fixture could not type into a tab: ${text(draft)}`);
    }
    const refused = await call(limited, ROOM_THREAD_ID, "open", { url: `${origin}/fourth` });
    assert(!refused.success, "The tab limit closed a tab with typed text.");
    assert(isOpen(limited, second) && isOpen(limited, third), "A tab with typed text closed at the tab limit.");
    recordCases("tab-limit-keeps-tabs-with-typed-text");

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
        "Owned hidden native process, temporary profile, and a loopback page. BrowserHost idle tab close with a short delay, the running chat check, tabs that the person opened, tabs that the agent kept, typed text, the shown tab, restore, and the tab limit. No provider calls.",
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
    await new Promise<void>((resolve) => server.close(() => resolve()));
    app.exit(Number(process.exitCode ?? 0));
  }
}

function params(threadId: string, tool: string, args: DynamicToolCallParams["arguments"]): DynamicToolCallParams {
  return {
    namespace: "openbot_browser",
    tool,
    arguments: args,
    ownerAgentId: AGENT_ID,
    threadId,
    turnId: "fixture-turn",
    callId: `idle-close-${++sequence}`,
  };
}

function call(
  host: BrowserHost,
  threadId: string,
  tool: string,
  args: DynamicToolCallParams["arguments"],
): Promise<DynamicToolResult> {
  return runCauseEffect(host.handleDynamicTool(params(threadId, tool, args)));
}

async function agentOpen(host: BrowserHost, threadId: string, url: string, keep = false): Promise<string> {
  const result = await call(host, threadId, "open", keep ? { url, keep } : { url });
  assert(result.success, `The agent could not open ${url}: ${text(result)}`);
  return openedSchema.parse(parseBrowserToolText(text(result))).tabId;
}

function isOpen(host: BrowserHost, tabId: string): boolean {
  return host.listTabs().some((tab) => tab.id === tabId);
}

async function waitForPopup(host: BrowserHost, openerTabId: string): Promise<string> {
  const deadline = Date.now() + STATE_DEADLINE_MS;
  for (;;) {
    const popup = host.listTabs().find((tab) => tab.openerTabId === openerTabId);
    if (popup) return popup.id;
    if (Date.now() >= deadline) throw new Error("The popup tab did not open.");
    await tabsChanged(host, Math.min(deadline, Date.now() + 250));
  }
}

function tabsChanged(host: BrowserHost, untilMs: number): Promise<void> {
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      stop();
      resolve();
    };
    const timer = setTimeout(finish, Math.max(0, untilMs - Date.now()));
    const stop = host.onChanged(finish);
  });
}

async function waitForClosed(host: BrowserHost, tabId: string, message: string): Promise<void> {
  const deadline = Date.now() + STATE_DEADLINE_MS;
  while (isOpen(host, tabId)) {
    if (Date.now() >= deadline) throw new Error(message);
    await tabsChanged(host, Math.min(deadline, Date.now() + 250));
  }
}

async function stayOpen(host: BrowserHost, tabId: string, message: string): Promise<void> {
  const until = Date.now() + KEPT_WINDOW_MS;
  while (Date.now() < until) {
    assert(isOpen(host, tabId), message);
    await tabsChanged(host, Math.min(until, Date.now() + 250));
  }
  assert(isOpen(host, tabId), message);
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
