import { isSpeechLanguage, isSpeechVoice, SPEECH_LIMITS, type SpeechInput } from "../ipc-voice";
import { isDynamicRecord, isString } from "../runtime-values";
import { type AdminDecoder, adminRoute, fields, type OptionalRouteCodec, string } from "./admin-wire";

export const VOICE_SPEECH_CAPABILITY = "voice-speech-v1";

export const VOICE_SPEECH_ROUTES = {
  speak: "/v1/voice/speak",
} as const;

// Base64 WAV: the speech services time out at 120s, which at 48 kHz mono
// 16-bit PCM is ~11.5 MB of WAV (~15.4M base64 characters).
const VOICE_SPEECH_AUDIO_LIMIT = 16_000_000;

const speechText: AdminDecoder = (value) => {
  if (!isString(value) || !value.trim() || value.length > SPEECH_LIMITS.maximumTextLength)
    throw new Error("Invalid speech text.");
  return value;
};

const language: AdminDecoder = (value) => {
  if (value !== null && !isSpeechLanguage(value)) throw new Error("Invalid speech language.");
  return value;
};

const voice: AdminDecoder = (value) => {
  if (!isSpeechVoice(value)) throw new Error("Invalid speech voice.");
  return value;
};

export const VOICE_SPEECH_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [
    VOICE_SPEECH_ROUTES.speak,
    adminRoute(fields({ text: speechText, language }, { voice }), fields({ audio: string(VOICE_SPEECH_AUDIO_LIMIT) })),
  ],
]);

export function decodeVoiceSpeechRequest(value: unknown): SpeechInput {
  if (!isDynamicRecord(value)) throw new Error("Invalid voice speech request.");
  const { text, language, voice } = value;
  if (
    !isString(text) ||
    !text.trim() ||
    text.length > SPEECH_LIMITS.maximumTextLength ||
    !(language === null || isSpeechLanguage(language)) ||
    (voice !== undefined && !isSpeechVoice(voice))
  )
    throw new Error("Invalid voice speech request.");
  return { text, language, ...(voice === undefined ? {} : { voice }) };
}

export function decodeVoiceSpeechResponse(value: unknown): { audio: string } {
  if (
    !isDynamicRecord(value) ||
    !isString(value.audio) ||
    !value.audio ||
    value.audio.length > VOICE_SPEECH_AUDIO_LIMIT
  )
    throw new Error("Invalid voice speech response.");
  return { audio: value.audio };
}
