import { isDynamicRecord, isString } from "../runtime-values";
import {
  type AdminDecoder,
  adminRoute,
  boolean,
  empty,
  fields,
  identifier,
  list,
  nullable,
  type OptionalRouteCodec,
  oneOf,
  string,
} from "./admin-wire";

export const GEMINI_LIVE_VOICE_CAPABILITY = "gemini-live-voice-v1";

export const GEMINI_LIVE_VOICE_ROUTES = {
  status: "/v1/gemini-live-voice/status",
  start: "/v1/gemini-live-voice/start",
  ask: "/v1/gemini-live-voice/ask",
  stop: "/v1/gemini-live-voice/stop",
  key: "/v1/admin/gemini-live-voice/key",
} as const;

export const GEMINI_LIVE_VOICE_EVENT = "gemini-live-voice";

export const GEMINI_LIVE_VOICE_LIMITS = {
  token: 4_096,
  setup: 65_536,
  request: 20_000,
  heardLines: 40,
  heardLine: 4_000,
  answer: 100_000,
  reason: 4_000,
  key: 4_096,
} as const;

export interface GeminiLiveVoiceLine {
  role: "user" | "assistant";
  text: string;
}

export interface GeminiLiveVoiceStatus {
  available: boolean;
}

export interface GeminiLiveVoiceSessionResponse {
  sessionId: string;
  token: string;
  setup: string;
}

export interface GeminiLiveVoiceAskRequest {
  sessionId: string;
  callId: string;
  request: string;
  heard: GeminiLiveVoiceLine[];
}

const line: AdminDecoder = fields({
  role: oneOf("user", "assistant"),
  text: string(GEMINI_LIVE_VOICE_LIMITS.heardLine),
});
const status = fields({ available: boolean });

export const GEMINI_LIVE_VOICE_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [GEMINI_LIVE_VOICE_ROUTES.status, adminRoute(empty, status)],
  [
    GEMINI_LIVE_VOICE_ROUTES.start,
    adminRoute(
      fields({ agentId: identifier }),
      fields({
        sessionId: identifier,
        token: string(GEMINI_LIVE_VOICE_LIMITS.token),
        setup: string(GEMINI_LIVE_VOICE_LIMITS.setup),
      }),
    ),
  ],
  [
    GEMINI_LIVE_VOICE_ROUTES.ask,
    adminRoute(
      fields({
        sessionId: identifier,
        callId: identifier,
        request: string(GEMINI_LIVE_VOICE_LIMITS.request),
        heard: list(line, GEMINI_LIVE_VOICE_LIMITS.heardLines),
      }),
      empty,
    ),
  ],
  [GEMINI_LIVE_VOICE_ROUTES.stop, adminRoute(fields({ sessionId: identifier }), empty)],
  [GEMINI_LIVE_VOICE_ROUTES.key, adminRoute(fields({ key: nullable(string(GEMINI_LIVE_VOICE_LIMITS.key)) }), status)],
]);

export function decodeGeminiLiveVoiceStatus(value: unknown): GeminiLiveVoiceStatus {
  if (!isDynamicRecord(value) || typeof value.available !== "boolean") throw new Error("Invalid Gemini live voice.");
  return { available: value.available };
}

export function decodeGeminiLiveVoiceStart(value: unknown): string {
  if (!isDynamicRecord(value) || !isIdentifier(value.agentId)) throw new Error("Invalid Gemini live voice start.");
  return value.agentId;
}

export function decodeGeminiLiveVoiceSession(value: unknown): GeminiLiveVoiceSessionResponse {
  if (
    !isDynamicRecord(value) ||
    !isIdentifier(value.sessionId) ||
    !isText(value.token, GEMINI_LIVE_VOICE_LIMITS.token) ||
    value.token.length === 0 ||
    !isText(value.setup, GEMINI_LIVE_VOICE_LIMITS.setup)
  )
    throw new Error("Invalid Gemini live voice session.");
  return { sessionId: value.sessionId, token: value.token, setup: value.setup };
}

export function decodeGeminiLiveVoiceAsk(value: unknown): GeminiLiveVoiceAskRequest {
  if (
    !isDynamicRecord(value) ||
    !isIdentifier(value.sessionId) ||
    !isIdentifier(value.callId) ||
    !isText(value.request, GEMINI_LIVE_VOICE_LIMITS.request) ||
    !Array.isArray(value.heard) ||
    value.heard.length > GEMINI_LIVE_VOICE_LIMITS.heardLines
  )
    throw new Error("Invalid Gemini live voice request.");
  const heard = value.heard.map((entry): GeminiLiveVoiceLine => {
    if (
      !isDynamicRecord(entry) ||
      (entry.role !== "user" && entry.role !== "assistant") ||
      !isText(entry.text, GEMINI_LIVE_VOICE_LIMITS.heardLine)
    )
      throw new Error("Invalid Gemini live voice request.");
    return { role: entry.role, text: entry.text };
  });
  return { sessionId: value.sessionId, callId: value.callId, request: value.request, heard };
}

export function decodeGeminiLiveVoiceStop(value: unknown): string {
  if (!isDynamicRecord(value) || !isIdentifier(value.sessionId)) throw new Error("Invalid Gemini live voice stop.");
  return value.sessionId;
}

export function decodeGeminiLiveVoiceKey(value: unknown): string | null {
  if (
    !isDynamicRecord(value) ||
    (value.key !== null && (!isText(value.key, GEMINI_LIVE_VOICE_LIMITS.key) || !value.key.trim()))
  )
    throw new Error("Invalid Gemini API key.");
  return value.key === null ? null : value.key.trim();
}

export type GeminiLiveVoiceEvent =
  | {
      type: typeof GEMINI_LIVE_VOICE_EVENT;
      kind: "answer";
      sessionId: string;
      callId: string;
      success: boolean;
      text: string;
    }
  | { type: typeof GEMINI_LIVE_VOICE_EVENT; kind: "ended"; sessionId: string; error: string | null };

export function geminiLiveVoiceEvent(value: unknown): GeminiLiveVoiceEvent | null {
  if (!isDynamicRecord(value) || value.type !== GEMINI_LIVE_VOICE_EVENT) return null;
  const { kind, sessionId } = value;
  if (!isIdentifier(sessionId)) throw new Error("Invalid Gemini live voice event.");
  if (kind === "answer") {
    const { callId, success, text } = value;
    if (!isIdentifier(callId) || typeof success !== "boolean" || !isText(text, GEMINI_LIVE_VOICE_LIMITS.answer))
      throw new Error("Invalid Gemini live voice event.");
    return { type: GEMINI_LIVE_VOICE_EVENT, kind, sessionId, callId, success, text };
  }
  if (kind === "ended") {
    const { error } = value;
    if (error !== null && !isText(error, GEMINI_LIVE_VOICE_LIMITS.reason))
      throw new Error("Invalid Gemini live voice event.");
    return { type: GEMINI_LIVE_VOICE_EVENT, kind, sessionId, error };
  }
  throw new Error("Invalid Gemini live voice event.");
}

function isIdentifier(value: unknown): value is string {
  return isString(value) && value.length > 0 && value.length <= 128;
}

function isText(value: unknown, maximum: number): value is string {
  return isString(value) && value.length <= maximum;
}
