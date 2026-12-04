import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { TEAM_WEB_CLIENT_PROTOCOL } from "@openbot/contracts/team-protocol/current";
import type { SyncServerMessage } from "@openbot/contracts/team-protocol/sync-v1";
import type { TeamProtocolV2Json } from "@openbot/contracts/team-protocol/v2";
import { sourceText } from "@openbot/i18n/source";
import { runTeamEffect } from "@openbot/team-client";
import { bytesToBase64 } from "@openbot/team-client/base64";
import type { RemoteTeamDirectoryClient } from "@openbot/team-client/remote-directory";
import {
  createRemoteTeamPeer,
  type RemoteTeamCommandResult,
  type RemoteTeamConnectionUpdate,
  type RemoteTeamDiagnostic,
  type RemoteTeamEvent,
  type RemoteTeamPeerActions,
} from "@openbot/team-client/remote-peer";
import { createTeamRequestId } from "@openbot/team-client/request-id";
import * as Crypto from "expo-crypto";
import { File, FileMode } from "expo-file-system";
import * as Network from "expo-network";
import type { ConnectPhase } from "@/features/analytics/connection";
import { type BrowserViewBridgeEvent, createBrowserViewBridge } from "@/features/browser/model/browser-view-bridge";
import {
  createRemoteDesktopRelay,
  type RemoteDesktopRelayEvent,
} from "@/features/remote-desktop/model/remote-desktop-relay";
import { supportLog } from "@/features/support/model/support-log";
import { liveVoiceWebRtc } from "@/features/voice/model/live-voice-webrtc";
import { referencedError } from "@/features/workspace/model/referenced-error";
import {
  BACKGROUND_READS_IN_FLIGHT,
  createRequestLimiter,
  isBackgroundRead,
} from "@/features/workspace/model/request-lanes";
import { rememberSignalHome, signalHomeOf, signalHomesGeneration } from "@/features/workspace/model/signal-homes";
import { StrictUtf8Decoder } from "@/features/workspace/model/strict-utf8-decoder";
import { uploadCancelled } from "@/features/workspace/model/upload-cancels";
import { currentText } from "@/shared/lib/text";
import type { RemoteTeamTransportRef } from "./remote-team-transport";
import {
  createBootstrapTickets,
  diagnosticLevel,
  keepDownloadedFile,
  partialFile,
  type RemoteTeamCommandInput,
  removePartialFile,
  savedTo,
  settleTeamRequest,
  teamCommand,
} from "./team-transport-shared";

export interface NativeTeamTransportHandlers {
  onTeamEvent(hostId: string, event: RemoteTeamEvent): void;
  onSyncEvent(hostId: string, value: unknown): void;
  onConnectionUpdate(update: RemoteTeamConnectionUpdate): void;
  onDiagnostic(step: RemoteTeamDiagnostic["step"], detail: string | undefined): void;
  onPhase(phase: ConnectPhase): void;
  onMembershipChanged(): Promise<void>;
  onAccountProfileChanged(): Promise<void>;
  onNetworkRestored(): void;
  onNewPage(): void;
}

export interface NativeTeamTransport {
  client: RemoteTeamTransportRef;
  setActive(active: boolean): void;
  close(): void;
}

export const nativeTeamTransportAvailable = liveVoiceWebRtc !== null;

function installRuntime(webrtc: NonNullable<typeof liveVoiceWebRtc>): void {
  const runtime: { crypto?: object; RTCPeerConnection?: unknown; TextDecoder?: unknown } = globalThis;
  const crypto: { getRandomValues?: unknown } = runtime.crypto ?? {};
  if (typeof crypto.getRandomValues !== "function")
    Object.defineProperty(globalThis, "crypto", {
      configurable: true,
      value: { ...crypto, getRandomValues: Crypto.getRandomValues },
    });
  if (typeof runtime.TextDecoder !== "function")
    Object.defineProperty(globalThis, "TextDecoder", { configurable: true, writable: true, value: StrictUtf8Decoder });
  if (typeof runtime.RTCPeerConnection !== "function") webrtc.registerGlobals();
}

function unavailable(): Error {
  return new Error(sourceText("error.remote.appInBackground"));
}

function requestError(body: unknown): string {
  return isDynamicRecord(body) && isString(body.error) && body.error
    ? body.error
    : sourceText("error.remote.serverRequestFailed");
}

function subscribeNetworkRestored(listener: () => void): () => void {
  let offline = false;
  const subscription = Network.addNetworkStateListener((state) => {
    const connected = state.isConnected === true && state.type !== Network.NetworkStateType.NONE;
    if (!connected) offline = true;
    else if (offline) {
      offline = false;
      listener();
    }
  });
  return () => subscription.remove();
}

export function createNativeTeamTransport(
  hostId: string,
  directory: RemoteTeamDirectoryClient,
  handlers: { current: NativeTeamTransportHandlers },
  options: { endsSession: boolean },
): NativeTeamTransport | null {
  const webrtc = liveVoiceWebRtc;
  if (!webrtc) return null;
  installRuntime(webrtc);
  let closed = false;
  let appliedActive: boolean | null = null;
  let previousPeerClosed: Promise<void> = Promise.resolve();
  const tickets = createBootstrapTickets(() => directory);
  const backgroundLane = createRequestLimiter(BACKGROUND_READS_IN_FLIGHT);
  const uploadListeners = new Map<string, (fraction: number) => void>();
  const downloadListeners = new Map<string, (received: number, total: number) => void>();
  const uploadFiles = new Map<string, number>();
  const downloadFiles = new Set<string>();
  const viewListeners = new Map<string, (event: BrowserViewBridgeEvent) => void>();
  const desktopListeners = new Map<string, (event: RemoteDesktopRelayEvent) => void>();
  const signalHomesFrom = signalHomesGeneration();
  let knownSignalHome = signalHomeOf(hostId);

  const uploadFile = (ref: string) => {
    if (!uploadFiles.has(ref)) throw new Error("The file is not part of an upload.");
    if (uploadCancelled(ref)) {
      void peer.cancelUpload().catch(() => undefined);
      throw new Error("The upload was cancelled.");
    }
    return new File(ref);
  };

  const actions: { current: RemoteTeamPeerActions } = {
    current: {
      getBootstrap: async (target, clientPublicKey, existingSessionId) => {
        await previousPeerClosed;
        const ticket = await tickets.ticket(target, clientPublicKey, existingSessionId);
        handlers.current.onPhase("ticket");
        return ticket;
      },
      endSession: (sessionId) =>
        options.endsSession ? runTeamEffect(directory.endSession(sessionId)) : Promise.resolve(),
      onConnectionUpdate: async (update) => {
        if (update.state !== "online") {
          views.disconnect(update.message);
          desktopStreams.disconnect(update.message);
        }
        handlers.current.onConnectionUpdate(update);
      },
      onDiagnostic: async ({ step, detail }) => {
        supportLog.add(
          diagnosticLevel(step),
          "connection",
          `${hostId} native peer ${step}${detail ? `: ${detail}` : ""}`,
        );
        handlers.current.onDiagnostic(step, detail);
      },
      onTeamEvent: async (eventHostId, event) => {
        try {
          handlers.current.onTeamEvent(eventHostId, event);
        } catch {
          peer.eventsFailed();
        }
      },
      onSyncEvent: async (eventHostId, event: SyncServerMessage) => handlers.current.onSyncEvent(eventHostId, event),
      onAccountServersChanged: () => handlers.current.onMembershipChanged(),
      onAccountProfileChanged: () => handlers.current.onAccountProfileChanged(),
      onNetworkRestored: async () => handlers.current.onNetworkRestored(),
      onHostStreamData: (data) => {
        views.receive(data);
        desktopStreams.receive(data);
      },
      onUploadProgress: async ({ commandId, sent, total }) =>
        uploadListeners.get(commandId)?.(total > 0 ? sent / total : 1),
      onDownloadProgress: async ({ commandId, received, total }) => downloadListeners.get(commandId)?.(received, total),
      digestUploadFile: async (ref) => uploadFile(ref).digest("SHA-256"),
      readUploadFile: async ({ ref, offset, length }) => {
        const handle = uploadFile(ref).open(FileMode.ReadOnly);
        try {
          handle.offset = offset;
          return bytesToBase64(await handle.readBytes(length));
        } finally {
          handle.close();
        }
      },
      writeDownloadFile: async ({ ref, base64, append }) => {
        if (!downloadFiles.has(ref)) throw new Error("The file is not part of a download.");
        await partialFile(ref).write(base64, { encoding: "base64", append });
      },
    },
  };

  const createPeer = () =>
    createRemoteTeamPeer(actions, {
      clientProtocol: TEAM_WEB_CLIENT_PROTOCOL,
      clientKind: "phone",
      signalHomes: {
        get: (target) => (target === hostId ? knownSignalHome : undefined),
        set: (target, signalUrl) => {
          if (target !== hostId || knownSignalHome === signalUrl) return;
          knownSignalHome = signalUrl;
          try {
            rememberSignalHome(hostId, signalUrl, signalHomesFrom);
          } catch {}
        },
      },
    });
  let peer = createPeer();
  const views = createBrowserViewBridge(
    (data) => peer.sendHostStreamData(data),
    async (method, path, body) => {
      const result = await peer.execute({
        id: createTeamRequestId((size) => Crypto.getRandomValues(new Uint8Array(size))),
        type: "request",
        method,
        path,
        body: body ?? {},
      });
      if (!result.ok) throw new Error(result.error ?? sourceText("error.remote.serverRequestFailed"));
      if (result.status !== undefined && result.status >= 400) throw new Error(requestError(result.body));
      return result.body;
    },
    (event) => {
      const listener = viewListeners.get(event.viewId);
      if (event.type === "ended") viewListeners.delete(event.viewId);
      listener?.(event);
    },
  );
  const desktopStreams = createRemoteDesktopRelay(
    (data) => peer.sendHostStreamData(data),
    (event) => {
      const listener = desktopListeners.get(event.streamId);
      if (event.type === "closed") desktopListeners.delete(event.streamId);
      listener?.(event);
    },
  );
  const stopNetworkWatch = subscribeNetworkRestored(() => {
    if (!closed) peer.networkRestored();
  });
  supportLog.add("info", "connection", `${hostId} native transport opened`);

  const run = (
    next: RemoteTeamCommandInput,
    onUploadProgress?: (fraction: number) => void,
    onDownloadProgress?: (received: number, total: number) => void,
  ): Promise<RemoteTeamCommandResult> => {
    if (closed) return Promise.reject(unavailable());
    const id = Crypto.randomUUID();
    const command = teamCommand(id, next);
    const fileRef = command.type === "request" ? command.upload?.file?.ref : undefined;
    const saved = command.type === "request" ? command.largeDownload : undefined;
    const savedFile = saved?.file;
    if (onUploadProgress) uploadListeners.set(id, onUploadProgress);
    if (onDownloadProgress) downloadListeners.set(id, onDownloadProgress);
    if (fileRef) uploadFiles.set(fileRef, (uploadFiles.get(fileRef) ?? 0) + 1);
    if (savedFile) downloadFiles.add(savedFile);
    const executed = peer.execute(command);
    const sent =
      saved && savedFile
        ? executed.then(
            async (result) => {
              downloadFiles.delete(savedFile);
              if (savedTo(result, savedFile)) await keepDownloadedFile(savedFile, saved.maxBytes);
              else removePartialFile(savedFile);
              return result;
            },
            (error: unknown) => {
              downloadFiles.delete(savedFile);
              removePartialFile(savedFile);
              throw error;
            },
          )
        : executed;
    return sent.finally(() => {
      uploadListeners.delete(id);
      downloadListeners.delete(id);
      if (savedFile) downloadFiles.delete(savedFile);
      if (!fileRef) return;
      const count = (uploadFiles.get(fileRef) ?? 1) - 1;
      if (count > 0) uploadFiles.set(fileRef, count);
      else uploadFiles.delete(fileRef);
    });
  };

  const client: RemoteTeamTransportRef = {
    async connect(target, hostPublicKey) {
      const result = await run({ type: "connect", hostId: target, hostPublicKey });
      if (!result.ok)
        throw referencedError(
          result.error ?? currentText().t("mobile.workspace.error.connectFailed"),
          result.reference,
        );
      return { kept: result.kept === true };
    },
    async disconnect() {
      const result = await run({ type: "disconnect" });
      if (!result.ok)
        throw referencedError(
          result.error ?? currentText().t("mobile.workspace.error.disconnectFailed"),
          result.reference,
        );
    },
    networkChanged(change) {
      if (closed) return;
      if (change === "changed") peer.networkChanged();
      else peer.networkMoved();
    },
    newPage() {
      if (closed) return;
      supportLog.add("warn", "connection", `${hostId} new native peer on refresh`);
      const previous = peer;
      views.disconnect(null);
      desktopStreams.disconnect(null);
      peer = createPeer();
      peer.setActive(appliedActive ?? true);
      previousPeerClosed = previous.dispose().catch(() => undefined);
      handlers.current.onNewPage();
    },
    async request(method, path, decode, body = {}, upload, onUploadProgress, largeDownload, download) {
      const started = Date.now();
      const send = () =>
        run(
          { type: "request", method, path, body, upload, largeDownload, downloadSize: download?.size },
          onUploadProgress,
          download?.onProgress,
        );
      const result = await (isBackgroundRead(method, path) ? backgroundLane(send) : send());
      return settleTeamRequest(hostId, method, path, started, result, decode);
    },
    openBrowserView(options, listener) {
      if (closed) return null;
      const viewId = Crypto.randomUUID();
      viewListeners.set(viewId, listener);
      views.command({ type: "open", viewId, ...options });
      return {
        input: (inputs) => {
          if (inputs.length > 0) views.command({ type: "input", viewId, inputs });
        },
        frameDone: (sequence, drawn) => views.command({ type: "frame-done", viewId, sequence, drawn }),
        close: () => {
          if (!viewListeners.delete(viewId)) return;
          views.command({ type: "close", viewId });
        },
      };
    },
    async fetchRaw(method, path, body: TeamProtocolV2Json = {}, upload) {
      const result = await run({ type: "request", method, path, body, upload });
      if (!result.ok)
        throw referencedError(result.error ?? sourceText("error.remote.serverRequestFailed"), result.reference);
      return { status: result.status ?? 200, body: result.body };
    },
    openRemoteDesktopStream(path, listener) {
      if (closed) return null;
      const streamId = Crypto.randomUUID();
      desktopListeners.set(streamId, listener);
      desktopStreams.command({ type: "open", streamId, path });
      return {
        sendText: (data) => {
          if (desktopListeners.has(streamId)) desktopStreams.command({ type: "text", streamId, data });
        },
        sendBinary: (base64) => {
          if (desktopListeners.has(streamId)) desktopStreams.command({ type: "binary", streamId, base64 });
        },
        close: (code, reason) => {
          if (!desktopListeners.delete(streamId)) return;
          desktopStreams.command({ type: "close", streamId, code, reason });
        },
      };
    },
    sendSync(message) {
      if (closed) throw new Error(sourceText("error.remote.hostConnectionOffline"));
      void peer.sendSync(message).catch(() => undefined);
    },
  };

  return {
    client,
    setActive(value) {
      if (closed || appliedActive === value) return;
      appliedActive = value;
      if (value) tickets.startEarly(hostId);
      peer.setActive(value);
    },
    close() {
      if (closed) return;
      closed = true;
      stopNetworkWatch();
      views.disconnect(null);
      desktopStreams.disconnect(null);
      supportLog.add("info", "connection", `${hostId} native transport closed`);
      void peer.dispose().catch(() => undefined);
    },
  };
}
