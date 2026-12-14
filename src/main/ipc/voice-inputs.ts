import {
  type GeminiLiveAsk,
  type GeminiLiveKeyInput,
  type GeminiLiveStart,
  type GeminiLiveStop,
  isCodexLiveVoice,
  isDictationKeyProvider,
  isElevenLabsSpeechVoice,
  isPreferredVoiceLanguages,
  isSpeechKeyProvider,
  isSpeechLanguage,
  isSpeechModelId,
  isSpeechSpeed,
  isSpeechVoice,
  isVoiceLanguage,
  isVoiceModelId,
  isVoiceServerRoutes,
  isVoiceTurnPause,
  isXaiSpeechVoice,
  SPEECH_LIMITS,
  type SpeechApiKeyInput,
  type SpeechInput,
  type SpeechSettings,
  VOICE_API_KEY_MAX_LENGTH,
  VOICE_AUDIO_LIMITS,
  VOICE_LIVE_LIMITS,
  VOICE_SERVER_LIMITS,
  VOICE_STREAM_LIMITS,
  type VoiceApiKeyInput,
  type VoiceLiveStart,
  type VoiceLiveStop,
  type VoiceModelRequest,
  type VoiceRecordingFormat,
  type VoiceServerConnection,
  type VoiceServerSave,
  type VoiceSettings,
  type VoiceStream,
  type VoiceStreamAudio,
  type VoiceTranscriptionInput,
} from "@openbot/contracts/ipc";
import { isString } from "@openbot/contracts/runtime-values";
import {
  decodeGeminiLiveVoiceAsk,
  decodeGeminiLiveVoiceKey,
  decodeGeminiLiveVoiceStart,
  decodeGeminiLiveVoiceStop,
} from "@openbot/contracts/team-protocol/gemini-live-voice-v1";
import { sourceText } from "@openbot/i18n/source";
import { parseBaseUrl } from "./custom-provider-inputs";
import { isObject } from "./validation";

export function parseVoiceTranscription(input: unknown): VoiceTranscriptionInput {
  if (!isObject(input) || !(input.audio instanceof Uint8Array)) {
    throw new Error("Voice audio is required.");
  }
  return { audio: checkedVoiceWav(input.audio, VOICE_AUDIO_LIMITS.maximumWavBytes) };
}

function checkedVoiceWav(audio: Uint8Array, maximumBytes: number): Uint8Array {
  if (audio.byteLength < 44 || audio.byteLength > maximumBytes) {
    throw new Error("Voice audio has an invalid length.");
  }
  const view = new DataView(audio.buffer, audio.byteOffset, audio.byteLength);
  if (
    ascii(audio, 0, 4) !== "RIFF" ||
    ascii(audio, 8, 12) !== "WAVE" ||
    ascii(audio, 12, 16) !== "fmt " ||
    view.getUint32(16, true) !== 16 ||
    view.getUint16(20, true) !== 1 ||
    view.getUint16(22, true) !== VOICE_AUDIO_LIMITS.channels ||
    view.getUint32(24, true) !== VOICE_AUDIO_LIMITS.sampleRate ||
    view.getUint16(34, true) !== VOICE_AUDIO_LIMITS.bitsPerSample ||
    ascii(audio, 36, 40) !== "data" ||
    view.getUint32(40, true) !== audio.byteLength - 44
  ) {
    throw new Error("Voice audio must be a 16 kHz mono PCM WAV file.");
  }
  return audio;
}

const EBML_MAGIC = [0x1a, 0x45, 0xdf, 0xa3];

export function parseVoiceRecording(input: unknown): VoiceTranscriptionInput {
  if (!isObject(input) || !(input.audio instanceof Uint8Array)) {
    throw new Error("Voice audio is required.");
  }
  const audio = input.audio;
  if (voiceRecordingFormat(audio) === "wav")
    return { audio: checkedVoiceWav(audio, VOICE_AUDIO_LIMITS.maximumVoiceMessageWavBytes) };
  if (audio.byteLength <= EBML_MAGIC.length || audio.byteLength > VOICE_AUDIO_LIMITS.maximumRecordingBytes) {
    throw new Error("Voice audio has an invalid length.");
  }
  if (EBML_MAGIC.some((byte, index) => audio[index] !== byte)) {
    throw new Error("Voice audio must be a WebM file.");
  }
  return { audio };
}

export function voiceRecordingFormat(audio: Uint8Array): VoiceRecordingFormat {
  return ascii(audio, 0, 4) === "RIFF" ? "wav" : "webm";
}

function ascii(value: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...value.subarray(start, end));
}

export function parseVoiceModelRequest(input: unknown): VoiceModelRequest {
  if (!isObject(input) || !isVoiceModelId(input.modelId)) throw new Error("A known voice model is required.");
  return { modelId: input.modelId };
}

export function parseVoiceSettings(input: unknown): VoiceSettings {
  if (!isObject(input) || !isVoiceModelId(input.modelId) || !isVoiceLanguage(input.language)) {
    throw new Error("Voice settings need a known model and language.");
  }
  return {
    modelId: input.modelId,
    language: input.language,
    preferredLanguages: parsePreferredLanguages(input.preferredLanguages),
  };
}

function parsePreferredLanguages(value: unknown): VoiceSettings["preferredLanguages"] {
  if (value === undefined || value === null) return null;
  if (!isPreferredVoiceLanguages(value)) throw new Error("Voice settings need known, distinct preferred languages.");
  return [...value];
}

export function parseVoiceApiKey(input: unknown): VoiceApiKeyInput {
  if (!isObject(input) || !isDictationKeyProvider(input.provider)) throw new Error("A dictation provider is required.");
  return { provider: input.provider, key: parseApiKey(input.key) };
}

function parseApiKey(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== "string" || !value.trim()) throw new Error(sourceText("error.provider.keyRequired"));
  if (value.length > VOICE_API_KEY_MAX_LENGTH) throw new Error(sourceText("error.provider.keyTooLong"));
  const key = value.trim();
  if (!/^[\x21-\x7e]+$/u.test(key)) throw new Error(sourceText("error.provider.keyInvalidCharacters"));
  return key;
}

export function parseSpeechApiKey(input: unknown): SpeechApiKeyInput {
  if (!isObject(input) || !isSpeechKeyProvider(input.provider)) throw new Error("A speech provider is required.");
  return { provider: input.provider, key: parseApiKey(input.key) };
}

export function parseVoiceStream(input: unknown): VoiceStream {
  if (!isObject(input) || typeof input.streamId !== "string" || !input.streamId || input.streamId.length > 64)
    throw new Error("A voice stream is required.");
  return { streamId: input.streamId };
}

export function parseVoiceStreamAudio(input: unknown): VoiceStreamAudio {
  const { streamId } = parseVoiceStream(input);
  if (!isObject(input) || !(input.pcm instanceof Uint8Array)) throw new Error("Voice audio is required.");
  if (input.pcm.byteLength % 2 !== 0 || input.pcm.byteLength > VOICE_STREAM_LIMITS.maximumChunkBytes)
    throw new Error("Voice audio has an invalid length.");
  return { streamId, pcm: input.pcm };
}

export function parseSpeechSettings(input: unknown): SpeechSettings {
  if (
    !isObject(input) ||
    typeof input.readReplies !== "boolean" ||
    !isSpeechModelId(input.modelId) ||
    !isSpeechVoice(input.voice) ||
    !isElevenLabsSpeechVoice(input.elevenLabsVoice) ||
    !isXaiSpeechVoice(input.xaiVoice) ||
    !isSpeechSpeed(input.speed) ||
    typeof input.codexLive !== "boolean" ||
    !(input.codexLiveVoice === null || isCodexLiveVoice(input.codexLiveVoice)) ||
    typeof input.geminiLive !== "boolean" ||
    !isVoiceTurnPause(input.turnPauseMs)
  ) {
    throw new Error("Speech settings need a known model, voice, speed and pause.");
  }
  return {
    readReplies: input.readReplies,
    modelId: input.modelId,
    voice: input.voice,
    elevenLabsVoice: input.elevenLabsVoice,
    xaiVoice: input.xaiVoice,
    speed: input.speed,
    codexLive: input.codexLive,
    codexLiveVoice: input.codexLiveVoice,
    geminiLive: input.geminiLive,
    turnPauseMs: input.turnPauseMs,
  };
}

export function parseGeminiLiveStart(input: unknown): GeminiLiveStart {
  return { agentId: decodeGeminiLiveVoiceStart(input) };
}

export function parseGeminiLiveAsk(input: unknown): GeminiLiveAsk {
  return decodeGeminiLiveVoiceAsk(input);
}

export function parseGeminiLiveStop(input: unknown): GeminiLiveStop {
  return { sessionId: decodeGeminiLiveVoiceStop(input) };
}

export function parseGeminiLiveKey(input: unknown): GeminiLiveKeyInput {
  return { key: decodeGeminiLiveVoiceKey(input) };
}

export function parseVoiceLiveStart(input: unknown): VoiceLiveStart {
  if (!isObject(input) || !isString(input.agentId) || !input.agentId || !isString(input.sdp) || !input.sdp)
    throw new Error("Live voice needs an agent and an offer.");
  if (input.sdp.length > VOICE_LIVE_LIMITS.maximumSdpLength) throw new Error("The live voice offer is too long.");
  return { agentId: input.agentId, sdp: input.sdp };
}

export function parseVoiceLiveStop(input: unknown): VoiceLiveStop {
  if (!isObject(input) || !isString(input.sessionId) || !input.sessionId)
    throw new Error("Live voice needs a session.");
  return { sessionId: input.sessionId };
}

export function parseSpeechInput(input: unknown): SpeechInput {
  if (
    !isObject(input) ||
    typeof input.text !== "string" ||
    !input.text.trim() ||
    !(input.language === null || isSpeechLanguage(input.language))
  )
    throw new Error("Speech needs text and a known language.");
  if (input.text.length > SPEECH_LIMITS.maximumTextLength) throw new Error("The speech text is too long.");
  if (input.voice !== undefined && !isSpeechVoice(input.voice)) throw new Error("Speech needs a known voice.");
  if (input.localOnly !== undefined && typeof input.localOnly !== "boolean")
    throw new Error("The local speech flag must be a boolean.");
  if (input.startOfVoiceReply !== undefined && typeof input.startOfVoiceReply !== "boolean")
    throw new Error("The voice reply flag must be a boolean.");
  return {
    text: input.text,
    language: input.language,
    ...(input.voice ? { voice: input.voice } : {}),
    ...(input.startOfVoiceReply === true ? { startOfVoiceReply: true } : {}),
    ...(input.localOnly === true ? { localOnly: true } : {}),
  };
}

export function parseVoiceServerConnection(input: unknown): VoiceServerConnection {
  if (!isObject(input)) throw new Error("A voice server is required.");
  const address = parseBaseUrl(input.address);
  if (input.apiKey !== null && input.apiKey !== undefined && !isString(input.apiKey))
    throw new Error("The API key is not text.");
  const apiKey = isString(input.apiKey) ? input.apiKey.trim() || null : null;
  if (apiKey && apiKey.length > VOICE_SERVER_LIMITS.apiKey) throw new Error(sourceText("error.provider.apiKeyTooLong"));
  if (apiKey && !/^[\x21-\x7e]+$/u.test(apiKey)) throw new Error(sourceText("error.provider.keyInvalidCharacters"));
  return { address, apiKey };
}

export function parseVoiceServerSave(input: unknown): VoiceServerSave {
  if (!isObject(input)) throw new Error("A voice server is required.");
  if (input.server === null) return { server: null };
  if (!isObject(input.server) || !isVoiceServerRoutes(input.server.routes))
    throw new Error("A voice server needs valid routes.");
  const { routes } = input.server;
  return {
    server: {
      ...parseVoiceServerConnection(input.server),
      routes: {
        dictation: routes.dictation,
        speech: routes.speech,
        transcriptionModel: routes.transcriptionModel,
        speechModel: routes.speechModel,
        voice: routes.voice,
      },
    },
  };
}
