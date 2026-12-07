import { supportLog, supportLogValue } from "@/features/support/model/support-log";
import { replyReadingActive } from "@/features/voice/model/reply-voice";
import { useVoiceCall } from "@/features/voice/model/voice-call";
import { isIOS } from "@/shared/lib/platform";
import { speechRecognition } from "@/shared/lib/speech-recognition";
import { modelDictationRunning } from "./use-model-dictation";
import { voiceDictationRunning } from "./use-voice-dictation";

function voiceInUse(): boolean {
  return (
    voiceDictationRunning() ||
    modelDictationRunning() ||
    replyReadingActive() ||
    useVoiceCall.getState().request !== null
  );
}

export function restoreMediaPlaybackAudio(): void {
  if (!isIOS || !speechRecognition || voiceInUse()) return;
  try {
    if (speechRecognition.getAudioSessionCategoryAndOptionsIOS().category !== "playAndRecord") return;
    speechRecognition.setCategoryIOS({ category: "playback", categoryOptions: [], mode: "moviePlayback" });
  } catch (error) {
    supportLog.add("warn", "app", `Media audio: playback session not restored (${supportLogValue(error)})`);
  }
}
