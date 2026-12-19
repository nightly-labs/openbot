import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  ACCOUNT_LIVE_CAPS_PARAM,
  ACCOUNT_LIVE_PATH,
  ACCOUNT_LIVE_PING,
  ACCOUNT_LIVE_PONG,
  ACCOUNT_LIVE_PRESENCE_CAP,
  type AccountLivePresence,
  encodeAccountLivePresence,
} from "@openbot/contracts/account-live";
import { sourceText } from "@openbot/i18n/source";
import { ACCOUNT_LIVE_RECONNECT_SPREAD_MS, ACCOUNT_LIVE_RETRY_MIN_MS } from "@openbot/team-client/account-live";
import { plugin, type ServerWebSocket } from "bun";
import { Effect } from "effect";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "account-live-presence-client");
const SESSION_TOKEN = "s".repeat(48);
const LIVE_BEARER = "account-live-presence-client-bearer";
const HOST_ID = "00000000-0000-4000-8000-0000000000e1";
const UNKNOWN_HOST_ID = "00000000-0000-4000-8000-0000000000ff";
const HOST_LIST = "GET /v2/remote/hosts/";
const ONLINE_SPREAD_LIMIT_MS = 1_000;
const TIMER_SLACK_MS = 400;
const QUIET_WINDOW_MS = 2_500;
const SLOW_RETRY_MIN_MS = 4 * 60_000;
const WAIT_LIMIT_MS = 10_000;
const ACCOUNT_LIVE_RETRY_WAIT_MS = ACCOUNT_LIVE_RETRY_MIN_MS + ACCOUNT_LIVE_RECONNECT_SPREAD_MS + WAIT_LIMIT_MS;

delete process.env.ELECTRON_RENDERER_URL;

plugin({
  name: "account-live-presence-client-electron-boundary",
  setup(build) {
    class Inert {}
    build.module("electron", () => ({
      loader: "object",
      exports: {
        app: { getPath: () => tmpdir(), getVersion: () => "0.0.0-e2e", isPackaged: false, on: () => undefined },
        BrowserWindow: class extends Inert {
          static getAllWindows() {
            return [];
          }
        },
        MessageChannelMain: class extends Inert {},
        Notification: class extends Inert {
          static isSupported() {
            return false;
          }
        },
        clipboard: {},
        desktopCapturer: {},
        dialog: {},
        ipcMain: { handle: () => undefined, removeHandler: () => undefined, on: () => undefined },
        nativeImage: {},
        net: {},
        powerMonitor: { on: () => undefined },
        safeStorage: { isEncryptionAvailable: () => false },
        screen: { getAllDisplays: () => [] },
        session: {},
        shell: { openExternal: async () => undefined },
        systemPreferences: {},
        webContents: { getAllWebContents: () => [] },
      },
    }));
  },
});

const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { createAccountLiveConnection } = await import("../src/main/account-live-connection");
const { CentralAuthManager } = await import("../src/main/central-auth-manager");
const { RemoteServerManager } = await import("../src/main/remote-server-manager");
const { RemoteWorkflowError } = await import("../src/main/remote-service-effects");
const { TeamWebRtcBridge } = await import("../src/main/team-webrtc-bridge");
const { TeamWebRtcClientTransport } = await import("../src/main/team-webrtc-client-transport");
const { createHostPresenceRouter } = await import("@openbot/team-client/account-live-presence");
const { createRemoteConnectionRecovery } = await import("@openbot/team-client/remote-recovery");

const steps: { name: string; passed: boolean; detail?: unknown; error?: string }[] = [];
const requests = new Map<string, number>();
const liveUpgrades: { path: string; caps: string | null; authorization: string | null }[] = [];
const upgradeTimes: number[] = [];

function upgradeDelay(index: number): number {
  const before = upgradeTimes[index - 1];
  const after = upgradeTimes[index];
  assert.ok(before !== undefined && after !== undefined);
  return after - before;
}

let liveSocket: ServerWebSocket<undefined> | null = null;
let firstOpenAt = 0;

const realSetTimeout = globalThis.setTimeout;
const slowTimers: { at: number; delay: number }[] = [];
Reflect.set(
  globalThis,
  "setTimeout",
  Object.assign((handler: (...args: unknown[]) => void, delay?: number, ...rest: unknown[]) => {
    if ((delay ?? 0) >= SLOW_RETRY_MIN_MS) slowTimers.push({ at: Date.now(), delay: delay ?? 0 });
    return realSetTimeout(handler, delay, ...rest);
  }, realSetTimeout),
);

function requestCount(key: string): number {
  return requests.get(key) ?? 0;
}

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  idleTimeout: 45,
  async fetch(request, bunServer) {
    const url = new URL(request.url);
    const key = `${request.method} ${url.pathname}`;
    requests.set(key, requestCount(key) + 1);
    if (url.pathname === ACCOUNT_LIVE_PATH) {
      upgradeTimes.push(Date.now());
      liveUpgrades.push({
        path: url.pathname,
        caps: url.searchParams.get(ACCOUNT_LIVE_CAPS_PARAM),
        authorization: request.headers.get("authorization"),
      });
      if (liveUpgrades.length === 1) await Bun.sleep(11_000);
      if (liveUpgrades.length === 2) return new Response(null, { status: 503, headers: { "Retry-After": "5" } });
      if (bunServer.upgrade(request)) return undefined;
      return new Response("upgrade required", { status: 426 });
    }
    if (url.pathname === "/health/live") return Response.json({ status: "ok" });
    if (request.headers.get("authorization") !== `Bearer ${SESSION_TOKEN}`)
      return Response.json({ error: "unauthorized" }, { status: 401 });
    if (key === "GET /v1/me")
      return Response.json({ id: "user-member", email: "member@example.test", name: null, avatarUrl: null });
    if (key === HOST_LIST)
      return Response.json({
        hosts: [
          {
            hostId: HOST_ID,
            name: "Joined server",
            logoKey: null,
            devicePublicKey: "host-public-key",
            keyHandovers: [],
            authEpoch: 1,
            membershipId: "membership-member",
            role: "member",
            memberLimit: 10,
          },
        ],
        pendingIncomingTransfers: [],
      });
    return Response.json(
      { error: { code: "e2e_unhandled", message: "The fake account service does not serve this path." } },
      { status: 503 },
    );
  },
  websocket: {
    open(opened) {
      liveSocket = opened;
      if (liveUpgrades.length === 1) {
        firstOpenAt = Date.now();
        opened.send(ACCOUNT_LIVE_PONG);
        return;
      }
      opened.send(JSON.stringify({ type: "state", version: 1 }));
    },
    message(target, message) {
      if (message === ACCOUNT_LIVE_PING) target.send(ACCOUNT_LIVE_PONG);
    },
    close(closed) {
      if (liveSocket === closed) liveSocket = null;
    },
  },
});

let bridgeDisconnects = 0;

class QuietClientBridge extends TeamWebRtcBridge {
  override readonly start = () => Effect.void;
  override readonly prepareSignal = () => Effect.void;
  override readonly connect = () => Effect.void;
  override readonly disconnect = () =>
    Effect.sync(() => {
      bridgeDisconnects += 1;
    });
  override readonly send = () =>
    Effect.fail(new RemoteWorkflowError({ cause: new Error("The quiet bridge has no data channel.") }));
}

class ProbeTransport extends TeamWebRtcClientTransport {
  readonly connectedHosts = new Set<string>();
  readonly attempts: { at: number; hostId: string }[] = [];

  override connect(hostId: string) {
    return this.#unreachable(hostId);
  }

  override retry(hostId: string) {
    return this.#unreachable(hostId);
  }

  override isConnected(hostId: string): boolean {
    return this.connectedHosts.has(hostId);
  }

  override isWaitingForHost(): boolean {
    return false;
  }

  #unreachable(hostId: string) {
    return Effect.suspend(() => {
      this.attempts.push({ at: Date.now(), hostId });
      if (this.connectedHosts.has(hostId)) return Effect.void;
      return Effect.fail(new RemoteWorkflowError({ cause: new Error("The probe host is not reachable.") }));
    });
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((done) => realSetTimeout(done, ms));
}

async function waitFor(read: () => boolean, label: string, limitMs = WAIT_LIMIT_MS): Promise<void> {
  const deadline = Date.now() + limitMs;
  while (Date.now() < deadline) {
    if (read()) return;
    await sleep(20);
  }
  throw new Error(`No ${label} within ${limitMs / 1000} s.`);
}

async function step<T>(name: string, run: () => Promise<T>): Promise<T> {
  process.stdout.write(`- ${name}\n`);
  try {
    const value = await run();
    steps.push({ name, passed: true, detail: value });
    return value;
  } catch (error) {
    steps.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
}

const root = await mkdtemp(join(tmpdir(), "openbot-account-live-presence-"));
const storagePath = join(root, "session.bin");
await writeFile(
  storagePath,
  Buffer.from(JSON.stringify({ version: 2, sessionToken: SESSION_TOKEN })).toString("base64"),
);
const apiUrl = `http://127.0.0.1:${server.port}`;
const centralAuth = new CentralAuthManager({
  apiUrl,
  storagePath,
  encrypt: (value) => Buffer.from(value),
  decrypt: (value) => value.toString(),
});
const transport = new ProbeTransport({
  bridge: new QuietClientBridge(),
  listHosts: () => centralAuth.listRemoteHosts(),
  startSession: (hostId) => centralAuth.startRemoteSession(hostId),
  issueTicket: (sessionId, clientPublicKey) => centralAuth.issueRemoteSessionTicket(sessionId, clientPublicKey),
  endSession: (sessionId) => centralAuth.endRemoteSession(sessionId),
  createInvite: (hostId, input) => centralAuth.createRemoteInvite(hostId, input),
  listInvites: (hostId) => centralAuth.listRemoteInvites(hostId),
  previewInvite: (token) => centralAuth.previewRemoteInvite(token),
  acceptInvite: (token) => centralAuth.acceptRemoteInvite(token),
  revokeInvite: (inviteId) => centralAuth.revokeRemoteInvite(inviteId),
  listMembers: (hostId) => centralAuth.listRemoteMembers(hostId),
  updateMember: (hostId, membershipId, role, reactivate) =>
    centralAuth.updateRemoteMember(hostId, membershipId, role, reactivate),
  removeMember: (hostId, membershipId) => centralAuth.removeRemoteMember(hostId, membershipId),
  removeOwnedHost: (hostId) => centralAuth.removeOwnedRemoteHost(hostId),
  setHostHidden: (hostId, hidden) => centralAuth.setRemoteHostHidden(hostId, hidden),
  getPrincipalId: () => centralAuth.getSignedInUser().id,
  controlPlaneUrl: centralAuth.resolveApiUrl("/"),
  downloadHostLogo: (hostId, version) => centralAuth.downloadRemoteHostLogo(hostId, version),
  transferDirectory: join(root, "remote-transfers"),
});
const cipher = {
  encrypt: (value: string) => Buffer.from(value, "utf8"),
  decrypt: (value: Buffer) => value.toString("utf8"),
};
const unused = () => {
  throw new Error("The account ticket is not used in this check.");
};
const manager = new RemoteServerManager(
  join(root, "remote-servers.json"),
  cipher,
  { createTeamAuthTicket: unused, getEmail: () => "member@example.test" },
  { appVersion: "0.0.0-e2e", webrtcTransport: transport, getLocalHostId: () => null },
);
let invalidations = 0;
manager.on("directoryInvalidated", () => {
  invalidations += 1;
});

const delivered: AccountLivePresence[] = [];
const accountLive = createAccountLiveConnection({
  apiUrl: () => apiUrl,
  bearer: () =>
    upgradeTimes.length === 0 ? Effect.as(Effect.sleep(10_000), LIVE_BEARER) : Effect.succeed(LIVE_BEARER),
  refused: () => undefined,
  resolveProxy: () => Effect.succeed("DIRECT"),
  changed: () => undefined,
  presence: (presence) => {
    delivered.push(presence);
    manager.acceptHostPresence(presence);
  },
  presenceLost: () => manager.hostPresenceLost(),
  signInRequests: () => undefined,
});

function summary() {
  const entry = manager.list().find((server) => server.id === HOST_ID);
  return entry ? { state: entry.state, issue: entry.issue?.message ?? null } : null;
}

function sendPresence(host: string, online: boolean, at: number): number {
  const socket = liveSocket;
  assert.ok(socket, "The account live socket is not open.");
  socket.send(encodeAccountLivePresence({ type: "presence", host, online, at }));
  return Date.now();
}

function attemptsSince(since: number): number {
  return transport.attempts.filter((attempt) => attempt.hostId === HOST_ID && attempt.at >= since).length;
}

let passed = false;
let failure: string | undefined;
const hostOfflineText = sourceText("error.remote.hostOffline");
try {
  await step("a slow bearer and a valid slow handshake can finish before the account state timer starts", async () => {
    const state = await runCauseEffect(centralAuth.initialize());
    assert.equal(state.status, "signed_in");
    const started = Date.now();
    accountLive.authChanged(state);
    await waitFor(() => liveSocket !== null, "account live socket", 30_000);
    assert.equal(upgradeTimes.length, 1);
    const setupMs = firstOpenAt - started;
    assert.ok(setupMs >= 21_000 - TIMER_SLACK_MS, "The connection did not test a slow handshake.");
    return { setupMs };
  });

  await step("the client replaces a socket that sends a pong without an initial state", async () => {
    assert.equal(accountLive.live, false);
    await waitFor(() => upgradeTimes.length >= 2, "retry after the missing state", 30_000);
    assert.equal(accountLive.live, false);
    const retryMs = (upgradeTimes[1] ?? 0) - firstOpenAt;
    assert.ok(retryMs >= 20_000 - TIMER_SLACK_MS, "The client closed the socket too soon.");
    return { retryMs };
  });

  await step("the account client waits for Retry-After before it reconnects", async () => {
    await waitFor(() => accountLive.live, "state on the new connection", 15_000);
    const gap = upgradeDelay(2);
    assert.equal(upgradeTimes.length, 3);
    assert.ok(gap >= 5_000 - TIMER_SLACK_MS, "The client tried again too soon.");
    return { gap };
  });

  await step("the desktop retries the unreachable joined server", async () => {
    await runCauseEffect(manager.initialize());
    await runCauseEffect(manager.awaitHostDirectory());
    await runCauseEffect(manager.startEventConnections());
    await waitFor(() => attemptsSince(0) >= 1, "first connect attempt");
    return { summary: summary(), attempts: attemptsSince(0) };
  });

  await step("the desktop account live socket asks for presence", async () => {
    const upgrade = liveUpgrades.at(-1);
    assert.ok(upgrade, "No account live upgrade arrived.");
    assert.equal(upgrade.path, ACCOUNT_LIVE_PATH);
    assert.equal(upgrade.caps, ACCOUNT_LIVE_PRESENCE_CAP, "The presence cap is missing.");
    assert.equal(upgrade.authorization, `Bearer ${LIVE_BEARER}`);
    return { path: upgrade.path, caps: upgrade.caps };
  });

  const hostListBefore = requestCount(HOST_LIST);
  const invalidationsBefore = invalidations;

  await step("offline marks the joined server offline and stops the fast reconnects", async () => {
    const slowBefore = slowTimers.length;
    const sentAt = sendPresence(HOST_ID, false, 1_000);
    await waitFor(() => summary()?.issue === hostOfflineText, "offline state");
    const offlineAfterMs = Date.now() - sentAt;
    const quietFrom = Date.now();
    await sleep(QUIET_WINDOW_MS);
    const detail = {
      summary: summary(),
      offlineAfterMs,
      slowRetryTimers: slowTimers.slice(slowBefore).map((timer) => timer.delay),
      attemptsInQuietWindow: attemptsSince(quietFrom),
      quietWindowMs: QUIET_WINDOW_MS,
    };
    assert.equal(detail.summary?.state, "error");
    assert.ok(detail.slowRetryTimers.length >= 1, "No slow retry timer was set.");
    assert.equal(detail.attemptsInQuietWindow, 0, "The desktop kept reconnecting fast.");
    return detail;
  });

  await step("an older presence message for the same server is dropped", async () => {
    const deliveredBefore = delivered.length;
    const sentAt = sendPresence(HOST_ID, true, 500);
    await sleep(ONLINE_SPREAD_LIMIT_MS + TIMER_SLACK_MS);
    const detail = {
      delivered: delivered.slice(deliveredBefore),
      attemptsAfter: attemptsSince(sentAt),
      summary: summary(),
    };
    assert.equal(detail.delivered.length, 0, "The client passed on an older message.");
    assert.equal(detail.attemptsAfter, 0, "The older online message started a reconnect.");
    return detail;
  });

  await step(
    "a lost account live socket clears the offline mark, so a lost online message cannot hold the slow retry",
    async () => {
      const socket = liveSocket;
      assert.ok(socket, "The account live socket is not open.");
      const upgradesBefore = liveUpgrades.length;
      const closedAt = Date.now();
      socket.close(1011, "e2e");
      await waitFor(
        () => attemptsSince(closedAt) >= 1,
        "reconnect after the account live socket closed",
        ACCOUNT_LIVE_RETRY_WAIT_MS,
      );
      const first = transport.attempts.find((attempt) => attempt.hostId === HOST_ID && attempt.at >= closedAt);
      await waitFor(
        () => liveSocket !== null && liveUpgrades.length > upgradesBefore,
        "account live socket again",
        ACCOUNT_LIVE_RETRY_WAIT_MS,
      );
      const detail = { reconnectAfterMs: first ? first.at - closedAt : null, limitMs: SLOW_RETRY_MIN_MS };
      assert.ok(detail.reconnectAfterMs !== null && detail.reconnectAfterMs < SLOW_RETRY_MIN_MS);
      return detail;
    },
  );

  await step("online starts a reconnect within about 1 s", async () => {
    const sentAt = sendPresence(HOST_ID, true, 2_000);
    await waitFor(() => attemptsSince(sentAt) >= 1, "reconnect after online");
    const first = transport.attempts.find((attempt) => attempt.hostId === HOST_ID && attempt.at >= sentAt);
    const detail = {
      reconnectAfterMs: first ? first.at - sentAt : null,
      limitMs: ONLINE_SPREAD_LIMIT_MS + TIMER_SLACK_MS,
    };
    assert.ok(detail.reconnectAfterMs !== null && detail.reconnectAfterMs <= detail.limitMs, "The reconnect was late.");
    return detail;
  });

  await step("presence for a server that the member does not have is ignored", async () => {
    const before = { summary: summary(), slow: slowTimers.length, servers: manager.list().map((entry) => entry.id) };
    const sentAt = sendPresence(UNKNOWN_HOST_ID, false, 3_000);
    await waitFor(() => delivered.some((presence) => presence.host === UNKNOWN_HOST_ID), "unknown host delivery");
    sendPresence(UNKNOWN_HOST_ID, true, 3_001);
    await sleep(ONLINE_SPREAD_LIMIT_MS + TIMER_SLACK_MS);
    const routed: string[] = [];
    const router = createHostPresenceRouter({
      known: (hostId) => hostId === HOST_ID,
      offline: (hostId) => routed.push(`offline:${hostId}`),
      online: (hostId) => routed.push(`online:${hostId}`),
      cleared: (hostId) => routed.push(`cleared:${hostId}`),
    });
    router.accept({ type: "presence", host: UNKNOWN_HOST_ID, online: false, at: 1 });
    router.accept({ type: "presence", host: UNKNOWN_HOST_ID, online: true, at: 2 });
    await sleep(ONLINE_SPREAD_LIMIT_MS + TIMER_SLACK_MS);
    router.stop();
    const detail = {
      servers: manager.list().map((entry) => entry.id),
      newSlowTimers: slowTimers.length - before.slow,
      attemptsForUnknownHost: transport.attempts.filter(
        (attempt) => attempt.hostId === UNKNOWN_HOST_ID && attempt.at >= sentAt,
      ).length,
      routerCalls: routed,
    };
    assert.deepEqual(detail.servers, before.servers);
    assert.equal(detail.newSlowTimers, 0);
    assert.equal(detail.attemptsForUnknownHost, 0);
    assert.deepEqual(detail.routerCalls, []);
    return detail;
  });

  await step("offline while Signal is connected keeps the connection", async () => {
    transport.connectedHosts.add(HOST_ID);
    transport.emit("connected", HOST_ID);
    await waitFor(() => summary()?.state === "online", "online state");
    await sleep(QUIET_WINDOW_MS);
    const settled = summary();
    const disconnectsBefore = bridgeDisconnects;
    const slowBefore = slowTimers.length;
    sendPresence(HOST_ID, false, 4_000);
    await waitFor(() => delivered.some((presence) => presence.at === 4_000), "offline delivery");
    await sleep(QUIET_WINDOW_MS);
    const detail = {
      settled,
      summary: summary(),
      signalConnected: transport.isConnected(HOST_ID),
      bridgeDisconnects: bridgeDisconnects - disconnectsBefore,
      newSlowTimers: slowTimers.length - slowBefore,
    };
    assert.deepEqual(detail.summary, detail.settled, "The offline message changed a connected server.");
    assert.notEqual(detail.summary?.issue, hostOfflineText);
    assert.equal(detail.bridgeDisconnects, 0, "The offline message dropped the Signal connection.");
    assert.equal(detail.newSlowTimers, 0);
    return detail;
  });

  await step("presence never lists the servers again", async () => {
    const detail = {
      hostListRequests: requestCount(HOST_LIST) - hostListBefore,
      directoryInvalidations: invalidations - invalidationsBefore,
    };
    assert.equal(detail.hostListRequests, 0, "Presence listed the servers.");
    assert.equal(detail.directoryInvalidations, 0, "Presence invalidated the server directory.");
    return detail;
  });

  await step("the shared web and mobile recovery slows on offline and reconnects on online", async () => {
    const attempts: number[] = [];
    let reachable = false;
    const statuses: string[] = [];
    const recovery = createRemoteConnectionRecovery(
      async () => {
        attempts.push(Date.now());
        if (!reachable) throw new Error("The probe host is not reachable.");
      },
      () => undefined,
      (status) => statuses.push(`${status.phase}:${status.remainingSeconds}`),
    );
    try {
      recovery.setActive(true);
      await waitFor(() => attempts.length >= 1 && statuses.at(-1)?.startsWith("waiting:") === true, "first wait");
      const marked = recovery.hostOffline();
      const waitAfterOffline = statuses.at(-1);
      const quietFrom = Date.now();
      await sleep(QUIET_WINDOW_MS);
      const attemptsWhileOffline = attempts.filter((at) => at >= quietFrom).length;
      reachable = true;
      const onlineAt = Date.now();
      recovery.hostOnline();
      await waitFor(() => statuses.at(-1)?.startsWith("online:") === true, "online status");
      const reconnectAfterMs = (attempts.find((at) => at >= onlineAt) ?? Number.POSITIVE_INFINITY) - onlineAt;
      const markedWhileOnline = recovery.hostOffline();
      const detail = { marked, waitAfterOffline, attemptsWhileOffline, reconnectAfterMs, markedWhileOnline };
      assert.equal(marked, true);
      assert.ok(
        Number(waitAfterOffline?.split(":")[1]) >= (SLOW_RETRY_MIN_MS - QUIET_WINDOW_MS) / 1000 - 5,
        "The offline wait is short.",
      );
      assert.equal(attemptsWhileOffline, 0, "The recovery kept retrying fast.");
      assert.ok(reconnectAfterMs <= TIMER_SLACK_MS, "The recovery did not reconnect on online.");
      assert.equal(markedWhileOnline, false, "An online connection took the offline mark.");
      return detail;
    } finally {
      recovery.dispose();
    }
  });

  await step("the shared recovery keeps an online message that arrives during a connect attempt", async () => {
    const attempts: number[] = [];
    const gate: { release?: () => void } = {};
    const recovery = createRemoteConnectionRecovery(
      async () => {
        attempts.push(Date.now());
        if (attempts.length === 2)
          await new Promise<void>((done) => {
            gate.release = done;
          });
        throw new Error("The probe host is not reachable.");
      },
      () => undefined,
      () => undefined,
    );
    try {
      recovery.setActive(true);
      await waitFor(() => attempts.length >= 1, "first attempt");
      recovery.resetBackoff();
      await waitFor(() => gate.release !== undefined, "running attempt");
      const marked = recovery.hostOffline();
      recovery.hostOnline();
      const failedAt = Date.now();
      gate.release?.();
      await waitFor(() => attempts.length >= 3, "attempt after the online message");
      const detail = { marked, nextAttemptAfterMs: (attempts[2] ?? Number.POSITIVE_INFINITY) - failedAt };
      assert.equal(marked, true);
      assert.ok(detail.nextAttemptAfterMs <= TIMER_SLACK_MS, "The online message was lost during the attempt.");
      return detail;
    } finally {
      recovery.dispose();
    }
  });

  await step("the shared router clears the offline marks when the account live socket is lost", async () => {
    const statuses: string[] = [];
    const recovery = createRemoteConnectionRecovery(
      async () => {
        throw new Error("The probe host is not reachable.");
      },
      () => undefined,
      (status) => statuses.push(`${status.phase}:${status.remainingSeconds}`),
    );
    const routed: string[] = [];
    const router = createHostPresenceRouter({
      known: (hostId) => hostId === HOST_ID,
      offline: (hostId) => {
        routed.push(`offline:${hostId}`);
        recovery.hostOffline();
      },
      online: (hostId) => routed.push(`online:${hostId}`),
      cleared: (hostId) => {
        routed.push(`cleared:${hostId}`);
        recovery.hostPresenceCleared();
      },
    });
    try {
      recovery.setActive(true);
      await waitFor(() => statuses.at(-1)?.startsWith("waiting:") === true, "first wait");
      router.accept({ type: "presence", host: HOST_ID, online: false, at: 1 });
      const slowWait = Number(statuses.at(-1)?.split(":")[1]);
      router.lost();
      const waitAfterLost = Number(statuses.at(-1)?.split(":")[1]);
      router.lost();
      const detail = { routed, slowWait, waitAfterLost };
      assert.deepEqual(routed, [`offline:${HOST_ID}`, `cleared:${HOST_ID}`]);
      assert.ok(slowWait >= SLOW_RETRY_MIN_MS / 1000 - 5, "The offline wait is short.");
      assert.ok(waitAfterLost < SLOW_RETRY_MIN_MS / 1000, "The lost socket kept the slow retry.");
      return detail;
    } finally {
      router.stop();
      recovery.dispose();
    }
  });

  await step("the shared router spreads online calls over at most 1 s", async () => {
    const calls: { hostId: string; afterMs: number }[] = [];
    const startedAt = Date.now();
    const router = createHostPresenceRouter(
      {
        known: () => true,
        offline: () => undefined,
        online: (hostId) => calls.push({ hostId, afterMs: Date.now() - startedAt }),
        cleared: () => undefined,
      },
      () => 0.999,
    );
    router.accept({ type: "presence", host: HOST_ID, online: true, at: 1 });
    await waitFor(() => calls.length === 1, "spread online call");
    router.stop();
    const first = calls[0];
    assert.ok(first, "The router did not call online.");
    assert.ok(first.afterMs >= 900 && first.afterMs <= ONLINE_SPREAD_LIMIT_MS + TIMER_SLACK_MS);
    return { calls };
  });

  passed = steps.every((entry) => entry.passed);
} catch (error) {
  failure = error instanceof Error ? error.message : String(error);
} finally {
  accountLive.stop();
  await runCauseEffect(manager.stop()).catch(() => undefined);
  await runCauseEffect(centralAuth.dispose()).catch(() => undefined);
  server.stop(true);
  Reflect.set(globalThis, "setTimeout", realSetTimeout);
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, failure, steps }, null, 2)}\n`);
}
for (const entry of steps) process.stdout.write(`${entry.passed ? "ok" : "FAIL"} ${entry.name}\n`);
if (!passed) {
  process.stderr.write(`${failure}\n`);
  process.exit(1);
}
process.exit(0);
