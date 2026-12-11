import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { plugin } from "bun";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";
import type { RemoteConnectSummary } from "../src/main/remote-connect-trace";
import type { TeamApiBrowser } from "../src/main/team-api/dependencies";
import type { TeamApiServer as TeamApiServerType } from "../src/main/team-api-server";
import type { TraceSpan } from "../src/main/trace-file";

const OUT = resolve(import.meta.dirname, "../.openbot-build/sync-handshake-latency-e2e");
const APP_VERSION = "0.0.0-e2e";
const STEP_DEADLINE_MS = 40_000;
const ROUND_TRIP_MS = 60;
const SIGNAL_ROUND_TRIPS = 2;
const PREVIOUS_WAKE_PROBE_MS = 15_000;
const WAKE_RECOVERY_LIMIT_MS = 4_500;
const OWNER = { username: "owner-user", password: "owner-password-123" };
const CLIENT_FINGERPRINTS = { localFingerprint: "client-fingerprint", remoteFingerprint: "host-fingerprint" };
const HOST_FINGERPRINTS = { localFingerprint: "host-fingerprint", remoteFingerprint: "client-fingerprint" };

delete process.env.ELECTRON_RENDERER_URL;

plugin({
  name: "sync-handshake-latency-electron-boundary",
  setup(build) {
    class Inert {}
    build.module("electron", () => ({
      loader: "object",
      exports: {
        app: { getPath: () => tmpdir(), getVersion: () => APP_VERSION, isPackaged: false, on: () => undefined },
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

const realFetch = globalThis.fetch;
const httpCalls = new Map<string, number>();

function callKey(port: string | number, method: string, path: string): string {
  return `${port} ${method} ${path}`;
}

function httpCallCount(port: string | number, method: string, path: string): number {
  return httpCalls.get(callKey(port, method, path)) ?? 0;
}

globalThis.fetch = Object.assign(
  (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    const call = callKey(url.port, method, url.pathname);
    httpCalls.set(call, (httpCalls.get(call) ?? 0) + 1);
    return realFetch(input, init);
  },
  { preconnect: realFetch.preconnect },
);

const { RemoteConnectTrace } = await import("../src/main/remote-connect-trace");
const { RemoteServerManager } = await import("../src/main/remote-server-manager");
const { RemoteWorkflowError } = await import("../src/main/remote-service-effects");
const { TeamApiServer } = await import("../src/main/team-api-server");
const { TeamStore } = await import("../src/main/team-store");
const { TeamWebRtcBridge } = await import("../src/main/team-webrtc-bridge");
const { TeamWebRtcClientTransport } = await import("../src/main/team-webrtc-client-transport");
const { TeamWebRtcHostPeer } = await import("../src/main/team-webrtc-host-peer");

type Manager = InstanceType<typeof RemoteServerManager>;
type HostPeer = InstanceType<typeof TeamWebRtcHostPeer>;
type Channel = "rpc" | "events" | "files" | "desktop";

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

interface BeforeAfter {
  before: number;
  after: number;
}

interface Measurements {
  compatibilityReadsPerReconnect?: BeforeAfter;
  agentListReadsPerSyncConnect?: BeforeAfter;
  reconnectToSyncedMs?: {
    roundTripMs: number;
    runs: number[];
    median: number | undefined;
    phases: RemoteConnectSummary["phases"][];
  };
  deadPathWakeRecoveryMs?: BeforeAfter & { afterSynced: number };
}

const report: {
  passed: boolean;
  roundTripMs: number;
  measurements: Measurements;
  unverified: string[];
  steps: Step[];
} = {
  passed: false,
  roundTripMs: ROUND_TRIP_MS,
  measurements: {},
  unverified: [
    "The RTCPeerConnection, ICE, DTLS and Signal. Two loopback bridges carry the data channel frames in memory with half the round trip in each direction, and a dial waits two round trips for the Signal offer, the answer and DTLS; the host peer, the client transport, the Team API host and the sync client are the production code.",
    "The ICE pre-gathering and the bridge warm start run in the hidden bridge window, which this check does not load.",
    "The main-branch reconnect latency. The check measures the new reconnect, and gives the compatibility read count and the agent list read count that the old code made on each reconnect.",
  ],
  steps: [],
};

async function step<T>(
  name: string,
  run: () => Promise<T>,
  describe: (value: T) => unknown = (value) => value,
): Promise<T> {
  process.stdout.write(`- ${name}\n`);
  let deadline: ReturnType<typeof setTimeout> | undefined;
  try {
    const value = await Promise.race([
      run(),
      new Promise<never>((_, reject) => {
        deadline = setTimeout(() => reject(new Error(`No result within ${STEP_DEADLINE_MS} ms.`)), STEP_DEADLINE_MS);
      }),
    ]);
    report.steps.push({ name, passed: true, detail: describe(value) });
    return value;
  } catch (error) {
    report.steps.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
    throw error;
  } finally {
    clearTimeout(deadline);
  }
}

interface TicketClaims {
  sessionId: string;
  hostId: string;
  userId: string;
  membershipId: string;
  authEpoch: number;
  sessionExpiresAt: number;
  role: "owner";
  clientPublicKey: string;
}

function withRoundTrip<T>(value: T): Effect.Effect<T> {
  return Effect.succeed(value).pipe(Effect.delay(ROUND_TRIP_MS));
}

function linkClosed() {
  return Effect.fail(new RemoteWorkflowError({ cause: new Error("The loopback data channel is closed.") }));
}

class HostLoopbackBridge extends TeamWebRtcBridge {
  constructor(readonly link: LoopbackLink) {
    super();
  }

  override readonly send = (peerId: string, channel: Channel, data: string | ArrayBuffer) =>
    this.link.fromHost(peerId, channel, data);

  override readonly disconnectPeer = (peerId: string) => Effect.sync(() => this.link.hostDisconnect(peerId));
}

class ClientLoopbackBridge extends TeamWebRtcBridge {
  constructor(readonly link: LoopbackLink) {
    super();
  }

  override readonly start = () => Effect.void;

  override readonly prepareSignal = () => Effect.void;

  override readonly connect = (input: { peerId: string; token: string }) =>
    Effect.sync(() => this.link.clientConnect(input.peerId, input.token));

  override readonly disconnect = (hostId: string) => Effect.sync(() => this.link.clientDisconnect(hostId));

  override readonly send = (hostId: string, channel: Channel, data: string | ArrayBuffer) =>
    this.link.fromClient(hostId, channel, data);
}

class LoopbackLink {
  readonly tickets = new Map<string, TicketClaims>();
  readonly peers = new Map<string, HostPeer>();
  readonly host = new HostLoopbackBridge(this);
  readonly client = new ClientLoopbackBridge(this);
  readonly dialListeners = new Set<() => void>();
  dials = 0;
  peerId: string | null = null;
  down = false;
  deadPath = false;

  constructor(
    readonly hostId: string,
    readonly makePeer: (link: LoopbackLink, peerId: string) => HostPeer,
  ) {}

  fromHost(peerId: string, channel: Channel, data: string | ArrayBuffer) {
    if (this.down || peerId !== this.peerId) return linkClosed();
    if (this.deadPath) return Effect.void;
    return Effect.sync(() => this.#deliver(peerId, () => this.client.emit("data", this.hostId, channel, data)));
  }

  fromClient(hostId: string, channel: Channel, data: string | ArrayBuffer) {
    const peerId = this.peerId;
    if (this.down || hostId !== this.hostId || !peerId) return linkClosed();
    if (this.deadPath) return Effect.void;
    return Effect.sync(() => this.#deliver(peerId, () => this.host.emit("data", peerId, channel, data)));
  }

  #deliver(peerId: string, emit: () => void): void {
    setTimeout(() => {
      if (this.peerId === peerId && !this.deadPath) emit();
    }, ROUND_TRIP_MS / 2);
  }

  hostDisconnect(peerId: string): void {
    if (peerId !== this.peerId) return;
    this.#drop();
  }

  clientConnect(hostId: string, token: string): void {
    if (hostId !== this.hostId) return;
    queueMicrotask(() => this.#startDial(token));
  }

  clientDisconnect(hostId: string): void {
    if (hostId !== this.hostId) return;
    this.deadPath = false;
    const peerId = this.peerId;
    this.peerId = null;
    if (peerId) this.#endPeer(peerId);
  }

  #startDial(token: string): void {
    this.#dial(token).catch((error: unknown) =>
      this.client.emit("error", this.hostId, "loopback_dial_failed", String(error), true),
    );
  }

  async #dial(token: string): Promise<void> {
    const claims = this.tickets.get(token);
    if (!claims) {
      this.client.emit("error", this.hostId, "ticket_unknown", "The loopback link has no such ticket.");
      return;
    }
    this.dials += 1;
    for (const listener of this.dialListeners) listener();
    const previous = this.peerId;
    if (previous) this.#endPeer(previous);
    await new Promise((resolveSignal) => setTimeout(resolveSignal, ROUND_TRIP_MS * SIGNAL_ROUND_TRIPS));
    const peerId = `client-peer-${this.dials}`;
    const peer = this.makePeer(this, peerId);
    this.peers.set(peerId, peer);
    this.peerId = peerId;
    await Effect.runPromise(
      peer.incoming({
        hostId: this.hostId,
        connectionId: randomUUID(),
        sessionId: claims.sessionId,
        userId: claims.userId,
        membershipId: claims.membershipId,
        role: claims.role,
        sessionExpiresAt: claims.sessionExpiresAt,
      }),
    );
    if (this.peerId !== peerId) return;
    this.host.emit("connected", peerId, HOST_FINGERPRINTS);
    this.client.emit("connected", this.hostId, CLIENT_FINGERPRINTS);
  }

  #endPeer(peerId: string): void {
    this.host.emit("disconnected", peerId);
    const peer = this.peers.get(peerId);
    this.peers.delete(peerId);
    if (peer) void Effect.runPromise(peer.dispose()).catch(() => undefined);
  }

  #drop(): void {
    const peerId = this.peerId;
    this.peerId = null;
    if (peerId) this.#endPeer(peerId);
    this.client.emit("disconnected", this.hostId);
  }

  cut(): void {
    this.#drop();
  }

  nextDial(): Promise<number> {
    return new Promise((resolveDial) => {
      const listener = () => {
        this.dialListeners.delete(listener);
        resolveDial(performance.now());
      };
      this.dialListeners.add(listener);
    });
  }

  async close(): Promise<void> {
    this.down = true;
    const peers = [...this.peers.values()];
    this.peers.clear();
    await Promise.all(peers.map((peer) => Effect.runPromise(peer.dispose()).catch(() => undefined)));
  }
}

const openWaits = new Set<() => void>();

function until<T>(manager: Manager, read: () => T | null | undefined): Promise<T> {
  return new Promise((resolveValue) => {
    const stop = () => {
      manager.off("changed", check);
      manager.off("syncChanged", check);
      clearInterval(poll);
      openWaits.delete(stop);
    };
    const check = () => {
      const value = read();
      if (value === null || value === undefined) return;
      stop();
      resolveValue(value);
    };
    manager.on("changed", check);
    manager.on("syncChanged", check);
    const poll = setInterval(check, 10);
    openWaits.add(stop);
    check();
  });
}

const summaries: RemoteConnectSummary[] = [];
const summaryListeners = new Set<() => void>();
const spans: TraceSpan[] = [];

function nextSummary(): Promise<RemoteConnectSummary> {
  const seen = summaries.length;
  return new Promise((resolveSummary) => {
    const listener = () => {
      const summary = summaries[seen];
      if (!summary) return;
      summaryListeners.delete(listener);
      resolveSummary(summary);
    };
    summaryListeners.add(listener);
    listener();
  });
}

function spanMs(after: number, name: string): number | null {
  return spans.slice(after).find((span) => span.name === `remote-connect:${name}`)?.durationMs ?? null;
}

const connectTrace = new RemoteConnectTrace(
  (span) => spans.push(span),
  (summary) => {
    summaries.push(summary);
    for (const listener of [...summaryListeners]) listener();
  },
);

const root = await mkdtemp(join(tmpdir(), "openbot-sync-handshake-latency-"));
const userData = join(root, "user-data");
const unused = () => Effect.die(new Error("Not used by this check."));
const agentBrowser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  onChanged: () => () => {},
  onControlChanged: () => () => {},
  onDocumentChanged: () => () => {},
  clearControls: () => {},
  endControl: () => {},
  close: () => Effect.void,
  clearAgentSession: () => Effect.void,
  shareTab: () => undefined,
  unshareThread: () => undefined,
  agentTab: () => null,
};
const teamBrowser: TeamApiBrowser = {
  listTabs: () => [],
  getControlState: () => ({ sessions: [] }),
  open: unused,
  activate: unused,
  navigate: unused,
  reload: unused,
  stop: unused,
  answerPermission: unused,
  takeUserControl: unused,
  startTeach: unused,
  stopTeach: () => [],
  releaseUserControl: () => {},
  releaseUserControlHeldBy: () => {},
  releaseUserControlRefused: () => {},
  close: unused,
  capturePreview: unused,
  setVisible: unused,
  getDisplayState: () => ({ tabs: [], activeTabId: null }),
  loadUrl: unused,
  isPrivate: () => false,
  startView: unused,
  dispatchViewInput: unused,
  copyViewSelection: unused,
  answerViewDialog: unused,
  importSignIn: unused,
  answerHttpSignIn: unused,
  changeElementNotes: unused,
  takeElementNotes: unused,
};
const cipher = {
  encrypt: (value: string) => Buffer.from(value, "utf8"),
  decrypt: (value: Buffer) => value.toString("utf8"),
};
const centralAccount = { createTeamAuthTicket: unused, getEmail: () => "e2e@example.invalid" };

const database = new OpenBotDatabase(userData);
const agentStore = new AgentStore(userData, join(root, "home"), database);
const mailbox = new MailboxStore(userData, agentStore.sharedRoot, agentStore.database);
const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
const team = new TeamStore(join(userData, "openbot-team-server-v2.json"));
let manager: Manager | undefined;
let link: LoopbackLink | undefined;
let clientTransport: InstanceType<typeof TeamWebRtcClientTransport> | undefined;
let agents: AgentService | undefined;
let server: TeamApiServerType | undefined;

try {
  const setup = await step(
    `Join a sync-v1 host over webrtc-v2 with a ${ROUND_TRIP_MS} ms round trip`,
    async () => {
      await runCauseEffect(sidebar.initialize());
      await runCauseEffect(agentStore.initialize());
      await runCauseEffect(mailbox.initialize());
      await runCauseEffect(team.initialize());
      await runCauseEffect(
        agentStore.createAgent({
          name: "Handshake latency fixture",
          description: "Synthetic agent for the handshake latency check",
          avatarSeed: "sync-handshake-latency",
          avatarHue: null,
        }),
      );
      const service = new AgentService({ store: agentStore, mailbox, browser: agentBrowser, sidebarLayout: sidebar });
      agents = service;
      await runCauseEffect(team.configure("E2E Latency Host", OWNER.username, OWNER.password));
      const ownerId = team.getOwnerMemberId();
      const identity = team.getIdentity();
      assert.ok(ownerId && identity, "The host has no owner or identity.");
      server = new TeamApiServer({
        store: team,
        agents: service,
        mailbox,
        browser: teamBrowser,
        sidebarLayout: sidebar,
        appVersion: APP_VERSION,
        channels: service.channels,
        agentCount: () => 1,
      });
      const hostPort = await Effect.runPromise(server.start());
      const serverId = identity.serverId;
      const loopback = new LoopbackLink(
        serverId,
        (owner, peerId) =>
          new TeamWebRtcHostPeer(
            {
              bridge: owner.host,
              store: team,
              appVersion: APP_VERSION,
              transferDirectory: join(root, "host-transfers"),
              verifyClientTicket: (ticket) => {
                const claims = owner.tickets.get(ticket);
                return claims
                  ? Effect.succeed(claims)
                  : Effect.fail(new RemoteWorkflowError({ cause: new Error("Unknown ticket.") }));
              },
            },
            { peerId, hostId: serverId, localApiPort: hostPort },
          ),
      );
      link = loopback;
      const accountUserId = `account-${ownerId}`;
      const transport = new TeamWebRtcClientTransport({
        bridge: loopback.client,
        connectTrace,
        listHosts: () =>
          withRoundTrip([
            {
              hostId: serverId,
              name: identity.serverName,
              logoKey: null,
              devicePublicKey: identity.publicKey,
              keyHandovers: [],
              authEpoch: 1,
              membershipId: ownerId,
              role: "owner" as const,
            },
          ]),
        startSession: (hostId) => withRoundTrip({ sessionId: randomUUID(), hostId, expiresAt: Date.now() + 3_600_000 }),
        issueTicket: (sessionId, clientPublicKey) =>
          Effect.sync(() => {
            const ticket = `ticket-${randomUUID()}`;
            loopback.tickets.set(ticket, {
              sessionId,
              hostId: serverId,
              userId: accountUserId,
              membershipId: ownerId,
              authEpoch: 1,
              sessionExpiresAt: Math.floor(Date.now() / 1_000) + 3_600,
              role: "owner",
              clientPublicKey,
            });
            return { ticket, expiresAt: Date.now() + 60_000, signalUrl: "wss://signal.invalid/v1/connect" };
          }).pipe(Effect.delay(ROUND_TRIP_MS)),
        endSession: () => Effect.void,
        createInvite: unused,
        listInvites: unused,
        previewInvite: unused,
        acceptInvite: unused,
        revokeInvite: unused,
        listMembers: unused,
        updateMember: unused,
        removeMember: unused,
        removeOwnedHost: unused,
        setHostHidden: unused,
        getPrincipalId: () => accountUserId,
        controlPlaneUrl: "https://account.invalid/",
        downloadHostLogo: unused,
        transferDirectory: join(root, "client-transfers"),
      });
      clientTransport = transport;
      transport.pinHostKey(serverId, identity.publicKey);
      const target = new RemoteServerManager(join(userData, "remote-servers.json"), cipher, centralAccount, {
        appVersion: APP_VERSION,
        webrtcTransport: transport,
        getLocalHostId: () => null,
        connectTrace,
      });
      manager = target;
      const firstSummary = nextSummary();
      await runCauseEffect(target.initialize());
      await runCauseEffect(target.awaitHostDirectory());
      await runCauseEffect(target.select(serverId));
      await runCauseEffect(target.startEventConnections());
      const first = await firstSummary;
      await until(target, () => target.sync.agents.values(serverId));
      return { manager: target, loopback, transport, serverId, hostPort, first };
    },
    ({ serverId, hostPort, first }) => ({
      serverId,
      hostPort,
      firstConnect: first,
      compatibilityReads: httpCallCount(hostPort, "GET", TEAM_API_ROUTES.compatibility),
      agentListReads: httpCallCount(hostPort, "GET", TEAM_API_ROUTES.agents.all),
    }),
  );
  const { manager: client, loopback, transport, serverId, hostPort } = setup;
  const compatibilityReads = () => httpCallCount(hostPort, "GET", TEAM_API_ROUTES.compatibility);
  const agentListReads = () => httpCallCount(hostPort, "GET", TEAM_API_ROUTES.agents.all);

  const reconnect = async () => {
    await until(client, () => (client.sync.agents.values(serverId) ? true : null));
    const compatibilityBefore = compatibilityReads();
    const agentsBefore = agentListReads();
    const spansBefore = spans.length;
    const summary = nextSummary();
    loopback.cut();
    const connected = await summary;
    await until(client, () => (client.sync.agents.values(serverId) ? true : null));
    return {
      summary: connected,
      syncedMs: spanMs(spansBefore, "sync"),
      firstRequestMs: spanMs(spansBefore, "first-request"),
      compatibilityReads: compatibilityReads() - compatibilityBefore,
      agentListReads: agentListReads() - agentsBefore,
    };
  };

  const reconnects = await step("Reconnect three times and count the handshake reads", async () => {
    const runs = [];
    for (let index = 0; index < 3; index += 1) runs.push(await reconnect());
    for (const run of runs) {
      assert.equal(run.summary.outcome, "connected");
      assert.equal(run.compatibilityReads, 1, "A reconnect read the compatibility route more than once.");
      assert.equal(run.agentListReads, 0, "A sync-v1 reconnect read GET /v1/agents.");
      assert.equal(run.summary.firstRequest, "ok");
      assert.ok(run.syncedMs !== null, "The connect trace has no sync phase.");
    }
    return runs;
  });
  report.measurements.compatibilityReadsPerReconnect = {
    before: 2,
    after: Math.max(...reconnects.map((run) => run.compatibilityReads)),
  };
  report.measurements.agentListReadsPerSyncConnect = {
    before: 1,
    after: Math.max(...reconnects.map((run) => run.agentListReads)),
  };
  const latencies = reconnects.flatMap((run) => (run.syncedMs === null ? [] : [Math.round(run.syncedMs)]));
  report.measurements.reconnectToSyncedMs = {
    roundTripMs: ROUND_TRIP_MS,
    runs: latencies,
    median: [...latencies].sort((left, right) => left - right)[Math.floor(latencies.length / 2)],
    phases: reconnects.map((run) => run.summary.phases),
  };

  const wakeRecovery = await step("Wake on a dead path and measure the time to a new connection", async () => {
    const dial = loopback.nextDial();
    loopback.deadPath = true;
    const startedAt = performance.now();
    await runCauseEffect(client.wake());
    const dialedAt = await dial;
    await until(client, () => (transport.isConnected(serverId) && client.sync.agents.values(serverId) ? true : null));
    const recoveredMs = Math.round(dialedAt - startedAt);
    const syncedMs = Math.round(performance.now() - startedAt);
    assert.ok(recoveredMs <= WAKE_RECOVERY_LIMIT_MS, `The wake recovery took ${recoveredMs} ms.`);
    return { recoveredMs, syncedMs };
  });

  const previousWake = await step("Probe a dead path with the previous wake timeout for comparison", async () => {
    const dial = loopback.nextDial();
    loopback.deadPath = true;
    const startedAt = performance.now();
    await runCauseEffect(transport.retry(serverId, PREVIOUS_WAKE_PROBE_MS));
    const recoveredMs = Math.round((await dial) - startedAt);
    await until(client, () => (transport.isConnected(serverId) ? true : null));
    assert.ok(recoveredMs >= PREVIOUS_WAKE_PROBE_MS, `The previous wake probe ended after ${recoveredMs} ms.`);
    return { recoveredMs };
  });
  report.measurements.deadPathWakeRecoveryMs = {
    before: previousWake.recoveredMs,
    after: wakeRecovery.recoveredMs,
    afterSynced: wakeRecovery.syncedMs,
  };

  report.passed = true;
} finally {
  for (const stop of [...openWaits]) stop();
  globalThis.fetch = realFetch;
  if (manager) await runCauseEffect(manager.stop()).catch(() => undefined);
  else if (clientTransport) await runCauseEffect(clientTransport.stop()).catch(() => undefined);
  if (link) await link.close();
  if (server) await Effect.runPromise(server.stop()).catch(() => undefined);
  if (agents) await runCauseEffect(agents.stop()).catch(() => undefined);
  database.close();
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report.measurements, null, 2)}\nReport: ${join(OUT, "report.json")}\n`);
}

if (!report.passed) process.exitCode = 1;
