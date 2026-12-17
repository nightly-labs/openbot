import type { GlobalShortcutKey } from "./ipc-global-shortcut";
import type { SpeechLanguage, SpeechSpeed, SpeechVoice } from "./ipc-voice";

export const SELECTION_SPEECH_LIMIT = 100_000;

export function isSelectionSpeechId(id: unknown): id is number {
  return typeof id === "number" && Number.isSafeInteger(id) && id > 0;
}

export interface SelectionSpeechPart {
  id: number;
  text: string;
}

export interface SelectionSpeechControls {
  speed: SpeechSpeed;
  voice: SpeechVoice;
}

export interface SelectionSpeechConfiguration {
  shortcut: GlobalShortcutKey | null;
  controls: SelectionSpeechControls | null;
}

export interface SelectionSpeechChange extends SelectionSpeechControls {
  id: number;
}

export interface SelectionSpeechRequest extends SelectionSpeechPart, SelectionSpeechControls {
  language: SpeechLanguage;
}

export const SELECTION_SPEECH_OUTCOMES = ["finished", "failed"] as const;

export interface SelectionSpeechResult {
  id: number;
  outcome: (typeof SELECTION_SPEECH_OUTCOMES)[number];
}

export interface SelectionSpeechLevel {
  id: number;
  level: number;
}

export function isSpeechLevel(value: unknown): value is number {
  return typeof value === "number" && value >= 0 && value <= 1;
}

export const SELECTION_POPUP_BUTTON_SIZE = 44;
export const SELECTION_POPUP_WIDTH = SELECTION_POPUP_BUTTON_SIZE * 3;
export const SELECTION_POPUP_GROWTH = {
  width: 360 - SELECTION_POPUP_WIDTH,
  height: 68 - SELECTION_POPUP_BUTTON_SIZE,
} as const;

export interface SelectionPopupState {
  id: number;
  reading: boolean;
  level?: number;
  origin?: { x: number; y: number };
  closing?: true;
}

export const SELECTION_POPUP_ACTIONS = ["read", "stop", "settings", "dismiss"] as const;

export interface SelectionPopupAction {
  id: number;
  action: (typeof SELECTION_POPUP_ACTIONS)[number];
}
