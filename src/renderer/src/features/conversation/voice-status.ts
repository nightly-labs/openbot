import { type AppTextKey, matchingSourceKeys } from "@openbot/i18n";
import { currentText } from "@openbot/ui/text";
import { normalizeMessage } from "@openbot/user-errors/reference";
import { currentDevicePlatform } from "../../send-shortcut-preference";

export type VoiceStopNotice = "limit" | "microphone" | "sending";

const VOICE_STOP_NOTICE_TEXT = {
  limit: "composer.voice.limitReached",
  microphone: "composer.voice.microphoneStopped",
  // Finishing a dictation now sends it, so the acknowledgment says the message is going out
  // rather than saying what was said is left in the composer.
  sending: "common.sending",
} as const satisfies Record<VoiceStopNotice, AppTextKey>;

const SILENT_MICROPHONE_HELP_TEXT = {
  darwin: "composer.voice.silentMicrophoneHelp.mac",
  win32: "composer.voice.silentMicrophoneHelp.windows",
  linux: "composer.voice.silentMicrophoneHelp.linux",
} as const satisfies Record<ReturnType<typeof currentDevicePlatform>, AppTextKey>;

export function voiceStopNoticeText(notice: VoiceStopNotice): string {
  return currentText().t(VOICE_STOP_NOTICE_TEXT[notice]);
}

export function voiceCaptureError(error: unknown) {
  const { t } = currentText();
  if (error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "SecurityError")) {
    return t("composer.voice.blocked");
  }
  if (error instanceof DOMException && error.name === "NotFoundError") return t("composer.voice.noMicrophone");
  if (error instanceof DOMException && (error.name === "NotReadableError" || error.name === "AbortError")) {
    return t("composer.voice.microphoneUnavailable");
  }
  return t("composer.voice.startFailed");
}

export function voiceTranscriptionError(error: unknown): string {
  const { t, errorMessage } = currentText();
  return errorMessage(error, t("composer.voice.transcribeFailed"));
}

export function notUnderstoodError(error: unknown): boolean {
  return matchingSourceKeys(normalizeMessage(error)).includes("error.voice.notUnderstood");
}

export function microphoneName(stream: MediaStream | undefined): string {
  return stream?.getAudioTracks()[0]?.label.trim() ?? "";
}

export function silentMicrophoneText(microphone: string): string {
  const { t } = currentText();
  const silent = microphone
    ? t("composer.voice.silentMicrophone", { microphone })
    : t("composer.voice.silentMicrophoneUnnamed");
  return `${silent} ${t(SILENT_MICROPHONE_HELP_TEXT[currentDevicePlatform()])}`;
}
