// headless-webrtc-bridge — a Bun implementation of the host half of the team
// WebRTC bridge.
//
// The packaged app runs this half inside a hidden BrowserWindow: a renderer owns the
// RTCPeerConnection and the main process talks to it over a MessagePort
// (`src/main/team-webrtc-bridge.ts` + `src/renderer/src/features/team/team-webrtc.ts`).
// A headless host has no window and no Chromium, so this module owns the connection
// directly with werift (a pure-TypeScript WebRTC stack) and exposes the SAME surface the
// rest of the repository already consumes: `TeamWebRtcHostGateway` and
// `TeamWebRtcHostPeer` are reused unchanged (they import no Electron).
//
// Host role only: the phone is always the offerer. The host answers offers, binds the
// four data channels (rpc, events, files, desktop), decodes the v2 framing and emits
// "data"; `send()` frames outgoing payloads the same way.
//
// The signal handshake, channel labels, framing limits and event names mirror the
// renderer implementation, so a phone that works against the Electron host works here.

import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { decodeSignalServerMessage } from "@openbot/contracts/signal-protocol/decode";
import {
  type IceServer,
  SIGNAL_PROTOCOL_VERSION,
  type SignalClientMessage,
  type SignalServerMessage,
} from "@openbot/contracts/signal-protocol/messages";
import type { RemoteMemberRole } from "@openbot/contracts/signal-protocol/ticket";
import { BROWSER_EGRESS_CHANNEL } from "@openbot/contracts/team-protocol/browser-egress-v1";
import { TEAM_PROTOCOL_V2_CHANNELS } from "@openbot/contracts/team-protocol/webrtc-framing";
import { encodeTeamWebRtcPayload, TeamWebRtcPayloadDecoder } from "@openbot/team-client/webrtc-framing";
import { Effect } from "effect";
import { type RTCDataChannel, type RTCIceCandidateInit, RTCPeerConnection } from "werift";

export type TeamWebRtcChannel = "rpc" | "events" | "files" | "desktop";

const DESKTOP_CHANNEL_LABEL = "openbot.remote-desktop.signal.v1";
const CHANNEL_KINDS: TeamWebRtcChannel[] = ["rpc", "events", "files", "desktop"];
const MAXIMUM_FRAME_BYTES = 64 * 1024;
const SIGNAL_RECONNECT_MIN_MS = 1_000;
const SIGNAL_RECONNECT_MAX_MS = 30_000;
const TERMINAL_SIGNAL_CODES = new Set(["session_revoked", "authentication_required", "permission_denied"]);
const TERMINAL_CLOSE_CODES = new Set([4000]);

export interface HeadlessIncomingConnection {
  hostId: string;
  connectionId: string;
  sessionId: string;
  userId: string;
  membershipId: string;
  role: RemoteMemberRole;
  sessionExpiresAt: number;
}

interface Connection {
  peerId: string;
  connectionId: string;
  connection: RTCPeerConnection | null;
  channels: Map<TeamWebRtcChannel, RTCDataChannel>;
  decoders: Map<TeamWebRtcChannel, TeamWebRtcPayloadDecoder>;
  pendingCandidates: RTCIceCandidateInit[];
  connected: boolean;
  pathLost: boolean;
  closed: boolean;
}

interface HostState {
  peerId: string;
  signalUrl: string;
  token: string;
  socket: WebSocket | null;
  resumeToken: string | null;
  iceServers: IceServer[];
  connections: Map<string, Connection>;
  closed: boolean;
  reconnectTimer: ReturnType<typeof setTimeout> | null;
  attempts: number;
}

function channelLabel(kind: TeamWebRtcChannel): string {
  return kind === "desktop" ? DESKTOP_CHANNEL_LABEL : TEAM_PROTOCOL_V2_CHANNELS[kind];
}

function channelKind(label: string): TeamWebRtcChannel | null {
  if (label === TEAM_PROTOCOL_V2_CHANNELS.rpc) return "rpc";
  if (label === TEAM_PROTOCOL_V2_CHANNELS.events) return "events";
  if (label === TEAM_PROTOCOL_V2_CHANNELS.files) return "files";
  if (label === DESKTOP_CHANNEL_LABEL) return "desktop";
  return null;
}

function sdpFingerprint(sdp: string | undefined): string | undefined {
  return sdp
    ?.match(/^a=fingerprint:sha-256\s+([^\r\n]+)$/imu)?.[1]
    ?.trim()
    .toUpperCase();
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

export class HeadlessTeamWebRtcBridge extends EventEmitter {
  readonly #hosts = new Map<string, HostState>();
  #disposed = false;

  // --- lifecycle ---------------------------------------------------------------------

  readonly start = Effect.fn("HeadlessTeamWebRtcBridge.start")(function* (this: HeadlessTeamWebRtcBridge) {
    // There is no hidden window to spin up: the stack is already in this process.
    this.#disposed = false;
  }).bind(this);

  readonly stop = Effect.fn("HeadlessTeamWebRtcBridge.stop")(function* (this: HeadlessTeamWebRtcBridge) {
    this.#disposed = true;
    for (const host of [...this.#hosts.values()]) this.#closeHost(host, "The bridge stopped.");
  }).bind(this);

  readonly dispose = this.stop;

  // --- signal connections ------------------------------------------------------------

  readonly prepareSignal = Effect.fn("HeadlessTeamWebRtcBridge.prepareSignal")(function* (
    this: HeadlessTeamWebRtcBridge,
    _peerId: string,
    _signalUrl: string,
  ) {
    // Pre-connecting the socket only saved a few milliseconds for the windowed host;
    // here there is nothing to warm up.
  }).bind(this);

  readonly connect = Effect.fn("HeadlessTeamWebRtcBridge.connect")(function* (
    this: HeadlessTeamWebRtcBridge,
    input: {
      peerId: string;
      signalUrl: string;
      token: string;
      peer: "host" | "client";
      privateNetwork?: boolean;
      waitForHost?: boolean;
    },
  ) {
    if (input.peer !== "host") throw new Error("The headless bridge only publishes a host connection.");
    this.#closePeer(input.peerId);
    const host: HostState = {
      peerId: input.peerId,
      signalUrl: input.signalUrl,
      token: input.token,
      socket: null,
      resumeToken: null,
      iceServers: [],
      connections: new Map(),
      closed: false,
      reconnectTimer: null,
      attempts: 0,
    };
    this.#hosts.set(input.peerId, host);
    this.#openSignal(host);
  }).bind(this);

  readonly disconnect = Effect.fn("HeadlessTeamWebRtcBridge.disconnect")(function* (
    this: HeadlessTeamWebRtcBridge,
    peerId: string,
  ) {
    this.#closePeer(peerId);
  }).bind(this);

  readonly disconnectPeer = Effect.fn("HeadlessTeamWebRtcBridge.disconnectPeer")(function* (
    this: HeadlessTeamWebRtcBridge,
    peerId: string,
  ) {
    for (const host of this.#hosts.values()) {
      for (const connection of host.connections.values()) {
        if (connection.peerId === peerId) this.#closeConnection(host, connection, true);
      }
    }
  }).bind(this);

  readonly setPrivateNetwork = Effect.fn("HeadlessTeamWebRtcBridge.setPrivateNetwork")(function* (
    this: HeadlessTeamWebRtcBridge,
    _peerId: string,
    _privateNetwork: boolean,
  ) {
    // The private-network SDP rewrite is a desktop convenience (LAN-adjacent peers) and
    // the headless host publishes over the account gateway; nothing to toggle here.
  }).bind(this);

  readonly restartIce = Effect.fn("HeadlessTeamWebRtcBridge.restartIce")(function* (
    this: HeadlessTeamWebRtcBridge,
    peerId: string,
  ) {
    for (const host of this.#hosts.values()) {
      for (const connection of host.connections.values()) {
        if (connection.peerId === peerId) connection.connection?.restartIce();
      }
    }
  }).bind(this);

  readonly renewHostSignal = Effect.fn("HeadlessTeamWebRtcBridge.renewHostSignal")(function* (
    this: HeadlessTeamWebRtcBridge,
  ) {
    // The gateway owns renewal (it asks the account for a new ticket); a socket-level
    // renewal here would race with it.
  }).bind(this);

  getIceServers(peerId: string): IceServer[] {
    const host = this.#hosts.get(peerId);
    return host ? structuredClone(host.iceServers) : [];
  }

  // --- sending -----------------------------------------------------------------------

  readonly send = Effect.fn("HeadlessTeamWebRtcBridge.send")(function* (
    this: HeadlessTeamWebRtcBridge,
    peerId: string,
    channel: TeamWebRtcChannel,
    data: string | ArrayBuffer,
  ) {
    const target = this.#channel(peerId, channel);
    if (!target || target.readyState !== "open") throw new Error("The WebRTC channel is not open.");
    const frames = encodeTeamWebRtcPayload(data, MAXIMUM_FRAME_BYTES);
    if (process.env.DEBUG_SIGNAL)
      console.log(
        `[bridge] send ${channel} frames=${frames.length} kind=${frames.map((f) => (typeof f === "string" ? "t" : "b")).join("")}`,
      );
    for (const frame of frames) target.send(frame);
  }).bind(this);

  #channel(peerId: string, kind: TeamWebRtcChannel): RTCDataChannel | null {
    for (const host of this.#hosts.values()) {
      for (const connection of host.connections.values()) {
        if (connection.peerId === peerId) return connection.channels.get(kind) ?? null;
      }
    }
    return null;
  }

  // --- signal socket -----------------------------------------------------------------

  #openSignal(host: HostState): void {
    if (host.closed || this.#disposed) return;
    let socket: WebSocket;
    try {
      socket = new WebSocket(host.signalUrl);
    } catch (error) {
      this.emit("error", host.peerId, "signal_unavailable", errorText(error), true);
      this.#scheduleReconnect(host);
      return;
    }
    host.socket = socket;
    let refusal: string | null = null;

    socket.addEventListener("open", () => {
      if (host.closed || host.socket !== socket) return;
      host.attempts = 0;
      const hello: SignalClientMessage = {
        type: "hello",
        version: SIGNAL_PROTOCOL_VERSION,
        peer: "host",
        token: host.resumeToken ?? host.token,
        multiplex: true,
      };
      socket.send(JSON.stringify(hello));
    });

    socket.addEventListener("message", (event) => {
      if (host.closed || host.socket !== socket) return;
      if (typeof event.data !== "string") return;
      let message: SignalServerMessage | null = null;
      try {
        message = decodeSignalServerMessage(JSON.parse(event.data));
      } catch {
        this.#failSignal(host, "protocol_error", "The Signal server sent an unreadable message.");
        return;
      }
      if (!message) return;
      void this.#handleSignal(host, message).catch((error) => {
        refusal = errorText(error);
        this.#failSignal(host, "protocol_error", errorText(error));
      });
    });

    socket.addEventListener("close", (event) => {
      if (host.socket !== socket) return;
      host.socket = null;
      const terminal = TERMINAL_CLOSE_CODES.has(event.code);
      this.emit("signalClosed", host.peerId, String(event.code ?? 1006), terminal);
      if (host.closed) return;
      if (terminal) {
        this.#closeHost(host, refusal ?? "The Signal server closed the connection.");
        return;
      }
      this.#scheduleReconnect(host);
    });

    socket.addEventListener("error", () => {
      try {
        socket.close();
      } catch {
        // The close handler schedules the reconnect.
      }
    });
  }

  #scheduleReconnect(host: HostState): void {
    if (host.closed || this.#disposed || host.reconnectTimer) return;
    const delay = Math.min(SIGNAL_RECONNECT_MAX_MS, SIGNAL_RECONNECT_MIN_MS * 2 ** host.attempts);
    host.attempts += 1;
    host.reconnectTimer = setTimeout(() => {
      host.reconnectTimer = null;
      this.#openSignal(host);
    }, delay);
    host.reconnectTimer.unref?.();
  }

  #failSignal(host: HostState, code: string, message: string): void {
    this.emit("error", host.peerId, code, message, false);
    try {
      host.socket?.close();
    } catch {
      // The close handler schedules the reconnect.
    }
  }

  async #handleSignal(host: HostState, message: SignalServerMessage): Promise<void> {
    if (host.closed) return;
    switch (message.type) {
      case "ready": {
        host.resumeToken = message.resumeToken;
        host.iceServers = message.iceServers ?? [];
        if (message.connectionId === null) {
          this.emit("signalReady", host.peerId);
          return;
        }
        const connection = host.connections.get(message.connectionId);
        if (connection?.connection) {
          connection.connection.setConfiguration({ iceServers: this.#iceConfiguration(host) });
          await this.#flushCandidates(connection);
        }
        return;
      }
      case "host-waiting": {
        host.resumeToken = message.resumeToken;
        this.emit("hostWaiting", host.peerId);
        return;
      }
      case "peer-ready": {
        if (message.connectionId === null) return;
        const existing = host.connections.get(message.connectionId);
        if (existing) this.#closeConnection(host, existing, true);
        const connection: Connection = {
          peerId: randomUUID(),
          connectionId: message.connectionId,
          connection: null,
          channels: new Map(),
          decoders: new Map(),
          pendingCandidates: [],
          connected: false,
          pathLost: false,
          closed: false,
        };
        host.connections.set(connection.connectionId, connection);
        connection.connection = this.#createConnection(host, connection);
        const incoming: HeadlessIncomingConnection = {
          hostId: host.peerId,
          connectionId: message.connectionId,
          sessionId: message.sessionId,
          userId: message.userId,
          membershipId: message.membershipId,
          role: message.role,
          sessionExpiresAt: message.sessionExpiresAt,
        };
        this.emit("incoming", connection.peerId, incoming);
        return;
      }
      case "offer": {
        const target = this.#connectionFor(host, message.connectionId);
        if (!target) return;
        const connection = target.connection ?? this.#createConnection(host, target);
        target.connection = connection;
        await connection.setRemoteDescription({ type: "offer", sdp: message.sdp });
        await this.#flushCandidates(target);
        const answer = await connection.createAnswer();
        await connection.setLocalDescription(answer);
        this.#sendSignal(host, {
          type: "answer",
          version: SIGNAL_PROTOCOL_VERSION,
          connectionId: target.connectionId,
          channel: "team",
          sdp: answer.sdp,
        });
        return;
      }
      case "answer": {
        const target = this.#connectionFor(host, message.connectionId);
        if (!target?.connection) return;
        await target.connection.setRemoteDescription({ type: "answer", sdp: message.sdp });
        await this.#flushCandidates(target);
        return;
      }
      case "ice-candidate": {
        const target = this.#connectionFor(host, message.connectionId);
        if (!target) return;
        const candidate: RTCIceCandidateInit = {
          candidate: message.candidate,
          sdpMid: message.sdpMid,
          sdpMLineIndex: message.sdpMLineIndex,
        };
        if (!target.connection?.remoteDescription) target.pendingCandidates.push(candidate);
        else await target.connection.addIceCandidate(candidate);
        return;
      }
      case "ice-restart": {
        const target = this.#connectionFor(host, message.connectionId);
        target?.connection?.restartIce();
        return;
      }
      case "disconnect": {
        const target = this.#connectionFor(host, message.connectionId);
        if (target) this.#closeConnection(host, target, true);
        return;
      }
      case "error": {
        const terminal = TERMINAL_SIGNAL_CODES.has(message.code);
        this.emit("error", host.peerId, message.code, message.message, terminal);
        if (terminal) this.#closeHost(host, message.message);
        return;
      }
      default:
        return;
    }
  }

  #connectionFor(host: HostState, connectionId: string | null): Connection | null {
    if (!connectionId) return null;
    return host.connections.get(connectionId) ?? null;
  }

  #sendSignal(host: HostState, message: unknown): void {
    const socket = host.socket;
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify(message));
  }

  // --- peer connection ---------------------------------------------------------------

  #iceConfiguration(host: HostState): {
    iceServers: { urls: string | string[]; username?: string; credential?: string }[];
  } {
    return {
      iceServers: host.iceServers.map((server) => ({
        urls: server.urls,
        ...(server.username === undefined ? {} : { username: server.username }),
        ...(server.credential === undefined ? {} : { credential: server.credential }),
      })),
    };
  }

  #createConnection(host: HostState, state: Connection): RTCPeerConnection {
    const connection = new RTCPeerConnection(this.#iceConfiguration(host) as never);
    connection.onicecandidate = (event: {
      candidate: { candidate?: string; sdpMid?: string | null; sdpMLineIndex?: number | null } | null;
    }) => {
      const candidate = event?.candidate;
      if (!candidate?.candidate) return;
      this.#sendSignal(host, {
        type: "ice-candidate",
        version: SIGNAL_PROTOCOL_VERSION,
        connectionId: state.connectionId,
        channel: "team",
        candidate: candidate.candidate,
        sdpMid: candidate.sdpMid ?? null,
        sdpMLineIndex: candidate.sdpMLineIndex ?? null,
      });
    };
    connection.ondatachannel = (event: { channel: RTCDataChannel }) => {
      this.#bindChannel(host, state, event.channel);
    };
    connection.onconnectionstatechange = () => {
      if (state.closed) return;
      const phase = connection.connectionState;
      if (phase === "connected") {
        state.pathLost = false;
        this.#reportConnected(state);
      } else if (phase === "failed" || phase === "disconnected") {
        if (state.connected && !state.pathLost) {
          state.pathLost = true;
          this.emit("pathLost", state.peerId);
        }
      } else if (phase === "closed") {
        this.#closeConnection(host, state, true);
      }
    };
    return connection;
  }

  async #flushCandidates(state: Connection): Promise<void> {
    const pending = state.pendingCandidates.splice(0);
    for (const candidate of pending) {
      await state.connection?.addIceCandidate(candidate).catch(() => undefined);
    }
  }

  #bindChannel(host: HostState, state: Connection, channel: RTCDataChannel): void {
    if (channel.label === BROWSER_EGRESS_CHANNEL) {
      // The headless host has no browser: refuse the egress channel instead of pretending.
      channel.close();
      return;
    }
    const kind = channelKind(channel.label);
    if (!kind) {
      channel.close();
      return;
    }
    channel.binaryType = "arraybuffer";
    channel.bufferedAmountLowThreshold = 1024 * 1024;
    state.channels.set(kind, channel);
    const decoder = new TeamWebRtcPayloadDecoder();
    state.decoders.set(kind, decoder);

    channel.onopen = () => {
      if (state.closed) return;
      if (CHANNEL_KINDS.every((name) => state.channels.get(name)?.readyState === "open")) this.#reportConnected(state);
    };
    channel.onmessage = (event: { data: string | ArrayBuffer | Uint8Array }) => {
      if (state.closed || state.channels.get(kind) !== channel) return;
      try {
        const payload = normalizePayload(event.data);
        const data = decoder.push(payload);
        if (data !== undefined) this.emit("data", state.peerId, kind, data);
      } catch (error) {
        this.emit("error", state.peerId, "protocol_error", errorText(error), true);
        this.#closeConnection(host, state, true);
      }
    };
    channel.onerror = () => {
      if (state.closed) return;
      this.emit("error", state.peerId, "data_channel_error", `The ${kind} channel failed.`, false);
    };
    channel.onclose = () => {
      if (state.closed || state.channels.get(kind) !== channel) return;
      this.#closeConnection(host, state, true);
    };
  }

  #reportConnected(state: Connection): void {
    if (state.connected || state.closed) return;
    const localFingerprint = sdpFingerprint(state.connection?.localDescription?.sdp);
    const remoteFingerprint = sdpFingerprint(state.connection?.remoteDescription?.sdp);
    if (!localFingerprint || !remoteFingerprint) return;
    state.connected = true;
    this.emit("connected", state.peerId, { localFingerprint, remoteFingerprint });
  }

  // --- teardown ----------------------------------------------------------------------

  #closeConnection(host: HostState, state: Connection, notify: boolean): void {
    if (state.closed) return;
    state.closed = true;
    for (const channel of state.channels.values()) {
      try {
        channel.close();
      } catch {
        // Already closed.
      }
    }
    state.channels.clear();
    state.decoders.clear();
    try {
      state.connection?.close();
    } catch {
      // Already closed.
    }
    state.connection = null;
    host.connections.delete(state.connectionId);
    if (notify) this.emit("disconnected", state.peerId);
  }

  #closeHost(host: HostState, _reason: string): void {
    if (host.closed) return;
    host.closed = true;
    if (host.reconnectTimer) clearTimeout(host.reconnectTimer);
    host.reconnectTimer = null;
    for (const state of [...host.connections.values()]) this.#closeConnection(host, state, true);
    const socket = host.socket;
    host.socket = null;
    try {
      socket?.close(1000, "The host stopped");
    } catch {
      // Already closed.
    }
    this.#hosts.delete(host.peerId);
  }

  #closePeer(peerId: string): void {
    const host = this.#hosts.get(peerId);
    if (host) this.#closeHost(host, "The host was disconnected.");
  }
}

function normalizePayload(data: string | ArrayBuffer | Uint8Array): string | ArrayBuffer {
  if (typeof data === "string") return data;
  if (data instanceof Uint8Array) {
    const copy = new Uint8Array(data.byteLength);
    copy.set(data);
    return copy.buffer;
  }
  return data;
}
