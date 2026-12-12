import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { chromium, type Worker } from "playwright-core";
import { argument, writeReport } from "./channel-e2e-support";

const NAME = "browser-extension-retry-e2e";
const EXTENSION = resolve(import.meta.dirname, "../apps/browser-extension");
const WAIT_MS = 30_000;
const BURST = 12;
const HOST_LIST_KEY = "openbot.host-list.v1";
const HOST_LIST_TTL_MS = 15 * 60_000;
const CACHE_CYCLES = 6;
const browserExecutable = argument("browser-executable");

type ListAnswer = "empty" | "revoked" | "offline";

interface Phase {
  name: string;
  answer: ListAnswer;
  statusMessages: number;
  tabChanges: number;
  lists: number;
  lastReason: string;
  sendLists: number;
  sendReached: boolean;
  sessionStarts: number;
  sessionCreates: number;
  sessionEnds: number;
}

const OFFLINE_HOST = {
  hostId: "retry-e2e-host",
  name: "Retry host",
  logoKey: null,
  devicePublicKey: "11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo",
  membershipId: "retry-e2e-membership",
  role: "member",
};
const SESSION_PATH = /^\/v2\/remote\/sessions\/([^/]+)\/(ticket|end)$/u;

let answer: ListAnswer = "empty";
let lists = 0;
let sessionStarts = 0;
let sessionCreates = 0;
let sessionEnds = 0;
let signalOpens = 0;
let ticketFailures = 0;
let signalClosesWithoutError = false;
const ticketSessions: string[] = [];
const activeSessions = new Map<string, string>();
const endedSessions: string[] = [];
const mock = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch(request, server) {
    const path = new URL(request.url).pathname;
    if (path === "/signal" && server.upgrade(request)) return undefined;
    if (path === "/v1/mobile-auth/session" && request.method === "GET")
      return Response.json({ id: "retry-e2e-user", email: "retry-e2e@example.com" });
    if (path === "/v2/remote/hosts/" && request.method === "GET") {
      lists += 1;
      if (answer === "revoked") return Response.json({ error: "session_invalid" }, { status: 401 });
      return Response.json({ hosts: answer === "offline" ? [OFFLINE_HOST] : [] });
    }
    if (path === "/v2/remote/sessions/" && request.method === "POST") {
      sessionStarts += 1;
      const owner = request.headers.get("authorization") ?? "";
      let sessionId = activeSessions.get(owner);
      if (!sessionId) {
        sessionCreates += 1;
        sessionId = `retry-e2e-session-${sessionCreates}`;
        activeSessions.set(owner, sessionId);
      }
      return Response.json({
        sessionId,
        hostId: OFFLINE_HOST.hostId,
        expiresAt: Date.now() + 3_600_000,
      });
    }
    const session = SESSION_PATH.exec(path);
    if (session && request.method === "POST" && session[2] === "ticket") {
      ticketSessions.push(session[1] ?? "");
      if (ticketFailures > 0) {
        ticketFailures -= 1;
        return Response.json({ error: "unavailable" }, { status: 503 });
      }
      return Response.json({
        ticket: "retry-e2e-ticket",
        expiresAt: Date.now() + 60_000,
        signalUrl: `ws://127.0.0.1:${server.port}/signal`,
      });
    }
    if (session && request.method === "POST" && session[2] === "end") {
      sessionEnds += 1;
      endedSessions.push(session[1] ?? "");
      for (const [owner, id] of activeSessions) if (id === session[1]) activeSessions.delete(owner);
      return Response.json({ ok: true });
    }
    return Response.json({ error: "not_found" }, { status: 404 });
  },
  websocket: {
    open(socket) {
      signalOpens += 1;
      if (signalClosesWithoutError) {
        socket.close(1013, "The account service is unavailable.");
        return;
      }
      socket.send(
        JSON.stringify({ type: "error", version: 1, code: "host_unavailable", message: "The host is offline." }),
      );
      socket.close(1013, "The host is offline.");
    },
    message() {},
  },
});
const apiUrl = `http://127.0.0.1:${mock.port}`;

const build = spawnSync("bun", ["run", "build", "--", "--mode", "development"], {
  cwd: EXTENSION,
  env: { ...process.env, VITE_OPENBOT_API_URL: apiUrl, VITE_OPENBOT_X_RULES_URL: `${apiUrl}/x-rules` },
  stdio: "inherit",
});
assert.equal(build.status, 0, "The extension build failed.");
const dist = resolve(EXTENSION, "dist");
const profile = mkdtempSync(resolve(tmpdir(), "openbot-extension-retry-"));
const context = await chromium.launchPersistentContext(profile, {
  ...(browserExecutable ? { executablePath: browserExecutable } : { channel: "chromium" }),
  args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
});
const phases: Phase[] = [];
let panelPhase: { sessionStarts: number; sessionCreates: number; sessionEnds: number; lists: number } | null = null;
let cachePhase: {
  ttlMs: number;
  cycles: number;
  offlineLists: number;
  transientLists: number;
  freshLists: number;
  expiredLists: number;
} | null = null;
let transientPhase: {
  sessionStarts: number;
  sessionCreates: number;
  sessionEnds: number;
  tickets: number;
  ticketSessions: string[];
} | null = null;
let closedSignalPhase: { panelSignalOpens: number } | null = null;
let passed = false;

async function until<T>(label: string, read: () => Promise<T>, ready: (value: T) => boolean): Promise<T> {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const value = await read();
    if (ready(value)) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 100));
  }
}

function signIn(worker: Worker, token: string): Promise<void> {
  const session = { token, user: { id: "retry-e2e-user", email: "retry-e2e@example.com" } };
  return worker.evaluate(`chrome.storage.local.set({ "openbot.session.v1": ${JSON.stringify(session)} })`);
}

function expireHostList(worker: Worker): Promise<boolean> {
  return worker.evaluate<boolean>(
    `chrome.storage.local.get(${JSON.stringify(HOST_LIST_KEY)}).then(async (items) => {
      const cached = items[${JSON.stringify(HOST_LIST_KEY)}];
      if (!cached) return false;
      await chrome.storage.local.set({ ${JSON.stringify(HOST_LIST_KEY)}: { ...cached, at: Date.now() - ${HOST_LIST_TTL_MS} - 1000 } });
      return true;
    })`,
  );
}

async function sendCycles(worker: Worker): Promise<number> {
  const before = lists;
  for (let index = 0; index < CACHE_CYCLES; index += 1) await askSend(worker);
  return lists - before;
}

function askStatus(worker: Worker): Promise<string> {
  return worker.evaluate<string>(
    'chrome.runtime.sendMessage({ kind: "openbot-x-offscreen", action: "status" }).then((value) => String(value?.reason ?? ""))',
  );
}

const SEND_PAYLOAD = {
  message: "Reply to this post.",
  pageUrl: "https://x.com/openbot/status/123456789012345678",
  posts: [
    {
      authorName: "OpenBot",
      handle: "@openbot",
      time: "2026-11-27T00:00:00.000Z",
      url: "https://x.com/openbot/status/123456789012345678",
      text: "A post.",
      article: "",
      media: [],
    },
  ],
  replyTo: 0,
};

function askSend(worker: Worker): Promise<boolean> {
  const message = { kind: "openbot-x-offscreen", action: "send", payload: SEND_PAYLOAD, clientMessageId: "retry-e2e" };
  return worker.evaluate<boolean>(
    `chrome.runtime.sendMessage(${JSON.stringify(message)}).then((value) => value?.reached === true)`,
  );
}

async function runPhase(worker: Worker, name: string, token: string, listAnswer: ListAnswer): Promise<Phase> {
  answer = listAnswer;
  await signIn(worker, token);
  const before = lists;
  const startsBefore = sessionStarts;
  const createsBefore = sessionCreates;
  const endsBefore = sessionEnds;
  const tab = await context.newPage();
  for (let index = 0; index < BURST; index += 1)
    await tab.goto(`data:text/html,<title>${name} ${index}</title>`, { waitUntil: "load" });
  await tab.close();
  let lastReason = "";
  for (let index = 0; index < BURST; index += 1) lastReason = await askStatus(worker);
  const beforeSend = lists;
  const sendReached = await askSend(worker);
  const phase = {
    name,
    answer: listAnswer,
    statusMessages: BURST,
    tabChanges: BURST + 1,
    lists: beforeSend - before,
    lastReason,
    sendLists: lists - beforeSend,
    sendReached,
    sessionStarts: sessionStarts - startsBefore,
    sessionCreates: sessionCreates - createsBefore,
    sessionEnds: sessionEnds - endsBefore,
  };
  phases.push(phase);
  return phase;
}

try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker", { timeout: WAIT_MS }));
  await signIn(worker, "retry-e2e-token-1");
  const opener = await context.newPage();
  await opener.goto("data:text/html,<title>open</title>");
  await until(
    "the offscreen page",
    () => worker.evaluate<boolean>("chrome.offscreen.hasDocument()"),
    (open) => open,
  );
  await opener.close();
  lists = 0;

  const empty = await runPhase(worker, "no servers", "retry-e2e-token-1", "empty");
  assert.ok(empty.lists <= 1, `An account with no servers listed ${empty.lists} times, expected at most 1.`);
  assert.match(empty.lastReason, /^server-failed/u);
  assert.equal(empty.sendLists, 1, "A send must look for the server again after a failure.");
  assert.equal(empty.sendReached, false);

  const newToken = await runPhase(worker, "new session", "retry-e2e-token-2", "empty");
  assert.equal(newToken.lists, 1, "A new session must list the servers again once.");

  const revoked = await runPhase(worker, "revoked session", "retry-e2e-token-3", "revoked");
  assert.equal(revoked.lists, 1, `A revoked session listed ${revoked.lists} times, expected 1.`);
  assert.match(revoked.lastReason, /^server-failed/u);
  assert.equal(revoked.sendLists, 0, "A send with a refused session must wait for a new sign-in.");

  const offline = await runPhase(worker, "offline server", "retry-e2e-token-4", "offline");
  assert.match(offline.lastReason, /^server-failed/u);
  assert.equal(offline.sendReached, false);
  assert.equal(offline.sessionStarts, 1, "Each try after a dropped connection must reuse the started session.");
  assert.equal(offline.sessionEnds, 0, "A failed connect must keep its remote session for the next try.");
  assert.equal(offline.sessionCreates, 1, "Each try after the first must use the same remote session.");
  assert.ok(
    offline.lists + offline.sendLists <= 1,
    `Connect cycles to an offline server listed ${offline.lists + offline.sendLists} times, expected at most 1.`,
  );

  const transientStarts = sessionStarts;
  const transientCreates = sessionCreates;
  const transientEnds = endedSessions.length;
  const transientTickets = ticketSessions.length;
  const transientLists = lists;
  ticketFailures = 2;
  await signIn(worker, "retry-e2e-token-5");
  await until(
    "two failed tickets, one ticket after them and two reconnects after the peer drops",
    async () => {
      await askSend(worker);
      return ticketSessions.length - transientTickets;
    },
    (count) => count >= 5,
  );
  const used = ticketSessions.slice(transientTickets);
  transientPhase = {
    sessionStarts: sessionStarts - transientStarts,
    sessionCreates: sessionCreates - transientCreates,
    sessionEnds: endedSessions.slice(transientEnds).filter((id) => used.includes(id)).length,
    tickets: used.length,
    ticketSessions: [...new Set(used)],
  };
  assert.equal(ticketFailures, 0, "The mock must refuse two tickets.");
  assert.equal(transientPhase.sessionStarts, 1, "A failed ticket or a dropped peer must not start a new session.");
  assert.equal(transientPhase.sessionCreates, 1);
  assert.equal(transientPhase.sessionEnds, 0, "A failed ticket must keep the remote session.");
  assert.equal(transientPhase.ticketSessions.length, 1, "Each ticket must use the same remote session.");

  const panelStartsBefore = sessionStarts;
  const panelCreatesBefore = sessionCreates;
  const panelEndsBefore = sessionEnds;
  const panelListsBefore = lists;
  const extensionId = new URL(worker.url()).host;
  const panel = await context.newPage();
  const panelSignals = signalOpens;
  await panel.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await until(
    "the side panel connect",
    async () => signalOpens,
    (count) => count > panelSignals,
  );
  const closedSignals = signalOpens;
  await panel.close();
  await until(
    "the offscreen connect after the side panel closed",
    async () => signalOpens,
    (count) => count > closedSignals,
  );
  panelPhase = {
    sessionStarts: sessionStarts - panelStartsBefore,
    sessionCreates: sessionCreates - panelCreatesBefore,
    sessionEnds: sessionEnds - panelEndsBefore,
    lists: lists - panelListsBefore,
  };
  assert.equal(panelPhase.sessionEnds, 0, "Closing the side panel must keep the remote session for sharing.");
  assert.equal(panelPhase.sessionCreates, 0, "The offscreen page must use the session of the side panel.");
  assert.equal(
    panelPhase.lists,
    1,
    "The side panel must read a fresh server list once, and the offscreen page must use it.",
  );

  const freshLists = await sendCycles(worker);
  assert.ok(await expireHostList(worker), "The extension must keep the server list.");
  const expiredLists = await sendCycles(worker);
  cachePhase = {
    ttlMs: HOST_LIST_TTL_MS,
    cycles: CACHE_CYCLES,
    offlineLists: offline.lists + offline.sendLists,
    transientLists: panelListsBefore - transientLists,
    freshLists,
    expiredLists,
  };
  assert.equal(freshLists, 0, `${CACHE_CYCLES} connect cycles listed ${freshLists} times, expected 0.`);
  assert.equal(expiredLists, 1, `Cycles after the end of the TTL listed ${expiredLists} times, expected 1.`);

  signalClosesWithoutError = true;
  const closedPanel = await context.newPage();
  const closedPanelSignals = signalOpens;
  await closedPanel.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await until(
    "the side panel connect again after Signal closed without an error",
    async () => signalOpens,
    (count) => count >= closedPanelSignals + 2,
  );
  closedSignalPhase = { panelSignalOpens: signalOpens - closedPanelSignals };
  await closedPanel.close();
  signalClosesWithoutError = false;

  passed = true;
} finally {
  const path = writeReport(NAME, {
    burst: BURST,
    phases,
    transient: transientPhase,
    panel: panelPhase,
    cache: cachePhase,
    closedSignal: closedSignalPhase,
    listRequests: lists,
    passed,
  });
  process.stdout.write(`${path}\n`);
  await context.close().catch(() => undefined);
  rmSync(profile, { recursive: true, force: true });
  await mock.stop(true);
}
