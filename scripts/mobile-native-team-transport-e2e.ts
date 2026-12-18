import { mock } from "bun:test";
import assert from "node:assert/strict";
import { randomUUID, webcrypto } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { TextDecoder as NodeTextDecoder } from "node:util";
import type { AgentEvent, ClientAgentSummary } from "@openbot/contracts/ipc";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { SIGNAL_PROTOCOL_VERSION } from "@openbot/contracts/signal-protocol/messages";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { TEAM_PROTOCOL_V2_CHANNELS } from "@openbot/contracts/team-protocol/webrtc-framing";
import { plugin, type ServerWebSocket } from "bun";
import { Effect } from "effect";
import { RTCPeerConnection as LibDataChannelPeerConnection } from "node-datachannel/polyfill";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";
import type { TeamApiBrowser } from "../src/main/team-api/dependencies";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "mobile-native-team-transport-e2e");
const MOBILE = join(ROOT, "apps", "mobile", "src");
const APP_VERSION = "0.0.0-e2e";
const STEP_DEADLINE_MS = 30_000;
const OWNER = { username: "owner-user", password: "owner-password-123" };
const REPLY_CHUNKS = 60;
const STUN_PLACEHOLDER = [{ urls: "stun:127.0.0.1:9" }];

delete process.env.ELECTRON_RENDERER_URL;

plugin({
  name: "mobile-native-team-transport-electron-boundary",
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

const secureStore = new Map<string, string>();
const nativeWebRtc = { registerGlobalsCalls: 0 };
let phoneConnection: PhoneConnection | undefined;

class PhoneConnection extends LibDataChannelPeerConnection {
  failed = false;
  readonly firstCandidate = new Promise<void>((resolveCandidate) => {
    this.addEventListener("icecandidate", () => resolveCandidate(), { once: true });
  });

  override get connectionState() {
    return this.failed ? "failed" : super.connectionState;
  }

  override async setLocalDescription(description: RTCSessionDescriptionInit) {
    phoneConnection = this;
    await super.setLocalDescription(description);
    await this.firstCandidate;
  }
}

mock.module("expo-secure-store", () => ({
  getItem: (key: string) => secureStore.get(key) ?? null,
  setItem: (key: string, value: string) => {
    secureStore.set(key, value);
  },
  setItemAsync: async (key: string, value: string) => {
    secureStore.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    secureStore.delete(key);
  },
}));
mock.module("react-native", () => ({
  NativeModules: { WebRTCModule: {} },
  AppState: { currentState: "active", addEventListener: () => ({ remove: () => undefined }) },
  Platform: { OS: "ios", select: (options: { ios?: unknown; default?: unknown }) => options.ios ?? options.default },
}));
mock.module("react-native-webrtc", () => ({
  registerGlobals: () => {
    nativeWebRtc.registerGlobalsCalls += 1;
    Object.defineProperty(globalThis, "RTCPeerConnection", {
      configurable: true,
      writable: true,
      value: PhoneConnection,
    });
  },
}));
mock.module("expo-crypto", () => ({
  getRandomValues: <T extends Uint8Array>(array: T) => webcrypto.getRandomValues(array),
  randomUUID: () => randomUUID(),
}));
mock.module("expo-file-system", () => ({
  File: class {
    constructor() {
      throw new Error("This check sends no files.");
    }
  },
  FileMode: { ReadOnly: "r" },
}));
mock.module("expo-network", () => ({
  NetworkStateType: { NONE: "NONE", WIFI: "WIFI" },
  addNetworkStateListener: () => ({ remove: () => undefined }),
}));
mock.module(join(MOBILE, "shared", "lib", "text.ts"), () => ({
  currentText: () => ({ t: (key: string) => key }),
}));

const { TeamApiServer } = await import("../src/main/team-api-server");
const { TeamStore } = await import("../src/main/team-store");
const { TeamWebRtcBridge } = await import("../src/main/team-webrtc-bridge");
const { TeamWebRtcHostPeer } = await import("../src/main/team-webrtc-host-peer");
const { RemoteWorkflowError } = await import("../src/main/remote-service-effects");

type HostPeer = InstanceType<typeof TeamWebRtcHostPeer>;
type Channel = "rpc" | "events" | "files" | "desktop";

interface Step {
  name: string;
  passed: boolean;
  ms?: number;
  detail?: unknown;
  error?: string;
}

const report: {
  passed: boolean;
  transport: string;
  unverified: string[];
  steps: Step[];
  counts?: unknown;
} = {
  passed: false,
  transport:
    "apps/mobile native-team-transport.ts (the phone transport in the React Native runtime) with libdatachannel WebRTC in place of react-native-webrtc",
  unverified: [
    "react-native-webrtc itself and Hermes. libdatachannel (node-datachannel) gives the real ICE, DTLS and SCTP data channels here; the phone build and its native WebRTC module are checked on a device.",
    "The account service and the production Signal. A local Signal stand-in relays hello, ready, offer, answer and ICE candidates as the Signal protocol defines; the ticket check is the host's own verifyClientTicket.",
    "File upload and download, the browser view and the remote desktop streams over the native transport.",
    "ServerConnection, the webViewTeamTransport flag, the saved flag value and the automatic switch to the web view. They are React state in the app.",
  ],
  steps: [],
};

async function step<T>(name: string, run: () => Promise<T>, describe: (value: T) => unknown = (value) => value) {
  process.stdout.write(`- ${name}\n`);
  const started = performance.now();
  let deadline: ReturnType<typeof setTimeout> | undefined;
  try {
    const value = await Promise.race([
      run(),
      new Promise<never>((_, reject) => {
        deadline = setTimeout(() => reject(new Error(`No result within ${STEP_DEADLINE_MS} ms.`)), STEP_DEADLINE_MS);
      }),
    ]);
    report.steps.push({ name, passed: true, ms: Math.round(performance.now() - started), detail: describe(value) });
    return value;
  } catch (error) {
    report.steps.push({
      name,
      passed: false,
      ms: Math.round(performance.now() - started),
      error: error instanceof Error ? (error.stack ?? error.message) : String(error),
    });
    throw error;
  } finally {
    clearTimeout(deadline);
  }
}

interface Waiter {
  test: () => boolean;
  resolve: () => void;
}
const waiters = new Set<Waiter>();
function changed(): void {
  for (const waiter of [...waiters])
    if (waiter.test()) {
      waiters.delete(waiter);
      waiter.resolve();
    }
}
function until(test: () => boolean): Promise<void> {
  if (test()) return Promise.resolve();
  return new Promise((resolveWait) => waiters.add({ test, resolve: resolveWait }));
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

const counts = {
  tickets: 0,
  signalSockets: 0,
  hostPeers: 0,
  hostDisconnects: 0,
  offers: 0,
  earlyCandidates: 0,
  candidates: 0,
  sessionEnds: 0,
};

function channelKind(label: string): Channel | null {
  if (label === TEAM_PROTOCOL_V2_CHANNELS.rpc) return "rpc";
  if (label === TEAM_PROTOCOL_V2_CHANNELS.events) return "events";
  if (label === TEAM_PROTOCOL_V2_CHANNELS.files) return "files";
  if (label === "openbot.remote-desktop.signal.v1") return "desktop";
  return null;
}

function sdpFingerprint(sdp: string | undefined): string {
  const fingerprint = sdp
    ?.match(/^a=fingerprint:sha-256\s+([^\r\n]+)$/imu)?.[1]
    ?.trim()
    .toUpperCase();
  if (!fingerprint) throw new Error("The SDP has no DTLS fingerprint.");
  return fingerprint;
}

interface SocketData {
  link: HostLink | null;
}

const links = new Map<string, HostLink>();
const resumeLinks = new Map<string, HostLink>();
const tickets = new Map<string, TicketClaims>();

class HostBridge extends TeamWebRtcBridge {
  override readonly send = (peerId: string, channel: Channel, data: string | ArrayBuffer) => {
    const link = links.get(peerId);
    if (link?.open) return Effect.sync(() => link.send(channel, data));
    return Effect.fail(new RemoteWorkflowError({ cause: new Error("The data channel is closed.") }));
  };

  override readonly disconnectPeer = (peerId: string) => Effect.sync(() => links.get(peerId)?.close());
}

const hostBridge = new HostBridge();
let makeHostPeer: (peerId: string) => HostPeer = () => {
  throw new Error("The host is not ready.");
};

class HostLink {
  readonly peerId = `host-peer-${counts.hostPeers + 1}`;
  readonly connection = new LibDataChannelPeerConnection({ iceServers: [] });
  readonly channels = new Map<Channel, RTCDataChannel>();
  readonly queued: { channel: Channel; data: string | ArrayBuffer }[] = [];
  socket: ServerWebSocket<SocketData>;
  hostPeer: HostPeer | null = null;
  ready = false;
  open = false;
  closed = false;

  constructor(
    socket: ServerWebSocket<SocketData>,
    readonly claims: TicketClaims,
    readonly connectionId: string,
  ) {
    this.socket = socket;
    counts.hostPeers += 1;
    links.set(this.peerId, this);
    this.connection.onicecandidate = (event) => {
      const candidate = event.candidate;
      if (!candidate?.candidate || this.closed) return;
      this.signal({
        type: "ice-candidate",
        version: SIGNAL_PROTOCOL_VERSION,
        connectionId,
        channel: "team",
        candidate: candidate.candidate,
        sdpMid: candidate.sdpMid ?? null,
        sdpMLineIndex: candidate.sdpMLineIndex ?? null,
      });
    };
    this.connection.ondatachannel = (event) => {
      const channel = event.channel;
      const kind = channelKind(channel.label);
      if (!kind) return;
      channel.binaryType = "arraybuffer";
      this.channels.set(kind, channel);
      channel.onmessage = (message) => this.receive(kind, message.data);
      channel.onclose = () => this.lost();
      channel.onopen = () => void this.opened();
      if (channel.readyState === "open") void this.opened();
    };
    this.connection.onconnectionstatechange = () => {
      const state = this.connection.connectionState;
      if (state === "failed" || state === "closed" || state === "disconnected") this.lost();
    };
  }

  signal(message: unknown): void {
    if (this.socket.readyState === 1) this.socket.send(JSON.stringify(message));
  }

  receivedOffer = false;

  async offer(sdp: string): Promise<void> {
    this.receivedOffer = true;
    counts.offers += 1;
    await this.connection.setRemoteDescription({ type: "offer", sdp });
    const answer = await this.connection.createAnswer();
    await this.connection.setLocalDescription(answer);
    this.signal({
      type: "answer",
      version: SIGNAL_PROTOCOL_VERSION,
      connectionId: this.connectionId,
      channel: "team",
      sdp: this.connection.localDescription?.sdp ?? answer.sdp,
    });
  }

  async candidate(candidate: string, sdpMid: string | null, sdpMLineIndex: number | null): Promise<void> {
    counts.candidates += 1;
    if (!this.receivedOffer) counts.earlyCandidates += 1;
    await this.connection.addIceCandidate({ candidate, sdpMid, sdpMLineIndex });
  }

  async opened(): Promise<void> {
    const kinds: Channel[] = ["rpc", "events", "files", "desktop"];
    if (this.open || !kinds.every((kind) => this.channels.get(kind)?.readyState === "open")) return;
    this.open = true;
    const hostPeer = makeHostPeer(this.peerId);
    this.hostPeer = hostPeer;
    await Effect.runPromise(
      hostPeer.incoming({
        hostId: this.claims.hostId,
        connectionId: this.connectionId,
        sessionId: this.claims.sessionId,
        userId: this.claims.userId,
        membershipId: this.claims.membershipId,
        role: this.claims.role,
        sessionExpiresAt: this.claims.sessionExpiresAt,
      }),
    );
    hostBridge.emit("connected", this.peerId, {
      localFingerprint: sdpFingerprint(this.connection.localDescription?.sdp),
      remoteFingerprint: sdpFingerprint(this.connection.remoteDescription?.sdp),
    });
    this.ready = true;
    for (const { channel, data } of this.queued.splice(0)) hostBridge.emit("data", this.peerId, channel, data);
  }

  receive(channel: Channel, data: unknown): void {
    if (!isString(data) && !(data instanceof ArrayBuffer)) return;
    if (!this.ready) this.queued.push({ channel, data });
    else hostBridge.emit("data", this.peerId, channel, data);
  }

  send(channel: Channel, data: string | ArrayBuffer): void {
    const target = this.channels.get(channel);
    if (target?.readyState !== "open") return;
    if (isString(data)) target.send(data);
    else target.send(data);
  }

  lost(): void {
    if (this.closed) return;
    this.closed = true;
    this.open = false;
    counts.hostDisconnects += 1;
    links.delete(this.peerId);
    changed();
    hostBridge.emit("disconnected", this.peerId);
    const hostPeer = this.hostPeer;
    this.hostPeer = null;
    if (hostPeer) void Effect.runPromise(hostPeer.dispose()).catch(() => undefined);
    try {
      this.connection.close();
    } catch {}
  }

  close(): void {
    this.lost();
    try {
      this.socket.close();
    } catch {}
  }
}

interface SignalStandInMessage {
  type: string;
  token: string | null;
  sdp: string | null;
  candidate: string | null;
  sdpMid: string | null;
  sdpMLineIndex: number | null;
}

function signalMessage(raw: string | Buffer): SignalStandInMessage | null {
  let value: unknown;
  try {
    value = JSON.parse(String(raw));
  } catch {
    return null;
  }
  if (!isDynamicRecord(value) || !isString(value.type)) return null;
  const text = (field: unknown) => (isString(field) ? field : null);
  return {
    type: value.type,
    token: text(value.token),
    sdp: text(value.sdp),
    candidate: text(value.candidate),
    sdpMid: text(value.sdpMid),
    sdpMLineIndex: typeof value.sdpMLineIndex === "number" ? value.sdpMLineIndex : null,
  };
}

const signal = Bun.serve<SocketData>({
  port: 0,
  hostname: "127.0.0.1",
  fetch(request, server) {
    counts.signalSockets += 1;
    if (server.upgrade(request, { data: { link: null } })) return undefined;
    return new Response("upgrade required", { status: 426 });
  },
  websocket: {
    message(socket, raw) {
      const message = signalMessage(raw);
      if (!message) return;
      if (message.type === "hello" && message.token) {
        const resumed = resumeLinks.get(message.token);
        if (resumed && !resumed.closed) {
          resumed.socket = socket;
          socket.data.link = resumed;
          socket.send(
            JSON.stringify({
              type: "ready",
              version: SIGNAL_PROTOCOL_VERSION,
              connectionId: resumed.connectionId,
              resumeToken: message.token,
              iceServers: STUN_PLACEHOLDER,
            }),
          );
          return;
        }
        const claims = tickets.get(message.token);
        if (!claims) {
          socket.send(
            JSON.stringify({
              type: "error",
              version: SIGNAL_PROTOCOL_VERSION,
              code: "authentication_required",
              message: "Unknown ticket.",
            }),
          );
          return;
        }
        const link = new HostLink(socket, claims, randomUUID());
        const resumeToken = `resume-${randomUUID()}`;
        resumeLinks.set(resumeToken, link);
        socket.data.link = link;
        socket.send(
          JSON.stringify({
            type: "ready",
            version: SIGNAL_PROTOCOL_VERSION,
            connectionId: link.connectionId,
            resumeToken,
            iceServers: STUN_PLACEHOLDER,
          }),
        );
        return;
      }
      const link = socket.data.link;
      if (!link || link.closed) return;
      if (message.type === "offer" && message.sdp) void link.offer(message.sdp).catch(() => link.close());
      else if (message.type === "ice-candidate" && message.candidate)
        void link.candidate(message.candidate, message.sdpMid, message.sdpMLineIndex).catch(() => undefined);
      else if (message.type === "disconnect") link.close();
    },
  },
});
const signalUrl = `ws://127.0.0.1:${signal.port}/v1/connect`;

interface ConnectionUpdate {
  hostId: string;
  state: string;
  message: string | null;
}

interface PhoneClient {
  connect(hostId: string, hostPublicKey: string): Promise<{ kept: boolean }>;
  newPage(): void;
  request<T>(method: string, path: string, decode: (value: unknown) => T): Promise<T>;
}

interface PhoneTransport {
  client: PhoneClient;
  setActive(active: boolean): void;
  close(): void;
}

interface PhoneHandlers {
  onTeamEvent(hostId: string, event: unknown): void;
  onSyncEvent(hostId: string, value: unknown): void;
  onConnectionUpdate(update: ConnectionUpdate): void;
  onDiagnostic(step: string, detail: string | undefined): void;
  onPhase(phase: string): void;
  onMembershipChanged(): Promise<void>;
  onAccountProfileChanged(): Promise<void>;
  onNetworkRestored(): void;
  onNewPage(): void;
}

type CreatePhoneTransport = (
  hostId: string,
  directory: unknown,
  handlers: { current: PhoneHandlers },
  options: { endsSession: boolean },
) => PhoneTransport | null;

function isNativeTransportModule(value: unknown): value is {
  createNativeTeamTransport: CreatePhoneTransport;
  nativeTeamTransportAvailable: boolean;
} {
  return (
    isDynamicRecord(value) &&
    typeof value.createNativeTeamTransport === "function" &&
    typeof value.nativeTeamTransportAvailable === "boolean"
  );
}

function isDecoderModule(value: unknown): value is {
  StrictUtf8Decoder: new (label?: string, options?: { fatal?: boolean }) => { decode(input?: Uint8Array): string };
} {
  return isDynamicRecord(value) && typeof value.StrictUtf8Decoder === "function";
}

function isAgentList(value: unknown): value is ClientAgentSummary[] {
  return Array.isArray(value) && value.every((agent) => isDynamicRecord(agent) && isString(agent.id));
}

function agentsOf(body: unknown): ClientAgentSummary[] {
  if (isAgentList(body)) return body;
  if (isDynamicRecord(body) && isAgentList(body.agents)) return body.agents;
  throw new Error("The host did not answer with an agent list.");
}

function decoderCorpus(): Uint8Array[] {
  const encoder = new TextEncoder();
  return [
    encoder.encode(""),
    encoder.encode("plain ascii"),
    encoder.encode("Zażółć gęślą jaźń 🙂 日本語 ✓"),
    encoder.encode("\u{10FFFF}\u{1F600}ࠀ߿"),
    new Uint8Array([0xef, 0xbb, 0xbf, 0x41]),
    new Uint8Array([0xc0, 0x80]),
    new Uint8Array([0xe0, 0x80, 0x80]),
    new Uint8Array([0xed, 0xa0, 0x80]),
    new Uint8Array([0xf4, 0x90, 0x80, 0x80]),
    new Uint8Array([0xf0, 0x9f, 0x98]),
    new Uint8Array([0x80]),
    new Uint8Array([0xff, 0x41]),
  ];
}

function decodeOutcome(decode: () => string): string {
  try {
    return `ok:${decode()}`;
  } catch {
    return "error";
  }
}

const root = await mkdtemp(join(tmpdir(), "openbot-mobile-native-transport-"));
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

const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const database = new OpenBotDatabase(userData);
const agentStore = new AgentStore(userData, join(root, "home"), database);
const mailbox = new MailboxStore(userData, agentStore.sharedRoot, agentStore.database);
const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
const team = new TeamStore(join(userData, "openbot-team-server-v2.json"));
let server: InstanceType<typeof TeamApiServer> | undefined;
const opened: { phone: PhoneTransport | null } = { phone: null };

interface PhoneLog {
  updates: ConnectionUpdate[];
  deltas: { messageId: string; delta: string; revision: number }[];
  diagnostics: string[];
  phases: string[];
  newPages: number;
}

const phoneLog: PhoneLog = { updates: [], deltas: [], diagnostics: [], phases: [], newPages: 0 };
const handlers: PhoneHandlers = {
  onTeamEvent: (_hostId, event) => {
    const agentEvent = isDynamicRecord(event) && event.type === "agent-event" ? event.event : event;
    if (
      isDynamicRecord(agentEvent) &&
      agentEvent.type === "conversation-delta" &&
      isString(agentEvent.messageId) &&
      isString(agentEvent.delta) &&
      typeof agentEvent.revision === "number"
    )
      phoneLog.deltas.push({ messageId: agentEvent.messageId, delta: agentEvent.delta, revision: agentEvent.revision });
    changed();
  },
  onSyncEvent: () => undefined,
  onConnectionUpdate: (update) => {
    phoneLog.updates.push({ hostId: update.hostId, state: update.state, message: update.message });
    changed();
  },
  onDiagnostic: (diagnostic) => {
    phoneLog.diagnostics.push(diagnostic);
  },
  onPhase: (phase) => {
    phoneLog.phases.push(phase);
  },
  onMembershipChanged: async () => undefined,
  onAccountProfileChanged: async () => undefined,
  onNetworkRestored: () => undefined,
  onNewPage: () => {
    phoneLog.newPages += 1;
  },
};
const lastState = () => phoneLog.updates.at(-1)?.state ?? null;

try {
  const decoderModule = await import(join(MOBILE, "features", "workspace", "model", "strict-utf8-decoder.ts"));
  if (!isDecoderModule(decoderModule)) throw new Error("strict-utf8-decoder.ts has no StrictUtf8Decoder.");
  const { StrictUtf8Decoder } = decoderModule;

  await step("The strict UTF-8 decoder of the phone runtime decodes as TextDecoder does", async () => {
    const different = decoderCorpus().flatMap((bytes, index) => {
      const expected = decodeOutcome(() => new NodeTextDecoder("utf-8", { fatal: true }).decode(bytes));
      const actual = decodeOutcome(() => new StrictUtf8Decoder("utf-8", { fatal: true }).decode(bytes));
      const expectedLoose = decodeOutcome(() => new NodeTextDecoder("utf-8").decode(bytes));
      const actualLoose = decodeOutcome(() => new StrictUtf8Decoder("utf-8").decode(bytes));
      return expected === actual && expectedLoose === actualLoose
        ? []
        : [{ index, expected, actual, expectedLoose, actualLoose }];
    });
    assert.deepEqual(different, []);
    return { cases: decoderCorpus().length };
  });

  Reflect.deleteProperty(globalThis, "TextDecoder");
  Reflect.deleteProperty(globalThis, "RTCPeerConnection");

  const setup = await step(
    "Start a host and connect the phone over the native transport",
    async () => {
      await runCauseEffect(sidebar.initialize());
      await runCauseEffect(agentStore.initialize());
      await runCauseEffect(mailbox.initialize());
      await runCauseEffect(team.initialize());
      const agent = await runCauseEffect(
        agentStore.createAgent({
          name: "Native transport fixture",
          description: "Synthetic agent for the native transport check",
          avatarSeed: "mobile-native-transport",
          avatarHue: null,
        }),
      );
      const service = new AgentService({ store: agentStore, mailbox, browser: agentBrowser, sidebarLayout: sidebar });
      await runCauseEffect(team.configure("E2E Native Transport Host", OWNER.username, OWNER.password));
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
      makeHostPeer = (peerId) =>
        new TeamWebRtcHostPeer(
          {
            bridge: hostBridge,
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
          { peerId, hostId: serverId, localApiPort: hostPort },
        );
      const directory = {
        createBootstrap: (hostId: string, clientPublicKey: string, existingSessionId: string | null) =>
          Effect.sync(() => {
            const sessionId = existingSessionId ?? randomUUID();
            const ticket = `ticket-${randomUUID()}`;
            counts.tickets += 1;
            tickets.set(ticket, {
              sessionId,
              hostId,
              userId: `account-${ownerId}`,
              membershipId: ownerId,
              authEpoch: 1,
              sessionExpiresAt: Math.floor(Date.now() / 1_000) + 3_600,
              role: "owner",
              clientPublicKey,
            });
            return { sessionId, signalUrl, ticket };
          }),
        startSession: () => Effect.succeed(randomUUID()),
        endSession: () =>
          Effect.sync(() => {
            counts.sessionEnds += 1;
            changed();
          }),
      };
      const transportModule = await import(
        join(MOBILE, "features", "workspace", "components", "native-team-transport.ts")
      );
      if (!isNativeTransportModule(transportModule)) throw new Error("native-team-transport.ts changed its exports.");
      assert.equal(transportModule.nativeTeamTransportAvailable, true, "The native WebRTC module is not seen.");
      const transport = transportModule.createNativeTeamTransport(
        serverId,
        directory,
        { current: handlers },
        { endsSession: true },
      );
      assert.ok(transport, "The native transport did not start.");
      opened.phone = transport;
      transport.setActive(true);
      const connected = await transport.client.connect(serverId, identity.publicKey);
      await until(() => lastState() === "online");
      assert.equal(nativeWebRtc.registerGlobalsCalls, 1, "react-native-webrtc globals were not registered once.");
      assert.equal(
        globalThis.TextDecoder,
        StrictUtf8Decoder,
        "The runtime without TextDecoder did not get the decoder.",
      );
      return { service, transport, serverId, hostPublicKey: identity.publicKey, agentId: agent.id, connected };
    },
    ({ connected }) => ({
      kept: connected.kept,
      registerGlobalsCalls: nativeWebRtc.registerGlobalsCalls,
      phases: [...phoneLog.phases],
    }),
  );
  const { service, transport, serverId, hostPublicKey, agentId } = setup;

  const loadAgents = async () => {
    const agents = await transport.client.request("GET", TEAM_API_ROUTES.agents.all, agentsOf);
    assert.ok(
      agents.some((agent) => agent.id === agentId),
      "The agent list from the host does not have the fixture agent.",
    );
    return agents.length;
  };

  await step("Load the agents of the host", loadAgents, (agentCount) => ({ agentCount }));

  const streamReply = async (label: string, chunks: number) => {
    const messageId = `message-${label}`;
    const start = phoneLog.deltas.length;
    const sent: string[] = [];
    for (let index = 0; index < chunks; index += 1) {
      const delta = `${index} Zażółć 🙂 ${"x".repeat(index % 7)} `;
      sent.push(delta);
      const event: AgentEvent = {
        type: "conversation-delta",
        agentId,
        threadId: "thread-native-transport",
        turnId: `turn-${label}`,
        messageId,
        delta,
        createdAt: new Date().toISOString(),
        revision: index + 1,
      };
      service.emit("event", event);
    }
    await until(() => phoneLog.deltas.slice(start).filter((delta) => delta.messageId === messageId).length >= chunks);
    const received = phoneLog.deltas.slice(start).filter((delta) => delta.messageId === messageId);
    assert.deepEqual(
      received.map((delta) => delta.revision),
      sent.map((_, index) => index + 1),
      "The reply chunks arrived out of order.",
    );
    assert.equal(received.map((delta) => delta.delta).join(""), sent.join(""), "The reply text changed on the way.");
    return { chunks: received.length, characters: sent.join("").length };
  };

  await step("Stream a reply from the host to the phone", () => streamReply("first", REPLY_CHUNKS));

  await step("Keep a healthy connection on return to the phone app", async () => {
    const before = counts.tickets;
    transport.setActive(false);
    transport.setActive(true);
    const result = await transport.client.connect(serverId, hostPublicKey);
    assert.equal(result.kept, true);
    assert.equal(counts.tickets, before);
    return { agentCount: await loadAgents() };
  });

  await step("Replace a failed connection on return and keep the session", async () => {
    const previous = phoneConnection;
    assert.ok(previous);
    const before = counts.tickets;
    const session = [...tickets.values()].at(-1)?.sessionId;
    assert.ok(session);
    transport.setActive(false);
    previous.failed = true;
    transport.setActive(true);
    const result = await transport.client.connect(serverId, hostPublicKey);
    assert.equal(result.kept, false);
    assert.notEqual(phoneConnection, previous);
    assert.equal(counts.tickets, before + 1);
    assert.equal([...tickets.values()].at(-1)?.sessionId, session);
    return { agentCount: await loadAgents(), reply: await streamReply("after-resume", 12) };
  });

  await step("Send the offer before candidates that arrive during local setup", async () => {
    assert.ok(counts.candidates > 0);
    assert.equal(counts.earlyCandidates, 0);
    return { candidates: counts.candidates };
  });

  await step("Connect again after the connection drops", async () => {
    const offlineAt = phoneLog.updates.length;
    for (const link of [...links.values()]) link.close();
    await until(() => phoneLog.updates.slice(offlineAt).some((update) => update.state === "offline"));
    const ticketsBefore = counts.tickets;
    const onlineAt = phoneLog.updates.length;
    await transport.client.connect(serverId, hostPublicKey);
    await until(() => phoneLog.updates.slice(onlineAt).some((update) => update.state === "online"));
    const agentCount = await loadAgents();
    const reply = await streamReply("after-drop", 12);
    return { newTickets: counts.tickets - ticketsBefore, agentCount, reply };
  });

  await step("Make a new peer on refresh and connect with it", async () => {
    const peersBefore = counts.hostPeers;
    transport.client.newPage();
    assert.equal(phoneLog.newPages, 1, "The refresh did not tell the connection about the new page.");
    const onlineAt = phoneLog.updates.length;
    await transport.client.connect(serverId, hostPublicKey);
    await until(() => phoneLog.updates.slice(onlineAt).some((update) => update.state === "online"));
    const agentCount = await loadAgents();
    const reply = await streamReply("after-refresh", 12);
    return { newHostPeers: counts.hostPeers - peersBefore, agentCount, reply };
  });

  await step("A closed transport refuses requests and the host sees the phone leave", async () => {
    const disconnectsBefore = counts.hostDisconnects;
    const sessionEndsBefore = counts.sessionEnds;
    transport.close();
    opened.phone = null;
    const refused = await transport.client.request("GET", TEAM_API_ROUTES.agents.all, agentsOf).then(
      () => false,
      () => true,
    );
    assert.ok(refused, "The closed transport still sent a request.");
    await until(() => counts.sessionEnds > sessionEndsBefore);
    await until(() => counts.hostDisconnects > disconnectsBefore || links.size === 0);
    return { openHostLinks: links.size, sessionEndsOnClose: counts.sessionEnds - sessionEndsBefore };
  });

  report.passed = report.steps.every((entry) => entry.passed);
} catch (error) {
  if (!report.steps.some((entry) => !entry.passed))
    report.steps.push({ name: "setup", passed: false, error: error instanceof Error ? error.message : String(error) });
} finally {
  report.counts = { ...counts, connectionUpdates: phoneLog.updates.map((update) => update.state) };
  opened.phone?.close();
  for (const link of [...links.values()]) link.close();
  if (server) await Effect.runPromise(server.stop()).catch(() => undefined);
  signal.stop(true);
  await rm(root, { recursive: true, force: true }).catch(() => undefined);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "passed" : "failed"}: ${join(OUT, "report.json")}\n`);
  process.exit(report.passed ? 0 : 1);
}
