import type { AgentEvent, TeamRealtimeEvent } from "@openbot/contracts/ipc";
import { isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { decodeSignalServerMessage } from "@openbot/contracts/signal-protocol/decode";
import {
  SIGNAL_DEFAULT_RECONNECT_GRACE_MS,
  SIGNAL_HOME_WATCH_CAPABILITY,
  SIGNAL_PROTOCOL_VERSION,
  SIGNAL_TEAM_RELAY_CAPABILITY,
  SIGNAL_TURN_CREDENTIAL_TTL_SECONDS,
  SIGNAL_TURN_REFRESH_INTERVAL_MS,
  type SignalClientMessage,
  type SignalServerMessage,
} from "@openbot/contracts/signal-protocol/messages";
import { ticketExpiresAtMs, ticketNamesSignalHome } from "@openbot/contracts/signal-protocol/ticket";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import {
  decodeTeamProtocolSupportExpanded,
  decodeTeamProtocolV2AuthFrame,
  decodeTeamProtocolV2EventFrame,
  decodeTeamProtocolV2Json,
  decodeTeamProtocolV2RpcFrame,
  decodeTeamProtocolV8CurrentEvent,
  decodeTeamProtocolV10WebRtcHttpResponse,
  encodeTeamProtocolV2Frame,
  encodeTeamProtocolV10WebRtcHttpRequest,
  FILE_REQUEST_ID_CAPABILITY,
  TEAM_BOOTSTRAP_CAPABILITIES,
  TEAM_PROTOCOL_V2_CHANNELS,
  TEAM_PROTOCOL_V2_MAX_FILE_BYTES,
  TEAM_PROTOCOL_V10,
  TEAM_WEBRTC_CLIENT_PROTOCOL,
  type TeamProtocolSupportV1,
  type TeamProtocolV2AuthFrame,
  type TeamProtocolV2CompatibilityRequest,
  type TeamProtocolV2Json,
  teamCapabilitiesForProtocol,
  teamCapabilitiesVisibleToProtocol,
  teamCapabilityLists,
  teamProtocolV2AuthenticationTranscript,
  teamWebRtcClientProtocol,
} from "@openbot/contracts/team-protocol";
import { addAttachmentDimensions } from "@openbot/contracts/team-protocol/attachment-dimensions-v1";
import {
  CAPABILITY_SESSION_CAPABILITY,
  isCapabilityListRefusalCode,
  teamCapabilityListKey,
  WIRE_SAVINGS_CAPABILITIES,
} from "@openbot/contracts/team-protocol/capability-session-v1";
import type { TeamClientKind } from "@openbot/contracts/team-protocol/client-kind-v1";
import {
  CONDITIONAL_READ_CAPABILITY,
  SYNC_ONLY_RELOAD_CAPABILITY,
} from "@openbot/contracts/team-protocol/conditional-read-v1";
import { FRAME_DEFLATE_CAPABILITY } from "@openbot/contracts/team-protocol/frame-deflate-v1";
import { readInlineFileBody } from "@openbot/contracts/team-protocol/inline-file-bodies-v1";
import type { LiveVoiceEvent } from "@openbot/contracts/team-protocol/live-voice-v1";
import { addNearPayments } from "@openbot/contracts/team-protocol/near-payment-v1";
import { optionalTeamEvent, optionalTeamEventToCurrent } from "@openbot/contracts/team-protocol/optional-events";
import { addPromptQuestionDetails } from "@openbot/contracts/team-protocol/prompt-detail-v1";
import { QUEUE_WELCOME_CAPABILITY, withQueueEventWelcome } from "@openbot/contracts/team-protocol/queue-welcome-v1";
import { teamSideRouteCodec } from "@openbot/contracts/team-protocol/side-routes";
import { addSkillSuggestionNames } from "@openbot/contracts/team-protocol/skill-learning-v1";
import {
  decodeSyncServerMessage,
  type SyncClientMessage,
  type SyncServerMessage,
} from "@openbot/contracts/team-protocol/sync-v1";
import { addUiBlockAutoAnswers } from "@openbot/contracts/team-protocol/ui-block-auto-answer-v1";
import { addUiBlockHealthRequests } from "@openbot/contracts/team-protocol/ui-block-health-v1";
import { addUiBlockLocationRequests } from "@openbot/contracts/team-protocol/ui-block-location-v1";
import { addUiBlockVaultRequests } from "@openbot/contracts/team-protocol/ui-block-vault-v1";
import {
  type TeamProtocolV1CurrentEventControl,
  toWireTeamProtocolV1ClientEvent,
} from "@openbot/contracts/team-protocol/v1-adapter";
import { TEAM_PROTOCOL_V9 } from "@openbot/contracts/team-protocol/v9";
import { addVoiceRecordings } from "@openbot/contracts/team-protocol/voice-message-audio-v1";
import {
  WORKFLOW_SPOT_CONTROL,
  type WorkflowSpotControl,
  type WorkflowSpotInput,
} from "@openbot/contracts/team-protocol/workflow-presence-v1";
import { sourceText } from "@openbot/i18n/source";
import { errorReference, referenceFrom } from "@openbot/user-errors/reference";
import { Context, Deferred, Effect, Exit, Layer, ManagedRuntime, Result, Schema, Scope, Semaphore } from "effect";
import { base64ToBytes, base64UrlToBytes, bytesToBase64Url } from "./base64";
import { type ClientTimer, clientRuntime } from "./client-runtime";
import {
  type ConditionalRead,
  type ConditionalReadCache,
  conditionalReadCacheFor,
  conditionalWire,
  startConditionalRead,
} from "./conditional-read";
import { createEd25519Identity, type Ed25519Identity, signEd25519, verifyEd25519Pem } from "./ed25519";
import { TEAM_RELAY_DELAY_MS, TeamRelay } from "./team-relay";

class CapabilitiesRequiredError extends Error {
  constructor(readonly refusal: Error) {
    super(refusal.message);
  }
}
class RemotePeerError extends Schema.TaggedError<RemotePeerError>()("RemotePeerError", {
  message: Schema.String,
  reference: Schema.optional(Schema.NullOr(Schema.String)),
}) {}
const failureReference = (error: unknown): string | null =>
  error instanceof RemotePeerError ? (error.reference ?? null) : errorReference(error);
const peerError = (error: unknown) =>
  error instanceof RemotePeerError
    ? error
    : new RemotePeerError({
        message: error instanceof Error ? error.message : sourceText("error.remote.operationFailed"),
        reference: failureReference(error),
      });
const referenced = (message: string, reference: string | null) => new RemotePeerError({ message, reference });
const TICKET_REFUSED_REFERENCE = referenceFrom("signal", "authentication_required");

const SIGNAL_ERROR_TEXT = new Map<string, string>([
  ["authentication_required", sourceText("error.remote.ticketInvalidOrExpired")],
  ["invalid_message", sourceText("error.remote.signalInvalidMessage")],
  ["host_unavailable", sourceText("error.remote.hostOffline")],
  ["host_busy", sourceText("error.remote.hostBusy")],
  ["permission_denied", sourceText("error.remote.signalPermissionDenied")],
  ["protocol_error", sourceText("error.remote.signalProtocolError")],
]);
const SIGNAL_RATE_LIMIT_MS = 60_000;
const SIGNAL_RATE_LIMIT_MAX_MS = 5 * 60_000;

function signalRateLimitDelayMs(previousDelayMs: number): number {
  const upper = Math.min(SIGNAL_RATE_LIMIT_MAX_MS, Math.max(SIGNAL_RATE_LIMIT_MS * 2, previousDelayMs * 3));
  return Math.round(SIGNAL_RATE_LIMIT_MS + Math.random() * Math.max(0, upper - SIGNAL_RATE_LIMIT_MS));
}

function jitterAroundMs(baseMs: number, ratio = 0.3): number {
  if (baseMs <= 0) return 0;
  return Math.round(baseMs * (1 - ratio + Math.random() * ratio * 2));
}
const peerCall = <A>(operation: () => Promise<A> | A) =>
  Effect.tryPromise({ try: async () => operation(), catch: peerError });
const peerDecode = <A>(operation: () => A) => Effect.try({ try: operation, catch: peerError });
const deviceFileError = () => new FileTransferError({ message: sourceText("error.remote.attachmentChanged") });

import { createRemoteFileReceiver, type NativeDownloadDigest } from "./file-download";
import {
  createRemoteFileSender,
  FileTransferError,
  fileTransferError,
  type RemoteFileUpload,
  type RemoteFileUploadSource,
} from "./file-upload";
import { markRemoteSync, type RemoteRequestProfile, startRemoteRequest } from "./sync-profile";

export type { RemoteFileUpload, RemoteFileUploadSource } from "./file-upload";
export { MOBILE_ATTACHMENT_BYTES } from "./file-upload";

import {
  candidateAddressCounts,
  candidateLineAddresses,
  iceCandidateRoute,
  iceServerErrorDetail,
  onlyPrivateHostCandidates,
} from "./ice-diagnostics";
import {
  judgePath,
  PATH_CHECK_INTERVAL_MS,
  type ProbeArm,
  type ProbeSample,
  unmeasuredProbeMs,
} from "./remote-path-check";
import {
  createPathWatch,
  PATH_WATCH_INTERVAL_MS,
  type PathReading,
  type PathWatch,
  TRANSPORT_PROGRESS_MIN_BYTES,
} from "./remote-path-watch";
import { createLegacyDownloadQueue, startRemoteRequestDeadline } from "./remote-recovery";
import { createTeamRequestId } from "./request-id";
import { encodeTeamWebRtcPayload, TeamWebRtcPayloadDecoder } from "./webrtc-framing";

export type RemoteTeamEvent = AgentEvent | TeamRealtimeEvent | LiveVoiceEvent;

export type RemoteLargeDownload = {
  maxBytes: number;
  mimeType?: string | undefined;
  file?: string | undefined;
};

export type RemoteTeamCommand<Upload extends RemoteFileUpload = RemoteFileUpload> =
  | { id: string; type: "connect"; hostId: string; hostPublicKey: string }
  | { id: string; type: "disconnect" }
  | {
      id: string;
      type: "request";
      method: string;
      path: string;
      body: TeamProtocolV2Json;
      upload?: Upload | undefined;
      timeoutMs?: number | undefined;
      largeDownload?: RemoteLargeDownload | undefined;
      downloadSize?: number | undefined;
    };

export interface RemoteTeamBootstrapPayload {
  sessionId: string;
  signalUrl: string;
  ticket: string;
}

export interface RemoteTeamCommandResult {
  commandId: string;
  ok: boolean;
  status?: number;
  body?: TeamProtocolV2Json;
  error?: string;
  reference?: string;
  kept?: boolean;
}

export function createRemoteCommandMailbox(deliver: (command: RemoteTeamCommand) => void) {
  const pending = new Map<string, { command: RemoteTeamCommand; resolve: (result: RemoteTeamCommandResult) => void }>();
  let target: { hostId: string; hostPublicKey: string } | null = null;
  const cancel = () => {
    for (const [commandId, entry] of pending) {
      entry.resolve({ commandId, ok: false, error: sourceText("error.remote.serverConnectionReplaced") });
    }
    pending.clear();
  };
  return {
    send(command: RemoteTeamCommand): Promise<RemoteTeamCommandResult> {
      if (command.type === "disconnect") {
        cancel();
        target = null;
      } else if (command.type === "connect") {
        if (target?.hostId !== command.hostId || target.hostPublicKey !== command.hostPublicKey) cancel();
        target = { hostId: command.hostId, hostPublicKey: command.hostPublicKey };
      }
      return new Promise((resolve) => {
        pending.set(command.id, { command, resolve });
        deliver(command);
      });
    },
    receive(result: RemoteTeamCommandResult) {
      const entry = pending.get(result.commandId);
      if (!entry) return;
      pending.delete(result.commandId);
      entry.resolve(result);
    },
    outstanding: (): RemoteTeamCommand[] => [...pending.values()].map((entry) => entry.command),
    dispose: cancel,
  };
}

function decodeRemoteFileUpload(value: unknown): RemoteFileUpload | null {
  if (!isDynamicRecord(value) || !isString(value.name) || !isString(value.mimeType) || !isString(value.base64))
    return null;
  const maxBytes = value.maxBytes;
  if (!(maxBytes === undefined || isNumber(maxBytes))) return null;
  const file = value.file;
  let source: RemoteFileUpload["file"];
  if (file !== undefined) {
    if (!isDynamicRecord(file)) return null;
    const { ref, size } = file;
    if (!isString(ref) || !isNumber(size)) return null;
    source = { ref, size };
  }
  return {
    name: value.name,
    mimeType: value.mimeType,
    base64: value.base64,
    ...(maxBytes === undefined ? {} : { maxBytes }),
    ...(source === undefined ? {} : { file: source }),
  };
}

function decodeRemoteLargeDownload(value: unknown): RemoteLargeDownload | null {
  if (!isDynamicRecord(value) || !isNumber(value.maxBytes)) return null;
  if (!(value.mimeType === undefined || isString(value.mimeType))) return null;
  if (!(value.file === undefined || (isString(value.file) && value.file.length > 0))) return null;
  return {
    maxBytes: value.maxBytes,
    ...(value.mimeType === undefined ? {} : { mimeType: value.mimeType }),
    ...(value.file === undefined ? {} : { file: value.file }),
  };
}

export function decodeRemoteTeamCommand(value: unknown): {
  command: RemoteTeamCommand | null;
  commandId: string | null;
} {
  if (!isDynamicRecord(value) || !isString(value.id)) return { command: null, commandId: null };
  const id = value.id;
  const invalid = { command: null, commandId: id };
  if (value.type === "disconnect") return { command: { id, type: "disconnect" }, commandId: id };
  if (value.type === "connect")
    return isString(value.hostId) && isString(value.hostPublicKey)
      ? { command: { id, type: "connect", hostId: value.hostId, hostPublicKey: value.hostPublicKey }, commandId: id }
      : invalid;
  if (value.type !== "request" || !isString(value.method) || !isString(value.path)) return invalid;
  const timeoutMs = value.timeoutMs;
  if (!(timeoutMs === undefined || isNumber(timeoutMs))) return invalid;
  const largeDownload = value.largeDownload === undefined ? undefined : decodeRemoteLargeDownload(value.largeDownload);
  if (largeDownload === null) return invalid;
  const upload = value.upload === undefined ? undefined : decodeRemoteFileUpload(value.upload);
  if (upload === null) return invalid;
  const downloadSize = value.downloadSize;
  if (!(downloadSize === undefined || (isNumber(downloadSize) && downloadSize > 0))) return invalid;
  let body: TeamProtocolV2Json;
  try {
    body = decodeTeamProtocolV2Json(value.body);
  } catch {
    return invalid;
  }
  return {
    command: {
      id,
      type: "request",
      method: value.method,
      path: value.path,
      body,
      ...(upload ? { upload } : {}),
      ...(timeoutMs === undefined ? {} : { timeoutMs }),
      ...(largeDownload ? { largeDownload } : {}),
      ...(downloadSize === undefined ? {} : { downloadSize }),
    },
    commandId: id,
  };
}

export interface RemoteTeamConnectionUpdate {
  hostId: string;
  state: "connecting" | "online" | "offline";
  message: string | null;
  code?: "protocol_error" | "session_revoked";
  reference?: string;
  resync?: boolean;
  hostOffline?: true;
  lostAfterMs?: number;
}

export interface RemoteTeamDiagnostic {
  hostId: string;
  step:
    | "signal-open"
    | "signal-closed"
    | "signal-ready"
    | "signal-retry"
    | "signal-moved"
    | "signal-error"
    | "host-waiting"
    | "path-check"
    | "event-reset"
    | "event-gap"
    | "resume"
    | "offer-sent"
    | "answer"
    | "peer-state"
    | "ice-state"
    | "ice-gathering"
    | "ice-candidate-error"
    | "ice-gathering-stalled"
    | "route"
    | "ice-recovery"
    | "channels-open"
    | "authenticated"
    | "stalled"
    | "failed";
  detail?: string;
}

export interface RemoteUploadProgress {
  commandId: string;
  sent: number;
  total: number;
}

export interface RemoteDownloadWatch {
  size: number;
  onProgress: (received: number, total: number) => void;
}

export interface RemoteDownloadProgress {
  commandId: string;
  received: number;
  total: number;
}

export interface RemoteTeamPeerActions {
  onHostStreamData?: (data: string | ArrayBuffer) => void;
  onUploadProgress?: (progress: RemoteUploadProgress) => Promise<void>;
  onDownloadProgress?: (progress: RemoteDownloadProgress) => Promise<void>;
  onAccountProfileChanged?: () => Promise<void>;
  onAccountServersChanged?: () => Promise<void>;
  getBootstrap: (
    hostId: string,
    clientPublicKey: string,
    existingSessionId: string | null,
  ) => Promise<RemoteTeamBootstrapPayload>;
  endSession: (sessionId: string) => Promise<void>;
  onConnectionUpdate: (update: RemoteTeamConnectionUpdate) => Promise<void>;
  onDiagnostic?: (diagnostic: RemoteTeamDiagnostic) => Promise<void>;
  onNetworkRestored?: () => Promise<void>;
  onTeamEvent: (hostId: string, event: RemoteTeamEvent) => Promise<void>;
  onSyncEvent?: (hostId: string, event: SyncServerMessage) => Promise<void>;
  digestUploadFile?: (ref: string) => Promise<string>;
  readUploadFile?: (part: { ref: string; offset: number; length: number }) => Promise<string>;
  writeDownloadFile?: (part: { ref: string; base64: string; append: boolean }) => Promise<void>;
  writeDownloadBytes?: (part: { ref: string; bytes: Uint8Array; append: boolean }) => Promise<void>;
  digestDownloadFile?: (ref: string) => Promise<string>;
  digestDownloadBytes?: (bytes: Uint8Array) => Promise<string>;
}
interface ActionsRef {
  current: RemoteTeamPeerActions;
}
type ChannelKind = "rpc" | "events" | "files" | "desktop";

interface PendingRequest {
  method: string;
  path: string;
  resolve: (value: { status: number; body: TeamProtocolV2Json }) => void;
  reject: (error: Error) => void;
  timer: ClientTimer;
  profile: RemoteRequestProfile | null;
  conditional: ConditionalRead | null;
}

interface PeerState {
  generation: number;
  hostId: string;
  hostPublicKey: string;
  sessionId: string;
  ticket: string;
  resumeToken: string | null;
  resumeFrom: string | null;
  signalUrl: string;
  socket: WebSocket | null;
  signalLock: Semaphore.Semaphore;
  readonly rtcStopped: Deferred.Deferred<void>;
  rtcSetupFailed: boolean;
  connectionId: string | null;
  connection: RTCPeerConnection | null;
  relay: TeamRelay | null;
  relayTimer: ClientTimer | null;
  relayRequested: boolean;
  channels: Partial<Record<ChannelKind, RTCDataChannel>>;
  decoders: Partial<Record<ChannelKind, TeamWebRtcPayloadDecoder>>;
  identity: Ed25519Identity;
  clientPublicKey: string;
  clientNonce: string;
  hostNonce: string | null;
  binding: { clientFingerprint: string; hostFingerprint: string } | null;
  authenticated: boolean;
  closed: boolean;
  reconnectAttempt: number;
  reconnectTimer: ClientTimer | null;
  turnRefreshTimer: ClientTimer | null;
  turnRefreshDueAt: number;
  iceServers: RTCIceServer[];
  restartIceOnReady: boolean;
  lastEventSequence: number;
  eventAckTimer: ClientTimer | null;
  needsResync: boolean;
  connected: Deferred.Deferred<void, RemotePeerError> | null;
  readonly abort: AbortController;
  connectedTimer: ClientTimer | null;
  disconnectedTimer: ClientTimer | null;
  iceRecoveryTimer: ClientTimer | null;
  waitingForHost: boolean;
  hostWaitTimer: ClientTimer | null;
  failedOpens: number;
  signalAnswered: boolean;
  hostWaitingSince: number | null;
  hostWaitTicketMs: number;
  hostWaitHomeWatch: boolean;
  hostWaitTicketTimer: ClientTimer | null;
  goAwayTimer: ClientTimer | null;
  ticketRequest: boolean;
  signalReady: boolean;
  answeredRequest: boolean;
  probingPath: boolean;
  pathWatch: PathWatch;
  pathWatchTimer: ClientTimer | null;
  receivedOnPath: { pairId: string; bytes: number } | null;
  fullSnapshotRequested: boolean;
  lastAnswerAt: number;
  lastProgressAt: number;
  lastSignalClose: number | null;
  signalOpenedAt: number;
  offerSentAt: number | null;
  offerKind: "new connection" | "ICE restart" | null;
  localCandidates: Set<string>;
  pendingCandidates: RTCIceCandidate[];
  remoteCandidates: Set<string>;
  hostProtocol: number | undefined;
  hostCapabilities: readonly string[];
  capabilityListAcknowledged: string | null;
  hostProtocolRead?: Deferred.Deferred<void>;
  inlineCompatibilityProtocol: number | undefined | null;
  inlineCompatibilityListKey: string | null;
  inlineCompatibility: { status: number; body: TeamProtocolV2Json } | null;
  earlyEvents: string[] | null;
  earlyEventCharacters: number;
  iceRestarts: number;
  iceRestartSentAt: number | null;
  iceRestartAt: number | null;
  reconnectGraceMs: number;
  preparedSocket: WebSocket | null;
  offerPending: boolean;
  preparedAt: number;
  preparedIceServersAt: number;
}

const CHANNELS: ChannelKind[] = ["rpc", "events", "files", "desktop"];
const DISCONNECT_GRACE_MS = 15_000;
const EARLY_EVENT_FRAME_LIMIT = 1_024;
const EARLY_EVENT_CHARACTER_LIMIT = 8 * 1024 * 1024;
const CHANNEL_DRAIN_IDLE_MS = 60_000;
const ICE_RESTART_DELAY_MS = 2_000;
const ICE_RESTART_PROBE_MS = 6_000;
const TYPING_REFRESH_MILLISECONDS = 2_000;
const SIGNAL_RENEW_DELAY_MS = 8_000;
const HOST_WAIT_RENEW_MS = 60_000;
const FAILED_OPENS_BEFORE_NEW_TICKET = 2;
const HOST_WAIT_TICKET_MS = 10_000;
const HOST_WAIT_TICKET_MAX_MS = 5 * 60_000;
const HOST_WAIT_HOME_WATCH_TICKET_MS = 60 * 60_000;
const AUTH_TICKET_MARGIN_MS = 60_000;
const REQUEST_TIMEOUT_MS = 10 * 60_000 + 30_000;
function signalRetryDelay(attempt: number): number {
  if (attempt === 0) return 500 + Math.random() * 3_500;
  return Math.min(30_000, 500 * 2 ** attempt) * (0.5 + Math.random() / 2);
}
const ICE_CONSENT_TIMEOUT_MS = 30_000;
const SIGNAL_IDLE_CLOSE_MS = 120_000;
const DEFAULT_RECONNECT_GRACE_MS = SIGNAL_DEFAULT_RECONNECT_GRACE_MS;
const SUSPEND_MARGIN_MS = 10_000;
export const REMOTE_PEER_LOST_AFTER_MS = SIGNAL_IDLE_CLOSE_MS + DEFAULT_RECONNECT_GRACE_MS + SUSPEND_MARGIN_MS;
function peerLostAfterMs(state: PeerState): number {
  return SIGNAL_IDLE_CLOSE_MS + state.reconnectGraceMs + SUSPEND_MARGIN_MS;
}
const HOST_ICE_RESTART_LIMIT = 10;
const RESTARTS_KEPT_FOR_RECOVERY = 3;
const ICE_SERVERS_REUSE_MS = (SIGNAL_TURN_CREDENTIAL_TTL_SECONDS * 1_000) / 2;
const PREPARED_CONNECTION_LIFETIME_MS = 5 * 60_000;

class RemotePeerIO extends Context.Service<
  RemotePeerIO,
  {
    bootstrap(
      hostId: string,
      publicKey: string,
      sessionId: string | null,
    ): Effect.Effect<RemoteTeamBootstrapPayload, RemotePeerError>;
    connectionUpdate(update: RemoteTeamConnectionUpdate): Effect.Effect<void, RemotePeerError>;
    teamEvent(hostId: string, event: RemoteTeamEvent): Effect.Effect<void, RemotePeerError>;
    syncEvent(hostId: string, event: SyncServerMessage): Effect.Effect<void, RemotePeerError>;
  }
>()("@openbot/team-client/RemotePeerIO") {
  static layer(actions: ActionsRef) {
    return Layer.succeed(
      RemotePeerIO,
      RemotePeerIO.of({
        bootstrap: Effect.fn("RemotePeerIO.bootstrap")((hostId: string, publicKey: string, sessionId: string | null) =>
          peerCall(() => actions.current.getBootstrap(hostId, publicKey, sessionId)),
        ),
        connectionUpdate: Effect.fn("RemotePeerIO.connectionUpdate")((update: RemoteTeamConnectionUpdate) =>
          peerCall(() => actions.current.onConnectionUpdate(update)),
        ),
        teamEvent: Effect.fn("RemotePeerIO.teamEvent")((hostId: string, event: RemoteTeamEvent) =>
          peerCall(() => actions.current.onTeamEvent(hostId, event)),
        ),
        syncEvent: Effect.fn("RemotePeerIO.syncEvent")((hostId: string, event: SyncServerMessage) =>
          peerCall(() => actions.current.onSyncEvent?.(hostId, event) ?? Promise.resolve()),
        ),
      }),
    );
  }
}

export interface RemoteHostProtocols {
  get(hostId: string): number | undefined;
  set(hostId: string, protocol: number): void;
}

export interface RemoteSignalHomes {
  get(hostId: string): string | undefined;
  set(hostId: string, signalUrl: string): void;
}

export function createRemoteTeamPeer(
  actions: ActionsRef,
  options: {
    waitForHost?: boolean;
    hostProtocols?: RemoteHostProtocols;
    signalHomes?: RemoteSignalHomes;
    clientProtocol?: TeamProtocolSupportV1["protocol"];
    clientKind?: TeamClientKind;
    wireSavings?: boolean;
    conditionalReads?: boolean;
    syncOnlyReload?: boolean;
  } = {},
) {
  const wireSavings = options.wireSavings === true;
  const conditionalReads = new WeakMap<PeerState, ConditionalReadCache>();
  const runtime = ManagedRuntime.make(RemotePeerIO.layer(actions));
  const workScope = Scope.makeUnsafe();
  const running = new Set<Promise<unknown>>();

  function runPeerEffect<A, E>(operation: Effect.Effect<A, E, RemotePeerIO>): Promise<A> {
    const pending = runtime.runPromise(operation);
    running.add(pending);
    return pending.finally(() => running.delete(pending));
  }

  let active = true;
  let waitForHost = options.waitForHost ?? false;
  let inactiveSince: number | null = null;
  let peer: PeerState | null = null;
  let signalRetryAt = 0;
  let signalRateLimitDelay = 0;
  let generation = 0;

  function applySignalRateLimit(): number {
    const delayMs = signalRateLimitDelayMs(signalRateLimitDelay);
    signalRateLimitDelay = delayMs;
    signalRetryAt = Math.max(signalRetryAt, Date.now() + delayMs);
    return Math.max(0, signalRetryAt - Date.now());
  }
  const pendingRequests = new Map<string, PendingRequest>();
  const legacyDownload = createLegacyDownloadQueue();
  const files = createRemoteFileSender(
    (data) =>
      Effect.suspend(() => {
        const state = peer;
        if (!state || !isPeerOnline(state))
          return Effect.fail(new RemotePeerError({ message: sourceText("error.remote.selectedServerOffline") }));
        return sendPayload(state, "files", data);
      }),
    () => createTeamRequestId((size) => crypto.getRandomValues(new Uint8Array(size))),
    {
      digest: (ref) =>
        peerCall(() => {
          const digest = actions.current.digestUploadFile;
          if (!digest) throw new Error("This client cannot read device files.");
          return digest(ref);
        }).pipe(Effect.mapError(deviceFileError)),
      read: (ref, offset, length) =>
        peerCall(() => {
          const read = actions.current.readUploadFile;
          if (!read) throw new Error("This client cannot read device files.");
          return read({ ref, offset, length });
        }).pipe(
          Effect.flatMap((base64) => peerDecode(() => base64ToBytes(base64))),
          Effect.mapError(deviceFileError),
        ),
    },
  );
  const downloadTarget = (ref: string | undefined) => {
    const write = actions.current.writeDownloadFile;
    if (ref === undefined || !write) return undefined;
    const writeBytes = actions.current.writeDownloadBytes;
    return {
      ref,
      write: (base64: string, append: boolean) =>
        peerCall(() => write({ ref, base64, append })).pipe(Effect.mapError(fileTransferError)),
      writeBytes: writeBytes
        ? (bytes: Uint8Array, append: boolean) =>
            peerCall(() => writeBytes({ ref, bytes, append })).pipe(Effect.mapError(fileTransferError))
        : undefined,
    };
  };
  const nativeDownloadDigest = (): NativeDownloadDigest | null => {
    const { digestDownloadFile, digestDownloadBytes } = actions.current;
    if (!digestDownloadFile || !digestDownloadBytes) return null;
    return {
      file: (ref) => peerCall(() => digestDownloadFile(ref)).pipe(Effect.mapError(fileTransferError)),
      bytes: (bytes) => peerCall(() => digestDownloadBytes(bytes)).pipe(Effect.mapError(fileTransferError)),
    };
  };
  const downloads = createRemoteFileReceiver(
    (data) =>
      Effect.suspend(() => {
        const state = peer;
        if (!state || !isPeerOnline(state))
          return Effect.fail(new RemotePeerError({ message: sourceText("error.remote.selectedServerOffline") }));
        return sendPayload(state, "files", data);
      }),
    (requestId) => pendingRequests.has(requestId),
    nativeDownloadDigest,
    (requestId, cancel) => {
      if (requestId !== undefined)
        pendingRequests.get(requestId)?.reject(new Error(sourceText("error.remote.downloadTimeout")));
      void runPeerEffect(cancel).catch(() => undefined);
    },
    () => !active || peer === null || !isPeerOnline(peer),
  );
  const closingSessions = new Map<string, Deferred.Deferred<void>>();
  let retainedSession: Pick<PeerState, "hostId" | "sessionId" | "hostCapabilities"> | null = null;
  let sessionDroppedForRefusedTicket: string | null = null;
  const hostProtocols: RemoteHostProtocols = options.hostProtocols ?? new Map<string, number>();
  const clientProtocol = options.clientProtocol ?? TEAM_WEBRTC_CLIENT_PROTOCOL;
  let lastSignal: { hostId: string; signalUrl: string; iceServers: RTCIceServer[]; at: number } | null = null;
  let lastTyping: { agentId: string | null; typing: boolean; sentAt: number } | null = null;
  let typingInFlight: {
    state: { agentId: string | null; typing: boolean };
  } | null = null;
  const typingSentRecently = (sent: { agentId: string | null; typing: boolean; sentAt: number } | null) =>
    sent !== null && (!sent.typing || Date.now() - sent.sentAt < TYPING_REFRESH_MILLISECONDS);

  return {
    async sendHostStreamData(data: string | ArrayBuffer) {
      const state = peer;
      if (!state || !isPeerOnline(state)) throw new Error(sourceText("error.remote.hostConnectionOffline"));
      await runPeerEffect(sendPayload(state, "desktop", data));
    },
    cancelUpload: () => runPeerEffect(files.cancelUpload()),
    setTyping(agentId: string | null, typing: boolean) {
      const state = peer;
      if (!state || !isPeerOnline(state)) return;
      const nextTyping = { agentId, typing };
      const pending = typingInFlight?.state ?? null;
      const duplicate = pending
        ? pending.agentId === agentId && pending.typing === typing
        : lastTyping?.agentId === agentId && lastTyping.typing === typing && typingSentRecently(lastTyping);
      if (duplicate) return;
      const send = runPeerEffect(sendEventControl(state, { type: "team-typing", agentId, typing }));
      const inFlight = { state: nextTyping };
      typingInFlight = inFlight;
      void send.then(
        () => {
          if (typingInFlight !== inFlight) return;
          lastTyping = { ...nextTyping, sentAt: Date.now() };
          typingInFlight = null;
        },
        () => {
          if (typingInFlight !== inFlight) return;
          typingInFlight = null;
          lastTyping = null;
        },
      );
    },
    setWorkflowSpot(input: WorkflowSpotInput) {
      const state = peer;
      if (!state || !isPeerOnline(state)) return;
      void runPeerEffect(sendEventControl(state, { type: WORKFLOW_SPOT_CONTROL, ...input })).catch(() => undefined);
    },
    async sendSync(message: SyncClientMessage) {
      const state = peer;
      if (!state || !isPeerOnline(state)) throw new Error(sourceText("error.remote.hostConnectionOffline"));
      await runPeerEffect(sendSyncControl(state, message));
    },
    execute: (command: RemoteTeamCommand<RemoteFileUploadSource>) => runPeerEffect(executeCommand(command, actions)),
    setWaitForHost(value: boolean) {
      waitForHost = value;
    },
    dispose: async () => {
      active = false;
      await runPeerEffect(closePeer(actions.current.endSession));
      await runPeerEffect(releaseRetainedSession(actions.current.endSession));
      await Promise.allSettled([...running]);
      await runPeerEffect(Scope.close(workScope, Exit.void));
      await runtime.dispose();
    },
    setActive(value: boolean) {
      const now = Date.now();
      const away = value && !active && inactiveSince !== null ? now - inactiveSince : 0;
      if (!value && active) inactiveSince = now;
      if (value) inactiveSince = null;
      active = value;
      files.setActive(value);
      const state = peer;
      if (!state) return;
      if (!active) {
        if (state.reconnectTimer !== null) clientRuntime.clearTimeout(state.reconnectTimer);
        if (state.turnRefreshTimer !== null) clientRuntime.clearTimeout(state.turnRefreshTimer);
        if (state.disconnectedTimer !== null) clientRuntime.clearTimeout(state.disconnectedTimer);
        if (state.iceRecoveryTimer !== null) clientRuntime.clearTimeout(state.iceRecoveryTimer);
        if (state.hostWaitTimer !== null) clientRuntime.clearTimeout(state.hostWaitTimer);
        if (state.hostWaitTicketTimer !== null) clientRuntime.clearTimeout(state.hostWaitTicketTimer);
        if (state.goAwayTimer !== null) clientRuntime.clearTimeout(state.goAwayTimer);
        stopPathWatch(state);
        state.hostWaitTimer = null;
        state.hostWaitTicketTimer = null;
        state.goAwayTimer = null;
        state.disconnectedTimer = null;
        state.iceRecoveryTimer = null;
        state.reconnectTimer = null;
        state.turnRefreshTimer = null;
        state.needsResync ||= [...pendingRequests.values()].some(
          (request) => request.method === "GET" || request.method === "HEAD",
        );
        rejectRequests(new Error(sourceText("error.remote.appInBackground")), true);
        if (!state.authenticated) failPeer(state, new Error(sourceText("error.remote.appInBackground")), actions);
      } else {
        const resumed = (decision: string) =>
          diagnose(
            state,
            "resume",
            `away ${Math.round(away / 1000)} s, ${state.connection?.connectionState ?? "no connection"}, ${decision}`,
          );
        if (state.authenticated && (away >= peerLostAfterMs(state) || state.connection?.connectionState === "failed")) {
          resumed("replace connection");
          void runPeerEffect(closePeer(actions.current.endSession, true));
        } else if (state.relay?.open && state.authenticated) {
          resumed("check WebSocket");
          probePath(state, "resume");
        } else if (canRecoverPeer(state)) {
          resumed("recover ICE");
          recoverIce(state, actions, 0);
        } else if (!isPeerOnline(state)) {
          resumed(state.authenticated ? "connect again" : "attempt not finished");
          failPeer(state, new Error(sourceText("error.remote.desktopRestoreNeeded")), actions);
        } else {
          resumeTurnRefresh(state);
          resumed(
            away >= ICE_CONSENT_TIMEOUT_MS ? "renew Signal" : state.socket ? "keep path and Signal" : "open Signal",
          );
          if (away >= ICE_CONSENT_TIMEOUT_MS) renewSignal(state, actions);
          else if (!state.socket) openSignal(state, actions);
          watchPath(state);
        }
      }
    },
    networkRestored() {
      const state = peer;
      if (active && state && !state.closed && (state.authenticated || state.waitingForHost)) {
        if (state.relay?.open) probePath(state, "network restored");
        else renewSignal(state, actions);
      }
      void runPeerEffect(peerCall(() => actions.current.onNetworkRestored?.())).catch(() => undefined);
    },
    eventsFailed() {
      const state = peer;
      if (state && !state.closed)
        failPeer(state, referenced(sourceText("error.remote.connectionDropped"), "events/failed"), actions);
    },
    networkMoved() {
      const state = peer;
      if (active && state && !state.closed)
        failPeer(state, referenced(sourceText("error.remote.connectionDropped"), "network/moved"), actions);
      void runPeerEffect(peerCall(() => actions.current.onNetworkRestored?.())).catch(() => undefined);
    },
    networkChanged() {
      const state = peer;
      if (active && state && !state.closed) {
        if (state.authenticated) {
          if (!state.relay?.open) renewSignal(state, actions);
          probePath(state, "network changed");
        } else failPeer(state, referenced(sourceText("error.remote.connectionDropped"), "network/changed"), actions);
      }
      void runPeerEffect(peerCall(() => actions.current.onNetworkRestored?.())).catch(() => undefined);
    },
  };
  function diagnosticCall(state: PeerState, step: RemoteTeamDiagnostic["step"], detail?: string) {
    markRemoteSync(`peer:${step}`);
    const diagnostic: RemoteTeamDiagnostic = { hostId: state.hostId, step, ...(detail ? { detail } : {}) };
    return peerCall(() => actions.current.onDiagnostic?.(diagnostic));
  }

  function diagnose(state: PeerState, step: RemoteTeamDiagnostic["step"], detail?: string): void {
    void runPeerEffect(diagnosticCall(state, step, detail)).catch(() => undefined);
  }

  function notify<A, E>(operation: Effect.Effect<A, E, RemotePeerIO>) {
    return Effect.forkIn(operation.pipe(Effect.ignore), workScope, { startImmediately: true });
  }

  function reportRoute(state: PeerState, connection: RTCPeerConnection) {
    return Effect.fn("RemotePeer.reportRoute")(function* () {
      const pair = selectedCandidates(yield* peerCall(() => connection.getStats()));
      if (pair && state.connection === connection)
        yield* notify(diagnosticCall(state, "route", iceCandidateRoute(pair.local, pair.remote)));
    })();
  }

  function readStats(stats: ReadonlyMap<string, unknown>, id: unknown) {
    if (!isString(id)) return undefined;
    const report = stats.get(id);
    return isDynamicRecord(report) ? report : undefined;
  }

  function selectedPair(stats: RTCStatsReport) {
    const reports = Array.from<unknown>(stats.values()).filter(isDynamicRecord);
    const transport = reports.find((report) => report.type === "transport" && report.selectedCandidatePairId);
    return (
      readStats(stats, transport?.selectedCandidatePairId) ??
      reports.find((report) => report.type === "candidate-pair" && report.state === "succeeded" && report.nominated)
    );
  }

  function candidateStats(stats: RTCStatsReport, id: unknown) {
    const report = readStats(stats, id);
    if (!report) return undefined;
    const { candidateType, protocol, relayProtocol } = report;
    return {
      ...(isString(candidateType) ? { candidateType } : {}),
      ...(isString(protocol) ? { protocol } : {}),
      ...(isString(relayProtocol) ? { relayProtocol } : {}),
    };
  }

  function selectedCandidates(stats: RTCStatsReport) {
    const pair = selectedPair(stats);
    return pair
      ? { local: candidateStats(stats, pair.localCandidateId), remote: candidateStats(stats, pair.remoteCandidateId) }
      : null;
  }

  function sentOnPath(connection: RTCPeerConnection) {
    return peerCall(() => connection.getStats()).pipe(
      Effect.map((stats) => {
        const pair = selectedPair(stats);
        if (!pair) return null;
        const rtt = Number(pair.currentRoundTripTime);
        return {
          bytesSent: Number(pair.bytesSent) || 0,
          bytesReceived: Number(pair.bytesReceived) || 0,
          rttMs: Number.isFinite(rtt) ? rtt * 1000 : null,
        };
      }),
      Effect.catch(() => Effect.succeed(null)),
    );
  }

  function usesRelay(connection: RTCPeerConnection) {
    return peerCall(() => connection.getStats()).pipe(
      Effect.map((stats) => {
        const pair = selectedCandidates(stats);
        return !pair || pair.local?.candidateType === "relay" || pair.remote?.candidateType === "relay";
      }),
      Effect.catch(() => Effect.succeed(true)),
    );
  }

  function isPeerOnline(state: PeerState): boolean {
    if (state.relay?.open) return state.authenticated;
    return (
      state.authenticated &&
      state.connection?.connectionState === "connected" &&
      CHANNELS.every((kind) => state.channels[kind]?.readyState === "open")
    );
  }
  function canRecoverPeer(state: PeerState): boolean {
    const connectionState = state.connection?.connectionState;
    return (
      state.authenticated &&
      (connectionState === "disconnected" || connectionState === "failed" || connectionState === "connecting") &&
      CHANNELS.every((kind) => state.channels[kind]?.readyState === "open")
    );
  }

  function recoverIce(state: PeerState, actions: ActionsRef, delay: number): void {
    scheduleDisconnectedCheck(state, actions);
    if (!active || state.iceRecoveryTimer !== null) return;
    diagnose(state, "ice-recovery", `in ${delay} ms`);
    const canContinue = () => active && !state.closed && peer === state && state.authenticated && !isPeerOnline(state);
    state.iceRecoveryTimer = clientRuntime.setTimeout(() => {
      state.iceRecoveryTimer = null;
      if (!canContinue()) return;
      const restartRunning =
        state.iceRestartSentAt !== null && Date.now() - state.iceRestartSentAt < SIGNAL_RENEW_DELAY_MS;
      if (canSignal(state)) {
        if (!restartRunning) void runPeerEffect(restartIce(state)).catch(() => undefined);
      } else if (!state.socket) renewSignal(state, actions);
      state.iceRecoveryTimer = clientRuntime.setTimeout(() => {
        state.iceRecoveryTimer = null;
        if (canContinue()) renewSignal(state, actions);
      }, SIGNAL_RENEW_DELAY_MS);
    }, delay);
  }

  function renewSignal(state: PeerState, actions: ActionsRef): void {
    if (state.reconnectTimer !== null) clientRuntime.clearTimeout(state.reconnectTimer);
    state.reconnectTimer = null;
    const socket = state.socket;
    state.restartIceOnReady = true;
    state.iceRestartAt = Date.now();
    state.socket = null;
    socket?.close();
    reopenSignal(state, actions);
  }

  function reopenSignal(state: PeerState, actions: ActionsRef): void {
    const hostWait = state.hostWaitingSince !== null && Date.now() - state.hostWaitingSince >= state.hostWaitTicketMs;
    const failedHome = state.failedOpens >= FAILED_OPENS_BEFORE_NEW_TICKET && ticketNamesSignalHome(state.ticket);
    if (failedHome || hostWait) void runPeerEffect(followHost(state, actions)).catch(() => undefined);
    else openSignal(state, actions);
  }

  function watchHostHomeOnSignal(state: PeerState): void {
    state.hostWaitingSince = Date.now();
    state.hostWaitHomeWatch = true;
    state.hostWaitTicketMs = jitterAroundMs(HOST_WAIT_HOME_WATCH_TICKET_MS);
    if (state.hostWaitTicketTimer !== null) clientRuntime.clearTimeout(state.hostWaitTicketTimer);
    state.hostWaitTicketTimer = null;
  }

  function scheduleGoAway(state: PeerState, actions: ActionsRef, withinMs: number): void {
    if (state.goAwayTimer !== null) return;
    state.goAwayTimer = clientRuntime.setTimeout(
      () => {
        state.goAwayTimer = null;
        if (active && !state.closed && peer === state)
          void runPeerEffect(followHost(state, actions)).catch(() => undefined);
      },
      Math.floor(Math.random() * withinMs),
    );
  }

  function followHost(state: PeerState, actions: ActionsRef) {
    return Effect.fn("RemotePeer.followHost")(function* () {
      if (state.ticketRequest || state.closed || peer !== state) return;
      state.ticketRequest = true;
      state.failedOpens = 0;
      const waiting = state.hostWaitingSince !== null;
      if (waiting) {
        state.hostWaitingSince = Date.now();
        state.hostWaitTicketMs = state.hostWaitHomeWatch
          ? jitterAroundMs(HOST_WAIT_HOME_WATCH_TICKET_MS)
          : Math.min(state.hostWaitTicketMs * 2, HOST_WAIT_TICKET_MAX_MS);
      }
      const result = yield* RemotePeerIO.use((io) =>
        io.bootstrap(state.hostId, state.clientPublicKey, state.sessionId),
      ).pipe(
        Effect.result,
        Effect.ensuring(
          Effect.sync(() => {
            state.ticketRequest = false;
          }),
        ),
      );
      if (state.closed || peer !== state) {
        if (Result.isSuccess(result) && result.success.sessionId !== state.sessionId)
          yield* notify(peerCall(() => actions.current.endSession(result.success.sessionId)));
        return;
      }
      let moved = false;
      if (Result.isSuccess(result)) {
        const bootstrap = result.success;
        if (bootstrap.sessionId !== state.sessionId)
          yield* notify(peerCall(() => actions.current.endSession(bootstrap.sessionId)));
        else {
          moved = bootstrap.signalUrl !== state.signalUrl;
          state.ticket = bootstrap.ticket;
          if (moved) {
            state.signalUrl = bootstrap.signalUrl;
            state.resumeFrom = state.resumeToken ?? state.resumeFrom;
            state.resumeToken = null;
            state.hostWaitingSince = null;
            state.hostWaitTicketMs = HOST_WAIT_TICKET_MS;
            state.hostWaitHomeWatch = false;
            if (state.hostWaitTicketTimer !== null) clientRuntime.clearTimeout(state.hostWaitTicketTimer);
            state.hostWaitTicketTimer = null;
            yield* notify(diagnosticCall(state, "signal-moved", waiting ? "host waiting" : "failed opens"));
          }
        }
      }
      if (!active) return;
      if (moved && state.socket) renewSignal(state, actions);
      else if (!state.socket && state.reconnectTimer === null) openSignal(state, actions);
    })();
  }

  function scheduleDisconnectedCheck(state: PeerState, actions: ActionsRef): void {
    if (!active || state.disconnectedTimer !== null) return;
    state.disconnectedTimer = clientRuntime.setTimeout(() => {
      state.disconnectedTimer = null;
      if (isPeerOnline(state)) return;
      diagnose(state, "stalled", `ICE grace end: ${connectionSnapshot(state)}`);
      failPeer(state, iceFailure(state, state.connection?.connectionState), actions);
    }, DISCONNECT_GRACE_MS);
  }

  function keepsReads(state: PeerState): boolean {
    const keeps = !state.needsResync;
    state.needsResync = false;
    return keeps;
  }

  function resyncIfNeeded(state: PeerState, actions: ActionsRef): void {
    if (!active || !isPeerOnline(state) || !state.needsResync) return;
    state.needsResync = false;
    void runPeerEffect(
      peerCall(() =>
        actions.current.onConnectionUpdate({
          hostId: state.hostId,
          state: "online",
          message: null,
          resync: true,
          lostAfterMs: peerLostAfterMs(state),
        }),
      ),
    );
  }

  function executeCommand(
    command: RemoteTeamCommand<RemoteFileUploadSource>,
    actions: ActionsRef,
  ): Effect.Effect<RemoteTeamCommandResult, RemotePeerError, RemotePeerIO> {
    return Effect.fn("RemotePeer.executeCommand")(function* () {
      let commandGeneration = generation;
      const result = yield* Effect.gen(function* () {
        if (command.type === "connect") {
          if (!active) return yield* new RemotePeerError({ message: sourceText("error.remote.appInBackground") });
          if (peer && peer.hostId === command.hostId && peer.hostPublicKey === command.hostPublicKey) {
            if (canRecoverPeer(peer)) {
              const recovering = peer;
              recoverIce(recovering, actions, 0);
              recovering.connected ??= Deferred.makeUnsafe<void, RemotePeerError>();
            }
            if (peer.connected) {
              const connected = peer.connected;
              const waiting = peer;
              const authenticated = waiting.authenticated;
              yield* Deferred.await(connected);
              return { commandId: command.id, ok: true, kept: authenticated && keepsReads(waiting) };
            }
          }
          if (
            peer &&
            isPeerOnline(peer) &&
            peer.hostId === command.hostId &&
            peer.hostPublicKey === command.hostPublicKey
          ) {
            return { commandId: command.id, ok: true, kept: keepsReads(peer) };
          }
          yield* Effect.forkIn(closePeer(actions.current.endSession), workScope, {
            startImmediately: true,
            uninterruptible: true,
          });
          commandGeneration = generation + 1;
          yield* connectPeerEffect(command.hostId, command.hostPublicKey, actions);
          return { commandId: command.id, ok: true };
        }
        if (command.type === "disconnect") {
          yield* closePeer(actions.current.endSession);
          yield* releaseRetainedSession(actions.current.endSession);
          return { commandId: command.id, ok: true };
        }
        let reported = -1;
        let downloaded = -1;
        const request = requestEffect(
          command.method,
          command.path,
          command.body,
          command.upload,
          (sent, total) => {
            const percent = total > 0 ? Math.floor((sent / total) * 100) : 100;
            if (percent === reported) return;
            reported = percent;
            void runPeerEffect(
              peerCall(() => actions.current.onUploadProgress?.({ commandId: command.id, sent, total })),
            ).catch(() => undefined);
          },
          command.timeoutMs,
          command.largeDownload,
          command.downloadSize === undefined
            ? undefined
            : {
                size: command.downloadSize,
                onProgress: (received, total) => {
                  const percent = total > 0 ? Math.floor((received / total) * 100) : 100;
                  if (percent === downloaded) return;
                  downloaded = percent;
                  void runPeerEffect(
                    peerCall(() => actions.current.onDownloadProgress?.({ commandId: command.id, received, total })),
                  ).catch(() => undefined);
                },
              },
        );
        const state = peer;
        const response = yield* state &&
        command.downloadSize !== undefined &&
        !state.hostCapabilities.includes(FILE_REQUEST_ID_CAPABILITY)
          ? legacyDownload(
              state.hostId,
              command.downloadSize,
              Effect.suspend(() =>
                peer === state
                  ? request
                  : Effect.fail(
                      new RemotePeerError({ message: sourceText("error.remote.attachmentConnectionChanged") }),
                    ),
              ),
            )
          : request;
        return { commandId: command.id, ok: true, status: response.status, body: response.body };
      }).pipe(Effect.result);
      if (Result.isSuccess(result)) return result.success;
      const error = result.failure;
      {
        const message = error.message;
        const reference = failureReference(error);
        const referenceField = reference ? { reference } : {};
        if (command.type === "connect" && commandGeneration === generation) {
          yield* RemotePeerIO.use((io) =>
            io.connectionUpdate({ hostId: command.hostId, state: "offline", message, ...referenceField }),
          );
        }
        return {
          commandId: command.id,
          ok: false,
          error: message,
          ...referenceField,
        };
      }
    })();
  }

  function connectPeerEffect(hostId: string, hostPublicKey: string, actions: ActionsRef) {
    return Effect.fn("RemotePeer.connectPeer")(function* () {
      if (!active) return yield* new RemotePeerError({ message: sourceText("error.remote.appInBackground") });
      const currentGeneration = ++generation;
      yield* RemotePeerIO.use((io) => io.connectionUpdate({ hostId, state: "connecting", message: null }));
      const identity = yield* createEd25519Identity((size) => crypto.getRandomValues(new Uint8Array(size)));
      while (closingSessions.has(hostId)) {
        const closing = closingSessions.get(hostId);
        if (closing) yield* Deferred.await(closing);
      }
      if (currentGeneration !== generation || !active)
        return yield* new RemotePeerError({ message: sourceText("error.remote.connectionReplaced") });
      const clientPublicKey = identity.publicKeyPem;
      const saved = retainedSession?.hostId === hostId ? retainedSession : null;
      const existingSessionId = saved?.sessionId ?? null;
      yield* Effect.forkIn(releaseRetainedSession(actions.current.endSession, hostId), workScope, {
        startImmediately: true,
        uninterruptible: true,
      });
      const known = lastSignal?.hostId === hostId ? lastSignal : null;
      const expectedSignalUrl = known?.signalUrl ?? options.signalHomes?.get(hostId);
      const preparedSocket =
        expectedSignalUrl && Date.now() >= signalRetryAt ? prepareSignalSocket(expectedSignalUrl) : null;
      const bootstrap = yield* RemotePeerIO.use((io) => io.bootstrap(hostId, clientPublicKey, existingSessionId)).pipe(
        Effect.tapError(() => Effect.sync(() => preparedSocket?.close())),
      );
      if (retainedSession?.sessionId === existingSessionId) retainedSession = null;
      if (currentGeneration !== generation || !active) {
        preparedSocket?.close();
        yield* peerCall(() => actions.current.endSession(bootstrap.sessionId)).pipe(Effect.catch(() => Effect.void));
        return yield* new RemotePeerError({ message: sourceText("error.remote.connectionReplaced") });
      }
      const usableSocket = preparedSocket && expectedSignalUrl === bootstrap.signalUrl ? preparedSocket : null;
      if (preparedSocket && !usableSocket) preparedSocket.close();
      const state: PeerState = {
        generation: currentGeneration,
        hostId,
        hostPublicKey,
        sessionId: bootstrap.sessionId,
        ticket: bootstrap.ticket,
        resumeToken: null,
        resumeFrom: null,
        signalUrl: bootstrap.signalUrl,
        socket: null,
        signalLock: Semaphore.makeUnsafe(1),
        rtcStopped: Deferred.makeUnsafe<void>(),
        rtcSetupFailed: false,
        connectionId: null,
        connection: null,
        relay: null,
        relayTimer: null,
        relayRequested: false,
        channels: {},
        decoders: {},
        identity,
        clientPublicKey,
        clientNonce: randomBase64Url(32),
        hostNonce: null,
        binding: null,
        authenticated: false,
        closed: false,
        reconnectAttempt: 0,
        reconnectTimer: null,
        turnRefreshTimer: null,
        turnRefreshDueAt: 0,
        iceServers: [],
        restartIceOnReady: false,
        lastEventSequence: 0,
        eventAckTimer: null,
        needsResync: false,
        connected: null,
        abort: new AbortController(),
        connectedTimer: null,
        disconnectedTimer: null,
        iceRecoveryTimer: null,
        waitingForHost: false,
        hostWaitTimer: null,
        failedOpens: 0,
        signalAnswered: false,
        hostWaitingSince: null,
        hostWaitTicketMs: HOST_WAIT_TICKET_MS,
        hostWaitHomeWatch: false,
        hostWaitTicketTimer: null,
        goAwayTimer: null,
        ticketRequest: false,
        signalReady: false,
        answeredRequest: false,
        probingPath: false,
        pathWatch: createPathWatch(),
        pathWatchTimer: null,
        receivedOnPath: null,
        fullSnapshotRequested: false,
        lastAnswerAt: 0,
        lastProgressAt: 0,
        lastSignalClose: null,
        signalOpenedAt: 0,
        offerSentAt: null,
        offerKind: null,
        localCandidates: new Set(),
        pendingCandidates: [],
        remoteCandidates: new Set(),
        hostProtocol: hostProtocols.get(hostId),
        hostCapabilities: saved?.sessionId === bootstrap.sessionId ? saved.hostCapabilities : [],
        inlineCompatibilityProtocol: null,
        inlineCompatibilityListKey: null,
        inlineCompatibility: null,
        earlyEvents: null,
        earlyEventCharacters: 0,
        capabilityListAcknowledged: null,
        iceRestarts: 0,
        iceRestartSentAt: null,
        iceRestartAt: null,
        reconnectGraceMs: DEFAULT_RECONNECT_GRACE_MS,
        preparedSocket: usableSocket,
        offerPending: false,
        preparedAt: 0,
        preparedIceServersAt: 0,
      };
      peer = state;
      const connected = Deferred.makeUnsafe<void, RemotePeerError>();
      state.connected = connected;
      if (known && known.signalUrl === bootstrap.signalUrl && Date.now() - known.at < ICE_SERVERS_REUSE_MS)
        yield* Effect.forkIn(
          prepareConnection(state, known.iceServers, known.at, actions).pipe(
            Effect.raceFirst(Deferred.await(state.rtcStopped)),
            Effect.ignore,
          ),
          workScope,
          { startImmediately: true },
        );
      try {
        openSignal(state, actions);
      } catch (error) {
        yield* failPeerEffect(state, error, actions);
      }
      yield* Deferred.await(connected);
    })();
  }

  function prepareSignalSocket(signalUrl: string): WebSocket | null {
    try {
      const socket = new WebSocket(signalUrl);
      socket.onerror = () => socket.close();
      return socket;
    } catch {
      return null;
    }
  }

  function prepareConnection(state: PeerState, iceServers: RTCIceServer[], iceServersAt: number, actions: ActionsRef) {
    return Effect.fn("RemotePeer.prepareConnection")(function* () {
      if (state.closed || peer !== state || state.connection || state.signalReady) return;
      const connection = yield* peerDecode(() => createPeerConnection(state, iceServers, actions));
      state.offerPending = true;
      state.preparedAt = Date.now();
      state.preparedIceServersAt = iceServersAt;
      for (const kind of CHANNELS)
        bindChannel(state, kind, connection.createDataChannel(channelLabel(kind), { ordered: true }), actions);
      yield* Effect.gen(function* () {
        const offer = yield* peerCall(() => connection.createOffer());
        if (state.connection === connection) yield* peerCall(() => connection.setLocalDescription(offer));
      }).pipe(
        Effect.tapError(() =>
          Effect.sync(() => {
            if (state.connection === connection) discardPreparedConnection(state);
          }),
        ),
      );
    })();
  }

  function discardPreparedConnection(state: PeerState): void {
    if (!state.offerPending) return;
    const connection = state.connection;
    state.offerPending = false;
    state.connection = null;
    state.channels = {};
    state.decoders = {};
    state.localCandidates.clear();
    state.pendingCandidates = [];
    connection?.close();
  }

  function openSignal(state: PeerState, actions: ActionsRef): void {
    const prepared = state.preparedSocket;
    state.preparedSocket = null;
    if (!active || state.closed || peer !== state || state.socket) {
      prepared?.close();
      return;
    }
    if (Date.now() < signalRetryAt) {
      prepared?.close();
      scheduleReconnect(state, actions);
      return;
    }
    if (!state.waitingForHost) armConnectedTimer(state, actions);
    const reusable = prepared !== null && prepared.readyState <= WebSocket.OPEN;
    if (prepared && !reusable) prepared.close();
    const socket = reusable ? prepared : new WebSocket(state.signalUrl);
    state.socket = socket;
    state.signalReady = false;
    state.signalAnswered = false;
    state.signalOpenedAt = 0;
    let refusal: string | null = null;
    const opened = () => {
      if (state.closed || peer !== state || state.socket !== socket) return;
      state.signalOpenedAt = Date.now();
      diagnose(
        state,
        "signal-open",
        `${state.resumeToken ? "resume" : "ticket"}${waitForHost ? ", wait for host" : ""}`,
      );
      const hello: SignalClientMessage = {
        type: "hello",
        version: SIGNAL_PROTOCOL_VERSION,
        peer: "client",
        teamRelay: true,
        token: state.resumeToken ?? state.ticket,
        goAway: true,
        ...(!state.resumeToken && state.resumeFrom ? { resumeFrom: state.resumeFrom } : {}),
        ...(waitForHost ? { waitForHost: true } : {}),
      };
      socket.send(JSON.stringify(hello));
    };
    socket.onopen = opened;
    if (socket.readyState === WebSocket.OPEN) opened();
    socket.onmessage = (event) => {
      if (!isString(event.data)) return;
      const data = event.data;
      refusal = signalErrorCode(data) ?? refusal;
      if (state.closed || peer !== state || state.socket !== socket) return;
      let message: SignalServerMessage | null;
      try {
        message = decodeSignalServerMessage(JSON.parse(data));
      } catch (error) {
        failPeer(state, error, actions, "protocol_error");
        return;
      }
      if (!message) return;
      if (message.type === "team-relay-grant" || message.type === "team-relay-unavailable") {
        if (message.connectionId !== state.connectionId || !state.relayRequested || state.binding || state.relay)
          return;
        if (message.type === "team-relay-grant") startRelay(state, actions, message);
        else relayLost(state, actions, false);
        return;
      }
      const rtcSetup =
        message.type === "ready" ||
        message.type === "answer" ||
        message.type === "ice-candidate" ||
        message.type === "ice-restart";
      void runPeerEffect(
        state.signalLock.withPermit(
          Effect.suspend(() => {
            if (state.socket !== socket) return Effect.void;
            const handling = handleSignal(state, message, actions);
            return rtcSetup && !state.binding && !state.relay?.open
              ? Effect.raceFirst(handling, Deferred.await(state.rtcStopped))
              : handling;
          }),
        ),
      ).catch((error) => {
        if (state.socket !== socket) return;
        if (rtcSetup && (state.relay?.open || tryRelayAfterRtcError(state))) return;
        failPeer(state, error, actions);
      });
    };
    socket.onerror = () => socket.close();
    socket.onclose = (event?: CloseEvent) => {
      if (state.socket !== socket) return;
      state.socket = null;
      state.signalReady = false;
      if (state.hostWaitTimer !== null) clientRuntime.clearTimeout(state.hostWaitTimer);
      state.hostWaitTimer = null;
      if (state.closed || peer !== state) return;
      if (!state.signalAnswered) state.failedOpens += 1;
      if (event) state.lastSignalClose = event.code;
      if (event?.code === 1008 && (refusal === null || refusal === "rate_limited") && Date.now() >= signalRetryAt)
        applySignalRateLimit();
      diagnose(
        state,
        "signal-closed",
        `code ${event?.code ?? "unknown"}${state.signalAnswered ? "" : state.signalOpenedAt ? `, no answer after ${Date.now() - state.signalOpenedAt} ms` : ", not opened"}`,
      );
      const refused = refusal === null ? sourceText("error.remote.signalClosed") : SIGNAL_ERROR_TEXT.get(refusal);
      if (
        refused !== undefined &&
        !state.authenticated &&
        state.connected &&
        !state.waitingForHost &&
        Date.now() >= signalRetryAt
      ) {
        const reference =
          refusal === null ? referenceFrom("signal", "close", event?.code) : referenceFrom("signal", refusal);
        failPeer(state, referenced(refused, reference), actions);
        return;
      }
      scheduleReconnect(state, actions);
    };
  }

  function handleSignal(state: PeerState, message: SignalServerMessage, actions: ActionsRef) {
    return Effect.fn("RemotePeer.handleSignal")(function* () {
      if (state.closed || peer !== state) return;
      if (
        message.type === "webhook-ready" ||
        message.type === "webhook-delivery" ||
        message.type === "github-ready" ||
        message.type === "github-delivery" ||
        message.type === "ingress-routes-result" ||
        message.type === "ingress-resume"
      )
        return;
      if (message.type === "account-profile-changed") {
        yield* notify(peerCall(() => actions.current.onAccountProfileChanged?.()));
        return;
      }
      if (message.type === "account-servers-changed") {
        yield* notify(peerCall(() => actions.current.onAccountServersChanged?.()));
        return;
      }
      if (message.type === "error") {
        const reference = referenceFrom("signal", message.code);
        yield* notify(diagnosticCall(state, "signal-error", message.code));
        if (message.code === "rate_limited") {
          const delayMs = applySignalRateLimit();
          state.socket?.close();
          if (!state.authenticated) {
            yield* notify(
              peerCall(() =>
                actions.current.onConnectionUpdate({
                  hostId: state.hostId,
                  state: "connecting",
                  message: sourceText("error.remote.signalRateLimited", {
                    seconds: Math.max(1, Math.ceil(delayMs / 1000)),
                  }),
                  ...(reference ? { reference } : {}),
                }),
              ),
            );
          }
          return;
        }
        if (message.code === "session_revoked")
          return yield* failPeerEffect(state, referenced(message.message, reference), actions, "session_revoked");
        const text = SIGNAL_ERROR_TEXT.get(message.code) ?? sourceText("error.remote.signalRefused");
        return yield* referenced(text, reference);
      }
      if (message.type === "go-away") {
        scheduleGoAway(state, actions, message.withinMs);
        return;
      }
      if (message.type === "host-waiting") {
        signalRateLimitDelay = 0;
        state.reconnectAttempt = 0;
        state.failedOpens = 0;
        state.signalAnswered = true;
        state.resumeToken = message.resumeToken;
        state.resumeFrom = null;
        if (message.capabilities?.includes(SIGNAL_HOME_WATCH_CAPABILITY) === true) {
          if (state.hostWaitingSince === null || !state.hostWaitHomeWatch) watchHostHomeOnSignal(state);
        } else if (state.hostWaitingSince === null || state.hostWaitHomeWatch) {
          state.hostWaitingSince = Date.now();
          state.hostWaitHomeWatch = false;
          state.hostWaitTicketMs = HOST_WAIT_TICKET_MS;
          state.hostWaitTicketTimer = clientRuntime.setTimeout(() => {
            state.hostWaitTicketTimer = null;
            if (active && !state.closed && peer === state && state.hostWaitingSince !== null)
              void runPeerEffect(followHost(state, actions)).catch(() => undefined);
          }, jitterAroundMs(HOST_WAIT_TICKET_MS));
        }
        if (state.hostWaitTimer !== null) clientRuntime.clearTimeout(state.hostWaitTimer);
        state.hostWaitTimer = clientRuntime.setTimeout(() => {
          state.hostWaitTimer = null;
          if (active && !state.closed && peer === state) renewSignal(state, actions);
        }, jitterAroundMs(HOST_WAIT_RENEW_MS));
        if (state.waitingForHost || !state.connected) return;
        state.waitingForHost = true;
        if (state.connectedTimer !== null) clientRuntime.clearTimeout(state.connectedTimer);
        state.connectedTimer = null;
        yield* notify(diagnosticCall(state, "host-waiting"));
        yield* notify(
          peerCall(() =>
            actions.current.onConnectionUpdate({
              hostId: state.hostId,
              state: "connecting",
              message: sourceText("error.remote.desktopOffline"),
              hostOffline: true,
            }),
          ),
        );
        return;
      }
      if (message.type === "ready") {
        signalRateLimitDelay = 0;
        state.reconnectAttempt = 0;
        state.failedOpens = 0;
        state.signalAnswered = true;
        state.hostWaitingSince = null;
        state.hostWaitTicketMs = HOST_WAIT_TICKET_MS;
        state.hostWaitHomeWatch = false;
        if (state.hostWaitTimer !== null) clientRuntime.clearTimeout(state.hostWaitTimer);
        if (state.hostWaitTicketTimer !== null) clientRuntime.clearTimeout(state.hostWaitTicketTimer);
        state.hostWaitTimer = null;
        state.hostWaitTicketTimer = null;
        if (state.waitingForHost) {
          state.waitingForHost = false;
          armConnectedTimer(state, actions);
        }
        if (state.relay?.open) {
          if (message.connectionId && message.connectionId !== state.connectionId)
            failPeer(state, referenced(sourceText("error.remote.connectionDropped"), "websocket/closed"), actions);
          return;
        }
        const turnRefresh = message.connectionId === null;
        if (state.offerPending && Date.now() - state.preparedAt > PREPARED_CONNECTION_LIFETIME_MS)
          discardPreparedConnection(state);
        const online = isPeerOnline(state);
        const relayed = turnRefresh && online && state.connection ? yield* usesRelay(state.connection) : false;
        const restartsIce = state.restartIceOnReady || !online || relayed;
        state.restartIceOnReady = false;
        state.resumeToken = message.resumeToken;
        state.resumeFrom = null;
        state.connectionId = message.connectionId ?? state.connectionId;
        state.iceServers = message.iceServers;
        if (!turnRefresh) state.reconnectGraceMs = message.reconnectGraceMs ?? DEFAULT_RECONNECT_GRACE_MS;
        if (!state.connectionId)
          return yield* new RemotePeerError({ message: "Signal returned an incomplete connection." });
        if (state.iceServers.length === 0)
          return yield* referenced(sourceText("error.remote.relayUnavailable"), "signal/no_ice_servers");
        lastSignal = { hostId: state.hostId, signalUrl: state.signalUrl, iceServers: state.iceServers, at: Date.now() };
        options.signalHomes?.set(state.hostId, state.signalUrl);
        const connectionId = state.connectionId;
        state.signalReady = true;
        if (!turnRefresh && !state.binding && message.capabilities?.includes(SIGNAL_TEAM_RELAY_CAPABILITY)) {
          scheduleRelay(state, connectionId);
          if (typeof RTCPeerConnection !== "function") {
            yield* notify(diagnosticCall(state, "signal-ready"));
            if (!tryRelayAfterRtcError(state))
              return yield* referenced(sourceText("error.remote.webrtcBlocked"), "webrtc/unavailable");
            return;
          }
        }
        const preparedConnection = state.offerPending ? state.connection : null;
        if (preparedConnection) {
          const sdp = preparedConnection.localDescription?.sdp;
          if (!sdp) discardPreparedConnection(state);
          else {
            state.offerPending = false;
            yield* peerDecode(() =>
              preparedConnection.setConfiguration({ iceServers: state.iceServers, bundlePolicy: "max-bundle" }),
            );
            const sentAt = yield* peerDecode(() => sendOffer(state, connectionId, sdp, "new connection"));
            yield* notify(
              diagnosticCall(
                state,
                "offer-sent",
                `new connection, made ${sentAt - state.preparedAt} ms before, ${candidateCounts(state.localCandidates)}`,
              ),
            );
            yield* notify(diagnosticCall(state, "signal-ready", `${state.iceServers.length} ICE servers`));
            scheduleTurnRefresh(
              state,
              Math.max(0, state.preparedIceServersAt + SIGNAL_TURN_REFRESH_INTERVAL_MS - Date.now()),
            );
            return;
          }
        }
        yield* notify(
          diagnosticCall(
            state,
            "signal-ready",
            `${state.iceServers.length} ICE servers${turnRefresh ? ", TURN refresh" : `, ${Date.now() - state.signalOpenedAt} ms after open`}`,
          ),
        );
        if (state.connection && !restartsIce && !turnRefresh) resumeTurnRefresh(state);
        else scheduleTurnRefresh(state);
        if (state.connection) {
          const connection = state.connection;
          yield* peerDecode(() =>
            connection.setConfiguration({ iceServers: state.iceServers, bundlePolicy: "max-bundle" }),
          );
          if (restartsIce) yield* restartIce(state);
        }
        if (!state.connection) {
          const startedAt = Date.now();
          const connection = yield* peerDecode(() => createPeerConnection(state, state.iceServers, actions));
          for (const kind of CHANNELS)
            bindChannel(state, kind, connection.createDataChannel(channelLabel(kind), { ordered: true }), actions);
          const current = () => state.connection === connection && !state.closed;
          const offer = yield* peerCall(() => connection.createOffer());
          if (!current()) return;
          yield* peerCall(() => connection.setLocalDescription(offer));
          if (!current()) return;
          const sentAt = yield* peerDecode(() => sendOffer(state, connectionId, requiredSdp(offer), "new connection"));
          yield* notify(diagnosticCall(state, "offer-sent", `new connection, made in ${sentAt - startedAt} ms`));
        }
        return;
      }
      if (message.type === "disconnect" && message.connectionId === state.connectionId) {
        failPeer(state, referenced(sourceText("error.remote.desktopOffline"), "signal/disconnect"), actions);
        return;
      }
      if (state.relay?.open) return;
      if (message.type !== "answer" && message.type !== "ice-candidate" && message.type !== "ice-restart") return;
      if (message.channel !== "team" || message.connectionId !== state.connectionId) return;
      if (message.type === "answer") {
        const previousFingerprint = state.binding?.hostFingerprint;
        const nextFingerprint = message.sdp
          .match(/^a=fingerprint:sha-256\s+([^\r\n]+)$/imu)?.[1]
          ?.trim()
          .toUpperCase();
        if (previousFingerprint && nextFingerprint !== previousFingerprint) {
          return yield* new RemotePeerError({ message: sourceText("error.remote.connectionDropped") });
        }
        yield* peerCall(() => state.connection?.setRemoteDescription({ type: "answer", sdp: message.sdp }));
        state.iceRestartSentAt = null;
        for (const line of sdpCandidateLines(message.sdp)) state.remoteCandidates.add(line);
        yield* notify(
          diagnosticCall(
            state,
            "answer",
            `${state.offerSentAt === null ? "no offer time" : `${Date.now() - state.offerSentAt} ms after offer`}${state.offerKind ? `, ${state.offerKind}` : ""}, remote ${candidateSummary(state.remoteCandidates)}`,
          ),
        );
      } else if (message.type === "ice-candidate") {
        yield* peerCall(() =>
          state.connection?.addIceCandidate({
            candidate: message.candidate,
            sdpMid: message.sdpMid,
            sdpMLineIndex: message.sdpMLineIndex,
          }),
        );
        state.remoteCandidates.add(message.candidate);
      } else {
        yield* restartIce(state);
      }
    })();
  }

  function cancelRelay(state: PeerState) {
    if (state.relayTimer !== null) clientRuntime.clearTimeout(state.relayTimer);
    state.relayTimer = null;
    state.relayRequested = false;
    state.rtcSetupFailed = false;
    state.relay?.close();
    state.relay = null;
  }

  function scheduleRelay(state: PeerState, connectionId: string) {
    cancelRelay(state);
    state.relayTimer = clientRuntime.setTimeout(() => {
      if (state.connectionId === connectionId) requestRelay(state);
    }, TEAM_RELAY_DELAY_MS);
  }

  function tryRelayAfterRtcError(state: PeerState): boolean {
    if (state.binding || (state.relayTimer === null && !state.relayRequested)) return false;
    state.rtcSetupFailed = true;
    requestRelay(state);
    return state.relayRequested;
  }

  function requestRelay(state: PeerState) {
    if (state.relayTimer !== null) clientRuntime.clearTimeout(state.relayTimer);
    state.relayTimer = null;
    if (
      peer !== state ||
      state.closed ||
      !state.connectionId ||
      state.binding ||
      state.relayRequested ||
      !canSignal(state)
    )
      return;
    state.relayRequested = true;
    try {
      sendSignal(state, {
        type: "team-relay-request",
        version: SIGNAL_PROTOCOL_VERSION,
        connectionId: state.connectionId,
      });
    } catch {
      state.relayRequested = false;
    }
  }

  function relayLost(state: PeerState, actions: ActionsRef, selected: boolean) {
    state.relayRequested = false;
    state.relay = null;
    if (selected || state.rtcSetupFailed)
      failPeer(state, referenced(sourceText("error.remote.connectionDropped"), "websocket/closed"), actions);
  }

  function startRelay(
    state: PeerState,
    actions: ActionsRef,
    message: Extract<SignalServerMessage, { type: "team-relay-grant" }>,
  ) {
    const handled: Partial<Record<ChannelKind, Promise<void>>> = {};
    const current = () => peer === state && !state.closed && state.connectionId === message.connectionId;
    try {
      state.relay = new TeamRelay({
        role: "client",
        signalUrl: state.signalUrl,
        connectionId: message.connectionId,
        grant: message.grant,
        accept: () => current() && !state.binding,
        connected: ({ localFingerprint, remoteFingerprint }) => {
          Deferred.doneUnsafe(state.rtcStopped, Effect.void);
          const connection = state.connection;
          state.connection = null;
          state.channels = {};
          state.decoders = {};
          if (state.disconnectedTimer !== null) clientRuntime.clearTimeout(state.disconnectedTimer);
          if (state.turnRefreshTimer !== null) clientRuntime.clearTimeout(state.turnRefreshTimer);
          state.disconnectedTimer = null;
          state.turnRefreshTimer = null;
          connection?.close();
          diagnose(state, "route", "websocket");
          diagnose(state, "channels-open");
          void runPeerEffect(
            beginAuthentication(state, actions, {
              clientFingerprint: localFingerprint,
              hostFingerprint: remoteFingerprint,
            }),
          ).catch((error) => failPeer(state, error, actions));
        },
        data: (kind, data) => {
          if (kind === "egress") throw new Error("Unexpected browser channel");
          handled[kind] = (handled[kind] ?? Promise.resolve())
            .then(async () => {
              if (current() && state.relay?.open) await runPeerEffect(handleChannelData(state, kind, data, actions));
            })
            .catch((error) => failPeer(state, error, actions));
        },
        progress: (bytes) => {
          if (bytes - (state.receivedOnPath?.bytes ?? 0) >= TRANSPORT_PROGRESS_MIN_BYTES) {
            state.lastProgressAt = performance.now();
            state.receivedOnPath = { pairId: "websocket", bytes };
          }
        },
        lost: (selected) => {
          if (current()) relayLost(state, actions, selected);
        },
      });
    } catch {
      relayLost(state, actions, false);
    }
  }

  function createPeerConnection(state: PeerState, iceServers: RTCIceServer[], actions: ActionsRef): RTCPeerConnection {
    if (typeof RTCPeerConnection !== "function")
      throw referenced(sourceText("error.remote.webrtcBlocked"), "webrtc/unavailable");
    const connection = new RTCPeerConnection({ iceServers, bundlePolicy: "max-bundle" });
    state.connection = connection;
    state.iceRestarts = 0;
    state.iceRestartSentAt = null;
    state.iceRestartAt = null;
    connection.onicecandidate = (event) => {
      const candidate = event.candidate;
      if (state.connection !== connection || state.closed || !candidate?.candidate) return;
      state.localCandidates.add(candidate.candidate);
      if (state.offerSentAt === null) state.pendingCandidates.push(candidate);
      else if (state.connectionId && canSignal(state)) sendCandidate(state, state.connectionId, candidate);
    };
    connection.ondatachannel = (event) => {
      if (state.connection !== connection) return;
      const kind = channelKind(event.channel.label);
      if (kind) bindChannel(state, kind, event.channel, actions);
    };
    const candidateErrors = new Set<string>();
    connection.onicecandidateerror = (event) => {
      if (state.connection !== connection || state.closed || peer !== state) return;
      const key = `${event.url} ${event.errorCode}`;
      if (candidateErrors.has(key)) return;
      candidateErrors.add(key);
      diagnose(state, "ice-candidate-error", iceServerErrorDetail(event.url, event.errorCode, event.errorText));
    };
    connection.onicegatheringstatechange = () => {
      if (state.connection !== connection || state.closed || peer !== state) return;
      const gathering = connection.iceGatheringState;
      diagnose(
        state,
        "ice-gathering",
        gathering === "complete" ? `complete, local ${candidateSummary(state.localCandidates)}` : gathering,
      );
    };
    connection.oniceconnectionstatechange = () => {
      if (state.connection !== connection || state.closed || peer !== state) return;
      diagnose(state, "ice-state", connection.iceConnectionState);
    };
    connection.onconnectionstatechange = () => {
      if (state.connection !== connection || state.closed || peer !== state) return;
      const connectionState = connection.connectionState;
      diagnose(
        state,
        "peer-state",
        connectionState === "failed" ? `failed: ${connectionSnapshot(state)}` : connectionState,
      );
      if (connectionState === "connected") void runPeerEffect(reportRoute(state, connection)).catch(() => undefined);
      if (canRecoverPeer(state)) {
        recoverIce(state, actions, connectionState === "failed" ? 0 : ICE_RESTART_DELAY_MS);
        return;
      }
      if (connectionState === "disconnected") {
        scheduleDisconnectedCheck(state, actions);
        return;
      }
      if (connectionState === "connected") {
        if (state.disconnectedTimer !== null) clientRuntime.clearTimeout(state.disconnectedTimer);
        if (state.iceRecoveryTimer !== null) clientRuntime.clearTimeout(state.iceRecoveryTimer);
        state.disconnectedTimer = null;
        state.iceRecoveryTimer = null;
      }
      if (isPeerOnline(state)) {
        if (active && state.turnRefreshTimer === null) resumeTurnRefresh(state);
        settleConnected(state);
        resyncIfNeeded(state, actions);
      }
      if (connectionState === "failed" || connectionState === "closed") {
        if (!tryRelayAfterRtcError(state)) failPeer(state, iceFailure(state, connectionState), actions);
      }
    };
    return connection;
  }

  function bindChannel(state: PeerState, kind: ChannelKind, channel: RTCDataChannel, actions: ActionsRef): void {
    channel.binaryType = "arraybuffer";
    channel.bufferedAmountLowThreshold = 1024 * 1024;
    state.channels[kind] = channel;
    state.decoders[kind] = new TeamWebRtcPayloadDecoder();
    let handled = Promise.resolve();
    channel.onopen = () => {
      if (state.channels[kind] !== channel || state.closed) return;
      if (CHANNELS.every((name) => state.channels[name]?.readyState === "open") && !state.binding) {
        cancelRelay(state);
        diagnose(state, "channels-open");
        void runPeerEffect(beginAuthentication(state, actions)).catch((error) => failPeer(state, error, actions));
      }
    };
    channel.onmessage = (event: MessageEvent<unknown>) => {
      if (state.channels[kind] !== channel) return;
      const data = event.data;
      handled = handled
        .then(() =>
          runPeerEffect(
            Effect.gen(function* () {
              if (state.channels[kind] !== channel || state.closed) return;
              const decoded = yield* Effect.try({
                try: () => {
                  if (!isString(data) && !(data instanceof ArrayBuffer)) {
                    throw new Error("The host sent unsupported binary data.");
                  }
                  return state.decoders[kind]?.push(data);
                },
                catch: peerError,
              });
              if (decoded !== undefined) yield* handleChannelData(state, kind, decoded, actions);
            }),
          ),
        )
        .catch((error) => failPeer(state, error, actions));
    };
    channel.onerror = () => {
      if (state.channels[kind] !== channel || tryRelayAfterRtcError(state)) return;
      failPeer(
        state,
        state.binding && !state.authenticated
          ? referenced(sourceText("error.remote.signInConnectionClosed"), "webrtc/channel/sign_in_closed")
          : referenced(
              sourceText("error.remote.dataChannelFailed", { kind }),
              referenceFrom("webrtc", "channel", kind),
            ),
        actions,
      );
    };
    channel.onclose = () => {
      if (state.channels[kind] !== channel) return;
      if (state.authenticated)
        failPeer(state, referenced(sourceText("error.remote.desktopOffline"), "webrtc/channel/closed"), actions);
      else if (state.binding)
        failPeer(
          state,
          referenced(sourceText("error.remote.signInConnectionClosed"), "webrtc/channel/sign_in_closed"),
          actions,
        );
    };
  }

  function refreshExpiringTicket(state: PeerState, actions: ActionsRef) {
    return Effect.fn("RemotePeer.refreshExpiringTicket")(function* () {
      const expiresAt = ticketExpiresAtMs(state.ticket);
      if (expiresAt === null || expiresAt - Date.now() > AUTH_TICKET_MARGIN_MS) return;
      const bootstrap = yield* RemotePeerIO.use((io) =>
        io.bootstrap(state.hostId, state.clientPublicKey, state.sessionId),
      );
      if (bootstrap.sessionId !== state.sessionId) {
        yield* notify(peerCall(() => actions.current.endSession(bootstrap.sessionId)));
        return;
      }
      state.ticket = bootstrap.ticket;
    })();
  }

  function beginAuthentication(
    state: PeerState,
    actions: ActionsRef,
    relayBinding?: { clientFingerprint: string; hostFingerprint: string },
  ) {
    return Effect.fn("RemotePeer.beginAuthentication")(function* () {
      const binding = relayBinding ?? {
        clientFingerprint: yield* peerDecode(() => descriptionFingerprint(state.connection?.localDescription ?? null)),
        hostFingerprint: yield* peerDecode(() => descriptionFingerprint(state.connection?.remoteDescription ?? null)),
      };
      state.binding = binding;
      yield* refreshExpiringTicket(state, actions);
      if (state.closed || peer !== state || state.binding !== binding) return;
      const transcript = yield* peerDecode(() =>
        teamProtocolV2AuthenticationTranscript({
          hostId: state.hostId,
          sessionId: state.sessionId,
          ticket: state.ticket,
          clientPublicKey: state.clientPublicKey,
          clientNonce: state.clientNonce,
          clientFingerprint: binding.clientFingerprint,
          hostFingerprint: binding.hostFingerprint,
        }),
      );
      const signature = yield* signEd25519(new TextEncoder().encode(transcript), state.identity.secretKey);
      yield* sendPayload(
        state,
        "rpc",
        yield* peerDecode(() =>
          encodeTeamProtocolV2Frame({
            version: 2,
            type: "auth-init",
            ticket: state.ticket,
            clientPublicKey: state.clientPublicKey,
            clientNonce: state.clientNonce,
            signature: bytesToBase64Url(signature),
          }),
        ),
      );
    })();
  }

  function handleChannelData(state: PeerState, kind: ChannelKind, data: string | ArrayBuffer, actions: ActionsRef) {
    return Effect.fn("RemotePeer.handleChannelData")(function* () {
      if (state.closed || peer !== state) return;
      if (kind === "desktop") {
        if (!state.authenticated)
          return yield* new RemotePeerError({ message: "The host sent stream data before authentication." });
        actions.current.onHostStreamData?.(data);
        return;
      }
      if (kind === "files") {
        if (!state.authenticated)
          return yield* new RemotePeerError({ message: sourceText("error.remote.dataBeforeAuth") });
        if (
          !(yield* downloads.receive(data, state.hostCapabilities.includes(FILE_REQUEST_ID_CAPABILITY))) &&
          isString(data)
        )
          yield* peerDecode(() => files.receive(data));
        return;
      }
      if (!isString(data)) return;
      if (kind === "events" && holdEarlyEvent(state, data)) return;
      if (kind === "rpc" && !state.authenticated) {
        yield* handleAuthenticationFrameEffect(state, yield* peerDecode(() => decodeTeamProtocolV2AuthFrame(data)));
        return;
      }
      if (!state.authenticated)
        return yield* new RemotePeerError({ message: sourceText("error.remote.dataBeforeAuth") });
      if (kind === "rpc") {
        const frame = yield* peerDecode(() => decodeTeamProtocolV2RpcFrame(data));
        if (frame.type !== "response")
          return yield* new RemotePeerError({ message: "The host returned an invalid RPC frame." });
        state.answeredRequest = true;
        state.lastAnswerAt = performance.now();
        const pending = pendingRequests.get(frame.requestId);
        if (!pending) return;
        pending.profile?.responded(data);
        const result = "error" in frame ? null : frame.result;
        const inline = isDynamicRecord(result) ? yield* peerDecode(() => readInlineFileBody(result.file)) : null;
        if ("error" in frame) {
          const refusal = referenced(frame.error.message, referenceFrom("host", frame.error.status, frame.error.code));
          pending.reject(
            isCapabilityListRefusalCode(frame.error.code) ? new CapabilitiesRequiredError(refusal) : refusal,
          );
        } else if (!isDynamicRecord(frame.result) || !isNumber(frame.result.status) || !("body" in frame.result)) {
          pending.reject(new Error("The host returned an invalid response."));
        } else if (inline) {
          clientRuntime.clearTimeout(pending.timer);
          pending.resolve({
            status: frame.result.status,
            body: { name: inline.name, mimeType: inline.mimeType, base64: inline.inline },
          });
        } else if (isDynamicRecord(frame.result.file) && isString(frame.result.file.transferId)) {
          clientRuntime.clearTimeout(pending.timer);
          const status = frame.result.status;
          void runPeerEffect(downloads.take(frame.result.file.transferId)).then(
            (file) => pending.resolve({ status, body: { ...file } }),
            (error: unknown) => pending.reject(error instanceof Error ? error : peerError(error)),
          );
        } else {
          const wire = conditionalWire(
            pending.conditional,
            frame.result.status,
            frame.result.body,
            frame.result.revision,
          );
          if (!wire) {
            pending.reject(new Error("The host returned an invalid response."));
            clientRuntime.clearTimeout(pending.timer);
            pendingRequests.delete(frame.requestId);
            return;
          }
          const sideRoute = teamSideRouteCodec(pending.path);
          const status = wire.status;
          const body = wire.body;
          if (pending.method === "GET" && pending.path === TEAM_API_ROUTES.compatibility && status === 200) {
            const host = yield* peerDecode(() => decodeTeamProtocolSupportExpanded(body));
            state.hostProtocol =
              teamWebRtcClientProtocol(host.protocol, clientProtocol).protocol ?? host.protocol.maximum;
            state.hostCapabilities = teamCapabilitiesVisibleToProtocol(host.capabilities, state.hostProtocol);
            hostProtocols.set(state.hostId, state.hostProtocol);
          }
          pending.resolve({
            status,
            body: sideRoute
              ? yield* peerDecode(() =>
                  withWireSideRouteExtensions(
                    state,
                    sideRoute.response(pending.path, status, body, {
                      historyExtent: true,
                      channelAttention: true,
                      routineCards: true,
                      agentTaskUiBlocks: true,
                      promptMultiSelect: true,
                      channelIsolation: true,
                      channelPicture: true,
                      channelBrowser: true,
                      channelTaskRetry: true,
                      channelParallelLimit: true,
                      channelSeenSubtasks: true,
                      channelTaskWaits: true,
                      channelTaskWaitsV2: true,
                      channelTaskStarts: true,
                      mcpManyServers: true,
                      providerManyAccounts: true,
                      providerManyAccountsV2: true,
                      routineResultsWhatsApp: true,
                      storageWorkflowFiles: true,
                    }),
                    body,
                  ),
                )
              : yield* peerDecode(() =>
                  withWireBlockExtensions(
                    state,
                    decodeTeamProtocolV10WebRtcHttpResponse(
                      pending.method,
                      pending.path,
                      status,
                      body,
                      state.hostCapabilities.includes(QUEUE_WELCOME_CAPABILITY),
                    ),
                    body,
                  ),
                ),
          });
        }
        clientRuntime.clearTimeout(pending.timer);
        pendingRequests.delete(frame.requestId);
        return;
      }
      if (kind !== "events") return;
      yield* handleEventFrame(state, data);
    })();
  }

  function handleEventFrame(state: PeerState, data: string) {
    return Effect.fn("RemotePeer.handleEventFrame")(function* () {
      const frame = yield* peerDecode(() => decodeTeamProtocolV2EventFrame(data));
      if (frame.type === "event-reset") {
        diagnose(state, "event-reset", `after ${state.lastEventSequence}, next ${frame.nextSequence}`);
        state.lastEventSequence = frame.nextSequence - 1;
        yield* RemotePeerIO.use((io) =>
          io.connectionUpdate({
            hostId: state.hostId,
            state: "online",
            message: null,
            resync: true,
          }),
        );
        scheduleEventAck(state);
        return;
      }
      if (frame.type !== "event")
        return yield* new RemotePeerError({ message: "The host returned an invalid event frame." });
      if (frame.sequence <= state.lastEventSequence) {
        scheduleEventAck(state);
        return;
      }
      if (frame.sequence !== state.lastEventSequence + 1) {
        diagnose(state, "event-gap", `expected ${state.lastEventSequence + 1}, got ${frame.sequence}`);
        return yield* new RemotePeerError({ message: sourceText("error.remote.eventStreamGap") });
      }
      const sync = yield* peerDecode(() => decodeSyncServerMessage(frame.payload));
      if (sync) {
        state.lastEventSequence = frame.sequence;
        yield* RemotePeerIO.use((io) => io.syncEvent(state.hostId, sync));
        scheduleEventAck(state);
        return;
      }
      const channel = yield* peerDecode(() =>
        optionalTeamEvent(frame.payload, {
          routineCards: true,
          agentTaskUiBlocks: true,
          promptMultiSelect: true,
          deltaItemType: true,
        }),
      );
      const decoded = channel
        ? { status: "known" as const, event: optionalTeamEventToCurrent(channel) }
        : yield* peerDecode(() => decodeTeamProtocolV8CurrentEvent(frame));
      if (decoded.status === "invalid")
        return yield* new RemotePeerError({ message: sourceText("error.remote.malformedEvent") });
      state.lastEventSequence = frame.sequence;
      if (decoded.status === "known") {
        if (sendsBlockExtensions(state)) {
          addUiBlockAutoAnswers(decoded.event, frame.payload);
          addUiBlockVaultRequests(decoded.event, frame.payload);
          addUiBlockLocationRequests(decoded.event, frame.payload);
          addUiBlockHealthRequests(decoded.event, frame.payload);
          addNearPayments(decoded.event, frame.payload);
          addSkillSuggestionNames(decoded.event, frame.payload);
          addPromptQuestionDetails(decoded.event, frame.payload);
        }
        addVoiceRecordings(decoded.event, frame.payload);
        addAttachmentDimensions(decoded.event, frame.payload);
        const event = state.hostCapabilities.includes(QUEUE_WELCOME_CAPABILITY)
          ? yield* peerDecode(() => withQueueEventWelcome(decoded.event, frame.payload))
          : decoded.event;
        yield* RemotePeerIO.use((io) => io.teamEvent(state.hostId, event));
      }
      scheduleEventAck(state);
    })();
  }

  function handleAuthenticationFrameEffect(state: PeerState, frame: TeamProtocolV2AuthFrame) {
    return Effect.fn("RemotePeer.handleAuthenticationFrame")(function* () {
      if (frame.type === "auth-ready") {
        if (!state.binding || frame.clientNonce !== state.clientNonce)
          return yield* new RemotePeerError({ message: "Host authentication did not match." });
        const binding = state.binding;
        const transcript = yield* peerDecode(() =>
          teamProtocolV2AuthenticationTranscript({
            hostId: state.hostId,
            sessionId: state.sessionId,
            ticket: state.ticket,
            clientPublicKey: state.clientPublicKey,
            clientNonce: state.clientNonce,
            hostNonce: frame.hostNonce,
            clientFingerprint: binding.clientFingerprint,
            hostFingerprint: binding.hostFingerprint,
          }),
        );
        const valid = yield* verifyEd25519Pem(
          yield* peerDecode(() => base64UrlToBytes(frame.signature)),
          new TextEncoder().encode(transcript),
          state.hostPublicKey,
        );
        if (state.closed || peer !== state) return;
        if (!valid)
          return yield* new RemotePeerError({ message: sourceText("error.remote.desktopIdentityNotVerified") });
        state.hostNonce = frame.hostNonce;
        yield* sendPayload(state, "rpc", yield* peerDecode(() => encodeAuthenticationCompletion(state)));
        return;
      }
      if (
        frame.type !== "auth-confirmed" ||
        frame.clientNonce !== state.clientNonce ||
        frame.hostNonce !== state.hostNonce
      ) {
        return yield* new RemotePeerError({ message: "The desktop returned an invalid authentication confirmation." });
      }
      if (frame.compatibility?.status === 200 && state.inlineCompatibilityProtocol !== null)
        yield* applyInlineCompatibility(state, frame.compatibility.body);
      state.authenticated = true;
      sessionDroppedForRefusedTicket = null;
      yield* notify(diagnosticCall(state, "authenticated"));
      settleConnected(state);
      yield* sendEventAckEffect(state);
      yield* RemotePeerIO.use((io) =>
        io.connectionUpdate({
          hostId: state.hostId,
          state: "online",
          message: null,
          lostAfterMs: peerLostAfterMs(state),
        }),
      );
      yield* replayEarlyEvents(state);
    })();
  }

  function encodeAuthenticationCompletion(state: PeerState): string {
    const completion = {
      version: 2,
      type: "auth-complete",
      clientNonce: state.clientNonce,
      hostNonce: state.hostNonce ?? "",
    } as const;
    const protocol =
      state.hostProtocol !== undefined && state.hostProtocol >= TEAM_PROTOCOL_V10 ? state.hostProtocol : undefined;
    const compatibilityRequest: TeamProtocolV2CompatibilityRequest = {
      ...teamCapabilityLists(protocol, capabilitiesForRequest(state, protocol, true)),
      ...(options.clientKind ? { client: options.clientKind } : {}),
    };
    try {
      const encoded = encodeTeamProtocolV2Frame({ ...completion, compatibilityRequest });
      state.inlineCompatibilityProtocol = protocol;
      state.inlineCompatibilityListKey = teamCapabilityListKey(
        compatibilityRequest.capabilities,
        compatibilityRequest.absent,
      );
      state.earlyEvents = [];
      state.earlyEventCharacters = 0;
      return encoded;
    } catch {
      state.inlineCompatibilityListKey = null;
      return encodeTeamProtocolV2Frame(completion);
    }
  }

  function applyInlineCompatibility(state: PeerState, body: TeamProtocolV2Json) {
    return Effect.fn("RemotePeer.applyInlineCompatibility")(function* () {
      const host = yield* peerDecode(() => decodeTeamProtocolSupportExpanded(body));
      state.hostProtocol = teamWebRtcClientProtocol(host.protocol, clientProtocol).protocol ?? host.protocol.maximum;
      state.hostCapabilities = teamCapabilitiesVisibleToProtocol(host.capabilities, state.hostProtocol);
      hostProtocols.set(state.hostId, state.hostProtocol);
      if (
        wireSavings &&
        state.hostCapabilities.includes(CAPABILITY_SESSION_CAPABILITY) &&
        state.inlineCompatibilityListKey
      )
        state.capabilityListAcknowledged = state.inlineCompatibilityListKey;
      state.inlineCompatibility = {
        status: 200,
        body: yield* peerDecode(() =>
          withWireBlockExtensions(
            state,
            decodeTeamProtocolV10WebRtcHttpResponse(
              "GET",
              TEAM_API_ROUTES.compatibility,
              200,
              body,
              state.hostCapabilities.includes(QUEUE_WELCOME_CAPABILITY),
            ),
            body,
          ),
        ),
      };
    })();
  }

  function replayEarlyEvents(state: PeerState): Effect.Effect<void, RemotePeerError, RemotePeerIO> {
    return Effect.fn("RemotePeer.replayEarlyEvents")(function* () {
      for (let data = takeEarlyEvent(state); data !== undefined; data = takeEarlyEvent(state)) {
        if (state.closed || peer !== state) return;
        yield* handleEventFrame(state, data).pipe(Effect.mapError(peerError));
      }
      state.earlyEvents = null;
      state.earlyEventCharacters = 0;
    })();
  }

  function takeInlineCompatibility(state: PeerState) {
    const response = state.inlineCompatibility;
    if (!response) return null;
    state.inlineCompatibility = null;
    if (
      !state.fullSnapshotRequested &&
      teamCapabilitiesForProtocol(state.inlineCompatibilityProtocol) !== TEAM_BOOTSTRAP_CAPABILITIES
    ) {
      state.fullSnapshotRequested = true;
      void runPeerEffect(sendEventControl(state, { type: "runtime-snapshot-request" })).catch(() => {
        state.fullSnapshotRequested = false;
      });
    }
    return response;
  }

  function capabilitiesForRequest(
    state: PeerState,
    capabilityProtocol: number | undefined,
    checksConnection: boolean,
  ): readonly string[] {
    const baseCapabilities = teamCapabilitiesForProtocol(capabilityProtocol);
    return [
      ...baseCapabilities.filter(
        (capability) =>
          (options.conditionalReads || capability !== CONDITIONAL_READ_CAPABILITY) &&
          (wireSavings || !WIRE_SAVINGS_CAPABILITIES.has(capability)) &&
          (checksConnection ||
            state.hostCapabilities.includes(FILE_REQUEST_ID_CAPABILITY) ||
            capability !== FILE_REQUEST_ID_CAPABILITY),
      ),
      ...(options.syncOnlyReload && capabilityProtocol !== undefined && capabilityProtocol >= TEAM_PROTOCOL_V10
        ? [SYNC_ONLY_RELOAD_CAPABILITY]
        : []),
    ];
  }

  function requestEffect(
    method: string,
    path: string,
    body: TeamProtocolV2Json,
    upload?: RemoteFileUploadSource,
    onUploadProgress?: (sent: number, total: number) => void,
    timeoutMs = REQUEST_TIMEOUT_MS,
    largeDownload?: RemoteLargeDownload,
    download?: RemoteDownloadWatch,
  ): Effect.Effect<{ status: number; body: TeamProtocolV2Json }, RemotePeerError | FileTransferError, RemotePeerIO> {
    let capabilitiesRequired = false;
    return Effect.fn("RemotePeer.request")(function* () {
      const state = peer;
      if (!state || !isPeerOnline(state)) {
        if (state && (method === "GET" || method === "HEAD")) state.needsResync = true;
        return yield* new RemotePeerError({ message: sourceText("error.remote.selectedServerOffline") });
      }
      const checksConnection = method === "GET" && path === TEAM_API_ROUTES.compatibility;
      const inlineCompatibility = checksConnection ? takeInlineCompatibility(state) : null;
      if (inlineCompatibility) return inlineCompatibility;
      const protocolRead = checksConnection ? Deferred.makeUnsafe<void>() : null;
      if (protocolRead) state.hostProtocolRead = protocolRead;
      else if (state.hostProtocol === undefined && state.hostProtocolRead)
        yield* Deferred.await(state.hostProtocolRead);
      const delivery = upload && onUploadProgress ? trackUploadDelivery(state, onUploadProgress) : null;
      const requestId = createTeamRequestId((size) => crypto.getRandomValues(new Uint8Array(size)));
      const releaseDownload =
        largeDownload === undefined
          ? null
          : downloads.allow(
              Math.min(largeDownload.maxBytes, TEAM_PROTOCOL_V2_MAX_FILE_BYTES),
              largeDownload.mimeType,
              downloadTarget(largeDownload.file),
              requestId,
            );
      const stopDownloadWatch = download ? downloads.watch(download.size, download.onProgress, requestId) : null;
      return yield* Effect.gen(function* () {
        const bodyTransferId = upload ? yield* files.upload(upload, delivery?.queued) : null;
        if (peer !== state || !isPeerOnline(state))
          return yield* new RemotePeerError({ message: sourceText("error.remote.attachmentConnectionChanged") });
        const sideRoute = teamSideRouteCodec(path);
        const payloadBody = upload
          ? null
          : sideRoute
            ? yield* peerDecode(() =>
                sideRoute.request(path, body, {
                  channelIsolation: true,
                  channelPicture: true,
                  channelBrowser: true,
                  channelTaskRetry: true,
                  channelParallelLimit: true,
                  providerManyAccounts: true,
                  providerManyAccountsV2: true,
                }),
              )
            : // A caller names a provider and model on agent creation only when the host advertises
              yield* peerDecode(() =>
                encodeTeamProtocolV10WebRtcHttpRequest(method, path, body, {
                  preserveSemanticTags: true,
                  agentCreateModel: true,
                }),
              );
        const capabilityProtocol =
          !checksConnection || (state.hostProtocol !== undefined && state.hostProtocol >= TEAM_PROTOCOL_V10)
            ? state.hostProtocol
            : undefined;
        const baseCapabilities = teamCapabilitiesForProtocol(capabilityProtocol);
        const protocolCapabilities = capabilitiesForRequest(state, capabilityProtocol, checksConnection);
        const conditional =
          options.conditionalReads && !upload
            ? startConditionalRead(
                conditionalReadCacheFor(conditionalReads, state),
                method,
                path,
                JSON.stringify(payloadBody),
              )
            : null;
        const capabilityLists = teamCapabilityLists(capabilityProtocol, protocolCapabilities);
        const capabilityListKey = teamCapabilityListKey(capabilityLists.capabilities, capabilityLists.absent);
        const sessionCapabilities = wireSavings && state.hostCapabilities.includes(CAPABILITY_SESSION_CAPABILITY);
        const omitCapabilities =
          sessionCapabilities &&
          !checksConnection &&
          !bodyTransferId &&
          state.capabilityListAcknowledged === capabilityListKey;
        const payload = yield* peerDecode(() =>
          encodeTeamProtocolV2Frame({
            version: 2,
            type: "request",
            requestId,
            operation: "http.request",
            payload: {
              method,
              path,
              body: payloadBody,
              ...(conditional?.held === undefined ? {} : { ifRevision: conditional.held.revision }),
              ...(bodyTransferId && upload ? { bodyTransferId, contentType: upload.mimeType } : {}),
              ...(omitCapabilities ? {} : capabilityLists),
              ...(options.clientKind ? { client: options.clientKind } : {}),
            },
          }),
        );
        const connection = state.connection;
        const sent = checksConnection && connection ? yield* sentOnPath(connection) : null;
        const arm: ProbeArm | null = sent && {
          at: Date.now(),
          rttMs: sent.rttMs,
          bytesSent: sent.bytesSent,
          bytesReceived: sent.bytesReceived,
          rpcBuffered: state.channels.rpc?.bufferedAmount ?? 0,
          probeBytes: new TextEncoder().encode(payload).byteLength,
          fresh: !state.answeredRequest,
          limitMs: timeoutMs,
        };
        const answer = Deferred.makeUnsafe<{ status: number; body: TeamProtocolV2Json }, RemotePeerError>();
        const response = yield* Effect.acquireUseRelease(
          Effect.sync(() => {
            const reject = (error: Error) => {
              const refused = error instanceof CapabilitiesRequiredError;
              if (omitCapabilities && refused) capabilitiesRequired = true;
              Deferred.doneUnsafe(answer, Effect.fail(peerError(refused ? error.refusal : error)));
            };
            const expire = () => {
              if (pendingRequests.get(requestId) !== pending) return;
              pendingRequests.delete(requestId);
              const error = new Error(sourceText("error.remote.desktopRequestTimeout"));
              reject(error);
              if (checksConnection) failPeer(state, error, actions);
              else probePath(state, "request timeout");
            };
            const samples: ProbeSample[] = [];
            const checkPath = () => {
              if (!connection || !arm) return expire();
              void runPeerEffect(sentOnPath(connection)).then((now) => {
                if (pendingRequests.get(requestId) !== pending) return;
                if (!now) return expire();
                const sample = { at: Date.now(), bytesSent: now.bytesSent, bytesReceived: now.bytesReceived };
                const verdict = judgePath(arm, samples, sample);
                samples.push(sample);
                if (verdict.kind === "pending") {
                  pending.timer = clientRuntime.setTimeout(checkPath, verdict.recheckAt - sample.at);
                  return;
                }
                const restartEnds = state.iceRestartAt === null ? 0 : state.iceRestartAt + ICE_RESTART_PROBE_MS;
                if (sample.at < restartEnds && !state.closed && peer === state) {
                  pending.timer = clientRuntime.setTimeout(
                    checkPath,
                    Math.min(PATH_CHECK_INTERVAL_MS, restartEnds - sample.at),
                  );
                  return;
                }
                diagnose(state, "path-check", verdict.reason);
                expire();
              }, expire);
            };
            const resolve = (value: { status: number; body: TeamProtocolV2Json }) =>
              Deferred.doneUnsafe(answer, Effect.succeed(value));
            const pending: PendingRequest = {
              method,
              path,
              resolve,
              reject,
              profile: startRemoteRequest(method, path, payload),
              conditional,
              timer: checksConnection
                ? clientRuntime.setTimeout(
                    checkPath,
                    Math.min(arm ? PATH_CHECK_INTERVAL_MS : unmeasuredProbeMs(!state.answeredRequest), timeoutMs),
                  )
                : startRemoteRequestDeadline(
                    timeoutMs,
                    () => state.lastAnswerAt,
                    () => state.lastProgressAt,
                    expire,
                    (timer) => {
                      pending.timer = timer;
                    },
                  ),
            };
            pendingRequests.set(requestId, pending);
            return pending;
          }),
          () =>
            Effect.forkIn(
              sendPayload(state, "rpc", payload).pipe(
                Effect.catch((error) =>
                  Effect.sync(() => {
                    const pending = pendingRequests.get(requestId);
                    if (pending) pending.reject(peerError(error));
                  }),
                ),
              ),
              workScope,
              { startImmediately: true },
            ).pipe(Effect.andThen(Deferred.await(answer))),
          (pending, exit) =>
            Effect.sync(() => {
              clientRuntime.clearTimeout(pending.timer);
              pendingRequests.delete(requestId);
              pending.profile?.end(exit);
            }),
        );
        delivery?.complete();
        if (sessionCapabilities && peer === state) state.capabilityListAcknowledged = capabilityListKey;
        if (!state.fullSnapshotRequested && baseCapabilities !== TEAM_BOOTSTRAP_CAPABILITIES) {
          state.fullSnapshotRequested = true;
          void runPeerEffect(sendEventControl(state, { type: "runtime-snapshot-request" })).catch(() => {
            state.fullSnapshotRequested = false;
          });
        }
        return response;
      }).pipe(
        Effect.ensuring(
          Effect.sync(() => {
            delivery?.stop();
            releaseDownload?.();
            stopDownloadWatch?.();
            if (protocolRead) Deferred.doneUnsafe(protocolRead, Effect.void);
          }),
        ),
        Effect.catchIf(
          () => capabilitiesRequired && peer === state,
          () => {
            state.capabilityListAcknowledged = null;
            return requestEffect(method, path, body, upload, onUploadProgress, timeoutMs, largeDownload, download);
          },
        ),
      );
    })();
  }

  function probePath(state: PeerState, reason: string): void {
    if (state.probingPath || state.closed || peer !== state || !isPeerOnline(state)) return;
    state.probingPath = true;
    state.inlineCompatibility = null;
    diagnose(state, "path-check", reason);
    void runPeerEffect(requestEffect("GET", TEAM_API_ROUTES.compatibility, null))
      .catch(() => undefined)
      .finally(() => {
        state.probingPath = false;
      });
  }

  function pathReading(connection: RTCPeerConnection) {
    return peerCall(() => connection.getStats()).pipe(
      Effect.map((stats): PathReading | null => {
        const pair = selectedPair(stats);
        if (!pair) return null;
        const local = readStats(stats, pair.localCandidateId);
        const remote = readStats(stats, pair.remoteCandidateId);
        const bytesReceived = Number(pair.bytesReceived) || 0;
        return {
          pairId: String(pair.id),
          received: bytesReceived + (Number(pair.responsesReceived) || 0),
          bytesReceived,
          relayed: local?.candidateType === "relay" || remote?.candidateType === "relay",
        };
      }),
      Effect.catch(() => Effect.succeed(null)),
    );
  }

  function canUpgradeRelay(state: PeerState): boolean {
    return (
      canSignal(state) &&
      !state.probingPath &&
      (state.iceRestartSentAt === null || Date.now() - state.iceRestartSentAt >= SIGNAL_RENEW_DELAY_MS) &&
      state.iceRestarts < HOST_ICE_RESTART_LIMIT - RESTARTS_KEPT_FOR_RECOVERY
    );
  }

  function watchPath(state: PeerState): void {
    if (!active || state.closed || peer !== state || state.pathWatchTimer !== null || !isPeerOnline(state)) return;
    state.pathWatchTimer = clientRuntime.setTimeout(() => {
      state.pathWatchTimer = null;
      const connection = state.connection;
      if (!active || state.closed || peer !== state || !connection || !isPeerOnline(state)) {
        state.pathWatch.reset();
        return;
      }
      void runPeerEffect(pathReading(connection))
        .then(
          (reading) => {
            if (!active || state.closed || peer !== state || state.connection !== connection) return;
            noteHostData(state, reading);
            const now = Date.now();
            const step = state.pathWatch.observe(reading, now);
            if (step.routeChanged) void runPeerEffect(reportRoute(state, connection)).catch(() => undefined);
            if (step.silent) probePath(state, "silent path");
            else if (step.upgradeDue && canUpgradeRelay(state)) {
              state.pathWatch.upgradeStarted(now);
              diagnose(state, "ice-recovery", "upgrade from relay");
              void runPeerEffect(restartIce(state)).catch(() => undefined);
            }
            watchPath(state);
          },
          () => watchPath(state),
        )
        .catch(() => watchPath(state));
    }, PATH_WATCH_INTERVAL_MS);
  }

  function noteHostData(state: PeerState, reading: PathReading | null): void {
    const before = state.receivedOnPath;
    if (
      reading &&
      before?.pairId === reading.pairId &&
      reading.bytesReceived - before.bytes >= TRANSPORT_PROGRESS_MIN_BYTES
    )
      state.lastProgressAt = performance.now();
    state.receivedOnPath = reading && { pairId: reading.pairId, bytes: reading.bytesReceived };
  }

  function stopPathWatch(state: PeerState): void {
    if (state.pathWatchTimer !== null) clientRuntime.clearTimeout(state.pathWatchTimer);
    state.pathWatchTimer = null;
    state.receivedOnPath = null;
    state.pathWatch.reset();
  }

  function trackUploadDelivery(state: PeerState, onProgress: (sent: number, total: number) => void) {
    let queued = 0;
    let total = 0;
    let timer: ClientTimer | null = null;
    const stop = () => {
      if (timer !== null) clientRuntime.clearInterval(timer);
      timer = null;
    };
    const report = () => {
      const buffered = state.channels.files?.bufferedAmount ?? 0;
      onProgress(Math.max(0, Math.min(total, queued - buffered)), total);
      if (buffered === 0 && queued >= total) stop();
    };
    return {
      queued(this: void, sent: number, size: number) {
        queued = sent;
        total = size;
        report();
        timer ??= clientRuntime.setInterval(report, 100);
      },
      complete() {
        stop();
        if (total > 0) onProgress(total, total);
      },
      stop,
    };
  }

  function sendEventAckEffect(state: PeerState) {
    return Effect.fn("RemotePeer.sendEventAck")(function* () {
      yield* sendPayload(
        state,
        "events",
        yield* peerDecode(() =>
          encodeTeamProtocolV2Frame({ version: 2, type: "event-ack", throughSequence: state.lastEventSequence }),
        ),
      );
    })();
  }

  function scheduleEventAck(state: PeerState): void {
    if (state.closed || state.eventAckTimer !== null) return;
    state.eventAckTimer = clientRuntime.setTimeout(() => {
      state.eventAckTimer = null;
      if (state.closed || peer !== state) return;
      void runPeerEffect(sendEventAckEffect(state)).catch(() => undefined);
    }, 16);
  }

  function sendEventControl(state: PeerState, control: TeamProtocolV1CurrentEventControl | WorkflowSpotControl) {
    return Effect.fn("RemotePeer.sendEventControl")(function* () {
      yield* sendPayload(
        state,
        "events",
        yield* peerDecode(() =>
          encodeTeamProtocolV2Frame({
            version: 2,
            type: "event-control",
            control: control.type === WORKFLOW_SPOT_CONTROL ? control : toWireTeamProtocolV1ClientEvent(control),
          }),
        ),
      );
    })();
  }

  function sendSyncControl(state: PeerState, control: SyncClientMessage) {
    return Effect.fn("RemotePeer.sendSyncControl")(function* () {
      yield* sendPayload(
        state,
        "events",
        yield* peerDecode(() => encodeTeamProtocolV2Frame({ version: 2, type: "event-control", control })),
      );
    })();
  }

  function sendPayload(state: PeerState, kind: ChannelKind, data: string | ArrayBuffer) {
    return Effect.fn("RemotePeer.sendPayload")(function* () {
      const deflate =
        wireSavings &&
        (kind === "rpc" || kind === "events") &&
        state.hostCapabilities.includes(FRAME_DEFLATE_CAPABILITY);
      const relay = state.relay;
      if (relay?.open) return yield* peerCall(() => relay.send(kind, data, deflate));
      const channel = state.channels[kind];
      if (channel?.readyState !== "open")
        return yield* new RemotePeerError({ message: sourceText("error.remote.channelNotOpen") });
      const maximumMessageSize = state.connection?.sctp?.maxMessageSize ?? Number.POSITIVE_INFINITY;
      for (const frame of yield* peerDecode(() =>
        encodeTeamWebRtcPayload(data, maximumMessageSize, undefined, { deflate }),
      )) {
        yield* waitForWritable(state, channel);
        yield* Effect.try({
          try: () => {
            if (frame instanceof ArrayBuffer) channel.send(frame);
            else channel.send(frame);
          },
          catch: (error) =>
            new RemotePeerError({
              message: error instanceof Error ? error.message : sourceText("error.remote.requestNotSent"),
            }),
        });
      }
    })();
  }

  function waitForWritable(state: PeerState, channel: RTCDataChannel) {
    return Effect.fn("RemotePeer.waitForWritable")(function* () {
      if (state.closed) return yield* new RemotePeerError({ message: sourceText("error.remote.serverDisconnected") });
      if (channel.bufferedAmount <= 4 * 1024 * 1024) return;
      return yield* Effect.callback<void, RemotePeerError>((resume) => {
        let lowestBuffered = channel.bufferedAmount;
        let timer: ClientTimer | undefined;
        const release = () => {
          clientRuntime.clearTimeout(timer);
          channel.removeEventListener("bufferedamountlow", onLow);
          state.abort.signal.removeEventListener("abort", onAbort);
        };
        const finish = (result: Effect.Effect<void, RemotePeerError>) => {
          release();
          resume(result);
        };
        const onLow = () => finish(Effect.void);
        const onAbort = () =>
          finish(Effect.fail(new RemotePeerError({ message: sourceText("error.remote.serverDisconnected") })));
        const checkDrain = () => {
          if (channel.bufferedAmount >= lowestBuffered) {
            finish(Effect.fail(new RemotePeerError({ message: sourceText("error.remote.channelBackpressure") })));
            return;
          }
          lowestBuffered = channel.bufferedAmount;
          timer = clientRuntime.setTimeout(checkDrain, CHANNEL_DRAIN_IDLE_MS);
        };
        state.abort.signal.addEventListener("abort", onAbort, { once: true });
        timer = clientRuntime.setTimeout(checkDrain, CHANNEL_DRAIN_IDLE_MS);
        channel.addEventListener("bufferedamountlow", onLow);
        if (channel.bufferedAmount <= channel.bufferedAmountLowThreshold) onLow();
        return Effect.sync(release);
      });
    })();
  }

  function restartIce(state: PeerState) {
    return Effect.fn("RemotePeer.restartIce")(function* () {
      const connection = state.connection;
      if (!connection || !state.connectionId || state.offerPending) return;
      if (state.iceRestarts >= HOST_ICE_RESTART_LIMIT) {
        failPeer(state, referenced(sourceText("error.remote.connectionDropped"), "webrtc/ice/restart_limit"), actions);
        return;
      }
      state.iceRestarts += 1;
      state.iceRestartSentAt = Date.now();
      state.iceRestartAt = state.iceRestartSentAt;
      const connectionId = state.connectionId;
      const startedAt = Date.now();
      state.localCandidates.clear();
      state.remoteCandidates.clear();
      state.pendingCandidates = [];
      state.offerSentAt = null;
      yield* peerDecode(() => connection.restartIce());
      const offer = yield* peerCall(() => connection.createOffer({ iceRestart: true }));
      yield* peerCall(() => connection.setLocalDescription(offer));
      if (state.closed || state.connection !== connection || state.connectionId !== connectionId) return;
      const sentAt = yield* peerDecode(() => sendOffer(state, connectionId, requiredSdp(offer), "ICE restart"));
      yield* notify(diagnosticCall(state, "offer-sent", `ICE restart, made in ${sentAt - startedAt} ms`));
    })();
  }

  function sendOffer(state: PeerState, connectionId: string, sdp: string, kind: NonNullable<PeerState["offerKind"]>) {
    sendSignal(state, { type: "offer", version: SIGNAL_PROTOCOL_VERSION, connectionId, channel: "team", sdp });
    state.offerSentAt = Date.now();
    state.offerKind = kind;
    if (state.pendingCandidates.length === 0) return state.offerSentAt;
    const included = new Set(sdpCandidateLines(sdp));
    for (const candidate of state.pendingCandidates.splice(0)) {
      if (!included.has(candidate.candidate)) sendCandidate(state, connectionId, candidate);
    }
    return state.offerSentAt;
  }

  function sendCandidate(state: PeerState, connectionId: string, candidate: RTCIceCandidate) {
    sendSignal(state, {
      type: "ice-candidate",
      version: SIGNAL_PROTOCOL_VERSION,
      connectionId,
      channel: "team",
      candidate: candidate.candidate,
      sdpMid: candidate.sdpMid || null,
      sdpMLineIndex: candidate.sdpMLineIndex,
    });
  }

  function canSignal(state: PeerState): boolean {
    return state.signalReady && state.socket?.readyState === WebSocket.OPEN;
  }

  function sendSignal(state: PeerState, message: SignalClientMessage): void {
    const socket = state.socket;
    if (!socket || !canSignal(state)) throw new Error(sourceText("error.remote.signalOffline"));
    socket.send(JSON.stringify(message));
  }

  function scheduleReconnect(state: PeerState, actions: ActionsRef): void {
    if (!active || state.reconnectTimer !== null) return;
    if (Date.now() < signalRetryAt && state.connectedTimer !== null) {
      clientRuntime.clearTimeout(state.connectedTimer);
      state.connectedTimer = null;
    }
    const rateLimitWait = signalRetryAt - Date.now();
    const delay =
      rateLimitWait > 0
        ? rateLimitWait
        : isPeerOnline(state) || canRecoverPeer(state) || state.waitingForHost
          ? signalRetryDelay(state.reconnectAttempt++)
          : jitterAroundMs(SIGNAL_RATE_LIMIT_MS);
    diagnose(state, "signal-retry", `in ${delay} ms`);
    state.reconnectTimer = clientRuntime.setTimeout(() => {
      state.reconnectTimer = null;
      reopenSignal(state, actions);
    }, delay);
  }

  function resumeTurnRefresh(state: PeerState): void {
    scheduleTurnRefresh(state, Math.max(0, state.turnRefreshDueAt - Date.now()));
  }

  function scheduleTurnRefresh(state: PeerState, delay = SIGNAL_TURN_REFRESH_INTERVAL_MS): void {
    if (!active || state.closed || peer !== state) return;
    state.turnRefreshDueAt = Date.now() + delay;
    armTurnRefresh(state, delay);
  }

  function requestTurnRefresh(state: PeerState): void {
    if (!canSignal(state)) return;
    try {
      sendSignal(state, { type: "turn-refresh", version: SIGNAL_PROTOCOL_VERSION, connectionId: null });
    } catch {
      return;
    }
  }

  function armTurnRefresh(state: PeerState, delay: number): void {
    if (!active || state.closed || peer !== state) return;
    if (state.turnRefreshTimer !== null) clientRuntime.clearTimeout(state.turnRefreshTimer);
    state.turnRefreshTimer = clientRuntime.setTimeout(() => {
      state.turnRefreshTimer = null;
      requestTurnRefresh(state);
      armTurnRefresh(state, SIGNAL_TURN_REFRESH_INTERVAL_MS);
    }, delay);
  }

  function failPeer(
    state: PeerState,
    error: unknown,
    actions: ActionsRef,
    code?: RemoteTeamConnectionUpdate["code"],
  ): void {
    if (state.closed || peer !== state) return;
    const failure = referenced(failureMessage(error), failureReference(error));
    diagnose(state, "failed", failureDetail(failure, code));
    rejectConnection(state, failure);
    void runPeerEffect(connectionOffline(state, failure, actions, code));
    void runPeerEffect(closePeer(actions.current.endSession, keepsSessionAfter(state, failure, code)));
  }

  function keepsSessionAfter(
    state: PeerState,
    failure: RemotePeerError,
    code?: RemoteTeamConnectionUpdate["code"],
  ): boolean {
    if (code !== undefined) return false;
    if (failure.reference !== TICKET_REFUSED_REFERENCE || sessionDroppedForRefusedTicket === state.hostId) return true;
    sessionDroppedForRefusedTicket = state.hostId;
    return false;
  }

  function failPeerEffect(
    state: PeerState,
    error: unknown,
    actions: ActionsRef,
    code?: RemoteTeamConnectionUpdate["code"],
  ) {
    return Effect.gen(function* () {
      if (state.closed || peer !== state) return;
      const failure = referenced(failureMessage(error), failureReference(error));
      yield* notify(diagnosticCall(state, "failed", failureDetail(failure, code)));
      rejectConnection(state, failure);
      yield* notify(connectionOffline(state, failure, actions, code));
      yield* Effect.forkIn(
        closePeer(actions.current.endSession, keepsSessionAfter(state, failure, code)).pipe(Effect.ignore),
        workScope,
        {
          startImmediately: true,
          uninterruptible: true,
        },
      );
    });
  }

  function failureDetail(failure: RemotePeerError, code?: RemoteTeamConnectionUpdate["code"]): string {
    const text = code ? `${code}: ${failure.message}` : failure.message;
    return failure.reference ? `${text} [${failure.reference}]` : text;
  }

  function failureMessage(error: unknown): string {
    return error instanceof Error ? error.message : sourceText("error.remote.webRtcConnectionFailed");
  }

  function hostOffersOnlyPrivateNetwork(state: PeerState): boolean {
    return onlyPrivateHostCandidates(state.remoteCandidates);
  }

  function privateNetworkFailure(): RemotePeerError {
    return referenced(sourceText("error.remote.hostPrivateNetwork"), "webrtc/ice/private_network");
  }

  function iceFailure(state: PeerState, connectionState: RTCPeerConnectionState | undefined): RemotePeerError {
    if (connectionState === "failed")
      return hostOffersOnlyPrivateNetwork(state)
        ? privateNetworkFailure()
        : referenced(sourceText("error.remote.iceFailed"), "webrtc/ice/failed");
    if (connectionState === "closed")
      return referenced(sourceText("error.remote.iceDisconnected"), "webrtc/ice/closed");
    return referenced(sourceText("error.remote.iceDisconnected"), "webrtc/ice/disconnected");
  }

  function connectTimeout(state: PeerState): RemotePeerError {
    const connection = state.offerPending ? null : state.connection;
    if (!connection && state.lastSignalClose !== null)
      return referenced(
        sourceText("error.remote.signalClosed"),
        referenceFrom("signal", "close", state.lastSignalClose),
      );
    const stage = state.relay?.open
      ? "auth"
      : !connection
        ? "signal"
        : connection.connectionState !== "connected"
          ? "ice"
          : !CHANNELS.every((kind) => state.channels[kind]?.readyState === "open")
            ? "channels"
            : "auth";
    if (stage === "ice" && hostOffersOnlyPrivateNetwork(state)) return privateNetworkFailure();
    const signalNeverOpened = stage === "signal" && state.socket?.readyState === WebSocket.CONNECTING;
    return referenced(
      sourceText(
        signalNeverOpened ? "error.remote.deviceConnectionServiceUnreachable" : "error.remote.desktopDidNotConnect",
      ),
      referenceFrom("timeout", "connect", stage),
    );
  }

  function connectionOffline(
    state: PeerState,
    failure: RemotePeerError,
    actions: ActionsRef,
    code?: RemoteTeamConnectionUpdate["code"],
  ) {
    const reference = failure.reference;
    return peerCall(() =>
      actions.current.onConnectionUpdate({
        hostId: state.hostId,
        state: "offline",
        message: failure.message,
        ...(code ? { code } : {}),
        ...(reference ? { reference } : {}),
      }),
    );
  }

  function rejectRequests(error: Error, readsOnly = false): void {
    for (const [id, pending] of pendingRequests) {
      if (readsOnly && pending.method !== "GET" && pending.method !== "HEAD") continue;
      pendingRequests.delete(id);
      clientRuntime.clearTimeout(pending.timer);
      pending.reject(error);
    }
  }

  function releaseRetainedSession(endSession: (sessionId: string) => Promise<void>, keepHostId?: string) {
    return Effect.fn("RemotePeer.releaseRetainedSession")(function* () {
      const retained = retainedSession;
      if (!retained || retained.hostId === keepHostId) return;
      retainedSession = null;
      yield* peerCall(() => endSession(retained.sessionId)).pipe(Effect.catch(() => Effect.void));
    })();
  }

  function closePeer(endSession: (sessionId: string) => Promise<void>, retainSession = false) {
    return Effect.fn("RemotePeer.closePeer")(function* () {
      files.cancel();
      downloads.clear();
      const state = peer;
      peer = null;
      generation += 1;
      if (!state) return;
      state.closed = true;
      lastTyping = null;
      typingInFlight = null;
      cancelRelay(state);
      Deferred.doneUnsafe(state.rtcStopped, Effect.void);
      state.abort.abort();
      if (state.reconnectTimer !== null) clientRuntime.clearTimeout(state.reconnectTimer);
      if (state.turnRefreshTimer !== null) clientRuntime.clearTimeout(state.turnRefreshTimer);
      if (state.connectedTimer !== null) clientRuntime.clearTimeout(state.connectedTimer);
      if (state.disconnectedTimer !== null) clientRuntime.clearTimeout(state.disconnectedTimer);
      if (state.iceRecoveryTimer !== null) clientRuntime.clearTimeout(state.iceRecoveryTimer);
      if (state.hostWaitTimer !== null) clientRuntime.clearTimeout(state.hostWaitTimer);
      if (state.hostWaitTicketTimer !== null) clientRuntime.clearTimeout(state.hostWaitTicketTimer);
      if (state.goAwayTimer !== null) clientRuntime.clearTimeout(state.goAwayTimer);
      if (state.eventAckTimer !== null) clientRuntime.clearTimeout(state.eventAckTimer);
      stopPathWatch(state);
      state.socket?.close();
      state.preparedSocket?.close();
      state.preparedSocket = null;
      state.connection?.close();
      for (const decoder of Object.values(state.decoders)) decoder?.reset();
      rejectRequests(new Error(sourceText("error.remote.serverDisconnected")));
      rejectConnection(state, new Error(sourceText("error.remote.serverDisconnected")));
      if (retainSession) {
        retainedSession = {
          hostId: state.hostId,
          sessionId: state.sessionId,
          hostCapabilities: state.hostCapabilities,
        };
        return;
      }
      const previous = closingSessions.get(state.hostId);
      const cleanup = Deferred.makeUnsafe<void>();
      closingSessions.set(state.hostId, cleanup);
      yield* Effect.gen(function* () {
        if (previous) yield* Deferred.await(previous);
        yield* peerCall(() => endSession(state.sessionId)).pipe(Effect.catch(() => Effect.void));
      }).pipe(
        Effect.onExit((exit) =>
          Deferred.done(cleanup, exit).pipe(
            Effect.tap(() =>
              Effect.sync(() => {
                if (closingSessions.get(state.hostId) === cleanup) closingSessions.delete(state.hostId);
              }),
            ),
          ),
        ),
      );
    })();
  }

  function armConnectedTimer(state: PeerState, actions: ActionsRef): void {
    if (!state.connected || state.connectedTimer !== null) return;
    state.connectedTimer = clientRuntime.setTimeout(() => {
      diagnose(state, "stalled", `connect deadline: ${connectionSnapshot(state)}`);
      if (gatheringFoundNothing(state)) diagnose(state, "ice-gathering-stalled");
      failPeer(state, connectTimeout(state), actions);
    }, 30_000);
  }

  function gatheringFoundNothing(state: PeerState): boolean {
    const connection = state.connection;
    return (
      connection !== null &&
      state.offerSentAt !== null &&
      connection.iceGatheringState === "gathering" &&
      state.localCandidates.size === 0
    );
  }

  function connectionSnapshot(state: PeerState): string {
    const connection = state.connection;
    const signal = `Signal ${state.socket ? (state.signalReady ? "ready" : "open, no ready") : "closed"}`;
    if (!connection) return `${signal}, no connection`;
    const open = CHANNELS.filter((kind) => state.channels[kind]?.readyState === "open").length;
    return [
      signal,
      `offer ${state.offerSentAt === null ? "not sent" : `sent ${Date.now() - state.offerSentAt} ms ago`}`,
      `signaling ${connection.signalingState}`,
      `ICE ${connection.iceConnectionState}`,
      `gathering ${connection.iceGatheringState}`,
      `local ${candidateSummary(state.localCandidates)}`,
      `remote ${candidateSummary(state.remoteCandidates)}`,
      `channels ${open}/${CHANNELS.length}`,
      `auth ${state.authenticated ? "done" : state.binding ? "started" : "not started"}`,
    ].join(", ");
  }

  function settleConnected(state: PeerState): void {
    if (state.connectedTimer !== null) clientRuntime.clearTimeout(state.connectedTimer);
    state.connectedTimer = null;
    if (state.connected) Deferred.doneUnsafe(state.connected, Effect.void);
    state.connected = null;
    watchPath(state);
  }

  function rejectConnection(state: PeerState, error: Error): void {
    if (state.connectedTimer !== null) clientRuntime.clearTimeout(state.connectedTimer);
    state.connectedTimer = null;
    if (state.connected) Deferred.doneUnsafe(state.connected, Effect.fail(peerError(error)));
    state.connected = null;
  }

  function channelLabel(kind: ChannelKind): string {
    if (kind === "desktop") return "openbot.remote-desktop.signal.v1";
    return TEAM_PROTOCOL_V2_CHANNELS[kind];
  }

  function channelKind(label: string): ChannelKind | null {
    if (label === TEAM_PROTOCOL_V2_CHANNELS.rpc) return "rpc";
    if (label === TEAM_PROTOCOL_V2_CHANNELS.events) return "events";
    if (label === TEAM_PROTOCOL_V2_CHANNELS.files) return "files";
    if (label === "openbot.remote-desktop.signal.v1") return "desktop";
    return null;
  }

  function descriptionFingerprint(description: RTCSessionDescription | null): string {
    const fingerprint = description?.sdp.match(/^a=fingerprint:sha-256\s+([^\r\n]+)$/imu)?.[1]?.trim();
    if (!fingerprint) throw new Error("The WebRTC channel binding is unavailable.");
    return fingerprint.toUpperCase();
  }

  function requiredSdp(description: RTCSessionDescriptionInit): string {
    if (!description.sdp) throw new Error("WebRTC did not create a session description.");
    return description.sdp;
  }

  function randomBase64Url(size: number): string {
    return bytesToBase64Url(crypto.getRandomValues(new Uint8Array(size)));
  }
}

function candidateType(candidate: string): string {
  const word = candidate.split(" ")[2]?.toLowerCase();
  const protocol = word === "udp" || word === "tcp" ? word : "unknown";
  const type = / typ (host|srflx|prflx|relay)\b/u.exec(candidate)?.[1] ?? "unknown";
  return `${type}/${protocol}`;
}

function sdpCandidateLines(sdp: string): string[] {
  return [...sdp.matchAll(/^a=(candidate:[^\r\n]+)$/gmu)].map((match) => match[1] ?? "");
}

function candidateSummary(candidates: Set<string>): string {
  const counts = candidateCounts(candidates);
  return counts === "none" ? counts : `${counts} (${candidateAddressCounts(candidateLineAddresses(candidates))})`;
}

function candidateCounts(candidates: Set<string>): string {
  const counts = new Map<string, number>();
  for (const line of candidates) {
    const type = candidateType(line);
    counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  return counts.size === 0 ? "none" : [...counts].map(([type, count]) => `${type}:${count}`).join(" ");
}

function signalErrorCode(data: string): string | null {
  try {
    const message = decodeSignalServerMessage(JSON.parse(data));
    return message?.type === "error" ? message.code : null;
  } catch {
    return null;
  }
}

function sendsBlockExtensions(state: PeerState): boolean {
  return (state.hostProtocol ?? 0) >= TEAM_PROTOCOL_V9;
}

function withWireAttachmentDimensions<T>(decoded: T, wire: unknown): T {
  addVoiceRecordings(decoded, wire);
  addAttachmentDimensions(decoded, wire);
  return decoded;
}

function withWireBlockExtensions<T>(state: PeerState, decoded: T, wire: unknown): T {
  if (sendsBlockExtensions(state)) {
    addUiBlockAutoAnswers(decoded, wire);
    addUiBlockVaultRequests(decoded, wire);
    addUiBlockLocationRequests(decoded, wire);
    addUiBlockHealthRequests(decoded, wire);
    addNearPayments(decoded, wire);
    addSkillSuggestionNames(decoded, wire);
    addPromptQuestionDetails(decoded, wire);
  }
  return withWireAttachmentDimensions(decoded, wire);
}

function withWireSideRouteExtensions<T>(state: PeerState, decoded: T, wire: unknown): T {
  if (sendsBlockExtensions(state)) addPromptQuestionDetails(decoded, wire);
  return withWireAttachmentDimensions(decoded, wire);
}

function takeEarlyEvent(state: PeerState): string | undefined {
  const data = state.earlyEvents?.shift();
  if (data !== undefined) state.earlyEventCharacters -= data.length;
  return data;
}

function holdEarlyEvent(state: PeerState, data: string): boolean {
  const early = state.earlyEvents;
  if (!early) return false;
  if (early.length >= EARLY_EVENT_FRAME_LIMIT || state.earlyEventCharacters + data.length > EARLY_EVENT_CHARACTER_LIMIT)
    return false;
  early.push(data);
  state.earlyEventCharacters += data.length;
  return true;
}
