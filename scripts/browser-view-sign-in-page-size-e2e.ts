import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve } from "node:path";
import {
  type BrowserViewViewport,
  TEAM_BROWSER_VIEW_CAPABILITY,
  TEAM_BROWSER_VIEW_VIEWPORT_CAPABILITY,
} from "@openbot/contracts/team-protocol/browser-view-v1";
import { Effect } from "effect";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { BrowserViewClient } from "../src/main/browser-view-client";
import { BrowserViewGateway } from "../src/main/browser-view-gateway";
import { parseLiveViewStart } from "../src/main/ipc/browser-inputs";

const OUT = resolve(import.meta.dirname, "../.openbot-build/browser-view-sign-in-page-size-e2e");
const SIGN_IN_PAGE = { width: 670, height: 503 };
const SERVER_ID = "joined-server";
const TOKEN = "member-token";

interface ViewRun {
  hostHasViewport: boolean;
  askedPageSize: BrowserViewViewport | null;
  hostPageSize: BrowserViewViewport | null;
}

interface Report {
  passed: boolean;
  signInPage?: ViewRun;
  fullBrowserView?: ViewRun;
  olderHost?: ViewRun;
  refusedPageSizes?: string[];
}

async function openView(options: { hostHasViewport: boolean; pageSize: BrowserViewViewport | null }): Promise<ViewRun> {
  let started: (size: BrowserViewViewport | null) => void = () => undefined;
  let ended: (reason: string) => void = () => undefined;
  const hostStarted = new Promise<BrowserViewViewport | null>((done, fail) => {
    started = done;
    ended = (reason) => fail(new Error(`The view ended before the host started it: ${reason}`));
  });
  const gateway = new BrowserViewGateway({
    authenticate: (token) => (token === TOKEN ? { id: "member" } : null),
    browser: {
      startView: (_tabId, _onFrame, _onEnded, viewOptions) =>
        Effect.sync(() => {
          started(viewOptions?.viewport ?? null);
          return () => Effect.void;
        }),
      dispatchViewInput: () => Effect.void,
      copyViewSelection: () => Effect.succeed(null),
      answerViewDialog: () => Effect.void,
    },
  });
  const server = createServer();
  server.on("upgrade", (request, socket, head) =>
    gateway.handleUpgrade(request, socket, head, new URL(request.url ?? "/", "http://127.0.0.1")),
  );
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  assert.ok(address !== null && typeof address === "object", "The test host listens on a port.");
  const capabilities = new Set([
    TEAM_BROWSER_VIEW_CAPABILITY,
    ...(options.hostHasViewport ? [TEAM_BROWSER_VIEW_VIEWPORT_CAPABILITY] : []),
  ]);
  const client = new BrowserViewClient({
    servers: {
      activeServerId: SERVER_ID,
      supportsCapability: (_serverId: string, capability: string) => capabilities.has(capability),
      openBrowserViewStream: (_serverId: string, tabId: string) =>
        Effect.sync(() => {
          const view = gateway.createSession({ memberId: "member", teamSessionId: "team-session", tabId });
          return {
            sessionId: view.id,
            url: `ws://127.0.0.1:${address.port}${view.streamPath}`,
            protocols: [`openbot-token.${TOKEN}`],
          };
        }),
      closeBrowserViewSession: () => Effect.void,
    },
    onEvent: (event) => {
      if (event.type === "stopped") ended(event.reason);
    },
    writeClipboard: () => undefined,
  });
  const ipcPayload = parseLiveViewStart(
    options.pageSize ? { tabId: "sign-in-tab", viewport: options.pageSize } : { tabId: "sign-in-tab" },
  );
  try {
    await runCauseEffect(client.start(ipcPayload.tabId, 1, ipcPayload.viewport));
    const hostPageSize = await hostStarted;
    return { hostHasViewport: options.hostHasViewport, askedPageSize: options.pageSize, hostPageSize };
  } finally {
    await runCauseEffect(client.stop());
    await new Promise<void>((done) => server.close(() => done()));
  }
}

function refuses(payload: unknown): boolean {
  try {
    parseLiveViewStart(payload);
    return false;
  } catch {
    return true;
  }
}

const report: Report = { passed: false };
try {
  report.signInPage = await openView({ hostHasViewport: true, pageSize: SIGN_IN_PAGE });
  assert.deepEqual(
    report.signInPage.hostPageSize,
    SIGN_IN_PAGE,
    "The host lays out the sign-in page at the size of the sign-in box.",
  );

  report.fullBrowserView = await openView({ hostHasViewport: true, pageSize: null });
  assert.equal(report.fullBrowserView.hostPageSize, null, "A view that asks for no size keeps the host page size.");

  report.olderHost = await openView({ hostHasViewport: false, pageSize: SIGN_IN_PAGE });
  assert.equal(report.olderHost.hostPageSize, null, "A host without the page size feature gets no size request.");

  const refused = {
    "too narrow": { tabId: "tab", viewport: { width: 100, height: 503 } },
    "too tall": { tabId: "tab", viewport: { width: 670, height: 9_000 } },
    "not whole": { tabId: "tab", viewport: { width: 670.5, height: 503 } },
    "not a number": { tabId: "tab", viewport: { width: "670", height: 503 } },
    "no tab": { viewport: SIGN_IN_PAGE },
    "only a tab id": "tab",
  };
  report.refusedPageSizes = Object.entries(refused)
    .filter(([, payload]) => refuses(payload))
    .map(([name]) => name);
  assert.deepEqual(report.refusedPageSizes, Object.keys(refused), "The main process refuses each bad page size.");

  report.passed = true;
} finally {
  await mkdir(OUT, { recursive: true });
  await writeFile(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}
process.stdout.write(`browser-view-sign-in-page-size-e2e passed: ${resolve(OUT, "report.json")}\n`);
