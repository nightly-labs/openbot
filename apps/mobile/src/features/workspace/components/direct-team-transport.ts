import { isAgentEvent, isTeamRealtimeEvent } from "@openbot/contracts/ipc";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { AGENT_TASK_UI_BLOCKS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-task-ui-blocks-v1";
import { TEAM_BROWSER_VIEW_CAPABILITY } from "@openbot/contracts/team-protocol/browser-view-v1";
import { CHANNEL_BROWSER_CAPABILITY } from "@openbot/contracts/team-protocol/channel-browser-v1";
import { CHANNEL_ISOLATION_CAPABILITY } from "@openbot/contracts/team-protocol/channel-isolation-v1";
import { CHANNEL_PICTURE_CAPABILITY } from "@openbot/contracts/team-protocol/channel-picture-v1";
import { TEAM_CLIENT_KIND_HEADER } from "@openbot/contracts/team-protocol/client-kind-v1";
import { TEAM_CURRENT_CAPABILITIES, teamCapabilityHeaders } from "@openbot/contracts/team-protocol/current";
import { MCP_MANY_SERVERS_CAPABILITY } from "@openbot/contracts/team-protocol/mcp-many-servers-v1";
import { PROVIDER_MANY_ACCOUNTS_V2_CAPABILITY } from "@openbot/contracts/team-protocol/provider-many-accounts-v2";
import { type TeamSideRouteOptions, teamSideRouteCodec } from "@openbot/contracts/team-protocol/side-routes";
import { STORAGE_WORKFLOW_FILES_CAPABILITY } from "@openbot/contracts/team-protocol/storage-workflow-files-v1";
import { SYNC_CAPABILITY } from "@openbot/contracts/team-protocol/sync-v1";
import {
  encodeTeamProtocolV1ClientEvent,
  TEAM_APP_VERSION_HEADER,
  TEAM_PROTOCOL_V1_WEBSOCKET,
  TEAM_PROTOCOL_VERSION_HEADER,
} from "@openbot/contracts/team-protocol/v1";
import type { TeamProtocolV2Json } from "@openbot/contracts/team-protocol/v2";
import { sourceText } from "@openbot/i18n/source";
import { base64ToBytes, bytesToBase64 } from "@openbot/team-client/base64";
import type {
  RemoteDownloadWatch,
  RemoteFileUpload,
  RemoteLargeDownload,
  RemoteTeamCommandResult,
  RemoteTeamConnectionUpdate,
  RemoteTeamDiagnostic,
  RemoteTeamEvent,
} from "@openbot/team-client/remote-peer";
import { File } from "expo-file-system";
import { directServerUrl, readDirectCompatibility } from "@/features/servers/model/direct-server";
import { supportLog } from "@/features/support/model/support-log";
import { nativeApplicationVersion } from "@/shared/lib/native-application";
import type { RemoteTeamTransportRef } from "./remote-team-transport";
import { settleTeamRequest } from "./team-transport-shared";

const REQUEST_TIMEOUT_MS = 20_000;
const FILE_TIMEOUT_MS = 300_000;
const EXCLUDED_CAPABILITIES = [SYNC_CAPABILITY, TEAM_BROWSER_VIEW_CAPABILITY] as const;

export interface DirectTeamTransportHandlers {
  onTeamEvent(hostId: string, event: RemoteTeamEvent): void;
  onConnectionUpdate(update: RemoteTeamConnectionUpdate): void;
  onDiagnostic(step: RemoteTeamDiagnostic["step"], detail: string | undefined): void;
  onSessionEnded(): void;
}

export interface DirectTeamTransport {
  client: RemoteTeamTransportRef;
  close(): void;
}

function sideRouteOptions(capabilities: readonly string[]): TeamSideRouteOptions {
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

function errorText(value: unknown): string {
  if (!isDynamicRecord(value)) return sourceText("error.remote.requestFailed");
  const error = value.error;
  if (isString(error) && error.trim()) return error;
  if (isDynamicRecord(error) && isString(error.message) && error.message.trim()) return error.message;
  return sourceText("error.remote.requestFailed");
}

export function createDirectTeamTransport(input: {
  hostId: string;
  address: string;
  token: string;
  handlers: DirectTeamTransportHandlers;
}): DirectTeamTransport {
  const { hostId, address, token, handlers } = input;
  let protocol = 7;
  let capabilities: readonly string[] = [];
  let socket: WebSocket | null = null;
  let disposed = false;

  function headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${token}`,
      [TEAM_PROTOCOL_VERSION_HEADER]: String(protocol),
      [TEAM_APP_VERSION_HEADER]: nativeApplicationVersion() ?? "0.0.0",
      [TEAM_CLIENT_KIND_HEADER]: "phone",
      ...teamCapabilityHeaders(protocol, capabilities),
    };
  }

  function connectEvents(): void {
    if (socket && socket.readyState <= WebSocket.OPEN) return;
    const url = directServerUrl(address, TEAM_API_ROUTES.events);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    const next = new WebSocket(url.toString(), [TEAM_PROTOCOL_V1_WEBSOCKET, `openbot-token.${token}`]);
    socket = next;
    next.onopen = () => {
      if (disposed || socket !== next) return;
      next.send(
        encodeTeamProtocolV1ClientEvent({
          type: "agent-event-scope",
          includeConversations: true,
          capabilities: TEAM_CURRENT_CAPABILITIES.filter((capability) => capabilities.includes(capability)),
        }),
      );
      handlers.onConnectionUpdate({ hostId, state: "online", message: null });
    };
    next.onmessage = (message) => {
      if (disposed || socket !== next || typeof message.data !== "string") return;
      let value: unknown;
      try {
        value = JSON.parse(message.data);
      } catch {
        return;
      }
      if (isAgentEvent(value) || isTeamRealtimeEvent(value)) handlers.onTeamEvent(hostId, value);
    };
    next.onclose = (event) => {
      if (socket !== next) return;
      socket = null;
      if (disposed) return;
      if (event.code === 1008) {
        handlers.onSessionEnded();
        return;
      }
      handlers.onConnectionUpdate({ hostId, state: "offline", message: null, resync: true });
    };
  }

  async function send(
    method: string,
    path: string,
    body: TeamProtocolV2Json = {},
    options: {
      upload?: RemoteFileUpload;
      largeDownload?: RemoteLargeDownload;
      download?: RemoteDownloadWatch;
      timeoutMs?: number;
    } = {},
  ): Promise<RemoteTeamCommandResult> {
    const commandId = `${hostId}:${method}:${path}`;
    const sideRoute = teamSideRouteCodec(path);
    const sideOptions = sideRouteOptions(capabilities);
    const upload = options.upload ? new Uint8Array(base64ToBytes(options.upload.base64)) : null;
    const text =
      upload || method === "GET" || body === null || body === undefined
        ? undefined
        : JSON.stringify(sideRoute ? sideRoute.request(path, body, sideOptions) : body);
    try {
      const response = await fetch(directServerUrl(address, path), {
        method,
        cache: "no-store",
        headers: {
          ...headers(),
          ...(upload ? { "Content-Type": options.upload?.mimeType ?? "application/octet-stream" } : {}),
          ...(text === undefined ? {} : { "Content-Type": "application/json" }),
        },
        ...(upload ? { body: upload } : text === undefined ? {} : { body: text }),
        signal: AbortSignal.timeout(options.timeoutMs ?? (upload ? FILE_TIMEOUT_MS : REQUEST_TIMEOUT_MS)),
      });
      if (response.status === 204) return { commandId, ok: true, status: 204 };
      if (response.status === 401) {
        handlers.onSessionEnded();
        return { commandId, ok: false, status: 401, error: sourceText("error.remote.signInAgain") };
      }
      const largeDownload = options.largeDownload;
      const file = largeDownload?.file;
      if (file) {
        if (!response.ok)
          return { commandId, ok: false, status: response.status, error: sourceText("error.remote.requestFailed") };
        const bytes = new Uint8Array(await response.arrayBuffer());
        options.download?.onProgress(bytes.byteLength, bytes.byteLength);
        if (bytes.byteLength > largeDownload.maxBytes)
          return { commandId, ok: false, status: response.status, error: sourceText("error.remote.fileTooLarge") };
        await new File(`${file}.part`).write(bytesToBase64(bytes), { encoding: "base64" });
        return { commandId, ok: true, status: response.status, body: { file: { ref: file } } };
      }
      if (largeDownload) {
        if (!response.ok)
          return { commandId, ok: false, status: response.status, error: sourceText("error.remote.requestFailed") };
        const bytes = new Uint8Array(await response.arrayBuffer());
        options.download?.onProgress(bytes.byteLength, bytes.byteLength);
        return { commandId, ok: true, status: response.status, body: bytesToBase64(bytes) };
      }
      const value = await response.json().catch(() => null);
      if (!response.ok) return { commandId, ok: false, status: response.status, error: errorText(value), body: value };
      return {
        commandId,
        ok: true,
        status: response.status,
        body: sideRoute ? sideRoute.response(path, response.status, value, sideOptions) : value,
      };
    } catch (error) {
      supportLog.add(
        "warn",
        "connection",
        `${hostId} direct request ${method} failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return { commandId, ok: false, error: sourceText("error.remote.hostUnreachable") };
    }
  }

  const client: RemoteTeamTransportRef = {
    excludedCapabilities: EXCLUDED_CAPABILITIES,
    async connect(_target, _hostPublicKey) {
      const compatibility = await readDirectCompatibility(address);
      protocol = compatibility.protocol;
      capabilities = compatibility.capabilities.filter(
        (capability) => !EXCLUDED_CAPABILITIES.some((excluded) => excluded === capability),
      );
      handlers.onDiagnostic("authenticated", undefined);
      connectEvents();
      return { kept: false };
    },
    async disconnect() {
      socket?.close();
      socket = null;
    },
    networkChanged() {
      if (socket && socket.readyState > WebSocket.OPEN) {
        socket = null;
        connectEvents();
      }
    },
    newPage() {
      socket?.close();
      socket = null;
      connectEvents();
    },
    async request(method, path, decode, body = {}, upload, _onUploadProgress, largeDownload, download) {
      const started = Date.now();
      const result = await send(method, path, body, { upload, largeDownload, download });
      return settleTeamRequest(hostId, method, path, started, result, decode);
    },
    openBrowserView() {
      return null;
    },
    async fetchRaw(method, path, body = {}, upload) {
      const result = await send(method, path, body, { upload });
      if (!result.ok) throw new Error(result.error ?? sourceText("error.remote.serverRequestFailed"));
      return { status: result.status ?? 200, body: result.body };
    },
    openRemoteDesktopStream() {
      return null;
    },
    sendSync() {
      throw new Error(sourceText("error.remote.hostConnectionOffline"));
    },
  };

  return {
    client,
    close() {
      disposed = true;
      socket?.close();
      socket = null;
    },
  };
}
