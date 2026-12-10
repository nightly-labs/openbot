import { GEMINI_LIVE_PROVIDER_NAME } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentService } from "../backend/agent-service";
import type { TeamApiGeminiLiveVoice } from "./team-api/route-gemini-live-voice";
import type { VoiceApiKeyStore } from "./voice-api-key-store";

type GeminiLiveService = Pick<
  AgentService,
  "geminiLiveAvailable" | "startGeminiLive" | "askGeminiLive" | "stopGeminiLive" | "on" | "off"
>;

function keySaveError(cause: unknown): Error {
  const unavailable = sourceText("error.app.secretStorageUnavailable");
  return new Error(
    cause instanceof Error && cause.message === unavailable
      ? unavailable
      : sourceText("error.voice.cloud.keySaveFailed", { provider: GEMINI_LIVE_PROVIDER_NAME }),
  );
}

export function geminiLiveHost(service: GeminiLiveService, keys: VoiceApiKeyStore): TeamApiGeminiLiveVoice {
  return {
    available: () => service.geminiLiveAvailable(),
    setKey: (key) => keys.set(key).pipe(Effect.mapError(({ cause }) => ({ cause: keySaveError(cause) }))),
    start: (agentId, owner) => service.startGeminiLive(agentId, owner),
    ask: (input, memberId) => service.askGeminiLive(input, memberId),
    stop: (sessionId, memberId) => service.stopGeminiLive(sessionId, memberId),
    subscribe: (listener) => {
      service.on("geminiLive", listener);
      return () => service.off("geminiLive", listener);
    },
  };
}
