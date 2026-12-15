import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
  type AgentEvent,
  type ChannelSummary,
  type ConversationMessage,
  type ConversationPage,
  decodeChannelSummaries,
  isQueueSnapshot,
  type TeamRealtimeEvent,
} from "@openbot/contracts/ipc";
import { isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { CAPABILITIES_REQUIRED_CODE } from "@openbot/contracts/team-protocol/capability-session-v1";
import { CHANNEL_ROUTES } from "@openbot/contracts/team-protocol/channels-v1";
import { CLIENT_BROWSER_ROUTES } from "@openbot/contracts/team-protocol/client-browser-v1";
import { INLINE_FILE_BODY_MAX_BYTES } from "@openbot/contracts/team-protocol/inline-file-bodies-v1";
import { CHANNELS_SYNC_COLLECTION } from "@openbot/contracts/team-protocol/sync-collections";
import { AGENT_MESSAGES_SYNC_LOG } from "@openbot/contracts/team-protocol/sync-logs";
import {
  decodeSyncServerMessage,
  isSyncClientMessage,
  type SyncServerMessage,
  syncName,
} from "@openbot/contracts/team-protocol/sync-v1";
import {
  decodeTeamProtocolV2EventFrame,
  type TeamProtocolV2EventFrame,
} from "@openbot/contracts/team-protocol/webrtc-framing";
import { reconcilePendingRequests } from "@openbot/team-client/runtime-attention";
import { encodeTeamWebRtcPayload, TeamWebRtcPayloadDecoder } from "@openbot/team-client/webrtc-framing";
import { plugin } from "bun";
import { Effect } from "effect";
import { runClientBrowserTool, withClientTabs } from "../src/backend/agent/client-browser-tools";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";
import { ClientBrowserHub } from "../src/main/client-browser-hub";
import type { TeamApiBrowser } from "../src/main/team-api/dependencies";

const OUT = resolve(import.meta.dirname, "../.openbot-build/remote-server-sync-webrtc-e2e");
const APP_VERSION = "0.0.0-e2e";
const STEP_DEADLINE_MS = 30_000;
const OWNER = { username: "owner-user", password: "owner-password-123" };
const CHANNELS = CHANNELS_SYNC_COLLECTION.name;
const CLIENT_FINGERPRINTS = { localFingerprint: "client-fingerprint", remoteFingerprint: "host-fingerprint" };
const HOST_FINGERPRINTS = { localFingerprint: "host-fingerprint", remoteFingerprint: "client-fingerprint" };

delete process.env.ELECTRON_RENDERER_URL;

plugin({
  name: "remote-server-sync-webrtc-electron-boundary",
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

const { RemoteServerManager } = await import("../src/main/remote-server-manager");
const { REMOTE_SYNC_CONVERSATION_ROWS, syncedOrRequest } = await import("../src/main/remote-server-sync");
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

const report: { passed: boolean; unverified: string[]; steps: Step[] } = {
  passed: false,
  unverified: [
    "The RTCPeerConnection, ICE, DTLS and Signal. Two loopback bridges carry the data channel frames in memory; the frames, the end-to-end authentication, the host peer and the client transport are the production code.",
    "The host gateway that makes a host peer for each Signal connection. The check makes the host peer as the gateway does, with a new peer ID for each connection.",
    "The renderer refresh on agent:sync-changed. The WebSocket check (test:remote-sync) records that event.",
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

function eventFrame(data: string | ArrayBuffer): TeamProtocolV2EventFrame | null {
  if (!isString(data)) return null;
  try {
    return decodeTeamProtocolV2EventFrame(data);
  } catch {
    return null;
  }
}

function syncControlType(frame: TeamProtocolV2EventFrame | null): string | null {
  return frame?.type === "event-control" && isSyncClientMessage(frame.control) ? frame.control.type : null;
}

function syncEvent(frame: TeamProtocolV2EventFrame | null): SyncServerMessage | null {
  return frame?.type === "event" ? decodeSyncServerMessage(frame.payload) : null;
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

interface LinkCounts {
  dials: number;
  syncControls: Record<string, number>;
  syncEvents: Record<string, number>;
  eventResets: number;
  droppedSyncEvents: number;
  filesFrames: number;
  hostWireBytes: number;
  clientWireBytes: number;
  hostPlainBytes: number;
  clientPlainBytes: number;
  hostDeflateFrames: number;
  clientDeflateFrames: number;
  requestsWithCapabilities: number;
  requestsWithoutCapabilities: number;
}

type Direction = "host" | "client";

const LOOPBACK_MAX_MESSAGE_BYTES = 64 * 1024;
const DEFLATE_FRAME_TYPE = 3;
const FRAME_TYPE_OFFSET = 16;

function payloadBytes(data: string | ArrayBuffer): number {
  return isString(data) ? Buffer.byteLength(data, "utf8") : data.byteLength;
}

function isDeflateFrame(frame: string | ArrayBuffer): boolean {
  return (
    !isString(frame) &&
    frame.byteLength > FRAME_TYPE_OFFSET &&
    new Uint8Array(frame)[FRAME_TYPE_OFFSET] === DEFLATE_FRAME_TYPE
  );
}

interface RpcRequest {
  requestId: string;
  carriesCapabilities: boolean;
  withoutCapabilities: (requestId: string) => string;
}

function rpcRequest(data: string | ArrayBuffer): RpcRequest | null {
  if (!isString(data)) return null;
  const frame = JSON.parse(data);
  if (!isDynamicRecord(frame) || frame.type !== "request" || !isString(frame.requestId)) return null;
  const payload = frame.payload;
  if (!isDynamicRecord(payload)) return null;
  return {
    requestId: frame.requestId,
    carriesCapabilities: Array.isArray(payload.capabilities),
    withoutCapabilities: (requestId) =>
      JSON.stringify({
        ...frame,
        requestId,
        payload: Object.fromEntries(
          Object.entries(payload).filter(([key]) => key !== "capabilities" && key !== "absent"),
        ),
      }),
  };
}

interface RpcRefusal {
  code: string | null;
  status: number | null;
}

function rpcResponse(data: string | ArrayBuffer): { requestId: string; refusal: RpcRefusal | null } | null {
  if (!isString(data)) return null;
  const frame = JSON.parse(data);
  if (!isDynamicRecord(frame) || frame.type !== "response" || !isString(frame.requestId)) return null;
  const error = frame.error;
  return {
    requestId: frame.requestId,
    refusal: isDynamicRecord(error)
      ? { code: isString(error.code) ? error.code : null, status: isNumber(error.status) ? error.status : null }
      : null,
  };
}

interface InjectedRefusal {
  code: string;
  status: number;
}

const CAPABILITIES_REQUIRED: InjectedRefusal = { code: CAPABILITIES_REQUIRED_CODE, status: 428 };
const CLIENT_UPDATE_REQUIRED: InjectedRefusal = { code: "client_update_required", status: 426 };

function capabilityListRefusal(requestId: string, refusal: InjectedRefusal): string {
  return JSON.stringify({
    version: 2,
    type: "response",
    requestId,
    error: { code: refusal.code, message: "Send the capability list again.", retryable: false, status: refusal.status },
  });
}

function linkClosed() {
  return Effect.fail(new RemoteWorkflowError({ cause: new Error("The loopback data channel is closed.") }));
}

class HostLoopbackBridge extends TeamWebRtcBridge {
  constructor(readonly link: LoopbackLink) {
    super();
  }

  override readonly send = (peerId: string, channel: Channel, data: string | ArrayBuffer, deflate = false) =>
    this.link.fromHost(peerId, channel, data, deflate);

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

  override readonly send = (hostId: string, channel: Channel, data: string | ArrayBuffer, deflate = false) =>
    this.link.fromClient(hostId, channel, data, deflate);
}

function stripInlineAuthComplete(data: string | ArrayBuffer): string | ArrayBuffer {
  if (!isString(data)) return data;
  try {
    const parsed = JSON.parse(data);
    if (!isDynamicRecord(parsed) || parsed.type !== "auth-complete" || !("compatibilityRequest" in parsed)) return data;
    const { compatibilityRequest: _, sync: __, ...legacy } = parsed;
    return JSON.stringify(legacy);
  } catch {
    return data;
  }
}

class LoopbackLink {
  readonly counts: LinkCounts = {
    dials: 0,
    syncControls: {},
    syncEvents: {},
    eventResets: 0,
    droppedSyncEvents: 0,
    filesFrames: 0,
    hostWireBytes: 0,
    clientWireBytes: 0,
    hostPlainBytes: 0,
    clientPlainBytes: 0,
    hostDeflateFrames: 0,
    clientDeflateFrames: 0,
    requestsWithCapabilities: 0,
    requestsWithoutCapabilities: 0,
  };
  readonly #decoders = new Map<string, TeamWebRtcPayloadDecoder>();
  probeHostWithoutCapabilities = false;
  refuseOmittedCapabilities: InjectedRefusal | null = null;
  hostProbe: RpcRefusal | null = null;
  injectedCapabilitiesRequired = 0;
  #probe: { requestId: string; peerId: string; held: string | ArrayBuffer } | null = null;
  readonly hostEvents: TeamProtocolV2EventFrame[] = [];
  recordHostEvents = false;
  eventGate: Promise<void> | null = null;
  resetReceipt: Promise<void> | null = null;
  readonly tickets = new Map<string, TicketClaims>();
  readonly peers = new Map<string, HostPeer>();
  readonly host = new HostLoopbackBridge(this);
  readonly client = new ClientLoopbackBridge(this);
  peerId: string | null = null;
  down = false;
  dropSyncEvent: ((message: SyncServerMessage) => boolean) | null = null;
  #heldDial: string | null = null;

  constructor(
    readonly hostId: string,
    readonly makePeer: (link: LoopbackLink, peerId: string) => HostPeer,
  ) {}

  #carry(direction: Direction, channel: Channel, data: string | ArrayBuffer, deflate: boolean): string | ArrayBuffer {
    const frames = encodeTeamWebRtcPayload(data, LOOPBACK_MAX_MESSAGE_BYTES, undefined, { deflate });
    const wire = frames.reduce((total, frame) => total + payloadBytes(frame), 0);
    const compressed = frames.filter(isDeflateFrame).length;
    if (direction === "host") {
      this.counts.hostWireBytes += wire;
      this.counts.hostPlainBytes += payloadBytes(data);
      this.counts.hostDeflateFrames += compressed;
    } else {
      this.counts.clientWireBytes += wire;
      this.counts.clientPlainBytes += payloadBytes(data);
      this.counts.clientDeflateFrames += compressed;
    }
    const key = `${direction}:${channel}`;
    const decoder = this.#decoders.get(key) ?? new TeamWebRtcPayloadDecoder();
    this.#decoders.set(key, decoder);
    const delivered = frames.map((frame) => decoder.push(frame)).find((value) => value !== undefined);
    assert.ok(delivered !== undefined, "The loopback decoder did not assemble the payload.");
    assert.ok(
      isString(data) ? delivered === data : !isString(delivered) && Buffer.from(delivered).equals(Buffer.from(data)),
      "The loopback payload changed on the wire.",
    );
    return delivered;
  }

  fromHost(peerId: string, channel: Channel, sent: string | ArrayBuffer, deflate = false) {
    if (this.down || peerId !== this.peerId) return linkClosed();
    const data = this.#carry("host", channel, sent, deflate);
    const probe = this.#probe;
    if (channel === "rpc" && probe && rpcResponse(data)?.requestId === probe.requestId) {
      this.#probe = null;
      this.hostProbe = rpcResponse(data)?.refusal ?? null;
      return Effect.sync(() => queueMicrotask(() => this.host.emit("data", probe.peerId, "rpc", probe.held)));
    }
    const frame = channel === "events" ? eventFrame(data) : null;
    if (frame && this.recordHostEvents) this.hostEvents.push(frame);
    const message = syncEvent(frame);
    if (message && this.dropSyncEvent?.(message)) {
      this.dropSyncEvent = null;
      this.counts.droppedSyncEvents += 1;
      return linkClosed();
    }
    if (message) this.counts.syncEvents[message.type] = (this.counts.syncEvents[message.type] ?? 0) + 1;
    if (frame?.type === "event-reset") this.counts.eventResets += 1;
    if (channel === "files") this.counts.filesFrames += 1;
    const deliver = Effect.sync(() => queueMicrotask(() => this.client.emit("data", this.hostId, channel, data)));
    const receipt = this.resetReceipt;
    if (frame?.type === "event-reset" && receipt) return deliver.pipe(Effect.andThen(Effect.promise(() => receipt)));
    const gate = channel === "events" ? this.eventGate : null;
    return gate ? Effect.promise(() => gate).pipe(Effect.andThen(deliver)) : deliver;
  }

  fromClient(hostId: string, channel: Channel, sent: string | ArrayBuffer, deflate = false) {
    const peerId = this.peerId;
    if (this.down || hostId !== this.hostId || !peerId) return linkClosed();
    const data = this.#carry("client", channel, sent, deflate);
    const request = channel === "rpc" ? rpcRequest(data) : null;
    if (request?.carriesCapabilities === true) this.counts.requestsWithCapabilities += 1;
    if (request?.carriesCapabilities === false) this.counts.requestsWithoutCapabilities += 1;
    const injected = this.refuseOmittedCapabilities;
    if (request?.carriesCapabilities === false && injected) {
      this.refuseOmittedCapabilities = null;
      this.injectedCapabilitiesRequired += 1;
      const refusal = capabilityListRefusal(request.requestId, injected);
      return Effect.sync(() => queueMicrotask(() => this.client.emit("data", this.hostId, "rpc", refusal)));
    }
    if (channel === "rpc" && this.probeHostWithoutCapabilities) {
      const legacyAuth = stripInlineAuthComplete(data);
      if (legacyAuth !== data)
        return Effect.sync(() => queueMicrotask(() => this.host.emit("data", peerId, channel, legacyAuth)));
    }
    if (request?.carriesCapabilities === true && this.probeHostWithoutCapabilities) {
      this.probeHostWithoutCapabilities = false;
      const requestId = `probe-${randomUUID()}`;
      this.#probe = { requestId, peerId, held: data };
      const stripped = request.withoutCapabilities(requestId);
      return Effect.sync(() => queueMicrotask(() => this.host.emit("data", peerId, "rpc", stripped)));
    }
    const type = channel === "events" ? syncControlType(eventFrame(data)) : null;
    if (channel === "files") this.counts.filesFrames += 1;
    if (type) this.counts.syncControls[type] = (this.counts.syncControls[type] ?? 0) + 1;
    return Effect.sync(() => queueMicrotask(() => this.host.emit("data", peerId, channel, data)));
  }

  hostDisconnect(peerId: string): void {
    if (peerId !== this.peerId) return;
    this.#drop();
  }

  clientConnect(hostId: string, token: string): void {
    if (hostId !== this.hostId) return;
    if (this.down) this.#heldDial = token;
    else queueMicrotask(() => this.#startDial(token));
  }

  clientDisconnect(hostId: string): void {
    if (hostId !== this.hostId) return;
    this.#heldDial = null;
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
    this.counts.dials += 1;
    const previous = this.peerId;
    if (previous) this.#endPeer(previous);
    const peerId = `client-peer-${this.counts.dials}`;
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
    if (peer) void Effect.runPromise(peer.drop()).catch(() => undefined);
  }

  cut(): void {
    this.down = true;
    this.#drop();
  }

  #drop(): void {
    const peerId = this.peerId;
    this.peerId = null;
    if (peerId) this.#endPeer(peerId);
    this.client.emit("disconnected", this.hostId);
  }

  restore(): void {
    this.down = false;
    const held = this.#heldDial;
    this.#heldDial = null;
    if (held) this.#startDial(held);
  }

  async close(): Promise<void> {
    this.down = true;
    const peers = [...this.peers.values()];
    this.peers.clear();
    await Promise.all(peers.map((peer) => Effect.runPromise(peer.dispose()).catch(() => undefined)));
  }
}

function recordSync(manager: Manager): SyncServerMessage[] {
  const received: SyncServerMessage[] = [];
  const receive = manager.sync.receive.bind(manager.sync);
  manager.sync.receive = (serverId, message) => {
    received.push(message);
    receive(serverId, message);
  };
  return received;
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
    const poll = setInterval(check, 25);
    openWaits.add(stop);
    check();
  });
}

function ids(channels: readonly ChannelSummary[]): string[] {
  return channels.map((channel) => channel.id).sort();
}

function channelUpserts(messages: readonly SyncServerMessage[]): { keys: string[]; deletes: string[] } {
  const changes = messages.flatMap((message) =>
    message.type === "sync-changes" && message.collection === CHANNELS ? [message] : [],
  );
  return {
    keys: changes.flatMap((message) => message.upserts.map((upsert) => upsert.key)).sort(),
    deletes: changes.flatMap((message) => message.deletes),
  };
}

const root = await mkdtemp(join(tmpdir(), "openbot-remote-sync-webrtc-"));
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
class ObservedChromeHub extends ClientBrowserHub {
  lost = 0;
  readonly ends: string[] = [];
  override connectionLost(sessionId: string): void {
    if (this.shares(sessionId)) this.lost += 1;
    super.connectionLost(sessionId);
  }
  override sessionEnded(sessionId: string, end?: Parameters<ClientBrowserHub["sessionEnded"]>[1]): void {
    if (this.shares(sessionId)) this.ends.push(end ?? "ended");
    super.sessionEnded(sessionId, end);
  }
}
const chromeHub = new ObservedChromeHub({ commandMs: 8_000, presenceMs: 60_000, reconnectMs: 1_500 });
let manager: Manager | undefined;
let link: LoopbackLink | undefined;
let clientTransport: InstanceType<typeof TeamWebRtcClientTransport> | undefined;
let agents: AgentService | undefined;
let server: InstanceType<typeof TeamApiServer> | undefined;
let hostAgentCount = 1;

try {
  const setup = await step(
    "Start a host with one channel, and join it over the webrtc-v2 transport",
    async () => {
      await runCauseEffect(sidebar.initialize());
      await runCauseEffect(agentStore.initialize());
      await runCauseEffect(mailbox.initialize());
      await runCauseEffect(team.initialize());
      const agent = await runCauseEffect(
        agentStore.createAgent({
          name: "WebRTC sync fixture",
          description: "Synthetic agent for the WebRTC sync check",
          avatarSeed: "remote-sync-webrtc",
          avatarHue: null,
        }),
      );
      const service = new AgentService({ store: agentStore, mailbox, browser: agentBrowser, sidebarLayout: sidebar });
      agents = service;
      await runCauseEffect(team.configure("E2E WebRTC Host", OWNER.username, OWNER.password));
      const ownerId = team.getOwnerMemberId();
      const identity = team.getIdentity();
      assert.ok(ownerId && identity, "The host has no owner or identity.");
      const actor = { id: ownerId, name: "Owner" };
      const createChannel = async (name: string, channelId: string = randomUUID()) =>
        (
          await runCauseEffect(
            service.channels.command(
              {
                type: "save",
                operationId: randomUUID(),
                channelId,
                draft: { name, title: "", instructions: "", members: [{ agentId: agent.id }], leadAgentId: agent.id },
              },
              actor,
            ),
          )
        ).id;
      const first = await createChannel("First room");
      server = new TeamApiServer({
        store: team,
        agents: service,
        mailbox,
        browser: teamBrowser,
        sidebarLayout: sidebar,
        appVersion: APP_VERSION,
        channels: service.channels,
        agentCount: () => hostAgentCount,
        clientBrowser: chromeHub,
      });
      const hostPort = await Effect.runPromise(server.start());
      const serverId = identity.serverId;
      const loopback = new LoopbackLink(serverId, (owner, peerId) => {
        return new TeamWebRtcHostPeer(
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
        );
      });
      link = loopback;
      loopback.probeHostWithoutCapabilities = true;
      const accountUserId = `account-${ownerId}`;
      const transport = new TeamWebRtcClientTransport({
        bridge: loopback.client,
        listHosts: () =>
          Effect.succeed([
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
        startSession: (hostId) =>
          Effect.succeed({ sessionId: randomUUID(), hostId, expiresAt: Date.now() + 3_600_000 }),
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
          }),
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
      await step("A queue read after reconnect keeps the host's welcome state", async () => {
        const receipt = await runCauseEffect(
          mailbox.enqueue({
            sender: { kind: "user" },
            recipientAgentIds: [agent.id],
            text: "Welcome to OpenBot.",
            welcome: true,
          }),
        );
        const delivery = receipt.deliveries[0];
        assert.ok(delivery);
        const path = TEAM_API_ROUTES.agent.queue(agent.id);
        await runCauseEffect(transport.requestResponse(serverId, TEAM_API_ROUTES.compatibility));
        await runCauseEffect(transport.requestResponse(serverId, TEAM_API_ROUTES.compatibility));
        await runCauseEffect(transport.disconnect(serverId));
        const dialsBefore = loopback.counts.dials;
        const queue = await runCauseEffect(transport.requestResponse(serverId, path));
        assert.ok(loopback.counts.dials > dialsBefore, "The queue read did not reconnect.");
        assert.equal(queue.status, 200);
        assert.ok(isQueueSnapshot(queue.body));
        assert.equal(queue.body.welcome, true);
        await runCauseEffect(mailbox.cancel(agent.id, delivery.id));
        await runCauseEffect(transport.disconnect(serverId));
        return { welcome: queue.body.welcome, dials: loopback.counts.dials };
      });
      const target = new RemoteServerManager(join(userData, "remote-servers.json"), cipher, centralAccount, {
        appVersion: APP_VERSION,
        webrtcTransport: transport,
        getLocalHostId: () => null,
      });
      manager = target;
      const received = recordSync(target);
      let eventResets = 0;
      transport.on("eventReset", () => {
        eventResets += 1;
      });
      await runCauseEffect(target.initialize());
      await runCauseEffect(target.awaitHostDirectory());
      const record = target.list().find((summary) => summary.id === serverId);
      assert.ok(record, "The host directory did not add the server.");
      await runCauseEffect(target.select(serverId));
      await runCauseEffect(target.startEventConnections());
      await until(target, () => (transport.isConnected(serverId) ? true : null));
      const joined = target.list().find((summary) => summary.id === serverId);
      assert.equal(joined?.apiUrl, null, "The server record is not a webrtc-v2 record.");
      return {
        manager: target,
        loopback,
        transport,
        received,
        resets: () => eventResets,
        serverId,
        hostPort,
        first,
        createChannel,
        agentId: agent.id,
      };
    },
    ({ serverId, hostPort, first, loopback }) => ({
      serverId,
      hostPort,
      firstChannel: first,
      dials: loopback.counts.dials,
    }),
  );
  const {
    manager: client,
    loopback,
    transport,
    received,
    resets,
    serverId,
    hostPort,
    first,
    createChannel,
    agentId,
  } = setup;
  const listCalls = () => httpCallCount(hostPort, "GET", CHANNEL_ROUTES.list);
  const hostList = () => runCauseEffect(client.request(serverId, CHANNEL_ROUTES.list, decodeChannelSummaries));

  await step("The first sync arrives as WebRTC event frames, and a read makes no HTTP list call", async () => {
    const synced = await until(client, () => client.sync.channels.values(serverId));
    assert.deepEqual(ids(synced), [first], "The first sync does not hold the host channel.");
    assert.ok((loopback.counts.syncControls["sync-subscribe"] ?? 0) > 0, "No sync-subscribe went as event-control.");
    assert.ok((loopback.counts.syncEvents["sync-changes"] ?? 0) > 0, "No sync-changes came as an event frame.");
    const before = listCalls();
    const read = await runCauseEffect(
      syncedOrRequest(client.sync.channels.values(serverId), () =>
        client.request(serverId, CHANNEL_ROUTES.list, decodeChannelSummaries),
      ),
    );
    assert.equal(listCalls(), before, "A read after the first sync made an HTTP list call.");
    const host = await hostList();
    assert.deepEqual(ids(read), ids(host), "The synced copy differs from the host list over WebRTC rpc.");
    return {
      channels: synced.length,
      syncControls: { ...loopback.counts.syncControls },
      syncEvents: { ...loopback.counts.syncEvents },
    };
  });

  await step("A channel change on the host reaches the client over the events channel", async () => {
    const before = listCalls();
    const second = await createChannel("Second room");
    const synced = await until(client, () => {
      const values = client.sync.channels.values(serverId);
      return values?.some((channel) => channel.id === second) ? values : null;
    });
    assert.deepEqual(ids(synced), [first, second].sort());
    assert.equal(listCalls(), before, "The change made an HTTP list call.");
    return { channels: synced.length, httpListCalls: listCalls() - before };
  });

  await step(
    "The data channel drops, then connects again: the client resubscribes and gets only the diff",
    async () => {
      const dialsBefore = loopback.counts.dials;
      loopback.cut();
      await until(client, () => (client.sync.channels.values(serverId) === null ? true : null));
      const third = await createChannel("Third room");
      const before = listCalls();
      received.length = 0;
      loopback.restore();
      await runCauseEffect(client.wake());
      const synced = await until(client, () => {
        const values = client.sync.channels.values(serverId);
        return values?.some((channel) => channel.id === third) ? values : null;
      });
      assert.equal(synced.length, 3);
      assert.ok(loopback.counts.dials > dialsBefore, "The client did not connect again.");
      const diff = channelUpserts(received);
      assert.deepEqual(diff.keys, [third], "The resubscribe did not send only the new channel.");
      assert.deepEqual(diff.deletes, []);
      assert.equal(listCalls(), before, "The reconnect made an HTTP list call.");
      return {
        channels: synced.length,
        upserts: diff.keys.length,
        deletes: diff.deletes.length,
        dials: loopback.counts.dials,
      };
    },
  );

  await step("A lost sync event frame causes event-reset, and the resubscribe delivers the lost change", async () => {
    const resetsBefore = resets();
    const framesBefore = loopback.counts.eventResets;
    received.length = 0;
    let receivedAtReset: number | null = null;
    transport.once("eventReset", () => {
      receivedAtReset = received.length;
    });
    const lost = randomUUID();
    loopback.dropSyncEvent = (message) =>
      message.type === "sync-changes" &&
      message.collection === CHANNELS &&
      message.upserts.some((upsert) => upsert.key === lost);
    await createChannel("Lost room", lost);
    await until(client, () => (loopback.counts.droppedSyncEvents > 0 ? true : null));
    const after = await createChannel("After reset room");
    const synced = await until(client, () => {
      const values = client.sync.channels.values(serverId);
      return values?.some((channel) => channel.id === lost) && values.some((channel) => channel.id === after)
        ? values
        : null;
    });
    assert.ok(loopback.counts.eventResets > framesBefore, "The host did not send event-reset.");
    assert.ok(resets() > resetsBefore, "The client transport did not report event-reset.");
    assert.ok(receivedAtReset !== null, "The client got no event-reset.");
    assert.ok(
      channelUpserts(received.slice(receivedAtReset)).keys.includes(lost),
      "No sync message after the reset holds the lost channel.",
    );
    assert.deepEqual(ids(synced), ids(await hostList()), "The synced copy differs from the host list after the reset.");
    return {
      channels: synced.length,
      droppedSyncEvents: loopback.counts.droppedSyncEvents,
      eventResetFrames: loopback.counts.eventResets - framesBefore,
      clientResets: resets() - resetsBefore,
    };
  });

  const hostService = agents;
  assert.ok(hostService, "The host has no agent service.");
  const baseTime = Date.now();
  let messageClock = 0;
  const conversationMessage = (id: string, author: "user" | "assistant", text: string): ConversationMessage => {
    messageClock += 1;
    return {
      id,
      author,
      text,
      createdAt: new Date(baseTime + messageClock * 1000).toISOString(),
      status: "completed",
      reactions: [],
      reaction: null,
    };
  };
  const writeAgentMessages = (changedMessages: ConversationMessage[]) => {
    const threadId = agentStore.ensureThreadIdNow(agentId);
    database.persistConversationChanges({
      agentId,
      threadId,
      activeTurnId: null,
      changedMessages,
      eventType: "conversation.remote-sync-webrtc-e2e",
    });
    hostService.emit("event", {
      type: "conversation-invalidated",
      agentId,
      revision: database.readConversationRevision(agentId, threadId),
    });
  };
  const logName = syncName(AGENT_MESSAGES_SYNC_LOG.name, agentId);
  const pagePath = TEAM_API_ROUTES.agent.conversationPage(agentId);
  const pageCalls = () => httpCallCount(hostPort, "GET", pagePath);
  const synced = () => client.sync.latestConversationPage(serverId, agentId);
  const overRpc = () =>
    runCauseEffect(
      client.readAgentConversationPage(agentId, { type: "latest" }, REMOTE_SYNC_CONVERSATION_ROWS, serverId),
    );
  const syncedEqualsHost = async (): Promise<ConversationPage> => {
    const expected = await overRpc();
    return until(client, () => {
      const value = synced();
      return value !== null && isDeepStrictEqual(value, expected) ? value : null;
    });
  };

  await step(
    "agent-messages.v1 over WebRTC: the log opens, and a new message arrives with no HTTP page call",
    async () => {
      writeAgentMessages([conversationMessage("webrtc-u1", "user", "WebRTC question.")]);
      const before = pageCalls();
      await overRpc();
      assert.ok(pageCalls() - before >= 1, "The first page read did not reach the host.");
      await until(client, () => synced());
      assert.ok(
        (loopback.counts.syncControls["sync-log-subscribe"] ?? 0) > 0,
        "No sync-log-subscribe went as event-control.",
      );
      await syncedEqualsHost();
      const callsBefore = pageCalls();
      writeAgentMessages([conversationMessage("webrtc-a1", "assistant", "WebRTC answer.")]);
      const page = await until(client, () => {
        const value = synced();
        return value?.messages.some((message) => message.id === "webrtc-a1") ? value : null;
      });
      assert.equal(pageCalls(), callsBefore, "The new message made an HTTP page call.");
      assert.ok(
        (loopback.counts.syncEvents["sync-log-changes"] ?? 0) > 0,
        "No sync-log-changes came as an event frame.",
      );
      return { messages: page.messages.length, httpPageCalls: pageCalls() - callsBefore };
    },
  );

  await step("agent-messages.v1 over WebRTC: after a drop and a reconnect, the client gets only the diff", async () => {
    loopback.cut();
    await until(client, () => (synced() === null ? true : null));
    const offline = conversationMessage("webrtc-offline", "assistant", "Written while the data channel was down.");
    writeAgentMessages([offline]);
    received.length = 0;
    loopback.restore();
    await runCauseEffect(client.wake());
    const page = await until(client, () => {
      const value = synced();
      return value?.messages.some((message) => message.id === offline.id) ? value : null;
    });
    const changes = received.flatMap((message) =>
      message.type === "sync-log-changes" && message.log === logName ? [message] : [],
    );
    const rows = [...new Set(changes.flatMap((change) => change.rows.map((row) => row.key)))];
    assert.equal(changes.filter((change) => change.reset).length, 0, "The agent log was reset on reconnect.");
    assert.deepEqual(rows, [offline.id], "The agent log did not send only the new message.");
    await syncedEqualsHost();
    return { messages: page.messages.length, logChanges: changes.length, rows };
  });

  await step("Above 100 agents, an updated client keeps its events after it connects again", async () => {
    hostAgentCount = 101;
    try {
      loopback.cut();
      await until(client, () => (client.sync.channels.values(serverId) === null ? true : null));
      const offline = await createChannel("Room while offline");
      loopback.restore();
      await runCauseEffect(client.wake());
      const resynced = await until(client, () =>
        client.sync.channels.values(serverId)?.some((channel) => channel.id === offline) ? true : null,
      );
      const live = await createChannel("Room after reconnect");
      const heard = await until(client, () =>
        client.sync.channels.values(serverId)?.some((channel) => channel.id === live) ? true : null,
      );
      return { hostAgents: hostAgentCount, resynced, heard };
    } finally {
      hostAgentCount = 1;
    }
  });

  await step(
    "The client sends its capability list once for each connection, and large frames use deflate in both directions",
    async () => {
      assert.deepEqual(
        loopback.hostProbe,
        CLIENT_UPDATE_REQUIRED,
        "A request with no capability list on a new connection did not get the released 426 answer.",
      );
      const read = async () => {
        const answer = await runCauseEffect(transport.requestResponse(serverId, TEAM_API_ROUTES.agents.all));
        assert.equal(answer.status, 200, "The host did not answer the agent list.");
      };
      await read();
      const before = { ...loopback.counts };
      for (let index = 0; index < 3; index += 1) await read();
      const omitted = loopback.counts.requestsWithoutCapabilities - before.requestsWithoutCapabilities;
      const repeated = loopback.counts.requestsWithCapabilities - before.requestsWithCapabilities;
      assert.ok(omitted >= 3, "The client sent its capability list again on the same connection.");
      assert.equal(repeated, 0, "The client sent its capability list again on the same connection.");
      for (const refusal of [CAPABILITIES_REQUIRED, CLIENT_UPDATE_REQUIRED]) {
        const injectedBefore = loopback.injectedCapabilitiesRequired;
        const sentBefore = loopback.counts.requestsWithCapabilities;
        loopback.refuseOmittedCapabilities = refusal;
        await read();
        assert.equal(
          loopback.injectedCapabilitiesRequired,
          injectedBefore + 1,
          `The ${refusal.status} refusal was not sent.`,
        );
        assert.ok(
          loopback.counts.requestsWithCapabilities > sentBefore,
          `The client did not send its capability list again after the ${refusal.status} refusal.`,
        );
        const omittedBefore = loopback.counts.requestsWithoutCapabilities;
        await read();
        assert.ok(
          loopback.counts.requestsWithoutCapabilities > omittedBefore,
          `The client did not omit its capability list after the ${refusal.status} retry.`,
        );
      }
      const counts = loopback.counts;
      assert.ok(counts.hostDeflateFrames > 0, "The host sent no deflate frame.");
      assert.ok(counts.clientDeflateFrames > 0, "The client sent no deflate frame.");
      assert.ok(counts.hostWireBytes < counts.hostPlainBytes, "The host wire bytes did not decrease.");
      return {
        hostProbe: loopback.hostProbe,
        omitted,
        retriedRefusals: loopback.injectedCapabilitiesRequired,
        requestsWithCapabilities: counts.requestsWithCapabilities,
        requestsWithoutCapabilities: counts.requestsWithoutCapabilities,
        hostDeflateFrames: counts.hostDeflateFrames,
        clientDeflateFrames: counts.clientDeflateFrames,
        hostPlainBytes: counts.hostPlainBytes,
        hostWireBytes: counts.hostWireBytes,
        clientPlainBytes: counts.clientPlainBytes,
        clientWireBytes: counts.clientWireBytes,
        hostReduction: 1 - counts.hostWireBytes / counts.hostPlainBytes,
        clientReduction: 1 - counts.clientWireBytes / counts.clientPlainBytes,
      };
    },
  );

  await step(
    "A small attachment comes back in the rpc answer, and a large one still uses the files channel",
    async () => {
      assert.ok(agents, "The host agent service is not running.");
      const small = randomBytes(64 * 1024);
      const large = randomBytes(INLINE_FILE_BODY_MAX_BYTES + 1);
      const [smallDraft, largeDraft] = await runCauseEffect(
        agents.prepareImportedAttachments(
          [],
          [
            { name: "small.bin", mimeType: "application/octet-stream", bytes: small },
            { name: "large.bin", mimeType: "application/octet-stream", bytes: large },
          ],
          { preserveOnRestart: true },
        ),
      );
      assert.ok(smallDraft && largeDraft, "The host did not store the attachments.");
      const read = async (attachmentId: string) => {
        const before = loopback.counts.filesFrames;
        const answer = await runCauseEffect(
          transport.requestResponse(serverId, TEAM_API_ROUTES.attachment(attachmentId)),
        );
        assert.ok(answer.file, "The answer has no file.");
        return { bytes: Buffer.from(answer.file.bytes), filesFrames: loopback.counts.filesFrames - before };
      };
      const smallRead = await read(smallDraft.id);
      const largeRead = await read(largeDraft.id);
      assert.ok(smallRead.bytes.equals(small), "The inline attachment bytes differ.");
      assert.equal(smallRead.filesFrames, 0, "The small attachment used the files channel.");
      assert.ok(largeRead.bytes.equals(large), "The streamed attachment bytes differ.");
      assert.ok(largeRead.filesFrames > 0, "The large attachment did not use the files channel.");
      return {
        inlineLimit: INLINE_FILE_BODY_MAX_BYTES,
        small: { bytes: small.byteLength, filesFrames: smallRead.filesFrames },
        large: { bytes: large.byteLength, filesFrames: largeRead.filesFrames },
      };
    },
  );

  await step(
    "A slow events channel gets only the newest agent list and runtime snapshot, with no sequence gap",
    async () => {
      loopback.recordHostEvents = true;
      const resetsBefore = resets();
      const sent = () => loopback.hostEvents;
      const payloadType = (frame: TeamProtocolV2EventFrame) =>
        frame.type === "event" && isDynamicRecord(frame.payload) && isString(frame.payload.type)
          ? frame.payload.type
          : null;
      const agentList = (name: string) => hostService.listAgents().map((agent) => ({ ...agent, name }));
      const emitSnapshots = (count: number) => {
        for (let index = 0; index < count; index += 1)
          hostService.emit("event", { type: "runtime-snapshot", snapshot: hostService.getRuntimeSnapshot() });
      };
      let release = () => {};
      loopback.eventGate = new Promise<void>((resolveGate) => {
        release = resolveGate;
      });
      try {
        hostService.emit("event", { type: "agents-changed", agents: agentList("In flight list") });
        await until(client, () => (sent().length > 0 ? true : null));
        hostService.emit("event", { type: "agents-changed", agents: agentList("Older list") });
        emitSnapshots(20);
        hostService.emit("event", { type: "browser-user-control-changed", tabIds: [] });
        hostService.emit("event", { type: "agents-changed", agents: agentList("Newest list") });
        emitSnapshots(5);
        const answer = await runCauseEffect(transport.requestResponse(serverId, TEAM_API_ROUTES.compatibility));
        assert.equal(answer.status, 200, "An rpc read did not answer while the events channel was held.");
      } finally {
        loopback.eventGate = null;
        release();
      }
      const hasNewestList = () => sent().some((frame) => JSON.stringify(frame).includes("Newest list"));
      const frames = await until(client, () => {
        const types = sent().map(payloadType);
        const marker = types.indexOf("browser-user-control-changed");
        return marker !== -1 && types.lastIndexOf("runtime-snapshot") > marker && hasNewestList() ? [...sent()] : null;
      });
      loopback.recordHostEvents = false;
      const types = frames.map(payloadType);
      const sequences = frames.flatMap((frame) => (frame.type === "event" ? [frame.sequence] : []));
      assert.equal(sequences.length, frames.length, "The host sent event-reset on a slow events channel.");
      assert.ok(
        sequences.slice(1).every((sequence, index) => sequence === (sequences[index] ?? 0) + 1),
        `The event sequence has a gap: ${sequences.join(", ")}.`,
      );
      assert.equal(resets(), resetsBefore, "The client reported event-reset.");
      const snapshots = types.filter((type) => type === "runtime-snapshot").length;
      assert.ok(snapshots <= 2, `The host sent ${snapshots} of 25 runtime snapshots that newer ones replaced.`);
      const lists = frames.map((frame, index) =>
        types[index] === "agents-changed" || types[index] === "bots-changed" ? JSON.stringify(frame) : "",
      );
      assert.ok(!lists.some((list) => list.includes("Older list")), "The host sent an agent list that was replaced.");
      const newest = lists.findIndex((list) => list.includes("Newest list"));
      const marker = types.indexOf("browser-user-control-changed");
      assert.ok(
        newest > marker,
        `The newest agent list came before an event that the host sent earlier: ${types.join(", ")}.`,
      );
      return {
        emittedSnapshots: 25,
        sentSnapshots: snapshots,
        sentTypes: types,
        sequences: { first: sequences[0], last: sequences.at(-1) },
      };
    },
  );

  await step("A partial runtime snapshot keeps an approval in an earlier unsent snapshot", async () => {
    const gate = Promise.withResolvers<void>();
    const snapshot = hostService.getRuntimeSnapshot();
    const requestId = randomUUID();
    const partial = Promise.withResolvers<void>();
    let approvals = snapshot.pendingApprovals;
    const receive = (id: string, event: AgentEvent | TeamRealtimeEvent) => {
      if (id !== serverId || event.type !== "runtime-snapshot") return;
      approvals = reconcilePendingRequests(
        approvals,
        event.snapshot.pendingApprovals,
        event.snapshot.attentionComplete,
      );
      if (!event.snapshot.attentionComplete) partial.resolve();
    };
    transport.on("event", receive);
    const frames = loopback.hostEvents;
    frames.length = 0;
    loopback.recordHostEvents = true;
    loopback.eventGate = gate.promise;
    try {
      hostService.emit("event", { type: "browser-user-control-changed", tabIds: [] });
      await until(client, () => (frames.length > 0 ? true : null));
      hostService.emit("event", {
        type: "runtime-snapshot",
        snapshot: {
          ...snapshot,
          pendingApprovals: [
            {
              requestId,
              agentId,
              threadId: agentId,
              turnId: randomUUID(),
              kind: "command",
              command: "pwd",
              cwd: null,
              reason: null,
              grantRoot: null,
              permissions: null,
              truncated: false,
            },
          ],
        },
      });
      hostService.emit("event", { type: "runtime-snapshot", snapshot: { ...snapshot, attentionComplete: false } });
      await runCauseEffect(transport.requestResponse(serverId, TEAM_API_ROUTES.compatibility));
    } finally {
      loopback.eventGate = null;
      gate.resolve();
    }
    await partial.promise;
    transport.off("event", receive);
    loopback.recordHostEvents = false;
    assert.ok(
      approvals.some((approval) => approval.requestId === requestId),
      "A partial snapshot removed an approval that the client did not receive.",
    );
    return { approvalReceived: true };
  });

  await step("A queue overflow during event reset triggers another sync", async () => {
    const receipt = Promise.withResolvers<void>();
    const before = resets();
    const lost = randomUUID();
    const drops = loopback.counts.droppedSyncEvents;
    const subscriptions = loopback.counts.syncControls["sync-subscribe"] ?? 0;
    loopback.resetReceipt = receipt.promise;
    try {
      loopback.dropSyncEvent = (message) =>
        message.type === "sync-changes" &&
        message.collection === CHANNELS &&
        message.upserts.some((u) => u.key === lost);
      await createChannel("First dropped room", lost);
      await until(client, () => (loopback.counts.droppedSyncEvents > drops ? true : null));
      await createChannel("Trigger recovery");
      await until(client, () =>
        resets() > before && (loopback.counts.syncControls["sync-subscribe"] ?? 0) > subscriptions ? true : null,
      );
      await createChannel("Room during recovery");
      for (let batch = 0; batch < 22; batch += 1) {
        for (let event = 0; event < 100; event += 1)
          hostService.emit("event", { type: "browser-user-control-changed", tabIds: [] });
        await runCauseEffect(transport.requestResponse(serverId, TEAM_API_ROUTES.compatibility));
      }
    } finally {
      loopback.resetReceipt = null;
      receipt.resolve();
    }
    await createChannel("Room after recovery");
    const expected = ids(await hostList());
    const synced = await until(client, () => {
      const values = client.sync.channels.values(serverId);
      return values && isDeepStrictEqual(ids(values), expected) ? values : null;
    });
    assert.ok(resets() - before >= 2, "The host forgot the second reset while it sent the first.");
    return { resets: resets() - before, channels: synced.length };
  });

  await step(
    "A WebRTC drop keeps the shared Chrome tabs, a long drop tells the agent that the connection dropped, and a revoke ends them at once",
    async () => {
      const ownerId = team.getOwnerMemberId();
      assert.ok(ownerId, "The host has no owner.");
      const tab = { id: "41", url: "https://example.com/", title: "Example", active: true };
      const share = () =>
        runCauseEffect(
          transport.requestResponse(serverId, CLIENT_BROWSER_ROUTES.presence, {
            method: "POST",
            body: { sharing: true, tabs: [tab] },
          }),
        );
      const sent: { sessionId: string; id: string }[] = [];
      const stopRecording = chromeHub.subscribe((_memberId, sessionId, event) => {
        sent.push({ sessionId, id: event.id });
        return false;
      });
      const runTool = (tool: string, args: unknown) =>
        Effect.runPromise(runClientBrowserTool(chromeHub, [ownerId], { id: agentId, name: "Agent" }, tool, args));
      const textOf = (result: { contentItems: readonly { type: string; text?: string }[] }) =>
        result.contentItems.map((item) => item.text ?? "").join("\n");
      try {
        await share();
        const listed = withClientTabs({ success: true, contentItems: [] }, chromeHub, [ownerId]).contentItems[0];
        const tabId = JSON.parse(listed?.type === "inputText" ? listed.text : "{}").chromeTabs?.[0]?.id;
        assert.ok(typeof tabId === "string", "The shared tab is not listed.");

        const lostBefore = chromeHub.lost;
        const endsBefore = chromeHub.ends.length;
        loopback.cut();
        await until(client, () => (chromeHub.lost > lostBefore ? true : null));
        assert.ok(chromeHub.tabs(ownerId) !== null, "A WebRTC drop ended the shared tabs at once.");
        assert.equal(chromeHub.ends.length, endsBefore, "A WebRTC drop ended the shared tabs at once.");
        const sentBefore = sent.length;
        const held = runTool("snapshot", { tabId });
        await until(client, () => sent[sentBefore] ?? null);
        loopback.restore();
        await runCauseEffect(client.wake());
        const tries = await until(client, () => {
          const id = sent[sentBefore]?.id;
          const attempts = sent.filter((attempt) => attempt.id === id);
          return attempts.length >= 2 ? attempts : null;
        });
        const delivered = tries[tries.length - 1];
        assert.ok(delivered);
        const answered = chromeHub.resolve(ownerId, delivered.sessionId, {
          id: delivered.id,
          ok: true,
          result: { text: "after the drop", image: null, tab: null },
        });
        const afterDrop = await held;
        assert.ok(
          answered && afterDrop.success,
          `The held command did not run after the reconnect: ${textOf(afterDrop)}`,
        );

        loopback.cut();
        await until(client, () => (chromeHub.tabs(ownerId) === null ? true : null));
        const longDrop = await runTool("snapshot", { tabId });
        assert.equal(chromeHub.ends.at(-1), "dropped", "A long WebRTC drop did not end as a drop.");
        assert.ok(
          !longDrop.success && textOf(longDrop).startsWith("The connection to the person's Chrome dropped"),
          `A long WebRTC drop gave: ${textOf(longDrop)}`,
        );
        loopback.restore();
        await runCauseEffect(client.wake());
        await share();
        assert.ok(chromeHub.tabs(ownerId) !== null, "The tabs did not come back after the long drop.");

        const lostBeforeRevoke = chromeHub.lost;
        loopback.cut();
        await until(client, () => (chromeHub.lost > lostBeforeRevoke ? true : null));
        await runCauseEffect(team.revokeSession(delivered.sessionId));
        server?.refreshPresence();
        const endedAtOnce = chromeHub.tabs(ownerId) === null && chromeHub.ends.at(-1) === "ended";
        const afterRevoke = await runTool("snapshot", { tabId });
        assert.ok(endedAtOnce, "A revoke during the wait did not end the shared tabs at once.");
        assert.ok(
          textOf(afterRevoke).startsWith("No Chrome tabs are shared in this turn"),
          `A revoke during the wait gave: ${textOf(afterRevoke)}`,
        );
        return { heldAndSent: true, longDrop: "dropped", revokeEnded: true, sessionId: delivered.sessionId };
      } finally {
        stopRecording();
      }
    },
  );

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
  process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
}

if (!report.passed) process.exitCode = 1;
