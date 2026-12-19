import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { open } from "node:fs/promises";
import { hostname } from "node:os";
import { basename, dirname, join } from "node:path";
import type { AccountLivePresence } from "@openbot/contracts/account-live";
import { isValidAvatarImage } from "@openbot/contracts/avatar-images";
import type { BillingPlanId } from "@openbot/contracts/billing";
import { FEEDBACK_CHECK_CAPABILITY, feedbackChatPath } from "@openbot/contracts/feedback";
import { type InviteLinkOptions, type InviteLinkPayload, parseInviteUrl } from "@openbot/contracts/invite-links";
import type {
  AgentEvent,
  AgentImportPreview,
  AgentRuntimeSnapshot,
  AgentVoiceChanges,
  AttachmentDownloadProgress,
  AttachmentImportProgress,
  AvatarImageInput,
  ClientAgentSummary,
  ConversationPage,
  ConversationPageAnchor,
  ConversationReadState,
  ConversationSearchPage,
  ConversationWithReadState,
  DirectConversationPage,
  DirectConversationPageAnchor,
  DirectConversationReadState,
  DirectConversationSnapshot,
  DirectMessage,
  DirectMessageRealtimeEvent,
  DirectThreadSummary,
  DirectTypingInput,
  DirectTypingRealtimeEvent,
  DraftAttachment,
  DuplicateAgentResult,
  EmailAttachmentInput,
  ExportInstanceInput,
  HostedServerIssue,
  HostedServerStartStep,
  InstanceTransferPreview,
  InvitePreview,
  InviteSummary,
  JoinServerInput,
  LoginServerInput,
  MarkConversationReadInput,
  MarkDirectReadInput,
  RemoteDesktopSession,
  SendDirectMessageInput,
  ServerNotificationLevel,
  ServerSummary,
  SetAgentChatColorInput,
  SetAgentColorInput,
  SetAgentNotificationLevelInput,
  SetTeamTypingInput,
  TeamInviteSummary,
  TeamMemberSummary,
  TeamPresenceSnapshot,
  TeamRealtimeEvent,
  TeamRole,
  UpdateTeamMemberInput,
} from "@openbot/contracts/ipc";
import {
  type AgentNotificationLevelsSnapshot,
  agentVoiceChangeBody,
  type BrowserComputerSharing,
  type Channel,
  type ComputerAccessSetting,
  decodeBrowserProxyComputer,
  decodeChannel,
  decodeRemoteAgentImportPreview,
  decodeRemoteInstanceTransferPreview,
  EMAIL_LIMITS,
  EMPTY_AGENT_NOTIFICATION_LEVELS,
  LOCAL_SERVER_ID,
  type NotificationRules,
  REMOTE_DESKTOP_SETUP_CAPABILITY,
  type RemoteDesktopTestInput,
  type RemoveNotificationExceptionInput,
  type SetNotificationDefaultsInput,
  type SetNotificationExceptionInput,
} from "@openbot/contracts/ipc";
import { isMobileConnectHostBinding, type MobileConnectHostBinding } from "@openbot/contracts/mobile-connect";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES, WORKSPACE_FILE_EXACT_PATH_QUERY } from "@openbot/contracts/team-api-routes";
import { AGENT_COLORS_CAPABILITY, AGENT_COLORS_ROUTES } from "@openbot/contracts/team-protocol/agent-colors-v1";
import { AGENT_IMPORT_ROUTES } from "@openbot/contracts/team-protocol/agent-import-v1";
import {
  AGENT_IMPORT_V2_CHUNK_BYTES,
  AGENT_IMPORT_V2_ROUTES,
  agentImportV2ChunkPath,
} from "@openbot/contracts/team-protocol/agent-import-v2";
import {
  AGENT_NOTIFICATION_LEVELS_CAPABILITY,
  AGENT_NOTIFICATION_LEVELS_ROUTES,
} from "@openbot/contracts/team-protocol/agent-notification-levels-v1";
import { AGENT_USAGE_LIMIT_CAPABILITY } from "@openbot/contracts/team-protocol/agent-usage-limit-v1";
import {
  AGENT_VOICES_CAPABILITY,
  AGENT_VOICES_ROUTES,
  decodeAgentVoicesSnapshot,
} from "@openbot/contracts/team-protocol/agent-voices-v1";
import { AGENT_WAITS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-waits-v1";
import { ATTACHMENT_PREVIEW_CAPABILITY } from "@openbot/contracts/team-protocol/attachment-preview-v1";
import {
  ATTACHMENT_RANGES_CAPABILITY,
  attachmentRangePath,
} from "@openbot/contracts/team-protocol/attachment-ranges-v1";
import { BROWSER_EGRESS_CAPABILITY } from "@openbot/contracts/team-protocol/browser-egress-v1";
import { BROWSER_PROXIES_ROUTES } from "@openbot/contracts/team-protocol/browser-proxies-v1";
import { decodeBrowserViewSessionResponse } from "@openbot/contracts/team-protocol/browser-view-v1";
import {
  CHANNEL_PICTURE_CAPABILITY,
  CHANNEL_PICTURE_ROUTES,
} from "@openbot/contracts/team-protocol/channel-picture-v1";
import { CHAT_COLORS_CAPABILITY, CHAT_COLORS_ROUTES } from "@openbot/contracts/team-protocol/chat-colors-v1";
import {
  CLIENT_COMPUTER_CAPABILITY,
  CLIENT_COMPUTER_LIMITS,
  type ClientComputerAccess,
  type ClientComputerEvent,
  clientComputerName,
} from "@openbot/contracts/team-protocol/client-computer-v1";
import {
  COMPUTER_ACTIVITY_CAPABILITY,
  COMPUTER_ACTIVITY_ROUTES,
} from "@openbot/contracts/team-protocol/computer-activity-v1";
import { TEAM_MEMBER_LEAVE_CAPABILITY, type TeamCurrentCapability } from "@openbot/contracts/team-protocol/current";
import { EMAIL_ROUTES } from "@openbot/contracts/team-protocol/email-v1";
import { FOCUS_USE_CAPABILITY, FOCUS_USE_ROUTES } from "@openbot/contracts/team-protocol/focus-use-v1";
import type { GeminiLiveVoiceEvent } from "@openbot/contracts/team-protocol/gemini-live-voice-v1";
import type { HostAppearanceEvent, ServerAppearance } from "@openbot/contracts/team-protocol/host-appearance-v1";
import type { HostRestartEvent } from "@openbot/contracts/team-protocol/host-update-v1";
import { INSTANCE_TRANSFER_CHUNKS_ROUTES } from "@openbot/contracts/team-protocol/instance-transfer-chunks-v1";
import { INSTANCE_TRANSFER_ROUTES } from "@openbot/contracts/team-protocol/instance-transfer-v1";
import type { LiveVoiceEvent } from "@openbot/contracts/team-protocol/live-voice-v1";
import type { MachineAlertEvent } from "@openbot/contracts/team-protocol/machine-resources-v1";
import {
  NOTIFICATION_RULES_CAPABILITY,
  NOTIFICATION_RULES_ROUTES,
} from "@openbot/contracts/team-protocol/notification-rules-v1";
import { PROVIDER_MODEL_SOURCE_CAPABILITY } from "@openbot/contracts/team-protocol/provider-model-source-v1";
import { teamSideRouteCodec } from "@openbot/contracts/team-protocol/side-routes";
import type { SyncClientMessage } from "@openbot/contracts/team-protocol/sync-v1";
import {
  decodeThreadMessageSearchResponse,
  THREAD_MESSAGE_SEARCH_CAPABILITY,
  THREAD_MESSAGE_SEARCH_PAGE_LIMIT,
  THREAD_MESSAGE_SEARCH_ROUTES,
  type ThreadMessageSearchRequest,
} from "@openbot/contracts/team-protocol/thread-message-search-v1";
import { decodeTeamProtocolV1CurrentHttpResponse } from "@openbot/contracts/team-protocol/v1-adapter";
import {
  WORKFLOW_PRESENCE_CAPABILITY,
  WORKFLOW_SPOT_CONTROL,
  type WorkflowSpotControl,
  type WorkflowSpotInput,
} from "@openbot/contracts/team-protocol/workflow-presence-v1";
import { sourceText } from "@openbot/i18n/source";
import { createHostPresenceRouter } from "@openbot/team-client/account-live-presence";
import { createFocusUsePing } from "@openbot/team-client/focus-use";
import { followHostKeyHandovers } from "@openbot/team-client/host-key-handover";
import {
  HOSTED_HOST_READY_LIMIT_MS,
  HOSTED_START_FAILED_READS,
  HOSTED_START_POLL_MS,
  hostedStartStep,
  WAKE_RECONNECT_STATES,
} from "@openbot/team-client/hosted-server-wake";
import { retryOperationIds } from "@openbot/team-client/retry-operation-id";
import { Deferred, Effect, Exit, Layer, Option, Result, Scope, Semaphore } from "effect";
import type { CentralAuthOperationError } from "./central-auth-effects";
import { ComputerActivityReport } from "./computer-activity-report";
import { contentDispositionFileName } from "./content-disposition";
import type { HostedServerDesktopService } from "./hosted-server-service";
import type { PreferenceFileFailure } from "./preference-file";
import {
  decodeAgentNotificationLevelsFromHost,
  decodeAgentSummary,
  decodeDraftAttachment,
  decodeDuplicateAgentResultFromHost,
  decodeNotificationRulesFromHost,
  decodeRemoteAgentColors,
  decodeRemoteChatColors,
} from "./remote-agent-decoding";
import {
  AttachmentDownloadStopped,
  REMOTE_ATTACHMENT_PREVIEW_LIMITS,
  type RemoteAttachment,
  RemoteAttachmentCache,
} from "./remote-attachment-cache";
import { attachmentPieceRange, RemoteAttachmentPieces } from "./remote-attachment-pieces";
import type { RemoteConnectTrace } from "./remote-connect-trace";
import {
  decodeConversationPageFromHost,
  decodeConversationReadState,
  decodeConversationReadStates,
  decodeConversationSearchPageFromHost,
  decodeConversationWithReadState,
  decodeDirectConversationPage,
  decodeDirectConversationReadState,
  decodeDirectConversationSnapshot,
  decodeDirectMessage,
  decodeDirectThreadSummaries,
} from "./remote-conversation-decoding";
import { decodeRemoteDesktopSetupFromHost, decodeRemoteDesktopTestFromHost } from "./remote-desktop-setup-decoding";
import { decodeRemoteDesktopSession } from "./remote-device-decoding";
import { acceptEmpty, decodeComputerActivityReply, decodeVoid, type ResponseDecoder } from "./remote-host-decoding";
import { type RemotePicture, RemotePictureCache } from "./remote-picture-cache";
import { type RemoteRequestInit, RemoteServerClient } from "./remote-server-client";
import { RemoteServerConnections } from "./remote-server-connections";
import { RemoteProtocolError, RemoteRequestError } from "./remote-server-errors";
import { RemoteEventRefresh } from "./remote-server-event-refresh";
import { RemoteEventStream } from "./remote-server-event-stream";
import {
  followedHostKeyHandovers,
  hostKeyChangeTimes,
  reconcileWebRtcHosts,
  verifyHostKeySignature,
} from "./remote-server-host-directory";
import { requestJson, throwRemoteResponseError } from "./remote-server-http";
import { RemotePresenceCache } from "./remote-server-presence";
import { RemoteServerStore, type StoredRemoteServerView, type TokenCipher } from "./remote-server-store";
import type { StoredRemoteServer } from "./remote-server-stored-shape";
import { remoteServerSummaries } from "./remote-server-summaries";
import { RemoteServerSync } from "./remote-server-sync";
import { addRemotePreviewUrls, isLocalDevelopmentApi, pageQuery } from "./remote-server-urls";
import {
  type RemoteFileProgress,
  RemoteRequest,
  RemoteWorkflowError,
  remoteCall,
  remoteDecode,
  toRemoteWorkflowError,
} from "./remote-service-effects";
import { decodeInvitePreview, decodeJoinResult, decodeTeamPresenceSnapshot } from "./remote-team-decoding";
import { RemoteTeamDirectory } from "./remote-team-directory";
import { RemoteViewerProxy } from "./remote-viewer-proxy";
import { fingerprint } from "./team-store";
import {
  TEAM_WEBRTC_REMOTE_REQUEST_TIMEOUT_MILLISECONDS,
  type TeamWebRtcClientTransport,
} from "./team-webrtc-client-transport";

const STOPPED_LOCAL_SERVER_URL = "http://127.0.0.1:0";

export interface LocalServerAttachInput {
  serverId: string;
  apiUrl: string;
  fingerprint: string;
  publicKey: string;
  username: string;
  password: string;
}

interface RemoteServerEvents {
  directoryInvalidated: [];
  changed: [servers: ServerSummary[]];
  agent: [serverId: string, event: AgentEvent, bufferedLive?: boolean];
  receivedRuntimeSnapshot: [serverId: string, snapshot: AgentRuntimeSnapshot];
  presence: [serverId: string, snapshot: TeamPresenceSnapshot];
  directMessage: [serverId: string, event: DirectMessageRealtimeEvent];
  directTyping: [serverId: string, event: DirectTypingRealtimeEvent];
  machineAlert: [serverId: string, event: MachineAlertEvent];
  liveVoice: [serverId: string, event: LiveVoiceEvent];
  geminiLive: [serverId: string, event: GeminiLiveVoiceEvent];
  clientComputerCommand: [serverId: string, event: ClientComputerEvent];
  syncChanged: [serverId: string, name: string];
  remoteChatContent: [serverId: string, enabled: boolean];
  attachmentDownload: [progress: AttachmentDownloadProgress];
  attachmentImportProgress: [progress: AttachmentImportProgress];
}

const ATTACHMENT_PROGRESS_INTERVAL_MS = 100;

interface CentralAccountSession {
  createTeamAuthTicket: (serverId: string) => Effect.Effect<string, CentralAuthOperationError>;
  getEmail: () => string;
  sendTeamInviteEmail?: (input: {
    email: string;
    serverName: string;
    inviteUrl: string;
    role: "admin" | "member";
  }) => Effect.Effect<void, CentralAuthOperationError>;
}

interface RemoteServerManagerOptions {
  defaultServerDeleted?: boolean;
  removedLocalHostId?: string | null;
  allowLocalDevelopmentInvites?: boolean;
  selfHostedApiOrigin?: string | undefined;
  appVersion?: string;
  webrtcTransport?: TeamWebRtcClientTransport;
  getLocalHostId?: () => string | null;
  hostedServers?: HostedServerWakeHooks;
  connectTrace?: RemoteConnectTrace;
  accountReady?: Effect.Effect<unknown, RemoteWorkflowError>;
  localNotificationLevels?: LocalNotificationLevels;
  localNotificationRules?: LocalNotificationRules;
  computerActivity?: ComputerActivityOptions;
  headlessHost?: boolean;
}

interface ComputerActivityOptions {
  awayAfterMs: number;
  idleSeconds(): number;
  showsEvents(server: ServerSummary): boolean;
}

export interface LocalNotificationLevels {
  snapshot(): AgentNotificationLevelsSnapshot;
  setServer(
    level: ServerNotificationLevel | null,
  ): Effect.Effect<AgentNotificationLevelsSnapshot, PreferenceFileFailure>;
  setAgent(
    input: SetAgentNotificationLevelInput,
  ): Effect.Effect<AgentNotificationLevelsSnapshot, PreferenceFileFailure>;
  subscribe(listener: () => void): () => void;
}

export interface LocalNotificationRules {
  rules(): NotificationRules;
  setDefaults(input: SetNotificationDefaultsInput): Effect.Effect<NotificationRules, PreferenceFileFailure>;
  setException(input: SetNotificationExceptionInput): Effect.Effect<NotificationRules, PreferenceFileFailure>;
  removeException(input: RemoveNotificationExceptionInput): Effect.Effect<NotificationRules, PreferenceFileFailure>;
  subscribe(listener: () => void): () => void;
}

export interface HostedServerWakeHooks {
  unavailable: OmitThisParameter<HostedServerDesktopService["unavailableHost"]>;
  wake: OmitThisParameter<HostedServerDesktopService["wake"]>;
  status: OmitThisParameter<HostedServerDesktopService["status"]>;
}

export interface DevelopmentRemoteServerConnection {
  serverId: string;
  serverName: string;
  apiUrl: string;
  fingerprint: string;
  publicKey: string;
  username: string;
  sessionToken: string;
  role?: TeamRole | undefined;
}

const REMOTE_DUPLICATION_TIMEOUT_MS = TEAM_WEBRTC_REMOTE_REQUEST_TIMEOUT_MILLISECONDS;
const REMOTE_DESKTOP_SESSION_HTTP_TIMEOUT_MS = 60_000;
export const AGENT_IMPORT_UPLOAD_TIMEOUT_MS = TEAM_WEBRTC_REMOTE_REQUEST_TIMEOUT_MILLISECONDS;
const INSTANCE_TRANSFER_PART_TIMEOUT_MS = 3 * 60_000;
const HOST_RESTART_RETRY_MS = 30 * 60_000;
const REMOTE_PICTURES_DIRECTORY = "remote-pictures";
const REMOTE_AGENTS_SYNC_WAIT_MS = 15_000;
function savedComputerName(name: string): string | undefined {
  try {
    return clientComputerName(name);
  } catch {
    return undefined;
  }
}

function defaultComputerName(host: string, platform: NodeJS.Platform): string {
  const label = host.split(".")[0]?.trim() ?? "";
  const name = platform === "darwin" ? label.replaceAll("-", " ") : label;
  return savedComputerName(name.slice(0, CLIENT_COMPUTER_LIMITS.name)) ?? platform;
}

export class RemoteServerManager extends EventEmitter<RemoteServerEvents> {
  readonly #scope = Scope.makeUnsafe();
  readonly #platform: Layer.Layer<RemoteRequest>;
  #stopped = false;
  readonly #operations = new Set<Deferred.Deferred<void>>();
  #stopping: Deferred.Deferred<void, RemoteWorkflowError> | null = null;
  readonly #store: RemoteServerStore;
  readonly #connections: RemoteServerConnections;
  readonly #client: RemoteServerClient;
  readonly #refresh: RemoteEventRefresh;
  readonly #events: RemoteEventStream;
  readonly #presence: RemotePresenceCache;
  readonly sync: RemoteServerSync;
  readonly #attachments = new RemoteAttachmentCache();
  readonly #attachmentPreviews = new RemoteAttachmentCache(undefined, REMOTE_ATTACHMENT_PREVIEW_LIMITS);
  readonly #attachmentPieces = new RemoteAttachmentPieces();
  readonly #pictures: RemotePictureCache;
  readonly #attachmentStops = new Map<string, Set<Deferred.Deferred<never, RemoteWorkflowError>>>();
  readonly #localLevels: LocalNotificationLevels | null;
  readonly #syncedLevels = new Map<string, AgentNotificationLevelsSnapshot>();
  readonly #localRules: LocalNotificationRules | null;
  readonly #knownRules = new Map<string, NotificationRules>();
  readonly #team: RemoteTeamDirectory;
  readonly #centralAccount: CentralAccountSession;
  readonly #allowLocalDevelopmentInvites: boolean;
  readonly #inviteLinks: InviteLinkOptions;
  readonly #appVersion: string | null;
  #duplicateIds = retryOperationIds(randomUUID);
  readonly #hostRestartAway = new Map<string, number>();
  readonly #hostWaitReported = new Set<string>();
  readonly #webrtcTransport: TeamWebRtcClientTransport | null;
  readonly #workflowSpotSends = new Map<string, WorkflowSpotControl | null>();
  readonly #getLocalHostId: () => string | null;
  readonly #removedLocalHostId: string | null;
  #localMemberLimit: Pick<ServerSummary, "memberLimit" | "licenseRaisesMemberLimit"> = {};
  #keyChangedAt = new Map<string, number>();
  #accountHidden: ReadonlyMap<string, boolean> = new Map();
  #thisComputerServers: ReadonlySet<string> = new Set();
  #chatWindowServerIds: ReadonlySet<string> = new Set();
  #registeredThisComputerServers: ReadonlySet<string> = new Set();
  #thisComputerMembersChanged: (serverId: string) => void = () => undefined;
  readonly #hostedServers: HostedServerWakeHooks | null;
  readonly #hostedStartAt = new Map<string, number>();
  readonly #hostedRunningSince = new Map<string, number>();
  readonly #hostedFailedReads = new Map<string, number>();
  readonly #hostedWakePending = new Set<string>();
  readonly #hostedStartRevision = new Map<string, number>();
  readonly #hostedStartTimers = new Map<string, ReturnType<typeof setTimeout>>();
  readonly #hostedStartExpired = new Set<string>();
  #appFocused = true;
  readonly #focusUse = createFocusUsePing((serverId) =>
    this.#background(this.request(serverId, FOCUS_USE_ROUTES.ping, acceptEmpty, { method: "POST", body: {} })),
  );
  readonly #computerActivity: ComputerActivityReport | null;
  readonly #headlessHost: boolean;
  readonly #remoteViewerProxy: RemoteViewerProxy | null;
  #selections = Semaphore.makeUnsafe(1);
  readonly #directorySync = Semaphore.makeUnsafe(1);
  readonly #initialDirectory = Deferred.makeUnsafe<void>();
  readonly #connectTrace: RemoteConnectTrace | null;
  readonly #accountReady: Effect.Effect<unknown, RemoteWorkflowError>;
  #muteExpiryTimer: ReturnType<typeof setTimeout> | null = null;
  readonly #rejectedHostKeys = new Set<string>();
  readonly #hostPresence = createHostPresenceRouter({
    known: (hostId) => this.#followsHostPresence(hostId),
    offline: (hostId) => this.#presenceOffline(hostId),
    online: (hostId) => this.#background(this.#events.presenceOnline(hostId)),
    cleared: (hostId) => this.#events.presenceCleared(hostId),
  });

  constructor(
    path: string,
    cipher: TokenCipher,
    centralAccount: CentralAccountSession,
    options: RemoteServerManagerOptions = {},
  ) {
    super();
    this.#store = new RemoteServerStore({ path, cipher, defaultServerDeleted: options.defaultServerDeleted ?? false });
    this.#pictures = new RemotePictureCache(join(dirname(path), REMOTE_PICTURES_DIRECTORY));
    this.#appVersion = options.appVersion ?? null;
    this.#connections = new RemoteServerConnections({
      appVersion: this.#appVersion,
      onChanged: () => this.#emitChanged(),
      onReconnectSuspended: (serverId) => this.#suspendServer(serverId),
    });
    this.#centralAccount = centralAccount;
    this.#allowLocalDevelopmentInvites = options.allowLocalDevelopmentInvites ?? false;
    this.#inviteLinks = {
      allowLocalDevelopmentApiUrl: this.#allowLocalDevelopmentInvites,
      selfHostedApiOrigin: options.selfHostedApiOrigin,
    };
    this.#webrtcTransport = options.webrtcTransport ?? null;
    this.#removedLocalHostId = options.removedLocalHostId ?? null;
    this.#getLocalHostId = options.getLocalHostId ?? (() => null);
    this.#hostedServers = options.hostedServers ?? null;
    this.#connectTrace = options.connectTrace ?? null;
    this.#accountReady = options.accountReady ?? Effect.void;
    this.#localLevels = options.localNotificationLevels ?? null;
    this.#localRules = options.localNotificationRules ?? null;
    this.#headlessHost = options.headlessHost ?? false;
    const activity = options.computerActivity;
    this.#computerActivity = activity
      ? new ComputerActivityReport({
          awayAfterMs: activity.awayAfterMs,
          idleSeconds: () => activity.idleSeconds(),
          targets: () =>
            this.list()
              .filter(
                (server) =>
                  server.id !== LOCAL_SERVER_ID &&
                  this.#connections.stateFor(server.id) === "online" &&
                  this.supportsCapability(server.id, COMPUTER_ACTIVITY_CAPABILITY) &&
                  activity.showsEvents(server),
              )
              .map((server) => server.id),
          send: (serverId, idleSeconds) =>
            this.request(serverId, COMPUTER_ACTIVITY_ROUTES.report, decodeComputerActivityReply, {
              method: "POST",
              body: { idleSeconds },
            }),
          run: (operation) => this.#background(operation),
        })
      : null;
    this.#localLevels?.subscribe(() => {
      this.#emitChanged();
      const snapshot = this.cachedNotificationLevels(LOCAL_SERVER_ID);
      this.emit("agent", LOCAL_SERVER_ID, { type: "agent-notification-levels-changed", ...snapshot });
    });
    this.#localRules?.subscribe(() => {
      const rules = this.#localRules?.rules();
      if (rules) this.emit("agent", LOCAL_SERVER_ID, { type: "notification-rules-changed", rules });
    });
    this.#client = new RemoteServerClient({
      appVersion: this.#appVersion,
      servers: this.#store,
      connections: this.#connections,
      transport: this.#webrtcTransport,
      onWrite: (serverId, method, path) => this.sync.wrote(serverId, method, path),
    });
    this.#platform = Layer.succeed(
      RemoteRequest,
      RemoteRequest.of({
        request: (serverId, path, decoder, init) => this.#client.request(serverId, path, decoder, init),
      }),
    );
    this.#refresh = new RemoteEventRefresh({
      request: (serverId, path, decoder, init) => this.#client.request(serverId, path, decoder, init),
      hasServer: (serverId) => this.#store.has(serverId),
      onReceivedRuntimeSnapshot: (serverId, snapshot) => {
        this.#events.runtimeSnapshotReceived(serverId);
        this.emit("receivedRuntimeSnapshot", serverId, snapshot);
      },
      onMemberChatColors: (serverId) => {
        if (this.#presence.has(serverId)) this.emit("presence", serverId, this.getPresence(serverId));
      },
      hasUsageLimits: (serverId) => this.supportsCapability(serverId, AGENT_USAGE_LIMIT_CAPABILITY),
      hasModelSources: (serverId) => this.supportsCapability(serverId, PROVIDER_MODEL_SOURCE_CAPABILITY),
      hasAgentWaits: (serverId) => this.supportsCapability(serverId, AGENT_WAITS_CAPABILITY),
      hasSyncedQueue: (serverId, agentId) => this.sync.queues.isSynced(serverId, agentId),
      hasSyncedConversation: (serverId, agentId) => this.sync.agentPages.isSynced(serverId, agentId),
      emit: (serverId, event, bufferedLive) => {
        if (event.type === "agent-notification-levels-changed")
          this.#rememberLevels(serverId, { server: event.server, agents: event.agents });
        if (event.type === "notification-rules-changed") this.#knownRules.set(serverId, event.rules);
        if (bufferedLive) this.emit("agent", serverId, event, true);
        else this.emit("agent", serverId, event);
      },
    });
    this.#presence = new RemotePresenceCache({
      fetchSnapshot: (serverId) => this.request(serverId, TEAM_API_ROUTES.team.presence, decodeTeamPresenceSnapshot),
      onSnapshot: (serverId, snapshot) =>
        this.emit("presence", serverId, this.#withMemberChatColors(serverId, snapshot)),
    });
    this.#team = new RemoteTeamDirectory({
      servers: this.#store,
      request: (serverId, path, decoder, init) => this.#client.request(serverId, path, decoder, init),
      transport: this.#webrtcTransport,
      isRegisteredThisComputer: (serverId) => this.#registeredThisComputerServers.has(serverId),
      allowLocalDevelopmentApiUrl: this.#allowLocalDevelopmentInvites,
      sendInviteEmail: (input) => {
        if (!this.#centralAccount.sendTeamInviteEmail)
          throw new Error(sourceText("error.remote.emailDeliveryUnavailable"));
        return this.#centralAccount.sendTeamInviteEmail(input);
      },
    });
    this.sync = new RemoteServerSync({
      supports: (serverId, capability) => this.supportsCapability(serverId, capability),
      send: (serverId, message) => this.#sendSync(serverId, message),
      onChanged: (serverId, name) => this.emit("syncChanged", serverId, name),
      focused: (serverId) => serverId === this.#store.activeServerId || this.#chatWindowServerIds.has(serverId),
    });
    this.sync.queues.onSynced((serverId, _agentId, [snapshot]) => {
      if (snapshot) this.emit("agent", serverId, { type: "queue-changed", snapshot });
    });
    this.sync.agentPages.onPage((serverId, _agentId, page) => {
      this.emit("agent", serverId, { type: "conversation-page", page });
    });
    this.sync.agents.onSynced((serverId, agents) => this.#refresh.rememberSyncedRoster(serverId, agents));
    this.#events = new RemoteEventStream({
      appVersion: this.#appVersion,
      servers: this.#store,
      client: this.#client,
      connections: this.#connections,
      agents: this.#refresh,
      transport: this.#webrtcTransport,
      onServerIdentity: (serverId, identity) => this.#applyServerIdentity(serverId, identity),
      onPresence: (serverId, snapshot) => this.#presence.accept(serverId, snapshot),
      onDirectMessage: (serverId, event) => this.emit("directMessage", serverId, event),
      onDirectTyping: (serverId, event) => this.emit("directTyping", serverId, event),
      onHostRestart: (serverId, event) => this.#applyHostRestart(serverId, event),
      onHostAppearance: (serverId, event) => this.#applyHostAppearance(serverId, event),
      onRemoteChatContent: (serverId, enabled) => this.emit("remoteChatContent", serverId, enabled),
      onMachineAlert: (serverId, event) => this.emit("machineAlert", serverId, event),
      onLiveVoice: (serverId, event) => this.emit("liveVoice", serverId, event),
      onGeminiLive: (serverId, event) => this.emit("geminiLive", serverId, event),
      onClientComputerCommand: (serverId, event) => this.emit("clientComputerCommand", serverId, event),
      onOffline: (serverId) => this.#presence.markOffline(serverId),
      onChanged: () => this.#emitChanged(),
      onEventsOpen: (serverId) => this.#syncOnline(serverId),
      onEventsClosed: (serverId) => this.sync.offline(serverId),
      onSync: (serverId, message) => this.sync.receive(serverId, message),
    });
    this.#remoteViewerProxy = this.#webrtcTransport
      ? new RemoteViewerProxy({
          transport: this.#webrtcTransport,
          fetchResource: (serverId, path, init) => this.fetchRemoteViewerResource(serverId, path, init),
        })
      : null;
    this.#webrtcTransport?.provideInitialSync((serverId) =>
      this.#store.find(serverId)?.transport === "webrtc-v2" ? this.sync.prepareOnline(serverId) : [],
    );
    this.#webrtcTransport?.on("connected", (serverId, initialSyncAccepted) => {
      this.#rejectedHostKeys.delete(serverId);
      this.#hostWaitReported.delete(serverId);
      this.#events.transportConnected(serverId);
      this.#events.markSeenOnline(serverId);
      this.#hostRestartAway.delete(serverId);
      const hostedStartAt = this.#hostedStartAt.get(serverId);
      if (hostedStartAt !== undefined)
        this.#connectTrace?.hostedStart(serverId, Math.max(0, Date.now() - hostedStartAt));
      this.#clearHostedStart(serverId);
      this.#hostedStartExpired.delete(serverId);
      this.#markConnected(serverId);
      const server = this.#store.find(serverId);
      const capabilityRead = server ? this.#connections.startCapabilityRead(serverId) : null;
      this.#emitChanged();
      this.#background(
        this.#owned(
          Effect.gen({ self: this }, function* () {
            if (server && capabilityRead !== null) {
              yield* this.#readCapabilities(server, capabilityRead);
              if (this.#connections.statusFor(serverId).connectionSequence !== capabilityRead) return;
            }
            this.#connectTrace?.mark(serverId, "compatibility");
            if (this.#webrtcTransport?.isConnected(serverId)) this.#syncOnline(serverId, initialSyncAccepted);
            if (capabilityRead === null) this.#emitChanged();
            yield* Effect.all(
              [
                this.notificationLevels(serverId).pipe(Effect.catch(() => Effect.void)),
                this.#firstAgentRead(serverId),
                server
                  ? Effect.gen({ self: this }, function* () {
                      const remoteDesktopAvailable = yield* this.#client
                        .probeRemoteDesktop(server)
                        .pipe(Effect.catch(() => Effect.succeed(false)));
                      yield* this.#store.update(serverId, { remoteDesktopAvailable });
                      this.#emitChanged();
                    }).pipe(Effect.catch(() => Effect.void))
                  : Effect.void,
              ],
              { concurrency: "unbounded" },
            );
          }),
        ),
      );
    });
    this.#webrtcTransport?.on("disconnected", (serverId) => {
      this.sync.offline(serverId);
      const wasOnline = this.#connections.statusFor(serverId).state === "online";
      if (wasOnline) this.#events.markSeenOnline(serverId);
      if (!this.#events.isReconnectSuspended(serverId)) this.#connections.setState(serverId, "offline");
      this.#presence.markOffline(serverId);
      this.#emitChanged();
      this.#events.transportDisconnected(serverId);
      this.#events.scheduleReconnect(serverId);
    });
    this.#webrtcTransport?.on("hostKeyRejected", (serverId) => {
      if (this.#rejectedHostKeys.has(serverId) || !this.#store.has(serverId)) return;
      this.#rejectedHostKeys.add(serverId);
      this.emit("directoryInvalidated");
    });
    this.#webrtcTransport?.on("connectFailed", (serverId, failure) => {
      if (!this.#store.has(serverId)) return;
      if (this.#connections.reportConnectFailure(serverId, failure)) this.#emitChanged();
    });
    this.#webrtcTransport?.on("hostWaiting", (serverId) => this.#reportHostWaiting(serverId));
    this.#webrtcTransport?.on("hostWaitFailed", (serverId) => {
      this.#hostWaitReported.delete(serverId);
      this.#events.scheduleReconnect(serverId);
    });
    this.#webrtcTransport?.on("event", (serverId, event) => this.#handleWebRtcEvent(serverId, event));
    this.#webrtcTransport?.on("sync", (serverId, message) => this.sync.receive(serverId, message));
    this.#webrtcTransport?.on("eventReset", (serverId) => this.sync.reset(serverId));
    this.#webrtcTransport?.on("error", (serverId, code, message) => {
      const hostedStarting = this.#awaitsHostedStart(serverId);
      const hostRestarting =
        (code === "host_unavailable" || !this.#webrtcTransport?.isConnected(serverId)) &&
        this.#awaitsHostRestart(serverId);
      if (code === "host_unavailable" && !hostRestarting && !hostedStarting) {
        this.#events.markHostOffline(serverId);
        Effect.runFork(
          this.#checkHostedServer(
            serverId,
            !this.#hostedStartExpired.has(serverId) && this.#appFocused && serverId === this.#store.activeServerId,
          ),
        );
      }
      if (
        !this.#connections.reportTransportError(serverId, code, message) &&
        !this.#webrtcTransport?.isWaitingForHost(serverId)
      )
        this.#events.scheduleReconnect(serverId);
      if (code === "session_revoked") this.emit("directoryInvalidated");
    });
  }

  #reportHostWaiting(serverId: string): void {
    if (!this.#store.has(serverId) || this.#awaitsHostedStart(serverId)) return;
    if (!this.#awaitsHostRestart(serverId) && !this.#hostWaitReported.has(serverId)) {
      this.#hostWaitReported.add(serverId);
      this.#events.markHostOffline(serverId);
      Effect.runFork(
        this.#checkHostedServer(
          serverId,
          !this.#hostedStartExpired.has(serverId) && this.#appFocused && serverId === this.#store.activeServerId,
        ),
      );
    }
    this.#connections.reportTransportError(serverId, "host_unavailable", sourceText("error.remote.hostOffline"));
  }

  acceptHostPresence(presence: AccountLivePresence): void {
    this.#hostPresence.accept(presence);
  }

  hostPresenceLost(): void {
    this.#hostPresence.lost();
  }

  #followsHostPresence(hostId: string): boolean {
    return (
      !this.#stopping &&
      hostId !== this.#getLocalHostId() &&
      this.#store.find(hostId)?.transport === "webrtc-v2" &&
      this.#webrtcTransport !== null
    );
  }

  #presenceOffline(serverId: string): void {
    if (
      this.#webrtcTransport?.isConnected(serverId) ||
      this.#events.isReconnectSuspended(serverId) ||
      this.#awaitsHostedStart(serverId) ||
      this.#awaitsHostRestart(serverId) ||
      this.#connections.hostedSleepFor(serverId) !== null
    )
      return;
    this.#events.presenceOffline(serverId);
    this.#connections.reportTransportError(serverId, "host_unavailable", sourceText("error.remote.hostOffline"));
  }

  #parseInvite(inviteUrl: string): InviteLinkPayload {
    const invite = parseInviteUrl(inviteUrl, this.#inviteLinks);
    const service = this.#inviteLinks.selfHostedApiOrigin;
    if (service && new URL(invite.apiUrl).origin !== service) {
      throw new Error(sourceText("error.remote.inviteOtherService"));
    }
    return invite;
  }

  readonly #firstAgentRead = Effect.fn("RemoteManager.firstAgentRead")(function* (
    this: RemoteServerManager,
    serverId: string,
  ) {
    if (this.sync.agents.isOpen(serverId)) {
      const synced = yield* this.sync.agents
        .settled(serverId)
        .pipe(Effect.timeoutOption(REMOTE_AGENTS_SYNC_WAIT_MS), Effect.map(Option.getOrElse(() => false)));
      const agents = synced ? this.sync.agents.values(serverId) : null;
      if (agents) {
        this.#connectTrace?.mark(serverId, "sync");
        this.#refresh.publishSyncedRoster(serverId, agents);
        this.#connectTrace?.mark(serverId, "first-request", "ok");
        return;
      }
    }
    const result = yield* this.#refresh.refreshAgentRoster(serverId).pipe(Effect.result);
    this.#connectTrace?.mark(serverId, "first-request", Result.isSuccess(result) ? "ok" : "error");
  });

  #syncOnline(serverId: string, initialSyncAccepted = false): void {
    this.#knownRules.delete(serverId);
    if (this.#store.find(serverId)?.transport === "webrtc-v2" || this.#events.declaresSync(serverId))
      this.sync.online(serverId, initialSyncAccepted);
    else this.sync.forget(serverId);
  }

  #sendSync(serverId: string, message: SyncClientMessage): Promise<void> {
    const offline = () => Promise.reject(new Error(sourceText("error.remote.hostConnectionOffline")));
    if (this.#store.find(serverId)?.transport !== "webrtc-v2")
      return this.#events.sendSync(serverId, message) ? Promise.resolve() : offline();
    const transport = this.#webrtcTransport;
    return transport ? Effect.runPromise(transport.sendSync(serverId, message)) : offline();
  }

  #suspendServer(serverId: string): void {
    this.sync.offline(serverId);
    this.#events.suspendReconnect(serverId);
    if (this.#connections.statusFor(serverId).issue?.code === "authentication_required")
      this.#background(this.#owned(this.#pictures.forget(serverId)));
    if (this.#store.find(serverId)?.transport !== "webrtc-v2") return;
    const transport = this.#webrtcTransport;
    if (transport) this.#background(this.#owned(transport.disconnect(serverId).pipe(Effect.catch(() => Effect.void))));
  }

  #background(operation: Effect.Effect<unknown, RemoteWorkflowError>): void {
    Effect.runFork(
      Effect.forkIn(operation.pipe(Effect.catch(() => Effect.void)), this.#scope, { startImmediately: true }),
    );
  }

  #owned<A>(operation: Effect.Effect<A, RemoteWorkflowError, RemoteRequest>): Effect.Effect<A, RemoteWorkflowError> {
    return Effect.suspend(() => {
      if (this.#stopped)
        return Effect.fail(
          new RemoteWorkflowError({ cause: new Error(sourceText("error.remote.connectionCancelled")) }),
        );
      const done = Deferred.makeUnsafe<void>();
      this.#operations.add(done);
      return operation.pipe(
        Effect.provide(this.#platform),
        Effect.ensuring(
          Effect.sync(() => this.#operations.delete(done)).pipe(Effect.andThen(Deferred.succeed(done, undefined))),
        ),
      );
    });
  }

  readonly initialize = Effect.fn("RemoteManager.initialize")(
    function* (this: RemoteServerManager): Effect.fn.Return<void, RemoteWorkflowError, RemoteRequest> {
      const transport = this.#webrtcTransport;

      yield* this.#store.load();
      this.#scheduleMuteExpiry();
      this.#initializeConnectionStates();
      if (!transport) {
        Deferred.doneUnsafe(this.#initialDirectory, Effect.void);
        return;
      }
      for (const server of this.#store.servers) {
        if (server.transport === "webrtc-v2" && server.publicKey) transport.pinHostKey(server.id, server.publicKey);
      }
      if (this.#store.servers.some((server) => server.transport === "webrtc-v2"))
        this.#background(transport.warmBridge());
      transport.beginHostKeySync();
      const startedAt = performance.now();
      this.#background(
        this.#owned(
          this.#accountReady.pipe(
            Effect.andThen(this.#syncWebRtcHosts()),
            Effect.tap(() => Effect.sync(() => this.#initializeConnectionStates())),
            Effect.tap(() => (this.#events.enabled ? this.startEventConnections() : Effect.void)),
            Effect.tap(() => Effect.sync(() => this.#emitChanged())),
            Effect.onExit((exit) =>
              Effect.sync(() => {
                this.#connectTrace?.directory(performance.now() - startedAt, Exit.isSuccess(exit) ? "ok" : "error");
                transport.endHostKeySync();
                Deferred.doneUnsafe(this.#initialDirectory, Effect.void);
              }),
            ),
          ),
        ),
      );
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly awaitHostDirectory = Effect.fn("RemoteManager.awaitHostDirectory")(function* (this: RemoteServerManager) {
    yield* Deferred.await(this.#initialDirectory);
  }).bind(this);

  connectActiveServer(): void {
    if (this.#headlessHost) return;
    const transport = this.#webrtcTransport;
    const server = this.#store.find(this.#store.activeServerId);
    if (!transport || server?.transport !== "webrtc-v2") return;
    this.#background(this.#owned(transport.connect(server.id)));
  }

  #initializeConnectionStates(): void {
    for (const server of this.#store.servers) {
      if (this.#connections.stateFor(server.id) !== null) continue;
      this.#connections.setState(server.id, "offline");
      if (server.transport === "webrtc-v2") this.#connections.startCheckingCompatibility(server.id);
    }
  }

  mobileConnectHost(): MobileConnectHostBinding | null {
    const server = this.#store.find(this.activeServerId);
    if (server?.role !== "owner") return null;
    if (server.transport !== "webrtc-v2" && !this.#registeredThisComputerServers.has(server.id)) return null;
    const binding = { hostId: server.id, fingerprint: server.fingerprint };
    if (
      !isMobileConnectHostBinding(binding) ||
      (server.publicKey && fingerprint(server.publicKey) !== binding.fingerprint)
    )
      return null;
    return binding;
  }

  list(): ServerSummary[] {
    return remoteServerSummaries(
      this.#store.servers,
      this.#store.activeServerId,
      (serverId) => this.#connections.statusFor(serverId),
      this.#localMemberLimit,
      (serverId) => this.#thisComputerServers.has(serverId),
      (serverId) => this.#keyChangedAt.get(serverId),
    )
      .filter((server) => !this.#store.defaultServerDeleted || server.kind !== "local")
      .map((server) => {
        const mute = this.#store.muteState(server.id);
        const hidden = this.#accountHidden.get(server.id);
        return {
          ...server,
          ...(server.active && this.mobileConnectHost() ? { mobileConnectAvailable: true as const } : {}),
          notificationsMuted: mute.muted,
          notificationsMutedUntil: mute.mutedUntil,
          notificationLevel:
            this.cachedNotificationLevels(server.id).server ?? this.#store.notificationLevel(server.id),
          ...(hidden === undefined ? {} : { hidden }),
        };
      });
  }

  cachedNotificationLevels(serverId: string): AgentNotificationLevelsSnapshot {
    if (serverId === LOCAL_SERVER_ID) return this.#localLevels?.snapshot() ?? EMPTY_AGENT_NOTIFICATION_LEVELS;
    return this.#syncedLevels.get(serverId) ?? EMPTY_AGENT_NOTIFICATION_LEVELS;
  }

  knownNotificationLevels(serverId: string): AgentNotificationLevelsSnapshot | null {
    if (serverId === LOCAL_SERVER_ID) return this.cachedNotificationLevels(serverId);
    return this.#syncedLevels.get(serverId) ?? null;
  }

  readonly notificationLevels = Effect.fn("RemoteManager.notificationLevels")(function* (
    this: RemoteServerManager,
    serverId: string,
  ) {
    if (serverId === LOCAL_SERVER_ID || !this.supportsCapability(serverId, AGENT_NOTIFICATION_LEVELS_CAPABILITY))
      return this.cachedNotificationLevels(serverId);
    const snapshot = yield* this.sync.settledOrRequest(
      serverId,
      "workspace",
      "notification-levels",
      () => this.sync.notificationLevels.value(serverId),
      () =>
        this.request(serverId, AGENT_NOTIFICATION_LEVELS_ROUTES.read, decodeAgentNotificationLevelsFromHost, {
          method: "POST",
          body: {},
        }),
    );
    this.#rememberLevels(serverId, snapshot);
    return snapshot;
  }).bind(this);

  readonly setAgentNotificationLevel = Effect.fn("RemoteManager.setAgentNotificationLevel")(function* (
    this: RemoteServerManager,
    serverId: string,
    input: SetAgentNotificationLevelInput,
  ) {
    if (serverId === LOCAL_SERVER_ID) {
      const local = this.#localLevels;
      if (!local) return yield* this.#levelsUnsupported();
      return yield* local.setAgent(input).pipe(Effect.mapError((cause) => new RemoteWorkflowError({ cause })));
    }
    if (!this.supportsCapability(serverId, AGENT_NOTIFICATION_LEVELS_CAPABILITY))
      return yield* this.#levelsUnsupported();
    const snapshot = yield* this.request(
      serverId,
      AGENT_NOTIFICATION_LEVELS_ROUTES.set,
      decodeAgentNotificationLevelsFromHost,
      { method: "POST", body: { agentId: input.agentId, level: input.level } },
    );
    this.#rememberLevels(serverId, snapshot);
    return snapshot;
  }).bind(this);

  knownNotificationRules(serverId: string): NotificationRules | null {
    if (serverId === LOCAL_SERVER_ID) return this.#localRules?.rules() ?? null;
    return this.#knownRules.get(serverId) ?? null;
  }

  readonly notificationRules = Effect.fn("RemoteManager.notificationRules")(function* (
    this: RemoteServerManager,
    serverId: string,
  ) {
    if (serverId === LOCAL_SERVER_ID) {
      const local = this.#localRules;
      if (!local) return yield* this.#rulesUnsupported();
      return local.rules();
    }
    if (!this.supportsCapability(serverId, NOTIFICATION_RULES_CAPABILITY)) return yield* this.#rulesUnsupported();
    const rules = yield* this.request(serverId, NOTIFICATION_RULES_ROUTES.read, decodeNotificationRulesFromHost, {
      method: "POST",
      body: {},
    });
    this.#knownRules.set(serverId, rules);
    return rules;
  }).bind(this);

  readonly setNotificationDefaults = Effect.fn("RemoteManager.setNotificationDefaults")(function* (
    this: RemoteServerManager,
    serverId: string,
    input: SetNotificationDefaultsInput,
  ) {
    if (serverId === LOCAL_SERVER_ID) return yield* this.#localRulesWrite((local) => local.setDefaults(input));
    return yield* this.#remoteRulesWrite(serverId, NOTIFICATION_RULES_ROUTES.defaults, input);
  }).bind(this);

  readonly setNotificationException = Effect.fn("RemoteManager.setNotificationException")(function* (
    this: RemoteServerManager,
    serverId: string,
    input: SetNotificationExceptionInput,
  ) {
    if (serverId === LOCAL_SERVER_ID) return yield* this.#localRulesWrite((local) => local.setException(input));
    return yield* this.#remoteRulesWrite(serverId, NOTIFICATION_RULES_ROUTES.exception, input);
  }).bind(this);

  readonly removeNotificationException = Effect.fn("RemoteManager.removeNotificationException")(function* (
    this: RemoteServerManager,
    serverId: string,
    input: RemoveNotificationExceptionInput,
  ) {
    if (serverId === LOCAL_SERVER_ID) return yield* this.#localRulesWrite((local) => local.removeException(input));
    return yield* this.#remoteRulesWrite(serverId, NOTIFICATION_RULES_ROUTES.removeException, input);
  }).bind(this);

  #localRulesWrite(
    write: (local: LocalNotificationRules) => Effect.Effect<NotificationRules, PreferenceFileFailure>,
  ): Effect.Effect<NotificationRules, RemoteWorkflowError> {
    const local = this.#localRules;
    if (!local) return Effect.fail(this.#rulesUnsupported());
    return write(local).pipe(Effect.mapError((cause) => new RemoteWorkflowError({ cause })));
  }

  #remoteRulesWrite(
    serverId: string,
    path: string,
    body: SetNotificationDefaultsInput | SetNotificationExceptionInput | RemoveNotificationExceptionInput,
  ): Effect.Effect<NotificationRules, RemoteWorkflowError> {
    if (!this.supportsCapability(serverId, NOTIFICATION_RULES_CAPABILITY)) return Effect.fail(this.#rulesUnsupported());
    return this.request(serverId, path, decodeNotificationRulesFromHost, { method: "POST", body }).pipe(
      Effect.tap((rules) =>
        Effect.sync(() => {
          this.#knownRules.set(serverId, rules);
        }),
      ),
    );
  }

  #rulesUnsupported() {
    return new RemoteWorkflowError({ cause: new Error(sourceText("error.team.notificationRulesUnsupported")) });
  }

  withAgentColors(serverId: string, agents: ClientAgentSummary[]): ClientAgentSummary[] {
    return this.#refresh.withAgentColors(serverId, agents);
  }

  agentWithColor(serverId: string, agent: ClientAgentSummary): ClientAgentSummary {
    return this.#refresh.agentWithColor(serverId, agent);
  }

  readonly readAgentColors = Effect.fn("RemoteManager.readAgentColors")(function* (
    this: RemoteServerManager,
    serverId: string,
  ) {
    if (!this.supportsCapability(serverId, AGENT_COLORS_CAPABILITY)) return;
    const colors = yield* this.request(serverId, AGENT_COLORS_ROUTES.read, decodeRemoteAgentColors, {
      method: "POST",
      body: {},
    });
    this.#refresh.rememberAgentColors(serverId, colors);
  }).bind(this);

  readonly setAgentColor = Effect.fn("RemoteManager.setAgentColor")(function* (
    this: RemoteServerManager,
    serverId: string,
    input: SetAgentColorInput,
  ) {
    const colors = yield* this.request(serverId, AGENT_COLORS_ROUTES.set, decodeRemoteAgentColors, {
      method: "POST",
      body: { agentId: input.agentId, color: input.color },
    });
    this.#refresh.rememberAgentColors(serverId, colors);
  }).bind(this);

  readonly readAgentVoices = Effect.fn("RemoteManager.readAgentVoices")(function* (
    this: RemoteServerManager,
    serverId: string,
  ) {
    if (!this.supportsCapability(serverId, AGENT_VOICES_CAPABILITY)) return;
    const voices = yield* this.request(serverId, AGENT_VOICES_ROUTES.read, decodeAgentVoicesSnapshot, {
      method: "POST",
      body: {},
    });
    this.#refresh.rememberAgentVoices(serverId, voices);
  }).bind(this);

  readonly setAgentVoices = Effect.fn("RemoteManager.setAgentVoices")(function* (
    this: RemoteServerManager,
    serverId: string,
    input: AgentVoiceChanges,
  ) {
    if (!this.supportsCapability(serverId, AGENT_VOICES_CAPABILITY))
      return yield* new RemoteWorkflowError({ cause: new Error(sourceText("error.team.agentVoicesUnsupported")) });
    const voices = yield* this.request(serverId, AGENT_VOICES_ROUTES.set, decodeAgentVoicesSnapshot, {
      method: "POST",
      body: { agents: input.agents.map(agentVoiceChangeBody) },
    });
    this.#refresh.rememberAgentVoices(serverId, voices);
  }).bind(this);

  readonly readChatColors = Effect.fn("RemoteManager.readChatColors")(function* (
    this: RemoteServerManager,
    serverId: string,
  ) {
    if (!this.supportsCapability(serverId, CHAT_COLORS_CAPABILITY)) return;
    const colors = yield* this.request(serverId, CHAT_COLORS_ROUTES.read, decodeRemoteChatColors, {
      method: "POST",
      body: {},
    });
    this.#refresh.rememberChatColors(serverId, colors);
  }).bind(this);

  readonly setAgentChatColor = Effect.fn("RemoteManager.setAgentChatColor")(function* (
    this: RemoteServerManager,
    serverId: string,
    input: SetAgentChatColorInput,
  ) {
    const colors = yield* this.request(serverId, CHAT_COLORS_ROUTES.set, decodeRemoteChatColors, {
      method: "POST",
      body: { agentId: input.agentId, color: input.color },
    });
    this.#refresh.rememberChatColors(serverId, colors);
  }).bind(this);

  #levelsUnsupported() {
    return new RemoteWorkflowError({ cause: new Error(sourceText("error.team.agentNotificationLevelsUnsupported")) });
  }

  #rememberLevels(serverId: string, snapshot: AgentNotificationLevelsSnapshot): void {
    const before = this.#syncedLevels.get(serverId)?.server ?? null;
    this.#syncedLevels.set(serverId, snapshot);
    if (before !== snapshot.server) this.#emitChanged();
  }

  readonly invalidateDirectory = Effect.fn("RemoteManager.invalidateDirectory")(function* (this: RemoteServerManager) {
    yield* this.#events.retryOfflineHosts();
    this.emit("directoryInvalidated");
  }).bind(this);

  requestDirectoryRefresh(): void {
    this.emit("directoryInvalidated");
  }

  readonly setAppFocused = Effect.fn("RemoteManager.setAppFocused")(function* (
    this: RemoteServerManager,
    focused: boolean,
  ) {
    this.#appFocused = focused;
    this.#syncFocusUse();
    yield* this.#events.setAppFocused(focused);
  }).bind(this);

  readonly wake = Effect.fn("RemoteManager.wake")(function* (this: RemoteServerManager) {
    yield* this.#events.wake();
  }).bind(this);

  forgetCachedAttachments(serverId: string): void {
    this.#attachments.forget(serverId);
    this.#attachmentPreviews.forget(serverId);
    this.#attachmentPieces.forget(serverId);
  }

  readonly syncRemoteHosts = Effect.fn("RemoteManager.syncRemoteHosts")(
    function* (this: RemoteServerManager): Effect.fn.Return<ServerSummary[], RemoteWorkflowError, RemoteRequest> {
      yield* this.#syncWebRtcHosts();
      if (this.#events.enabled) yield* this.startEventConnections();
      this.#emitChanged();
      return this.list();
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  get activeServerId(): string {
    return this.#store.activeServerId;
  }

  setChatWindowServers(serverIds: ReadonlySet<string>): void {
    this.#chatWindowServerIds = serverIds;
    this.#events.setChatWindowServers(serverIds);
    for (const serverId of serverIds) this.sync.activate(serverId);
  }

  supportsCapability(serverId: string, capability: TeamCurrentCapability): boolean {
    return this.#connections.compatibilityFor(serverId)?.capabilities.includes(capability) ?? false;
  }

  browserComputerSharing(serverId: string): BrowserComputerSharing | null {
    if (serverId === LOCAL_SERVER_ID || this.#store.find(serverId)?.transport !== "webrtc-v2") return null;
    if (!this.supportsCapability(serverId, BROWSER_EGRESS_CAPABILITY)) return null;
    return { sharing: this.#store.sharesBrowserEgress(serverId) };
  }

  browserEgressWanted(serverId: string): boolean {
    return (
      this.browserComputerSharing(serverId)?.sharing === true && this.#webrtcTransport?.isConnected(serverId) === true
    );
  }

  readonly setBrowserComputerSharing = Effect.fn("RemoteManager.setBrowserComputerSharing")(
    function* (
      this: RemoteServerManager,
      serverId: string,
      sharing: boolean,
    ): Effect.fn.Return<void, RemoteWorkflowError, RemoteRequest> {
      if (this.browserComputerSharing(serverId) === null)
        return yield* new RemoteWorkflowError({ cause: new Error(sourceText("error.team.agentSettingsUnsupported")) });
      if (sharing)
        yield* RemoteRequest.use((service) =>
          service.request(serverId, BROWSER_PROXIES_ROUTES.computer, decodeBrowserProxyComputer, {
            method: "POST",
            body: {},
          }),
        );
      yield* this.#store.setBrowserEgress(serverId, sharing);
      this.#emitChanged();
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  computerAccess(serverId: string): ComputerAccessSetting | null {
    if (serverId === LOCAL_SERVER_ID || !this.#store.find(serverId)) return null;
    const access = this.#store.computerSharing(serverId);
    if (this.#connections.statusFor(serverId).capabilitiesPending) {
      if (access === null) return null;
    } else if (!this.supportsCapability(serverId, CLIENT_COMPUTER_CAPABILITY)) return null;
    return { sharing: access !== null, access: access ?? "ask", name: this.computerName() };
  }

  computerId(): string {
    return this.#store.computerId();
  }

  computerName(): string {
    return this.#store.computerName() ?? defaultComputerName(hostname(), process.platform);
  }

  readonly renameComputer = Effect.fn("RemoteManager.renameComputer")(
    function* (this: RemoteServerManager, name: string): Effect.fn.Return<void, RemoteWorkflowError> {
      const trimmed = name.trim();
      const saved = trimmed ? savedComputerName(trimmed) : null;
      if (saved === undefined)
        return yield* new RemoteWorkflowError({ cause: new Error(sourceText("error.team.requestFailed")) });
      if (saved === this.#store.computerName()) return;
      yield* this.#store.setComputerName(saved);
      this.#emitChanged();
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  sharedComputerServerIds(): string[] {
    return this.#store.sharedComputerServerIds();
  }

  computerSharingConnection(serverId: string) {
    const { connectionSequence, capabilitiesPending } = this.#connections.statusFor(serverId);
    return { connectionSequence, capabilitiesPending, savedAccess: this.#store.computerSharing(serverId) };
  }

  computerSharingAccess(serverId: string): ClientComputerAccess | null {
    const server = this.#store.find(serverId);
    if (!server || serverId === LOCAL_SERVER_ID) return null;
    const status = this.#connections.statusFor(serverId);
    if (status.capabilitiesPending || !this.supportsCapability(serverId, CLIENT_COMPUTER_CAPABILITY)) return null;
    if (
      server.transport === "webrtc-v2" &&
      (status.state !== "online" || !this.#connections.compatibilityConfirmed(serverId))
    )
      return null;
    return this.#store.computerSharing(serverId);
  }

  readonly setComputerAccess = Effect.fn("RemoteManager.setComputerAccess")(
    function* (
      this: RemoteServerManager,
      serverId: string,
      setting: ComputerAccessSetting,
    ): Effect.fn.Return<void, RemoteWorkflowError, RemoteRequest> {
      if (
        this.computerAccess(serverId) === null ||
        (setting.sharing && this.#connections.statusFor(serverId).capabilitiesPending)
      )
        return yield* new RemoteWorkflowError({ cause: new Error(sourceText("error.team.clientComputerUnsupported")) });
      yield* this.#store.setComputerSharing(serverId, setting.sharing ? setting.access : null);
      if (setting.name !== this.computerName()) yield* this.renameComputer(setting.name);
      this.#emitChanged();
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly postClientComputer = Effect.fn("RemoteManager.postClientComputer")(
    function* (
      this: RemoteServerManager,
      serverId: string,
      path: string,
      body: unknown,
    ): Effect.fn.Return<void, RemoteWorkflowError, RemoteRequest> {
      yield* RemoteRequest.use((service) => service.request(serverId, path, () => undefined, { method: "POST", body }));
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly startEventConnections = Effect.fn("RemoteManager.startEventConnections")(function* (
    this: RemoteServerManager,
  ) {
    if (this.#headlessHost) return;
    this.#computerActivity?.start();
    yield* this.#events.start();
  }).bind(this);

  readonly refreshRuntimeSnapshots = Effect.fn("RemoteManager.refreshRuntimeSnapshots")(function* (
    this: RemoteServerManager,
    serverId?: string,
  ) {
    if (this.#headlessHost) return;
    yield* this.#events.refreshRuntimeSnapshots(serverId);
  }).bind(this);

  select(serverId: string): Effect.Effect<ServerSummary[], RemoteWorkflowError> {
    return this.#owned(this.#selections.withPermit(Effect.uninterruptible(this.#selectEffect(serverId))));
  }

  readonly #selectEffect = Effect.fn("RemoteManager.select")(function* (this: RemoteServerManager, serverId: string) {
    if (serverId === LOCAL_SERVER_ID ? this.#store.defaultServerDeleted : !this.#store.has(serverId))
      return yield* new RemoteWorkflowError({ cause: new Error(sourceText("error.remote.serverNotFound")) });
    const previousSelection = this.#store.selection;
    const selectionRevision = this.#store.setActiveServerId(serverId);
    this.#events.syncScopes();
    this.sync.activate(serverId);
    yield* this.#store.persist().pipe(
      Effect.tapError(() =>
        Effect.sync(() => {
          if (this.#store.activeServerRevision === selectionRevision) {
            this.#store.restoreSelection(previousSelection);
            this.#events.syncScopes();
          }
        }),
      ),
    );
    this.#emitChanged();
    yield* this.startEventConnections();
    if (this.#connections.hostedSleepFor(serverId) === "sleeping") yield* this.#wakeHostedServer(serverId);
    else {
      if (this.#events.isHostOffline(serverId)) yield* this.#checkHostedServer(serverId, true);
      yield* this.#events.retryNow(serverId);
    }
    return this.list();
  });

  readonly setMuted = Effect.fn("RemoteManager.setMuted")(
    function* (
      this: RemoteServerManager,
      serverId: string,
      muted: boolean,
      durationMs?: number,
    ): Effect.fn.Return<ServerSummary[], RemoteWorkflowError, RemoteRequest> {
      yield* this.#store.setMuted(serverId, muted, durationMs === undefined ? null : Date.now() + durationMs);
      this.#scheduleMuteExpiry();
      this.#emitChanged();
      return this.list();
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly setHidden = Effect.fn("RemoteManager.setHidden")(
    function* (
      this: RemoteServerManager,
      serverId: string,
      hidden: boolean,
    ): Effect.fn.Return<ServerSummary[], RemoteWorkflowError, RemoteRequest> {
      const transport = this.#webrtcTransport;
      if (!transport)
        return yield* new RemoteWorkflowError({ cause: new Error(sourceText("error.remote.webRtcUnavailable")) });
      const hostId = serverId === LOCAL_SERVER_ID ? this.#getLocalHostId() : serverId;
      if (hostId === null || !this.#accountHidden.has(serverId))
        return yield* new RemoteWorkflowError({ cause: new Error(sourceText("error.remote.serverNotFound")) });
      yield* transport.setHostHidden(hostId, hidden);
      this.#accountHidden = new Map(this.#accountHidden).set(serverId, hidden);
      this.#emitChanged();
      this.requestDirectoryRefresh();
      return this.list();
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly setNotificationLevel = Effect.fn("RemoteManager.setNotificationLevel")(
    function* (
      this: RemoteServerManager,
      serverId: string,
      level: ServerNotificationLevel,
    ): Effect.fn.Return<ServerSummary[], RemoteWorkflowError, RemoteRequest> {
      yield* this.#store.setNotificationLevel(serverId, level);
      if (serverId === LOCAL_SERVER_ID && this.#localLevels) {
        yield* this.#localLevels.setServer(level).pipe(Effect.mapError((cause) => new RemoteWorkflowError({ cause })));
      } else if (
        serverId !== LOCAL_SERVER_ID &&
        this.supportsCapability(serverId, AGENT_NOTIFICATION_LEVELS_CAPABILITY)
      ) {
        const snapshot = yield* this.request(
          serverId,
          AGENT_NOTIFICATION_LEVELS_ROUTES.server,
          decodeAgentNotificationLevelsFromHost,
          { method: "POST", body: { level } },
        );
        this.#syncedLevels.set(serverId, snapshot);
      }
      this.#emitChanged();
      return this.list();
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  #scheduleMuteExpiry(): void {
    if (this.#muteExpiryTimer) clearTimeout(this.#muteExpiryTimer);
    this.#muteExpiryTimer = null;
    const expiry = this.#store.nextMuteExpiry();
    if (expiry === null) return;
    const delay = Math.min(Math.max(expiry - Date.now(), 0) + 1, 2_147_483_647);
    this.#muteExpiryTimer = setTimeout(() => {
      this.#scheduleMuteExpiry();
      this.#emitChanged();
    }, delay);
    this.#muteExpiryTimer.unref?.();
  }

  readonly reorder = Effect.fn("RemoteManager.reorder")(
    function* (
      this: RemoteServerManager,
      serverIds: string[],
    ): Effect.fn.Return<ServerSummary[], RemoteWorkflowError, RemoteRequest> {
      if (yield* this.#store.reorder(serverIds)) this.#emitChanged();
      return this.list();
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly join = Effect.fn("RemoteManager.join")(
    function* (
      this: RemoteServerManager,
      input: JoinServerInput,
    ): Effect.fn.Return<ServerSummary, RemoteWorkflowError, RemoteRequest> {
      const transport = this.#webrtcTransport;

      const invite = yield* remoteDecode(() => this.#parseInvite(input.inviteUrl));
      if (transport && !isLocalDevelopmentApi(invite.apiUrl)) {
        const preview = yield* transport.previewInvite(invite.token);
        if (preview.hostId !== invite.serverId)
          return yield* new RemoteWorkflowError({ cause: new Error(sourceText("error.remote.inviteHostMismatch")) });
        const publicKey = preview.devicePublicKey;
        const hostFingerprint = publicKey ? yield* remoteDecode(() => fingerprint(publicKey)) : "";
        if (
          !publicKey ||
          (hostFingerprint !== invite.fingerprint &&
            !(yield* followHostKeyHandovers({
              hostId: invite.serverId,
              trustedFingerprint: invite.fingerprint,
              advertisedPublicKey: publicKey,
              handovers: preview.keyHandovers,
              verify: verifyHostKeySignature,
            })))
        ) {
          return yield* new RemoteWorkflowError({
            cause: new Error(sourceText("error.remote.inviteIdentityMismatch")),
          });
        }
        const accepted = yield* transport
          .acceptInvite(invite.token)
          .pipe(Effect.catchIf(isOwnServerInvitation, () => Effect.succeed({ hostId: invite.serverId })));
        const serverOnThisComputer =
          accepted.hostId === this.#getLocalHostId()
            ? LOCAL_SERVER_ID
            : this.#thisComputerServers.has(accepted.hostId)
              ? accepted.hostId
              : null;
        if (serverOnThisComputer) {
          this.#store.setActiveServerId(serverOnThisComputer);
          yield* this.#store.persist();
          this.#emitChanged();
          return yield* remoteDecode(() => requiredServerSummary(this.list(), serverOnThisComputer));
        }
        if (accepted.hostId !== invite.serverId)
          return yield* new RemoteWorkflowError({
            cause: new Error(sourceText("error.remote.inviteAcceptedOtherHost")),
          });
        yield* this.#store.unhideHost(accepted.hostId);
        yield* this.#syncWebRtcHosts();
        const synchronized = this.#store.find(accepted.hostId);
        if (!synchronized || synchronized.fingerprint !== hostFingerprint) {
          return yield* new RemoteWorkflowError({
            cause: new Error(sourceText("error.remote.inviteIdentityChanged")),
          });
        }
        yield* this.#store.retireUnreadable(accepted.hostId);
        this.#store.setActiveServerId(accepted.hostId);
        this.#connections.setState(accepted.hostId, "connecting");
        yield* this.#store.persist();
        yield* transport.connect(accepted.hostId);
        this.#emitChanged();
        return yield* remoteDecode(() => requiredServerSummary(this.list(), accepted.hostId));
      }
      const verifiedIdentity = yield* this.#client.verifyIdentity(invite.apiUrl, invite.serverId, invite.fingerprint);
      const accountTicket = yield* this.#centralAccount
        .createTeamAuthTicket(invite.serverId)
        .pipe(toRemoteWorkflowError);
      const result = yield* requestJson(invite.apiUrl, TEAM_API_ROUTES.join.account, decodeJoinResult, {
        method: "POST",
        body: {
          inviteToken: invite.token,
          accountTicket,
        },
        ...this.#client.requestProtocol(verifiedIdentity.compatibility),
      }).pipe(
        Effect.mapError(
          (failure) =>
            new RemoteWorkflowError({
              cause:
                failure instanceof RemoteRequestError || failure instanceof RemoteProtocolError
                  ? failure
                  : failure.cause,
            }),
        ),
      );
      const stored: StoredRemoteServer = {
        id: invite.serverId,
        name: verifiedIdentity.serverName,
        apiUrl: invite.apiUrl,
        fingerprint: invite.fingerprint,
        publicKey: verifiedIdentity.publicKey,
        username: this.#centralAccount.getEmail().trim().toLowerCase(),
        encryptedToken: yield* remoteDecode(() => this.#store.sealToken(result.sessionToken)),
        remoteDesktopAvailable: false,
        logoVersion: verifiedIdentity.logoVersion,
        role: result.member.role,
      };
      this.#connections.setCompatibility(stored.id, verifiedIdentity.compatibility);
      this.#connections.clearIssue(stored.id);
      this.#connections.setState(stored.id, "online");
      stored.remoteDesktopAvailable = yield* this.#client.probeRemoteDesktop(stored);
      yield* this.#store.adopt(stored);
      this.#events.syncScopes();
      this.#emitChanged();
      yield* this.#events.restart(stored.id, true);
      return yield* remoteDecode(() => requiredServerSummary(this.list(), stored.id));
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly connectDevelopmentServer = Effect.fn("RemoteManager.connectDevelopmentServer")(
    function* (
      this: RemoteServerManager,
      input: DevelopmentRemoteServerConnection,
    ): Effect.fn.Return<ServerSummary, RemoteWorkflowError, RemoteRequest> {
      const adopted = this.#store.find(input.serverId);
      if (adopted?.transport === "webrtc-v2")
        return yield* remoteDecode(() => requiredServerSummary(this.list(), input.serverId));
      const verifiedIdentity = yield* this.#client.verifyIdentity(input.apiUrl, input.serverId, input.fingerprint);
      if (verifiedIdentity.publicKey !== input.publicKey || verifiedIdentity.serverName !== input.serverName) {
        return yield* new RemoteWorkflowError({ cause: new Error("The local development server identity changed.") });
      }
      const stored: StoredRemoteServer = {
        id: input.serverId,
        name: input.serverName,
        apiUrl: input.apiUrl,
        fingerprint: input.fingerprint,
        publicKey: input.publicKey,
        username: input.username,
        encryptedToken: yield* remoteDecode(() => this.#store.sealToken(input.sessionToken)),
        remoteDesktopAvailable: false,
        logoVersion: verifiedIdentity.logoVersion,
        role: input.role ?? "member",
      };
      this.#connections.setCompatibility(stored.id, verifiedIdentity.compatibility);
      this.#connections.clearIssue(stored.id);
      this.#connections.setState(stored.id, "online");
      stored.remoteDesktopAvailable = yield* this.#client.probeRemoteDesktop(stored);
      yield* this.#store.adopt(stored);
      this.#events.syncScopes();
      this.#emitChanged();
      yield* this.#events.restart(stored.id, true);
      return yield* remoteDecode(() => requiredServerSummary(this.list(), stored.id));
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  setThisComputerServers(serverIds: Iterable<string>): void {
    this.#thisComputerServers = new Set(serverIds);
    this.#emitChanged();
  }

  setRegisteredThisComputerServers(serverIds: Iterable<string>): void {
    this.#registeredThisComputerServers = new Set(serverIds);
    this.#emitChanged();
  }

  setThisComputerMembersListener(listener: (serverId: string) => void): void {
    this.#thisComputerMembersChanged = listener;
  }

  #membersChanged(serverId: string): Effect.Effect<void> {
    return Effect.sync(() => {
      if (this.#thisComputerServers.has(serverId)) this.#thisComputerMembersChanged(serverId);
    });
  }

  readonly attachLocalServer = Effect.fn("RemoteManager.attachLocalServer")(
    function* (
      this: RemoteServerManager,
      input: LocalServerAttachInput,
    ): Effect.fn.Return<ServerSummary, RemoteWorkflowError, RemoteRequest> {
      const verifiedIdentity = yield* this.#client.verifyIdentity(input.apiUrl, input.serverId, input.fingerprint);
      if (verifiedIdentity.publicKey !== input.publicKey)
        return yield* new RemoteWorkflowError({ cause: new Error(sourceText("error.remote.identityNotVerified")) });
      const result = yield* requestJson(input.apiUrl, TEAM_API_ROUTES.auth.login, decodeJoinResult, {
        method: "POST",
        body: { username: input.username, password: input.password },
        ...this.#client.requestProtocol(verifiedIdentity.compatibility),
      }).pipe(
        Effect.mapError(
          (failure) =>
            new RemoteWorkflowError({
              cause:
                failure instanceof RemoteRequestError || failure instanceof RemoteProtocolError
                  ? failure
                  : failure.cause,
            }),
        ),
      );
      const stored: StoredRemoteServer = {
        id: input.serverId,
        name: verifiedIdentity.serverName,
        apiUrl: input.apiUrl,
        fingerprint: input.fingerprint,
        publicKey: input.publicKey,
        username: input.username,
        encryptedToken: yield* remoteDecode(() => this.#store.sealToken(result.sessionToken)),
        remoteDesktopAvailable: false,
        logoVersion: verifiedIdentity.logoVersion,
        role: result.member.role,
      };
      this.#connections.setCompatibility(stored.id, verifiedIdentity.compatibility);
      this.#connections.clearIssue(stored.id);
      this.#connections.setState(stored.id, "online");
      yield* this.#store.attachLocal(stored);
      this.#events.syncScopes();
      this.#emitChanged();
      yield* this.#events.restart(stored.id, true);
      return yield* remoteDecode(() => requiredServerSummary(this.list(), stored.id));
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly detachLocalServer = Effect.fn("RemoteManager.detachLocalServer")(
    function* (
      this: RemoteServerManager,
      serverId: string,
      forget: boolean,
    ): Effect.fn.Return<void, RemoteWorkflowError> {
      const current = this.#store.find(serverId);
      if (!current) return;
      this.#clearServerConnectionState(serverId);
      if (forget) {
        this.#forgetPictures(serverId);
        yield* this.#store.remove(serverId);
      } else {
        const encryptedToken = yield* remoteDecode(() => this.#store.sealToken(""));
        yield* this.#store.attachLocal({ ...current, apiUrl: STOPPED_LOCAL_SERVER_URL, encryptedToken });
        this.#connections.setState(serverId, "offline");
        this.#events.suspendReconnect(serverId);
      }
      this.#emitChanged();
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly previewInvite = Effect.fn("RemoteManager.previewInvite")(
    function* (
      this: RemoteServerManager,
      input: JoinServerInput,
    ): Effect.fn.Return<InvitePreview, RemoteWorkflowError, RemoteRequest> {
      const transport = this.#webrtcTransport;

      const invite = yield* remoteDecode(() => this.#parseInvite(input.inviteUrl));
      if (transport && !isLocalDevelopmentApi(invite.apiUrl)) {
        const preview = yield* transport.previewInvite(invite.token);
        if (preview.hostId !== invite.serverId)
          return yield* new RemoteWorkflowError({ cause: new Error(sourceText("error.remote.inviteHostMismatch")) });
        const publicKey = preview.devicePublicKey;
        if (!publicKey || (yield* remoteDecode(() => fingerprint(publicKey))) !== invite.fingerprint) {
          return yield* new RemoteWorkflowError({
            cause: new Error(sourceText("error.remote.inviteIdentityMismatch")),
          });
        }
        return {
          serverId: preview.hostId,
          serverName: preview.hostName,
          apiHostname: new URL(invite.apiUrl).hostname,
          role: preview.role,
          expiresAt: new Date(preview.expiresAt).toISOString(),
          emailBound: preview.emailBound,
          permanent: preview.permanent,
        };
      }
      const identity = yield* this.#client.verifyIdentity(invite.apiUrl, invite.serverId, invite.fingerprint);
      const preview = yield* requestJson(invite.apiUrl, TEAM_API_ROUTES.join.invitationPreview, decodeInvitePreview, {
        method: "POST",
        body: { inviteToken: invite.token },
        ...this.#client.requestProtocol(identity.compatibility),
      }).pipe(
        Effect.mapError(
          (failure) =>
            new RemoteWorkflowError({
              cause:
                failure instanceof RemoteRequestError || failure instanceof RemoteProtocolError
                  ? failure
                  : failure.cause,
            }),
        ),
      );
      return {
        serverId: invite.serverId,
        serverName: identity.serverName,
        apiHostname: new URL(invite.apiUrl).hostname,
        ...preview,
      };
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly login = Effect.fn("RemoteManager.login")(
    function* (
      this: RemoteServerManager,
      input: LoginServerInput,
    ): Effect.fn.Return<ServerSummary, RemoteWorkflowError, RemoteRequest> {
      const server = yield* remoteDecode(() => this.#store.require(input.serverId));
      this.#connections.setState(server.id, "connecting");
      this.#emitChanged();
      const attempt0 = yield* Effect.gen({ self: this }, function* () {
        const identity = yield* this.#client.verifyIdentity(server.apiUrl, server.id, server.fingerprint);
        const accountTicket = yield* this.#centralAccount.createTeamAuthTicket(server.id).pipe(toRemoteWorkflowError);
        const result = yield* requestJson(server.apiUrl, TEAM_API_ROUTES.auth.account, decodeJoinResult, {
          method: "POST",
          body: { accountTicket },
          ...this.#client.requestProtocol(identity.compatibility),
        }).pipe(
          Effect.mapError(
            (failure) =>
              new RemoteWorkflowError({
                cause:
                  failure instanceof RemoteRequestError || failure instanceof RemoteProtocolError
                    ? failure
                    : failure.cause,
              }),
          ),
        );
        this.#connections.setCompatibility(server.id, identity.compatibility);
        this.#connections.clearIssue(server.id);
        const signedIn = yield* this.#store.update(server.id, {
          username: this.#centralAccount.getEmail().trim().toLowerCase(),
          role: result.member.role,
          encryptedToken: yield* remoteDecode(() => this.#store.sealToken(result.sessionToken)),
          name: identity.serverName,
          logoVersion: identity.logoVersion,
        });
        this.#connections.setState(server.id, "online");
        yield* this.#events.restart(server.id, true);
        if (signedIn) {
          yield* this.#client.probeRemoteDesktop(signedIn).pipe(
            Effect.flatMap((remoteDesktopAvailable) => this.#store.update(server.id, { remoteDesktopAvailable })),
            Effect.catch(() => Effect.void),
          );
        }
      }).pipe(Effect.result);
      if (Result.isFailure(attempt0)) {
        const error = attempt0.failure.cause;
        this.#connections.reportError(server.id, error, "error");
        return yield* new RemoteWorkflowError({ cause: error });
      }
      this.#emitChanged();
      return yield* remoteDecode(() => requiredServerSummary(this.list(), server.id));
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly retryConnection = Effect.fn("RemoteManager.retryConnection")(
    function* (
      this: RemoteServerManager,
      serverId: string,
    ): Effect.fn.Return<ServerSummary, RemoteWorkflowError, RemoteRequest> {
      const transport = this.#webrtcTransport;

      const server = yield* remoteDecode(() => this.#store.require(serverId));
      if (
        this.#connections.hostedSleepFor(serverId) === "sleeping" ||
        this.#connections.statusFor(serverId).hostedIssue
      ) {
        this.#clearHostedStart(serverId);
        this.#hostedStartExpired.delete(serverId);
        yield* this.#wakeHostedServer(serverId);
      }
      const blockedState = this.#connections.hasIssue(serverId)
        ? (this.#connections.stateFor(serverId) ?? "error")
        : "error";
      const online = this.#connections.stateFor(serverId) === "online" && !this.#connections.hasIssue(serverId);
      const attempt1 = yield* Effect.gen({ self: this }, function* () {
        if (server.transport === "webrtc-v2") {
          if (!transport)
            return yield* new RemoteWorkflowError({ cause: new Error(sourceText("error.remote.webRtcUnavailable")) });
          this.#events.resumeReconnect(serverId);
          if (!online || !transport.isConnected(serverId)) {
            this.#connections.setState(serverId, "connecting");
            this.#emitChanged();
          }
          yield* transport.retry(serverId);
          if (this.#connections.stateFor(serverId) === "connecting" && transport.isConnected(serverId)) {
            const hostRestart = this.#connections.hostRestartFor(serverId);
            this.#markConnected(serverId, true);
            this.#connections.setHostRestart(serverId, hostRestart);
            const capabilityRead = this.#connections.startCapabilityRead(serverId);
            this.#emitChanged();
            this.#background(this.#owned(this.#readCapabilities(server, capabilityRead)));
          }
          return yield* remoteDecode(() => requiredServerSummary(this.list(), serverId));
        }
        if (online) return yield* remoteDecode(() => requiredServerSummary(this.list(), serverId));
        this.#connections.setState(serverId, "connecting");
        this.#emitChanged();
        yield* this.#client.ensureCompatibility(server, true);
        yield* this.#events.restart(serverId, true);
      }).pipe(Effect.result);
      if (Result.isFailure(attempt1)) {
        const error = attempt1.failure.cause;
        this.#connections.reportError(serverId, error, blockedState);
        if (!this.#events.isReconnectSuspended(serverId)) yield* this.#events.restart(serverId);
        return yield* new RemoteWorkflowError({ cause: error });
      } else if (attempt1.success !== undefined) return attempt1.success;
      return yield* remoteDecode(() => requiredServerSummary(this.list(), serverId));
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly remove = Effect.fn("RemoteManager.remove")(
    function* (
      this: RemoteServerManager,
      serverId: string,
    ): Effect.fn.Return<void, RemoteWorkflowError, RemoteRequest> {
      const transport = this.#webrtcTransport;

      if (serverId === LOCAL_SERVER_ID)
        return yield* new RemoteWorkflowError({ cause: new Error(sourceText("error.remote.localServerRemove")) });
      const server = this.#store.find(serverId);
      if (server?.transport === "webrtc-v2") {
        if (!transport)
          return yield* new RemoteWorkflowError({ cause: new Error(sourceText("error.remote.webRtcUnavailable")) });
        if (server.role === "owner") yield* transport.removeOwnedHost(serverId);
        else yield* transport.leaveHost(serverId);
        yield* transport.disconnect(serverId).pipe(Effect.catch(() => Effect.void));
      } else if (server && this.#connections.compatibilityFor(serverId)?.negotiatedProtocol) {
        const path = this.supportsCapability(serverId, TEAM_MEMBER_LEAVE_CAPABILITY)
          ? TEAM_API_ROUTES.team.leave
          : TEAM_API_ROUTES.auth.logout;
        yield* this.request(serverId, path, decodeVoid, { method: "POST" }).pipe(Effect.catch(() => Effect.void));
      }
      this.#clearServerConnectionState(serverId);
      this.#forgetPictures(serverId);
      yield* this.#store.remove(serverId);
      this.#emitChanged();
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  hostedServerStarting(serverId: string, server?: Parameters<typeof hostedStartStep>[0]): void {
    if (this.#stopping || !this.#store.has(serverId) || this.#connections.stateFor(serverId) === "online") return;
    this.#hostedStartRevision.set(serverId, (this.#hostedStartRevision.get(serverId) ?? 0) + 1);
    if (this.#connections.statusFor(serverId).hostedIssue === "plan_ended") this.#events.resumeReconnect(serverId);
    this.#hostedStartExpired.delete(serverId);
    this.#connections.setHostedIssue(serverId, null);
    if (!this.#hostedStartAt.has(serverId)) {
      this.#hostedStartAt.set(serverId, Date.now());
      this.#scheduleHostedStartRead(serverId);
    }
    this.#events.setHostStarting(serverId, true);
    this.#webrtcTransport?.setWaitForHost(serverId, true);
    const sleepChanged = this.#connections.setHostedSleep(serverId, "waking");
    const known = this.#connections.statusFor(serverId).hostedStart;
    const step = (server && hostedStartStep(server)) ?? known?.step;
    const movingTo = server ? server.movingTo : known?.movingTo;
    if (this.#applyHostedStartStep(serverId, step ?? "machine", movingTo) || sleepChanged) this.#emitChanged();
  }

  #applyHostedStartStep(serverId: string, step: HostedServerStartStep, movingTo?: BillingPlanId): boolean {
    const startedAt = this.#hostedStartAt.get(serverId);
    if (startedAt === undefined) return false;
    if (step !== "openbot") this.#hostedRunningSince.delete(serverId);
    else if (!this.#hostedRunningSince.has(serverId)) this.#hostedRunningSince.set(serverId, Date.now());
    const runningSince = this.#hostedRunningSince.get(serverId);
    if (runningSince !== undefined && Date.now() - runningSince >= HOSTED_HOST_READY_LIMIT_MS) {
      this.#expireHostedStart(serverId);
      return false;
    }
    return this.#connections.setHostedStart(serverId, { step, startedAt, ...(movingTo ? { movingTo } : {}) });
  }

  #scheduleHostedStartRead(serverId: string): void {
    clearTimeout(this.#hostedStartTimers.get(serverId));
    this.#hostedStartTimers.set(
      serverId,
      setTimeout(() => {
        this.#hostedStartTimers.delete(serverId);
        Effect.runFork(
          Effect.forkIn(
            this.#owned(this.#readHostedStart(serverId)).pipe(Effect.catch(() => Effect.void)),
            this.#scope,
          ),
        );
      }, HOSTED_START_POLL_MS),
    );
  }

  readonly #readHostedStart = Effect.fn("RemoteManager.readHostedStart")(function* (
    this: RemoteServerManager,
    serverId: string,
  ) {
    const hosted = this.#hostedServers;
    if (!hosted || this.#stopping || !this.#hostedStartAt.has(serverId)) return;
    const revision = this.#hostedStartRevision.get(serverId) ?? 0;
    const status = yield* hosted.status(serverId).pipe(Effect.catch(() => Effect.succeed(null)));
    if (this.#stopping || !this.#hostedStartAt.has(serverId) || this.#connections.stateFor(serverId) === "online")
      return;
    if (!this.#store.has(serverId)) {
      this.#clearHostedStart(serverId);
      this.#events.setHostStarting(serverId, false);
      this.#connections.setHostedSleep(serverId, null);
      return;
    }
    if ((this.#hostedStartRevision.get(serverId) ?? 0) !== revision) {
      this.#scheduleHostedStartRead(serverId);
      return;
    }
    const failedReads = status ? 0 : (this.#hostedFailedReads.get(serverId) ?? 0) + 1;
    this.#hostedFailedReads.set(serverId, failedReads);
    if (failedReads >= HOSTED_START_FAILED_READS) {
      this.#expireHostedStart(serverId);
      return;
    }
    const step = status && !status.sleeping ? hostedStartStep(status) : null;
    if (status && !step) {
      this.#clearHostedStart(serverId);
      this.#events.setHostStarting(serverId, false);
      if (status.sleeping) {
        this.#connections.setHostedSleep(serverId, "sleeping");
      } else {
        this.#connections.setHostedSleep(serverId, null);
        this.#connections.setHostedIssue(serverId, status.error === "plan_ended" ? "plan_ended" : "wake_failed");
        if (status.error === "plan_ended") this.#events.suspendReconnect(serverId);
      }
      this.#emitChanged();
      return;
    }
    if (step === "provider_limit" || status?.state === "stopped")
      yield* Effect.forkIn(hosted.wake(serverId).pipe(Effect.ignore), this.#scope);
    if (step && this.#applyHostedStartStep(serverId, step, status?.movingTo)) this.#emitChanged();
    if (this.#hostedStartAt.has(serverId)) this.#scheduleHostedStartRead(serverId);
  });

  #wakeHostedServer(serverId: string): Effect.Effect<void> {
    const hosted = this.#hostedServers;
    if (!hosted || this.#stopping || this.#hostedWakePending.has(serverId)) return Effect.void;
    this.#hostedWakePending.add(serverId);
    const revision = this.#hostedStartRevision.get(serverId) ?? 0;
    const failed = (issue: HostedServerIssue = "wake_failed") => {
      if (
        this.#stopping ||
        !this.#store.has(serverId) ||
        this.#connections.stateFor(serverId) === "online" ||
        (this.#hostedStartRevision.get(serverId) ?? 0) !== revision
      )
        return;
      this.#clearHostedStart(serverId);
      this.#connections.setHostedSleep(serverId, null);
      this.#connections.setHostedIssue(serverId, issue);
      if (issue === "plan_ended") this.#events.suspendReconnect(serverId);
      this.#emitChanged();
    };
    this.#connections.setHostedSleep(serverId, "waking");
    this.#emitChanged();
    return Effect.forkIn(
      this.#owned(
        hosted.wake(serverId).pipe(
          Effect.tap((server) =>
            Effect.sync(() => {
              if (WAKE_RECONNECT_STATES.has(server.state)) this.hostedServerStarting(serverId);
              else failed();
            }),
          ),
          Effect.catch((failure) =>
            Effect.sync(() =>
              failed(isDynamicRecord(failure.cause) && failure.cause.status === 402 ? "plan_ended" : "wake_failed"),
            ),
          ),
          Effect.ensuring(Effect.sync(() => this.#hostedWakePending.delete(serverId))),
        ),
      ),
      this.#scope,
    ).pipe(Effect.asVoid);
  }

  #checkHostedServer(serverId: string, wake: boolean): Effect.Effect<void> {
    return Effect.forkIn(
      this.#owned(this.#checkHostedServerEffect(serverId, wake).pipe(Effect.catch(() => Effect.void))),
      this.#scope,
    ).pipe(Effect.asVoid);
  }

  readonly #checkHostedServerEffect = Effect.fn("RemoteManager.checkHostedServer")(function* (
    this: RemoteServerManager,
    serverId: string,
    wake: boolean,
  ) {
    const hosted = this.#hostedServers;
    if (!hosted) return;
    const revision = this.#hostedStartRevision.get(serverId) ?? 0;
    const availability = yield* hosted.unavailable(serverId, wake);
    if (
      this.#stopping ||
      this.#hostedWakePending.has(serverId) ||
      (this.#hostedStartRevision.get(serverId) ?? 0) !== revision
    )
      return;
    if (availability === "waking" || this.#hostedStartAt.has(serverId) || !this.#store.has(serverId)) return;
    if (this.#connections.stateFor(serverId) === "online") return;
    this.#connections.setHostedSleep(serverId, availability === "sleeping" ? "sleeping" : null);
    if (availability === "ended") {
      this.#connections.setHostedIssue(serverId, "plan_ended");
      this.#events.suspendReconnect(serverId);
    }
    this.#emitChanged();
  });

  #awaitsHostedStart(serverId: string): boolean {
    return this.#hostedStartAt.has(serverId);
  }

  #clearHostedStart(serverId: string): void {
    clearTimeout(this.#hostedStartTimers.get(serverId));
    this.#hostedStartTimers.delete(serverId);
    this.#hostedStartAt.delete(serverId);
    this.#hostedRunningSince.delete(serverId);
    this.#hostedFailedReads.delete(serverId);
    this.#connections.setHostedStart(serverId, null);
    this.#webrtcTransport?.setWaitForHost(serverId, false);
  }

  #expireHostedStart(serverId: string): void {
    this.#clearHostedStart(serverId);
    if (!this.#store.has(serverId) || this.#connections.stateFor(serverId) === "online") return;
    this.#hostedStartExpired.add(serverId);
    this.#events.setHostStarting(serverId, false);
    this.#connections.setHostedSleep(serverId, null);
    this.#connections.setHostedIssue(serverId, "start_timeout");
    this.#emitChanged();
  }

  #clearServerConnectionState(serverId: string): void {
    this.#hostWaitReported.delete(serverId);
    this.#hostedStartRevision.set(serverId, (this.#hostedStartRevision.get(serverId) ?? 0) + 1);
    this.#clearHostedStart(serverId);
    this.#hostedStartExpired.delete(serverId);
    this.#events.forget(serverId);
    this.sync.forget(serverId);
    this.#refresh.forget(serverId);
    this.#connections.forget(serverId);
    this.#client.forget(serverId);
    this.#knownRules.delete(serverId);
    this.#presence.forget(serverId);
    this.#attachments.forget(serverId);
    this.#attachmentPreviews.forget(serverId);
    this.#attachmentPieces.forget(serverId);
  }

  #forgetPictures(serverId: string): void {
    this.#background(this.#owned(this.#pictures.forget(serverId)));
  }

  request<T>(
    serverId: string,
    path: string,
    decoder: ResponseDecoder<T>,
    init: RemoteRequestInit = {},
  ): Effect.Effect<T, RemoteWorkflowError> {
    return this.#owned(RemoteRequest.use((service) => service.request(serverId, path, decoder, init))).pipe(
      Effect.withSpan("RemoteManager.request"),
    );
  }

  readonly duplicateAgent = Effect.fn("RemoteManager.duplicateAgent")(
    function* (
      this: RemoteServerManager,
      agentId: string,
      serverId = this.#store.activeServerId,
    ): Effect.fn.Return<DuplicateAgentResult, RemoteWorkflowError, RemoteRequest> {
      const duplicate = this.#duplicateIds([serverId, agentId]);
      return yield* this.request(
        serverId,
        TEAM_API_ROUTES.agent.duplicate(agentId),
        decodeDuplicateAgentResultFromHost,
        { method: "POST", body: { operationId: duplicate.id }, timeoutMs: REMOTE_DUPLICATION_TIMEOUT_MS },
      ).pipe(
        Effect.catch(({ cause: error }) =>
          Effect.suspend(() => {
            if (!(error instanceof RemoteRequestError && error.status >= 400 && error.status < 500)) duplicate.failed();
            return Effect.fail(new RemoteWorkflowError({ cause: error }));
          }),
        ),
      );
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  listAgentConversationReads(
    serverId = this.#store.activeServerId,
  ): Effect.Effect<Record<string, ConversationReadState>, RemoteWorkflowError> {
    return this.sync.settledOrRequest(
      serverId,
      "messages",
      "conversation-reads",
      () => this.sync.conversationReadRecord(serverId),
      () => this.request(serverId, TEAM_API_ROUTES.agents.conversationReads, decodeConversationReadStates),
    );
  }

  readAgentConversation(
    agentId: string,
    serverId = this.#store.activeServerId,
  ): Effect.Effect<ConversationWithReadState, RemoteWorkflowError> {
    return this.request(serverId, TEAM_API_ROUTES.agent.conversation(agentId), decodeConversationWithReadState);
  }

  readAgentConversationPage(
    agentId: string,
    anchor: ConversationPageAnchor = { type: "latest" },
    limit = 50,
    serverId = this.#store.activeServerId,
    openingChat = false,
  ): Effect.Effect<ConversationPage, RemoteWorkflowError> {
    return this.request(
      serverId,
      feedbackChatPath(
        `${TEAM_API_ROUTES.agent.conversationPage(agentId)}${pageQuery(anchor, limit)}`,
        openingChat && this.supportsCapability(serverId, FEEDBACK_CHECK_CAPABILITY),
      ),
      decodeConversationPageFromHost,
    );
  }

  searchAgentConversationMessages(
    query: string,
    agentId?: string,
    cursor?: string,
    limit = 100,
    serverId = this.#store.activeServerId,
    includeSideThreads = false,
  ): Effect.Effect<ConversationSearchPage, RemoteWorkflowError> {
    if (includeSideThreads && this.supportsCapability(serverId, THREAD_MESSAGE_SEARCH_CAPABILITY)) {
      const body: ThreadMessageSearchRequest = {
        query,
        agentId: agentId ?? null,
        cursor: cursor ?? null,
        limit: Math.min(Math.max(limit, 1), THREAD_MESSAGE_SEARCH_PAGE_LIMIT),
      };
      return this.request(serverId, THREAD_MESSAGE_SEARCH_ROUTES.search, decodeThreadMessageSearchResponse, {
        method: "POST",
        body,
      });
    }
    const parameters = new URLSearchParams({ q: query, limit: String(limit) });
    if (agentId) parameters.set("botId", agentId);
    if (cursor) parameters.set("cursor", cursor);
    return this.request(
      serverId,
      `${TEAM_API_ROUTES.messages.search}?${parameters.toString()}`,
      decodeConversationSearchPageFromHost,
    );
  }

  markAgentConversationRead(
    input: MarkConversationReadInput,
    serverId = this.#store.activeServerId,
  ): Effect.Effect<ConversationReadState, RemoteWorkflowError> {
    return this.request(serverId, TEAM_API_ROUTES.agent.conversationRead(input.agentId), decodeConversationReadState, {
      method: "POST",
      body: { throughMessageId: input.throughMessageId },
    });
  }

  getPresence(serverId = this.#store.activeServerId): TeamPresenceSnapshot {
    return this.#withMemberChatColors(serverId, this.#presence.get(serverId));
  }

  getPresenceFor(serverId: string): Effect.Effect<TeamPresenceSnapshot, RemoteWorkflowError> {
    return this.#owned(this.#presence.refresh(serverId)).pipe(
      Effect.map((snapshot) => this.#withMemberChatColors(serverId, snapshot)),
    );
  }

  #withMemberChatColors(serverId: string, snapshot: TeamPresenceSnapshot): TeamPresenceSnapshot {
    return { ...snapshot, members: this.#refresh.withMemberChatColors(serverId, snapshot.members) };
  }

  readonly refreshIdentity = Effect.fn("RemoteManager.refreshIdentity")(
    function* (
      this: RemoteServerManager,
      serverId: string,
    ): Effect.fn.Return<ServerSummary, RemoteWorkflowError, RemoteRequest> {
      const transport = this.#webrtcTransport;

      const server = yield* remoteDecode(() => this.#store.require(serverId));
      if (server.transport === "webrtc-v2" && transport) {
        yield* this.#syncWebRtcHosts();
        yield* this.#client.ensureCompatibility(server, true);
        this.#connections.clearIssue(serverId);
        this.#emitChanged();
        return yield* remoteDecode(() => requiredServerSummary(this.list(), serverId));
      }
      const identity = yield* this.#client.verifyIdentity(server.apiUrl, server.id, server.fingerprint);
      this.#connections.setCompatibility(server.id, identity.compatibility);
      this.#connections.clearIssue(server.id);
      yield* this.#store.update(server.id, { name: identity.serverName, logoVersion: identity.logoVersion });
      this.#emitChanged();
      return yield* remoteDecode(() => requiredServerSummary(this.list(), server.id));
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly applyAppearance = Effect.fn("RemoteManager.applyAppearance")(
    function* (
      this: RemoteServerManager,
      serverId: string,
      appearance: ServerAppearance | null,
    ): Effect.fn.Return<ServerSummary, RemoteWorkflowError> {
      yield* this.#store.update(serverId, { appearance });
      this.#emitChanged();
      return yield* remoteDecode(() => requiredServerSummary(this.list(), serverId));
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  listMembers(serverId: string): Effect.Effect<TeamMemberSummary[], RemoteWorkflowError> {
    return this.#owned(this.#team.listMembers(serverId)).pipe(
      Effect.map((members) => this.#refresh.withMemberChatColors(serverId, members)),
    );
  }

  updateMember(serverId: string, input: UpdateTeamMemberInput): Effect.Effect<TeamMemberSummary, RemoteWorkflowError> {
    return this.#owned(
      this.#team.updateMember(serverId, input).pipe(Effect.ensuring(this.#membersChanged(serverId))),
    ).pipe(Effect.map((member) => this.#refresh.withMemberChatColors(serverId, [member])[0] ?? member));
  }

  removeMember(serverId: string, memberId: string): Effect.Effect<void, RemoteWorkflowError> {
    return this.#owned(
      this.#team.removeMember(serverId, memberId).pipe(Effect.ensuring(this.#membersChanged(serverId))),
    );
  }

  listInvites(serverId: string): Effect.Effect<TeamInviteSummary[], RemoteWorkflowError> {
    return this.#owned(this.#team.listInvites(serverId));
  }

  revokeInvite(serverId: string, inviteId: string): Effect.Effect<void, RemoteWorkflowError> {
    return this.#owned(this.#team.revokeInvite(serverId, inviteId));
  }

  createInvite(
    serverId: string,
    input: { role: "admin" | "member"; email?: string; permanent?: boolean },
  ): Effect.Effect<InviteSummary, RemoteWorkflowError> {
    return this.#owned(this.#team.createInvite(serverId, input));
  }

  readonly setTyping = Effect.fn("RemoteManager.setTyping")(function* (
    this: RemoteServerManager,
    input: SetTeamTypingInput,
    serverId = this.#store.activeServerId,
  ) {
    const server = this.#store.find(serverId);
    if (server?.transport === "webrtc-v2") {
      const transport = this.#webrtcTransport;
      if (transport)
        yield* Effect.forkIn(
          this.#owned(transport.setTyping(serverId, input.agentId, input.typing).pipe(Effect.catch(() => Effect.void))),
          this.#scope,
        );
      return;
    }
    this.#events.send(serverId, { type: "team-typing", ...input });
  }).bind(this);

  listDirectThreads(serverId = this.#store.activeServerId): Effect.Effect<DirectThreadSummary[], RemoteWorkflowError> {
    return this.request(serverId, TEAM_API_ROUTES.direct.threads, decodeDirectThreadSummaries);
  }

  readDirectConversation(
    memberId: string,
    serverId = this.#store.activeServerId,
  ): Effect.Effect<DirectConversationSnapshot, RemoteWorkflowError> {
    return this.request(serverId, TEAM_API_ROUTES.direct.conversation(memberId), decodeDirectConversationSnapshot);
  }

  readDirectConversationPage(
    memberId: string,
    anchor: DirectConversationPageAnchor = { type: "latest" },
    limit = 50,
    serverId = this.#store.activeServerId,
  ): Effect.Effect<DirectConversationPage, RemoteWorkflowError> {
    return this.request(
      serverId,
      `${TEAM_API_ROUTES.direct.conversationPage(memberId)}${pageQuery(anchor, limit)}`,
      decodeDirectConversationPage,
    );
  }

  sendDirectMessage(
    input: SendDirectMessageInput,
    serverId = this.#store.activeServerId,
  ): Effect.Effect<DirectMessage, RemoteWorkflowError> {
    return this.request(serverId, TEAM_API_ROUTES.direct.messages, decodeDirectMessage, {
      method: "POST",
      body: input,
    });
  }

  markDirectRead(
    input: MarkDirectReadInput,
    serverId = this.#store.activeServerId,
  ): Effect.Effect<DirectConversationReadState, RemoteWorkflowError> {
    return this.request(
      serverId,
      TEAM_API_ROUTES.direct.conversationRead(input.memberId),
      decodeDirectConversationReadState,
      { method: "POST", body: { throughSequence: input.throughSequence } },
    );
  }

  readonly setDirectTyping = Effect.fn("RemoteManager.setDirectTyping")(function* (
    this: RemoteServerManager,
    input: DirectTypingInput,
    serverId = this.#store.activeServerId,
  ) {
    const server = this.#store.find(serverId);
    if (server?.transport === "webrtc-v2") {
      const transport = this.#webrtcTransport;
      if (transport)
        yield* Effect.forkIn(
          this.#owned(
            transport.setDirectTyping(serverId, input.memberId, input.typing).pipe(Effect.catch(() => Effect.void)),
          ),
          this.#scope,
        );
      return;
    }
    this.#events.send(serverId, {
      type: "team-direct-typing",
      recipientMemberId: input.memberId,
      typing: input.typing,
    });
  }).bind(this);

  readonly setWorkflowSpot = Effect.fn("RemoteManager.setWorkflowSpot")(function* (
    this: RemoteServerManager,
    serverId: string,
    input: WorkflowSpotInput,
  ) {
    if (!this.supportsCapability(serverId, WORKFLOW_PRESENCE_CAPABILITY)) return;
    const control: WorkflowSpotControl = { type: WORKFLOW_SPOT_CONTROL, ...input };
    if (this.#store.find(serverId)?.transport === "webrtc-v2") {
      const transport = this.#webrtcTransport;
      if (!transport) return;
      const sending = this.#workflowSpotSends.has(serverId);
      this.#workflowSpotSends.set(serverId, control);
      if (!sending) yield* Effect.forkIn(this.#owned(this.#sendWorkflowSpots(transport, serverId)), this.#scope);
      return;
    }
    this.#events.sendWorkflowSpot(serverId, control);
  }).bind(this);

  readonly #sendWorkflowSpots = Effect.fn("RemoteManager.sendWorkflowSpots")(function* (
    this: RemoteServerManager,
    transport: TeamWebRtcClientTransport,
    serverId: string,
  ) {
    const sends = this.#workflowSpotSends;
    const drain = Effect.gen(function* () {
      for (let control = sends.get(serverId); control; control = sends.get(serverId)) {
        sends.set(serverId, null);
        yield* transport.setWorkflowSpot(serverId, control).pipe(Effect.catch(() => Effect.void));
      }
      sends.delete(serverId);
    });
    yield* drain.pipe(Effect.onInterrupt(() => Effect.sync(() => sends.delete(serverId))));
  }).bind(this);

  checkRemoteDesktopSetup(serverId: string) {
    if (!this.supportsCapability(serverId, REMOTE_DESKTOP_SETUP_CAPABILITY))
      throw new Error(sourceText("error.remote.desktopSetupHostUpdate"));
    return this.request(serverId, TEAM_API_ROUTES.remoteScreen.setup, decodeRemoteDesktopSetupFromHost, {
      method: "POST",
      body: {},
    });
  }

  testRemoteDesktop(input: RemoteDesktopTestInput) {
    if (!this.supportsCapability(input.serverId, REMOTE_DESKTOP_SETUP_CAPABILITY))
      throw new Error(sourceText("error.remote.desktopTestHostUpdate"));
    return this.request(input.serverId, TEAM_API_ROUTES.remoteScreen.test, decodeRemoteDesktopTestFromHost, {
      method: "POST",
      body: { sessionId: input.sessionId, action: input.action },
    });
  }

  readonly createRemoteDesktopSession = Effect.fn("RemoteManager.createRemoteDesktopSession")(
    function* (
      this: RemoteServerManager,
      serverId: string,
    ): Effect.fn.Return<RemoteDesktopSession, RemoteWorkflowError, RemoteRequest> {
      const viewerProxy = this.#remoteViewerProxy;
      const webRtc = (yield* remoteDecode(() => this.#store.require(serverId))).transport === "webrtc-v2";
      const session = yield* this.request(serverId, TEAM_API_ROUTES.remoteScreen.sessions, decodeRemoteDesktopSession, {
        method: "POST",
        body: {},
        ...(webRtc ? {} : { timeoutMs: REMOTE_DESKTOP_SESSION_HTTP_TIMEOUT_MS }),
      });
      if (!webRtc) return session;
      if (!viewerProxy)
        return yield* new RemoteWorkflowError({
          cause: new Error(sourceText("error.remote.viewerProxyUnavailable")),
        });
      return {
        ...session,
        viewerUrl: yield* viewerProxy.viewerUrl(serverId, TEAM_API_ROUTES.remoteScreen.viewer(session.id)),
      };
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly fetchRemoteViewerResource = Effect.fn("RemoteManager.fetchRemoteViewerResource")(
    function* (
      this: RemoteServerManager,
      serverId: string,
      path: string,
      init: RequestInit,
    ): Effect.fn.Return<Response, RemoteWorkflowError, RemoteRequest> {
      const server = yield* remoteDecode(() => this.#store.require(serverId));
      if (server.transport !== "webrtc-v2")
        return yield* new RemoteWorkflowError({
          cause: new Error(sourceText("error.remote.viewerTransportInvalid")),
        });
      return yield* this.#client.fetch(server, new URL(path, server.apiUrl), init, false);
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly openBrowserViewStream = Effect.fn("RemoteManager.openBrowserViewStream")(
    function* (
      this: RemoteServerManager,
      serverId: string,
      tabId: string,
    ): Effect.fn.Return<{ sessionId: string; url: string; protocols: string[] }, RemoteWorkflowError, RemoteRequest> {
      const viewerProxy = this.#remoteViewerProxy;

      const server = yield* remoteDecode(() => this.#store.require(serverId));
      const session = yield* this.request(
        serverId,
        TEAM_API_ROUTES.browser.viewSessions,
        decodeBrowserViewSessionResponse,
        { method: "POST", body: { tabId } },
      );
      if (server.transport === "webrtc-v2") {
        const attempt3 = yield* Effect.gen({ self: this }, function* () {
          if (!viewerProxy)
            return yield* new RemoteWorkflowError({
              cause: new Error(sourceText("error.remote.viewerProxyUnavailable")),
            });
          const url = new URL(yield* viewerProxy.viewerUrl(serverId, session.streamPath));
          url.protocol = "ws:";
          return { sessionId: session.id, url: url.toString(), protocols: [] };
        }).pipe(Effect.result);
        if (Result.isFailure(attempt3)) {
          const error = attempt3.failure.cause;
          yield* this.closeBrowserViewSession(serverId, session.id).pipe(Effect.catch(() => Effect.void));
          return yield* new RemoteWorkflowError({ cause: error });
        } else return attempt3.success;
      }
      const url = new URL(session.streamPath, server.apiUrl);
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      return {
        sessionId: session.id,
        url: url.toString(),
        protocols: [`openbot-token.${this.#store.token(server)}`],
      };
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  closeBrowserViewSession(serverId: string, sessionId: string): Effect.Effect<void, RemoteWorkflowError> {
    return this.request(serverId, TEAM_API_ROUTES.browser.viewSession(sessionId), decodeVoid, { method: "DELETE" });
  }

  closeRemoteDesktopSession(serverId: string, sessionId: string): Effect.Effect<void, RemoteWorkflowError> {
    return this.request(serverId, TEAM_API_ROUTES.remoteScreen.session(sessionId), decodeVoid, { method: "DELETE" });
  }

  selectRemoteDesktopDisplay(serverId: string, displayId: string): Effect.Effect<void, RemoteWorkflowError> {
    return this.request(serverId, TEAM_API_ROUTES.remoteScreen.display, decodeVoid, {
      method: "PUT",
      body: { displayId },
    });
  }

  readonly uploadAttachment = Effect.fn("RemoteManager.uploadAttachment")(
    function* (
      this: RemoteServerManager,
      name: string,
      mimeType: string,
      bytes: Uint8Array,
      serverId = this.#store.activeServerId,
      requestId?: string,
    ): Effect.fn.Return<DraftAttachment, RemoteWorkflowError, RemoteRequest> {
      const server = yield* remoteDecode(() => this.#store.require(serverId));
      const keep = this.#attachments.holdUpload(server.id);
      const url = new URL(TEAM_API_ROUTES.attachments, server.apiUrl);
      url.searchParams.set("name", name);
      url.searchParams.set("mime", mimeType || "application/octet-stream");
      const response = yield* this.#client.fetch(
        server,
        url,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/octet-stream",
          },
          body:
            bytes.buffer instanceof ArrayBuffer
              ? Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
              : Buffer.from(bytes),
        },
        true,
        undefined,
        undefined,
        requestId === undefined ? undefined : this.#importProgress(serverId, requestId),
      );
      const json = yield* remoteCall(() => response.json());
      const draft = yield* remoteDecode(() =>
        addRemotePreviewUrls(
          decodeDraftAttachment(decodeTeamProtocolV1CurrentHttpResponse("POST", url.pathname, response.status, json)),
          server.id,
        ),
      );
      if (draft.size === bytes.byteLength) keep(draft.id, { bytes, name: draft.name, mimeType: draft.mimeType });
      return draft;
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  finishAttachmentDraft(serverId: string, draftId: string, fileId?: string): void {
    this.#attachments.finishDraft(serverId, draftId, fileId);
  }

  readonly stageAgentImport = Effect.fn("RemoteManager.stageAgentImport")(
    function* (
      this: RemoteServerManager,
      serverId: string,
      bytes: Uint8Array,
    ): Effect.fn.Return<AgentImportPreview, RemoteWorkflowError, RemoteRequest> {
      const server = yield* remoteDecode(() => this.#store.require(serverId));
      const url = new URL(AGENT_IMPORT_ROUTES.stage, server.apiUrl);
      const response = yield* this.#client.fetch(
        server,
        url,
        { method: "POST", headers: { "Content-Type": "application/zip" }, body: Buffer.from(bytes) },
        true,
        AGENT_IMPORT_UPLOAD_TIMEOUT_MS,
      );
      const value = yield* remoteCall(() => response.json());
      return yield* remoteDecode(() => decodeRemoteAgentImportPreview(value));
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly stageAgentImportInParts = Effect.fn("RemoteManager.stageAgentImportInParts")(
    function* (
      this: RemoteServerManager,
      serverId: string,
      path: string,
      size: number,
    ): Effect.fn.Return<AgentImportPreview, RemoteWorkflowError, RemoteRequest> {
      const server = yield* remoteDecode(() => this.#store.require(serverId));
      const post = (route: string, contentType: string, body: string | Buffer<ArrayBuffer>) =>
        Effect.gen({ self: this }, function* () {
          const url = new URL(route, server.apiUrl);
          const response = yield* this.#client.fetch(
            server,
            url,
            { method: "POST", headers: { "Content-Type": contentType }, body },
            true,
            AGENT_IMPORT_UPLOAD_TIMEOUT_MS,
          );
          yield* this.#rejectHostError(response, url);
          return yield* remoteCall(() => response.json());
        });
      const opened = yield* post(AGENT_IMPORT_V2_ROUTES.open, "application/json", JSON.stringify({ size }));
      const uploadId = yield* remoteDecode(() => {
        if (!isDynamicRecord(opened) || typeof opened.uploadId !== "string")
          throw new Error("The server answered an invalid upload.");
        return opened.uploadId;
      });
      yield* Effect.acquireUseRelease(
        remoteCall(() => open(path, "r")),
        (file) =>
          Effect.gen(function* () {
            for (let offset = 0; offset < size; ) {
              const part = Buffer.alloc(Math.min(AGENT_IMPORT_V2_CHUNK_BYTES, size - offset));
              const { bytesRead } = yield* remoteCall(() => file.read(part, 0, part.length, offset));
              if (bytesRead === 0)
                return yield* new RemoteWorkflowError({ cause: new Error(sourceText("error.import.exportChanged")) });
              yield* post(agentImportV2ChunkPath(uploadId, offset), "application/zip", part.subarray(0, bytesRead));
              offset += bytesRead;
            }
          }),
        (file) => remoteCall(() => file.close()).pipe(Effect.ignore),
      );
      const value = yield* post(AGENT_IMPORT_V2_ROUTES.stage, "application/json", JSON.stringify({ uploadId }));
      return yield* remoteDecode(() => decodeRemoteAgentImportPreview(value));
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly stageInstanceTransfer = Effect.fn("RemoteManager.stageInstanceTransfer")(
    function* (
      this: RemoteServerManager,
      serverId: string,
      bytes: Uint8Array,
    ): Effect.fn.Return<InstanceTransferPreview, RemoteWorkflowError, RemoteRequest> {
      const server = yield* remoteDecode(() => this.#store.require(serverId));
      const url = new URL(INSTANCE_TRANSFER_ROUTES.stage, server.apiUrl);
      const response = yield* this.#client.fetch(
        server,
        url,
        { method: "POST", headers: { "Content-Type": "application/zip" }, body: Buffer.from(bytes) },
        true,
        AGENT_IMPORT_UPLOAD_TIMEOUT_MS,
      );
      yield* this.#rejectHostError(response, url);
      const value = yield* remoteCall(() => response.json());
      return yield* remoteDecode(() => decodeRemoteInstanceTransferPreview(value));
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly downloadInstanceTransfer = Effect.fn("RemoteManager.downloadInstanceTransfer")(
    function* (
      this: RemoteServerManager,
      serverId: string,
      input: ExportInstanceInput,
    ): Effect.fn.Return<Uint8Array, RemoteWorkflowError, RemoteRequest> {
      const server = yield* remoteDecode(() => this.#store.require(serverId));
      const url = new URL(INSTANCE_TRANSFER_ROUTES.export, server.apiUrl);
      const response = yield* this.#client.fetch(
        server,
        url,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) },
        true,
        AGENT_IMPORT_UPLOAD_TIMEOUT_MS,
      );
      yield* this.#rejectHostError(response, url);
      return new Uint8Array(yield* remoteCall(() => response.arrayBuffer()));
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly sendInstanceTransferPart = Effect.fn("RemoteManager.sendInstanceTransferPart")(
    function* (
      this: RemoteServerManager,
      serverId: string,
      part: { uploadId: string; index: number; sha256: string },
      bytes: Uint8Array,
      onProgress?: (sent: number) => void,
    ): Effect.fn.Return<void, RemoteWorkflowError, RemoteRequest> {
      const server = yield* remoteDecode(() => this.#store.require(serverId));
      const url = new URL(INSTANCE_TRANSFER_CHUNKS_ROUTES.uploadChunk, server.apiUrl);
      url.searchParams.set("uploadId", part.uploadId);
      url.searchParams.set("index", String(part.index));
      url.searchParams.set("sha256", part.sha256);
      const response = yield* this.#client.fetch(
        server,
        url,
        { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: Buffer.from(bytes) },
        true,
        INSTANCE_TRANSFER_PART_TIMEOUT_MS,
        undefined,
        onProgress,
      );
      yield* this.#rejectHostError(response, url);
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly readInstanceTransferPart = Effect.fn("RemoteManager.readInstanceTransferPart")(
    function* (
      this: RemoteServerManager,
      serverId: string,
      part: { exportId: string; index: number },
    ): Effect.fn.Return<Uint8Array, RemoteWorkflowError, RemoteRequest> {
      const server = yield* remoteDecode(() => this.#store.require(serverId));
      const url = new URL(INSTANCE_TRANSFER_CHUNKS_ROUTES.exportChunk, server.apiUrl);
      const response = yield* this.#client.fetch(
        server,
        url,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(part) },
        true,
        INSTANCE_TRANSFER_PART_TIMEOUT_MS,
      );
      yield* this.#rejectHostError(response, url);
      return new Uint8Array(yield* remoteCall(() => response.arrayBuffer()));
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  #rejectHostError(response: Response, url: URL) {
    return response.ok
      ? Effect.void
      : throwRemoteResponseError(response, "POST", url.pathname).pipe(
          Effect.mapError((cause) => new RemoteWorkflowError({ cause })),
        );
  }

  readonly setAgentAvatar = Effect.fn("RemoteManager.setAgentAvatar")(
    function* (
      this: RemoteServerManager,
      agentId: string,
      image: AvatarImageInput | null,
      serverId = this.#store.activeServerId,
    ): Effect.fn.Return<ClientAgentSummary, RemoteWorkflowError, RemoteRequest> {
      const server = yield* remoteDecode(() => this.#store.require(serverId));
      const url = new URL(TEAM_API_ROUTES.agent.avatar(agentId), server.apiUrl);
      const headers = new Headers();
      if (image) headers.set("Content-Type", image.mimeType);
      const response = yield* this.#client.fetch(server, url, {
        method: image ? "PUT" : "DELETE",
        headers,
        ...(image ? { body: Buffer.from(image.bytes) } : {}),
      });
      const json = yield* remoteCall(() => response.json());
      const value = yield* remoteDecode(() =>
        decodeTeamProtocolV1CurrentHttpResponse(image ? "PUT" : "DELETE", url.pathname, response.status, json),
      );
      const agent = addRemotePreviewUrls(yield* remoteDecode(() => decodeAgentSummary(value)), server.id);
      return this.#refresh.agentWithColor(server.id, agent);
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly downloadAgentAvatar = Effect.fn("RemoteManager.downloadAgentAvatar")(
    function* (
      this: RemoteServerManager,
      agentId: string,
      serverId = this.#store.activeServerId,
      version?: string,
    ): Effect.fn.Return<RemotePicture, RemoteWorkflowError, RemoteRequest> {
      const server = yield* remoteDecode(() => this.#store.require(serverId));
      const download = Effect.gen({ self: this }, function* () {
        const url = new URL(TEAM_API_ROUTES.agent.avatar(agentId), server.apiUrl);
        if (version) url.searchParams.set("v", version);
        const response = yield* this.#client.fetch(server, url);
        if (!response.ok)
          return yield* new RemoteWorkflowError({
            cause: new RemoteRequestError(
              response.status,
              sourceText("error.remote.requestFailedStatus", { status: response.status }),
            ),
          });
        return {
          bytes: new Uint8Array(yield* remoteCall(() => response.arrayBuffer())),
          mimeType: response.headers.get("content-type")?.split(";", 1)[0]?.trim() || "application/octet-stream",
        };
      });
      return version ? yield* this.#savedPicture(server.id, "agent", agentId, version, download) : yield* download;
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly #savedPicture = Effect.fn("RemoteManager.savedPicture")(function* (
    this: RemoteServerManager,
    serverId: string,
    kind: "agent" | "channel",
    id: string,
    version: string,
    download: Effect.Effect<RemotePicture, RemoteWorkflowError, RemoteRequest>,
  ): Effect.fn.Return<RemotePicture, RemoteWorkflowError, RemoteRequest> {
    const account = yield* remoteDecode(() => this.#centralAccount.getEmail().trim().toLowerCase()).pipe(
      Effect.catch(() => Effect.succeed("")),
    );
    if (!account) return yield* download;
    const key = { account, serverId, kind, id, version };
    const saved = yield* this.#pictures.read(key);
    if (saved) return saved;
    const token = this.#pictures.token(serverId);
    const picture = yield* download;
    yield* this.#pictures.write(key, picture, token);
    return picture;
  });

  readonly setChannelImage = Effect.fn("RemoteManager.setChannelImage")(
    function* (
      this: RemoteServerManager,
      channelId: string,
      image: AvatarImageInput | null,
      serverId: string,
    ): Effect.fn.Return<Channel, RemoteWorkflowError, RemoteRequest> {
      if (!this.supportsCapability(serverId, CHANNEL_PICTURE_CAPABILITY))
        return yield* new RemoteWorkflowError({ cause: new Error(sourceText("error.team.channelPictureUnsupported")) });
      const server = yield* remoteDecode(() => this.#store.require(serverId));
      const url = this.#channelImageUrl(server.apiUrl, channelId);
      const method = image ? "PUT" : "DELETE";
      const headers = new Headers();
      if (image) headers.set("Content-Type", image.mimeType);
      const response = yield* this.#client.fetch(server, url, {
        method,
        headers,
        ...(image ? { body: Buffer.from(image.bytes) } : {}),
      });
      const path = `${url.pathname}${url.search}`;
      const json = yield* remoteCall(() => response.json());
      const value = yield* remoteDecode(() =>
        teamSideRouteCodec(path)?.response(path, response.status, json, {
          channelIsolation: true,
          channelPicture: true,
          channelBrowser: true,
          channelTaskRetry: true,
          channelParallelLimit: true,
          providerManyAccounts: true,
          providerManyAccountsV2: true,
        }),
      );
      if (!response.ok) {
        const error = isDynamicRecord(value) && isString(value.error) ? value.error : null;
        const code = isDynamicRecord(value) && isString(value.code) ? value.code : null;
        return yield* new RemoteWorkflowError({
          cause: new RemoteRequestError(
            response.status,
            error ?? sourceText("error.remote.requestFailedStatus", { status: response.status }),
            code,
          ),
        });
      }
      return addRemotePreviewUrls(yield* remoteDecode(() => decodeChannel(value)), server.id);
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly downloadChannelImage = Effect.fn("RemoteManager.downloadChannelImage")(
    function* (
      this: RemoteServerManager,
      channelId: string,
      serverId: string,
      version: string,
    ): Effect.fn.Return<{ bytes: Uint8Array; mimeType: string }, RemoteWorkflowError, RemoteRequest> {
      if (!this.supportsCapability(serverId, CHANNEL_PICTURE_CAPABILITY))
        return yield* new RemoteWorkflowError({ cause: new Error(sourceText("error.team.channelPictureUnsupported")) });
      const server = yield* remoteDecode(() => this.#store.require(serverId));
      const download = Effect.gen({ self: this }, function* () {
        const url = this.#channelImageUrl(server.apiUrl, channelId);
        url.searchParams.set("v", version);
        const response = yield* this.#client.fetch(server, url);
        if (!response.ok)
          return yield* new RemoteWorkflowError({
            cause: new RemoteRequestError(
              response.status,
              sourceText("error.remote.requestFailedStatus", { status: response.status }),
            ),
          });
        const picture = {
          bytes: new Uint8Array(yield* remoteCall(() => response.arrayBuffer())),
          mimeType: response.headers.get("content-type")?.split(";", 1)[0]?.trim() ?? "",
        };
        if (!isValidAvatarImage(picture.mimeType, picture.bytes))
          return yield* new RemoteWorkflowError({ cause: new Error("Channel image response is invalid.") });
        return picture;
      });
      return yield* this.#savedPicture(server.id, "channel", channelId, version, download);
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  #channelImageUrl(apiUrl: string, channelId: string): URL {
    const url = new URL(CHANNEL_PICTURE_ROUTES.image, apiUrl);
    url.searchParams.set("channelId", channelId);
    return url;
  }

  readonly downloadServerLogo = Effect.fn("RemoteManager.downloadServerLogo")(
    function* (
      this: RemoteServerManager,
      serverId: string,
      version: string,
    ): Effect.fn.Return<{ bytes: Uint8Array; mimeType: string }, RemoteWorkflowError, RemoteRequest> {
      const transport = this.#webrtcTransport;

      const server = yield* remoteDecode(() => this.#store.require(serverId));
      if (server.logoVersion !== version)
        return yield* new RemoteWorkflowError({ cause: new Error("Server logo version is not current.") });
      if (server.transport === "webrtc-v2" && transport) {
        const logo = yield* transport.downloadHostLogo(serverId, version);
        if (!isValidAvatarImage(logo.mimeType, logo.bytes))
          return yield* new RemoteWorkflowError({ cause: new Error("Server logo response is invalid.") });
        return logo;
      }
      const url = new URL(TEAM_API_ROUTES.team.logo, server.apiUrl);
      url.searchParams.set("v", version);
      const response = yield* this.#client.fetch(server, url);
      const bytes = new Uint8Array(yield* remoteCall(() => response.arrayBuffer()));
      const mimeType = response.headers.get("content-type")?.split(";", 1)[0]?.trim() ?? "";
      if (!isValidAvatarImage(mimeType, bytes))
        return yield* new RemoteWorkflowError({ cause: new Error("Server logo response is invalid.") });
      return { bytes, mimeType };
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly downloadAttachment = Effect.fn("RemoteManager.downloadAttachment")(
    function* (
      this: RemoteServerManager,
      attachmentId: string,
      serverId = this.#store.activeServerId,
      preview = false,
      size?: number,
      queued = preview,
    ): Effect.fn.Return<RemoteAttachment, RemoteWorkflowError, RemoteRequest> {
      const server = yield* remoteDecode(() => this.#store.require(serverId));
      const progress = size === undefined ? undefined : this.#attachmentProgress(server.id, attachmentId, size);
      const stoppable = progress !== undefined && !preview;
      const load = this.#attachments.get(
        server.id,
        attachmentId,
        () =>
          this.#owned(
            Effect.gen({ self: this }, function* () {
              const response = yield* this.#client.fetch(
                server,
                new URL(TEAM_API_ROUTES.attachment(attachmentId), server.apiUrl),
                {},
                true,
                undefined,
                progress,
              );
              return {
                bytes: yield* remoteCall((signal) =>
                  progress && server.transport !== "webrtc-v2"
                    ? countedResponseBytes(response, progress, signal)
                    : response.arrayBuffer().then((buffer) => new Uint8Array(buffer)),
                ),
                name: contentDispositionFileName(response.headers.get("content-disposition"), attachmentId),
                mimeType: response.headers.get("content-type") ?? "application/octet-stream",
              };
            }).pipe((download) => (stoppable ? this.#stoppable(server.id, attachmentId, download) : download)),
          ),
        preview,
        queued,
      );
      return yield* stoppable ? this.#stoppable(server.id, attachmentId, load) : load;
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly downloadAttachmentPreview = Effect.fn("RemoteManager.downloadAttachmentPreview")(
    function* (
      this: RemoteServerManager,
      attachmentId: string,
      serverId: string,
    ): Effect.fn.Return<RemoteAttachment, RemoteWorkflowError, RemoteRequest> {
      if (!this.supportsCapability(serverId, ATTACHMENT_PREVIEW_CAPABILITY))
        return yield* this.downloadAttachment(attachmentId, serverId, true);
      const server = yield* remoteDecode(() => this.#store.require(serverId));
      return yield* this.#attachmentPreviews
        .get(
          server.id,
          attachmentId,
          () =>
            this.#owned(
              Effect.gen({ self: this }, function* () {
                const response = yield* this.#client.fetch(
                  server,
                  new URL(TEAM_API_ROUTES.attachmentPreview(attachmentId), server.apiUrl),
                );
                return {
                  bytes: yield* remoteCall(() => response.arrayBuffer().then((buffer) => new Uint8Array(buffer))),
                  name: attachmentId,
                  mimeType: response.headers.get("content-type") ?? "application/octet-stream",
                };
              }),
            ),
          true,
        )
        .pipe(Effect.catch(() => this.downloadAttachment(attachmentId, serverId, true)));
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  supportsAttachmentRanges(serverId: string): boolean {
    return this.supportsCapability(serverId, ATTACHMENT_RANGES_CAPABILITY);
  }

  hasCachedAttachment(serverId: string, attachmentId: string): boolean {
    return this.#attachments.has(serverId, attachmentId);
  }

  attachmentPieceReadAhead(serverId: string): number {
    return this.#attachmentPieces.readAhead(serverId);
  }

  prepareAttachmentPlayback(attachmentId: string, serverId: string, size: number): Effect.Effect<void> {
    return this.#attachmentPieces.learnDuration(serverId, attachmentId, size, (index) =>
      this.downloadAttachmentPiece(attachmentId, serverId, size, index),
    );
  }

  attachmentSafeBufferBytes(serverId: string, attachmentId: string, size: number, remainingBytes: number): number {
    return this.#attachmentPieces.safeBufferBytes(serverId, attachmentId, size, remainingBytes);
  }

  readonly downloadAttachmentPiece = Effect.fn("RemoteManager.downloadAttachmentPiece")(
    function* (
      this: RemoteServerManager,
      attachmentId: string,
      serverId: string,
      size: number,
      index: number,
    ): Effect.fn.Return<RemoteAttachment, RemoteWorkflowError, RemoteRequest> {
      const server = yield* remoteDecode(() => this.#store.require(serverId));
      const range = attachmentPieceRange(index, size);
      return yield* this.#attachmentPieces.get(server.id, attachmentId, index, () =>
        this.#owned(
          Effect.gen({ self: this }, function* () {
            const url = new URL(attachmentRangePath(attachmentId, range), server.apiUrl);
            const response = yield* this.#client.fetch(server, url);
            yield* this.#rejectHostError(response, url);
            const bytes = new Uint8Array(yield* remoteCall(() => response.arrayBuffer()));
            if (bytes.byteLength !== range.length)
              return yield* new RemoteWorkflowError({ cause: new Error("The attachment range has the wrong size.") });
            return {
              bytes,
              name: contentDispositionFileName(response.headers.get("content-disposition"), attachmentId),
              mimeType: response.headers.get("content-type") ?? "application/octet-stream",
            };
          }),
        ),
      );
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  stopAttachmentDownload(attachmentId: string, serverId: string): void {
    for (const stop of this.#attachmentStops.get(JSON.stringify([serverId, attachmentId])) ?? [])
      Deferred.doneUnsafe(stop, Effect.fail(new RemoteWorkflowError({ cause: new AttachmentDownloadStopped() })));
  }

  #stoppable<A>(
    serverId: string,
    attachmentId: string,
    download: Effect.Effect<A, RemoteWorkflowError, RemoteRequest>,
  ): Effect.Effect<A, RemoteWorkflowError, RemoteRequest> {
    return Effect.suspend(() => {
      const key = JSON.stringify([serverId, attachmentId]);
      const stop = Deferred.makeUnsafe<never, RemoteWorkflowError>();
      const stops = this.#attachmentStops.get(key) ?? new Set();
      stops.add(stop);
      this.#attachmentStops.set(key, stops);
      return Effect.raceFirst(download, Deferred.await(stop)).pipe(
        Effect.ensuring(
          Effect.sync(() => {
            stops.delete(stop);
            if (stops.size === 0 && this.#attachmentStops.get(key) === stops) this.#attachmentStops.delete(key);
          }),
        ),
      );
    });
  }

  #importProgress(serverId: string, requestId: string): (sent: number, total: number) => void {
    let reportedAt = 0;
    return (sent, total) => {
      const now = Date.now();
      if (sent < total && now - reportedAt < ATTACHMENT_PROGRESS_INTERVAL_MS) return;
      reportedAt = now;
      this.emit("attachmentImportProgress", { serverId, requestId, sent, total });
    };
  }

  #attachmentProgress(serverId: string, attachmentId: string, size: number): RemoteFileProgress {
    let reportedAt = 0;
    return {
      size,
      onProgress: (received, total) => {
        const now = Date.now();
        if (received < total && now - reportedAt < ATTACHMENT_PROGRESS_INTERVAL_MS) return;
        reportedAt = now;
        this.emit("attachmentDownload", { serverId, attachmentId, received, total });
      },
    };
  }

  readonly downloadSharedFile = Effect.fn("RemoteManager.downloadSharedFile")(
    function* (
      this: RemoteServerManager,
      sharedPath: string,
      serverId = this.#store.activeServerId,
      maxBytes?: number,
    ): Effect.fn.Return<{ bytes: Uint8Array; name: string }, RemoteWorkflowError, RemoteRequest> {
      const server = yield* remoteDecode(() => this.#store.require(serverId));
      const url = new URL(TEAM_API_ROUTES.sharedFiles, server.apiUrl);
      url.searchParams.set("path", sharedPath);
      const response = yield* this.#client.fetch(server, url);
      return {
        bytes: yield* remoteCall(() => fileResponseBytes(response, maxBytes)),
        name: contentDispositionFileName(response.headers.get("content-disposition"), basename(sharedPath)),
      };
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly downloadEmailAttachment = Effect.fn("RemoteManager.downloadEmailAttachment")(
    function* (
      this: RemoteServerManager,
      input: EmailAttachmentInput,
      serverId: string,
    ): Effect.fn.Return<{ bytes: Uint8Array; name: string }, RemoteWorkflowError, RemoteRequest> {
      const server = yield* remoteDecode(() => this.#store.require(serverId));
      const url = new URL(EMAIL_ROUTES.attachment, server.apiUrl);
      const response = yield* this.#client.fetch(server, url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      yield* this.#rejectHostError(response, url);
      return {
        bytes: yield* remoteCall(() => fileResponseBytes(response, EMAIL_LIMITS.fileBytes)),
        name: contentDispositionFileName(response.headers.get("content-disposition"), input.part),
      };
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly downloadWorkspaceFile = Effect.fn("RemoteManager.downloadWorkspaceFile")(
    function* (
      this: RemoteServerManager,
      agentId: string,
      workspacePath: string,
      serverId = this.#store.activeServerId,
      maxBytes?: number,
      exactPath = false,
    ): Effect.fn.Return<{ bytes: Uint8Array; name: string }, RemoteWorkflowError, RemoteRequest> {
      const server = yield* remoteDecode(() => this.#store.require(serverId));
      const url = new URL(TEAM_API_ROUTES.workspaceFiles, server.apiUrl);
      url.searchParams.set("botId", agentId);
      url.searchParams.set("path", workspacePath);
      if (exactPath) url.searchParams.set(WORKSPACE_FILE_EXACT_PATH_QUERY, "1");
      const response = yield* this.#client.fetch(server, url);
      return {
        bytes: yield* remoteCall(() => fileResponseBytes(response, maxBytes)),
        name: contentDispositionFileName(response.headers.get("content-disposition"), basename(workspacePath)),
      };
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly stop = Effect.fn("RemoteManager.stop")(function* (this: RemoteServerManager) {
    if (this.#stopping) return yield* Deferred.await(this.#stopping);
    const done = Deferred.makeUnsafe<void, RemoteWorkflowError>();
    this.#stopping = done;
    return yield* Effect.gen({ self: this }, function* () {
      for (const serverId of [...this.#hostedStartAt.keys()]) this.#clearHostedStart(serverId);
      this.#hostPresence.stop();
      this.#focusUse.dispose();
      this.#computerActivity?.dispose();
      yield* this.#events.stop();
      this.sync.stop();
      this.#refresh.clear();
      this.#client.clear();
      this.#attachments.clear();
      this.#attachmentPreviews.clear();
      this.#attachmentPieces.clear();
      if (this.#remoteViewerProxy) yield* this.#remoteViewerProxy.stop().pipe(Effect.catch(() => Effect.void));
      if (this.#webrtcTransport) yield* this.#webrtcTransport.stop().pipe(Effect.catch(() => Effect.void));
      yield* Scope.close(this.#scope, Exit.void);
      while (this.#operations.size)
        yield* Effect.forEach([...this.#operations], Deferred.await, { concurrency: "unbounded" });
      yield* this.#selections.withPermit(Effect.void);
      this.#stopped = true;
    }).pipe(Effect.onExit((exit) => Deferred.done(done, exit)));
  }).bind(this);

  hasActiveTransfers(): boolean {
    return this.#webrtcTransport?.hasActiveTransfers() ?? false;
  }

  forgetSavedPictures(): Effect.Effect<void> {
    return this.#pictures.clear();
  }

  readonly disconnectRemoteSessions = Effect.fn("RemoteManager.disconnectRemoteSessions")(
    function* (this: RemoteServerManager): Effect.fn.Return<void, RemoteWorkflowError, RemoteRequest> {
      const transport = this.#webrtcTransport;

      if (this.#accountHidden.size > 0) {
        this.#accountHidden = new Map();
        this.#emitChanged();
      }
      this.#attachments.clear();
      this.#attachmentPreviews.clear();
      this.#attachmentPieces.clear();
      yield* this.#pictures.clear();
      if (!transport) return;
      yield* transport.forgetStoredSessions();
      yield* Effect.forEach(
        this.#store.servers.filter((server) => server.transport === "webrtc-v2"),
        (server) => transport.disconnect(server.id),
        { concurrency: "unbounded", discard: true },
      );
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly #syncWebRtcHosts = Effect.fn("RemoteManager.syncWebRtcHosts")(function* (
    this: RemoteServerManager,
  ): Effect.fn.Return<void, RemoteWorkflowError, RemoteRequest> {
    const transport = this.#webrtcTransport;
    if (!transport) return;
    yield* this.#directorySync.withPermit(this.#syncWebRtcHostsOnce(transport));
  });

  readonly #syncWebRtcHostsOnce = Effect.fn("RemoteManager.syncWebRtcHostsOnce")(function* (
    this: RemoteServerManager,
    transport: TeamWebRtcClientTransport,
  ): Effect.fn.Return<void, RemoteWorkflowError, RemoteRequest> {
    const hosts = (yield* transport.listHosts()).filter((host) => host.hostId !== this.#removedLocalHostId);
    const email = yield* remoteDecode(() => this.#centralAccount.getEmail());
    const localHostId = this.#getLocalHostId();
    const localHost = hosts.find((host) => host.hostId === localHostId);
    this.#localMemberLimit = {
      ...(localHost?.memberLimit === undefined ? {} : { memberLimit: localHost.memberLimit }),
      ...(localHost?.licenseRaisesMemberLimit === undefined
        ? {}
        : { licenseRaisesMemberLimit: localHost.licenseRaisesMemberLimit }),
    };
    const followedHandovers = yield* followedHostKeyHandovers({
      hosts,
      servers: this.#store.servers,
      preservedIdentities: this.#store.preservedIdentities,
    });
    const { servers, removedHostIds, staleTransportHostIds, pinnedKeys } = reconcileWebRtcHosts({
      hosts,
      followedHandovers,
      isConnected: (hostId) => transport.isConnected(hostId),
      servers: this.#store.servers,
      preservedIdentities: this.#store.preservedIdentities,
      localHostId,
      isHiddenHost: (hostId) => this.#store.isHiddenHost(hostId),
      username: email.trim().toLowerCase(),
      keepOtherTransports: this.#allowLocalDevelopmentInvites,
      isThisComputer: (serverId) => this.#thisComputerServers.has(serverId),
    });
    for (const { hostId, publicKey } of pinnedKeys) transport.pinHostKey(hostId, publicKey);
    const keys = new Map(servers.map((server) => [server.id, server.publicKey]));
    const changeTimes = yield* hostKeyChangeTimes(hosts, (host) =>
      host.hostId === localHostId ? host.devicePublicKey : keys.get(host.hostId),
    );
    this.#keyChangedAt = new Map(
      [...changeTimes].map(([hostId, changedAt]) => [hostId === localHostId ? LOCAL_SERVER_ID : hostId, changedAt]),
    );
    this.#accountHidden = new Map(
      hosts.map((host) => [host.hostId === localHostId ? LOCAL_SERVER_ID : host.hostId, host.hidden === true]),
    );
    for (const serverId of removedHostIds) {
      yield* transport.disconnect(serverId).pipe(Effect.catch(() => Effect.void));
      this.#clearServerConnectionState(serverId);
      this.#forgetPictures(serverId);
    }
    for (const serverId of staleTransportHostIds) this.#clearServerConnectionState(serverId);
    yield* this.#store.replaceServers(servers);
  });

  #handleWebRtcEvent(serverId: string, event: AgentEvent | TeamRealtimeEvent): void {
    if (event.type === "team-identity") {
      this.#applyServerIdentity(serverId, event);
    } else if (event.type === "team-presence") {
      this.#presence.accept(serverId, event.snapshot);
    } else if (event.type === "team-direct-message") this.emit("directMessage", serverId, event);
    else if (event.type === "team-direct-typing") this.emit("directTyping", serverId, event);
    else if (event.type === "host-restart") this.#applyHostRestart(serverId, event);
    else if (event.type === "host-appearance") this.#applyHostAppearance(serverId, event);
    else if (event.type === "remote-chat-content") this.emit("remoteChatContent", serverId, event.enabled);
    else if (event.type === "machine-alert") this.emit("machineAlert", serverId, event);
    else if (event.type === "live-voice") this.emit("liveVoice", serverId, event);
    else if (event.type === "gemini-live-voice") this.emit("geminiLive", serverId, event);
    else if (event.type === "client-browser-command") return;
    else if (event.type === "client-computer-command") this.emit("clientComputerCommand", serverId, event);
    else this.#background(this.#owned(this.#refresh.forward(serverId, event)));
  }

  #awaitsHostRestart(serverId: string): boolean {
    if (!this.#connections.hostRestartFor(serverId)) return false;
    const now = Date.now();
    const since = this.#hostRestartAway.get(serverId) ?? now;
    this.#hostRestartAway.set(serverId, since);
    if (now - since < HOST_RESTART_RETRY_MS) return true;
    this.#hostRestartAway.delete(serverId);
    if (this.#connections.setHostRestart(serverId, null)) this.#emitChanged();
    return false;
  }

  #applyHostRestart(serverId: string, { state, version }: HostRestartEvent): void {
    if (this.#connections.setHostRestart(serverId, state === "none" ? null : { state, version })) this.#emitChanged();
  }

  #applyServerIdentity(serverId: string, identity: { serverName: string; logoVersion: string | null }): void {
    this.#background(
      this.#owned(
        this.#store.update(serverId, { name: identity.serverName, logoVersion: identity.logoVersion }).pipe(
          Effect.tap(() => Effect.sync(() => this.#emitChanged())),
          Effect.catch(() => Effect.void),
        ),
      ),
    );
  }

  #applyHostAppearance(serverId: string, { appearance }: HostAppearanceEvent): void {
    if (sameAppearance(this.#store.find(serverId)?.appearance, appearance)) return;
    this.#background(
      this.#owned(
        this.#store.update(serverId, { appearance }).pipe(
          Effect.tap(() => Effect.sync(() => this.#emitChanged())),
          Effect.catch(() => Effect.void),
        ),
      ),
    );
  }

  #markConnected(serverId: string, retainCompatibility = false): void {
    if (this.#connections.statusFor(serverId).capabilitiesPending) this.#client.invalidateCompatibilityRead(serverId);
    this.#connections.markConnected(serverId, retainCompatibility);
  }

  #readCapabilities(server: StoredRemoteServerView, capabilityRead: number): Effect.Effect<void> {
    return this.#client.refreshWebRtcCompatibility(server).pipe(
      Effect.catch(() => Effect.void),
      Effect.ensuring(
        Effect.sync(() => {
          this.#connections.endCapabilityRead(server.id, capabilityRead);
          this.#emitChanged();
        }),
      ),
    );
  }

  #emitChanged(): void {
    this.#syncFocusUse();
    this.emit("changed", this.list());
  }

  #syncFocusUse(): void {
    const serverId = this.#store.activeServerId;
    const focused =
      !this.#stopping &&
      this.#appFocused &&
      this.#connections.stateFor(serverId) === "online" &&
      this.supportsCapability(serverId, FOCUS_USE_CAPABILITY);
    this.#focusUse.setTarget(focused ? serverId : null);
  }
}

function sameAppearance(left: ServerAppearance | null | undefined, right: ServerAppearance | null): boolean {
  if (!left || !right) return (left ?? null) === right;
  return left.shape === right.shape && left.color === right.color;
}

function isOwnServerInvitation(error: RemoteWorkflowError): boolean {
  const { cause } = error;
  return typeof cause === "object" && cause !== null && "code" in cause && cause.code === "owner_membership_protected";
}

function requiredServerSummary(servers: ServerSummary[], serverId: string): ServerSummary {
  const server = servers.find((candidate) => candidate.id === serverId);
  if (!server) throw new Error(sourceText("error.remote.serverNotLoaded"));
  return server;
}

async function countedResponseBytes(
  response: Response,
  progress: RemoteFileProgress,
  signal: AbortSignal,
): Promise<Uint8Array> {
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array(await response.arrayBuffer());
  const stop = () => void reader.cancel().catch(() => undefined);
  signal.addEventListener("abort", stop, { once: true });
  try {
    const named = Number(response.headers.get("content-length"));
    const total = Number.isSafeInteger(named) && named > 0 ? named : progress.size;
    const parts: Uint8Array[] = [];
    let received = 0;
    progress.onProgress(0, total);
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      received += value.byteLength;
      progress.onProgress(Math.min(received, total), total);
    }
    const bytes = new Uint8Array(received);
    let offset = 0;
    for (const part of parts) {
      bytes.set(part, offset);
      offset += part.byteLength;
    }
    return bytes;
  } finally {
    signal.removeEventListener("abort", stop);
  }
}

async function fileResponseBytes(response: Response, maxBytes: number | undefined): Promise<Uint8Array> {
  if (maxBytes !== undefined && Number(response.headers.get("content-length")) > maxBytes) {
    await response.body?.cancel();
    throw new Error(sourceText("error.attachment.previewTooLarge"));
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (maxBytes !== undefined && bytes.byteLength > maxBytes)
    throw new Error(sourceText("error.attachment.previewTooLarge"));
  return bytes;
}
