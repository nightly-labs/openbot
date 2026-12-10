import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { dirname, join } from "node:path";
import type { BrowserTarget } from "@openbot/contracts/ipc";
import { redactText } from "@openbot/logging";
import { Effect } from "effect";
import { app, BrowserWindow, type WebContents, webContents } from "electron";
import {
  ACTIONABLE_ROLES,
  fullTreeFrameMatches,
  type SemanticMatch,
  semanticAxMatches,
} from "../src/backend/browser-cdp-snapshot";
import { frameIds, isRecord, type SendCommand } from "../src/backend/browser-cdp-values";
import { browserFailure } from "../src/backend/browser-effects";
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

const FILLER_ELEMENTS = 6_000;
const LARGE_PAGE_TURNS = 5_000;
const ROLE_CLICK_TIMEOUT_MS = 30_000;
const KEEP_CHECK_DELAY_MS = 3_000;
const MATCH_LIMIT = 5;

type SemanticTarget = Extract<BrowserTarget, { kind: "role" | "text" }>;

const PARITY_TARGETS: Array<{ name: string; target: SemanticTarget; allowNonActionableRole?: boolean }> = [
  { name: "text-content", target: { kind: "role", role: "button", name: "Save", exact: true } },
  { name: "aria-label", target: { kind: "role", role: "button", name: "Close dialog" } },
  { name: "child-image-alt", target: { kind: "role", role: "button", name: "Print report" } },
  { name: "aria-labelledby", target: { kind: "role", role: "button", name: "Archive item" } },
  { name: "label-for", target: { kind: "role", role: "textbox", name: "Email address" } },
  { name: "wrapping-label", target: { kind: "role", role: "textbox", name: "Phone" } },
  { name: "default-submit-label", target: { kind: "role", role: "button", name: "Submit" } },
  { name: "default-reset-label", target: { kind: "role", role: "button", name: "Reset" } },
  { name: "input-value", target: { kind: "role", role: "button", name: "Send now" } },
  { name: "placeholder", target: { kind: "role", role: "searchbox", name: "Search docs" } },
  { name: "checkbox", target: { kind: "role", role: "checkbox", name: "Accept terms" } },
  { name: "select", target: { kind: "role", role: "combobox", name: "Country" } },
  { name: "role-attribute", target: { kind: "role", role: "button", name: "Custom action" } },
  { name: "role-only-tab", target: { kind: "role", role: "tab", name: "Overview" } },
  { name: "link", target: { kind: "role", role: "link", name: "Read more" } },
  { name: "every-link", target: { kind: "role", role: "link" } },
  { name: "every-button", target: { kind: "role", role: "button" } },
  { name: "display-none", target: { kind: "role", role: "button", name: "Hidden save" } },
  { name: "aria-hidden", target: { kind: "role", role: "button", name: "Aria hidden save" } },
  { name: "contenteditable", target: { kind: "role", role: "textbox", name: "Notes" } },
  { name: "textarea", target: { kind: "role", role: "textbox", name: "Message" } },
  { name: "title", target: { kind: "role", role: "button", name: "Refresh data" } },
  { name: "open-shadow-root", target: { kind: "role", role: "button", name: "Shadow buy" } },
  { name: "slotted-child", target: { kind: "role", role: "button", name: "Slotted ok" } },
  { name: "nested-aria-label", target: { kind: "role", role: "button", name: "Inner label" } },
  { name: "same-origin-frame", target: { kind: "role", role: "button", name: "Frame button" } },
  { name: "non-actionable-without-permission", target: { kind: "role", role: "heading", name: "Settings" } },
  {
    name: "heading-for-wait",
    target: { kind: "role", role: "heading", name: "Settings" },
    allowNonActionableRole: true,
  },
  {
    name: "unmapped-role-for-wait",
    target: { kind: "role", role: "paragraph" },
    allowNonActionableRole: true,
  },
  { name: "text-name", target: { kind: "text", text: "delete" } },
  { name: "text-description", target: { kind: "text", text: "Removes forever" } },
  { name: "text-many-matches", target: { kind: "text", text: "save" } },
  { name: "text-collapsed-spaces", target: { kind: "text", text: "multiple spaces" } },
  { name: "text-exact", target: { kind: "text", text: "Save", exact: true } },
  { name: "text-missing", target: { kind: "text", text: "nothing has this name" } },
];

const cases: string[] = [];
const observed: {
  parity?: Record<string, { fast: number[]; full: number[] }>;
  largePageTimings?: Record<string, number>;
  keepCheck?: string;
} = {};
let currentPhase = "entry";
let browser: BrowserHost | undefined;
let server: Server | undefined;
let crossSiteServer: Server | undefined;

void main().catch((error) => {
  process.stderr.write(`${redactText(String(error))}\n`);
  app.exit(1);
});

async function main(): Promise<void> {
  app.setPath("userData", join(fixtureRoot, "profile"));
  app.setPath("sessionData", join(fixtureRoot, "session"));
  if (process.platform === "darwin") app.setActivationPolicy("accessory");
  app.on("window-all-closed", () => {});
  try {
    phase("servers");
    crossSiteServer = createServer((_request, response) => {
      response.writeHead(200, { "content-type": "text/html" });
      response.end("<!doctype html><button>Save</button><button>Cross site button</button>");
    });
    const crossSitePort = await listen(crossSiteServer);
    const largePage = chatPage(LARGE_PAGE_TURNS);
    server = createServer((request, response) => {
      const path = new URL(request.url ?? "/", "http://fixture").pathname;
      response.writeHead(200, { "content-type": "text/html" });
      if (path === "/frame")
        response.end("<!doctype html><button>Frame button</button><button>Save frame copy</button>");
      else if (path === "/large") response.end(largePage);
      else response.end(parityPage(`http://localhost:${crossSitePort}/`));
    });
    const port = await listen(server);
    await app.whenReady();

    phase("parity");
    const parityWindow = new BrowserWindow({ show: false, width: 1280, height: 900 });
    await parityWindow.loadURL(`http://127.0.0.1:${port}/`);
    await waitForFrames(parityWindow.webContents);
    const send = debuggerSend(parityWindow.webContents);
    parityWindow.webContents.debugger.attach("1.3");
    const parity: Record<string, { fast: number[]; full: number[] }> = {};
    for (const { name, target, allowNonActionableRole = false } of PARITY_TARGETS) {
      const fast = await runCauseEffect(semanticAxMatches(send, {}, target, allowNonActionableRole));
      const full = await runCauseEffect(fullTreeMatches(send, target, allowNonActionableRole));
      parity[name] = { fast: fast.map((match) => match.backendNodeId), full: full.map((match) => match.backendNodeId) };
    }
    observed.parity = parity;
    for (const [name, { fast, full }] of Object.entries(parity)) {
      if (full.length >= MATCH_LIMIT)
        assert.equal(fast.length, MATCH_LIMIT, `${name}: the prefiltered scan stopped early.`);
      else
        assert.deepEqual([...fast].sort(), [...full].sort(), `${name}: prefiltered matches differ from the full tree.`);
    }
    assert(
      parity["every-button"]?.full.length === MATCH_LIMIT,
      "The every-button target did not reach the match limit.",
    );
    assert(parity["same-origin-frame"]?.full.length === 1, "The same-origin frame button was not found.");
    assert(parity["display-none"]?.full.length === 0, "A hidden button matched.");
    recordCases("prefiltered-matches-equal-full-tree");
    parityWindow.webContents.debugger.detach();
    parityWindow.destroy();

    phase("large-page");
    const toolWindow = new BrowserWindow({ show: false, width: 1280, height: 900 });
    browser = new BrowserHost(toolWindow, join(fixtureRoot, "downloads"), join(fixtureRoot, "tabs.json"));
    const host = browser;
    let call = 0;
    const tool = async (name: string, args: unknown) => {
      call += 1;
      const started = performance.now();
      const result = await runCauseEffect(
        host.handleDynamicTool({
          threadId: "semantic-targets",
          turnId: "semantic-targets-turn",
          callId: `call-${call}`,
          ownerAgentId: "semantic-agent",
          namespace: "openbot_browser",
          tool: name,
          arguments: args,
        }),
      );
      const item = result.contentItems.find((candidate) => candidate.type === "inputText");
      const text = item?.type === "inputText" ? item.text : "";
      return { ms: Math.round(performance.now() - started), success: result.success !== false, text };
    };
    const opened = await tool("open", { url: `http://127.0.0.1:${port}/large` });
    assert(opened.success, `The large page did not open: ${opened.text.slice(0, 200)}`);
    const openPayload = parseBrowserToolText(opened.text);
    const tabId = !isRecord(openPayload)
      ? ""
      : isRecord(openPayload.tab)
        ? String(openPayload.tab.id)
        : String(openPayload.tabId ?? "");
    assert(tabId, "The open result has no tab id.");
    const timings: Record<string, number> = { open: opened.ms };
    for (const step of ["snapshot1", "snapshot2"]) {
      const snapshot = await tool("snapshot", { tabId, full: true });
      assert(snapshot.success, `${step} failed: ${snapshot.text.slice(0, 200)}`);
      const payload = parseBrowserToolText(snapshot.text);
      assert(isRecord(payload) && Array.isArray(payload.elements), `${step} has no elements.`);
      assert.equal(payload.elements.length, 200, `${step} did not list the full element budget.`);
      assert.equal(payload.elementsNote, undefined, `${step} returned an incomplete element list.`);
      timings[step] = snapshot.ms;
    }
    recordCases("large-page-snapshots-list-all-elements");
    const contents = webContents.getAllWebContents().find((candidate) => candidate.getURL().endsWith("/large"));
    await new Promise((resolve) => setTimeout(resolve, KEEP_CHECK_DELAY_MS));
    if (contents) {
      assert(contents.debugger.isAttached(), "The tab debugger detached right after the snapshot.");
      recordCases("accessibility-session-kept-between-calls");
    } else observed.keepCheck = "tab contents not reachable";
    const roleClick = await tool("click", {
      tabId,
      target: { kind: "role", role: "button", name: "Send", exact: true },
      timeoutMs: ROLE_CLICK_TIMEOUT_MS,
    });
    assert(roleClick.success, `The role click on the large page failed: ${roleClick.text.slice(0, 200)}`);
    timings.roleClick = roleClick.ms;
    recordCases("large-page-role-click-succeeds");
    observed.largePageTimings = timings;
    await tool("close_tab", { tabId });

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
        "Owned hidden native process and temporary profile. Loopback fixture pages: a parity page with more than 5,000 elements, a same-origin frame and a cross-site frame, and a chat page with 5,000 turns. The prefiltered role and text matcher is compared with the full accessibility tree scan, and BrowserHost agent tools act on the large page. No network and no provider calls.",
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
    await Promise.all(
      [server, crossSiteServer].map((open) =>
        open ? new Promise<void>((resolve) => open.close(() => resolve())) : undefined,
      ),
    );
    app.exit(Number(process.exitCode ?? 0));
  }
}

function debuggerSend(contents: WebContents): SendCommand {
  return (method, params = {}, sessionId) =>
    Effect.tryPromise({
      try: () => contents.debugger.sendCommand(method, params, sessionId),
      catch: (cause) => browserFailure(cause instanceof Error ? cause : new Error(String(cause))),
    }).pipe(
      Effect.flatMap((result) =>
        isRecord(result)
          ? Effect.succeed(result)
          : Effect.fail(browserFailure(new Error(`${method} returned no object.`))),
      ),
    );
}

const fullTreeMatches = Effect.fn("SemanticTargets.fullTree")(function* (
  send: SendCommand,
  target: SemanticTarget,
  allowNonActionableRole: boolean,
) {
  const ids = frameIds(yield* send("Page.getFrameTree", {}));
  const matches: SemanticMatch[] = [];
  const seen = new Set<number>();
  if (target.kind === "role" && !allowNonActionableRole && !ACTIONABLE_ROLES.has(target.role.toLowerCase()))
    return matches;
  for (const frameId of ids) {
    for (const match of yield* fullTreeFrameMatches(
      send,
      {},
      frameId,
      frameId !== ids[0],
      target,
      allowNonActionableRole,
      5,
    )) {
      if (seen.has(match.backendNodeId)) continue;
      seen.add(match.backendNodeId);
      matches.push(match);
      if (matches.length >= MATCH_LIMIT) return matches;
    }
  }
  return matches;
});

async function waitForFrames(contents: WebContents): Promise<void> {
  for (;;) {
    const ready = await contents.executeJavaScript(
      "[...document.querySelectorAll('iframe')].every((frame) => { try { return frame.contentDocument?.readyState !== 'loading'; } catch { return true; } }) && customElements.get('shop-card') !== undefined",
    );
    if (ready) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

function parityPage(crossSiteUrl: string): string {
  const filler = Array.from({ length: FILLER_ELEMENTS }, (_, index) => `<div class="filler">Row ${index}</div>`).join(
    "",
  );
  return `<!doctype html><html><head><title>Semantic targets</title>
<style>.generated::before { content: "Generated"; }</style></head><body>
<h2>Settings</h2>
<p>A paragraph.</p>
<button>Save</button>
<button aria-label="Close dialog">X</button>
<button><img alt="Print report" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></button>
<button aria-labelledby="archive-label"></button><span id="archive-label">Archive item</span>
<label for="email">Email address</label><input id="email">
<label>Phone <input type="tel"></label>
<form><input type="submit"><input type="reset"><input type="submit" value="Send now"></form>
<input type="search" placeholder="Search docs">
<input type="checkbox" aria-label="Accept terms">
<select aria-label="Country"><option>Poland</option><option>Spain</option></select>
<div role="button" tabindex="0">Custom action</div>
<div role="tablist"><div role="tab">Overview</div></div>
<a href="#more">Read more</a><a>No address link</a><a href="#second">Second link</a>
<button style="display:none">Hidden save</button>
<button aria-hidden="true">Aria hidden save</button>
<div contenteditable="true" aria-label="Notes"></div>
<textarea aria-label="Message"></textarea>
<button aria-describedby="delete-help">Delete</button><span id="delete-help">Removes forever</span>
<button title="Refresh data">&#x27f3;</button>
<button>Multiple   spaces   here</button>
<button><span aria-label="Inner label"></span></button>
<button class="generated"></button>
<shop-card><button>Slotted ok</button></shop-card>
<iframe src="/frame"></iframe>
<iframe src="${crossSiteUrl}"></iframe>
${filler}
<script>
customElements.define('shop-card', class extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: 'open' }).innerHTML = '<div><button>Shadow buy</button><slot></slot></div>'; }
});
</script>
</body></html>`;
}

function chatPage(turns: number): string {
  const turn = (index: number) =>
    `<article><p>Message ${index}: Lorem ipsum <strong>dolor</strong> <a href="#a${index}">link ${index}</a>.</p><div><button aria-label="Copy">C</button><button aria-label="Good response">G</button><button aria-label="Bad response">B</button></div></article>`;
  return `<!doctype html><html><head><title>Long chat</title></head><body><nav><button>New chat</button></nav><main>${Array.from({ length: turns }, (_, index) => turn(index)).join("")}</main><form onsubmit="event.preventDefault()"><textarea aria-label="Message"></textarea><button type="submit">Send</button></form></body></html>`;
}

function phase(name: string): void {
  currentPhase = name;
  process.stderr.write(`[semantic-targets] ${name}\n`);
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
