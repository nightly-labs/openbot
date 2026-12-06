import { isAgentEvent, isTeamRealtimeEvent } from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { AGENT_TASK_UI_BLOCKS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-task-ui-blocks-v1";
import { CHANNEL_BROWSER_CAPABILITY } from "@openbot/contracts/team-protocol/channel-browser-v1";
import { CHANNEL_ISOLATION_CAPABILITY } from "@openbot/contracts/team-protocol/channel-isolation-v1";
import { CHANNEL_PICTURE_CAPABILITY } from "@openbot/contracts/team-protocol/channel-picture-v1";
import { TEAM_CURRENT_CAPABILITIES, TEAM_WEB_CLIENT_PROTOCOL } from "@openbot/contracts/team-protocol/current";
import { LARGE_AGENT_LISTS_CLOSE_REASON } from "@openbot/contracts/team-protocol/large-agent-lists-v1";
import { MCP_MANY_SERVERS_CAPABILITY } from "@openbot/contracts/team-protocol/mcp-many-servers-v1";
import { PROVIDER_MANY_ACCOUNTS_V2_CAPABILITY } from "@openbot/contracts/team-protocol/provider-many-accounts-v2";
import { type TeamSideRouteOptions, teamSideRouteCodec } from "@openbot/contracts/team-protocol/side-routes";
import { STORAGE_WORKFLOW_FILES_CAPABILITY } from "@openbot/contracts/team-protocol/storage-workflow-files-v1";
import { encodeTeamProtocolV1ClientEvent, TEAM_PROTOCOL_V1_WEBSOCKET } from "@openbot/contracts/team-protocol/v1";
import { decodeTeamProtocolV10WebRtcHttpResponse } from "@openbot/contracts/team-protocol/v10-webrtc-adapter";
import { base64ToBytes, bytesToBase64 } from "@openbot/team-client/base64";
import type {
  createRemoteTeamPeer,
  RemoteTeamCommand,
  RemoteTeamCommandResult,
} from "@openbot/team-client/remote-peer";
import { currentText } from "@openbot/ui/text";
import {
  type DirectServerCompatibility,
  directErrorText,
  directProtocolHeaders,
  readDirectCompatibility,
  serverUrl,
} from "./web-direct-server";

const DIRECT_REQUEST_TIMEOUT_MS = 20_000;
const DIRECT_FILE_TIMEOUT_MS = 300_000;

type Peer = ReturnType<typeof createRemoteTeamPeer>;
type ActionsRef = Parameters<typeof createRemoteTeamPeer>[0];
type PeerOptions = Parameters<typeof createRemoteTeamPeer>[1];
type RequestCommand = Extract<RemoteTeamCommand, { type: "request" }>;

export interface DirectWebPeerTarget {
  address: string;
  token: string;
  serverId: string;
}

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

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : currentText().t("webClient.error.requestFailed");
}

function uploadBody(upload: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(upload.byteLength);
  copy.set(upload);
  return copy.buffer;
}

export function createDirectWebPeer(actions: ActionsRef, _options: PeerOptions, target: DirectWebPeerTarget): Peer {
  let compatibility: DirectServerCompatibility | null = null;
  let protocol = TEAM_WEB_CLIENT_PROTOCOL.minimum;
  let capabilities: readonly string[] = [];
  let socket: WebSocket | null = null;
  let hostId: string | null = null;
  let disposed = false;
  const uploads = new Set<AbortController>();

  function headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${target.token}`,
      ...directProtocolHeaders(protocol, capabilities),
    };
  }

  async function ensureCompatibility(): Promise<DirectServerCompatibility> {
    compatibility ??= await readDirectCompatibility(target.address);
    protocol = compatibility.protocol;
    capabilities = compatibility.capabilities;
    return compatibility;
  }

  function reportOffline(update: { code?: "protocol_error" | "session_revoked"; resync?: boolean }): void {
    if (hostId === null) return;
    void actions.current
      .onConnectionUpdate({ hostId, state: "offline", message: null, ...update })
      .catch(() => undefined);
  }

  function openEvents(): void {
    if (disposed || (socket && socket.readyState <= WebSocket.OPEN)) return;
    const url = serverUrl(target.address, TEAM_API_ROUTES.events);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    const next = new WebSocket(url.toString(), [TEAM_PROTOCOL_V1_WEBSOCKET, `openbot-token.${target.token}`]);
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
    });
    next.addEventListener("message", (message) => {
      if (disposed || socket !== next || typeof message.data !== "string") return;
      let value: unknown;
      try {
        value = JSON.parse(message.data);
      } catch {
        return;
      }
      if (!isAgentEvent(value) && !isTeamRealtimeEvent(value)) return;
      void actions.current.onTeamEvent(target.serverId, value).catch(() => undefined);
    });
    next.addEventListener("close", (event) => {
      if (socket !== next) return;
      socket = null;
      if (disposed) return;
      if (event.code === 1008) {
        reportOffline(
          event.reason === LARGE_AGENT_LISTS_CLOSE_REASON ? { code: "protocol_error" } : { code: "session_revoked" },
        );
        return;
      }
      reportOffline({ resync: true });
    });
  }

  function reportUpload(commandId: string, sent: number, total: number): void {
    void actions.current.onUploadProgress?.({ commandId, sent, total }).catch(() => undefined);
  }

  function sendUpload(
    command: RequestCommand,
    upload: Uint8Array,
    requestHeaders: Record<string, string>,
  ): Promise<{ status: number; text: string }> {
    const controller = new AbortController();
    uploads.add(controller);
    const done = () => uploads.delete(controller);
    if (typeof XMLHttpRequest !== "function") {
      return fetch(serverUrl(target.address, command.path), {
        method: command.method,
        cache: "no-store",
        headers: requestHeaders,
        body: uploadBody(upload),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(command.timeoutMs ?? DIRECT_FILE_TIMEOUT_MS)]),
      })
        .then(async (response) => ({ status: response.status, text: await response.text() }))
        .finally(done);
    }
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open(command.method, serverUrl(target.address, command.path).toString());
      xhr.timeout = command.timeoutMs ?? DIRECT_FILE_TIMEOUT_MS;
      for (const [name, value] of Object.entries(requestHeaders)) xhr.setRequestHeader(name, value);
      let reported = -1;
      xhr.upload.addEventListener("progress", (event) => {
        if (!event.lengthComputable) return;
        const percent = event.total > 0 ? Math.floor((event.loaded / event.total) * 100) : 100;
        if (percent === reported) return;
        reported = percent;
        reportUpload(command.id, event.loaded, event.total);
      });
      const abort = () => xhr.abort();
      controller.signal.addEventListener("abort", abort);
      const settle = (finish: () => void) => {
        controller.signal.removeEventListener("abort", abort);
        done();
        finish();
      };
      xhr.addEventListener("load", () => settle(() => resolve({ status: xhr.status, text: xhr.responseText })));
      xhr.addEventListener("error", () =>
        settle(() => reject(new Error(currentText().t("webClient.error.requestFailed")))),
      );
      xhr.addEventListener("timeout", () =>
        settle(() => reject(new Error(currentText().t("webClient.error.requestFailed")))),
      );
      xhr.addEventListener("abort", () =>
        settle(() => reject(new DOMException(currentText().t("webClient.error.uploadCancelled"), "AbortError"))),
      );
      xhr.send(uploadBody(upload));
    });
  }

  async function readBytes(response: Response, command: RequestCommand): Promise<Uint8Array> {
    if (!response.body || (!command.largeDownload && command.downloadSize === undefined))
      return new Uint8Array(await response.arrayBuffer());
    const total = command.downloadSize ?? Number(response.headers.get("content-length") ?? 0);
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    let reported = -1;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.length;
      if (total <= 0) continue;
      const percent = Math.floor((received / total) * 100);
      if (percent === reported) continue;
      reported = percent;
      void actions.current.onDownloadProgress?.({ commandId: command.id, received, total }).catch(() => undefined);
    }
    const bytes = new Uint8Array(received);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    return bytes;
  }

  function parseJson(text: string): DynamicRecord | null {
    if (!text) return null;
    try {
      const value = JSON.parse(text);
      return isDynamicRecord(value) ? value : null;
    } catch {
      return null;
    }
  }

  function finishResponse(
    command: RequestCommand,
    status: number,
    value: unknown,
    sideRoute: ReturnType<typeof teamSideRouteCodec>,
    sideOptions: TeamSideRouteOptions,
  ): RemoteTeamCommandResult {
    if (status === 401) {
      reportOffline({ code: "session_revoked" });
      return {
        commandId: command.id,
        ok: false,
        status,
        error: currentText().t("webClient.error.accessEnded"),
      };
    }
    if (status >= 400) {
      return {
        commandId: command.id,
        ok: false,
        status,
        error: directErrorText(value) ?? currentText().t("webClient.error.requestFailed"),
      };
    }
    if (status === 204 || value === null || value === undefined) return { commandId: command.id, ok: true, status };
    try {
      return {
        commandId: command.id,
        ok: true,
        status,
        body: sideRoute
          ? sideRoute.response(command.path, status, value, sideOptions)
          : decodeTeamProtocolV10WebRtcHttpResponse(command.method, command.path, status, value),
      };
    } catch (error) {
      return { commandId: command.id, ok: false, status, error: errorMessage(error) };
    }
  }

  async function sendRequest(command: RequestCommand): Promise<RemoteTeamCommandResult> {
    const { capabilities: supported } = await ensureCompatibility();
    const sideRoute = teamSideRouteCodec(command.path);
    const sideOptions = directSideRouteOptions(supported);
    const upload = command.upload ? new Uint8Array(base64ToBytes(command.upload.base64)) : null;
    const text =
      upload || command.method === "GET" || command.body === null || command.body === undefined
        ? undefined
        : JSON.stringify(sideRoute ? sideRoute.request(command.path, command.body, sideOptions) : command.body);
    const requestHeaders = {
      ...headers(),
      ...(upload ? { "Content-Type": command.upload?.mimeType ?? "application/octet-stream" } : {}),
      ...(text === undefined ? {} : { "Content-Type": "application/json" }),
    };
    if (upload) {
      const { status, text: answer } = await sendUpload(command, upload, requestHeaders);
      return finishResponse(command, status, parseJson(answer), sideRoute, sideOptions);
    }
    const response = await fetch(serverUrl(target.address, command.path), {
      method: command.method,
      cache: "no-store",
      headers: requestHeaders,
      ...(text === undefined ? {} : { body: text }),
      signal: AbortSignal.timeout(command.timeoutMs ?? DIRECT_REQUEST_TIMEOUT_MS),
    });
    const bytes = await readBytes(response, command);
    if (command.largeDownload) {
      if (response.status >= 400) {
        if (response.status === 401) reportOffline({ code: "session_revoked" });
        const value = parseJson(new TextDecoder().decode(bytes));
        return {
          commandId: command.id,
          ok: false,
          status: response.status,
          error: directErrorText(value) ?? currentText().t("webClient.error.requestFailed"),
        };
      }
      const disposition = response.headers.get("content-disposition") ?? "";
      const encodedName = /filename\*=UTF-8''([^;]+)/iu.exec(disposition)?.[1];
      return {
        commandId: command.id,
        ok: true,
        status: response.status,
        body: {
          name: encodedName ? decodeURIComponent(encodedName) : currentText().t("attachment.error.fileFallback"),
          mimeType: response.headers.get("content-type") ?? "application/octet-stream",
          base64: bytesToBase64(bytes),
        },
      };
    }
    const answer = new TextDecoder().decode(bytes);
    return finishResponse(command, response.status, parseJson(answer), sideRoute, sideOptions);
  }

  async function execute(command: RemoteTeamCommand): Promise<RemoteTeamCommandResult> {
    if (command.type === "connect") {
      try {
        await ensureCompatibility();
        hostId = command.hostId;
        openEvents();
        await actions.current.onConnectionUpdate({ hostId, state: "online", message: null });
        return { commandId: command.id, ok: true };
      } catch (error) {
        return { commandId: command.id, ok: false, error: errorMessage(error) };
      }
    }
    if (command.type === "disconnect") {
      hostId = null;
      socket?.close();
      socket = null;
      return { commandId: command.id, ok: true };
    }
    try {
      return await sendRequest(command);
    } catch (error) {
      return { commandId: command.id, ok: false, error: errorMessage(error) };
    }
  }

  return {
    async sendHostStreamData() {
      throw new Error(currentText().t("webClient.error.viewEnded"));
    },
    async cancelUpload() {
      for (const controller of uploads) controller.abort();
      uploads.clear();
    },
    setTyping: () => undefined,
    setWorkflowSpot: () => undefined,
    sendSync: async () => undefined,
    execute,
    setWaitForHost: () => undefined,
    async dispose() {
      disposed = true;
      for (const controller of uploads) controller.abort();
      uploads.clear();
      socket?.close();
      socket = null;
    },
    setActive: () => undefined,
    networkRestored: () => undefined,
    eventsFailed: () => undefined,
    networkMoved: () => undefined,
    networkChanged: () => undefined,
  };
}
