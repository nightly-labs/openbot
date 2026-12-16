import { createHash, randomBytes, verify } from "node:crypto";
import { openAsBlob } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import {
  BROWSER_SECRET_RESPONSE_PATH,
  CHANNEL_PARALLEL_LIMIT_CAPABILITY,
  CHANNEL_TASK_RETRY_CAPABILITY,
} from "@openbot/contracts/ipc";
import { type McpLinkResult, parseMcpLinkRequest } from "@openbot/contracts/openbot-mcp";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { AGENT_BACKGROUND_WORK_CAPABILITY } from "@openbot/contracts/team-protocol/agent-background-work-v1";
import { AGENT_PENDING_RUNTIME_CAPABILITY } from "@openbot/contracts/team-protocol/agent-pending-runtime-v1";
import { AGENT_PLAN_STEPS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-plan-steps-v1";
import { AGENT_TASK_UI_BLOCKS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-task-ui-blocks-v1";
import {
  addAttachmentDimensions,
  TEAM_ATTACHMENT_DIMENSIONS_CAPABILITY,
  withAttachmentDimensions,
} from "@openbot/contracts/team-protocol/attachment-dimensions-v1";
import { browserViewStreamSessionId } from "@openbot/contracts/team-protocol/browser-view-v1";
import { TEAM_PROTOCOL_CAPABILITY_LIMITS } from "@openbot/contracts/team-protocol/capability-limits";
import {
  CAPABILITIES_REQUIRED_CODE,
  CAPABILITY_SESSION_CAPABILITY,
} from "@openbot/contracts/team-protocol/capability-session-v1";
import { CHANNEL_TASK_STARTS_CAPABILITY } from "@openbot/contracts/team-protocol/channel-task-starts-v1";
import { readTeamClientKind, TEAM_CLIENT_KIND_HEADER } from "@openbot/contracts/team-protocol/client-kind-v1";
import {
  CONDITIONAL_READ_CAPABILITY,
  CONDITIONAL_READ_NOT_MODIFIED,
  isConditionalReadRevision,
  isConditionalReadRoute,
} from "@openbot/contracts/team-protocol/conditional-read-v1";
import {
  AGENT_ERROR_LINK_CAPABILITY,
  AGENT_TURN_RETRY_CAPABILITY,
  BROWSER_SIGN_IN_CAPABILITY,
  BROWSER_VAULT_SKIP_CAPABILITY,
  CHANNEL_BROWSER_CAPABILITY,
  CHANNEL_ISOLATION_CAPABILITY,
  CHANNEL_PICTURE_CAPABILITY,
  CHANNEL_SEEN_SUBTASKS_CAPABILITY,
  CHANNEL_TASK_WAITS_CAPABILITY,
  CHANNEL_TASK_WAITS_V2_CAPABILITY,
  CONVERSATION_DELTA_ITEM_TYPE_CAPABILITY,
  encodeTeamCapabilitiesV10,
  expandTeamCapabilitiesV10,
  isAgentProfileRoute,
  REMOTE_AGENT_BRIDGE_CAPABILITY,
  supportsTeamSemanticTags,
  TEAM_AGENT_CREATE_MODEL_CAPABILITY,
  TEAM_CHANNEL_ATTENTION_CAPABILITY,
  TEAM_CONTEXT_USAGE_CAPABILITY,
  TEAM_CURRENT_CAPABILITIES,
  TEAM_HISTORY_EXTENT_CAPABILITY,
  TEAM_MEMORY_CHANGES_CAPABILITY,
  TEAM_PROMPT_MULTI_SELECT_CAPABILITY,
  TEAM_SUBAGENTS_CAPABILITY,
  TEAM_TURN_STARTED_AT_CAPABILITY,
  TEAM_UI_BLOCKS_CAPABILITY,
  TEAM_USAGE_GROUPS_CAPABILITY,
  TEAM_USAGE_READ_FAILED_CAPABILITY,
  TEAM_USAGE_READ_FAILED_REASON_CAPABILITY,
  TEAM_USAGE_TERTIARY_CAPABILITY,
  TEAM_VIDEO_GENERATION_CAPABILITY,
} from "@openbot/contracts/team-protocol/current";
import { toWireAgentKeysObjectForPath } from "@openbot/contracts/team-protocol/current-agent-keys";
import { FRAME_DEFLATE_CAPABILITY } from "@openbot/contracts/team-protocol/frame-deflate-v1";
import {
  INLINE_FILE_BODIES_CAPABILITY,
  INLINE_FILE_BODY_MAX_BYTES,
} from "@openbot/contracts/team-protocol/inline-file-bodies-v1";
import {
  LARGE_AGENT_LISTS_CAPABILITY,
  LARGE_AGENT_LISTS_CLOSE_REASON,
} from "@openbot/contracts/team-protocol/large-agent-lists-v1";
import { MCP_MANY_SERVERS_CAPABILITY } from "@openbot/contracts/team-protocol/mcp-many-servers-v1";
import {
  addNearPayments,
  TEAM_NEAR_PAYMENT_CAPABILITY,
  withNearPayments,
} from "@openbot/contracts/team-protocol/near-payment-v1";
import { OPENBOT_MCP_LINK_ROUTE } from "@openbot/contracts/team-protocol/openbot-mcp-v1";
import { optionalTeamEvent } from "@openbot/contracts/team-protocol/optional-events";
import {
  addPromptQuestionDetails,
  TEAM_PROMPT_DETAIL_CAPABILITY,
  withPromptQuestionDetails,
} from "@openbot/contracts/team-protocol/prompt-detail-v1";
import { PROVIDER_MANY_ACCOUNTS_CAPABILITY } from "@openbot/contracts/team-protocol/provider-many-accounts-v1";
import { PROVIDER_MANY_ACCOUNTS_V2_CAPABILITY } from "@openbot/contracts/team-protocol/provider-many-accounts-v2";
import { QUEUE_HOLD_CAPABILITY, QUEUE_HOLD_SIGN_IN_CAPABILITY } from "@openbot/contracts/team-protocol/queue-hold-v1";
import { QUEUE_WELCOME_CAPABILITY } from "@openbot/contracts/team-protocol/queue-welcome-v1";
import { ROUTINE_CARDS_CAPABILITY } from "@openbot/contracts/team-protocol/routine-cards-v1";
import { ROUTINE_RESULTS_WHATSAPP_CAPABILITY } from "@openbot/contracts/team-protocol/routine-results-whatsapp-v1";
import { teamSideRouteCodec } from "@openbot/contracts/team-protocol/side-routes";
import {
  addSkillSuggestionNames,
  SKILL_LEARNING_CAPABILITY,
  withSkillSuggestionNames,
} from "@openbot/contracts/team-protocol/skill-learning-v1";
import { STORAGE_WORKFLOW_FILES_CAPABILITY } from "@openbot/contracts/team-protocol/storage-workflow-files-v1";
import {
  decodeSyncServerMessage,
  isSyncClientMessage,
  type SyncClientMessage,
} from "@openbot/contracts/team-protocol/sync-v1";
import {
  addUiBlockAutoAnswers,
  TEAM_UI_BLOCK_AUTO_ANSWER_CAPABILITY,
  withUiBlockAutoAnswers,
} from "@openbot/contracts/team-protocol/ui-block-auto-answer-v1";
import {
  addUiBlockHealthRequests,
  TEAM_UI_BLOCK_HEALTH_CAPABILITY,
  withUiBlockHealthRequests,
} from "@openbot/contracts/team-protocol/ui-block-health-v1";
import {
  addUiBlockLocationRequests,
  TEAM_UI_BLOCK_LOCATION_CAPABILITY,
  withUiBlockLocationRequests,
} from "@openbot/contracts/team-protocol/ui-block-location-v1";
import {
  addUiBlockVaultRequests,
  TEAM_UI_BLOCK_VAULT_CAPABILITY,
  withUiBlockVaultRequests,
} from "@openbot/contracts/team-protocol/ui-block-vault-v1";
import { encodeTeamProtocolV1ClientEvent } from "@openbot/contracts/team-protocol/v1";
import {
  decodeTeamProtocolV2AuthFrame,
  decodeTeamProtocolV2EventFrame,
  decodeTeamProtocolV2RpcFrame,
  encodeTeamProtocolV2Frame,
  type TeamProtocolV2AuthFrame,
  type TeamProtocolV2Json,
  type TeamProtocolV2RpcFrame,
  teamProtocolV2AuthenticationTranscript,
} from "@openbot/contracts/team-protocol/v2";
import { createTeamProtocolV2Event } from "@openbot/contracts/team-protocol/v2-adapter";
import {
  createTeamProtocolV4Event,
  decodeTeamProtocolV4WebRtcHttpRequest,
  encodeTeamProtocolV4WebRtcHttpResponse,
} from "@openbot/contracts/team-protocol/v4-webrtc-adapter";
import { TEAM_LOCAL_PROVIDERS_CAPABILITY } from "@openbot/contracts/team-protocol/v5";
import {
  createTeamProtocolV5Event,
  decodeTeamProtocolV5WebRtcHttpRequest,
  encodeTeamProtocolV5WebRtcHttpResponse,
} from "@openbot/contracts/team-protocol/v5-webrtc-adapter";
import { TEAM_CURSOR_CLINE_CAPABILITY } from "@openbot/contracts/team-protocol/v6";
import {
  createTeamProtocolV6Event,
  decodeTeamProtocolV6WebRtcHttpRequest,
  encodeTeamProtocolV6WebRtcHttpResponse,
} from "@openbot/contracts/team-protocol/v6-webrtc-adapter";
import { TEAM_PI_MUSE_CAPABILITY } from "@openbot/contracts/team-protocol/v7";
import {
  createTeamProtocolV7Event,
  decodeTeamProtocolV7WebRtcHttpRequest,
  encodeTeamProtocolV7WebRtcHttpResponse,
} from "@openbot/contracts/team-protocol/v7-webrtc-adapter";
import { TEAM_OPEN_PROVIDERS_CAPABILITY } from "@openbot/contracts/team-protocol/v8";
import {
  createTeamProtocolV8Event,
  decodeTeamProtocolV8WebRtcHttpRequest,
  encodeTeamProtocolV8WebRtcHttpResponse,
} from "@openbot/contracts/team-protocol/v8-webrtc-adapter";
import {
  decodeTeamProtocolSupportV9,
  TEAM_LONG_CAPABILITY_LISTS_CAPABILITY,
} from "@openbot/contracts/team-protocol/v9";
import { decodeTeamProtocolV9WebRtcHttpRequest } from "@openbot/contracts/team-protocol/v9-webrtc-adapter";
import {
  decodeTeamProtocolSupportV10,
  readTeamCapabilitiesV10,
  TEAM_ABSENT_CAPABILITIES_HEADER,
  TEAM_CAPABILITY_BASELINE_CAPABILITY,
  TEAM_PROTOCOL_V10,
  TEAM_PROTOCOL_V10_ABSENT_LIMIT,
} from "@openbot/contracts/team-protocol/v10";
import { decodeTeamProtocolV10WebRtcHttpRequest } from "@openbot/contracts/team-protocol/v10-webrtc-adapter";
import {
  addVoiceRecordings,
  VOICE_MESSAGE_AUDIO_CAPABILITY,
  withVoiceRecordings,
} from "@openbot/contracts/team-protocol/voice-message-audio-v1";
import {
  FILE_REQUEST_ID_CAPABILITY,
  type TeamProtocolV2CompatibilityRequest,
  type TeamProtocolV2InlineCompatibility,
} from "@openbot/contracts/team-protocol/webrtc-framing";
import { WORKFLOW_SPOT_CONTROL } from "@openbot/contracts/team-protocol/workflow-presence-v1";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Cause, Context, Deferred, Effect, Exit, Fiber, Layer, ManagedRuntime } from "effect";
import type * as Ws from "ws";
import { reportOriginalFailure } from "../backend/effect-boundary";
import type { VerifiedRemoteSessionTicket } from "./central-auth-manager";
import { contentDispositionFileName } from "./content-disposition";
import {
  decodeRemoteDesktopSignalBinary,
  decodeRemoteDesktopSignalControl,
  encodeRemoteDesktopSignalBinary,
  encodeRemoteDesktopSignalControl,
} from "./remote-desktop-signal";
import { RemoteWorkflowError, remoteCall, remoteDecode } from "./remote-service-effects";
import { conditionalReadRevision } from "./team-api/conditional-read";
import type { TeamStore } from "./team-store";
import type { TeamWebRtcBridge } from "./team-webrtc-bridge";
import { type ReceivedWebRtcFile, TeamFileTooLargeError, TeamWebRtcFileTransfer } from "./team-webrtc-file-transfer";
import { rawDataBytes, sendableCloseCode } from "./ws-raw-data";

const requireModule = createRequire(import.meta.url);
const webSockets: typeof Ws = requireModule(join(dirname(requireModule.resolve("ws/package.json")), "index.js"));
const logger = createOpenBotLogger("team-webrtc-host-peer");
const MAXIMUM_BUFFERED_EVENTS = 2_000;
const MAXIMUM_PENDING_SYNC_CONTROLS = 256;
const INLINE_COMPATIBILITY_REQUEST_ID = "auth-compatibility";
const MAXIMUM_BUFFERED_EVENT_CHARACTERS = 32 * 1024 * 1024;
const MAXIMUM_KEPT_RESPONSES = 1_000;
const INLINE_FILE_BODY_PEER_BUDGET_BYTES = 256 * 1024;
const MAXIMUM_KEPT_RESPONSE_CHARACTERS = 4 * 1024 * 1024;
const MAXIMUM_DESKTOP_STREAMS = 6;
const LATEST_STATE_EVENTS: ReadonlyMap<string, string> = new Map([
  ["agents-changed", "agents-changed"],
  ["bots-changed", "agents-changed"],
  ["browser-changed", "browser-changed"],
  ["browser-control-changed", "browser-control-changed"],
]);

interface QueuedEvent {
  readonly frame: string;
  readonly sequence: number;
  readonly latestState: string | null;
}

function latestStateOf(event: unknown): string | null {
  if (!isDynamicRecord(event) || !isString(event.type)) return null;
  if (event.type === "runtime-snapshot")
    return isDynamicRecord(event.snapshot) && event.snapshot.attentionComplete === true ? event.type : null;
  return LATEST_STATE_EVENTS.get(event.type) ?? null;
}

function withEventSequence(frame: string, sequence: number): string {
  const value = JSON.parse(frame);
  return isDynamicRecord(value) ? JSON.stringify({ ...value, sequence }) : frame;
}

export interface TeamWebRtcHostPeerOptions {
  bridge: TeamWebRtcBridge;
  store: TeamStore;
  appVersion: string;
  transferDirectory: string;
  closeSession?: (sessionId: string) => Effect.Effect<void, RemoteWorkflowError>;
  pathChanged?: (sessionId: string, lost: boolean) => void;
  memberConnected?: (membershipId: string, role: MemberRole) => void;
  peerMemberChanged?: (peerId: string, membershipId: string | null) => void;
  verifyClientTicket?:
    | ((ticket: string) => Effect.Effect<VerifiedRemoteSessionTicket, RemoteWorkflowError>)
    | undefined;
  link?: TeamHostLink | undefined;
}

export interface TeamHostLink {
  allowed: (peerHostId: string) => Effect.Effect<boolean>;
  handle: (peerHostId: string, body: string) => Effect.Effect<McpLinkResult, unknown>;
}

type MemberRole = "owner" | "admin" | "member";

export interface IncomingConnection {
  hostId: string;
  connectionId: string;
  sessionId: string;
  userId: string;
  membershipId: string;
  role: MemberRole | "peer";
  sessionExpiresAt: number;
}

class HostPeerTransport extends Context.Service<
  HostPeerTransport,
  {
    send(...args: Parameters<TeamWebRtcBridge["send"]>): Effect.Effect<void, RemoteWorkflowError>;
    fetch(input: URL, init: RequestInit): Effect.Effect<Response, RemoteWorkflowError>;
  }
>()("openbot/main/HostPeerTransport") {}

export class TeamWebRtcHostPeer {
  readonly #bridge: TeamWebRtcBridge;
  readonly #runtime: ManagedRuntime.ManagedRuntime<HostPeerTransport, never>;
  readonly #operations = new Set<Fiber.Fiber<void, RemoteWorkflowError>>();
  readonly #closingSessions = new Set<Fiber.Fiber<void>>();
  #disposal: Fiber.Fiber<void> | null = null;
  readonly #store: TeamStore;
  readonly #appVersion: string;
  readonly #files: TeamWebRtcFileTransfer;
  readonly #closeSession: (sessionId: string) => Effect.Effect<void, RemoteWorkflowError>;
  readonly #pathChanged: (sessionId: string, lost: boolean) => void;
  readonly #memberConnected: (membershipId: string, role: MemberRole) => void;
  readonly #peerMemberChanged: (peerId: string, membershipId: string | null) => void;
  #sessionMembershipId: string | null = null;
  readonly #verifyClientTicket:
    | ((ticket: string) => Effect.Effect<VerifiedRemoteSessionTicket, RemoteWorkflowError>)
    | null;
  readonly #responses = new Map<string, string>();
  #responseCharacters = 0;
  readonly #responsesInFlight = new Map<string, Fiber.Fiber<string, RemoteWorkflowError>>();
  readonly #inlineBodies = new Map<string, number>();
  #inlineBodyBytes = 0;
  readonly #events: QueuedEvent[] = [];
  #eventCharacters = 0;
  #peerCapabilities = new Set<string>();
  #peerId: string | null = null;
  readonly #hostId: string;
  #localApiPort: number | null = null;
  #localSessionToken: string | null = null;
  #linkHostId: string | null = null;
  readonly #link: TeamHostLink | null;
  #localSessionId: string | null = null;
  #eventsSocket: Ws.WebSocket | null = null;
  #eventsReconnectTimer: ReturnType<typeof setTimeout> | null = null;
  #eventsReconnectAttempts = 0;
  #nextEventSequence = 1;
  #eventResetPending = false;
  #pendingSyncControls: string[] = [];
  #eventSender: string | null = null;
  readonly #desktopSockets = new Map<string, Ws.WebSocket>();
  #sessionExpirationTimer: ReturnType<typeof setTimeout> | null = null;
  #sessionPreparation: Deferred.Deferred<void, RemoteWorkflowError> | null = null;
  #pendingConnection: IncomingConnection | null = null;
  #earlyAuthentication: Extract<TeamProtocolV2AuthFrame, { type: "auth-init" }> | null = null;
  #peerBinding: { localFingerprint: string; remoteFingerprint: string } | null = null;
  #sessionBinding: { localFingerprint: string; remoteFingerprint: string } | null = null;
  #authenticationCompletion: {
    claims: VerifiedRemoteSessionTicket;
    clientNonce: string;
    hostNonce: string;
  } | null = null;

  constructor(options: TeamWebRtcHostPeerOptions, input: { peerId: string; hostId: string; localApiPort: number }) {
    this.#peerId = input.peerId;
    this.#hostId = input.hostId;
    this.#localApiPort = input.localApiPort;
    this.#bridge = options.bridge;
    this.#runtime = ManagedRuntime.make(
      Layer.succeed(
        HostPeerTransport,
        HostPeerTransport.of({
          send: (peerId, channel, data) =>
            options.bridge.send(
              peerId,
              channel,
              data,
              (channel === "rpc" || channel === "events") && this.#peerCapabilities.has(FRAME_DEFLATE_CAPABILITY),
            ),
          fetch: (input, init) =>
            Effect.tryPromise({
              try: (signal) => fetch(input, { ...init, signal }),
              catch: (cause) => new RemoteWorkflowError({ cause }),
            }),
        }),
      ),
    );
    this.#store = options.store;
    this.#appVersion = options.appVersion;
    this.#files = new TeamWebRtcFileTransfer(
      options.bridge,
      join(options.transferDirectory, createHash("sha256").update(input.peerId).digest("hex")),
      undefined,
      (peerId) => peerId === this.#peerId && this.#localSessionToken !== null,
    );
    this.#closeSession = options.closeSession ?? (() => Effect.void);
    this.#pathChanged = options.pathChanged ?? (() => undefined);
    this.#memberConnected = options.memberConnected ?? (() => undefined);
    this.#peerMemberChanged = options.peerMemberChanged ?? (() => undefined);
    this.#verifyClientTicket = options.verifyClientTicket ?? null;
    this.#link = options.link ?? null;
    this.#bridge.on("connected", this.#onConnected);
    this.#bridge.on("data", this.#onData);
    this.#bridge.on("disconnected", this.#onDisconnected);
    this.#bridge.on("pathLost", this.#onPathLost);
    this.#bridge.on("pathRestored", this.#onPathRestored);
  }

  readonly revokeSession = Effect.fn("TeamHostPeer.revokeSession")(function* (
    this: TeamWebRtcHostPeer,
    sessionId: string,
  ) {
    if (sessionId !== this.#localSessionId && sessionId !== this.#pendingConnection?.sessionId) return;
    const peerId = this.#peerId;
    yield* this.#beginDisposal();
    if (peerId) yield* this.#bridge.disconnectPeer(peerId).pipe(Effect.catch(() => Effect.void));
  }).bind(this);

  #setPeerAuthenticated(peerId: string, authenticated: boolean): void {
    this.#files.setPeerAuthenticated(peerId, authenticated);
    this.#peerMemberChanged(peerId, authenticated ? this.#sessionMembershipId : null);
  }

  hasActiveTransfers(): boolean {
    return this.#files.hasActiveTransfers();
  }

  #dispatch(operation: Effect.Effect<void, RemoteWorkflowError, HostPeerTransport>): void {
    const fiber = this.#runtime.runFork(operation);
    this.#operations.add(fiber);
    fiber.addObserver(() => this.#operations.delete(fiber));
  }

  readonly dispose = Effect.fn("TeamHostPeer.dispose")(function* (this: TeamWebRtcHostPeer) {
    const fiber = yield* this.#beginDisposal();
    yield* Fiber.join(fiber);
  }, Effect.uninterruptible).bind(this);

  readonly #beginDisposal = Effect.fn("TeamHostPeer.beginDisposal")(function* (this: TeamWebRtcHostPeer) {
    if (this.#disposal) return this.#disposal;
    this.#bridge.off("connected", this.#onConnected);
    this.#bridge.off("data", this.#onData);
    this.#bridge.off("disconnected", this.#onDisconnected);
    this.#bridge.off("pathLost", this.#onPathLost);
    this.#bridge.off("pathRestored", this.#onPathRestored);
    yield* this.#closeLocalSession(false);
    this.#forgetResponses();
    this.#peerId = null;
    this.#pendingConnection = null;
    this.#earlyAuthentication = null;
    this.#peerBinding = null;
    const disposal = yield* Effect.forkDetach(
      Effect.gen({ self: this }, function* () {
        yield* this.#files.stop().pipe(Effect.catch(() => Effect.void));
        yield* Fiber.awaitAll([...this.#operations, ...this.#closingSessions]);
        yield* this.#runtime.disposeEffect;
      }),
      { startImmediately: false },
    );
    this.#disposal = disposal;
    return disposal;
  }, Effect.uninterruptible);

  readonly incoming = Effect.fn("TeamHostPeer.incoming")(function* (
    this: TeamWebRtcHostPeer,
    connection: IncomingConnection,
  ) {
    if (!this.#peerId || connection.hostId !== this.#hostId) return;
    if (connection.sessionId === this.#localSessionId && this.#localSessionToken) {
      this.#pendingConnection = connection;
      return;
    }
    yield* this.#closeLocalSession();
    this.#pendingConnection = connection;
  }).bind(this);

  readonly #onConnected = (peerId: string, binding?: { localFingerprint: string; remoteFingerprint: string }): void => {
    if (peerId !== this.#peerId) return;
    this.#peerBinding = binding ?? null;
    this.#resumeBoundSession(peerId, binding);
    const early = this.#earlyAuthentication;
    this.#earlyAuthentication = null;
    if (early) this.#beginAuthentication(peerId, early);
  };

  #resumeBoundSession(peerId: string, binding?: { localFingerprint: string; remoteFingerprint: string }): void {
    if (
      !this.#pendingConnection ||
      this.#pendingConnection.sessionId !== this.#localSessionId ||
      !this.#localSessionToken
    )
      return;
    if (
      this.#sessionBinding &&
      binding &&
      this.#sessionBinding.localFingerprint === binding.localFingerprint &&
      this.#sessionBinding.remoteFingerprint === binding.remoteFingerprint
    ) {
      this.#pendingConnection = null;
      this.#setPeerAuthenticated(peerId, true);
      return;
    }
    this.#dispatch(this.#closeLocalSession(false));
  }

  readonly #openIncomingSession = Effect.fn("TeamHostPeer.openIncomingSession")(function* (
    this: TeamWebRtcHostPeer,
    peerId: string,
    connection: Omit<IncomingConnection, "connectionId"> & { peerHostId?: string },
  ): Effect.fn.Return<void, RemoteWorkflowError, HostPeerTransport> {
    if (peerId !== this.#peerId) return;
    if (connection.sessionId === this.#localSessionId && this.#localSessionToken) return;
    this.#events.splice(0);
    this.#eventCharacters = 0;
    this.#forgetResponses();
    this.#nextEventSequence = 1;
    this.#eventResetPending = false;
    this.#pendingSyncControls = [];
    const expiresAt = connection.sessionExpiresAt * 1_000;
    if (expiresAt <= Date.now()) return;
    const { role } = connection;
    if (role === "peer") {
      if (!connection.peerHostId) return;
      this.#linkHostId = connection.peerHostId;
      this.#localSessionId = connection.sessionId;
      this.#scheduleSessionExpiration(expiresAt);
      return;
    }
    const session = yield* remoteDecode(() => this.#store.openRemoteSession({ ...connection, role, expiresAt }));
    this.#localSessionToken = session.sessionToken;
    this.#localSessionId = connection.sessionId;
    this.#sessionMembershipId = connection.membershipId;
    this.#scheduleSessionExpiration(expiresAt);
    this.#memberConnected(connection.membershipId, role);
  });

  #scheduleSessionExpiration(expiresAt: number): void {
    const remaining = expiresAt - Date.now();
    if (remaining <= 0) {
      this.#dispatch(this.#closeLocalSession());
      return;
    }
    this.#sessionExpirationTimer = setTimeout(
      () => this.#scheduleSessionExpiration(expiresAt),
      Math.min(remaining, 2_147_483_647),
    );
    this.#sessionExpirationTimer.unref?.();
  }

  readonly #onData = (
    peerId: string,
    channel: "rpc" | "events" | "files" | "desktop",
    data: string | ArrayBuffer,
  ): void => {
    if (peerId !== this.#peerId) return;
    const authFrame = channel === "rpc" && isString(data) ? authenticationFrame(data) : null;
    if (authFrame?.type === "auth-init") {
      if (this.#pendingConnection && !this.#peerBinding) this.#earlyAuthentication = authFrame;
      else this.#beginAuthentication(peerId, authFrame);
      return;
    }
    if (authFrame?.type === "auth-complete") {
      this.#dispatch(
        this.#completeAuthentication(peerId, authFrame).pipe(
          Effect.catchCause((cause) =>
            this.#closeAfterFailure(
              peerId,
              cause,
              (reason) => `A remote client did not pass the ${authFrame.type} sign-in step (${reason}).`,
            ),
          ),
        ),
      );
      return;
    }
    if (this.#linkHostId) {
      if (channel !== "rpc") return;
      if (!isString(data)) {
        this.#dispatch(this.#failProtocol(peerId));
        return;
      }
      this.#dispatch(this.#handleRpc(data).pipe(Effect.catchCause((cause) => this.#failFrame(peerId, channel, cause))));
      return;
    }
    if (!this.#localSessionToken) {
      this.#dispatch(this.#failProtocol(peerId));
      return;
    }
    if (channel === "desktop") {
      this.#dispatch(
        this.#handleDesktopSignal(data).pipe(Effect.catchCause(() => Effect.sync(() => this.#closeDesktopSockets()))),
      );
      return;
    }
    if (!isString(data)) {
      if (channel === "rpc" || channel === "events") this.#dispatch(this.#failProtocol(peerId));
      return;
    }
    if (channel === "rpc")
      this.#dispatch(this.#handleRpc(data).pipe(Effect.catchCause((cause) => this.#failFrame(peerId, channel, cause))));
    else if (channel === "events")
      this.#dispatch(
        this.#handleEventControl(data).pipe(Effect.catchCause((cause) => this.#failFrame(peerId, channel, cause))),
      );
  };

  #beginAuthentication(peerId: string, frame: Extract<TeamProtocolV2AuthFrame, { type: "auth-init" }>): void {
    this.#dispatch(
      this.#handleAuthentication(peerId, frame).pipe(
        Effect.catchCause((cause) =>
          this.#closeAfterFailure(
            peerId,
            cause,
            (reason) => `A remote client did not pass the ${frame.type} sign-in step (${reason}).`,
          ),
        ),
      ),
    );
  }

  #failFrame(peerId: string, channel: "rpc" | "events", cause: Cause.Cause<RemoteWorkflowError>) {
    return this.#closeAfterFailure(
      peerId,
      cause,
      (reason) => `A remote client frame on the ${channel} channel failed (${reason}).`,
    );
  }

  readonly #onDisconnected = (peerId: string): void => {
    if (peerId === this.#peerId) {
      this.#setPeerAuthenticated(peerId, false);
      this.#sessionPreparation = null;
      this.#pendingConnection = null;
      this.#earlyAuthentication = null;
      this.#peerBinding = null;
      this.#peerCapabilities.clear();
      this.#authenticationCompletion = null;
      this.#dispatch(this.#closeLocalSession(false));
    }
  };

  readonly #onPathLost = (peerId: string): void => {
    if (peerId === this.#peerId && this.#localSessionId) this.#pathChanged(this.#localSessionId, true);
  };

  readonly #onPathRestored = (peerId: string): void => {
    if (peerId === this.#peerId && this.#localSessionId) this.#pathChanged(this.#localSessionId, false);
  };

  readonly #handleAuthentication = Effect.fn("TeamHostPeer.handleAuthentication")(function* (
    this: TeamWebRtcHostPeer,
    peerId: string,
    frame: Extract<TeamProtocolV2AuthFrame, { type: "auth-init" }>,
  ): Effect.fn.Return<void, RemoteWorkflowError, HostPeerTransport> {
    const pending = this.#pendingConnection;
    const binding = this.#peerBinding;
    const verifyClientTicket = this.#verifyClientTicket;
    if (!pending || !binding || !verifyClientTicket || this.#authenticationCompletion || this.#sessionPreparation) {
      return yield* new RemoteWorkflowError({ cause: new Error("Remote authentication is not ready.") });
    }
    const claims = yield* verifyClientTicket(frame.ticket);
    if (this.#peerId !== peerId || this.#pendingConnection !== pending || this.#peerBinding !== binding) {
      return yield* new RemoteWorkflowError({ cause: new Error("Remote authentication was cancelled.") });
    }
    if (
      claims.hostId !== this.#hostId ||
      claims.sessionId !== pending.sessionId ||
      claims.userId !== pending.userId ||
      claims.membershipId !== pending.membershipId ||
      claims.role !== pending.role ||
      claims.clientPublicKey !== frame.clientPublicKey ||
      claims.sessionExpiresAt !== pending.sessionExpiresAt
    ) {
      return yield* new RemoteWorkflowError({
        cause: new Error("The client ticket does not match the Signal connection."),
      });
    }
    if (claims.role === "peer") {
      const link = this.#link;
      const peerHostId = claims.peerHostId;
      if (!link || !peerHostId || peerHostId === this.#hostId || !(yield* link.allowed(peerHostId)))
        return yield* new RemoteWorkflowError({ cause: new Error("This server is not linked with the other server.") });
    }
    const transcript = teamProtocolV2AuthenticationTranscript({
      hostId: this.#hostId,
      sessionId: claims.sessionId,
      ticket: frame.ticket,
      clientPublicKey: frame.clientPublicKey,
      clientNonce: frame.clientNonce,
      clientFingerprint: binding.remoteFingerprint,
      hostFingerprint: binding.localFingerprint,
    });
    if (
      !(yield* remoteDecode(() =>
        verify(null, Buffer.from(transcript), frame.clientPublicKey, Buffer.from(frame.signature, "base64url")),
      ))
    ) {
      return yield* new RemoteWorkflowError({ cause: new Error("The client proof of possession is invalid.") });
    }
    const hostNonce = randomBytes(32).toString("base64url");
    const responseTranscript = teamProtocolV2AuthenticationTranscript({
      hostId: this.#hostId,
      sessionId: claims.sessionId,
      ticket: frame.ticket,
      clientPublicKey: frame.clientPublicKey,
      clientNonce: frame.clientNonce,
      hostNonce,
      clientFingerprint: binding.remoteFingerprint,
      hostFingerprint: binding.localFingerprint,
    });
    this.#authenticationCompletion = { claims, clientNonce: frame.clientNonce, hostNonce };
    yield* HostPeerTransport.use((transport) =>
      transport.send(
        peerId,
        "rpc",
        encodeTeamProtocolV2Frame({
          version: 2,
          type: "auth-ready",
          clientNonce: frame.clientNonce,
          hostNonce,
          signature: this.#store.signRemoteAuthentication(responseTranscript),
        }),
      ),
    );
  });

  readonly #completeAuthentication = Effect.fn("TeamHostPeer.completeAuthentication")(function* (
    this: TeamWebRtcHostPeer,
    peerId: string,
    frame: Extract<TeamProtocolV2AuthFrame, { type: "auth-complete" }>,
  ): Effect.fn.Return<void, RemoteWorkflowError, HostPeerTransport> {
    const completion = this.#authenticationCompletion;
    if (
      !completion ||
      frame.clientNonce !== completion.clientNonce ||
      frame.hostNonce !== completion.hostNonce ||
      this.#sessionPreparation
    ) {
      return yield* new RemoteWorkflowError({ cause: new Error("The authentication completion is invalid.") });
    }
    this.#authenticationCompletion = null;
    const preparation = Deferred.makeUnsafe<void, RemoteWorkflowError>();
    this.#sessionPreparation = preparation;
    yield* this.#openIncomingSession(peerId, completion.claims).pipe(
      Effect.onExit((exit) => Effect.sync(() => Deferred.doneUnsafe(preparation, exit))),
    );
    this.#sessionPreparation = null;
    if (!this.#localSessionToken && !this.#linkHostId)
      return yield* new RemoteWorkflowError({ cause: new Error("The remote session did not open.") });
    if (!this.#peerBinding)
      return yield* new RemoteWorkflowError({ cause: new Error("The WebRTC fingerprint binding is unavailable.") });
    this.#sessionBinding = { ...this.#peerBinding };
    this.#setPeerAuthenticated(peerId, true);
    const compatibility = frame.compatibilityRequest
      ? yield* this.#inlineCompatibility(frame.compatibilityRequest)
      : undefined;
    const initialSyncAccepted =
      !this.#linkHostId &&
      compatibility?.status === 200 &&
      frame.sync !== undefined &&
      this.#acceptInitialSync(frame.sync);
    yield* HostPeerTransport.use((transport) =>
      transport.send(
        peerId,
        "rpc",
        encodeTeamProtocolV2Frame({
          version: 2,
          type: "auth-confirmed",
          clientNonce: frame.clientNonce,
          hostNonce: frame.hostNonce,
          ...(compatibility ? { compatibility } : {}),
          ...(initialSyncAccepted ? { initialSyncAccepted: true } : {}),
        }),
      ),
    );
    this.#pendingConnection = null;
  });

  readonly #inlineCompatibility = Effect.fn("TeamHostPeer.inlineCompatibility")(function* (
    this: TeamWebRtcHostPeer,
    request: TeamProtocolV2CompatibilityRequest,
  ): Effect.fn.Return<TeamProtocolV2InlineCompatibility | undefined, never, HostPeerTransport> {
    const payload: TeamProtocolV2Json = {
      method: "GET",
      path: TEAM_API_ROUTES.compatibility,
      body: null,
      capabilities: request.capabilities,
      ...(request.absent ? { absent: request.absent } : {}),
      ...(request.client ? { client: request.client } : {}),
    };
    if (!isHttpRequest(payload)) return undefined;
    const result = yield* this.#dispatchHttpEffect(payload, INLINE_COMPATIBILITY_REQUEST_ID).pipe(
      Effect.catch(() => Effect.succeed(null)),
    );
    if (result === null || typeof result !== "object" || Array.isArray(result)) return undefined;
    const { status, body } = result;
    if (typeof status !== "number" || body === undefined) return undefined;
    return { status, body };
  });

  #acceptInitialSync(sync: readonly SyncClientMessage[]): boolean {
    if (!this.#localSessionToken) return false;
    if (!this.#eventsSocket) this.#connectLocalEvents(this.#localSessionToken);
    const socket = this.#eventsSocket;
    if (!socket) return false;
    const controls = sync.map((message) => JSON.stringify(message));
    if (socket.readyState === webSockets.WebSocket.OPEN) {
      for (const control of controls) socket.send(control);
      return true;
    }
    if (this.#pendingSyncControls.length + controls.length > MAXIMUM_PENDING_SYNC_CONTROLS) return false;
    this.#pendingSyncControls.push(...controls);
    return true;
  }

  readonly #handleRpc = Effect.fn("TeamHostPeer.handleRpc")(function* (
    this: TeamWebRtcHostPeer,
    data: string,
  ): Effect.fn.Return<void, RemoteWorkflowError, HostPeerTransport> {
    if (this.#sessionPreparation) yield* Deferred.await(this.#sessionPreparation);
    const peerId = this.#peerId;
    if (!peerId) return;
    const request = yield* remoteDecode(() => {
      try {
        const decoded = decodeTeamProtocolV2RpcFrame(data);
        if (decoded.type !== "request") throw new Error("The RPC frame is not a request.");
        return decoded;
      } catch (cause) {
        throw new Error("The client sent an invalid RPC frame.", { cause });
      }
    });
    const cached = this.#responses.get(request.requestId);
    if (cached) {
      yield* HostPeerTransport.use((transport) => transport.send(peerId, "rpc", cached));
      return;
    }
    const sessionId = this.#localSessionId;
    const inFlightKey = `${sessionId}\0${request.requestId}`;
    let responseOperation = this.#responsesInFlight.get(inFlightKey);
    if (!responseOperation) {
      responseOperation = yield* Effect.forkIn(
        this.#createRpcResponse(request).pipe(
          Effect.map(encodeRpcResponse),
          Effect.tap((response) =>
            Effect.sync(() => {
              if (this.#localSessionId === sessionId && !isReadRequest(request))
                this.#keepResponse(request.requestId, response);
            }),
          ),
        ),
        this.#runtime.scope,
        { startImmediately: false },
      );
      this.#responsesInFlight.set(inFlightKey, responseOperation);
      const pending = responseOperation;
      pending.addObserver(() => {
        if (this.#responsesInFlight.get(inFlightKey) === pending) this.#responsesInFlight.delete(inFlightKey);
      });
    }
    yield* Effect.gen({ self: this }, function* () {
      const response = yield* Fiber.join(responseOperation);
      if (this.#peerId !== peerId || this.#localSessionId !== sessionId) return;
      yield* HostPeerTransport.use((transport) => transport.send(peerId, "rpc", response));
    }).pipe(Effect.ensuring(Effect.sync(() => this.#releaseInlineBody(request.requestId))));
  });

  #holdInlineBody(requestId: string, bytes: number): boolean {
    if (this.#inlineBodies.has(requestId) || this.#inlineBodyBytes + bytes > INLINE_FILE_BODY_PEER_BUDGET_BYTES)
      return false;
    this.#inlineBodies.set(requestId, bytes);
    this.#inlineBodyBytes += bytes;
    return true;
  }

  #releaseInlineBody(requestId: string): void {
    const bytes = this.#inlineBodies.get(requestId);
    if (bytes === undefined) return;
    this.#inlineBodies.delete(requestId);
    this.#inlineBodyBytes -= bytes;
  }

  #keepResponse(requestId: string, response: string): void {
    this.#forgetResponse(requestId);
    this.#responses.set(requestId, response);
    this.#responseCharacters += response.length;
    for (const oldest of this.#responses.keys()) {
      if (
        oldest === requestId ||
        (this.#responses.size <= MAXIMUM_KEPT_RESPONSES && this.#responseCharacters <= MAXIMUM_KEPT_RESPONSE_CHARACTERS)
      )
        return;
      this.#forgetResponse(oldest);
    }
  }

  #forgetResponse(requestId: string): void {
    const response = this.#responses.get(requestId);
    if (response === undefined) return;
    this.#responses.delete(requestId);
    this.#responseCharacters -= response.length;
  }

  #forgetResponses(): void {
    this.#responses.clear();
    this.#responseCharacters = 0;
  }

  readonly #createRpcResponse = Effect.fn("TeamHostPeer.createRpcResponse")(function* (
    this: TeamWebRtcHostPeer,
    request: Extract<TeamProtocolV2RpcFrame, { type: "request" }>,
  ): Effect.fn.Return<TeamProtocolV2RpcFrame, RemoteWorkflowError, HostPeerTransport> {
    return yield* Effect.gen({ self: this }, function* () {
      if (request.operation !== "http.request" || !isHttpRequest(request.payload)) {
        return yield* new RemoteWorkflowError({
          cause: new GatewayError(400, "unsupported_operation", "The Team API operation is not supported."),
        });
      }
      const result = yield* this.#dispatchHttpEffect(request.payload, request.requestId);
      return yield* remoteDecode(() =>
        decodeTeamProtocolV2RpcFrame({ version: 2, type: "response", requestId: request.requestId, result }),
      );
    }).pipe(
      Effect.catch(({ cause: error }) =>
        Effect.gen({ self: this }, function* () {
          const status =
            error instanceof GatewayError ? error.status : error instanceof TeamFileTooLargeError ? 413 : 500;
          return yield* remoteDecode(() =>
            decodeTeamProtocolV2RpcFrame({
              version: 2,
              type: "response",
              requestId: request.requestId,
              error: {
                code:
                  error instanceof GatewayError
                    ? error.code
                    : error instanceof TeamFileTooLargeError
                      ? "file_too_large"
                      : "host_error",
                message: error instanceof Error ? error.message : sourceText("error.remote.hostRequestFailed"),
                retryable: status >= 500,
                status,
              },
            }),
          );
        }),
      ),
    );
  });

  readonly #dispatchHttpEffect = Effect.fn("TeamHostPeer.dispatchHttp")(function* (
    this: TeamWebRtcHostPeer,
    input: HttpRequestPayload,
    requestId: string,
  ): Effect.fn.Return<TeamProtocolV2Json, RemoteWorkflowError, HostPeerTransport> {
    const linkHostId = this.#linkHostId;
    const compatibilityRead = input.method === "GET" && input.path === TEAM_API_ROUTES.compatibility;
    if (linkHostId && !compatibilityRead) return yield* this.#handleLinkRequest(linkHostId, input);
    if (!this.#localApiPort || (!this.#localSessionToken && !linkHostId))
      return yield* new RemoteWorkflowError({
        cause: new GatewayError(401, "remote_session_missing", sourceText("error.remote.sessionNotReady")),
      });
    const url = yield* remoteDecode(() => new URL(input.path, `http://127.0.0.1:${this.#localApiPort}`));
    if (url.origin !== `http://127.0.0.1:${this.#localApiPort}` || !url.pathname.startsWith("/v1/")) {
      return yield* new RemoteWorkflowError({
        cause: new GatewayError(400, "invalid_operation_path", "The Team API path is invalid."),
      });
    }
    const peerId = this.#peerId;
    if (!peerId)
      return yield* new RemoteWorkflowError({
        cause: new GatewayError(503, "remote_disconnected", sourceText("error.remote.peerDisconnected")),
      });
    if (input.capabilities === undefined && input.absent !== undefined)
      return yield* new RemoteWorkflowError({
        cause: new GatewayError(400, "protocol_error", "Invalid Team API protocol headers."),
      });
    const sessionCapabilities = this.#peerCapabilities.has(CAPABILITY_SESSION_CAPABILITY);
    if (input.capabilities === undefined && !sessionCapabilities && this.#peerCapabilities.size > 0)
      return yield* new RemoteWorkflowError({
        cause: new GatewayError(428, CAPABILITIES_REQUIRED_CODE, "The client must send its capabilities again."),
      });
    const baseline = input.capabilities?.includes(TEAM_CAPABILITY_BASELINE_CAPABILITY) ?? false;
    const lists = baseline ? readTeamCapabilitiesV10(input.capabilities, input.absent ?? []) : null;
    if (baseline && !lists)
      return yield* new RemoteWorkflowError({
        cause: new GatewayError(400, "protocol_error", "Invalid Team API protocol headers."),
      });
    const peerCapabilities =
      input.capabilities === undefined && sessionCapabilities
        ? this.#peerCapabilities
        : new Set(lists ? expandTeamCapabilitiesV10(lists) : (input.capabilities ?? []));
    const protocol = webRtcPeerProtocol(peerCapabilities);
    if (protocol === null)
      return yield* new RemoteWorkflowError({
        cause: new GatewayError(426, "client_update_required", sourceText("error.team.clientUpdateRequired")),
      });
    const capabilitiesChanged =
      peerCapabilities.size !== this.#peerCapabilities.size ||
      [...peerCapabilities].some((capability) => !this.#peerCapabilities.has(capability));
    this.#peerCapabilities = peerCapabilities;
    if (capabilitiesChanged) {
      if (!this.#eventsSocket && this.#localSessionToken && peerCapabilities.has(LARGE_AGENT_LISTS_CAPABILITY))
        this.#connectLocalEvents(this.#localSessionToken);
      else this.#sendAgentEventScope();
    }
    const request = {
      url,
      peerId,
      requestId,
      peerCapabilities,
      protocol,
      preserveSemanticTags: supportsTeamSemanticTags(peerCapabilities),
    };
    if (input.bodyTransferId) {
      return yield* this.#files.useReceived(peerId, input.bodyTransferId, (uploaded) =>
        this.#forwardHttpEffect(input, request, uploaded),
      );
    }
    return yield* this.#forwardHttpEffect(input, request, null);
  });

  readonly #handleLinkRequest = Effect.fn("TeamHostPeer.handleLinkRequest")(function* (
    this: TeamWebRtcHostPeer,
    peerHostId: string,
    input: HttpRequestPayload,
  ): Effect.fn.Return<TeamProtocolV2Json, RemoteWorkflowError> {
    const link = this.#link;
    if (!link || input.method !== "POST" || input.path !== OPENBOT_MCP_LINK_ROUTE || input.bodyTransferId)
      return yield* new RemoteWorkflowError({
        cause: new GatewayError(403, "link_route_refused", "A linked server can only call MCP tools."),
      });
    if (!(yield* link.allowed(peerHostId)))
      return yield* new RemoteWorkflowError({
        cause: new GatewayError(403, "link_removed", "This server is no longer linked with the other server."),
      });
    const request = yield* remoteDecode(() => parseMcpLinkRequest(input.body));
    const result = yield* link
      .handle(peerHostId, request.body)
      .pipe(Effect.mapError((cause) => new RemoteWorkflowError({ cause })));
    const answer: TeamProtocolV2Json = { status: 200, body: { status: result.status, body: result.body } };
    return answer;
  });

  readonly #forwardHttpEffect = Effect.fn("TeamHostPeer.forwardHttp")(function* (
    this: TeamWebRtcHostPeer,
    input: HttpRequestPayload,
    {
      url,
      peerId,
      requestId,
      peerCapabilities,
      protocol,
      preserveSemanticTags,
    }: {
      url: URL;
      peerId: string;
      requestId: string;
      peerCapabilities: Set<string>;
      protocol: number;
      preserveSemanticTags: boolean;
    },
    uploaded: ReceivedWebRtcFile | null,
  ): Effect.fn.Return<TeamProtocolV2Json, RemoteWorkflowError, HostPeerTransport> {
    const sideRoute = teamSideRouteCodec(input.path);
    const decodeRequest =
      protocol >= TEAM_PROTOCOL_V10
        ? decodeTeamProtocolV10WebRtcHttpRequest
        : protocol === 9
          ? decodeTeamProtocolV9WebRtcHttpRequest
          : protocol === 8
            ? decodeTeamProtocolV8WebRtcHttpRequest
            : protocol === 7
              ? decodeTeamProtocolV7WebRtcHttpRequest
              : protocol === 6
                ? decodeTeamProtocolV6WebRtcHttpRequest
                : protocol === 5
                  ? decodeTeamProtocolV5WebRtcHttpRequest
                  : decodeTeamProtocolV4WebRtcHttpRequest;
    const requestBody =
      input.method === "GET"
        ? undefined
        : uploaded
          ? yield* remoteCall(() => openAsBlob(uploaded.path))
          : input.body === null
            ? undefined
            : yield* remoteDecode(() => {
                if (sideRoute)
                  return JSON.stringify(
                    sideRoute.request(input.path, input.body, {
                      channelIsolation: peerCapabilities.has(CHANNEL_ISOLATION_CAPABILITY),
                      channelPicture: peerCapabilities.has(CHANNEL_PICTURE_CAPABILITY),
                      channelBrowser: peerCapabilities.has(CHANNEL_BROWSER_CAPABILITY),
                      channelTaskRetry: peerCapabilities.has(CHANNEL_TASK_RETRY_CAPABILITY),
                      channelParallelLimit: peerCapabilities.has(CHANNEL_PARALLEL_LIMIT_CAPABILITY),
                      providerManyAccounts: peerCapabilities.has(PROVIDER_MANY_ACCOUNTS_CAPABILITY),
                      providerManyAccountsV2: peerCapabilities.has(PROVIDER_MANY_ACCOUNTS_V2_CAPABILITY),
                    }),
                  );
                const decoded = decodeRequest(input.method, input.path, input.body, {
                  preserveSemanticTags,
                  agentCreateModel: peerCapabilities.has(TEAM_AGENT_CREATE_MODEL_CAPABILITY),
                });
                const currentKeysOnWire =
                  (input.method === "POST" && input.path === BROWSER_SECRET_RESPONSE_PATH) ||
                  isAgentProfileRoute(input.method, input.path);
                return JSON.stringify(
                  decoded !== null && typeof decoded === "object" && !Array.isArray(decoded) && !currentKeysOnWire
                    ? toWireAgentKeysObjectForPath(input.path, decoded)
                    : decoded,
                );
              });
    const forwardedCapabilities = [...this.#peerCapabilities].filter(
      (capability) => capability !== CONDITIONAL_READ_CAPABILITY,
    );
    const forwarded =
      protocol >= TEAM_PROTOCOL_V10
        ? encodeTeamCapabilitiesV10(forwardedCapabilities)
        : { capabilities: forwardedCapabilities, absent: [] };
    return yield* Effect.acquireUseRelease(
      HostPeerTransport.use((transport) =>
        transport.fetch(url, {
          method: input.method,
          headers: {
            ...(this.#localSessionToken ? { Authorization: `Bearer ${this.#localSessionToken}` } : {}),
            "Content-Type": uploaded?.mimeType ?? input.contentType ?? "application/json",
            "OpenBot-Protocol-Version": String(protocol),
            "OpenBot-App-Version": this.#appVersion,
            "OpenBot-Capabilities": forwarded.capabilities.join(","),
            ...(forwarded.absent.length ? { [TEAM_ABSENT_CAPABILITIES_HEADER]: forwarded.absent.join(",") } : {}),
            ...(this.#localSessionId ? { "X-OpenBot-WebRTC-Session": this.#localSessionId } : {}),
            [TEAM_CLIENT_KIND_HEADER]: readTeamClientKind(input.client),
          },
          ...(requestBody === undefined ? {} : { body: requestBody }),
        }),
      ),
      (response) =>
        Effect.gen({ self: this }, function* () {
          const contentType = response.headers.get("content-type") ?? "";
          const isFile = response.headers.get("content-disposition")?.startsWith("attachment;") ?? false;
          const body =
            response.status === 204
              ? {}
              : contentType.includes("json") && !isFile
                ? yield* remoteCall(() => response.json())
                : null;
          if (!response.ok) {
            const record = isDynamicRecord(body) ? body : null;
            return yield* new RemoteWorkflowError({
              cause: new GatewayError(
                response.status,
                isString(record?.code) ? record.code : "team_api_error",
                isString(record?.error) ? record.error : `The host returned ${response.status}.`,
              ),
            });
          }
          if (response.status !== 204 && (isFile || !contentType.includes("json"))) {
            const name = contentDispositionFileName(response.headers.get("content-disposition"), "remote-file");
            const mimeType = contentType || "application/octet-stream";
            const declaredSize = declaredContentLength(response.headers.get("content-length"));
            if (
              peerCapabilities.has(INLINE_FILE_BODIES_CAPABILITY) &&
              declaredSize !== undefined &&
              declaredSize <= INLINE_FILE_BODY_MAX_BYTES &&
              this.#holdInlineBody(requestId, declaredSize)
            ) {
              const bytes = Buffer.from(yield* remoteCall(() => response.arrayBuffer()));
              const answer: TeamProtocolV2Json = {
                status: response.status,
                body: null,
                file: { name, mimeType, size: bytes.byteLength, inline: bytes.toString("base64") },
              };
              return answer;
            }
            const { transferId, size } = yield* this.#files.sendStream(peerId, {
              name,
              mimeType,
              body: response.body ?? [],
              expectedSize: declaredSize,
              requestId:
                protocol >= TEAM_PROTOCOL_V10 && peerCapabilities.has(FILE_REQUEST_ID_CAPABILITY)
                  ? requestId
                  : undefined,
            });
            return {
              status: response.status,
              body: null,
              file: { transferId, name, mimeType, size },
            };
          }
          const responseOptions = {
            preserveSemanticTags,
            historyExtent: peerCapabilities.has(TEAM_HISTORY_EXTENT_CAPABILITY),
            channelAttention: peerCapabilities.has(TEAM_CHANNEL_ATTENTION_CAPABILITY),
            channelIsolation: peerCapabilities.has(CHANNEL_ISOLATION_CAPABILITY),
            channelPicture: peerCapabilities.has(CHANNEL_PICTURE_CAPABILITY),
            channelBrowser: peerCapabilities.has(CHANNEL_BROWSER_CAPABILITY),
            channelTaskRetry: peerCapabilities.has(CHANNEL_TASK_RETRY_CAPABILITY),
            channelParallelLimit: peerCapabilities.has(CHANNEL_PARALLEL_LIMIT_CAPABILITY),
            channelSeenSubtasks: peerCapabilities.has(CHANNEL_SEEN_SUBTASKS_CAPABILITY),
            channelTaskWaits: peerCapabilities.has(CHANNEL_TASK_WAITS_CAPABILITY),
            channelTaskWaitsV2: peerCapabilities.has(CHANNEL_TASK_WAITS_V2_CAPABILITY),
            channelTaskStarts: peerCapabilities.has(CHANNEL_TASK_STARTS_CAPABILITY),
            mcpManyServers: peerCapabilities.has(MCP_MANY_SERVERS_CAPABILITY),
            providerManyAccounts: peerCapabilities.has(PROVIDER_MANY_ACCOUNTS_CAPABILITY),
            providerManyAccountsV2: peerCapabilities.has(PROVIDER_MANY_ACCOUNTS_V2_CAPABILITY),
            routineResultsWhatsApp: peerCapabilities.has(ROUTINE_RESULTS_WHATSAPP_CAPABILITY),
            storageWorkflowFiles: peerCapabilities.has(STORAGE_WORKFLOW_FILES_CAPABILITY),
            routineCards: peerCapabilities.has(ROUTINE_CARDS_CAPABILITY),
            agentTaskUiBlocks: peerCapabilities.has(AGENT_TASK_UI_BLOCKS_CAPABILITY),
            uiBlocks: peerCapabilities.has(TEAM_UI_BLOCKS_CAPABILITY),
            subagents: peerCapabilities.has(TEAM_SUBAGENTS_CAPABILITY),
            promptMultiSelect: peerCapabilities.has(TEAM_PROMPT_MULTI_SELECT_CAPABILITY),
            videoGeneration: peerCapabilities.has(TEAM_VIDEO_GENERATION_CAPABILITY),
            memoryChanges: peerCapabilities.has(TEAM_MEMORY_CHANGES_CAPABILITY),
            turnStartedAt: peerCapabilities.has(TEAM_TURN_STARTED_AT_CAPABILITY),
            remoteSender: peerCapabilities.has(REMOTE_AGENT_BRIDGE_CAPABILITY),
            usageTertiary: peerCapabilities.has(TEAM_USAGE_TERTIARY_CAPABILITY),
            usageGroups: peerCapabilities.has(TEAM_USAGE_GROUPS_CAPABILITY),
            usageReadFailed: peerCapabilities.has(TEAM_USAGE_READ_FAILED_CAPABILITY),
            usageReadFailedReason: peerCapabilities.has(TEAM_USAGE_READ_FAILED_REASON_CAPABILITY),
            agentPendingRuntime: peerCapabilities.has(AGENT_PENDING_RUNTIME_CAPABILITY),
            queueHold: peerCapabilities.has(QUEUE_HOLD_CAPABILITY),
            queueHoldSignIn: peerCapabilities.has(QUEUE_HOLD_SIGN_IN_CAPABILITY),
            queueWelcome: peerCapabilities.has(QUEUE_WELCOME_CAPABILITY),
          };
          const encoded = yield* remoteDecode(() =>
            withBlockExtensions(
              peerCapabilities,
              body,
              sideRoute
                ? sideRoute.response(input.path, response.status, body, responseOptions)
                : // A protocol 9 peer reads more capabilities than the protocol 7 and 8 encoders allow.
                  protocol >= TEAM_PROTOCOL_V10 && isCompatibilityRead(input.method, input.path, response.status)
                  ? { ...decodeTeamProtocolSupportV10(body) }
                  : peerCapabilities.has(TEAM_LONG_CAPABILITY_LISTS_CAPABILITY) &&
                      isCompatibilityRead(input.method, input.path, response.status)
                    ? { ...decodeTeamProtocolSupportV9(body) }
                    : webRtcResponseEncoder(protocol)(input.method, input.path, response.status, body, responseOptions),
            ),
          );
          return conditionalAnswer(input, url.pathname, peerCapabilities, response.status, encoded);
        }),
      (response) =>
        remoteCall(() => (response.body ? response.body.cancel() : Promise.resolve())).pipe(
          Effect.catch(() => Effect.void),
        ),
    );
  });

  #connectLocalEvents(token: string): void {
    if (!this.#localApiPort) return;
    if (this.#eventsReconnectTimer) clearTimeout(this.#eventsReconnectTimer);
    this.#eventsReconnectTimer = null;
    if (this.#eventsSocket) {
      this.#eventsSocket.close();
      this.#eventResetPending = true;
    }
    const socket = new webSockets.WebSocket(
      `ws://127.0.0.1:${this.#localApiPort}${TEAM_API_ROUTES.events}`,
      ["openbot-team-v1", `openbot-token.${token}`],
      { perMessageDeflate: false },
    );
    this.#eventsSocket = socket;
    socket.once("open", () => {
      this.#eventsReconnectAttempts = 0;
      this.#sendAgentEventScope();
      const pending = this.#pendingSyncControls;
      this.#pendingSyncControls = [];
      for (const control of pending) socket.send(control);
    });
    socket.on("message", (data, binary) => {
      if (binary || !this.#peerId) return;
      const sequence = this.#nextEventSequence + this.#events.length;
      let frame: string;
      let latestState: string | null;
      try {
        const event = JSON.parse(data.toString());
        latestState = latestStateOf(event);
        const sync = decodeSyncServerMessage(event);
        const channel =
          sync ??
          optionalTeamEvent(event, {
            routineCards: this.#peerCapabilities.has(ROUTINE_CARDS_CAPABILITY),
            agentTaskUiBlocks: this.#peerCapabilities.has(AGENT_TASK_UI_BLOCKS_CAPABILITY),
            promptMultiSelect: this.#peerCapabilities.has(TEAM_PROMPT_MULTI_SELECT_CAPABILITY),
            deltaItemType: this.#peerCapabilities.has(CONVERSATION_DELTA_ITEM_TYPE_CAPABILITY),
          });
        frame = encodeTeamProtocolV2Frame(
          channel
            ? decodeTeamProtocolV2EventFrame({
                version: 2,
                type: "event",
                sequence,
                payload: channel,
              })
            : (this.#peerCapabilities.has(TEAM_OPEN_PROVIDERS_CAPABILITY)
                ? createTeamProtocolV8Event
                : this.#peerCapabilities.has(TEAM_PI_MUSE_CAPABILITY)
                  ? createTeamProtocolV7Event
                  : this.#peerCapabilities.has(TEAM_CURSOR_CLINE_CAPABILITY)
                    ? createTeamProtocolV6Event
                    : this.#peerCapabilities.has(TEAM_LOCAL_PROVIDERS_CAPABILITY)
                      ? createTeamProtocolV5Event
                      : this.#peerCapabilities.has("opencode")
                        ? createTeamProtocolV4Event
                        : createTeamProtocolV2Event)(sequence, event, {
                preserveSemanticTags: supportsTeamSemanticTags(this.#peerCapabilities),
                preserveBrowserSecrets: this.#peerCapabilities.has("browser-secret-handoff"),
                browserSignIn: this.#peerCapabilities.has(BROWSER_SIGN_IN_CAPABILITY),
                browserVaultSkip: this.#peerCapabilities.has(BROWSER_VAULT_SKIP_CAPABILITY),
                contextUsage: this.#peerCapabilities.has(TEAM_CONTEXT_USAGE_CAPABILITY),
                backgroundWork: this.#peerCapabilities.has(AGENT_BACKGROUND_WORK_CAPABILITY),
                planSteps: this.#peerCapabilities.has(AGENT_PLAN_STEPS_CAPABILITY),
                usageTertiary: this.#peerCapabilities.has(TEAM_USAGE_TERTIARY_CAPABILITY),
                usageGroups: this.#peerCapabilities.has(TEAM_USAGE_GROUPS_CAPABILITY),
                usageReadFailed: this.#peerCapabilities.has(TEAM_USAGE_READ_FAILED_CAPABILITY),
                usageReadFailedReason: this.#peerCapabilities.has(TEAM_USAGE_READ_FAILED_REASON_CAPABILITY),
                agentPendingRuntime: this.#peerCapabilities.has(AGENT_PENDING_RUNTIME_CAPABILITY),
                queueHold: this.#peerCapabilities.has(QUEUE_HOLD_CAPABILITY),
                queueHoldSignIn: this.#peerCapabilities.has(QUEUE_HOLD_SIGN_IN_CAPABILITY),
                queueWelcome: this.#peerCapabilities.has(QUEUE_WELCOME_CAPABILITY),
                errorLink: this.#peerCapabilities.has(AGENT_ERROR_LINK_CAPABILITY),
                turnRetry: this.#peerCapabilities.has(AGENT_TURN_RETRY_CAPABILITY),
                deltaItemType: this.#peerCapabilities.has(CONVERSATION_DELTA_ITEM_TYPE_CAPABILITY),
                uiBlocks: this.#peerCapabilities.has(TEAM_UI_BLOCKS_CAPABILITY),
                subagents: this.#peerCapabilities.has(TEAM_SUBAGENTS_CAPABILITY),
                promptMultiSelect: this.#peerCapabilities.has(TEAM_PROMPT_MULTI_SELECT_CAPABILITY),
                videoGeneration: this.#peerCapabilities.has(TEAM_VIDEO_GENERATION_CAPABILITY),
                memoryChanges: this.#peerCapabilities.has(TEAM_MEMORY_CHANGES_CAPABILITY),
                turnStartedAt: this.#peerCapabilities.has(TEAM_TURN_STARTED_AT_CAPABILITY),
                remoteSender: this.#peerCapabilities.has(REMOTE_AGENT_BRIDGE_CAPABILITY),
              }),
        );
        if (this.#peerCapabilities.has(TEAM_UI_BLOCK_AUTO_ANSWER_CAPABILITY))
          frame = withUiBlockAutoAnswers(frame, event);
        if (this.#peerCapabilities.has(TEAM_UI_BLOCK_VAULT_CAPABILITY)) frame = withUiBlockVaultRequests(frame, event);
        if (this.#peerCapabilities.has(TEAM_UI_BLOCK_LOCATION_CAPABILITY))
          frame = withUiBlockLocationRequests(frame, event);
        if (this.#peerCapabilities.has(TEAM_UI_BLOCK_HEALTH_CAPABILITY))
          frame = withUiBlockHealthRequests(frame, event);
        if (this.#peerCapabilities.has(TEAM_NEAR_PAYMENT_CAPABILITY)) frame = withNearPayments(frame, event);
        if (this.#peerCapabilities.has(SKILL_LEARNING_CAPABILITY)) frame = withSkillSuggestionNames(frame, event);
        if (this.#peerCapabilities.has(TEAM_PROMPT_DETAIL_CAPABILITY)) frame = withPromptQuestionDetails(frame, event);
        if (this.#peerCapabilities.has(VOICE_MESSAGE_AUDIO_CAPABILITY)) frame = withVoiceRecordings(frame, event);
        if (this.#peerCapabilities.has(TEAM_ATTACHMENT_DIMENSIONS_CAPABILITY))
          frame = withAttachmentDimensions(frame, event);
      } catch {
        return;
      }
      this.#queueEvent({ frame, sequence, latestState });
      const sessionId = this.#localSessionId;
      if (sessionId && this.#eventSender !== sessionId) {
        this.#eventSender = sessionId;
        this.#dispatch(this.#sendEvents(sessionId));
      }
    });
    socket.once("error", () => socket.close());
    socket.once("close", (_code, reason) => {
      if (this.#eventsSocket !== socket) return;
      this.#eventsSocket = null;
      this.#pendingSyncControls = [];
      this.#eventResetPending = true;
      if (
        reason.toString() !== LARGE_AGENT_LISTS_CLOSE_REASON ||
        this.#peerCapabilities.has(LARGE_AGENT_LISTS_CAPABILITY)
      )
        this.#scheduleLocalEventsReconnect();
    });
  }

  #queueEvent(event: QueuedEvent): void {
    const index =
      event.latestState === null ? -1 : this.#events.findIndex((queued) => queued.latestState === event.latestState);
    const [replaced] = index === -1 ? [] : this.#events.splice(index, 1);
    if (replaced) this.#eventCharacters -= replaced.frame.length;
    if (
      this.#events.length >= MAXIMUM_BUFFERED_EVENTS ||
      this.#eventCharacters + event.frame.length > MAXIMUM_BUFFERED_EVENT_CHARACTERS
    ) {
      if (this.#events.length > 0) this.#eventResetPending = true;
      this.#events.splice(0);
      this.#eventCharacters = 0;
    }
    this.#events.push(event);
    this.#eventCharacters += event.frame.length;
  }

  #sendAgentEventScope(): void {
    if (this.#eventsSocket?.readyState !== webSockets.WebSocket.OPEN || this.#peerCapabilities.size === 0) return;
    this.#eventsSocket.send(
      encodeTeamProtocolV1ClientEvent({
        type: "agent-event-scope",
        includeConversations: true,
        capabilities: TEAM_CURRENT_CAPABILITIES.filter((capability) => this.#peerCapabilities.has(capability)),
      }),
    );
  }

  #scheduleLocalEventsReconnect(): void {
    if (this.#eventsReconnectTimer || !this.#localSessionToken || !this.#localSessionId || !this.#peerId) return;
    const delay = Math.min(10_000, 250 * 2 ** this.#eventsReconnectAttempts++);
    this.#eventsReconnectTimer = setTimeout(() => {
      this.#eventsReconnectTimer = null;
      const token = this.#localSessionToken;
      if (token) this.#connectLocalEvents(token);
    }, delay);
  }

  readonly #handleEventControl = Effect.fn("TeamHostPeer.handleEventControl")(function* (
    this: TeamWebRtcHostPeer,
    data: string,
  ): Effect.fn.Return<void, RemoteWorkflowError, HostPeerTransport> {
    if (this.#sessionPreparation) yield* Deferred.await(this.#sessionPreparation);
    const frame = yield* remoteDecode(() => {
      try {
        return decodeTeamProtocolV2EventFrame(data);
      } catch (cause) {
        throw new Error("The client sent an invalid events frame.", { cause });
      }
    });
    if (!this.#eventsSocket && this.#localSessionToken) this.#connectLocalEvents(this.#localSessionToken);
    if (frame.type === "event-control") {
      const control = frame.control;
      const socket = this.#eventsSocket?.readyState === webSockets.WebSocket.OPEN ? this.#eventsSocket : null;
      if (isSyncClientMessage(control)) {
        if (socket) socket.send(JSON.stringify(control));
        else if (this.#pendingSyncControls.length < MAXIMUM_PENDING_SYNC_CONTROLS)
          this.#pendingSyncControls.push(JSON.stringify(control));
        else return yield* new RemoteWorkflowError({ cause: new Error("Too many sync controls are waiting.") });
        return;
      }
      socket?.send(
        control.type === WORKFLOW_SPOT_CONTROL ? JSON.stringify(control) : encodeTeamProtocolV1ClientEvent(control),
      );
      return;
    }
    if (frame.type !== "event-ack")
      return yield* new RemoteWorkflowError({ cause: new Error("The event frame is not client control data.") });
  });

  readonly #sendEvents = Effect.fn("TeamHostPeer.sendEvents")(function* (
    this: TeamWebRtcHostPeer,
    sessionId: string,
  ): Effect.fn.Return<void, never, HostPeerTransport> {
    const send = (peerId: string, data: string) =>
      Effect.exit(HostPeerTransport.use((transport) => transport.send(peerId, "events", data))).pipe(
        Effect.map(Exit.isSuccess),
      );
    while (this.#localSessionId === sessionId && this.#peerId) {
      const peerId = this.#peerId;
      const queued = this.#events.shift();
      if (!queued) break;
      this.#eventCharacters -= queued.frame.length;
      const sequence = this.#nextEventSequence++;
      if (this.#eventResetPending) {
        if (this.#events.length > 0) continue;
        const reset = encodeTeamProtocolV2Frame({ version: 2, type: "event-reset", nextSequence: sequence });
        this.#eventResetPending = false;
        const resetSent = yield* send(peerId, reset);
        if (this.#localSessionId !== sessionId) break;
        if (!resetSent) {
          this.#eventResetPending = true;
          continue;
        }
      }
      const sent = yield* send(
        peerId,
        queued.sequence === sequence ? queued.frame : withEventSequence(queued.frame, sequence),
      );
      if (this.#localSessionId !== sessionId) break;
      if (!sent) this.#eventResetPending = true;
    }
    if (this.#eventSender === sessionId) this.#eventSender = null;
  });

  readonly #closeAfterFailure = Effect.fn("TeamHostPeer.closeAfterFailure")(function* (
    this: TeamWebRtcHostPeer,
    peerId: string,
    cause: Cause.Cause<RemoteWorkflowError>,
    describe: (reason: string) => string,
  ) {
    if (peerId !== this.#peerId) return;
    if (!Cause.hasInterruptsOnly(cause))
      yield* reportOriginalFailure(cause, (failure) =>
        logger.warn(`${describe(authenticationFailureReason(failure))} The server closed the connection.`),
      );
    yield* this.#failProtocol(peerId);
  });

  readonly #failProtocol = Effect.fn("TeamHostPeer.failProtocol")(function* (this: TeamWebRtcHostPeer, peerId: string) {
    if (peerId !== this.#peerId) return;
    this.#setPeerAuthenticated(peerId, false);
    yield* this.#closeLocalSession();
    yield* this.#bridge.disconnectPeer(peerId).pipe(Effect.catch(() => Effect.void));
  });

  readonly #handleDesktopSignal = Effect.fn("TeamHostPeer.handleDesktopSignal")(function* (
    this: TeamWebRtcHostPeer,
    data: string | ArrayBuffer,
  ): Effect.fn.Return<void, RemoteWorkflowError, HostPeerTransport> {
    if (this.#sessionPreparation) yield* Deferred.await(this.#sessionPreparation);
    const peerId = this.#peerId;
    if (!peerId || !this.#localApiPort || !this.#localSessionId) return;
    if (!isString(data)) {
      const frame = yield* remoteDecode(() => decodeRemoteDesktopSignalBinary(data));
      const socket = this.#desktopSockets.get(frame.streamId);
      if (socket?.readyState !== webSockets.WebSocket.OPEN) return;
      socket.send(frame.bytes, { binary: true });
      return;
    }
    const control = yield* remoteDecode(() => decodeRemoteDesktopSignalControl(data));
    if (control.type === "open") {
      yield* this.#openDesktopSocket(peerId, control.streamId, control.path);
      return;
    }
    const socket = this.#desktopSockets.get(control.streamId);
    if (!socket) return;
    if (control.type === "text" && socket.readyState === webSockets.WebSocket.OPEN) {
      socket.send(control.data);
    } else if (control.type === "close") {
      socket.close(sendableCloseCode(control.code), control.reason);
    }
  });

  readonly #openDesktopSocket = Effect.fn("TeamHostPeer.openDesktopSocket")(function* (
    this: TeamWebRtcHostPeer,
    peerId: string,
    streamId: string,
    path: string,
  ) {
    const url = yield* remoteDecode(() => new URL(path, `ws://127.0.0.1:${this.#localApiPort}`));
    const allowed =
      url.origin === `ws://127.0.0.1:${this.#localApiPort}` &&
      (/^\/v1\/remote-screen\/sessions\/[A-Za-z0-9-]+\/stream$/u.test(url.pathname) ||
        browserViewStreamSessionId(url.pathname) !== null);
    if (!allowed || this.#desktopSockets.size >= MAXIMUM_DESKTOP_STREAMS) {
      yield* HostPeerTransport.use((transport) =>
        transport.send(
          peerId,
          "desktop",
          encodeRemoteDesktopSignalControl({
            type: "error",
            streamId,
            message: allowed ? sourceText("error.remote.tooManyStreams") : "The remote desktop signal path is invalid.",
          }),
        ),
      ).pipe(Effect.catch(() => Effect.void));
      return;
    }
    this.#closeDesktopSocket(streamId);
    const sessionId = this.#localSessionId ?? "";
    const socket = yield* remoteDecode(
      () => new webSockets.WebSocket(url, { headers: { "X-OpenBot-WebRTC-Session": sessionId } }),
    );
    this.#desktopSockets.set(streamId, socket);
    socket.once("open", () => {
      this.#sendRecoverable(peerId, "desktop", encodeRemoteDesktopSignalControl({ type: "opened", streamId }));
    });
    socket.on("message", (message, binary) => {
      if (this.#desktopSockets.get(streamId) !== socket) return;
      if (binary) {
        this.#sendRecoverable(peerId, "desktop", encodeRemoteDesktopSignalBinary(streamId, rawDataBytes(message)));
      } else {
        this.#sendRecoverable(
          peerId,
          "desktop",
          encodeRemoteDesktopSignalControl({ type: "text", streamId, data: message.toString() }),
        );
      }
    });
    socket.once("close", (code, reason) => {
      if (this.#desktopSockets.get(streamId) !== socket) return;
      this.#desktopSockets.delete(streamId);
      this.#sendRecoverable(
        peerId,
        "desktop",
        encodeRemoteDesktopSignalControl({ type: "close", streamId, code, reason: reason.toString() }),
      );
    });
    socket.once("error", () => {
      this.#sendRecoverable(
        peerId,
        "desktop",
        encodeRemoteDesktopSignalControl({
          type: "error",
          streamId,
          message: sourceText("error.remote.streamSocketFailed"),
        }),
      );
    });
  });

  readonly #closeLocalSession = Effect.fn("TeamHostPeer.closeLocalSession")(function* (
    this: TeamWebRtcHostPeer,
    endLogicalSession = true,
  ) {
    const closingSessionId = this.#localSessionId;
    if (this.#peerId) this.#setPeerAuthenticated(this.#peerId, false);
    if (this.#sessionExpirationTimer) clearTimeout(this.#sessionExpirationTimer);
    this.#sessionExpirationTimer = null;
    this.#closeDesktopSockets();
    if (this.#eventsReconnectTimer) clearTimeout(this.#eventsReconnectTimer);
    this.#eventsReconnectTimer = null;
    this.#eventsReconnectAttempts = 0;
    this.#eventsSocket?.close();
    this.#eventsSocket = null;
    if (this.#localSessionId) {
      this.#store.closeRemoteSession(this.#localSessionId);
    }
    this.#localSessionId = null;
    this.#localSessionToken = null;
    this.#linkHostId = null;
    this.#sessionMembershipId = null;
    this.#sessionBinding = null;
    this.#sessionPreparation = null;
    this.#authenticationCompletion = null;
    if (endLogicalSession && closingSessionId) {
      const closing = yield* Effect.forkIn(
        this.#closeSession(closingSessionId).pipe(Effect.catch(() => Effect.void)),
        this.#runtime.scope,
        { startImmediately: false },
      );
      this.#closingSessions.add(closing);
      closing.addObserver(() => this.#closingSessions.delete(closing));
    }
  });

  #sendRecoverable(peerId: string, channel: "desktop", data: string | ArrayBuffer): void {
    if (peerId !== this.#peerId) return;
    this.#dispatch(
      HostPeerTransport.use((transport) => transport.send(peerId, channel, data)).pipe(Effect.catch(() => Effect.void)),
    );
  }

  #closeDesktopSocket(streamId: string): void {
    const socket = this.#desktopSockets.get(streamId);
    this.#desktopSockets.delete(streamId);
    socket?.close(1000, "Remote desktop signal stopped");
  }

  #closeDesktopSockets(): void {
    for (const streamId of [...this.#desktopSockets.keys()]) this.#closeDesktopSocket(streamId);
  }
}

interface HttpRequestPayload {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  body: TeamProtocolV2Json;
  bodyTransferId?: string;
  contentType?: string;
  capabilities?: string[];
  absent?: string[];
  client?: TeamProtocolV2Json;
  ifRevision?: string;
}

function conditionalAnswer(
  input: HttpRequestPayload,
  pathname: string,
  peerCapabilities: ReadonlySet<string>,
  status: number,
  body: TeamProtocolV2Json,
): TeamProtocolV2Json {
  if (
    status !== 200 ||
    !peerCapabilities.has(CONDITIONAL_READ_CAPABILITY) ||
    !isConditionalReadRoute(input.method, pathname)
  )
    return { status, body };
  const revision = conditionalReadRevision(JSON.stringify(body));
  return input.ifRevision === revision
    ? { status: CONDITIONAL_READ_NOT_MODIFIED, body: null, revision }
    : { status, body, revision };
}

function declaredContentLength(header: string | null): number | undefined {
  return header !== null && /^\d+$/.test(header) ? Number(header) : undefined;
}

function webRtcPeerProtocol(capabilities: ReadonlySet<string>): number | null {
  if (capabilities.has(TEAM_CAPABILITY_BASELINE_CAPABILITY)) return TEAM_PROTOCOL_V10;
  if (capabilities.has(TEAM_LONG_CAPABILITY_LISTS_CAPABILITY)) return 9;
  if (capabilities.has(TEAM_OPEN_PROVIDERS_CAPABILITY)) return 8;
  if (capabilities.has(TEAM_PI_MUSE_CAPABILITY)) return 7;
  if (capabilities.has(TEAM_CURSOR_CLINE_CAPABILITY)) return 6;
  if (capabilities.has(TEAM_LOCAL_PROVIDERS_CAPABILITY)) return 5;
  return capabilities.has("opencode") ? 4 : null;
}

function webRtcResponseEncoder(protocol: number) {
  if (protocol >= 8) return encodeTeamProtocolV8WebRtcHttpResponse;
  if (protocol === 7) return encodeTeamProtocolV7WebRtcHttpResponse;
  if (protocol === 6) return encodeTeamProtocolV6WebRtcHttpResponse;
  if (protocol === 5) return encodeTeamProtocolV5WebRtcHttpResponse;
  return encodeTeamProtocolV4WebRtcHttpResponse;
}

function isReadRequest(request: Extract<TeamProtocolV2RpcFrame, { type: "request" }>): boolean {
  return request.operation === "http.request" && isHttpRequest(request.payload) && request.payload.method === "GET";
}

function isCompatibilityRead(method: string, path: string, status: number): boolean {
  return method === "GET" && path === TEAM_API_ROUTES.compatibility && status === 200;
}

function isHttpRequest(value: TeamProtocolV2Json): value is TeamProtocolV2Json & HttpRequestPayload {
  if (!isDynamicRecord(value)) return false;
  const method = value.method;
  return (
    (method === "GET" || method === "POST" || method === "PUT" || method === "PATCH" || method === "DELETE") &&
    isString(value.path) &&
    value.path.length <= 2_048 &&
    Object.hasOwn(value, "body") &&
    (value.capabilities === undefined ||
      (Array.isArray(value.capabilities) &&
        value.capabilities.length <=
          TEAM_PROTOCOL_CAPABILITY_LIMITS[
            value.capabilities.includes(TEAM_CAPABILITY_BASELINE_CAPABILITY)
              ? TEAM_PROTOCOL_V10
              : value.capabilities.includes(TEAM_LONG_CAPABILITY_LISTS_CAPABILITY)
                ? 9
                : value.capabilities.includes(TEAM_PI_MUSE_CAPABILITY) ||
                    value.capabilities.includes(TEAM_OPEN_PROVIDERS_CAPABILITY)
                  ? 7
                  : 1
          ] &&
        value.capabilities.every(isString))) &&
    (value.absent === undefined ||
      (Array.isArray(value.absent) &&
        value.absent.length <= TEAM_PROTOCOL_V10_ABSENT_LIMIT &&
        value.absent.every(isString))) &&
    (value.bodyTransferId === undefined || isString(value.bodyTransferId)) &&
    (value.contentType === undefined || isString(value.contentType)) &&
    (value.ifRevision === undefined || isConditionalReadRevision(value.ifRevision))
  );
}

function encodeRpcResponse(response: TeamProtocolV2RpcFrame): string {
  try {
    return encodeTeamProtocolV2Frame(response);
  } catch {
    return encodeTeamProtocolV2Frame({
      version: 2,
      type: "response",
      requestId: response.requestId,
      error: {
        code: "response_too_large",
        message: sourceText("error.remote.responseTooLarge"),
        retryable: false,
        status: 413,
      },
    });
  }
}

function authenticationFailureReason(failure: unknown): string {
  let error = failure;
  for (let depth = 0; depth < 4 && isDynamicRecord(error); depth += 1) {
    if (isString(error.code) && /^[A-Z][A-Z0-9_]{2,}$/u.test(error.code))
      return isString(error.claim) ? `${error.code} ${error.claim}` : error.code;
    error = error.cause;
  }
  return failure instanceof Error ? failure.message : "unknown";
}

function authenticationFrame(data: string): TeamProtocolV2AuthFrame | null {
  try {
    return decodeTeamProtocolV2AuthFrame(data);
  } catch {
    return null;
  }
}

class GatewayError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function withBlockExtensions(
  capabilities: ReadonlySet<string>,
  source: unknown,
  encoded: TeamProtocolV2Json,
): TeamProtocolV2Json {
  if (capabilities.has(TEAM_UI_BLOCK_AUTO_ANSWER_CAPABILITY)) addUiBlockAutoAnswers(encoded, source);
  if (capabilities.has(TEAM_UI_BLOCK_VAULT_CAPABILITY)) addUiBlockVaultRequests(encoded, source);
  if (capabilities.has(TEAM_UI_BLOCK_LOCATION_CAPABILITY)) addUiBlockLocationRequests(encoded, source);
  if (capabilities.has(TEAM_UI_BLOCK_HEALTH_CAPABILITY)) addUiBlockHealthRequests(encoded, source);
  if (capabilities.has(TEAM_NEAR_PAYMENT_CAPABILITY)) addNearPayments(encoded, source);
  if (capabilities.has(SKILL_LEARNING_CAPABILITY)) addSkillSuggestionNames(encoded, source);
  if (capabilities.has(TEAM_PROMPT_DETAIL_CAPABILITY)) addPromptQuestionDetails(encoded, source);
  if (capabilities.has(VOICE_MESSAGE_AUDIO_CAPABILITY)) addVoiceRecordings(encoded, source);
  if (capabilities.has(TEAM_ATTACHMENT_DIMENSIONS_CAPABILITY)) addAttachmentDimensions(encoded, source);
  return encoded;
}
