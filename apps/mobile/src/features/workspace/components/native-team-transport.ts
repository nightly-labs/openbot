import { TEAM_WEB_CLIENT_PROTOCOL } from "@openbot/contracts/team-protocol/current";
import type { SyncServerMessage } from "@openbot/contracts/team-protocol/sync-v1";
import type { TeamProtocolV2Json } from "@openbot/contracts/team-protocol/v2";
import { sourceText } from "@openbot/i18n/source";
import { runTeamEffect } from "@openbot/team-client";
import type { RemoteTeamDirectoryClient } from "@openbot/team-client/remote-directory";
import {
  createRemoteTeamPeer,
  type RemoteTeamConnectionUpdate,
  type RemoteTeamDiagnostic,
  type RemoteTeamEvent,
  type RemoteTeamPeerActions,
} from "@openbot/team-client/remote-peer";
import { remoteWorkspaceReadTimeout } from "@openbot/team-client/remote-recovery";
import * as Crypto from "expo-crypto";
import type { ConnectPhase } from "@/features/analytics/connection";
import { supportLog } from "@/features/support/model/support-log";
import { liveVoiceWebRtc } from "@/features/voice/model/live-voice-webrtc";
import { referencedError } from "@/features/workspace/model/referenced-error";
import { currentText } from "@/shared/lib/text";
import { type RemoteTeamTransportRef, settleTeamRequest } from "./remote-team-transport";

export interface NativeTeamTransportHandlers {
  onTeamEvent(hostId: string, event: RemoteTeamEvent): void;
  onSyncEvent(hostId: string, value: unknown): void;
  onConnectionUpdate(update: RemoteTeamConnectionUpdate): void;
  onDiagnostic(step: RemoteTeamDiagnostic["step"], detail: string | undefined): void;
  onPhase(phase: ConnectPhase): void;
  onMembershipChanged(): Promise<void>;
}

export interface NativeTeamTransport {
  client: RemoteTeamTransportRef;
  close(): void;
}

export const nativeTeamTransportAvailable = liveVoiceWebRtc !== null;

function installRuntime(webrtc: NonNullable<typeof liveVoiceWebRtc>): void {
  const runtime: { crypto?: object; RTCPeerConnection?: unknown } = globalThis;
  const crypto: { getRandomValues?: unknown } = runtime.crypto ?? {};
  if (typeof crypto.getRandomValues !== "function")
    Object.defineProperty(globalThis, "crypto", {
      configurable: true,
      value: { ...crypto, getRandomValues: Crypto.getRandomValues },
    });
  if (typeof runtime.RTCPeerConnection !== "function") webrtc.registerGlobals();
}

function unavailable(): Error {
  return new Error(sourceText("error.remote.appInBackground"));
}

export function createNativeTeamTransport(
  hostId: string,
  directory: RemoteTeamDirectoryClient,
  handlers: { current: NativeTeamTransportHandlers },
): NativeTeamTransport | null {
  const webrtc = liveVoiceWebRtc;
  if (!webrtc) return null;
  installRuntime(webrtc);
  const actions: { current: RemoteTeamPeerActions } = {
    current: {
      getBootstrap: async (host, clientPublicKey, existingSessionId) => {
        const ticket = await runTeamEffect(directory.createBootstrap(host, clientPublicKey, existingSessionId));
        handlers.current.onPhase("ticket");
        return ticket;
      },
      endSession: async () => undefined,
      onConnectionUpdate: async (update) => handlers.current.onConnectionUpdate(update),
      onDiagnostic: async ({ step, detail }) => {
        supportLog.add(
          step === "failed" || step === "stalled" || step === "signal-error" ? "warn" : "info",
          "connection",
          `${hostId} native peer ${step}${detail ? `: ${detail}` : ""}`,
        );
        handlers.current.onDiagnostic(step, detail);
      },
      onTeamEvent: async (eventHostId, event) => handlers.current.onTeamEvent(eventHostId, event),
      onSyncEvent: async (eventHostId, event: SyncServerMessage) => handlers.current.onSyncEvent(eventHostId, event),
      onAccountServersChanged: () => handlers.current.onMembershipChanged(),
    },
  };
  const peer = createRemoteTeamPeer(actions, { clientProtocol: TEAM_WEB_CLIENT_PROTOCOL, clientKind: "phone" });
  const id = () => Crypto.randomUUID();
  let closed = false;
  supportLog.add("info", "connection", `${hostId} native transport opened`);

  const send = async (method: string, path: string, body: TeamProtocolV2Json) => {
    if (closed) throw unavailable();
    return peer.execute({
      id: id(),
      type: "request",
      method,
      path,
      body,
      timeoutMs: remoteWorkspaceReadTimeout(method, path),
    });
  };

  const client: RemoteTeamTransportRef = {
    async connect(target, hostPublicKey) {
      const result = await peer.execute({ id: id(), type: "connect", hostId: target, hostPublicKey });
      if (!result.ok)
        throw referencedError(
          result.error ?? currentText().t("mobile.workspace.error.connectFailed"),
          result.reference,
        );
      return { kept: result.kept === true };
    },
    async disconnect() {
      const result = await peer.execute({ id: id(), type: "disconnect" });
      if (!result.ok)
        throw referencedError(
          result.error ?? currentText().t("mobile.workspace.error.disconnectFailed"),
          result.reference,
        );
    },
    networkChanged(change) {
      if (change === "changed") peer.networkChanged();
      else peer.networkMoved();
    },
    newPage() {},
    async request(method, path, decode, body = {}, upload, _onUploadProgress, largeDownload, download) {
      if (upload || largeDownload || download) throw unavailable();
      const started = Date.now();
      return settleTeamRequest(hostId, method, path, started, await send(method, path, body), decode);
    },
    openBrowserView: () => null,
    async fetchRaw(method, path, body = {}, upload) {
      if (upload) throw unavailable();
      const result = await send(method, path, body);
      if (!result.ok)
        throw referencedError(result.error ?? sourceText("error.remote.serverRequestFailed"), result.reference);
      return { status: result.status ?? 200, body: result.body };
    },
    openRemoteDesktopStream: () => null,
    sendSync(message) {
      if (closed) throw unavailable();
      void peer.sendSync(message).catch(() => undefined);
    },
  };

  return {
    client,
    close() {
      if (closed) return;
      closed = true;
      supportLog.add("info", "connection", `${hostId} native transport closed`);
      void peer.dispose().catch(() => undefined);
    },
  };
}
