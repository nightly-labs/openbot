import { generateKeyPairSync, randomBytes, randomUUID, sign } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type DynamicRecord, isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import {
  TEAM_WEB_CLIENT_PROTOCOL,
  teamCapabilitiesForProtocol,
  teamCapabilityLists,
} from "@openbot/contracts/team-protocol/current";
import type { SyncClientMessage } from "@openbot/contracts/team-protocol/sync-v1";
import { TEAM_PROTOCOL_V10 } from "@openbot/contracts/team-protocol/v10";
import {
  decodeTeamProtocolV2AuthFrame,
  encodeTeamProtocolV2Frame,
  TEAM_PROTOCOL_V2_CHANNELS,
  type TeamProtocolV2AuthFrame,
  teamProtocolV2AuthenticationTranscript,
} from "@openbot/contracts/team-protocol/webrtc-framing";
import type { ServerWebSocket } from "bun";
import { plugin } from "bun";
import { Effect } from "effect";
import { createRemoteTeamPeer, type RemoteTeamConnectionUpdate } from "../packages/team-client/src/remote-peer";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";
import type { TeamApiBrowser } from "../src/main/team-api/dependencies";
import type { TeamApiServer as TeamApiServerType } from "../src/main/team-api-server";

const REPORT_DIRECTORY = join(process.cwd(), ".openbot-build", "fast-sync-connect-e2e");
const REPORT_FILE = join(REPORT_DIRECTORY, "report.json");
const APP_VERSION = "0.0.0-e2e";
const ROUND_TRIP_MS = 60;
const SIGNAL_ROUND_TRIPS = 2;
const AGENTS = 10;
const RECONNECTS = 5;
const COLD_CONNECTS = 3;
const REQUIRED_RECONNECT_REDUCTION = 0.4;
const FIRST_RETRY_LIMIT_MS = 400;
const OUTAGE_WINDOW_MS = 2_500;
const OUTAGE_ATTEMPT_LIMIT = 4;
const SECURITY_WAIT_MS = 3_000;
const EARLY_EVENT_WAIT_MS = 5_000;
const SHARED_CLIENT_FINGERPRINT = "SHARED-CLIENT-FINGERPRINT";
const SHARED_HOST_FINGERPRINT = "SHARED-HOST-FINGERPRINT";
const OWNER = { username: "owner-user", password: "owner-password-123" };
const CLIENT_FINGERPRINTS = { localFingerprint: "client-fingerprint", remoteFingerprint: "host-fingerprint" };
const HOST_FINGERPRINTS = { localFingerprint: "host-fingerprint", remoteFingerprint: "client-fingerprint" };

delete process.env.ELECTRON_RENDERER_URL;

plugin({
  name: "fast-sync-connect-electron-boundary",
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

const { RemoteConnectTrace } = await import("../src/main/remote-connect-trace");
const { RemoteServerManager } = await import("../src/main/remote-server-manager");
const { RemoteWorkflowError } = await import("../src/main/remote-service-effects");
const { TeamApiServer } = await import("../src/main/team-api-server");
const { TeamStore } = await import("../src/main/team-store");
const { TeamWebRtcBridge } = await import("../src/main/team-webrtc-bridge");
const { TeamWebRtcClientTransport } = await import("../src/main/team-webrtc-client-transport");
const { TeamWebRtcHostPeer } = await import("../src/main/team-webrtc-host-peer");

type HostPeer = InstanceType<typeof TeamWebRtcHostPeer>;
type Manager = InstanceType<typeof RemoteServerManager>;
type Channel = "rpc" | "events" | "files" | "desktop";
type Mode = "legacy" | "fast";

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

interface WireFrame {
  at: number;
  direction: "toHost" | "toClient";
  channel: Channel;
  data: string;
}

interface Check {
  name: string;
  passed: boolean;
  detail: string;
}

const checks: Check[] = [];

function check(name: string, passed: boolean, detail: string): void {
  checks.push({ name, passed, detail });
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.floor(sorted.length / 2)] ?? Number.NaN;
}

function delay(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(done, ms));
}

async function waitFor(condition: () => boolean, limitMs: number): Promise<boolean> {
  const deadline = performance.now() + limitMs;
  while (performance.now() < deadline) {
    if (condition()) return true;
    await delay(10);
  }
  return condition();
}

function withRoundTrip<T>(value: T): Effect.Effect<T> {
  return Effect.succeed(value).pipe(Effect.delay(ROUND_TRIP_MS));
}

function linkClosed() {
  return Effect.fail(new RemoteWorkflowError({ cause: new Error("The loopback data channel is closed.") }));
}

function jsonRecord(data: string): DynamicRecord | null {
  try {
    const value: DynamicRecord | string | number | boolean | null = JSON.parse(data);
    return isDynamicRecord(value) ? value : null;
  } catch {
    return null;
  }
}

function authFrame(data: string): TeamProtocolV2AuthFrame | null {
  try {
    return decodeTeamProtocolV2AuthFrame(data);
  } catch {
    return null;
  }
}

function legacyAuthComplete(data: string): string {
  const frame = authFrame(data);
  if (frame?.type !== "auth-complete") return data;
  return encodeTeamProtocolV2Frame({
    version: 2,
    type: "auth-complete",
    clientNonce: frame.clientNonce,
    hostNonce: frame.hostNonce,
  });
}

function syncSubscribeCollection(data: string): string | null {
  const frame = jsonRecord(data);
  if (frame?.type !== "event-control" || !isDynamicRecord(frame.control)) return null;
  const control = frame.control;
  return control.type === "sync-subscribe" && isString(control.collection) ? control.collection : null;
}

function requestPath(data: string): string | null {
  const frame = jsonRecord(data);
  if (frame?.type !== "request" || !isDynamicRecord(frame.payload)) return null;
  return isString(frame.payload.path) ? frame.payload.path : null;
}

function requestHasCapabilities(data: string): boolean {
  const frame = jsonRecord(data);
  return frame?.type === "request" && isDynamicRecord(frame.payload) && frame.payload.capabilities !== undefined;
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
  readonly frames: WireFrame[] = [];
  readonly attempts: number[] = [];
  dials = 0;
  openAt = 0;
  peerId: string | null = null;
  down = false;
  refuse = false;
  holdConfirmation = false;
  earlyEvents = 0;
  #holding = false;

  constructor(
    readonly hostId: string,
    readonly mode: Mode,
    readonly makePeer: (link: LoopbackLink, peerId: string) => HostPeer,
  ) {}

  fromHost(peerId: string, channel: Channel, data: string | ArrayBuffer) {
    if (this.down || peerId !== this.peerId) return linkClosed();
    if (isString(data)) this.frames.push({ at: performance.now(), direction: "toClient", channel, data });
    const emit = () => {
      if (channel === "events" && this.#holding) this.earlyEvents += 1;
      this.client.emit("data", this.hostId, channel, data);
    };
    if (this.holdConfirmation && channel === "rpc" && isString(data) && authFrame(data)?.type === "auth-confirmed") {
      this.holdConfirmation = false;
      return Effect.sync(() => {
        this.#holding = true;
        void holdUntilEarlyEvents(() => this.earlyEvents).then(() => {
          this.#holding = false;
          if (this.peerId === peerId) emit();
        });
      });
    }
    return Effect.sync(() => this.#deliver(peerId, emit));
  }

  fromClient(hostId: string, channel: Channel, data: string | ArrayBuffer) {
    const peerId = this.peerId;
    if (this.down || hostId !== this.hostId || !peerId) return linkClosed();
    const wire = this.mode === "legacy" && channel === "rpc" && isString(data) ? legacyAuthComplete(data) : data;
    if (isString(wire)) this.frames.push({ at: performance.now(), direction: "toHost", channel, data: wire });
    return Effect.sync(() => this.#deliver(peerId, () => this.host.emit("data", peerId, channel, wire)));
  }

  #deliver(peerId: string, emit: () => void): void {
    setTimeout(() => {
      if (this.peerId === peerId) emit();
    }, ROUND_TRIP_MS / 2);
  }

  hostDisconnect(peerId: string): void {
    if (peerId !== this.peerId) return;
    this.#drop();
  }

  clientConnect(hostId: string, token: string): void {
    if (hostId !== this.hostId) return;
    this.attempts.push(performance.now());
    queueMicrotask(() => {
      if (this.refuse) {
        this.client.emit("error", this.hostId, "connection_failed", "The loopback host is down.", true);
        return;
      }
      this.#dial(token).catch((error: unknown) =>
        this.client.emit("error", this.hostId, "loopback_dial_failed", String(error), true),
      );
    });
  }

  clientDisconnect(hostId: string): void {
    if (hostId !== this.hostId) return;
    const peerId = this.peerId;
    this.peerId = null;
    if (peerId) this.#endPeer(peerId);
  }

  async #dial(token: string): Promise<void> {
    const claims = this.tickets.get(token);
    if (!claims) {
      this.client.emit("error", this.hostId, "ticket_unknown", "The loopback link has no such ticket.");
      return;
    }
    this.dials += 1;
    const previous = this.peerId;
    if (previous) this.#endPeer(previous);
    await delay(ROUND_TRIP_MS * SIGNAL_ROUND_TRIPS);
    const peerId = `${this.mode}-peer-${this.dials}`;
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
    this.openAt = performance.now();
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

  async close(): Promise<void> {
    this.down = true;
    const peers = [...this.peers.values()];
    this.peers.clear();
    await Promise.all(peers.map((peer) => Effect.runPromise(peer.dispose()).catch(() => undefined)));
  }
}

async function holdUntilEarlyEvents(earlyEvents: () => number): Promise<void> {
  await waitFor(() => earlyEvents() > 0, EARLY_EVENT_WAIT_MS);
  await delay(ROUND_TRIP_MS);
}

async function changeHostUntil(done: () => boolean): Promise<void> {
  const service = agents;
  const agent = service?.listAgents()[0];
  if (!service || !agent) return;
  const deadline = performance.now() + EARLY_EVENT_WAIT_MS;
  for (let change = 1; !done() && performance.now() < deadline; change += 1) {
    await runCauseEffect(service.updateAgent({ agentId: agent.id, description: `Early event ${change}` }));
    await delay(ROUND_TRIP_MS);
  }
}

function channelOfLabel(label: string): Channel | null {
  if (label === TEAM_PROTOCOL_V2_CHANNELS.rpc) return "rpc";
  if (label === TEAM_PROTOCOL_V2_CHANNELS.events) return "events";
  if (label === TEAM_PROTOCOL_V2_CHANNELS.files) return "files";
  return label === "openbot.remote-desktop.signal.v1" ? "desktop" : null;
}

function sdpWithFingerprint(fingerprint: string): string {
  return `v=0\r\na=fingerprint:sha-256 ${fingerprint}\r\n`;
}

class SharedDataChannel {
  readyState: "connecting" | "open" | "closed" = "connecting";
  binaryType = "arraybuffer";
  bufferedAmount = 0;
  bufferedAmountLowThreshold = 0;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string | ArrayBuffer }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onbufferedamountlow: (() => void) | null = null;

  constructor(
    readonly label: string,
    readonly connection: SharedPeerConnection,
  ) {}

  send(data: string | ArrayBuffer): void {
    if (this.readyState !== "open") throw new Error("The loopback data channel is closed.");
    sharedLink?.fromClient(this.label, data);
  }

  close(): void {
    if (this.readyState === "closed") return;
    this.readyState = "closed";
    this.onclose?.();
  }

  addEventListener(): void {}

  removeEventListener(): void {}
}

class SharedPeerConnection {
  connectionState: "new" | "connected" | "closed" = "new";
  iceConnectionState = "new";
  iceGatheringState = "complete";
  signalingState = "stable";
  localDescription: { type: string; sdp: string } | null = null;
  remoteDescription: { type: string; sdp: string } | null = null;
  sctp = null;
  onicecandidate: (() => void) | null = null;
  ondatachannel: (() => void) | null = null;
  onicecandidateerror: (() => void) | null = null;
  onicegatheringstatechange: (() => void) | null = null;
  oniceconnectionstatechange: (() => void) | null = null;
  onconnectionstatechange: (() => void) | null = null;
  readonly channels = new Map<string, SharedDataChannel>();

  createDataChannel(label: string): SharedDataChannel {
    const channel = new SharedDataChannel(label, this);
    this.channels.set(label, channel);
    return channel;
  }

  async createOffer() {
    return { type: "offer", sdp: sdpWithFingerprint(SHARED_CLIENT_FINGERPRINT) };
  }

  async setLocalDescription(description: { type: string; sdp: string }): Promise<void> {
    this.localDescription = description;
  }

  async setRemoteDescription(description: { type: string; sdp: string }): Promise<void> {
    this.remoteDescription = description;
    await sharedLink?.open(this);
  }

  setConfiguration(): void {}

  async addIceCandidate(): Promise<void> {}

  restartIce(): void {}

  async getStats() {
    return new Map<string, never>();
  }

  close(): void {
    this.connectionState = "closed";
    for (const channel of this.channels.values()) channel.close();
  }
}

class SharedHostBridge extends TeamWebRtcBridge {
  constructor(readonly link: SharedHostLink) {
    super();
  }

  override readonly send = (peerId: string, channel: Channel, data: string | ArrayBuffer) =>
    this.link.fromHost(peerId, channel, data);

  override readonly disconnectPeer = (peerId: string) => Effect.sync(() => this.link.hostDisconnect(peerId));
}

class SharedHostLink {
  readonly tickets = new Map<string, TicketClaims>();
  readonly bridge = new SharedHostBridge(this);
  readonly toClient: Array<{ channel: Channel; data: string; early: boolean }> = [];
  readonly toHost: Array<{ channel: Channel; data: string }> = [];
  readonly peers: HostPeer[] = [];
  claims: TicketClaims | null = null;
  connection: SharedPeerConnection | null = null;
  peerId: string | null = null;
  opens = 0;
  hostDisconnects = 0;
  holdConfirmation = false;
  earlyEvents = 0;
  #holding = false;

  constructor(readonly host: HostContext) {}

  async open(connection: SharedPeerConnection): Promise<void> {
    const claims = this.claims;
    if (!claims) throw new Error("The shared loopback link has no ticket.");
    this.opens += 1;
    const peerId = `shared-peer-${this.opens}`;
    const peer = hostPeer(this.host, this.bridge, peerId, this.tickets);
    this.peers.push(peer);
    this.connection = connection;
    this.peerId = peerId;
    await Effect.runPromise(
      peer.incoming({
        hostId: this.host.serverId,
        connectionId: randomUUID(),
        sessionId: claims.sessionId,
        userId: claims.userId,
        membershipId: claims.membershipId,
        role: claims.role,
        sessionExpiresAt: claims.sessionExpiresAt,
      }),
    );
    this.bridge.emit("connected", peerId, {
      localFingerprint: SHARED_HOST_FINGERPRINT,
      remoteFingerprint: SHARED_CLIENT_FINGERPRINT,
    });
    connection.connectionState = "connected";
    connection.onconnectionstatechange?.();
    for (const channel of connection.channels.values()) {
      channel.readyState = "open";
      channel.onopen?.();
    }
  }

  fromClient(label: string, data: string | ArrayBuffer): void {
    const channel = channelOfLabel(label);
    const peerId = this.peerId;
    if (!channel || !peerId) return;
    if (isString(data)) this.toHost.push({ channel, data });
    setTimeout(() => {
      if (this.peerId === peerId) this.bridge.emit("data", peerId, channel, data);
    }, ROUND_TRIP_MS / 2);
  }

  fromHost(peerId: string, channel: Channel, data: string | ArrayBuffer) {
    if (peerId !== this.peerId) return linkClosed();
    const deliver = () => {
      if (this.peerId !== peerId) return;
      if (channel === "events" && this.#holding) this.earlyEvents += 1;
      if (isString(data)) this.toClient.push({ channel, data, early: this.#holding });
      const label = channel === "desktop" ? "openbot.remote-desktop.signal.v1" : TEAM_PROTOCOL_V2_CHANNELS[channel];
      this.connection?.channels.get(label)?.onmessage?.({ data });
    };
    if (this.holdConfirmation && channel === "rpc" && isString(data) && authFrame(data)?.type === "auth-confirmed") {
      this.holdConfirmation = false;
      return Effect.sync(() => {
        this.#holding = true;
        this.bridge.emit(
          "data",
          peerId,
          "events",
          JSON.stringify({ version: 2, type: "event-ack", throughSequence: 0 }),
        );
        void changeHostUntil(() => !this.#holding || this.earlyEvents > 0);
        void holdUntilEarlyEvents(() => this.earlyEvents).then(() => {
          this.#holding = false;
          deliver();
        });
      });
    }
    return Effect.sync(() => {
      setTimeout(deliver, ROUND_TRIP_MS / 2);
    });
  }

  hostDisconnect(peerId: string): void {
    if (peerId === this.peerId) this.hostDisconnects += 1;
  }

  async close(): Promise<void> {
    this.peerId = null;
    await Promise.all(this.peers.map((peer) => Effect.runPromise(peer.dispose()).catch(() => undefined)));
  }
}

let sharedLink: SharedHostLink | null = null;
Object.assign(globalThis, { RTCPeerConnection: SharedPeerConnection });

class CaptureBridge extends TeamWebRtcBridge {
  readonly sent: Array<{ channel: Channel; data: string }> = [];
  disconnected = false;

  override readonly send = (_peerId: string, channel: Channel, data: string | ArrayBuffer) =>
    Effect.sync(() => {
      if (isString(data)) this.sent.push({ channel, data });
    });

  override readonly disconnectPeer = () =>
    Effect.sync(() => {
      this.disconnected = true;
    });
}

const connectTrace = new RemoteConnectTrace(
  () => undefined,
  () => undefined,
);
const root = await mkdtemp(join(tmpdir(), "openbot-fast-sync-connect-"));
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
const managers: Manager[] = [];
const links: LoopbackLink[] = [];
const securityPeers: HostPeer[] = [];
let agents: AgentService | undefined;
let server: TeamApiServerType | undefined;
interface FastSyncReport {
  roundTripMs: number;
  signalRoundTrips: number;
  legacy?: Awaited<ReturnType<typeof measureMode>>;
  fast?: Awaited<ReturnType<typeof measureMode>>;
  outage?: Awaited<ReturnType<typeof measureOutage>>;
  earlyEvents?: {
    desktop: Awaited<ReturnType<typeof measureDesktopEarlyEvents>>;
    shared: Awaited<ReturnType<typeof measureSharedPeerEarlyEvents>>;
  };
  inlineCapabilityAck?: Awaited<ReturnType<typeof measureSharedPeerInlineCapabilities>>;
  reductions?: { reconnectOpenToSynced: number; reconnectCutToSynced: number; coldConnect: number };
  security?: Awaited<ReturnType<typeof runSecurityCase>>[];
  checks?: Check[];
  passed?: boolean;
}

const result: FastSyncReport = { roundTripMs: ROUND_TRIP_MS, signalRoundTrips: SIGNAL_ROUND_TRIPS };

interface HostContext {
  serverId: string;
  ownerId: string;
  accountUserId: string;
  hostPort: number;
  serverName: string;
  publicKey: string;
}

function hostPeer(
  host: HostContext,
  bridge: InstanceType<typeof TeamWebRtcBridge>,
  peerId: string,
  tickets: Map<string, TicketClaims>,
) {
  return new TeamWebRtcHostPeer(
    {
      bridge,
      store: team,
      appVersion: APP_VERSION,
      transferDirectory: join(root, "host-transfers"),
      verifyClientTicket: (ticket) => {
        const claims = tickets.get(ticket);
        return claims
          ? Effect.succeed(claims)
          : Effect.fail(new RemoteWorkflowError({ cause: new Error("Unknown ticket.") }));
      },
    },
    { peerId, hostId: host.serverId, localApiPort: host.hostPort },
  );
}

function ownerClaims(host: HostContext, clientPublicKey: string): TicketClaims {
  return {
    sessionId: randomUUID(),
    hostId: host.serverId,
    userId: host.accountUserId,
    membershipId: host.ownerId,
    authEpoch: 1,
    sessionExpiresAt: Math.floor(Date.now() / 1_000) + 3_600,
    role: "owner",
    clientPublicKey,
  };
}

function startClient(host: HostContext, mode: Mode, label: string) {
  const link = new LoopbackLink(host.serverId, mode, (owner, peerId) =>
    hostPeer(host, owner.host, peerId, owner.tickets),
  );
  links.push(link);
  mkdirSync(join(root, label), { recursive: true });
  const transport = new TeamWebRtcClientTransport({
    bridge: link.client,
    connectTrace,
    listHosts: () =>
      withRoundTrip([
        {
          hostId: host.serverId,
          name: host.serverName,
          logoKey: null,
          devicePublicKey: host.publicKey,
          keyHandovers: [],
          authEpoch: 1,
          membershipId: host.ownerId,
          role: "owner" as const,
        },
      ]),
    startSession: (hostId) => withRoundTrip({ sessionId: randomUUID(), hostId, expiresAt: Date.now() + 3_600_000 }),
    issueTicket: (sessionId, clientPublicKey) =>
      Effect.sync(() => {
        const ticket = `ticket-${randomUUID()}`;
        link.tickets.set(ticket, { ...ownerClaims(host, clientPublicKey), sessionId });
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
    getPrincipalId: () => host.accountUserId,
    controlPlaneUrl: "https://account.invalid/",
    downloadHostLogo: unused,
    transferDirectory: join(root, `${label}-client-transfers`),
  });
  transport.pinHostKey(host.serverId, host.publicKey);
  const manager = new RemoteServerManager(join(root, label, "remote-servers.json"), cipher, centralAccount, {
    appVersion: APP_VERSION,
    webrtcTransport: transport,
    getLocalHostId: () => null,
    connectTrace,
  });
  managers.push(manager);
  const waiters = new Set<() => void>();
  manager.sync.agents.onSynced((id) => {
    if (id !== host.serverId) return;
    for (const wake of [...waiters]) wake();
  });
  const nextSynced = () =>
    new Promise<number>((done, fail) => {
      const timer = setTimeout(() => {
        waiters.delete(wake);
        fail(new Error(`The ${label} client did not sync agents within 30 s.`));
      }, 30_000);
      const wake = () => {
        clearTimeout(timer);
        waiters.delete(wake);
        done(performance.now());
      };
      waiters.add(wake);
    });
  const connect = async () => {
    const startedAt = performance.now();
    const synced = nextSynced();
    await runCauseEffect(manager.initialize());
    await runCauseEffect(manager.awaitHostDirectory());
    await runCauseEffect(manager.select(host.serverId));
    await runCauseEffect(manager.startEventConnections());
    return Math.round((await synced) - startedAt);
  };
  return { link, manager, nextSynced, connect };
}

function authFramesAfter(link: LoopbackLink, since: number, type: TeamProtocolV2AuthFrame["type"]) {
  return link.frames
    .filter((frame) => frame.at >= since && frame.channel === "rpc")
    .map((frame) => authFrame(frame.data))
    .filter((frame): frame is TeamProtocolV2AuthFrame => frame?.type === type);
}

async function measureMode(host: HostContext, mode: Mode) {
  const client = startClient(host, mode, mode);
  const coldConnects = [await client.connect()];
  await delay(300);
  const reconnects = [];
  for (let index = 0; index < RECONNECTS; index += 1) {
    const synced = client.nextSynced();
    const attemptsBefore = client.link.attempts.length;
    const cutAt = performance.now();
    client.link.cut();
    const syncedAt = await synced;
    await delay(300);
    const firstAttempt = client.link.attempts[attemptsBefore] ?? Number.NaN;
    const toHost = client.link.frames.filter((frame) => frame.at >= cutAt && frame.direction === "toHost");
    const completion = authFramesAfter(client.link, cutAt, "auth-complete")[0];
    const confirmation = authFramesAfter(client.link, cutAt, "auth-confirmed")[0];
    const inlineCollections =
      completion?.type === "auth-complete"
        ? (completion.sync ?? []).flatMap((message) => (message.type === "sync-subscribe" ? [message.collection] : []))
        : [];
    reconnects.push({
      cutToSyncedMs: Math.round(syncedAt - cutAt),
      cutToFirstAttemptMs: Math.round(firstAttempt - cutAt),
      openToSyncedMs: Math.round(syncedAt - client.link.openAt),
      inlineSync: completion?.type === "auth-complete" ? (completion.sync ?? []) : [],
      inlineCollections,
      confirmationKeys: confirmation ? Object.keys(confirmation).sort() : [],
      compatibilityStatus:
        confirmation?.type === "auth-confirmed" ? (confirmation.compatibility?.status ?? null) : null,
      initialSyncAccepted: confirmation?.type === "auth-confirmed" ? confirmation.initialSyncAccepted === true : false,
      compatibilityRequests: toHost.filter((frame) => requestPath(frame.data) === TEAM_API_ROUTES.compatibility).length,
      nonCompatibilityRequests: toHost.filter((frame) => {
        const path = requestPath(frame.data);
        return path !== null && path !== TEAM_API_ROUTES.compatibility;
      }).length,
      requestsWithCapabilities: toHost.filter((frame) => requestHasCapabilities(frame.data)).length,
      eventSubscribes: toHost.flatMap((frame) => {
        const collection = syncSubscribeCollection(frame.data);
        return collection ? [collection] : [];
      }),
    });
  }
  await runCauseEffect(client.manager.stop()).catch(() => undefined);
  await client.link.close();
  for (let index = 1; index < COLD_CONNECTS; index += 1) {
    const cold = startClient(host, mode, `${mode}-cold-${index}`);
    coldConnects.push(await cold.connect());
    await runCauseEffect(cold.manager.stop()).catch(() => undefined);
    await cold.link.close();
  }
  return {
    coldConnects,
    coldConnectMs: Math.min(...coldConnects),
    reconnects,
    fastestOpenToSyncedMs: Math.min(...reconnects.map((run) => run.openToSyncedMs)),
    medianOpenToSyncedMs: median(reconnects.map((run) => run.openToSyncedMs)),
    medianCutToSyncedMs: median(reconnects.map((run) => run.cutToSyncedMs)),
  };
}

async function measureOutage(host: HostContext) {
  const client = startClient(host, "fast", "outage");
  await client.connect();
  await delay(300);
  const attemptsBefore = client.link.attempts.length;
  client.link.refuse = true;
  const cutAt = performance.now();
  client.link.cut();
  await delay(OUTAGE_WINDOW_MS);
  const attempts = client.link.attempts.slice(attemptsBefore).map((at) => Math.round(at - cutAt));
  const synced = client.nextSynced();
  client.link.refuse = false;
  const recoveredMs = Math.round((await synced) - cutAt);
  await runCauseEffect(client.manager.stop()).catch(() => undefined);
  await client.link.close();
  return {
    attemptsInWindow: attempts,
    gaps: attempts.map((at, index) => at - (attempts[index - 1] ?? 0)),
    recoveredMs,
  };
}

async function measureDesktopEarlyEvents(host: HostContext) {
  const client = startClient(host, "fast", "early-desktop");
  client.link.holdConfirmation = true;
  const connectMs = await client.connect();
  await delay(300);
  const outcome = { connectMs, earlyEvents: client.link.earlyEvents, dials: client.link.dials };
  await runCauseEffect(client.manager.stop()).catch(() => undefined);
  await client.link.close();
  return outcome;
}

function eventSequence(data: string): number | null {
  const frame = jsonRecord(data);
  return frame?.type === "event" && typeof frame.sequence === "number" ? frame.sequence : null;
}

function ackedThrough(frames: readonly { channel: Channel; data: string }[]): number {
  let through = 0;
  for (const frame of frames) {
    const record = frame.channel === "events" ? jsonRecord(frame.data) : null;
    if (record?.type === "event-ack" && typeof record.throughSequence === "number")
      through = Math.max(through, record.throughSequence);
  }
  return through;
}

async function measureSharedPeerEarlyEvents(host: HostContext) {
  const signal = Bun.serve<{ id: number }>({
    port: 0,
    hostname: "127.0.0.1",
    fetch(request, bunServer) {
      if (bunServer.upgrade(request, { data: { id: 1 } })) return undefined;
      return new Response("upgrade required", { status: 426 });
    },
    websocket: {
      message(socket: ServerWebSocket<{ id: number }>, message) {
        const frame = jsonRecord(String(message));
        if (frame?.type === "hello")
          socket.send(
            JSON.stringify({
              type: "ready",
              version: 1,
              connectionId: "shared-connection",
              resumeToken: "shared-resume",
              iceServers: [{ urls: "stun:127.0.0.1:9" }],
            }),
          );
        if (frame?.type === "offer")
          socket.send(
            JSON.stringify({
              type: "answer",
              version: 1,
              connectionId: "shared-connection",
              channel: "team",
              sdp: sdpWithFingerprint(SHARED_HOST_FINGERPRINT),
            }),
          );
      },
    },
  });
  const link = new SharedHostLink(host);
  sharedLink = link;
  const updates: RemoteTeamConnectionUpdate[] = [];
  let teamEvents = 0;
  let syncEvents = 0;
  const peer = createRemoteTeamPeer(
    {
      current: {
        async getBootstrap(_hostId, clientPublicKey) {
          const sessionId = randomUUID();
          const ticket = `ticket-${randomUUID()}`;
          const claims = { ...ownerClaims(host, clientPublicKey), sessionId };
          link.tickets.set(ticket, claims);
          link.claims = claims;
          return { sessionId, signalUrl: `ws://127.0.0.1:${signal.port}/`, ticket };
        },
        async endSession() {},
        async onConnectionUpdate(update) {
          updates.push(update);
        },
        async onTeamEvent() {
          teamEvents += 1;
        },
        async onSyncEvent() {
          syncEvents += 1;
        },
      },
    },
    { clientKind: "phone" },
  );
  link.holdConfirmation = true;
  const connected = await Promise.race([
    peer.execute({ id: "shared-connect", type: "connect", hostId: host.serverId, hostPublicKey: host.publicKey }).then(
      () => "connected",
      (error: unknown) => (error instanceof Error ? error.message : String(error)),
    ),
    delay(EARLY_EVENT_WAIT_MS * 2).then(() => "timeout"),
  ]);
  const toClient = () => link.toClient;
  const toHost = () => link.toHost;
  const earlySequences = toClient().flatMap((frame) => {
    const sequence = frame.channel === "events" && frame.early ? eventSequence(frame.data) : null;
    return sequence === null ? [] : [sequence];
  });
  const lastEarly = Math.max(0, ...earlySequences);
  const replayed = await waitFor(() => ackedThrough(toHost()) >= lastEarly, EARLY_EVENT_WAIT_MS);
  await delay(500);
  const outcome = {
    connected,
    earlyFrames: toClient().filter((frame) => frame.channel === "events" && frame.early).length,
    earlySequences,
    replayed,
    ackedThrough: ackedThrough(toHost()),
    eventsDelivered: toClient().flatMap((frame) => {
      const sequence = frame.channel === "events" ? eventSequence(frame.data) : null;
      return sequence === null ? [] : [sequence];
    }),
    teamEvents,
    syncEvents,
    opens: link.opens,
    hostDisconnects: link.hostDisconnects,
    states: updates.map((update) => update.state),
  };
  await Promise.race([peer.dispose().catch(() => undefined), delay(SECURITY_WAIT_MS)]);
  await link.close();
  sharedLink = null;
  signal.stop(true);
  return outcome;
}

async function measureSharedPeerInlineCapabilities(host: HostContext) {
  const signal = Bun.serve<{ id: number }>({
    port: 0,
    hostname: "127.0.0.1",
    fetch(request, bunServer) {
      if (bunServer.upgrade(request, { data: { id: 1 } })) return undefined;
      return new Response("upgrade required", { status: 426 });
    },
    websocket: {
      message(socket: ServerWebSocket<{ id: number }>, message) {
        const frame = jsonRecord(String(message));
        if (frame?.type === "hello")
          socket.send(
            JSON.stringify({
              type: "ready",
              version: 1,
              connectionId: "shared-inline-cap-connection",
              resumeToken: "shared-inline-cap-resume",
              iceServers: [{ urls: "stun:127.0.0.1:9" }],
            }),
          );
        if (frame?.type === "offer")
          socket.send(
            JSON.stringify({
              type: "answer",
              version: 1,
              connectionId: "shared-inline-cap-connection",
              channel: "team",
              sdp: sdpWithFingerprint(SHARED_HOST_FINGERPRINT),
            }),
          );
      },
    },
  });
  const link = new SharedHostLink(host);
  sharedLink = link;
  let knownProtocol: number | undefined = TEAM_PROTOCOL_V10;
  const peer = createRemoteTeamPeer(
    {
      current: {
        async getBootstrap(_hostId, clientPublicKey) {
          const sessionId = randomUUID();
          const ticket = `ticket-${randomUUID()}`;
          const claims = { ...ownerClaims(host, clientPublicKey), sessionId };
          link.tickets.set(ticket, claims);
          link.claims = claims;
          return { sessionId, signalUrl: `ws://127.0.0.1:${signal.port}/`, ticket };
        },
        async endSession() {},
        async onConnectionUpdate() {},
        async onTeamEvent() {},
        async onSyncEvent() {},
      },
    },
    {
      clientProtocol: TEAM_WEB_CLIENT_PROTOCOL,
      clientKind: "web",
      wireSavings: true,
      conditionalReads: true,
      syncOnlyReload: true,
      hostProtocols: {
        get: () => knownProtocol,
        set: (_hostId, protocol) => {
          knownProtocol = protocol;
        },
      },
    },
  );
  const connected = await peer.execute({
    id: "shared-inline-connect",
    type: "connect",
    hostId: host.serverId,
    hostPublicKey: host.publicKey,
  });
  const firstRead = await peer.execute({
    id: "shared-inline-read",
    type: "request",
    method: "GET",
    path: TEAM_API_ROUTES.agents.all,
    body: null,
  });
  const rpcRequests = link.toHost.filter((frame) => frame.channel === "rpc" && requestPath(frame.data) !== null);
  const outcome = {
    connectedOk: connected.ok,
    readOk: firstRead.ok,
    readStatus: firstRead.status ?? null,
    rpcRequests: rpcRequests.length,
    requestsWithCapabilities: rpcRequests.filter((frame) => requestHasCapabilities(frame.data)).length,
  };
  await Promise.race([peer.dispose().catch(() => undefined), delay(SECURITY_WAIT_MS)]);
  await link.close();
  sharedLink = null;
  signal.stop(true);
  return outcome;
}

interface SecurityCase {
  name: string;
  expectAccepted: boolean;
  frames: (input: { clientNonce: string; hostNonce: () => string | null }) => string[];
  initSignature: "valid" | "wrong-key" | "none";
}

async function runSecurityCase(host: HostContext, item: SecurityCase) {
  const bridge = new CaptureBridge();
  const tickets = new Map<string, TicketClaims>();
  const peerId = `security-${item.name}`;
  const peer = hostPeer(host, bridge, peerId, tickets);
  securityPeers.push(peer);
  const keys = generateKeyPairSync("ed25519", {
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  const wrongKeys = generateKeyPairSync("ed25519", {
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  const claims = ownerClaims(host, keys.publicKey);
  const ticket = `ticket-${randomUUID()}`;
  tickets.set(ticket, claims);
  await Effect.runPromise(
    peer.incoming({
      hostId: host.serverId,
      connectionId: randomUUID(),
      sessionId: claims.sessionId,
      userId: claims.userId,
      membershipId: claims.membershipId,
      role: claims.role,
      sessionExpiresAt: claims.sessionExpiresAt,
    }),
  );
  bridge.emit("connected", peerId, HOST_FINGERPRINTS);
  const clientNonce = randomBytes(32).toString("base64url");
  const transcript = teamProtocolV2AuthenticationTranscript({
    hostId: host.serverId,
    sessionId: claims.sessionId,
    ticket,
    clientPublicKey: keys.publicKey,
    clientNonce,
    clientFingerprint: CLIENT_FINGERPRINTS.localFingerprint,
    hostFingerprint: CLIENT_FINGERPRINTS.remoteFingerprint,
  });
  const signingKey = item.initSignature === "wrong-key" ? wrongKeys.privateKey : keys.privateKey;
  const initFrame = encodeTeamProtocolV2Frame({
    version: 2,
    type: "auth-init",
    ticket,
    clientPublicKey: keys.publicKey,
    clientNonce,
    signature: sign(null, Buffer.from(transcript), signingKey).toString("base64url"),
  });
  const hostNonce = () => {
    for (const frame of bridge.sent) {
      const decoded = frame.channel === "rpc" ? authFrame(frame.data) : null;
      if (decoded?.type === "auth-ready") return decoded.hostNonce;
    }
    return null;
  };
  if (item.initSignature !== "none") {
    bridge.emit("data", peerId, "rpc", initFrame);
    await waitFor(() => hostNonce() !== null || bridge.disconnected, SECURITY_WAIT_MS);
  }
  for (const frame of item.frames({ clientNonce, hostNonce })) bridge.emit("data", peerId, "rpc", frame);
  const confirmed = () =>
    bridge.sent.some((frame) => frame.channel === "rpc" && authFrame(frame.data)?.type === "auth-confirmed");
  const syncSent = () => bridge.sent.some((frame) => frame.channel === "events" && frame.data.includes('"sync-'));
  if (item.expectAccepted) await waitFor(() => confirmed() && syncSent(), SECURITY_WAIT_MS * 2);
  else await waitFor(() => bridge.disconnected, SECURITY_WAIT_MS);
  await delay(500);
  const confirmation = bridge.sent
    .map((frame) => (frame.channel === "rpc" ? authFrame(frame.data) : null))
    .find((frame) => frame?.type === "auth-confirmed");
  const outcome = {
    name: item.name,
    disconnected: bridge.disconnected,
    confirmed: confirmed(),
    compatibilityLeaked: bridge.sent.some((frame) => frame.data.includes('"compatibility"')),
    eventFrames: bridge.sent.filter((frame) => frame.channel === "events").length,
    syncSent: syncSent(),
    compatibilityStatus: confirmation?.type === "auth-confirmed" ? (confirmation.compatibility?.status ?? null) : null,
    initialSyncAccepted: confirmation?.type === "auth-confirmed" ? confirmation.initialSyncAccepted === true : false,
  };
  await Effect.runPromise(peer.dispose()).catch(() => undefined);
  return outcome;
}

function inlineAuthComplete(
  clientNonce: string,
  hostNonce: string,
  sync: SyncClientMessage[],
  capabilities?: readonly (string | number)[],
): string {
  const lists = teamCapabilityLists(TEAM_PROTOCOL_V10, teamCapabilitiesForProtocol(TEAM_PROTOCOL_V10));
  return JSON.stringify({
    version: 2,
    type: "auth-complete",
    clientNonce,
    hostNonce,
    compatibilityRequest: { ...lists, ...(capabilities ? { capabilities } : {}), client: "desktop" },
    sync,
  });
}

try {
  await runCauseEffect(sidebar.initialize());
  await runCauseEffect(agentStore.initialize());
  await runCauseEffect(mailbox.initialize());
  await runCauseEffect(team.initialize());
  for (let index = 0; index < AGENTS; index += 1) {
    await runCauseEffect(
      agentStore.createAgent({
        name: `Agent ${index}`,
        description: `Fixture agent ${index}`,
        avatarSeed: `fast-sync-${index}`,
        avatarHue: null,
      }),
    );
  }
  agents = new AgentService({ store: agentStore, mailbox, browser: agentBrowser, sidebarLayout: sidebar });
  await runCauseEffect(team.configure("E2E Fast Sync Host", OWNER.username, OWNER.password));
  const ownerId = team.getOwnerMemberId();
  const identity = team.getIdentity();
  if (!ownerId || !identity) throw new Error("The host has no owner or identity.");
  server = new TeamApiServer({
    store: team,
    agents,
    mailbox,
    browser: teamBrowser,
    sidebarLayout: sidebar,
    appVersion: APP_VERSION,
    channels: agents.channels,
    agentCount: () => AGENTS,
  });
  const host: HostContext = {
    serverId: identity.serverId,
    ownerId,
    accountUserId: `account-${ownerId}`,
    hostPort: await Effect.runPromise(server.start()),
    serverName: identity.serverName,
    publicKey: identity.publicKey,
  };

  const legacy = await measureMode(host, "legacy");
  const fast = await measureMode(host, "fast");
  const outage = await measureOutage(host);
  result.legacy = legacy;
  result.fast = fast;
  result.outage = outage;
  const desktopEarly = await measureDesktopEarlyEvents(host);
  const sharedEarly = await measureSharedPeerEarlyEvents(host);
  const sharedInlineCaps = await measureSharedPeerInlineCapabilities(host);
  result.earlyEvents = { desktop: desktopEarly, shared: sharedEarly };
  result.inlineCapabilityAck = sharedInlineCaps;
  check(
    "desktop reads events that arrive before auth-confirmed and syncs",
    desktopEarly.earlyEvents > 0 && desktopEarly.dials === 1,
    JSON.stringify(desktopEarly),
  );
  check(
    "shared peer replays events that arrive before auth-confirmed once and stays connected",
    sharedEarly.connected === "connected" &&
      sharedEarly.earlySequences.length > 0 &&
      sharedEarly.replayed &&
      sharedEarly.ackedThrough === Math.max(...sharedEarly.eventsDelivered) &&
      sharedEarly.teamEvents + sharedEarly.syncEvents === sharedEarly.eventsDelivered.length &&
      sharedEarly.opens === 1 &&
      sharedEarly.hostDisconnects === 0 &&
      !sharedEarly.states.includes("offline"),
    JSON.stringify(sharedEarly),
  );

  const reconnectReduction = 1 - fast.fastestOpenToSyncedMs / legacy.fastestOpenToSyncedMs;
  const coldReduction = 1 - fast.coldConnectMs / legacy.coldConnectMs;
  result.reductions = {
    reconnectOpenToSynced: Number(reconnectReduction.toFixed(3)),
    reconnectCutToSynced: Number((1 - fast.medianCutToSyncedMs / legacy.medianCutToSyncedMs).toFixed(3)),
    coldConnect: Number(coldReduction.toFixed(3)),
  };
  check(
    "warm reconnect open-to-synced is at least 40% faster",
    reconnectReduction >= REQUIRED_RECONNECT_REDUCTION,
    `fastest of ${RECONNECTS}: legacy ${legacy.fastestOpenToSyncedMs} ms, fast ${fast.fastestOpenToSyncedMs} ms`,
  );
  check(
    "cold connect is faster",
    fast.coldConnectMs < legacy.coldConnectMs,
    `fastest of ${COLD_CONNECTS}: legacy ${legacy.coldConnectMs} ms, fast ${fast.coldConnectMs} ms`,
  );
  const firstRetry = fast.reconnects[0]?.cutToFirstAttemptMs ?? Number.NaN;
  check("first retry after a live drop is fast", firstRetry <= FIRST_RETRY_LIMIT_MS, `${firstRetry} ms`);
  check(
    "fast reconnects use inline compatibility and inline sync",
    fast.reconnects.every(
      (run) =>
        run.compatibilityStatus === 200 &&
        run.initialSyncAccepted &&
        run.compatibilityRequests === 0 &&
        run.inlineCollections.length > 0,
    ),
    JSON.stringify(
      fast.reconnects.map(({ compatibilityStatus, initialSyncAccepted, compatibilityRequests }) => ({
        compatibilityStatus,
        initialSyncAccepted,
        compatibilityRequests,
      })),
    ),
  );
  check(
    "fast reconnects omit capability lists on post-auth requests",
    fast.reconnects.every((run) => run.nonCompatibilityRequests > 0 && run.requestsWithCapabilities === 0),
    JSON.stringify(
      fast.reconnects.map(({ nonCompatibilityRequests, requestsWithCapabilities }) => ({
        nonCompatibilityRequests,
        requestsWithCapabilities,
      })),
    ),
  );
  check(
    "shared peer with wireSavings omits capability list on first RPC after inline auth-confirmed",
    sharedInlineCaps.connectedOk &&
      sharedInlineCaps.readOk &&
      sharedInlineCaps.readStatus === 200 &&
      sharedInlineCaps.rpcRequests === 1 &&
      sharedInlineCaps.requestsWithCapabilities === 0,
    JSON.stringify(sharedInlineCaps),
  );
  check(
    "fast reconnects do not subscribe twice",
    fast.reconnects.every((run) =>
      run.eventSubscribes.every((collection) => !run.inlineCollections.includes(collection)),
    ),
    JSON.stringify(fast.reconnects.map((run) => ({ inline: run.inlineCollections, events: run.eventSubscribes }))),
  );
  check(
    "old host or old client wire falls back to compatibility request and events subscribe",
    legacy.reconnects.every(
      (run) =>
        run.confirmationKeys.join(",") === "clientNonce,hostNonce,type,version" &&
        run.compatibilityRequests > 0 &&
        run.eventSubscribes.length > 0 &&
        run.inlineSync.length === 0,
    ),
    JSON.stringify(
      legacy.reconnects.map(({ confirmationKeys, compatibilityRequests, eventSubscribes }) => ({
        confirmationKeys,
        compatibilityRequests,
        eventSubscribes,
      })),
    ),
  );
  check(
    "a down host is not retried in a tight loop",
    outage.attemptsInWindow.length > 0 &&
      outage.attemptsInWindow.length <= OUTAGE_ATTEMPT_LIMIT &&
      (outage.attemptsInWindow[0] ?? Number.POSITIVE_INFINITY) <= FIRST_RETRY_LIMIT_MS &&
      outage.gaps.slice(2).every((gap) => gap >= 400),
    JSON.stringify(outage),
  );

  const sync = fast.reconnects.find((run) => run.inlineSync.length > 0)?.inlineSync ?? [];
  const securityCases: SecurityCase[] = [
    {
      name: "inline-auth-complete-without-auth-init",
      expectAccepted: false,
      initSignature: "none",
      frames: ({ clientNonce }) => [inlineAuthComplete(clientNonce, randomBytes(32).toString("base64url"), sync)],
    },
    {
      name: "inline-auth-complete-after-bad-signature",
      expectAccepted: false,
      initSignature: "wrong-key",
      frames: ({ clientNonce, hostNonce }) => [
        inlineAuthComplete(clientNonce, hostNonce() ?? randomBytes(32).toString("base64url"), sync),
      ],
    },
    {
      name: "inline-auth-complete-with-wrong-host-nonce",
      expectAccepted: false,
      initSignature: "valid",
      frames: ({ clientNonce }) => [inlineAuthComplete(clientNonce, randomBytes(32).toString("base64url"), sync)],
    },
    {
      name: "malformed-inline-compatibility-request",
      expectAccepted: false,
      initSignature: "valid",
      frames: ({ clientNonce, hostNonce }) => [inlineAuthComplete(clientNonce, hostNonce() ?? "", sync, [1])],
    },
    {
      name: "valid-inline-auth-complete",
      expectAccepted: true,
      initSignature: "valid",
      frames: ({ clientNonce, hostNonce }) => [inlineAuthComplete(clientNonce, hostNonce() ?? "", sync)],
    },
  ];
  const security = [];
  for (const item of securityCases) security.push(await runSecurityCase(host, item));
  result.security = security;
  check("security cases have inline sync to send", sync.length > 0, `${sync.length} messages`);
  for (const outcome of security) {
    const accepted = outcome.name === "valid-inline-auth-complete";
    check(
      `security ${outcome.name}`,
      accepted
        ? outcome.confirmed && outcome.compatibilityStatus === 200 && outcome.initialSyncAccepted && outcome.syncSent
        : outcome.disconnected && !outcome.confirmed && !outcome.compatibilityLeaked && outcome.eventFrames === 0,
      JSON.stringify(outcome),
    );
  }
} catch (error) {
  check("run", false, error instanceof Error ? (error.stack ?? error.message) : String(error));
} finally {
  for (const manager of managers) await runCauseEffect(manager.stop()).catch(() => undefined);
  for (const link of links) await link.close();
  for (const peer of securityPeers) await Effect.runPromise(peer.dispose()).catch(() => undefined);
  if (server) await Effect.runPromise(server.stop()).catch(() => undefined);
  if (agents) await runCauseEffect(agents.stop()).catch(() => undefined);
  database.close();
  await rm(root, { recursive: true, force: true });
  result.checks = checks;
  result.passed = checks.length > 0 && checks.every((item) => item.passed);
  mkdirSync(REPORT_DIRECTORY, { recursive: true });
  writeFileSync(REPORT_FILE, `${JSON.stringify(result, null, 2)}\n`);
  process.stdout.write(
    `${JSON.stringify({ reductions: result.reductions, checks }, null, 2)}\nReport: ${REPORT_FILE}\n`,
  );
}

if (result.passed !== true) process.exitCode = 1;
process.exit();
