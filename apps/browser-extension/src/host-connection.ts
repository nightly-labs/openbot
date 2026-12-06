import { isAgentEvent, isTeamRealtimeEvent } from "@openbot/contracts/ipc";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { AGENT_TASK_UI_BLOCKS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-task-ui-blocks-v1";
import { CHANNEL_BROWSER_CAPABILITY } from "@openbot/contracts/team-protocol/channel-browser-v1";
import { CHANNEL_ISOLATION_CAPABILITY } from "@openbot/contracts/team-protocol/channel-isolation-v1";
import { CHANNEL_PICTURE_CAPABILITY } from "@openbot/contracts/team-protocol/channel-picture-v1";
import { TEAM_CLIENT_KIND_HEADER } from "@openbot/contracts/team-protocol/client-kind-v1";
import {
  readTeamHostCompatibility,
  TEAM_CURRENT_CAPABILITIES,
  TEAM_WEB_CLIENT_PROTOCOL,
  teamCapabilityHeaders,
} from "@openbot/contracts/team-protocol/current";
import { LARGE_AGENT_LISTS_CLOSE_REASON } from "@openbot/contracts/team-protocol/large-agent-lists-v1";
import { MCP_MANY_SERVERS_CAPABILITY } from "@openbot/contracts/team-protocol/mcp-many-servers-v1";
import { PROVIDER_MANY_ACCOUNTS_V2_CAPABILITY } from "@openbot/contracts/team-protocol/provider-many-accounts-v2";
import { type TeamSideRouteOptions, teamSideRouteCodec } from "@openbot/contracts/team-protocol/side-routes";
import { STORAGE_WORKFLOW_FILES_CAPABILITY } from "@openbot/contracts/team-protocol/storage-workflow-files-v1";
import type { SyncClientMessage, SyncServerMessage } from "@openbot/contracts/team-protocol/sync-v1";
import {
  encodeTeamProtocolV1ClientEvent,
  TEAM_APP_VERSION_HEADER,
  TEAM_PROTOCOL_V1_WEBSOCKET,
  TEAM_PROTOCOL_VERSION_HEADER,
} from "@openbot/contracts/team-protocol/v1";
import {
  decodeTeamProtocolV2Json,
  TEAM_PROTOCOL_V2_MAX_FILE_BYTES,
  type TeamProtocolV2Json,
} from "@openbot/contracts/team-protocol/v2";
import {
  decodeVoiceTranscription,
  VOICE_TRANSCRIPTION_ROUTES,
} from "@openbot/contracts/team-protocol/voice-transcription-v1";
import { runTeamEffect } from "@openbot/team-client";
import { base64ToBytes, bytesToBase64 } from "@openbot/team-client/base64";
import { verifyEd25519Base64Url } from "@openbot/team-client/ed25519";
import {
  RemoteDirectoryError,
  RemoteTeamDirectoryClient,
  type RemoteTeamHost,
} from "@openbot/team-client/remote-directory";
import {
  createRemoteTeamPeer,
  type RemoteFileUpload,
  type RemoteLargeDownload,
  type RemoteTeamCommandResult,
  type RemoteTeamConnectionUpdate,
  type RemoteTeamEvent,
  type RemoteTeamPeerActions,
} from "@openbot/team-client/remote-peer";
import type { TeamApiRequest } from "@openbot/team-client/team-api-requests";
import { currentText } from "@openbot/ui/text";
import { ACCOUNT_API_URL } from "./account";
import type { HostFile } from "./attachment-media";
import { readDirectCompatibility, readDirectIdentity, serverUrl } from "./direct-server";
import {
  type DirectServerSession,
  type ExtensionSession,
  forgetHostList,
  hostKeys,
  hostListCache,
  readHostProtocols,
  saveHostProtocol,
} from "./extension-storage";

const FILE_DOWNLOAD: RemoteLargeDownload = { maxBytes: TEAM_PROTOCOL_V2_MAX_FILE_BYTES };
const TRANSCRIPTION_TIMEOUT_MS = 125_000;

type HostProblem = "identity_changed" | "update_required" | "unavailable" | "server_off";

const SERVER_OFF_REFERENCE = "signal/host_unavailable";

class HostConnectionError extends Error {
  constructor(
    readonly problem: HostProblem,
    message: string,
  ) {
    super(message);
  }
}

class SessionEndedError extends Error {}

export interface HostConnectionEvents {
  event: (event: RemoteTeamEvent) => void;
  sync?: (message: SyncServerMessage) => void;
  state: (update: RemoteTeamConnectionUpdate) => void;
  sessionEnded: () => void;
}

export interface HostConnection {
  listHosts: () => Promise<RemoteTeamHost[]>;
  connect: (host: RemoteTeamHost) => Promise<string[]>;
  request: TeamApiRequest;
  sendSync: (message: SyncClientMessage) => Promise<void>;
  syncAvailable: boolean;
  download: (attachmentId: string) => Promise<HostFile>;
  transcribe: (wav: Uint8Array) => Promise<string>;
  dispose: () => Promise<void>;
  abandon: () => Promise<void>;
}

export async function createHostConnection(
  session: ExtensionSession,
  events: HostConnectionEvents,
): Promise<HostConnection> {
  const accountId = session.user.id;
  const keys = hostKeys(accountId);
  const protocols = await readHostProtocols(accountId);
  const directory = new RemoteTeamDirectoryClient({
    apiUrl: ACCOUNT_API_URL,
    token: session.token,
    fetch: (input, init) => fetch(input, init),
    hostKeys: keys,
    verifyHostKeySignature: verifyEd25519Base64Url,
    hostListCache: hostListCache(accountId),
  });
  let keepSession = false;
  let startedSession: { hostId: string; sessionId: string } | null = null;
  async function bootstrap(hostId: string, clientPublicKey: string, sessionId: string | null) {
    const known = sessionId ?? (startedSession?.hostId === hostId ? startedSession.sessionId : null);
    try {
      const value = await runTeamEffect(
        directory.createBootstrap(hostId, clientPublicKey, known, (started) => {
          startedSession = { hostId, sessionId: started };
        }),
      );
      startedSession = { hostId, sessionId: value.sessionId };
      return value;
    } catch (error) {
      if (sessionId !== null || known === null || !isRefusedSession(error)) throw error;
      startedSession = null;
      return bootstrap(hostId, clientPublicKey, null);
    }
  }
  const actions: { current: RemoteTeamPeerActions } = {
    current: {
      getBootstrap: async (hostId, clientPublicKey, sessionId) => {
        try {
          return await bootstrap(hostId, clientPublicKey, sessionId);
        } catch (error) {
          if (isRefusedSession(error)) events.sessionEnded();
          throw error;
        }
      },
      endSession: (sessionId) => {
        if (startedSession?.sessionId === sessionId) startedSession = null;
        return keepSession ? Promise.resolve() : runTeamEffect(directory.endSession(sessionId));
      },
      onConnectionUpdate: async (update) => {
        if (update.code === "session_revoked") events.sessionEnded();
        events.state(update);
      },
      onTeamEvent: async (_hostId, event) => events.event(event),
      onSyncEvent: async (hostId, message) => {
        if (hostId === connectedHostId) events.sync?.(message);
      },
    },
  };
  const peer = createRemoteTeamPeer(actions, {
    hostProtocols: {
      get: (hostId) => protocols.get(hostId),
      set: (hostId, protocol) => {
        protocols.set(hostId, protocol);
        void saveHostProtocol(accountId, hostId, protocol);
      },
    },
    clientProtocol: TEAM_WEB_CLIENT_PROTOCOL,
    clientKind: "extension",
  });
  let connectedHostId: string | null = null;
  let generation = 0;

  async function send(
    method: string,
    path: string,
    body: TeamProtocolV2Json = {},
    options: { largeDownload?: RemoteLargeDownload; upload?: RemoteFileUpload; timeoutMs?: number } = {},
  ): Promise<TeamProtocolV2Json> {
    const current = generation;
    const result = await peer.execute({ id: crypto.randomUUID(), type: "request", method, path, body, ...options });
    if (current !== generation) throw new Error(currentText().t("extension.connection.changed"));
    if (!result.ok || (result.status ?? 500) >= 400)
      throw new Error(hostRefusal(result) ?? currentText().t("extension.connection.requestFailed"));
    return result.body ?? null;
  }

  async function connectTo(host: RemoteTeamHost): Promise<string[]> {
    generation += 1;
    if (connectedHostId !== null && connectedHostId !== host.hostId)
      await peer.execute({ id: crypto.randomUUID(), type: "disconnect" });
    connectedHostId = host.hostId;
    const pinned = await keys.get(host.hostId);
    if (pinned && pinned !== host.devicePublicKey)
      throw new HostConnectionError(
        "identity_changed",
        currentText().t("extension.connection.identityChanged", { server: host.name }),
      );
    if (!pinned) await keys.set(host.hostId, host.devicePublicKey);
    peer.setWaitForHost(host.hosted === true);
    const result = await peer.execute({
      id: crypto.randomUUID(),
      type: "connect",
      hostId: host.hostId,
      hostPublicKey: host.devicePublicKey,
    });
    if (!result.ok && result.reference === SERVER_OFF_REFERENCE)
      throw new HostConnectionError(
        "server_off",
        currentText().t("extension.connection.offline", { server: host.name }),
      );
    if (!result.ok)
      throw new HostConnectionError(
        "unavailable",
        result.error ?? currentText().t("extension.connection.offline", { server: host.name }),
      );
    const { support, negotiated } = await readTeamHostCompatibility(
      () => send("GET", TEAM_API_ROUTES.compatibility),
      TEAM_WEB_CLIENT_PROTOCOL,
    );
    if (negotiated.update)
      throw new HostConnectionError(
        "update_required",
        currentText().t(
          negotiated.update === "client_update_required"
            ? "extension.connection.updateExtension"
            : "extension.connection.updateServer",
          { server: host.name },
        ),
      );
    return support.capabilities;
  }

  async function dispose() {
    generation += 1;
    await peer.dispose().catch(() => undefined);
  }

  return {
    listHosts: () => runTeamEffect(directory.listHosts()),
    async connect(host) {
      try {
        return await connectTo(host);
      } catch (error) {
        if (listMayBeStale(error)) await forgetHostList();
        throw error;
      }
    },
    request: async (method, path, decode, body, upload) =>
      decode(await send(method, path, body, upload ? { upload } : {})),
    sendSync: (message) => peer.sendSync(message),
    syncAvailable: true,
    async download(attachmentId) {
      const value = await send("GET", TEAM_API_ROUTES.attachment(attachmentId), {}, { largeDownload: FILE_DOWNLOAD });
      if (!isDynamicRecord(value) || !isString(value.name) || !isString(value.mimeType) || !isString(value.base64))
        throw new Error(currentText().t("extension.connection.requestFailed"));
      return { name: value.name, mimeType: value.mimeType, base64: value.base64 };
    },
    async transcribe(wav) {
      const upload: RemoteFileUpload = { name: "dictation.wav", mimeType: "audio/wav", base64: bytesToBase64(wav) };
      const answer = await send(
        "POST",
        VOICE_TRANSCRIPTION_ROUTES.transcribe,
        {},
        {
          upload,
          timeoutMs: TRANSCRIPTION_TIMEOUT_MS,
        },
      );
      return decodeVoiceTranscription(answer).text;
    },
    dispose,
    async abandon() {
      keepSession = true;
      await dispose();
    },
  };
}

export function canRetryConnection(error: unknown): boolean {
  if (error instanceof SessionEndedError) return false;
  return !(error instanceof HostConnectionError) || error.problem === "unavailable" || error.problem === "server_off";
}

export function isServerOff(error: unknown): boolean {
  return error instanceof HostConnectionError && error.problem === "server_off";
}

function listMayBeStale(error: unknown): boolean {
  return (
    error instanceof HostConnectionError && (error.problem === "identity_changed" || error.problem === "unavailable")
  );
}

export function isRefusedSession(error: unknown): boolean {
  return error instanceof RemoteDirectoryError && (error.status === 401 || error.status === 403);
}

function hostRefusal(result: RemoteTeamCommandResult): string | null {
  const reason = result.ok ? (isDynamicRecord(result.body) ? result.body.error : undefined) : result.error;
  if (!isString(reason) || !reason.trim()) return null;
  const text = reason.trim();
  return text.length > 300 ? `${text.slice(0, 299)}…` : text;
}

const DIRECT_REQUEST_TIMEOUT_MS = 20_000;
const DIRECT_FILE_TIMEOUT_MS = 300_000;

function directSideRouteOptions(capabilities: readonly string[]): TeamSideRouteOptions {
  const has = (capability: string) => capabilities.includes(capability);
  return {
    channelIsolation: has(CHANNEL_ISOLATION_CAPABILITY),
    channelPicture: has(CHANNEL_PICTURE_CAPABILITY),
    channelBrowser: has(CHANNEL_BROWSER_CAPABILITY),
    mcpManyServers: has(MCP_MANY_SERVERS_CAPABILITY),
    providerManyAccountsV2: has(PROVIDER_MANY_ACCOUNTS_V2_CAPABILITY),
    agentTaskUiBlocks: has(AGENT_TASK_UI_BLOCKS_CAPABILITY),
    storageWorkflowFiles: has(STORAGE_WORKFLOW_FILES_CAPABILITY),
  };
}

function directErrorText(value: unknown): string {
  const record = isDynamicRecord(value) ? value : null;
  const error = record?.error;
  if (isString(error) && error.trim()) return error;
  if (isDynamicRecord(error) && isString(error.message) && error.message.trim()) return error.message;
  return currentText().t("extension.connection.requestFailed");
}

export async function createDirectHostConnection(input: {
  address: string;
  session: DirectServerSession;
  events: HostConnectionEvents;
}): Promise<HostConnection> {
  const { address, session, events } = input;
  const keys = hostKeys(`direct:${address}`);
  let protocol = TEAM_WEB_CLIENT_PROTOCOL.minimum;
  let capabilities: readonly string[] = [];
  let socket: WebSocket | null = null;
  let generation = 0;
  let disposed = false;

  function headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${session.token}`,
      [TEAM_PROTOCOL_VERSION_HEADER]: String(protocol),
      [TEAM_APP_VERSION_HEADER]: chrome.runtime.getManifest().version,
      [TEAM_CLIENT_KIND_HEADER]: "extension",
      ...teamCapabilityHeaders(protocol, capabilities),
    };
  }

  function connectEvents(hostId: string): void {
    if (socket && socket.readyState <= WebSocket.OPEN) return;
    const url = serverUrl(address, TEAM_API_ROUTES.events);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    const next = new WebSocket(url.toString(), [TEAM_PROTOCOL_V1_WEBSOCKET, `openbot-token.${session.token}`]);
    socket = next;
    next.addEventListener("open", () => {
      if (disposed || socket !== next) return;
      next.send(
        encodeTeamProtocolV1ClientEvent({
          type: "agent-event-scope",
          includeConversations: true,
          capabilities: TEAM_CURRENT_CAPABILITIES.filter((capability) => capabilities.includes(capability)),
        }),
      );
      events.state({ hostId, state: "online", message: null });
    });
    next.addEventListener("message", (message) => {
      if (disposed || socket !== next || typeof message.data !== "string") return;
      let value: unknown;
      try {
        value = JSON.parse(message.data);
      } catch {
        return;
      }
      if (isAgentEvent(value) || isTeamRealtimeEvent(value)) events.event(value);
    });
    next.addEventListener("close", (event) => {
      if (socket !== next) return;
      socket = null;
      if (disposed) return;
      if (event.code === 1008) {
        if (event.reason === LARGE_AGENT_LISTS_CLOSE_REASON)
          events.state({ hostId, state: "offline", message: null, code: "protocol_error" });
        else events.sessionEnded();
        return;
      }
      events.state({ hostId, state: "offline", message: null, resync: true });
    });
  }

  async function send(
    method: string,
    path: string,
    body: TeamProtocolV2Json = {},
    options: { upload?: RemoteFileUpload; timeoutMs?: number } = {},
  ): Promise<TeamProtocolV2Json> {
    const current = generation;
    const sideRoute = teamSideRouteCodec(path);
    const sideOptions = directSideRouteOptions(capabilities);
    const upload = options.upload ? new Uint8Array(base64ToBytes(options.upload.base64)) : null;
    const text =
      upload || method === "GET" || body === null || body === undefined
        ? undefined
        : JSON.stringify(sideRoute ? sideRoute.request(path, body, sideOptions) : body);
    const response = await fetch(serverUrl(address, path), {
      method,
      cache: "no-store",
      headers: {
        ...headers(),
        ...(upload ? { "Content-Type": options.upload?.mimeType ?? "application/octet-stream" } : {}),
        ...(text === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(upload ? { body: upload } : text === undefined ? {} : { body: text }),
      signal: AbortSignal.timeout(
        options.timeoutMs ?? (options.upload ? DIRECT_FILE_TIMEOUT_MS : DIRECT_REQUEST_TIMEOUT_MS),
      ),
    });
    if (current !== generation) throw new Error(currentText().t("extension.connection.changed"));
    if (response.status === 204) return null;
    if (response.status === 401) {
      events.sessionEnded();
      throw new SessionEndedError(currentText().t("extension.signIn.sessionFailed"));
    }
    const value = await response.json().catch(() => null);
    if (!response.ok) throw new Error(directErrorText(value));
    return sideRoute ? sideRoute.response(path, response.status, value, sideOptions) : decodeTeamProtocolV2Json(value);
  }

  async function connectTo(host: RemoteTeamHost): Promise<string[]> {
    generation += 1;
    const compatibility = await readDirectCompatibility(address);
    protocol = compatibility.protocol;
    capabilities = compatibility.capabilities;
    connectEvents(host.hostId);
    events.state({ hostId: host.hostId, state: "online", message: null });
    return [...capabilities];
  }

  return {
    async listHosts() {
      const identity = await readDirectIdentity(address);
      const pinned = await keys.get(identity.serverId);
      if (pinned && pinned !== identity.publicKey)
        throw new HostConnectionError(
          "identity_changed",
          currentText().t("extension.connection.identityChanged", { server: identity.serverName }),
        );
      if (!pinned) await keys.set(identity.serverId, identity.publicKey);
      return [
        {
          hostId: identity.serverId,
          name: identity.serverName,
          logoKey: null,
          devicePublicKey: identity.publicKey,
          membershipId: session.memberId,
          role: session.role,
          hosted: false,
        },
      ];
    },
    async connect(host) {
      try {
        return await connectTo(host);
      } catch (error) {
        if (listMayBeStale(error)) await forgetHostList();
        throw error;
      }
    },
    request: async (method, path, decode, body, upload) =>
      decode(await send(method, path, body, upload ? { upload } : {})),
    sendSync: () => Promise.resolve(),
    syncAvailable: false,
    async download(attachmentId) {
      const response = await fetch(serverUrl(address, TEAM_API_ROUTES.attachment(attachmentId)), {
        cache: "no-store",
        headers: headers(),
        signal: AbortSignal.timeout(DIRECT_FILE_TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(currentText().t("extension.connection.requestFailed"));
      const bytes = new Uint8Array(await response.arrayBuffer());
      const disposition = response.headers.get("content-disposition") ?? "";
      const name = /filename\*=UTF-8''([^;]+)/iu.exec(disposition)?.[1];
      return {
        name: name ? decodeURIComponent(name) : currentText().t("attachment.error.fileFallback"),
        mimeType: response.headers.get("content-type") ?? "application/octet-stream",
        base64: bytesToBase64(bytes),
      };
    },
    async transcribe(wav) {
      const response = await fetch(serverUrl(address, VOICE_TRANSCRIPTION_ROUTES.transcribe), {
        method: "POST",
        cache: "no-store",
        headers: { ...headers(), "Content-Type": "audio/wav" },
        body: new Uint8Array(wav),
        signal: AbortSignal.timeout(TRANSCRIPTION_TIMEOUT_MS),
      });
      const value = await response.json().catch(() => null);
      if (!response.ok) throw new Error(directErrorText(value));
      return decodeVoiceTranscription(value).text;
    },
    async dispose() {
      generation += 1;
      disposed = true;
      socket?.close();
      socket = null;
    },
    abandon: () => Promise.resolve(),
  };
}
