import type { AppTextKey } from "@openbot/i18n";
import { currentText } from "@openbot/ui/text";

export type VoiceStopNotice = "limit" | "microphone";

const VOICE_STOP_NOTICE_TEXT = {
  limit: "composer.voice.limitReached",
  microphone: "composer.voice.microphoneStopped",
} as const satisfies Record<VoiceStopNotice, AppTextKey>;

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
