import {
  GLOBAL_SHORTCUT_STATUS,
  type GlobalShortcutStatus,
  isSelectionSpeechId,
  isSpeechLanguage,
  isSpeechLevel,
  isSpeechSpeed,
  isSpeechVoice,
  SELECTION_POPUP_GROWTH,
  SELECTION_SPEECH_LIMIT,
  type SelectionPopupState,
  type SelectionSpeechChange,
  type SelectionSpeechControls,
  type SelectionSpeechRequest,
} from "@openbot/contracts/ipc";
import { isDynamicRecord, isOneOf } from "@openbot/contracts/runtime-values";

export function decodeGlobalShortcutStatus(value: unknown): GlobalShortcutStatus {
  if (isOneOf(GLOBAL_SHORTCUT_STATUS, value)) return value;
  throw new Error("Invalid global shortcut status.");
}

function controls(value: unknown): SelectionSpeechControls {
  if (!isDynamicRecord(value) || !isSpeechSpeed(value.speed) || !isSpeechVoice(value.voice))
    throw new Error("Invalid selection speech controls.");
  return { speed: value.speed, voice: value.voice };
}

export function decodeSelectionChange(value: unknown): SelectionSpeechChange {
  if (!isDynamicRecord(value) || !isSelectionSpeechId(value.id)) throw new Error("Invalid selection speech change.");
  return { id: value.id, ...controls(value) };
}

function popupOffset(value: unknown, maximum: number): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > maximum)
    throw new Error("Invalid selection popup offset.");
  return value;
}

export function decodeSelectionPopup(value: unknown): SelectionPopupState {
  if (!isDynamicRecord(value) || !isSelectionSpeechId(value.id) || typeof value.reading !== "boolean")
    throw new Error("Invalid selection popup state.");
  const state = { id: value.id, reading: value.reading };
  if (value.closing !== undefined) {
    if (!value.reading || value.closing !== true || value.origin !== undefined || value.level !== undefined)
      throw new Error("Invalid selection popup close.");
    return { ...state, closing: true };
  }
  if (value.origin !== undefined) {
    if (!value.reading || value.level !== undefined || !isDynamicRecord(value.origin))
      throw new Error("Invalid selection popup origin.");
    const x = popupOffset(value.origin.x, SELECTION_POPUP_GROWTH.width);
    const y = popupOffset(value.origin.y, SELECTION_POPUP_GROWTH.height);
    return { ...state, origin: { x, y } };
  }
  if (value.level === undefined) return state;
  if (!value.reading || !isSpeechLevel(value.level)) throw new Error("Invalid speech level.");
  return { ...state, level: value.level };
}

export function decodeSelectionMeterActive(value: unknown): boolean {
  if (typeof value !== "boolean") throw new Error("Invalid selection meter state.");
  return value;
}

export function decodeSelectionSpeech(value: unknown): SelectionSpeechRequest | null {
  if (value === null) return null;
  if (
    !isDynamicRecord(value) ||
    !isSelectionSpeechId(value.id) ||
    !isSpeechLanguage(value.language) ||
    typeof value.text !== "string" ||
    value.text.length > SELECTION_SPEECH_LIMIT ||
    !value.text.trim()
  )
    throw new Error("Invalid selection speech request.");
  return { id: value.id, text: value.text, language: value.language, ...controls(value) };
}
