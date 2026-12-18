import { isSpeechSpeed, isSpeechVoice, type SelectionSpeechControls } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { toast } from "@openbot/ui";
import { currentText } from "@openbot/ui/text";
import { createSignal } from "solid-js";

const CONTROLS_KEY = "openbot:selection-speech-controls";

function savedControls(): SelectionSpeechControls | null {
  try {
    const saved = JSON.parse(localStorage.getItem(CONTROLS_KEY) ?? "null");
    if (isDynamicRecord(saved) && isSpeechSpeed(saved.speed) && isSpeechVoice(saved.voice))
      return { speed: saved.speed, voice: saved.voice };
  } catch {}
  return null;
}

const [selectionSpeechControls, setControls] = createSignal(savedControls());

export { selectionSpeechControls };

export function saveSelectionSpeechControls({ speed, voice }: SelectionSpeechControls): void {
  const saved = selectionSpeechControls();
  if (speed === saved?.speed && voice === saved.voice) return;
  setControls({ speed, voice });
  try {
    localStorage.setItem(CONTROLS_KEY, JSON.stringify({ speed, voice }));
  } catch {
    toast.error(currentText().t("settings.voice.saveFailed"));
  }
}
