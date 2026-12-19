import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { readTeamHostCompatibility, TEAM_WEB_CLIENT_PROTOCOL } from "@openbot/contracts/team-protocol/current";
import type { SyncClientMessage, SyncServerMessage } from "@openbot/contracts/team-protocol/sync-v1";
import { TEAM_PROTOCOL_V2_MAX_FILE_BYTES, type TeamProtocolV2Json } from "@openbot/contracts/team-protocol/v2";
import {
  decodeVoiceTranscription,
  VOICE_TRANSCRIPTION_ROUTES,
} from "@openbot/contracts/team-protocol/voice-transcription-v1";
import { runTeamEffect } from "@openbot/team-client";
import { bytesToBase64 } from "@openbot/team-client/base64";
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
import {
  type ExtensionSession,
  forgetHostList,
  hostKeys,
  hostListCache,
  readHostProtocols,
  saveHostProtocol,
} from "./extension-storage";
import { HostConnectionError, hostProblem } from "./host-connection-error";

const FILE_DOWNLOAD: RemoteLargeDownload = { maxBytes: TEAM_PROTOCOL_V2_MAX_FILE_BYTES };
const TRANSCRIPTION_TIMEOUT_MS = 125_000;

const SERVER_OFF_REFERENCE = "signal/host_unavailable";

export interface HostConnectionEvents {
  event: (event: RemoteTeamEvent) => void;
  sync?: (message: SyncServerMessage) => void;
  state: (update: RemoteTeamConnectionUpdate) => void;
  sessionEnded: (cause: HostSessionEnd) => void;
}

export type HostSessionEnd = "refused" | "revoked";

export interface HostConnection {
  listHosts: () => Promise<RemoteTeamHost[]>;
  connect: (host: RemoteTeamHost) => Promise<string[]>;
  disconnect: () => Promise<void>;
  request: TeamApiRequest;
  sendSync: (message: SyncClientMessage) => Promise<void>;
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
          if (isRefusedSession(error)) events.sessionEnded("refused");
          throw error;
        }
      },
      endSession: (sessionId) => {
        if (startedSession?.sessionId === sessionId) startedSession = null;
        return keepSession ? Promise.resolve() : runTeamEffect(directory.endSession(sessionId));
      },
      onConnectionUpdate: async (update) => {
        if (update.code === "session_revoked") events.sessionEnded("revoked");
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
    wireSavings: true,
    conditionalReads: true,
    syncOnlyReload: true,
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

  async function disconnect() {
    generation += 1;
    connectedHostId = null;
    await peer.execute({ id: crypto.randomUUID(), type: "disconnect" });
  }

  async function connectTo(host: RemoteTeamHost): Promise<string[]> {
    if (connectedHostId !== null && connectedHostId !== host.hostId) await disconnect();
    else generation += 1;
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
      throw new HostConnectionError("server_off", serverOffText(host));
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
    disconnect,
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

function serverOffText(host: RemoteTeamHost): string {
  const { t } = currentText();
  return host.hosted === true
    ? t("extension.connection.offline", { server: host.name })
    : t("server.connection.computerOffline", { name: host.name });
}

function listMayBeStale(error: unknown): boolean {
  const problem = hostProblem(error);
  return problem === "identity_changed" || problem === "unavailable";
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
