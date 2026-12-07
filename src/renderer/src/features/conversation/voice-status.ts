import type { AppTextKey } from "@openbot/i18n";
import { currentText } from "@openbot/ui/text";
import { isDigitallySilent } from "@openbot/ui/voice-recording";
import { currentDevicePlatform } from "../../send-shortcut-preference";

export type VoiceStopNotice = "limit" | "microphone";

const VOICE_STOP_NOTICE_TEXT = {
  limit: "composer.voice.limitReached",
  microphone: "composer.voice.microphoneStopped",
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

export async function noSpeechText(recording: Blob, microphone: string): Promise<string> {
  return (await isDigitallySilent(recording))
    ? silentMicrophoneText(microphone)
    : currentText().t("composer.voice.noSpeechDetected");
}
