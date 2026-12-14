import type {
  DraftAttachment,
  GeminiLiveEvent,
  GeminiLiveSession,
  GeminiLiveStatus,
  SpeechAudio,
  SpeechModelStatus,
  SpeechSettings,
  VoiceLiveEvent,
  VoiceLiveSession,
  VoiceModelStatus,
  VoiceServerProbe,
  VoiceServerSettings,
  VoiceSettings,
  VoiceSettingsState,
  VoiceStream,
  VoiceTranscriptionResult,
} from "@openbot/contracts/ipc";
import {
  decodeGeminiLiveVoiceSession,
  decodeGeminiLiveVoiceStatus,
  GEMINI_LIVE_VOICE_CAPABILITY,
  GEMINI_LIVE_VOICE_ROUTES,
} from "@openbot/contracts/team-protocol/gemini-live-voice-v1";
import {
  decodeLiveVoiceSessionResponse,
  isLiveVoiceName,
  LIVE_VOICE_CAPABILITY,
  LIVE_VOICE_ROUTES,
} from "@openbot/contracts/team-protocol/live-voice-v1";
import {
  VOICE_AGENT_PREPARE_CAPABILITY,
  VOICE_AGENT_PREPARE_ROUTE,
} from "@openbot/contracts/team-protocol/voice-agent-prepare-v1";
import { sourceText } from "@openbot/i18n/source";
import type { WebContents } from "electron";
import type { AgentService } from "../../backend/agent-service";
import { runCauseEffect } from "../../backend/effect-boundary";
import { liveVoiceOf } from "../live-voice-choice";
import { acceptEmpty } from "../remote-host-decoding";
import type { RemoteServerManager } from "../remote-server-manager";
import { geminiLiveEventFromWire, type TeamApiGeminiLiveVoice } from "../team-api/route-gemini-live-voice";
import { voiceLiveEventFromWire } from "../team-api/route-live-voice";
import type { VoiceServerService } from "../voice-server-service";
import type { VoiceSpeechService } from "../voice-speech-service";
import type { VoiceTranscriptionService } from "../voice-transcription-service";
import { agentRequest, parseAgentId } from "./agent-inputs";
import { eventPayloadHandler, handler, type IpcGroupHandlers, payloadHandler } from "./define-ipc-group";
import { routeToServer } from "./route-to-server";
import { scopedHandler, scopedQueryHandler } from "./scoped-handler";
import {
  parseGeminiLiveAsk,
  parseGeminiLiveKey,
  parseGeminiLiveStart,
  parseGeminiLiveStop,
  parseSpeechApiKey,
  parseSpeechInput,
  parseSpeechSettings,
  parseVoiceApiKey,
  parseVoiceLiveStart,
  parseVoiceLiveStop,
  parseVoiceModelRequest,
  parseVoiceRecording,
  parseVoiceServerConnection,
  parseVoiceServerSave,
  parseVoiceSettings,
  parseVoiceStream,
  parseVoiceStreamAudio,
  parseVoiceTranscription,
  voiceRecordingFormat,
} from "./voice-inputs";

export interface VoiceIpcDependencies {
  voice: VoiceTranscriptionService;
  speech: VoiceSpeechService;
  server: VoiceServerService;
  service: Pick<AgentService, "prepareVoiceAgent" | "prepareVoiceRecording" | "startLiveVoice" | "stopLiveVoice">;
  remoteServers: Pick<RemoteServerManager, "request" | "supportsCapability" | "on">;
  forwardLiveEvent(event: VoiceLiveEvent): void;
  geminiLive: TeamApiGeminiLiveVoice;
  forwardGeminiLiveEvent(event: GeminiLiveEvent): void;
}

function ownedSessions(stop: (sessionId: string) => Promise<void>) {
  const owned = new WeakMap<WebContents, Set<string>>();
  const stopAll = (owner: WebContents) => {
    const sessions = owned.get(owner);
    if (!sessions) return;
    for (const sessionId of sessions) void stop(sessionId).catch(() => undefined);
    sessions.clear();
  };
  return {
    watch(owner: WebContents, sessionId: string): void {
      const sessions = owned.get(owner);
      if (sessions) {
        sessions.add(sessionId);
        return;
      }
      owned.set(owner, new Set([sessionId]));
      owner.once("destroyed", () => stopAll(owner));
      owner.on("render-process-gone", () => stopAll(owner));
      owner.on("did-start-navigation", (details) => {
        if (details.isMainFrame && !details.isSameDocument) stopAll(owner);
      });
    },
    forget(owner: WebContents, sessionId: string): void {
      owned.get(owner)?.delete(sessionId);
    },
  };
}

const REMOTE_LIVE_START_TIMEOUT_MS = 60_000;

export function voiceIpcHandlers({
  voice,
  speech,
  server,
  service,
  remoteServers,
  forwardLiveEvent,
  geminiLive,
  forwardGeminiLiveEvent,
}: VoiceIpcDependencies): Pick<IpcGroupHandlers, "voice"> {
  const remoteGeminiSessions = new Map<string, string>();
  const stopGemini = (sessionId: string): Promise<void> => {
    const serverId = remoteGeminiSessions.get(sessionId);
    if (serverId === undefined) return runCauseEffect(geminiLive.stop(sessionId, null));
    remoteGeminiSessions.delete(sessionId);
    return runCauseEffect(
      remoteServers.request(serverId, GEMINI_LIVE_VOICE_ROUTES.stop, acceptEmpty, {
        method: "POST",
        body: { sessionId },
      }),
    );
  };
  const geminiOwners = ownedSessions(stopGemini);
  remoteServers.on("geminiLive", (_serverId, event) => {
    if (event.kind === "ended") remoteGeminiSessions.delete(event.sessionId);
    forwardGeminiLiveEvent(geminiLiveEventFromWire(event));
  });
  const remoteSessions = new Map<string, string>();
  const stopLive = (sessionId: string): Promise<void> => {
    const serverId = remoteSessions.get(sessionId);
    if (serverId === undefined) return runCauseEffect(service.stopLiveVoice(sessionId));
    remoteSessions.delete(sessionId);
    return runCauseEffect(
      remoteServers.request(serverId, LIVE_VOICE_ROUTES.stop, acceptEmpty, {
        method: "POST",
        body: { sessionId },
      }),
    );
  };
  const liveOwners = ownedSessions(stopLive);
  remoteServers.on("liveVoice", (_serverId, event) => {
    if (event.kind === "ended") remoteSessions.delete(event.sessionId);
    forwardLiveEvent(voiceLiveEventFromWire(event));
  });
  remoteServers.on("changed", (servers) => {
    const online = new Set(servers.filter((summary) => summary.state === "online").map(({ id }) => id));
    for (const [sessionId, serverId] of remoteSessions)
      if (!online.has(serverId)) {
        void stopLive(sessionId).catch(() => undefined);
        forwardLiveEvent({ type: "ended", sessionId, error: null });
      }
    for (const [sessionId, serverId] of remoteGeminiSessions)
      if (!online.has(serverId)) {
        void stopGemini(sessionId).catch(() => undefined);
        forwardGeminiLiveEvent({ type: "ended", sessionId, error: null });
      }
  });
  return {
    voice: {
      getModelStatus: handler((): Promise<VoiceModelStatus> => runCauseEffect(voice.getModelStatus())),
      getModelStatuses: handler((): Promise<VoiceModelStatus[]> => runCauseEffect(voice.getModelStatuses())),
      prepareModel: handler(
        (): Promise<VoiceModelStatus> =>
          server.dictates()
            ? Promise.resolve({ modelId: voice.getSettings().modelId, phase: "ready", progress: 100, message: null })
            : runCauseEffect(voice.prepareModel()),
      ),
      downloadModel: payloadHandler(
        parseVoiceModelRequest,
        ({ modelId }): Promise<VoiceModelStatus> => runCauseEffect(voice.downloadModel(modelId)),
      ),
      cancelModelDownload: payloadHandler(
        parseVoiceModelRequest,
        ({ modelId }): Promise<VoiceModelStatus> => runCauseEffect(voice.cancelModelDownload(modelId)),
      ),
      removeModel: payloadHandler(
        parseVoiceModelRequest,
        ({ modelId }): Promise<VoiceModelStatus> => runCauseEffect(voice.removeModel(modelId)),
      ),
      getSettings: handler((): VoiceSettingsState => voice.getSettings()),
      setSettings: payloadHandler(
        parseVoiceSettings,
        (settings): Promise<VoiceSettings> => runCauseEffect(voice.setSettings(settings)),
      ),
      transcribe: payloadHandler(
        parseVoiceTranscription,
        ({ audio }): Promise<VoiceTranscriptionResult> =>
          runCauseEffect(
            server.dictates() ? server.transcribe(audio, voice.getSettings().language) : voice.transcribe(audio),
          ),
      ),
      setApiKey: payloadHandler(parseVoiceApiKey, async ({ provider, key }): Promise<VoiceModelStatus> => {
        const status = await runCauseEffect(voice.setApiKey(provider, key));
        if (provider === "elevenlabs") await runCauseEffect(speech.announceStatus());
        return status;
      }),
      startStream: handler((): Promise<VoiceStream> => runCauseEffect(voice.startStream())),
      appendStream: payloadHandler(
        parseVoiceStreamAudio,
        (audio): Promise<void> => runCauseEffect(voice.appendStream(audio)),
      ),
      finishStream: payloadHandler(
        parseVoiceStream,
        (stream): Promise<VoiceTranscriptionResult> => runCauseEffect(voice.finishStream(stream)),
      ),
      cancelStream: payloadHandler(parseVoiceStream, (stream): void => voice.cancelStream(stream)),
      getSpeechSettings: handler((): SpeechSettings => speech.getSettings()),
      setSpeechSettings: payloadHandler(
        parseSpeechSettings,
        (settings): Promise<SpeechSettings> => runCauseEffect(speech.setSettings(settings)),
      ),
      getSpeechModelStatus: handler((): Promise<SpeechModelStatus> => runCauseEffect(speech.getModelStatus())),
      setSpeechApiKey: payloadHandler(parseSpeechApiKey, async ({ provider, key }): Promise<SpeechModelStatus> => {
        if (provider === "xai") return runCauseEffect(speech.setXaiApiKey(key));
        await runCauseEffect(voice.setApiKey("elevenlabs", key));
        return runCauseEffect(speech.announceStatus());
      }),
      downloadSpeechModel: handler((): Promise<SpeechModelStatus> => runCauseEffect(speech.downloadModel())),
      cancelSpeechModelDownload: handler(
        (): Promise<SpeechModelStatus> => runCauseEffect(speech.cancelModelDownload()),
      ),
      removeSpeechModel: handler((): Promise<SpeechModelStatus> => runCauseEffect(speech.removeModel())),
      speak: payloadHandler(parseSpeechInput, (input): Promise<SpeechAudio> => {
        if (!server.speaks()) return runCauseEffect(speech.speak(input));
        if (input.localOnly) throw new Error(sourceText("error.voice.speech.failed"));
        return runCauseEffect(server.speak(input.text));
      }),
      warmSpeech: handler((): Promise<void> => (server.speaks() ? Promise.resolve() : runCauseEffect(speech.warm()))),
      prepareAgent: scopedHandler(parseAgentId, {
        local: (agentId) => runCauseEffect(service.prepareVoiceAgent(agentId)),
        remote: async (agentId, serverId) => {
          if (!remoteServers.supportsCapability(serverId, VOICE_AGENT_PREPARE_CAPABILITY)) return;
          await runCauseEffect(
            remoteServers.request(serverId, VOICE_AGENT_PREPARE_ROUTE, acceptEmpty, {
              method: "POST",
              body: { agentId },
            }),
          );
        },
      }),
      keepRecording: payloadHandler(parseVoiceRecording, async ({ audio }): Promise<DraftAttachment> => {
        const [draft] = await runCauseEffect(service.prepareVoiceRecording(audio, voiceRecordingFormat(audio)));
        if (!draft) throw new Error(sourceText("error.voice.recordingNotKept"));
        return draft;
      }),
      getServer: handler((): VoiceServerSettings | null => server.get()),
      probeServer: payloadHandler(
        parseVoiceServerConnection,
        (connection): Promise<VoiceServerProbe> => runCauseEffect(server.probe(connection)),
      ),
      setServer: payloadHandler(
        parseVoiceServerSave,
        (save): Promise<VoiceServerSettings | null> => runCauseEffect(server.set(save.server)),
      ),
      startLive: eventPayloadHandler(
        agentRequest(parseVoiceLiveStart),
        async (event, { serverId, payload: input }): Promise<VoiceLiveSession> => {
          const settings = speech.getSettings();
          if (!settings.codexLive) throw new Error(sourceText("error.voice.live.off"));
          const codexLiveVoice = liveVoiceOf(settings);
          const session = await routeToServer(serverId, {
            local: () => runCauseEffect(service.startLiveVoice(input, codexLiveVoice)),
            remote: async (target) => {
              if (!remoteServers.supportsCapability(target, LIVE_VOICE_CAPABILITY))
                throw new Error(sourceText("error.team.liveVoiceUnsupported"));
              const started = await runCauseEffect(
                remoteServers.request(target, LIVE_VOICE_ROUTES.start, decodeLiveVoiceSessionResponse, {
                  method: "POST",
                  body: {
                    agentId: input.agentId,
                    sdp: input.sdp,
                    ...(isLiveVoiceName(codexLiveVoice) ? { voice: codexLiveVoice } : {}),
                  },
                  timeoutMs: REMOTE_LIVE_START_TIMEOUT_MS,
                }),
              );
              remoteSessions.set(started.sessionId, target);
              return started;
            },
          });
          if (event.sender.isDestroyed()) {
            await stopLive(session.sessionId);
            throw new Error(sourceText("error.voice.live.disconnected"));
          }
          liveOwners.watch(event.sender, session.sessionId);
          return session;
        },
      ),
      stopLive: eventPayloadHandler(parseVoiceLiveStop, ({ sender }, { sessionId }): Promise<void> => {
        liveOwners.forget(sender, sessionId);
        return stopLive(sessionId);
      }),
      getGeminiLiveStatus: scopedQueryHandler<GeminiLiveStatus>({
        local: () => ({ available: geminiLive.available() }),
        remote: (serverId) =>
          remoteServers.supportsCapability(serverId, GEMINI_LIVE_VOICE_CAPABILITY)
            ? runCauseEffect(
                remoteServers.request(serverId, GEMINI_LIVE_VOICE_ROUTES.status, decodeGeminiLiveVoiceStatus, {
                  method: "POST",
                  body: {},
                }),
              )
            : { available: false },
      }),
      setGeminiLiveKey: scopedHandler(parseGeminiLiveKey, {
        local: async ({ key }): Promise<GeminiLiveStatus> => {
          await runCauseEffect(geminiLive.setKey(key));
          return { available: geminiLive.available() };
        },
        remote: ({ key }, serverId): Promise<GeminiLiveStatus> => {
          if (!remoteServers.supportsCapability(serverId, GEMINI_LIVE_VOICE_CAPABILITY))
            throw new Error(sourceText("error.team.geminiLiveVoiceUnsupported"));
          return runCauseEffect(
            remoteServers.request(serverId, GEMINI_LIVE_VOICE_ROUTES.key, decodeGeminiLiveVoiceStatus, {
              method: "POST",
              body: { key },
            }),
          );
        },
      }),
      startGeminiLive: eventPayloadHandler(
        agentRequest(parseGeminiLiveStart),
        async (event, { serverId, payload: { agentId } }): Promise<GeminiLiveSession> => {
          if (!speech.getSettings().geminiLive) throw new Error(sourceText("error.voice.geminiLive.off"));
          const session = await routeToServer(serverId, {
            local: () => runCauseEffect(geminiLive.start(agentId, null)),
            remote: async (target) => {
              if (!remoteServers.supportsCapability(target, GEMINI_LIVE_VOICE_CAPABILITY))
                throw new Error(sourceText("error.team.geminiLiveVoiceUnsupported"));
              const started = await runCauseEffect(
                remoteServers.request(target, GEMINI_LIVE_VOICE_ROUTES.start, decodeGeminiLiveVoiceSession, {
                  method: "POST",
                  body: { agentId },
                  timeoutMs: REMOTE_LIVE_START_TIMEOUT_MS,
                }),
              );
              remoteGeminiSessions.set(started.sessionId, target);
              return started;
            },
          });
          if (event.sender.isDestroyed()) {
            await stopGemini(session.sessionId);
            throw new Error(sourceText("error.voice.live.disconnected"));
          }
          geminiOwners.watch(event.sender, session.sessionId);
          return session;
        },
      ),
      askGeminiLive: payloadHandler(parseGeminiLiveAsk, (input): Promise<void> => {
        const serverId = remoteGeminiSessions.get(input.sessionId);
        if (serverId === undefined) return runCauseEffect(geminiLive.ask(input, null));
        return runCauseEffect(
          remoteServers.request(serverId, GEMINI_LIVE_VOICE_ROUTES.ask, acceptEmpty, { method: "POST", body: input }),
        );
      }),
      stopGeminiLive: eventPayloadHandler(parseGeminiLiveStop, ({ sender }, { sessionId }): Promise<void> => {
        geminiOwners.forget(sender, sessionId);
        return stopGemini(sessionId);
      }),
    },
  };
}
