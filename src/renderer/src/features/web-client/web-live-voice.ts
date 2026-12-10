import type { AgentEvent, TeamRealtimeEvent } from "@openbot/contracts/ipc";
import { runTeamEffect } from "@openbot/team-client";
import {
  askGeminiLiveVoice,
  getGeminiLiveVoiceStatus,
  startGeminiLiveVoice,
  startLiveVoice,
  stopGeminiLiveVoice,
  stopLiveVoice,
  type TeamApiRequest,
} from "@openbot/team-client/team-api-requests";
import { Effect } from "effect";
import { createSignal } from "solid-js";
import type { CodexLivePort } from "../conversation/stores/codex-live-conversation-store";
import type { GeminiLivePort } from "../conversation/stores/gemini-live-conversation-store";

function storedFlag(storageKey: string) {
  let unsavedPreference: boolean | undefined;

  function read(): boolean {
    if (unsavedPreference !== undefined) return unsavedPreference;
    try {
      return window.localStorage.getItem(storageKey) === "true";
    } catch {
      return false;
    }
  }

  const [value, setValue] = createSignal(read());

  function readStorageIntoSignal(event: StorageEvent): void {
    if (event.key !== null && event.key !== storageKey) return;
    setValue(read());
  }

  if (typeof window !== "undefined") {
    window.addEventListener("storage", readStorageIntoSignal);
    import.meta.hot?.dispose(() => {
      window.removeEventListener("storage", readStorageIntoSignal);
    });
  }

  function set(enabled: boolean): void {
    try {
      window.localStorage.setItem(storageKey, String(enabled));
      unsavedPreference = undefined;
    } catch {
      unsavedPreference = enabled;
    }
    setValue(enabled);
  }

  return { value, set };
}

const codexLive = storedFlag("openbot:web-live-voice");
const geminiLive = storedFlag("openbot:web-gemini-live-voice");

export function useWebLiveVoice(): () => boolean {
  return codexLive.value;
}

export function setWebLiveVoice(enabled: boolean): void {
  codexLive.set(enabled);
  if (enabled) geminiLive.set(false);
}

export function useWebGeminiLive(): () => boolean {
  return geminiLive.value;
}

export function setWebGeminiLive(enabled: boolean): void {
  geminiLive.set(enabled);
  if (enabled) codexLive.set(false);
}

export function webLiveVoicePort(
  request: () => TeamApiRequest,
  onHostEvent: (listener: (event: AgentEvent | TeamRealtimeEvent) => void) => () => void,
): CodexLivePort {
  return {
    startLive: (input) =>
      runTeamEffect(
        startLiveVoice(request(), { agentId: input.agentId, sdp: input.sdp }).pipe(
          Effect.mapError((error) => error.cause),
        ),
      ),
    stopLive: (input) =>
      runTeamEffect(stopLiveVoice(request(), input.sessionId).pipe(Effect.mapError((error) => error.cause))),
    onLiveEvent: (listener) =>
      onHostEvent((event) => {
        if (event.type !== "live-voice") return;
        listener(
          event.kind === "transcript"
            ? { type: "transcript", sessionId: event.sessionId, role: event.role, text: event.text, final: event.final }
            : { type: "ended", sessionId: event.sessionId, error: event.error },
        );
      }),
  };
}

export function webGeminiLivePort(
  request: () => TeamApiRequest,
  onHostEvent: (listener: (event: AgentEvent | TeamRealtimeEvent) => void) => () => void,
): GeminiLivePort {
  return {
    getGeminiLiveStatus: () =>
      runTeamEffect(getGeminiLiveVoiceStatus(request()).pipe(Effect.mapError((error) => error.cause))),
    startGeminiLive: (input) =>
      runTeamEffect(startGeminiLiveVoice(request(), input.agentId).pipe(Effect.mapError((error) => error.cause))),
    askGeminiLive: (input) =>
      runTeamEffect(askGeminiLiveVoice(request(), input).pipe(Effect.mapError((error) => error.cause))),
    stopGeminiLive: (input) =>
      runTeamEffect(stopGeminiLiveVoice(request(), input.sessionId).pipe(Effect.mapError((error) => error.cause))),
    onGeminiLiveEvent: (listener) =>
      onHostEvent((event) => {
        if (event.type !== "gemini-live-voice") return;
        listener(
          event.kind === "answer"
            ? {
                type: "answer",
                sessionId: event.sessionId,
                callId: event.callId,
                success: event.success,
                text: event.text,
              }
            : { type: "ended", sessionId: event.sessionId, error: event.error },
        );
      }),
  };
}
