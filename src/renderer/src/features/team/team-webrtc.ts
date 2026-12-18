import { isString } from "@openbot/contracts/runtime-values";
import { decodeSignalServerMessage } from "@openbot/contracts/signal-protocol/decode";
import {
  SIGNAL_CLIENT_RECONNECT_GRACE_MS,
  SIGNAL_HOME_WATCH_CAPABILITY,
  SIGNAL_NO_READY_CLOSE_CODE,
  SIGNAL_PROTOCOL_VERSION,
  SIGNAL_TEAM_RELAY_CAPABILITY,
  SIGNAL_TURN_CREDENTIAL_TTL_SECONDS,
  SIGNAL_TURN_REFRESH_INTERVAL_MS,
  type SignalClientMessage,
  type SignalServerMessage,
} from "@openbot/contracts/signal-protocol/messages";
import { BROWSER_EGRESS_CHANNEL } from "@openbot/contracts/team-protocol/browser-egress-v1";
import { TEAM_PROTOCOL_V2_CHANNELS } from "@openbot/contracts/team-protocol/v2";
import { sourceText } from "@openbot/i18n/source";
import {
  type IceCandidateTally,
  iceCandidateRoute,
  isPrivateHostCandidate,
  onlyPrivateHostCandidates,
  tallyIceCandidates,
} from "@openbot/team-client/ice-diagnostics";
import {
  REMOTE_REQUEST_MAX_WAIT_MILLISECONDS,
  TRANSPORT_PROGRESS_MIN_BYTES,
} from "@openbot/team-client/remote-path-watch";
import { TEAM_RELAY_DELAY_MS, TeamRelay } from "@openbot/team-client/team-relay";
import { encodeTeamWebRtcPayload, TeamWebRtcPayloadDecoder } from "./team-webrtc-framing";
import { privateNetworkSdp } from "./team-webrtc-private-network";

export interface BridgeCommand {
  commandId: string;
  type:
    | "connect"
    | "prepare-signal"
    | "disconnect"
    | "disconnect-peer"
    | "send"
    | "restart-ice"
    | "renew-host-signal"
    | "move-signal"
    | "set-private-network"
    | "open-egress"
    | "close-egress"
    | "send-egress"
    | "close"
    | "ping";
  peerId: string;
  signalUrl?: string;
  token?: string;
  peer?: "host" | "client";
  iceTransportPolicy?: "all" | "relay";
  privateNetwork?: boolean;
  waitForHost?: boolean;
  channel?: "rpc" | "events" | "files" | "desktop";
  data?: string | ArrayBuffer;
  deflate?: boolean;
}

interface MainBridgeMessage {
  type: string;
  commandId?: string;
  peerId?: string;
  hostId?: string;
  channel?: "rpc" | "events" | "files" | "desktop";
  data?: string | ArrayBuffer;
  path?: "p2p" | "relay";
  route?: string;
  side?: "host" | "client";
  url?: string;
  errorCode?: number;
  errorText?: string;
  code?: string;
  message?: string;
  terminal?: boolean;
  connectionId?: string | null;
  sessionId?: string;
  userId?: string;
  membershipId?: string;
  role?: "owner" | "admin" | "member" | "peer";
  sessionExpiresAt?: number;
  localFingerprint?: string;
  remoteFingerprint?: string;
  iceServers?: RTCIceServer[];
  retryInMs?: number;
  withinMs?: number;
  capabilities?: string[];
  candidates?: number;
  privateOnly?: boolean;
  privateNetwork?: boolean;
  wasConnected?: boolean;
  localCandidates?: IceCandidateTally;
  remoteCandidates?: IceCandidateTally;
}

interface PeerState {
  id: string;
  signalHost: PeerState | null;
  clients: Map<string, PeerState>;
  role: "host" | "client";
  signalUrl: string;
  token: string;
  resumeToken: string | null;
  resumeFrom: string | null;
  socket: WebSocket | null;
  connectionId: string | null;
  peerConnection: RTCPeerConnection | null;
  transport: "rtc" | "relay" | null;
  relay: TeamRelay | null;
  relayTimer: number | null;
  relayPending: boolean;
  rtcSetupFailed: boolean;
  stopWaitingForRtc: (() => void) | null;
  relayEgress: boolean;
  relayBytes: number;
  iceServers: RTCIceServer[];
  iceTransportPolicy: "all" | "relay";
  privateNetwork: boolean;
  waitForHost: boolean;
  channels: Partial<Record<"rpc" | "events" | "files" | "desktop", RTCDataChannel>>;
  payloadDecoders: Partial<Record<"rpc" | "events" | "files" | "desktop", TeamWebRtcPayloadDecoder>>;
  egress: RTCDataChannel | null;
  egressChain: Promise<void>;
  reconnectAttempt: number;
  reconnectTimer: number | null;
  turnRefreshTimer: number | null;
  turnRefreshDueAt: number;
  signalRenewTimer: number | null;
  hostWaitTimer: number | null;
  signalReadyTimer: number | null;
  signalProbeTimer: number | null;
  disconnectedTimer: number | null;
  iceRestartPending: boolean;
  iceRestarting: boolean;
  iceRestarts: number;
  restartIceOnReady: boolean;
  pathLost: boolean;
  signalChain: Promise<void>;
  unconfirmedSessions: Map<string, number>;
  reconfirmClockStartedAt: number | null;
  reconfirmTimer: number | null;
  rpcAwaiting: number;
  rpcSentAt: number;
  transportProgressTimer: number | null;
  receivedOnPath: { connection: RTCPeerConnection | TeamRelay; bytes: number } | null;
  preparedOffer: boolean;
  preparedIceAt: number;
  closed: boolean;
}

const SIGNAL_RENEW_DELAY_MS = 8_000;
const HOST_WAIT_RENEW_MS = 60_000;
const DISCONNECT_GRACE_MS = 15_000;
const SIGNAL_READY_DEADLINE_MS = 30_000;
const SIGNAL_PROBE_INTERVAL_MS = 4 * 60_000;
const RELAYED_FRAME_DEADLINE_MS = 30_000;
const SIGNAL_HOLD_SPREAD_MS = 5_000;
export const CLIENT_RECONFIRM_MS = SIGNAL_CLIENT_RECONNECT_GRACE_MS + 60_000;

const peers = new Map<string, PeerState>();
const remoteCandidateLines = new WeakMap<RTCPeerConnection, string[]>();
const MAX_CANDIDATES_BEFORE_OFFER = 64;
const candidatesBeforeOffer = new WeakMap<RTCPeerConnection, RTCIceCandidateInit[]>();
const connectedPeers = new WeakSet<RTCPeerConnection>();
const reportedIceFailures = new WeakSet<RTCPeerConnection>();
let signalRetryAt = 0;

interface PreparedSignal {
  signalUrl: string;
  socket: WebSocket;
  refused: boolean;
  timer: number;
  listeners: AbortController;
}
const PREPARED_SIGNAL_LIFETIME_MS = 30_000;
const preparedSignals = new Map<string, PreparedSignal>();

interface PreparedPeer {
  signalUrl: string;
  state: PeerState;
  iceAt: number;
  timer: number;
}
const ICE_SERVERS_REUSE_MS = (SIGNAL_TURN_CREDENTIAL_TTL_SECONDS * 1_000) / 2;
const knownIceServers = new Map<
  string,
  { signalUrl: string; iceTransportPolicy: "all" | "relay"; iceServers: RTCIceServer[]; at: number }
>();
const preparedPeers = new Map<string, PreparedPeer>();
const dataChannelNames = ["rpc", "events", "files", "desktop"] as const;
const DATA_CHANNEL_QUEUE_BYTES = 256 * 1024;
const DATA_CHANNEL_LOW_BYTES = 64 * 1024;
const EGRESS_QUEUE_BYTES = 4 * 1024 * 1024;
const TRANSPORT_PROGRESS_INTERVAL_MS = 1_000;
const CHANNEL_STALL_MS = 60_000;
const CHANNEL_DRAIN_CHECK_MS = 1_000;
const queuedBytes = new WeakMap<RTCDataChannel, number>();
const maximumIceRestarts = 10;
let mainPort: MessagePort;

const receiveMainPort = (event: MessageEvent): void => {
  if (event.source !== window || event.data !== "openbot-team-webrtc-port") return;
  const port = event.ports[0];
  if (!port) throw new Error("The Team WebRTC message port is missing.");
  window.removeEventListener("message", receiveMainPort);
  mainPort = port;
  mainPort.onmessage = (event: MessageEvent<BridgeCommand>) => void handleCommand(event.data);
  mainPort.start();
  post({ type: "bridge-ready" });
};
window.addEventListener("message", receiveMainPort);

window.addEventListener("online", () => {
  for (const state of peers.values()) if (!state.signalHost) renewSignal(state);
});

async function handleCommand(command: BridgeCommand): Promise<void> {
  try {
    if (command.type === "connect") {
      if (
        !command.signalUrl ||
        !command.token ||
        !command.peer ||
        (command.iceTransportPolicy !== "all" && command.iceTransportPolicy !== "relay")
      )
        throw new Error("The WebRTC connection command is invalid.");
      const prepared = takePreparedSignal(command.peerId, command.signalUrl);
      const preparedPeer =
        command.peer === "client"
          ? takePreparedPeer(command.peerId, command.signalUrl, command.iceTransportPolicy)
          : null;
      disconnect(command.peerId);
      const fresh = newPeerState({
        id: command.peerId,
        role: command.peer,
        signalUrl: command.signalUrl,
        token: command.token,
        iceTransportPolicy: command.iceTransportPolicy,
        privateNetwork: command.peer === "host" && command.privateNetwork === true,
        waitForHost: command.peer === "client" && command.waitForHost === true,
      });
      const state = preparedPeer ? adoptPreparedPeer(preparedPeer, fresh) : fresh;
      peers.set(state.id, state);
      connectSignal(state, prepared);
    } else if (command.type === "prepare-signal") {
      if (!command.signalUrl) throw new Error("The WebRTC connection command is invalid.");
      prepareSignal(command.peerId, command.signalUrl);
      if (command.iceTransportPolicy === "all" || command.iceTransportPolicy === "relay")
        preparePeer(command.peerId, command.signalUrl, command.iceTransportPolicy);
    } else if (command.type === "disconnect") {
      disconnect(command.peerId);
    } else if (command.type === "disconnect-peer") {
      const state = requirePeer(command.peerId);
      if (state.signalHost) disconnect(state.id);
      else disconnectPeerConnection(state);
    } else if (command.type === "send") {
      const state = requirePeer(command.peerId);
      const { channel, data } = command;
      if (!channel || data === undefined) throw new Error(sourceText("error.remote.channelNotOpen"));
      const deflate = command.deflate === true && (channel === "rpc" || channel === "events");
      if (channel === "rpc") awaitRpcAnswer(state);
      try {
        if (state.relay?.open) await state.relay.send(channel, data, deflate);
        else {
          const rtc = state.channels[channel];
          if (rtc?.readyState !== "open") throw new Error(sourceText("error.remote.channelNotOpen"));
          await sendChannelPayload(state, rtc, data, deflate);
        }
      } catch (error) {
        if (channel === "rpc") stopAwaitingRpcAnswer(state);
        throw error;
      }
    } else if (command.type === "open-egress") {
      const state = requirePeer(command.peerId);
      if (state.role !== "client") throw new Error(sourceText("error.remote.channelNotOpen"));
      if (state.relay?.open) {
        const relay = state.relay;
        if (!state.relayEgress) {
          setRelayEgress(state, true);
          await relay.send("egress", "open").catch((error: unknown) => {
            if (state.relay === relay) setRelayEgress(state, false);
            throw error;
          });
        }
      } else if (!state.peerConnection || state.channels.rpc?.readyState !== "open")
        throw new Error(sourceText("error.remote.channelNotOpen"));
      else if (!state.egress || state.egress.readyState === "closing" || state.egress.readyState === "closed")
        bindEgressChannel(state, state.peerConnection.createDataChannel(BROWSER_EGRESS_CHANNEL, { ordered: true }));
    } else if (command.type === "close-egress") {
      const state = peers.get(command.peerId);
      if (state?.relay?.open && state.relayEgress) {
        setRelayEgress(state, false);
        await state.relay.send("egress", "close");
      } else state?.egress?.close();
    } else if (command.type === "send-egress") {
      const state = requirePeer(command.peerId);
      const channel = state.egress;
      const data = command.data;
      if (data === undefined) throw new Error(sourceText("error.remote.channelNotOpen"));
      if (state.relay?.open && state.relayEgress) await state.relay.send("egress", data);
      else {
        if (channel?.readyState !== "open") throw new Error(sourceText("error.remote.channelNotOpen"));
        const sent = state.egressChain.then(async () => {
          await waitForWritableChannel(channel, EGRESS_QUEUE_BYTES);
          if (channel.readyState !== "open") throw new Error(sourceText("error.remote.channelNotOpen"));
          sendQueued(channel, data);
        });
        state.egressChain = sent.catch(() => undefined);
        await sent;
      }
    } else if (command.type === "restart-ice") {
      await restartIce(requirePeer(command.peerId));
    } else if (command.type === "renew-host-signal") {
      for (const state of peers.values()) if (state.role === "host" && !state.signalHost) renewSignal(state);
    } else if (command.type === "move-signal") {
      const state = peers.get(command.peerId);
      if (
        !command.signalUrl ||
        !command.token ||
        !state ||
        state.signalHost ||
        state.closed ||
        (state.role === "client" && (state.peerConnection || state.transport))
      )
        throw new Error("The WebRTC connection command is invalid.");
      if (state.role === "host") moveSignal(state, command.signalUrl, command.token);
      else moveClientSignal(state, command.signalUrl, command.token);
    } else if (command.type === "set-private-network") {
      const host = peers.get(command.peerId);
      if (host) setPrivateNetwork(host, command.privateNetwork === true);
    } else if (command.type === "close") {
      for (const peerId of [...preparedSignals.keys()]) dropPreparedSignal(peerId);
      for (const peerId of [...preparedPeers.keys()]) dropPreparedPeer(peerId);
      knownIceServers.clear();
      for (const peerId of [...peers.keys()]) disconnect(peerId);
    }
    post({ type: "command-complete", commandId: command.commandId });
  } catch (error) {
    post({
      type: "command-error",
      commandId: command.commandId,
      message: commandFailureText(error),
    });
  }
}

function newPeerState(
  input: Pick<
    PeerState,
    "id" | "role" | "signalUrl" | "token" | "iceTransportPolicy" | "privateNetwork" | "waitForHost"
  >,
): PeerState {
  return {
    id: input.id,
    signalHost: null,
    clients: new Map(),
    role: input.role,
    signalUrl: input.signalUrl,
    token: input.token,
    resumeToken: null,
    resumeFrom: null,
    socket: null,
    connectionId: null,
    peerConnection: null,
    transport: null,
    relay: null,
    relayTimer: null,
    relayPending: false,
    rtcSetupFailed: false,
    stopWaitingForRtc: null,
    relayEgress: false,
    relayBytes: 0,
    iceServers: [],
    iceTransportPolicy: input.iceTransportPolicy,
    privateNetwork: input.privateNetwork,
    waitForHost: input.waitForHost,
    channels: {},
    payloadDecoders: {},
    egress: null,
    egressChain: Promise.resolve(),
    reconnectAttempt: 0,
    reconnectTimer: null,
    turnRefreshTimer: null,
    turnRefreshDueAt: 0,
    signalRenewTimer: null,
    hostWaitTimer: null,
    signalReadyTimer: null,
    signalProbeTimer: null,
    disconnectedTimer: null,
    iceRestartPending: false,
    iceRestarting: false,
    iceRestarts: 0,
    restartIceOnReady: false,
    pathLost: false,
    signalChain: Promise.resolve(),
    unconfirmedSessions: new Map(),
    reconfirmClockStartedAt: null,
    reconfirmTimer: null,
    rpcAwaiting: 0,
    rpcSentAt: 0,
    transportProgressTimer: null,
    receivedOnPath: null,
    preparedOffer: false,
    preparedIceAt: 0,
    closed: false,
  };
}

function commandFailureText(error: unknown): string {
  return error instanceof Error && error.name === "Error"
    ? error.message
    : sourceText("error.remote.webRtcCommandFailed");
}

function prepareSignal(peerId: string, signalUrl: string): void {
  if (peers.has(peerId)) return;
  dropPreparedSignal(peerId);
  if (Date.now() < signalRetryAt) return;
  const socket = new WebSocket(signalUrl);
  const listeners = new AbortController();
  const prepared: PreparedSignal = {
    signalUrl,
    socket,
    refused: false,
    timer: window.setTimeout(() => dropPreparedSignal(peerId), PREPARED_SIGNAL_LIFETIME_MS),
    listeners,
  };
  const drop = () => {
    if (preparedSignals.get(peerId) === prepared) dropPreparedSignal(peerId);
  };
  socket.addEventListener("open", () => post({ type: "signal-open", peerId }), { signal: listeners.signal });
  let refusal: string | null = null;
  socket.addEventListener(
    "message",
    (event) => {
      prepared.refused = true;
      refusal = signalErrorCode(event.data) ?? refusal;
    },
    { signal: listeners.signal },
  );
  socket.addEventListener(
    "close",
    (event) => {
      holdSignalAfterClose(event.code, refusal);
      drop();
    },
    { signal: listeners.signal },
  );
  socket.addEventListener("error", drop, { signal: listeners.signal });
  preparedSignals.set(peerId, prepared);
}

function takePreparedSignal(peerId: string, signalUrl: string): WebSocket | null {
  const prepared = preparedSignals.get(peerId);
  if (!prepared) return null;
  preparedSignals.delete(peerId);
  clearTimeout(prepared.timer);
  prepared.listeners.abort();
  const usable =
    prepared.signalUrl === signalUrl &&
    !prepared.refused &&
    (prepared.socket.readyState === WebSocket.CONNECTING || prepared.socket.readyState === WebSocket.OPEN);
  if (usable) return prepared.socket;
  prepared.socket.close(1000, "Peer stopped");
  return null;
}

function dropPreparedSignal(peerId: string): void {
  takePreparedSignal(peerId, "")?.close(1000, "Peer stopped");
}

function preparePeer(peerId: string, signalUrl: string, iceTransportPolicy: "all" | "relay"): void {
  if (peers.has(peerId)) return;
  dropPreparedPeer(peerId);
  const known = knownIceServers.get(peerId);
  if (
    !known ||
    known.signalUrl !== signalUrl ||
    known.iceTransportPolicy !== iceTransportPolicy ||
    Date.now() - known.at >= ICE_SERVERS_REUSE_MS
  )
    return;
  const state = newPeerState({
    id: peerId,
    role: "client",
    signalUrl,
    token: "",
    iceTransportPolicy,
    privateNetwork: false,
    waitForHost: false,
  });
  state.iceServers = known.iceServers;
  state.preparedOffer = true;
  const connection = createPeerConnection(state, state.iceServers);
  for (const name of dataChannelNames) createDataChannel(state, connection, name);
  const prepared: PreparedPeer = {
    signalUrl,
    state,
    iceAt: known.at,
    timer: window.setTimeout(() => {
      if (preparedPeers.get(peerId) === prepared) dropPreparedPeer(peerId);
    }, PREPARED_SIGNAL_LIFETIME_MS),
  };
  preparedPeers.set(peerId, prepared);
  void connection
    .createOffer()
    .then((offer) => (state.peerConnection === connection ? connection.setLocalDescription(offer) : undefined))
    .catch(() => {
      if (preparedPeers.get(peerId) === prepared) dropPreparedPeer(peerId);
    });
}

function takePreparedPeer(peerId: string, signalUrl: string, iceTransportPolicy: "all" | "relay"): PreparedPeer | null {
  const prepared = preparedPeers.get(peerId);
  if (!prepared) return null;
  preparedPeers.delete(peerId);
  clearTimeout(prepared.timer);
  const connection = prepared.state.peerConnection;
  const usable =
    prepared.signalUrl === signalUrl &&
    prepared.state.iceTransportPolicy === iceTransportPolicy &&
    connection !== null &&
    connection.signalingState !== "closed" &&
    connection.connectionState !== "failed";
  if (usable) return prepared;
  discardPeerConnection(prepared.state);
  return null;
}

function dropPreparedPeer(peerId: string): void {
  const prepared = takePreparedPeer(peerId, "", "all");
  if (prepared) discardPeerConnection(prepared.state);
}

function adoptPreparedPeer({ state: prepared, iceAt }: PreparedPeer, fresh: PeerState): PeerState {
  return Object.assign(prepared, {
    ...fresh,
    peerConnection: prepared.peerConnection,
    iceServers: prepared.iceServers,
    channels: prepared.channels,
    payloadDecoders: prepared.payloadDecoders,
    preparedOffer: true,
    preparedIceAt: iceAt,
  });
}

function discardPeerConnection(state: PeerState): void {
  const egress = state.egress;
  state.egress = null;
  egress?.close();
  if (egress && !state.closed) post({ type: "egress-closed", peerId: state.id });
  const connection = state.peerConnection;
  state.preparedOffer = false;
  state.peerConnection = null;
  state.channels = {};
  for (const decoder of Object.values(state.payloadDecoders)) decoder?.reset();
  state.payloadDecoders = {};
  connection?.close();
}

function connectSignal(state: PeerState, prepared: WebSocket | null = null): void {
  if (state.closed || state.socket) {
    prepared?.close(1000, "Peer stopped");
    return;
  }
  if (Date.now() < signalRetryAt) {
    prepared?.close(1000, "Signal retry pending");
    scheduleSignalReconnect(state);
    return;
  }
  const socket = prepared ?? new WebSocket(state.signalUrl);
  state.socket = socket;
  if (state.role === "host") state.signalChain = Promise.resolve();
  const sendHello = () => {
    const hello: SignalClientMessage = {
      type: "hello",
      version: SIGNAL_PROTOCOL_VERSION,
      peer: state.role,
      token: state.resumeToken ?? state.token,
      goAway: true,
      ...(state.role === "host" ? { multiplex: true, peerClients: true } : {}),
      ...(!state.privateNetwork ? { teamRelay: true } : {}),
      ...(state.role === "client" && !state.resumeToken && state.resumeFrom ? { resumeFrom: state.resumeFrom } : {}),
      ...(state.waitForHost ? { waitForHost: true } : {}),
    };
    socket.send(JSON.stringify(hello));
    if (state.role === "host") markClientsUnconfirmed(state);
    awaitSignalReady(state, socket);
  };
  const open = prepared?.readyState === WebSocket.OPEN;
  if (!open)
    socket.addEventListener("open", () => {
      post({ type: "signal-open", peerId: state.id });
      sendHello();
    });
  let refusal: string | null = null;
  socket.addEventListener("message", (event) => {
    if (!isString(event.data)) return;
    refusal = signalErrorCode(event.data) ?? refusal;
    if (state.closed || state.socket !== socket) return;
    let message: SignalServerMessage | null;
    try {
      message = decodeSignalServerMessage(JSON.parse(event.data));
    } catch {
      return failSignalProtocol(state);
    }
    if (!message) return;
    if (message.type === "team-relay-unavailable") {
      if (state.connectionId === message.connectionId && state.relayPending && !state.relay && !state.transport)
        relayLost(state, false);
      return;
    }
    if (message.type === "team-relay-grant" && acceptRelayGrant(state, message)) return;
    state.signalChain = state.signalChain
      .then(async () => {
        if (!state.closed && state.socket === socket) await processSignalFrame(state, message);
      })
      .catch(() => {
        if (state.closed || state.socket !== socket || state.transport === "relay") return;
        if (
          (message.type === "ready" || message.type === "answer" || message.type === "ice-candidate") &&
          waitForRelayAfterRtcError(state)
        )
          return;
        failPeer(state);
      })
      .then(() => {
        if (state.socket === socket) probeSignalLater(state);
      });
  });
  socket.addEventListener("close", (event) => {
    if (state.socket !== socket) return;
    state.socket = null;
    clearSignalLiveness(state);
    if (state.role === "host") pauseClientReconfirm(state);
    if (state.role === "host" && !state.closed)
      post({ type: "signal-closed", peerId: state.id, code: String(event.code), terminal: event.code === 4000 });
    if (event.code === 4000) {
      disconnect(state.id);
      post({ type: "peer-disconnected", peerId: state.id });
      return;
    }
    holdSignalAfterClose(event.code, refusal);
    if (!state.closed) scheduleSignalReconnect(state);
  });
  socket.addEventListener("error", () => socket.close());
  if (open) sendHello();
}

async function processSignalFrame(state: PeerState, message: SignalServerMessage): Promise<void> {
  if (state.transport || (state.role === "host" && !state.signalHost)) return handleSignal(state, message);
  const stopped = new Promise<void>((resolve) => {
    state.stopWaitingForRtc = resolve;
  });
  try {
    await Promise.race([handleSignal(state, message), stopped]);
  } finally {
    state.stopWaitingForRtc = null;
  }
}

async function handleSignal(state: PeerState, message: SignalServerMessage): Promise<void> {
  if (
    message.type === "slack-delivery" ||
    message.type === "discord-session" ||
    message.type === "discord-delivery" ||
    message.type === "webhook-ready" ||
    message.type === "webhook-delivery" ||
    message.type === "github-ready" ||
    message.type === "github-delivery" ||
    message.type === "ingress-routes-result" ||
    message.type === "ingress-resume" ||
    message.type === "telegram-delivery" ||
    message.type === "telegram-call-result" ||
    message.type === "queued-delivery" ||
    message.type === "watch-delivery"
  )
    return;
  if (message.type === "host-waiting") {
    state.reconnectAttempt = 0;
    state.resumeToken = message.resumeToken;
    state.resumeFrom = null;
    if (state.role === "client" && message.capabilities?.includes(SIGNAL_HOME_WATCH_CAPABILITY) === true)
      renewWaitingSignalLater(state);
    post({
      type: "host-waiting",
      peerId: state.id,
      ...(message.capabilities === undefined ? {} : { capabilities: message.capabilities }),
    });
    return;
  }
  if (message.type === "sessions-ended") {
    if (state.role === "host" && !state.signalHost) endSessions(state, message.sessionIds);
    return;
  }
  if (message.type === "go-away") {
    if (
      (state.role === "host" && !state.signalHost) ||
      (state.role === "client" && !state.peerConnection && !state.transport)
    )
      post({ type: "signal-go-away", peerId: state.id, withinMs: message.withinMs });
    return;
  }
  if (message.type === "account-profile-changed") {
    post({ type: "account-profile-changed", peerId: state.id });
    return;
  }
  if (message.type === "account-servers-changed") {
    post({ type: "account-servers-changed", peerId: state.id });
    return;
  }
  if (message.type === "error") {
    if (message.code === "rate_limited") {
      signalRetryAt = Date.now() + 60_000;
      state.socket?.close();
    }
    const staleRelay = message.code === "permission_denied" && state.role === "host";
    const terminal =
      message.code === "session_revoked" ||
      message.code === "authentication_required" ||
      (message.code === "permission_denied" && !staleRelay) ||
      message.code === "host_busy";
    post({
      type: "peer-error",
      peerId: state.id,
      code: message.code,
      message: message.message,
      terminal,
    });
    if (terminal) {
      disconnect(state.id);
      post({ type: "peer-disconnected", peerId: state.id });
    }
    return;
  }
  if (message.type === "ready") {
    state.reconnectAttempt = 0;
    clearSignalLiveness(state);
    clearHostWait(state);
    if (state.transport === "relay" && message.connectionId && message.connectionId !== state.connectionId) {
      state.connectionId = null;
      dropConnection(state);
      return;
    }
    const turnRefresh = message.connectionId === null;
    const client = state.role === "client" && state.connectionId ? state.peerConnection : null;
    const shouldRestartIce = Boolean(
      client &&
        (state.restartIceOnReady ||
          client.connectionState !== "connected" ||
          (turnRefresh &&
            (await selectedPath(client).then(
              ({ path }) => path,
              () => "relay",
            )) === "relay")),
    );
    state.restartIceOnReady = false;
    state.resumeToken = message.resumeToken;
    state.resumeFrom = null;
    if (message.connectionId && state.role === "client") {
      if (!state.transport && message.connectionId !== state.connectionId) closeRelay(state);
      state.connectionId = message.connectionId;
      if (message.capabilities?.includes(SIGNAL_TEAM_RELAY_CAPABILITY)) scheduleRelay(state, message.connectionId);
    }
    state.iceServers = message.iceServers;
    if (state.preparedOffer && Date.now() - state.preparedIceAt >= ICE_SERVERS_REUSE_MS) discardPeerConnection(state);
    if (state.role === "client" && !state.signalHost)
      knownIceServers.set(state.id, {
        signalUrl: state.signalUrl,
        iceTransportPolicy: state.iceTransportPolicy,
        iceServers: message.iceServers,
        at: Date.now(),
      });
    for (const client of state.clients.values()) {
      client.iceServers = state.iceServers;
      client.peerConnection?.setConfiguration({
        iceServers: usableIceServers(client),
        bundlePolicy: "max-bundle",
        iceTransportPolicy: client.iceTransportPolicy,
      });
      post({ type: "ice-servers", peerId: client.id, iceServers: usableIceServers(client) });
    }
    if (state.peerConnection)
      state.peerConnection.setConfiguration({
        iceServers: usableIceServers(state),
        bundlePolicy: "max-bundle",
        iceTransportPolicy: state.iceTransportPolicy,
      });
    if (state.preparedOffer)
      scheduleTurnRefresh(state, Math.max(0, state.preparedIceAt + SIGNAL_TURN_REFRESH_INTERVAL_MS - Date.now()));
    else if (state.role === "client" && state.peerConnection && !shouldRestartIce && !turnRefresh)
      scheduleTurnRefresh(state, Math.max(0, state.turnRefreshDueAt - Date.now()));
    else scheduleTurnRefresh(state);
    post({ type: "ice-servers", peerId: state.id, iceServers: usableIceServers(state) });
    post({ type: "signal-ready", peerId: state.id });
    if (state.role === "host" && !state.signalHost) armClientReconfirm(state);
    if (shouldRestartIce) state.iceRestartPending = true;
    if (state.iceRestartPending) await retryPendingIceRestart(state);
    if (
      state.role === "client" &&
      state.connectionId &&
      !state.transport &&
      (!state.peerConnection || state.preparedOffer)
    )
      await sendClientOffer(state, state.connectionId);
    return;
  }
  if (message.type === "peer-ready" && state.role === "host") {
    state.unconfirmedSessions.delete(message.sessionId);
    let client = state.clients.get(message.sessionId);
    if (
      client &&
      (!message.resumed || (client.transport === "relay" && client.connectionId !== message.connectionId))
    ) {
      client.connectionId = null;
      disconnect(client.id);
      client = undefined;
    }
    if (!client) {
      client = {
        ...state,
        id: crypto.randomUUID(),
        signalHost: state,
        clients: new Map(),
        socket: null,
        connectionId: null,
        peerConnection: null,
        channels: {},
        payloadDecoders: {},
        reconnectTimer: null,
        turnRefreshTimer: null,
        turnRefreshDueAt: 0,
        signalRenewTimer: null,
        hostWaitTimer: null,
        signalReadyTimer: null,
        signalProbeTimer: null,
        disconnectedTimer: null,
        pathLost: false,
        signalChain: Promise.resolve(),
        unconfirmedSessions: new Map(),
        reconfirmClockStartedAt: null,
        reconfirmTimer: null,
      };
      state.clients.set(message.sessionId, client);
      peers.set(client.id, client);
    }
    if (client.connectionId !== message.connectionId) {
      if (!client.transport) closeRelay(client);
      if (client.peerConnection) candidatesBeforeOffer.delete(client.peerConnection);
    }
    client.connectionId = message.connectionId;
    if (!client.transport) client.relayPending = message.teamRelay === true;
    post({
      type: "incoming-peer",
      peerId: client.id,
      hostId: state.id,
      connectionId: message.connectionId,
      sessionId: message.sessionId,
      userId: message.userId,
      membershipId: message.membershipId,
      role: message.role,
      sessionExpiresAt: message.sessionExpiresAt,
    });
    if (!client.peerConnection && !client.transport) {
      try {
        createPeerConnection(client, client.iceServers);
      } catch {
        if (!waitForRelayAfterRtcError(client)) dropConnection(client);
      }
    }
    return;
  }
  if (message.type === "team-relay-grant") {
    acceptRelayGrant(state, message);
    return;
  }
  if (state.role === "host" && !state.signalHost && message.connectionId) {
    const client = [...state.clients.values()].find((peer) => peer.connectionId === message.connectionId);
    if (client) {
      let deadline = 0;
      try {
        await Promise.race([
          processSignalFrame(client, message),
          new Promise<never>((_, reject) => {
            deadline = window.setTimeout(() => reject(new Error("Relayed frame timed out")), RELAYED_FRAME_DEADLINE_MS);
          }),
        ]);
      } catch {
        if (!client.closed && client.transport !== "relay" && !waitForRelayAfterRtcError(client)) {
          failPeer(client);
          disconnect(client.id);
        }
      } finally {
        clearTimeout(deadline);
      }
    }
    return;
  }
  if (message.type === "disconnect" && message.connectionId === state.connectionId) {
    if (state.signalHost) {
      state.connectionId = null;
      disconnect(state.id);
      return;
    }
    state.connectionId = null;
    disconnectPeerConnection(state);
    post({ type: "peer-disconnected", peerId: state.id });
    return;
  }
  if (
    message.type !== "offer" &&
    message.type !== "answer" &&
    message.type !== "ice-candidate" &&
    message.type !== "ice-restart"
  ) {
    return;
  }
  if (message.channel !== "team" || message.connectionId !== state.connectionId || state.transport === "relay") return;
  if (message.type === "offer") {
    const connection = state.peerConnection ?? createPeerConnection(state, state.iceServers);
    if (restartsIce(connection, message.sdp) && ++state.iceRestarts > maximumIceRestarts) {
      dropConnection(state);
      return;
    }
    await connection.setRemoteDescription({
      type: "offer",
      sdp: state.privateNetwork ? privateNetworkSdp(message.sdp) : message.sdp,
    });
    if (state.closed || state.peerConnection !== connection) return;
    const pending = candidatesBeforeOffer.get(connection);
    if (pending) {
      candidatesBeforeOffer.delete(connection);
      for (const candidate of pending) {
        await connection.addIceCandidate(candidate);
        if (state.closed || state.peerConnection !== connection) return;
      }
    }
    const answer = await connection.createAnswer();
    if (state.closed || state.peerConnection !== connection) return;
    await connection.setLocalDescription(answer);
    if (state.closed || state.peerConnection !== connection) return;
    sendSignal(state, {
      type: "answer",
      version: SIGNAL_PROTOCOL_VERSION,
      connectionId: message.connectionId,
      channel: "team",
      sdp: state.privateNetwork ? privateNetworkSdp(requiredDescriptionSdp(answer)) : requiredDescriptionSdp(answer),
    });
  } else if (message.type === "answer") {
    const previousFingerprint = sdpFingerprint(state.peerConnection?.remoteDescription?.sdp);
    if (previousFingerprint && sdpFingerprint(message.sdp) !== previousFingerprint) {
      dropConnection(state);
      return;
    }
    await state.peerConnection?.setRemoteDescription({ type: "answer", sdp: message.sdp });
    countRemoteCandidates(state, sdpCandidateLines(message.sdp));
  } else if (message.type === "ice-candidate") {
    countRemoteCandidates(state, [message.candidate]);
    if (state.privateNetwork && !isPrivateHostCandidate(message.candidate)) return;
    const connection = state.peerConnection;
    if (!connection) return;
    const candidate = {
      candidate: message.candidate,
      sdpMid: message.sdpMid,
      sdpMLineIndex: message.sdpMLineIndex,
    };
    if (state.role === "host" && !connection.remoteDescription) {
      const pending = candidatesBeforeOffer.get(connection) ?? [];
      if (pending.length >= MAX_CANDIDATES_BEFORE_OFFER) return;
      pending.push(candidate);
      candidatesBeforeOffer.set(connection, pending);
      return;
    }
    await connection.addIceCandidate(candidate);
  } else {
    await restartIce(state);
  }
}

function scheduleRelay(state: PeerState, connectionId: string): void {
  if (state.transport || state.relayTimer !== null || state.relay) return;
  const socket = state.socket;
  state.relayTimer = window.setTimeout(() => {
    if (state.connectionId === connectionId && state.socket === socket) requestPendingRelay(state);
    state.relayTimer = null;
  }, TEAM_RELAY_DELAY_MS);
}

function requestPendingRelay(state: PeerState): boolean {
  if (state.closed || state.transport || state.privateNetwork) return false;
  if (state.relay || state.relayPending) return true;
  if (state.relayTimer === null || !state.connectionId || state.socket?.readyState !== WebSocket.OPEN) return false;
  clearTimeout(state.relayTimer);
  state.relayTimer = null;
  try {
    sendSignal(state, {
      type: "team-relay-request",
      version: SIGNAL_PROTOCOL_VERSION,
      connectionId: state.connectionId,
    });
    state.relayPending = true;
    return true;
  } catch {
    return false;
  }
}

function waitForRelayAfterRtcError(state: PeerState): boolean {
  if (!requestPendingRelay(state)) return false;
  state.rtcSetupFailed = true;
  if (state.signalHost) state.disconnectedTimer ??= window.setTimeout(() => dropConnection(state), DISCONNECT_GRACE_MS);
  return true;
}

function relayLost(state: PeerState, selected: boolean): void {
  state.relay = null;
  state.relayPending = false;
  if (selected || state.rtcSetupFailed) dropConnection(state);
}

function closeRelay(state: PeerState): void {
  if (state.relayTimer !== null) clearTimeout(state.relayTimer);
  state.relayTimer = null;
  state.relayPending = false;
  state.rtcSetupFailed = false;
  setRelayEgress(state, false);
  const relay = state.relay;
  state.relay = null;
  relay?.close();
  state.relayBytes = 0;
}

function acceptRelayGrant(
  state: PeerState,
  message: Extract<SignalServerMessage, { type: "team-relay-grant" }>,
): boolean {
  const target =
    state.role === "client"
      ? state
      : [...state.clients.values()].find((peer) => peer.connectionId === message.connectionId);
  if (!target || target.connectionId !== message.connectionId) return false;
  try {
    startRelay(target, message.connectionId, message.grant);
  } catch {
    relayLost(target, false);
  }
  return true;
}

function startRelay(state: PeerState, connectionId: string, grant: string): void {
  if (state.closed || state.privateNetwork || state.transport || state.relay) return;
  if (!state.relayPending) return;
  const current = () => !state.closed && !state.privateNetwork && state.relay === relay;
  const relay: TeamRelay = new TeamRelay({
    role: state.role,
    signalUrl: (state.signalHost ?? state).signalUrl,
    connectionId,
    grant,
    accept: () => current() && state.connectionId === connectionId && !state.transport,
    connected: (binding) => {
      if (!current()) return;
      state.transport = "relay";
      state.stopWaitingForRtc?.();
      clearPathRecovery(state);
      state.iceRestartPending = false;
      discardPeerConnection(state);
      if (state.pathLost) {
        state.pathLost = false;
        post({ type: "peer-path-restored", peerId: state.id });
      }
      post({ type: "ice-path", peerId: state.id, side: state.role, path: "relay", route: "websocket" });
      post({ type: "peer-connected", peerId: state.id, connectionId: state.connectionId, ...binding });
    },
    data: (channel, data) => {
      if (!current() || !relay.open) return;
      if (channel === "egress") {
        if (data === "open" && state.role === "host") setRelayEgress(state, true);
        else if (data === "close") setRelayEgress(state, false);
        else if (state.relayEgress) post({ type: "egress-data", peerId: state.id, data });
        return;
      }
      if (channel === "rpc") stopAwaitingRpcAnswer(state);
      post({ type: "data", peerId: state.id, channel, data });
    },
    progress: (bytes) => {
      if (current()) state.relayBytes = bytes;
    },
    lost: (selected) => {
      if (current()) relayLost(state, selected);
    },
  });
  state.relay = relay;
}

function setRelayEgress(state: PeerState, open: boolean): void {
  if (state.relayEgress === open) return;
  state.relayEgress = open;
  if (!state.closed) post({ type: open ? "egress-open" : "egress-closed", peerId: state.id });
}

function selectRtc(state: PeerState): void {
  state.transport = "rtc";
  if (state.rtcSetupFailed) clearPathRecovery(state);
  closeRelay(state);
}

function sdpCandidateLines(sdp: string): string[] {
  return sdp.split(/\r?\n/u).filter((line) => line.startsWith("a=candidate:"));
}

function countRemoteCandidates(state: PeerState, added: string[]): void {
  const connection = state.peerConnection;
  if (!connection || state.role !== "client") return;
  const previous = remoteCandidateLines.get(connection);
  const lines = [...(previous ?? []), ...added];
  remoteCandidateLines.set(connection, lines);
  const privateOnly = onlyPrivateHostCandidates(lines);
  if (
    previous === undefined ||
    (previous.length === 0 && lines.length > 0) ||
    onlyPrivateHostCandidates(previous) !== privateOnly
  )
    post({ type: "remote-candidates", peerId: state.id, candidates: lines.length, privateOnly });
}

async function sendClientOffer(state: PeerState, connectionId: string): Promise<void> {
  const preparedSdp =
    state.preparedOffer && state.peerConnection?.signalingState === "have-local-offer"
      ? state.peerConnection.localDescription?.sdp
      : undefined;
  state.preparedOffer = false;
  if (preparedSdp) {
    sendSignal(state, {
      type: "offer",
      version: SIGNAL_PROTOCOL_VERSION,
      connectionId,
      channel: "team",
      sdp: preparedSdp,
    });
    return;
  }
  if (state.peerConnection) discardPeerConnection(state);
  const connection = createPeerConnection(state, state.iceServers);
  for (const name of dataChannelNames) createDataChannel(state, connection, name);
  const offer = await connection.createOffer();
  if (state.peerConnection !== connection) return;
  await connection.setLocalDescription(offer);
  if (state.peerConnection !== connection) return;
  sendSignal(state, {
    type: "offer",
    version: SIGNAL_PROTOCOL_VERSION,
    connectionId,
    channel: "team",
    sdp: requiredDescriptionSdp(offer),
  });
}

function createPeerConnection(state: PeerState, iceServers: RTCIceServer[]): RTCPeerConnection {
  const connection = new RTCPeerConnection({
    iceServers: state.privateNetwork ? [] : iceServers,
    bundlePolicy: "max-bundle",
    iceTransportPolicy: state.iceTransportPolicy,
  });
  state.peerConnection = connection;
  state.iceRestarts = 0;
  state.rpcAwaiting = 0;
  connection.onicecandidate = (event) => {
    if (state.peerConnection !== connection) return;
    if (!event.candidate?.candidate || !state.connectionId || state.preparedOffer) return;
    if (state.privateNetwork && !isPrivateHostCandidate(event.candidate.candidate)) return;
    sendSignal(state, {
      type: "ice-candidate",
      version: SIGNAL_PROTOCOL_VERSION,
      connectionId: state.connectionId,
      channel: "team",
      candidate: event.candidate.candidate,
      sdpMid: event.candidate.sdpMid,
      sdpMLineIndex: event.candidate.sdpMLineIndex,
    });
  };
  const candidateErrors = new Set<string>();
  connection.onicecandidateerror = (event) => {
    if (state.peerConnection !== connection) return;
    const key = `${event.url} ${event.errorCode}`;
    if (candidateErrors.has(key)) return;
    candidateErrors.add(key);
    post({
      type: "ice-candidate-error",
      peerId: state.id,
      side: state.role,
      url: event.url,
      errorCode: event.errorCode,
      errorText: event.errorText,
    });
  };
  connection.ondatachannel = (event) => {
    if (state.peerConnection !== connection) return;
    if (event.channel.label === BROWSER_EGRESS_CHANNEL && state.role === "host") {
      bindEgressChannel(state, event.channel);
      return;
    }
    const channel = channelKind(event.channel.label);
    if (channel) bindDataChannel(state, channel, event.channel);
  };
  connection.onconnectionstatechange = () => {
    if (state.peerConnection !== connection) return;
    if (connection.connectionState === "connected") {
      connectedPeers.add(connection);
      clearPathRecovery(state);
      void reportSelectedPath(state, connection).catch(() => undefined);
      if (state.signalHost && state.pathLost) {
        state.pathLost = false;
        post({ type: "peer-path-restored", peerId: state.id });
      }
    }
    if (connection.connectionState === "disconnected" || connection.connectionState === "failed")
      recoverPath(state, connection);
    if (connection.connectionState === "failed") {
      void reportIceFailure(state, connection).catch(() => undefined);
      state.iceRestartPending = true;
      void retryPendingIceRestart(state);
      if (state.signalHost && !state.pathLost) {
        state.pathLost = true;
        post({ type: "peer-path-lost", peerId: state.id });
      }
    }
    if (connection.connectionState === "closed") post({ type: "peer-disconnected", peerId: state.id });
  };
  return connection;
}

function createDataChannel(
  state: PeerState,
  connection: RTCPeerConnection,
  channel: "rpc" | "events" | "files" | "desktop",
): void {
  const label = channel === "desktop" ? "openbot.remote-desktop.signal.v1" : TEAM_PROTOCOL_V2_CHANNELS[channel];
  bindDataChannel(state, channel, connection.createDataChannel(label, { ordered: true }));
}

function bindDataChannel(
  state: PeerState,
  kind: "rpc" | "events" | "files" | "desktop",
  channel: RTCDataChannel,
): void {
  channel.binaryType = "arraybuffer";
  channel.bufferedAmountLowThreshold = DATA_CHANNEL_LOW_BYTES;
  state.channels[kind] = channel;
  state.payloadDecoders[kind]?.reset();
  const decoder = new TeamWebRtcPayloadDecoder();
  state.payloadDecoders[kind] = decoder;
  channel.onopen = () => {
    if (state.closed || state.channels[kind] !== channel) return;
    if (dataChannelNames.every((name) => state.channels[name]?.readyState === "open")) {
      try {
        if (state.role === "client") selectRtc(state);
        post({
          type: "peer-connected",
          peerId: state.id,
          connectionId: state.connectionId,
          localFingerprint: descriptionFingerprint(state.peerConnection?.localDescription ?? null),
          remoteFingerprint: descriptionFingerprint(state.peerConnection?.remoteDescription ?? null),
        });
      } catch {
        failPeer(state);
      }
    }
  };
  channel.onmessage = (event) => {
    if (state.channels[kind] !== channel) return;
    try {
      if (state.role === "host" && !state.transport) selectRtc(state);
      const data = decoder.push(event.data);
      if (data === undefined) return;
      if (kind === "rpc") stopAwaitingRpcAnswer(state);
      post({ type: "data", peerId: state.id, channel: kind, data });
    } catch {
      failPeer(state);
      disconnectPeerConnection(state);
      post({ type: "peer-disconnected", peerId: state.id });
    }
  };
  channel.onerror = () => {
    if (state.closed || state.channels[kind] !== channel) return;
    if (waitForRelayAfterRtcError(state)) return;
    post({
      type: "peer-error",
      peerId: state.id,
      code: "data_channel_error",
      message: sourceText("error.remote.dataChannelFailed", { kind }),
    });
  };
  channel.onclose = () => {
    if (state.closed || state.channels[kind] !== channel) return;
    if (waitForRelayAfterRtcError(state)) return;
    dropConnection(state);
  };
}

function bindEgressChannel(state: PeerState, channel: RTCDataChannel): void {
  const previous = state.egress;
  state.egress = channel;
  previous?.close();
  channel.binaryType = "arraybuffer";
  channel.bufferedAmountLowThreshold = 1024 * 1024;
  const current = () => !state.closed && state.egress === channel;
  channel.onopen = () => {
    if (current()) post({ type: "egress-open", peerId: state.id });
  };
  channel.onmessage = (event) => {
    if (!current()) return;
    const data = egressFrame(event.data);
    if (data !== null) post({ type: "egress-data", peerId: state.id, data });
    else channel.close();
  };
  channel.onclose = () => {
    if (state.egress !== channel) return;
    state.egress = null;
    if (!state.closed) post({ type: "egress-closed", peerId: state.id });
  };
}

function descriptionFingerprint(description: RTCSessionDescription | null): string {
  const fingerprint = sdpFingerprint(description?.sdp);
  if (!fingerprint) throw new Error("The WebRTC DTLS fingerprint is unavailable.");
  return fingerprint;
}

function sdpFingerprint(sdp: string | undefined): string | undefined {
  return sdp
    ?.match(/^a=fingerprint:sha-256\s+([^\r\n]+)$/imu)?.[1]
    ?.trim()
    .toUpperCase();
}

async function sendChannelPayload(
  state: PeerState,
  channel: RTCDataChannel,
  data: string | ArrayBuffer,
  deflate = false,
): Promise<void> {
  const maximumMessageSize = state.peerConnection?.sctp?.maxMessageSize ?? Number.POSITIVE_INFINITY;
  for (const frame of encodeTeamWebRtcPayload(data, maximumMessageSize, undefined, { deflate })) {
    await waitForWritableChannel(channel, DATA_CHANNEL_QUEUE_BYTES);
    sendQueued(channel, frame);
  }
}

function sendQueued(channel: RTCDataChannel, data: string | ArrayBuffer): void {
  const buffered = channel.bufferedAmount;
  if (isString(data)) channel.send(data);
  else channel.send(data);
  queuedBytes.set(channel, (queuedBytes.get(channel) ?? 0) + channel.bufferedAmount - buffered);
}

function drainedBytes(channel: RTCDataChannel): number {
  return (queuedBytes.get(channel) ?? 0) - channel.bufferedAmount;
}

async function waitForWritableChannel(channel: RTCDataChannel, queueBytes: number): Promise<void> {
  while (channel.bufferedAmount > queueBytes) await waitForLowBuffer(channel);
}

function waitForLowBuffer(channel: RTCDataChannel): Promise<void> {
  return new Promise((resolve, reject) => {
    let drained = drainedBytes(channel);
    let drainedAt = performance.now();
    const stop = () => {
      clearInterval(timer);
      channel.removeEventListener("bufferedamountlow", onLow);
    };
    const timer = window.setInterval(() => {
      const nowDrained = drainedBytes(channel);
      if (nowDrained > drained) {
        drained = nowDrained;
        drainedAt = performance.now();
      } else if (performance.now() - drainedAt >= CHANNEL_STALL_MS) {
        stop();
        reject(new Error(sourceText("error.remote.channelBackpressure")));
      }
    }, CHANNEL_DRAIN_CHECK_MS);
    const onLow = () => {
      stop();
      resolve();
    };
    channel.addEventListener("bufferedamountlow", onLow);
    if (channel.bufferedAmount <= channel.bufferedAmountLowThreshold) onLow();
  });
}

async function restartIce(state: PeerState): Promise<void> {
  const connection = state.peerConnection;
  if (!connection || !state.connectionId || state.role !== "client") return;
  if (++state.iceRestarts > maximumIceRestarts) return dropConnection(state);
  remoteCandidateLines.delete(connection);
  reportedIceFailures.delete(connection);
  connection.restartIce();
  const offer = await connection.createOffer({ iceRestart: true });
  await connection.setLocalDescription(offer);
  if (state.peerConnection !== connection) return;
  sendSignal(state, {
    type: "offer",
    version: SIGNAL_PROTOCOL_VERSION,
    connectionId: state.connectionId,
    channel: "team",
    sdp: requiredDescriptionSdp(offer),
  });
}

async function retryPendingIceRestart(state: PeerState): Promise<void> {
  if (
    !state.iceRestartPending ||
    state.iceRestarting ||
    state.closed ||
    state.role !== "client" ||
    !state.peerConnection ||
    !state.connectionId ||
    state.socket?.readyState !== WebSocket.OPEN
  )
    return;
  state.iceRestarting = true;
  state.iceRestartPending = false;
  try {
    await restartIce(state);
  } catch {
    state.iceRestartPending = true;
  } finally {
    state.iceRestarting = false;
  }
}

function restartsIce(connection: RTCPeerConnection, offer: string): boolean {
  const current = connection.remoteDescription?.sdp;
  return current !== undefined && iceUfrag(current) !== iceUfrag(offer);
}

function iceUfrag(sdp: string): string | undefined {
  return sdp.match(/^a=ice-ufrag:(\S+)$/mu)?.[1];
}

function usableIceServers(state: PeerState): RTCIceServer[] {
  return state.privateNetwork ? [] : state.iceServers;
}

function setPrivateNetwork(host: PeerState, privateNetwork: boolean): void {
  if (host.role !== "host" || host.signalHost || host.privateNetwork === privateNetwork) return;
  host.privateNetwork = privateNetwork;
  for (const client of [...host.clients.values()]) {
    client.privateNetwork = privateNetwork;
    if (privateNetwork) dropConnection(client);
  }
  post({ type: "ice-servers", peerId: host.id, iceServers: usableIceServers(host) });
  replaceSignal(host);
}

function dropConnection(state: PeerState): void {
  if (state.signalHost) {
    disconnect(state.id);
    return;
  }
  clearPathRecovery(state);
  disconnectPeerConnection(state);
  post({ type: "peer-disconnected", peerId: state.id });
}

function recoverPath(state: PeerState, connection: RTCPeerConnection): void {
  if (state.role !== "client" || state.closed || state.disconnectedTimer !== null) return;
  const lost = () => !state.closed && state.peerConnection === connection && connection.connectionState !== "connected";
  state.signalRenewTimer = window.setTimeout(() => {
    state.signalRenewTimer = null;
    if (lost()) replaceSignal(state);
  }, SIGNAL_RENEW_DELAY_MS);
  state.disconnectedTimer = window.setTimeout(() => {
    state.disconnectedTimer = null;
    if (!lost()) return;
    disconnect(state.id);
    post({ type: "peer-disconnected", peerId: state.id });
  }, DISCONNECT_GRACE_MS);
}

function clearPathRecovery(state: PeerState): void {
  if (state.signalRenewTimer !== null) clearTimeout(state.signalRenewTimer);
  if (state.disconnectedTimer !== null) clearTimeout(state.disconnectedTimer);
  state.signalRenewTimer = null;
  state.disconnectedTimer = null;
}

function requiredDescriptionSdp(description: RTCSessionDescriptionInit): string {
  if (!isString(description.sdp)) throw new Error("WebRTC did not create a session description.");
  return description.sdp;
}

async function reportIceFailure(state: PeerState, connection: RTCPeerConnection): Promise<void> {
  if (reportedIceFailures.has(connection)) return;
  reportedIceFailures.add(connection);
  const wasConnected = connectedPeers.has(connection);
  const stats = [...(await connection.getStats()).values()];
  if (state.closed || state.peerConnection !== connection) return;
  post({
    type: "ice-failed",
    wasConnected,
    peerId: state.id,
    side: state.role,
    ...(state.role === "host" ? { privateNetwork: state.privateNetwork } : {}),
    localCandidates: tallyIceCandidates(stats, "local-candidate"),
    remoteCandidates: tallyIceCandidates(stats, "remote-candidate"),
  });
}

async function reportSelectedPath(state: PeerState, connection: RTCPeerConnection): Promise<void> {
  const path = await selectedPath(connection);
  if (state.peerConnection === connection) post({ type: "ice-path", peerId: state.id, side: state.role, ...path });
}

function awaitRpcAnswer(state: PeerState): void {
  if (state.role !== "client") return;
  state.rpcAwaiting += 1;
  state.rpcSentAt = performance.now();
  if (state.transportProgressTimer === null) scheduleTransportProgress(state);
}

function stopAwaitingRpcAnswer(state: PeerState): void {
  if (state.role === "client") state.rpcAwaiting = Math.max(0, state.rpcAwaiting - 1);
}

function scheduleTransportProgress(state: PeerState): void {
  state.transportProgressTimer = window.setTimeout(() => {
    void sampleTransportProgress(state);
  }, TRANSPORT_PROGRESS_INTERVAL_MS);
}

async function sampleTransportProgress(state: PeerState): Promise<void> {
  const connection = state.peerConnection ?? state.relay;
  if (
    state.closed ||
    !connection ||
    state.rpcAwaiting === 0 ||
    performance.now() - state.rpcSentAt > REMOTE_REQUEST_MAX_WAIT_MILLISECONDS
  ) {
    state.rpcAwaiting = 0;
    state.transportProgressTimer = null;
    state.receivedOnPath = null;
    return;
  }
  const bytes =
    connection instanceof TeamRelay
      ? state.relayBytes
      : await connection.getStats().then(
          (stats) => Number(selectedCandidatePair(stats)?.bytesReceived) || null,
          () => null,
        );
  if (state.closed) return;
  const before = state.receivedOnPath;
  if (bytes !== null && before?.connection === connection && bytes - before.bytes >= TRANSPORT_PROGRESS_MIN_BYTES)
    post({ type: "transport-progress", peerId: state.id });
  state.receivedOnPath = bytes === null ? null : { connection, bytes };
  scheduleTransportProgress(state);
}

function selectedCandidatePair(stats: RTCStatsReport) {
  const transport = [...stats.values()].find((report) => report.type === "transport" && report.selectedCandidatePairId);
  const selectedPair = transport ? stats.get(transport.selectedCandidatePairId) : null;
  return (
    selectedPair ??
    [...stats.values()].find(
      (report) => report.type === "candidate-pair" && report.state === "succeeded" && report.nominated,
    ) ??
    [...stats.values()].find((report) => report.type === "candidate-pair" && report.state === "succeeded")
  );
}

async function selectedPath(connection: RTCPeerConnection): Promise<{ path: "relay" | "p2p"; route: string }> {
  const stats = await connection.getStats();
  const pair = selectedCandidatePair(stats);
  const local = pair ? stats.get(pair.localCandidateId) : null;
  const remote = pair ? stats.get(pair.remoteCandidateId) : null;
  return {
    path: local?.candidateType === "relay" || remote?.candidateType === "relay" ? "relay" : "p2p",
    route: iceCandidateRoute(local, remote),
  };
}

function sendSignal(state: PeerState, message: SignalClientMessage): void {
  const socket = (state.signalHost ?? state).socket;
  if (!socket || socket.readyState !== WebSocket.OPEN) throw new Error(sourceText("error.remote.signalNotConnected"));
  socket.send(JSON.stringify(message));
}

function renewSignal(state: PeerState): void {
  const socket = state.socket;
  const relaying = state.relay?.open || [...state.clients.values()].some((client) => client.relay?.open);
  if (!relaying || socket?.readyState !== WebSocket.OPEN) {
    replaceSignal(state);
    return;
  }
  if (state.signalReadyTimer !== null) return;
  sendSignal(state, { type: "turn-refresh", version: SIGNAL_PROTOCOL_VERSION, connectionId: null });
  awaitSignalReady(state, socket);
}

function replaceSignal(state: PeerState): void {
  if (state.closed) return;
  if (state.reconnectTimer !== null) clearTimeout(state.reconnectTimer);
  state.reconnectTimer = null;
  state.restartIceOnReady = true;
  clearSignalLiveness(state);
  const socket = state.socket;
  state.socket = null;
  socket?.close(1000, "Network changed");
  connectSignal(state);
}

function moveSignal(host: PeerState, signalUrl: string, token: string): void {
  for (const client of [...host.clients.values()])
    if (!client.relay?.open && client.channels.rpc?.readyState !== "open") disconnect(client.id);
  host.signalUrl = signalUrl;
  host.token = token;
  host.resumeToken = null;
  replaceSignal(host);
}

function moveClientSignal(state: PeerState, signalUrl: string, token: string): void {
  clearHostWait(state);
  state.signalUrl = signalUrl;
  state.token = token;
  state.resumeFrom = state.resumeToken ?? state.resumeFrom;
  state.resumeToken = null;
  replaceSignal(state);
}

function renewWaitingSignalLater(state: PeerState): void {
  clearHostWait(state);
  state.hostWaitTimer = window.setTimeout(
    () => {
      state.hostWaitTimer = null;
      if (!state.closed && !state.peerConnection && !state.transport) replaceSignal(state);
    },
    HOST_WAIT_RENEW_MS * (0.7 + Math.random() * 0.6),
  );
}

function clearHostWait(state: PeerState): void {
  if (state.hostWaitTimer !== null) clearTimeout(state.hostWaitTimer);
  state.hostWaitTimer = null;
}

function markClientsUnconfirmed(host: PeerState): void {
  pauseClientReconfirm(host);
  for (const sessionId of host.clients.keys()) {
    if (!host.unconfirmedSessions.has(sessionId)) host.unconfirmedSessions.set(sessionId, CLIENT_RECONFIRM_MS);
  }
}

function armClientReconfirm(host: PeerState): void {
  host.reconfirmClockStartedAt ??= Date.now();
  scheduleClientReconfirm(host);
}

function pauseClientReconfirm(host: PeerState): void {
  const startedAt = host.reconfirmClockStartedAt;
  if (startedAt === null) return;
  host.reconfirmClockStartedAt = null;
  const onlineMs = Date.now() - startedAt;
  for (const [sessionId, remainingMs] of host.unconfirmedSessions)
    host.unconfirmedSessions.set(sessionId, Math.max(0, remainingMs - onlineMs));
  scheduleClientReconfirm(host);
}

function scheduleClientReconfirm(host: PeerState): void {
  if (host.reconfirmTimer !== null) clearTimeout(host.reconfirmTimer);
  host.reconfirmTimer = null;
  const startedAt = host.reconfirmClockStartedAt;
  if (startedAt === null || host.unconfirmedSessions.size === 0) return;
  const dueAt = startedAt + Math.min(...host.unconfirmedSessions.values());
  host.reconfirmTimer = window.setTimeout(
    () => {
      host.reconfirmTimer = null;
      endUnconfirmedSessions(host);
    },
    Math.max(0, dueAt - Date.now()),
  );
}

function endUnconfirmedSessions(host: PeerState): void {
  const startedAt = host.reconfirmClockStartedAt;
  if (host.closed || startedAt === null) return;
  const onlineMs = Date.now() - startedAt;
  const expired = [...host.unconfirmedSessions]
    .filter(([, remainingMs]) => remainingMs <= onlineMs)
    .map(([sessionId]) => sessionId);
  endSessions(host, expired);
  scheduleClientReconfirm(host);
}

function endSessions(host: PeerState, sessionIds: readonly string[]): void {
  for (const sessionId of sessionIds) {
    host.unconfirmedSessions.delete(sessionId);
    const client = host.clients.get(sessionId);
    if (client) disconnect(client.id);
  }
}

function scheduleSignalReconnect(state: PeerState): void {
  if (state.reconnectTimer !== null) return;
  const attempt = state.reconnectAttempt++;
  const holdMs = signalRetryAt - Date.now();
  const delay = Math.max(
    holdMs > 0 ? holdMs + Math.random() * SIGNAL_HOLD_SPREAD_MS : 0,
    attempt === 0 ? 500 + Math.random() * 3_500 : Math.min(30_000, 500 * 2 ** attempt) * (0.5 + Math.random() / 2),
  );
  if (holdMs > 0) post({ type: "signal-held", peerId: state.id, retryInMs: Math.ceil(delay) });
  state.reconnectTimer = window.setTimeout(() => {
    state.reconnectTimer = null;
    connectSignal(state);
  }, delay);
}

function awaitSignalReady(state: PeerState, socket: WebSocket): void {
  if (state.role !== "host" && !state.relay?.open) return;
  clearSignalLiveness(state);
  state.signalReadyTimer = window.setTimeout(() => {
    state.signalReadyTimer = null;
    if (state.closed || state.socket !== socket) return;
    if (state.role === "client") {
      socket.close(1000, "No ready");
      dropConnection(state);
      return;
    }
    state.socket = null;
    pauseClientReconfirm(state);
    socket.close(1000, "No ready");
    post({ type: "signal-closed", peerId: state.id, code: SIGNAL_NO_READY_CLOSE_CODE, terminal: false });
    scheduleSignalReconnect(state);
  }, SIGNAL_READY_DEADLINE_MS);
}

function probeSignalLater(state: PeerState): void {
  if (state.role !== "host") return;
  clearSignalLiveness(state);
  const socket = state.socket;
  state.signalProbeTimer = window.setTimeout(() => {
    state.signalProbeTimer = null;
    if (state.closed || !socket || state.socket !== socket || socket.readyState !== WebSocket.OPEN) return;
    sendSignal(state, { type: "turn-refresh", version: SIGNAL_PROTOCOL_VERSION, connectionId: null });
    awaitSignalReady(state, socket);
  }, SIGNAL_PROBE_INTERVAL_MS);
}

function clearSignalLiveness(state: PeerState): void {
  if (state.signalReadyTimer !== null) clearTimeout(state.signalReadyTimer);
  if (state.signalProbeTimer !== null) clearTimeout(state.signalProbeTimer);
  state.signalReadyTimer = null;
  state.signalProbeTimer = null;
}

function scheduleTurnRefresh(state: PeerState, delay = SIGNAL_TURN_REFRESH_INTERVAL_MS): void {
  state.turnRefreshDueAt = Date.now() + delay;
  armTurnRefresh(state, delay);
}

function armTurnRefresh(state: PeerState, delay: number): void {
  if (state.turnRefreshTimer !== null) clearTimeout(state.turnRefreshTimer);
  state.turnRefreshTimer = window.setTimeout(() => {
    state.turnRefreshTimer = null;
    if (!state.socket || state.socket.readyState !== WebSocket.OPEN)
      return armTurnRefresh(state, SIGNAL_TURN_REFRESH_INTERVAL_MS);
    try {
      sendSignal(state, { type: "turn-refresh", version: SIGNAL_PROTOCOL_VERSION, connectionId: null });
    } catch {
      armTurnRefresh(state, SIGNAL_TURN_REFRESH_INTERVAL_MS);
    }
  }, delay);
}

function disconnect(peerId: string): void {
  dropPreparedSignal(peerId);
  dropPreparedPeer(peerId);
  const state = peers.get(peerId);
  if (!state) return;
  state.closed = true;
  for (const child of [...state.clients.values()]) disconnect(child.id);
  if (state.signalHost) {
    for (const [sessionId, child] of state.signalHost.clients) {
      if (child !== state) continue;
      state.signalHost.clients.delete(sessionId);
      state.signalHost.unconfirmedSessions.delete(sessionId);
    }
  }
  if (state.reconfirmTimer !== null) clearTimeout(state.reconfirmTimer);
  if (state.reconnectTimer !== null) clearTimeout(state.reconnectTimer);
  if (state.transportProgressTimer !== null) clearTimeout(state.transportProgressTimer);
  if (state.turnRefreshTimer !== null) clearTimeout(state.turnRefreshTimer);
  clearHostWait(state);
  clearSignalLiveness(state);
  clearPathRecovery(state);
  disconnectPeerConnection(state);
  state.socket?.close(1000, "Peer stopped");
  peers.delete(peerId);
  if (state.signalHost) post({ type: "peer-disconnected", peerId });
}

function disconnectPeerConnection(state: PeerState): void {
  state.stopWaitingForRtc?.();
  const socket = (state.signalHost ?? state).socket;
  if (state.connectionId && socket?.readyState === WebSocket.OPEN) {
    const message: SignalClientMessage = {
      type: "disconnect",
      version: SIGNAL_PROTOCOL_VERSION,
      connectionId: state.connectionId,
    };
    socket.send(JSON.stringify(message));
  }
  if (state.role === "client") clearSignalLiveness(state);
  clearPathRecovery(state);
  closeRelay(state);
  discardPeerConnection(state);
  state.transport = null;
  state.connectionId = null;
}

function failSignalProtocol(state: PeerState): void {
  post({
    type: "peer-error",
    peerId: state.id,
    code: "protocol_error",
    message: sourceText("error.remote.signalFrameUnreadable"),
    terminal: true,
  });
  disconnect(state.id);
  post({ type: "peer-disconnected", peerId: state.id });
}

function failPeer(state: PeerState): void {
  post({
    type: "peer-error",
    peerId: state.id,
    code: "webrtc_error",
    message: sourceText("error.remote.webRtcFailed"),
  });
}

function holdSignalAfterClose(code: number, refusal: string | null): void {
  if (code === 1008 && (refusal === null || refusal === "rate_limited")) signalRetryAt = Date.now() + 60_000;
}

function signalErrorCode(data: unknown): string | null {
  if (!isString(data)) return null;
  try {
    const message = decodeSignalServerMessage(JSON.parse(data));
    return message?.type === "error" ? message.code : null;
  } catch {
    return null;
  }
}

function requirePeer(peerId: string): PeerState {
  const state = peers.get(peerId);
  if (!state) throw new Error("The WebRTC peer does not exist.");
  return state;
}

function channelKind(label: string): "rpc" | "events" | "files" | "desktop" | null {
  if (label === TEAM_PROTOCOL_V2_CHANNELS.rpc) return "rpc";
  if (label === TEAM_PROTOCOL_V2_CHANNELS.events) return "events";
  if (label === TEAM_PROTOCOL_V2_CHANNELS.files) return "files";
  if (label === "openbot.remote-desktop.signal.v1") return "desktop";
  return null;
}

function post(message: MainBridgeMessage): void {
  mainPort.postMessage(message);
}

function egressFrame(data: unknown): string | ArrayBuffer | null {
  return isString(data) || data instanceof ArrayBuffer ? data : null;
}
