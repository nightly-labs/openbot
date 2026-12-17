import type {
  AgentEvent,
  DirectMessageRealtimeEvent,
  DirectTypingRealtimeEvent,
  ServerCompatibility,
  ServerSummary,
  TeamPresenceSnapshot,
} from "@openbot/contracts/ipc";
import { decodeRecord } from "@openbot/contracts/ipc-decoding";
import { isString } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { addAttachmentDimensions } from "@openbot/contracts/team-protocol/attachment-dimensions-v1";
import type { ClientComputerEvent } from "@openbot/contracts/team-protocol/client-computer-v1";
import {
  supportsTeamCapability,
  type TeamCurrentCapability,
  teamCapabilitiesForProtocol,
} from "@openbot/contracts/team-protocol/current";
import type { GeminiLiveVoiceEvent } from "@openbot/contracts/team-protocol/gemini-live-voice-v1";
import type { HostAppearanceEvent } from "@openbot/contracts/team-protocol/host-appearance-v1";
import type { HostRestartEvent } from "@openbot/contracts/team-protocol/host-update-v1";
import type { LiveVoiceEvent } from "@openbot/contracts/team-protocol/live-voice-v1";
import type { MachineAlertEvent } from "@openbot/contracts/team-protocol/machine-resources-v1";
import { optionalTeamEvent, optionalTeamEventToCurrent } from "@openbot/contracts/team-protocol/optional-events";
import {
  addPromptQuestionDetails,
  TEAM_PROMPT_DETAIL_CAPABILITY,
} from "@openbot/contracts/team-protocol/prompt-detail-v1";
import { supportsQueueWelcome, withQueueEventWelcome } from "@openbot/contracts/team-protocol/queue-welcome-v1";
import { addSkillSuggestionNames, SKILL_LEARNING_CAPABILITY } from "@openbot/contracts/team-protocol/skill-learning-v1";
import {
  decodeSyncServerMessage,
  SYNC_CAPABILITY,
  type SyncClientMessage,
  type SyncServerMessage,
} from "@openbot/contracts/team-protocol/sync-v1";
import { TEAM_PROTOCOL_V1_WEBSOCKET } from "@openbot/contracts/team-protocol/v1";
import {
  encodeTeamProtocolV1CurrentClientEvent,
  type TeamProtocolV1CurrentClientEvent,
} from "@openbot/contracts/team-protocol/v1-adapter";
import { decodeTeamProtocolV8BaseCurrentEvent } from "@openbot/contracts/team-protocol/v8-base-adapter";
import { addVoiceRecordings } from "@openbot/contracts/team-protocol/voice-message-audio-v1";
import type { WorkflowSpotControl } from "@openbot/contracts/team-protocol/workflow-presence-v1";
import { sourceText } from "@openbot/i18n/source";
import { REMOTE_WAKE_PROBE_TIMEOUT_MS } from "@openbot/team-client/remote-recovery";
import { referenceFrom } from "@openbot/user-errors";
import { Effect, Exit, Result, Scope } from "effect";
import { RemoteProtocolError, RemoteRequestError } from "./remote-server-errors";
import { requestJson } from "./remote-server-http";
import type { RemoteServerDirectory, StoredRemoteServerView } from "./remote-server-store";
import { RemoteWorkflowError, remoteDecode } from "./remote-service-effects";

const REMOTE_EVENT_RECONNECT_BASE_MS = 500;
const REMOTE_EVENT_LIVE_DROP_RETRY_MIN_MS = 50;
const REMOTE_EVENT_LIVE_DROP_RETRY_SPREAD_MS = 100;
const REMOTE_EVENT_RECONNECT_MAX_MS = 5 * 60_000;
const REMOTE_HOST_OFFLINE_FOCUS_RETRY_MS = 60_000;
const REMOTE_EVENT_RECONNECT_JITTER = 0.2;
const REMOTE_EVENT_RECONNECT_FLOOR_MS = Math.round(
  REMOTE_EVENT_RECONNECT_BASE_MS * (1 - REMOTE_EVENT_RECONNECT_JITTER),
);
const REMOTE_HOST_OFFLINE_RETRY_MS = 5 * 60_000;
const REMOTE_HOST_OFFLINE_UNFOCUSED_RETRY_MS = 15 * 60_000;
const REMOTE_HOST_RECENTLY_ONLINE_MS = 10 * 60_000;
const HOSTED_SERVER_START_RETRY_MS = 5_000;
const REMOTE_EVENT_HEALTHY_MS = 30_000;
const REMOTE_EVENT_PAYLOAD_LIMIT = 1024 * 1024;
const SNAPSHOT_REQUEST_WINDOW_MS = 10_000;
const REMOTE_EVENT_INITIAL_BUFFER_LIMIT = 1_000;
const REMOTE_EVENT_PROTOCOL = "openbot-events";
const REMOTE_EVENT_SNAPSHOT_PROTOCOL = "openbot-events-v2";

export interface RemoteEventCompatibilitySource {
  ensureCompatibility(
    server: StoredRemoteServerView,
    refresh?: boolean,
  ): Effect.Effect<ServerCompatibility, RemoteWorkflowError>;
  requestProtocol(compatibility: ServerCompatibility): {
    protocol?: number | undefined;
    appVersion?: string | undefined;
    capabilities?: readonly TeamCurrentCapability[] | undefined;
    preserveSemanticTags?: boolean | undefined;
  };
}

export interface RemoteEventConnectionSink {
  markConnected(serverId: string): void;
  setState(serverId: string, state: ServerSummary["state"]): void;
  setCompatibility(serverId: string, compatibility: ServerCompatibility): void;
  compatibilityFor(serverId: string): ServerCompatibility | null;
  reportError(serverId: string, error: unknown): void;
  reportUnreachable(serverId: string, reference?: string): void;
}

export interface RemoteEventAgentState {
  refreshAgentState(serverId: string): Effect.Effect<void, RemoteWorkflowError>;
  forward(serverId: string, event: AgentEvent, bufferedLive?: boolean): Effect.Effect<void, RemoteWorkflowError>;
}

export interface RemoteEventLiveTransport {
  connect(hostId: string): Effect.Effect<void, RemoteWorkflowError>;
  retry(hostId: string, probeTimeoutMs?: number): Effect.Effect<void, RemoteWorkflowError>;
  isConnected(hostId: string): boolean;
  isWaitingForHost(hostId: string): boolean;
  requestRuntimeSnapshot(hostId: string): Effect.Effect<void, RemoteWorkflowError>;
}

export interface RemoteEventStreamOptions {
  appVersion: string | null;
  servers: RemoteServerDirectory;
  client: RemoteEventCompatibilitySource;
  connections: RemoteEventConnectionSink;
  agents: RemoteEventAgentState;
  transport: RemoteEventLiveTransport | null;
  onServerIdentity: (serverId: string, identity: { serverName: string; logoVersion: string | null }) => void;
  onPresence: (serverId: string, snapshot: TeamPresenceSnapshot) => void;
  onDirectMessage: (serverId: string, event: DirectMessageRealtimeEvent) => void;
  onDirectTyping: (serverId: string, event: DirectTypingRealtimeEvent) => void;
  onHostRestart: (serverId: string, event: HostRestartEvent) => void;
  onHostAppearance: (serverId: string, event: HostAppearanceEvent) => void;
  onRemoteChatContent: (serverId: string, enabled: boolean) => void;
  onMachineAlert: (serverId: string, event: MachineAlertEvent) => void;
  onLiveVoice: (serverId: string, event: LiveVoiceEvent) => void;
  onGeminiLive: (serverId: string, event: GeminiLiveVoiceEvent) => void;
  onClientComputerCommand: (serverId: string, event: ClientComputerEvent) => void;
  onOffline: (serverId: string) => void;
  onChanged: () => void;
  onEventsOpen: (serverId: string) => void;
  onEventsClosed: (serverId: string) => void;
  onSync: (serverId: string, message: SyncServerMessage) => void;
}

export class RemoteEventStream {
  readonly #scope = Scope.makeUnsafe();
  readonly #appVersion: string | null;
  readonly #servers: RemoteServerDirectory;
  #chatWindowServerIds: ReadonlySet<string> = new Set();
  readonly #client: RemoteEventCompatibilitySource;
  readonly #connections: RemoteEventConnectionSink;
  readonly #agents: RemoteEventAgentState;
  readonly #transport: RemoteEventLiveTransport | null;
  readonly #onServerIdentity: RemoteEventStreamOptions["onServerIdentity"];
  readonly #onPresence: RemoteEventStreamOptions["onPresence"];
  readonly #onDirectMessage: RemoteEventStreamOptions["onDirectMessage"];
  readonly #onDirectTyping: RemoteEventStreamOptions["onDirectTyping"];
  readonly #onHostRestart: RemoteEventStreamOptions["onHostRestart"];
  readonly #onHostAppearance: RemoteEventStreamOptions["onHostAppearance"];
  readonly #onRemoteChatContent: RemoteEventStreamOptions["onRemoteChatContent"];
  readonly #onMachineAlert: RemoteEventStreamOptions["onMachineAlert"];
  readonly #onLiveVoice: RemoteEventStreamOptions["onLiveVoice"];
  readonly #onGeminiLive: RemoteEventStreamOptions["onGeminiLive"];
  readonly #onClientComputerCommand: RemoteEventStreamOptions["onClientComputerCommand"];
  readonly #onOffline: RemoteEventStreamOptions["onOffline"];
  readonly #onChanged: RemoteEventStreamOptions["onChanged"];
  readonly #onEventsOpen: RemoteEventStreamOptions["onEventsOpen"];
  readonly #onEventsClosed: RemoteEventStreamOptions["onEventsClosed"];
  readonly #onSync: RemoteEventStreamOptions["onSync"];
  readonly #controllers = new Map<string, AbortController>();
  readonly #sockets = new Map<string, WebSocket>();
  readonly #reconnectTimers = new Map<string, ReturnType<typeof setTimeout>>();
  readonly #reconnectAttempts = new Map<string, number>();
  readonly #transportAttempts = new Set<string>();
  readonly #authenticationPaused = new Set<string>();
  readonly #offlineHosts = new Map<string, number>();
  readonly #presenceOfflineHosts = new Map<string, number>();
  readonly #seenOnlineAt = new Map<string, number>();
  readonly #transportConnectedAt = new Map<string, number>();
  readonly #transportDrops = new Map<string, number>();
  readonly #liveDrops = new Set<string>();
  readonly #liveDropRetried = new Set<string>();
  readonly #startingHosts = new Set<string>();
  readonly #snapshotRequests = new Map<string, number>();
  #appFocused = true;
  #enabled = false;

  constructor(options: RemoteEventStreamOptions) {
    this.#appVersion = options.appVersion;
    this.#servers = options.servers;
    this.#client = options.client;
    this.#connections = options.connections;
    this.#agents = options.agents;
    this.#transport = options.transport;
    this.#onServerIdentity = options.onServerIdentity;
    this.#onPresence = options.onPresence;
    this.#onDirectMessage = options.onDirectMessage;
    this.#onDirectTyping = options.onDirectTyping;
    this.#onHostRestart = options.onHostRestart;
    this.#onHostAppearance = options.onHostAppearance;
    this.#onRemoteChatContent = options.onRemoteChatContent;
    this.#onMachineAlert = options.onMachineAlert;
    this.#onLiveVoice = options.onLiveVoice;
    this.#onGeminiLive = options.onGeminiLive;
    this.#onClientComputerCommand = options.onClientComputerCommand;
    this.#onOffline = options.onOffline;
    this.#onChanged = options.onChanged;
    this.#onEventsOpen = options.onEventsOpen;
    this.#onEventsClosed = options.onEventsClosed;
    this.#onSync = options.onSync;
  }

  get enabled(): boolean {
    return this.#enabled;
  }

  readonly start = Effect.fn("RemoteEventStream.start")(function* (this: RemoteEventStream) {
    this.#enabled = true;
    for (const server of this.#servers.servers) yield* this.ensure(server.id);
  }).bind(this);

  readonly stop = Effect.fn("RemoteEventStream.stop")(function* (this: RemoteEventStream) {
    this.#enabled = false;
    for (const controller of this.#controllers.values()) controller.abort();
    this.#controllers.clear();
    for (const timer of this.#reconnectTimers.values()) clearTimeout(timer);
    this.#reconnectTimers.clear();
    this.#reconnectAttempts.clear();
    this.#offlineHosts.clear();
    this.#presenceOfflineHosts.clear();
    this.#seenOnlineAt.clear();
    this.#transportConnectedAt.clear();
    this.#transportDrops.clear();
    this.#liveDrops.clear();
    this.#liveDropRetried.clear();
    this.#transportAttempts.clear();
    this.#authenticationPaused.clear();
    this.#snapshotRequests.clear();
    yield* Scope.close(this.#scope, Exit.void);
  }).bind(this);

  readonly refreshRuntimeSnapshots = Effect.fn("RemoteEventStream.refreshRuntimeSnapshots")(function* (
    this: RemoteEventStream,
    serverId?: string,
  ) {
    for (const server of this.#servers.servers) {
      if ((serverId !== undefined && server.id !== serverId) || this.#snapshotRequested(server.id)) continue;
      if (server.transport === "webrtc-v2") {
        const transport = this.#transport;
        if (transport) {
          this.#snapshotRequests.set(server.id, Date.now());
          yield* Effect.forkIn(
            transport
              .requestRuntimeSnapshot(server.id)
              .pipe(Effect.catch(() => Effect.sync(() => this.#snapshotRequests.delete(server.id)))),
            this.#scope,
            { startImmediately: true },
          );
        }
        continue;
      }
      const socket = this.#sockets.get(server.id);
      if (socket?.readyState !== WebSocket.OPEN) {
        yield* this.ensure(server.id);
        continue;
      }
      this.#snapshotRequests.set(server.id, Date.now());
      if (this.#supportsRuntimeSnapshots(server.id, socket)) {
        socket.send(encodeTeamProtocolV1CurrentClientEvent({ type: "runtime-snapshot-request" }));
      } else {
        yield* Effect.forkIn(
          this.#agents.refreshAgentState(server.id).pipe(
            Effect.catch(() => Effect.void),
            Effect.ensuring(Effect.sync(() => this.#snapshotRequests.delete(server.id))),
          ),
          this.#scope,
          { startImmediately: true },
        );
      }
    }
  }).bind(this);

  #snapshotRequested(serverId: string): boolean {
    const requestedAt = this.#snapshotRequests.get(serverId);
    return requestedAt !== undefined && Date.now() - requestedAt < SNAPSHOT_REQUEST_WINDOW_MS;
  }

  runtimeSnapshotReceived(serverId: string): void {
    this.#snapshotRequests.delete(serverId);
  }

  send(serverId: string, event: TeamProtocolV1CurrentClientEvent): void {
    const socket = this.#sockets.get(serverId);
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    socket.send(encodeTeamProtocolV1CurrentClientEvent(event));
  }

  sendWorkflowSpot(serverId: string, control: WorkflowSpotControl): void {
    const socket = this.#sockets.get(serverId);
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify(control));
  }

  sendSync(serverId: string, message: SyncClientMessage): boolean {
    const socket = this.#sockets.get(serverId);
    if (!socket || socket.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify(message));
    return true;
  }

  declaresSync(serverId: string): boolean {
    const socket = this.#sockets.get(serverId);
    return (
      socket?.readyState === WebSocket.OPEN &&
      socket.protocol === TEAM_PROTOCOL_V1_WEBSOCKET &&
      this.#advertises(serverId, SYNC_CAPABILITY)
    );
  }

  syncScopes(): void {
    for (const [serverId, socket] of this.#sockets) this.#sendEventScope(serverId, socket);
  }

  setChatWindowServers(serverIds: ReadonlySet<string>): void {
    this.#chatWindowServerIds = serverIds;
    this.syncScopes();
  }

  transportConnected(serverId: string): void {
    this.#cancelPendingReconnect(serverId);
    const drops = this.#transportDrops.get(serverId);
    if (drops) this.#reconnectAttempts.set(serverId, drops);
    else this.#reconnectAttempts.delete(serverId);
    this.#liveDrops.delete(serverId);
    this.#transportConnectedAt.set(serverId, Date.now());
  }

  transportDisconnected(serverId: string): void {
    this.#snapshotRequests.delete(serverId);
    const connectedAt = this.#transportConnectedAt.get(serverId);
    this.#transportConnectedAt.delete(serverId);
    if (connectedAt === undefined) return;
    this.#liveDrops.add(serverId);
    if (Date.now() - connectedAt >= REMOTE_EVENT_HEALTHY_MS) {
      this.#transportDrops.delete(serverId);
      this.#reconnectAttempts.delete(serverId);
      this.#liveDropRetried.delete(serverId);
      return;
    }
    this.#transportDrops.set(serverId, (this.#transportDrops.get(serverId) ?? 0) + 1);
  }

  clearReconnectBackoff(serverId: string): void {
    this.#cancelPendingReconnect(serverId);
    this.#reconnectAttempts.delete(serverId);
    this.#transportDrops.delete(serverId);
    this.#liveDrops.delete(serverId);
    this.#liveDropRetried.delete(serverId);
  }

  #cancelPendingReconnect(serverId: string): void {
    const reconnectTimer = this.#reconnectTimers.get(serverId);
    if (reconnectTimer) clearTimeout(reconnectTimer);
    this.#reconnectTimers.delete(serverId);
    this.#offlineHosts.delete(serverId);
    this.#presenceOfflineHosts.delete(serverId);
    this.#startingHosts.delete(serverId);
  }

  setHostStarting(serverId: string, starting: boolean): void {
    if (!starting) {
      this.#startingHosts.delete(serverId);
      return;
    }
    this.#startingHosts.add(serverId);
    this.#offlineHosts.delete(serverId);
    this.#presenceOfflineHosts.delete(serverId);
    const reconnectTimer = this.#reconnectTimers.get(serverId);
    if (reconnectTimer) clearTimeout(reconnectTimer);
    this.#reconnectTimers.delete(serverId);
    this.scheduleReconnect(serverId);
  }

  isHostOffline(serverId: string): boolean {
    return this.#offlineHosts.has(serverId);
  }

  markSeenOnline(serverId: string): void {
    this.#seenOnlineAt.set(serverId, Date.now());
  }

  markHostOffline(serverId: string, markedAt = Date.now()): void {
    this.#offlineHosts.set(serverId, markedAt);
    const reconnectTimer = this.#reconnectTimers.get(serverId);
    if (!reconnectTimer) return;
    clearTimeout(reconnectTimer);
    this.#reconnectTimers.delete(serverId);
    this.scheduleReconnect(serverId);
  }

  presenceOffline(serverId: string): void {
    const markedAt = Date.now();
    this.#presenceOfflineHosts.set(serverId, markedAt);
    this.markHostOffline(serverId, markedAt);
  }

  presenceCleared(serverId: string): void {
    const markedAt = this.#presenceOfflineHosts.get(serverId);
    if (markedAt === undefined) return;
    this.#presenceOfflineHosts.delete(serverId);
    if (this.#offlineHosts.get(serverId) === markedAt) this.#offlineHosts.delete(serverId);
    const reconnectTimer = this.#reconnectTimers.get(serverId);
    if (!reconnectTimer) return;
    clearTimeout(reconnectTimer);
    this.#reconnectTimers.delete(serverId);
    this.scheduleReconnect(serverId);
  }

  readonly presenceOnline = Effect.fn("RemoteEventStream.presenceOnline")(function* (
    this: RemoteEventStream,
    serverId: string,
  ) {
    this.#presenceOfflineHosts.delete(serverId);
    const transport = this.#transport;
    if (
      !this.#enabled ||
      this.#authenticationPaused.has(serverId) ||
      transport?.isConnected(serverId) ||
      transport?.isWaitingForHost(serverId)
    )
      return;
    this.clearReconnectBackoff(serverId);
    yield* this.ensure(serverId);
  }).bind(this);

  readonly setAppFocused = Effect.fn("RemoteEventStream.setAppFocused")(function* (
    this: RemoteEventStream,
    focused: boolean,
  ) {
    this.#appFocused = focused;
    if (focused) yield* this.retryOfflineHosts();
  }).bind(this);

  readonly wake = Effect.fn("RemoteEventStream.wake")(function* (this: RemoteEventStream) {
    if (!this.#enabled) return;
    for (const server of this.#servers.servers) {
      if (this.#authenticationPaused.has(server.id)) continue;
      this.clearReconnectBackoff(server.id);
      if (server.transport === "webrtc-v2") yield* this.ensure(server.id, true);
      else yield* this.restart(server.id);
    }
  }).bind(this);

  readonly retryNow = Effect.fn("RemoteEventStream.retryNow")(function* (this: RemoteEventStream, serverId: string) {
    const reconnectTimer = this.#reconnectTimers.get(serverId);
    if (!reconnectTimer || this.#authenticationPaused.has(serverId)) return;
    clearTimeout(reconnectTimer);
    this.#reconnectTimers.delete(serverId);
    this.#offlineHosts.delete(serverId);
    this.#presenceOfflineHosts.delete(serverId);
    this.#reconnectAttempts.delete(serverId);
    yield* this.ensure(serverId);
  }).bind(this);

  readonly retryOfflineHosts = Effect.fn("RemoteEventStream.retryOfflineHosts")(function* (this: RemoteEventStream) {
    const now = Date.now();
    for (const [serverId, markedAt] of this.#offlineHosts) {
      if (now - markedAt < REMOTE_HOST_OFFLINE_FOCUS_RETRY_MS || this.#transport?.isWaitingForHost(serverId)) continue;
      this.#offlineHosts.delete(serverId);
      this.#presenceOfflineHosts.delete(serverId);
      const reconnectTimer = this.#reconnectTimers.get(serverId);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      this.#reconnectTimers.delete(serverId);
      yield* this.ensure(serverId);
    }
  }).bind(this);

  isReconnectSuspended(serverId: string): boolean {
    return this.#authenticationPaused.has(serverId);
  }

  resumeReconnect(serverId: string): void {
    this.#authenticationPaused.delete(serverId);
    this.clearReconnectBackoff(serverId);
  }

  suspendReconnect(serverId: string): void {
    this.#authenticationPaused.add(serverId);
    this.#controllers.get(serverId)?.abort();
    this.#controllers.delete(serverId);
    this.#sockets.delete(serverId);
    this.#snapshotRequests.delete(serverId);
  }

  forget(serverId: string): void {
    this.#controllers.get(serverId)?.abort();
    this.#controllers.delete(serverId);
    const reconnectTimer = this.#reconnectTimers.get(serverId);
    if (reconnectTimer) clearTimeout(reconnectTimer);
    this.#reconnectTimers.delete(serverId);
    this.#reconnectAttempts.delete(serverId);
    this.#offlineHosts.delete(serverId);
    this.#presenceOfflineHosts.delete(serverId);
    this.#seenOnlineAt.delete(serverId);
    this.#transportConnectedAt.delete(serverId);
    this.#transportDrops.delete(serverId);
    this.#liveDrops.delete(serverId);
    this.#liveDropRetried.delete(serverId);
    this.#startingHosts.delete(serverId);
    this.#authenticationPaused.delete(serverId);
    this.#sockets.delete(serverId);
    this.#snapshotRequests.delete(serverId);
  }

  readonly ensure = Effect.fn("RemoteEventStream.ensure")(function* (
    this: RemoteEventStream,
    serverId: string,
    checkLiveConnection = false,
  ) {
    const server = this.#servers.find(serverId);
    if (server?.transport === "webrtc-v2") {
      if (
        !this.#enabled ||
        this.#reconnectTimers.has(serverId) ||
        this.#authenticationPaused.has(serverId) ||
        this.#transportAttempts.has(serverId)
      )
        return;
      this.#transportAttempts.add(serverId);
      const transport = this.#transport;
      if (transport)
        yield* Effect.forkIn(
          (checkLiveConnection
            ? transport.retry(serverId, REMOTE_WAKE_PROBE_TIMEOUT_MS)
            : transport.connect(serverId)
          ).pipe(
            Effect.catch(() =>
              Effect.sync(() => {
                if (!transport.isWaitingForHost(serverId)) this.scheduleReconnect(serverId);
              }),
            ),
            Effect.ensuring(
              Effect.sync(() => {
                this.#transportAttempts.delete(serverId);
              }),
            ),
          ),
          this.#scope,
          { startImmediately: true },
        );
      return;
    }
    if (
      !server ||
      !this.#enabled ||
      this.#controllers.has(serverId) ||
      this.#reconnectTimers.has(serverId) ||
      this.#authenticationPaused.has(serverId)
    ) {
      return;
    }
    yield* Effect.forkIn(this.#connectEvents(serverId), this.#scope, { startImmediately: true });
  }).bind(this);

  readonly restart = Effect.fn("RemoteEventStream.restart")(function* (
    this: RemoteEventStream,
    serverId: string,
    resetBackoff = false,
  ) {
    this.#controllers.get(serverId)?.abort();
    this.#controllers.delete(serverId);
    const reconnectTimer = this.#reconnectTimers.get(serverId);
    if (reconnectTimer) clearTimeout(reconnectTimer);
    this.#reconnectTimers.delete(serverId);
    if (resetBackoff) this.resumeReconnect(serverId);
    yield* this.ensure(serverId);
  }).bind(this);

  scheduleReconnect(serverId: string): void {
    if (!this.#enabled || this.#reconnectTimers.has(serverId)) return;
    if (!this.#servers.has(serverId)) return;
    if (this.#authenticationPaused.has(serverId)) return;
    const liveDrop = this.#liveDrops.delete(serverId);
    const attempt = (this.#reconnectAttempts.get(serverId) ?? 0) + 1;
    const seenOnlineAt = this.#seenOnlineAt.get(serverId);
    const recentlyOnline = seenOnlineAt !== undefined && Date.now() - seenOnlineAt < REMOTE_HOST_RECENTLY_ONLINE_MS;
    const hostOffline =
      this.#presenceOfflineHosts.has(serverId) || (this.#offlineHosts.has(serverId) && !recentlyOnline);
    const starting = this.#startingHosts.has(serverId);
    if (liveDrop && attempt === 1 && !this.#liveDropRetried.has(serverId) && !hostOffline && !starting) {
      this.#liveDropRetried.add(serverId);
      this.#armReconnect(
        serverId,
        REMOTE_EVENT_LIVE_DROP_RETRY_MIN_MS + Math.round(Math.random() * REMOTE_EVENT_LIVE_DROP_RETRY_SPREAD_MS),
      );
      return;
    }
    this.#reconnectAttempts.set(serverId, attempt);
    const offlineDelay = this.#appFocused ? REMOTE_HOST_OFFLINE_RETRY_MS : REMOTE_HOST_OFFLINE_UNFOCUSED_RETRY_MS;
    const maximumDelay = hostOffline ? offlineDelay : REMOTE_EVENT_RECONNECT_MAX_MS;
    const exponentialDelay = hostOffline
      ? offlineDelay
      : Math.min(REMOTE_EVENT_RECONNECT_MAX_MS, REMOTE_EVENT_RECONNECT_BASE_MS * 2 ** (attempt - 1));
    const jitter = exponentialDelay * REMOTE_EVENT_RECONNECT_JITTER * (Math.random() * 2 - 1);
    const delay = starting
      ? HOSTED_SERVER_START_RETRY_MS
      : Math.min(maximumDelay, Math.max(REMOTE_EVENT_RECONNECT_FLOOR_MS, Math.round(exponentialDelay + jitter)));
    this.#armReconnect(serverId, delay);
  }

  #armReconnect(serverId: string, delay: number): void {
    const timer = setTimeout(() => {
      this.#reconnectTimers.delete(serverId);
      this.#offlineHosts.delete(serverId);
      void Effect.runPromise(this.ensure(serverId)).catch(() => undefined);
    }, delay);
    this.#reconnectTimers.set(serverId, timer);
  }

  readonly #connectEvents = Effect.fn("RemoteEventStream.connectEvents")(function* (
    this: RemoteEventStream,
    serverId: string,
  ): Effect.fn.Return<void, RemoteWorkflowError> {
    if (!this.#enabled || this.#controllers.has(serverId)) return;
    const server = yield* remoteDecode(() => this.#servers.require(serverId));
    if (server.transport === "webrtc-v2") return;
    const controller = new AbortController();
    this.#controllers.set(serverId, controller);
    let opened = false;
    let openedAt = 0;
    let authenticationFailed = false;
    let protocolFailed = false;
    const closed: { code?: number } = {};
    const attempt0 = yield* Effect.gen({ self: this }, function* () {
      const compatibility = yield* this.#client.ensureCompatibility(server, true);
      if (controller.signal.aborted || !this.#enabled || !this.#servers.has(serverId)) {
        if (this.#controllers.get(serverId) === controller) this.#controllers.delete(serverId);
        return;
      }
      const eventsUrl = new URL(TEAM_API_ROUTES.events, server.apiUrl);
      eventsUrl.protocol = eventsUrl.protocol === "https:" ? "wss:" : "ws:";
      const socketProtocols = this.#appVersion
        ? [TEAM_PROTOCOL_V1_WEBSOCKET, `openbot-token.${this.#servers.token(server)}`]
        : [REMOTE_EVENT_SNAPSHOT_PROTOCOL, REMOTE_EVENT_PROTOCOL, `openbot-token.${this.#servers.token(server)}`];
      const queueWelcome =
        !!this.#appVersion && supportsQueueWelcome(compatibility.negotiatedProtocol, compatibility.capabilities);
      const socket = yield* remoteDecode(() => new WebSocket(eventsUrl, socketProtocols));
      let agentEventsReady = false;
      const bufferedAgentEvents: AgentEvent[] = [];
      const abort = () => socket.close(1000, "Client stopped");
      controller.signal.addEventListener("abort", abort, {
        once: true,
      });
      yield* Effect.callback<void, RemoteWorkflowError>((resume) => {
        const resolve = () => resume(Effect.void);
        const reject = (cause: unknown) => resume(Effect.fail(new RemoteWorkflowError({ cause })));
        socket.addEventListener(
          "open",
          () => {
            opened = true;
            openedAt = Date.now();
            this.#sockets.set(serverId, socket);
            this.#sendEventScope(serverId, socket);
            this.#connections.markConnected(serverId);
            this.#connections.setCompatibility(serverId, compatibility);
            this.#authenticationPaused.delete(serverId);
            this.#onChanged();
            this.#onEventsOpen(serverId);
            if (this.#supportsRuntimeSnapshots(serverId, socket)) {
              agentEventsReady = true;
            } else {
              void Effect.runPromise(
                Effect.forkIn(
                  Effect.gen({ self: this }, function* () {
                    yield* this.#agents.refreshAgentState(serverId);
                    if (this.#sockets.get(serverId) !== socket) return;
                    agentEventsReady = true;
                    for (const event of bufferedAgentEvents) yield* this.#agents.forward(serverId, event, true);
                    bufferedAgentEvents.length = 0;
                  }).pipe(
                    Effect.catch(() => Effect.sync(() => socket.close(1000, "Initial agent state is unavailable"))),
                  ),
                  this.#scope,
                ),
              ).catch(() => undefined);
            }
          },
          { once: true },
        );
        socket.addEventListener("message", (message) => {
          if (!isString(message.data)) {
            protocolFailed = true;
            this.#connections.reportError(
              serverId,
              new RemoteProtocolError("protocol_error", sourceText("error.remote.binaryEvent")),
            );
            socket.close(1000, "Text event payloads are required");
            return;
          }
          if (Buffer.byteLength(message.data) > REMOTE_EVENT_PAYLOAD_LIMIT) {
            protocolFailed = true;
            this.#connections.reportError(
              serverId,
              new RemoteProtocolError("protocol_error", sourceText("error.remote.eventTooLarge")),
            );
            socket.close(1000, "Event payload is too large");
            return;
          }
          try {
            const value = JSON.parse(message.data);
            const sync = decodeSyncServerMessage(value);
            if (sync) {
              this.#onSync(serverId, sync);
              return;
            }
            const optional = optionalTeamEvent(value, {
              agentTaskUiBlocks: true,
              agentTaskSubagents: true,
              promptMultiSelect: true,
              deltaItemType: true,
            });
            const decoded = optional
              ? { kind: "known" as const, event: optionalTeamEventToCurrent(optional) }
              : decodeTeamProtocolV8BaseCurrentEvent(value);
            if (decoded.kind === "unknown") return;
            if (decoded.kind === "invalid") {
              protocolFailed = true;
              this.#connections.reportError(
                serverId,
                new RemoteProtocolError("protocol_error", sourceText("error.remote.invalidKnownEvent")),
              );
              socket.close(1000, "Invalid known event payload");
              return;
            }
            const event = queueWelcome ? withQueueEventWelcome(decoded.event, value) : decoded.event;
            if (this.#advertises(serverId, SKILL_LEARNING_CAPABILITY)) addSkillSuggestionNames(event, value);
            if (this.#advertises(serverId, TEAM_PROMPT_DETAIL_CAPABILITY)) addPromptQuestionDetails(event, value);
            addVoiceRecordings(event, value);
            addAttachmentDimensions(event, value);
            if (event.type === "team-identity") {
              this.#onServerIdentity(serverId, { serverName: event.serverName, logoVersion: event.logoVersion });
            } else if (event.type === "team-presence") {
              this.#onPresence(serverId, event.snapshot);
            } else if (event.type === "team-direct-message") {
              this.#onDirectMessage(serverId, event);
            } else if (event.type === "team-direct-typing") {
              this.#onDirectTyping(serverId, event);
            } else if (event.type === "host-restart") {
              this.#onHostRestart(serverId, event);
            } else if (event.type === "host-appearance") {
              this.#onHostAppearance(serverId, event);
            } else if (event.type === "remote-chat-content") {
              this.#onRemoteChatContent(serverId, event.enabled);
            } else if (event.type === "machine-alert") {
              this.#onMachineAlert(serverId, event);
            } else if (event.type === "live-voice") {
              this.#onLiveVoice(serverId, event);
            } else if (event.type === "gemini-live-voice") {
              this.#onGeminiLive(serverId, event);
            } else if (event.type === "client-browser-command") {
            } else if (event.type === "client-computer-command") {
              this.#onClientComputerCommand(serverId, event);
            } else {
              if (!agentEventsReady) {
                if (bufferedAgentEvents.length >= REMOTE_EVENT_INITIAL_BUFFER_LIMIT) {
                  socket.close(1000, "Initial agent event buffer is full");
                  return;
                }
                bufferedAgentEvents.push(event);
              } else {
                void Effect.runPromise(
                  Effect.forkIn(this.#agents.forward(serverId, event), this.#scope, { startImmediately: true }),
                ).catch(() => undefined);
              }
            }
          } catch {
            protocolFailed = true;
            this.#connections.reportError(
              serverId,
              new RemoteProtocolError("protocol_error", sourceText("error.remote.invalidJson")),
            );
            socket.close(1000, "Invalid event payload");
          }
        });
        socket.addEventListener(
          "error",
          () => {
            socket.close(1000, "Remote events are unavailable");
            reject(new Error(sourceText("error.remote.eventsUnavailable")));
          },
          { once: true },
        );
        socket.addEventListener(
          "close",
          (event) => {
            closed.code = event.code;
            if (this.#sockets.get(serverId) === socket) {
              this.#sockets.delete(serverId);
              this.#snapshotRequests.delete(serverId);
            }
            if (opened && !this.#sockets.has(serverId)) this.#onEventsClosed(serverId);
            resolve();
          },
          { once: true },
        );
        return Effect.sync(() => {
          controller.signal.removeEventListener("abort", abort);
          socket.close(1000, "Client stopped");
        });
      });
      if (!controller.signal.aborted && !protocolFailed) {
        this.#connections.setState(serverId, "offline");
        this.#onOffline(serverId);
        this.#onChanged();
      }
    }).pipe(Effect.result);
    if (Result.isFailure(attempt0)) {
      const error = attempt0.failure.cause;
      if (!controller.signal.aborted) {
        if (error instanceof RemoteProtocolError) {
          protocolFailed = true;
          this.#connections.reportError(serverId, error);
        } else {
          const refused = opened ? null : yield* this.#eventCredentialsRefusalEffect(server);
          authenticationFailed = refused !== null && (refused.status === 401 || refused.status === 403);
          if (authenticationFailed) {
            this.#connections.reportError(
              serverId,
              new RemoteRequestError(
                401,
                sourceText("error.remote.signInAgain"),
                null,
                referenceFrom("http", refused?.status, refused?.code),
              ),
            );
          } else {
            this.#connections.reportUnreachable(
              serverId,
              (refused ? referenceFrom("http", refused.status, refused.code) : null) ??
                (closed.code === undefined ? undefined : `ws/close/${closed.code}`),
            );
            this.#onOffline(serverId);
            this.#onChanged();
          }
        }
      }
    }
    if (this.#controllers.get(serverId) === controller) this.#controllers.delete(serverId);
    if (openedAt > 0 && Date.now() - openedAt >= REMOTE_EVENT_HEALTHY_MS) {
      this.#reconnectAttempts.delete(serverId);
    }
    if (!controller.signal.aborted && !authenticationFailed && !protocolFailed) this.scheduleReconnect(serverId);
  });

  #sendEventScope(serverId: string, socket: WebSocket): void {
    if (socket.readyState !== WebSocket.OPEN) return;
    if (
      this.#appVersion
        ? socket.protocol !== TEAM_PROTOCOL_V1_WEBSOCKET
        : !this.#supportsRuntimeSnapshots(serverId, socket)
    ) {
      return;
    }
    socket.send(
      encodeTeamProtocolV1CurrentClientEvent({
        type: "agent-event-scope",
        includeConversations: this.#servers.activeServerId === serverId || this.#chatWindowServerIds.has(serverId),
        ...(this.#appVersion
          ? {
              capabilities: teamCapabilitiesForProtocol(
                this.#connections.compatibilityFor(serverId)?.negotiatedProtocol,
              ),
            }
          : {}),
      }),
    );
  }

  readonly #eventCredentialsRefusalEffect = Effect.fn("RemoteEventStream.eventCredentialsRefusal")(function* (
    this: RemoteEventStream,
    server: StoredRemoteServerView,
  ): Effect.fn.Return<RemoteRequestError | null, RemoteWorkflowError> {
    return yield* Effect.gen({ self: this }, function* () {
      const compatibility = yield* this.#client.ensureCompatibility(server);
      yield* requestJson(server.apiUrl, TEAM_API_ROUTES.me, (value) => decodeRecord(value, "team member"), {
        token: this.#servers.token(server),
        ...this.#client.requestProtocol(compatibility),
      }).pipe(
        Effect.mapError(
          (error) =>
            new RemoteWorkflowError({
              cause: error instanceof RemoteRequestError || error instanceof RemoteProtocolError ? error : error.cause,
            }),
        ),
      );
      return null;
    }).pipe(Effect.catch(({ cause: error }) => Effect.succeed(error instanceof RemoteRequestError ? error : null)));
  });

  #advertises(serverId: string, capability: TeamCurrentCapability): boolean {
    if (!this.#appVersion) return false;
    return supportsTeamCapability(
      teamCapabilitiesForProtocol(this.#connections.compatibilityFor(serverId)?.negotiatedProtocol),
      capability,
    );
  }

  #supportsCapability(serverId: string, capability: TeamCurrentCapability): boolean {
    const capabilities = this.#connections.compatibilityFor(serverId)?.capabilities;
    return capabilities ? supportsTeamCapability(capabilities, capability) : false;
  }

  #supportsRuntimeSnapshots(serverId: string, socket: WebSocket): boolean {
    return this.#appVersion
      ? this.#supportsCapability(serverId, "agent-runtime-snapshots")
      : socket.protocol === REMOTE_EVENT_SNAPSHOT_PROTOCOL;
  }
}
