import { type AttachmentSummary, isAttachmentSummary } from "../ipc-attachments";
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
import { decodeTeamProtocolV2Json } from "./webrtc-framing";

export const VOICE_MESSAGE_AUDIO_CAPABILITY = "voice-message-audio-v1";

export const VOICE_MESSAGE_AUDIO_ROUTES = {
  models: "/v1/voice-messages/models",
  send: "/v1/voice-messages/send",
  settings: "/v1/admin/host/voice-audio",
  update: "/v1/admin/host/voice-audio/update",
} as const;

const exact =
  (names: string[], decode: AdminDecoder): AdminDecoder =>
  (input) => {
    if (!isDynamicRecord(input) || Object.keys(input).some((key) => !names.includes(key)))
      throw new Error("Invalid voice message request.");
    return decode(input);
  };
const queuePosition: AdminDecoder = (input) => {
  if (typeof input !== "number" || !Number.isSafeInteger(input) || input < 1)
    throw new Error("Invalid voice message queue position.");
  return input;
};
const hearingModel = fields({ provider: identifier, id: string(160) });
const send = exact(
  ["agentId", "text", "voiceRecordingDraftId", "clientMessageId", "timezone"],
  fields(
    { agentId: identifier, text: string(100_000), voiceRecordingDraftId: identifier },
    { clientMessageId: identifier, timezone: string(128) },
  ),
);
const receipt = fields({
  messageId: identifier,
  deliveries: list(
    fields({
      id: identifier,
      recipientAgentId: identifier,
      status: oneOf("queued", "starting", "running", "completed", "failed", "interrupted", "cancelled"),
      position: nullable(queuePosition),
    }),
    100,
  ),
});
const providers = list(identifier, 200);
const voiceAudio = fields({ available: providers, enabled: providers });
const voiceAudioChange = exact(["provider", "enabled"], fields({ provider: identifier, enabled: boolean }));

export const VOICE_MESSAGE_AUDIO_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [VOICE_MESSAGE_AUDIO_ROUTES.models, adminRoute(empty, fields({ models: list(hearingModel, 10_000) }))],
  [VOICE_MESSAGE_AUDIO_ROUTES.send, adminRoute(send, receipt)],
  [VOICE_MESSAGE_AUDIO_ROUTES.settings, adminRoute(empty, voiceAudio)],
  [VOICE_MESSAGE_AUDIO_ROUTES.update, adminRoute(voiceAudioChange, voiceAudio)],
]);

const MAXIMUM_DEPTH = 12;

function voiceRecordingCopy(recording: AttachmentSummary): AttachmentSummary {
  return {
    id: recording.id,
    name: recording.name,
    size: recording.size,
    kind: recording.kind,
    mimeType: recording.mimeType,
    previewKind: recording.previewKind,
    previewUrl: recording.previewUrl,
  };
}

function collectVoiceRecordings(value: unknown, into: Map<string, AttachmentSummary>, depth: number): void {
  if (depth > MAXIMUM_DEPTH) return;
  if (Array.isArray(value)) {
    for (const item of value) collectVoiceRecordings(item, into, depth + 1);
    return;
  }
  if (!isDynamicRecord(value)) return;
  if (isString(value.id) && isString(value.text) && isAttachmentSummary(value.voiceRecording))
    into.set(value.id, voiceRecordingCopy(value.voiceRecording));
  for (const child of Object.values(value)) collectVoiceRecordings(child, into, depth + 1);
}

function applyVoiceRecordings(value: unknown, recordings: ReadonlyMap<string, AttachmentSummary>, depth: number): void {
  if (depth > MAXIMUM_DEPTH) return;
  if (Array.isArray(value)) {
    for (const item of value) applyVoiceRecordings(item, recordings, depth + 1);
    return;
  }
  if (!isDynamicRecord(value)) return;
  const recording = isString(value.id) && isString(value.text) ? recordings.get(value.id) : undefined;
  if (recording) Object.assign(value, { voiceRecording: voiceRecordingCopy(recording) });
  for (const child of Object.values(value)) applyVoiceRecordings(child, recordings, depth + 1);
}

export function addVoiceRecordings(target: unknown, source: unknown): void {
  const recordings = new Map<string, AttachmentSummary>();
  collectVoiceRecordings(source, recordings, 0);
  if (recordings.size > 0) applyVoiceRecordings(target, recordings, 0);
}

export function withVoiceRecordings(encoded: string, source: unknown): string {
  const recordings = new Map<string, AttachmentSummary>();
  collectVoiceRecordings(source, recordings, 0);
  if (recordings.size === 0) return encoded;
  const value = decodeTeamProtocolV2Json(JSON.parse(encoded));
  applyVoiceRecordings(value, recordings, 0);
  return JSON.stringify(value);
}
