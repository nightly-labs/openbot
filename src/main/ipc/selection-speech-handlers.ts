import {
  isGlobalShortcutKey,
  isReservedDesktopShortcut,
  isSelectionSpeechId,
  isSpeechLevel,
  isSpeechSpeed,
  isSpeechVoice,
  SELECTION_POPUP_ACTIONS,
  SELECTION_SPEECH_OUTCOMES,
  type SelectionPopupAction,
  type SelectionSpeechLevel,
  type SelectionSpeechPart,
  type SelectionSpeechResult,
  SPEECH_LIMITS,
} from "@openbot/contracts/ipc";
import { isOneOf } from "@openbot/contracts/runtime-values";
import type { IpcMainInvokeEvent } from "electron";
import type { SelectionSpeech } from "../selection-speech";
import { authorizedHandler, type IpcGroupHandlers } from "./define-ipc-group";
import { isObject } from "./validation";

interface SelectionSpeechIpcDependencies {
  selectionSpeech: Pick<
    SelectionSpeech,
    "configure" | "speak" | "finish" | "popupRendererId" | "popupReady" | "popupAction" | "publishLevel"
  >;
  mainRendererIds: () => ReadonlySet<number>;
}

function parsePopupAction(input: unknown): SelectionPopupAction {
  if (isObject(input) && isSelectionSpeechId(input.id) && isOneOf(SELECTION_POPUP_ACTIONS, input.action))
    return { id: input.id, action: input.action };
  throw new Error("Invalid selection popup action.");
}

function parseLevel(input: unknown): SelectionSpeechLevel {
  if (!isObject(input) || !isSelectionSpeechId(input.id) || !isSpeechLevel(input.level))
    throw new Error("Invalid selection speech level.");
  return { id: input.id, level: input.level };
}

function parsePart(input: unknown): SelectionSpeechPart {
  if (
    !isObject(input) ||
    !isSelectionSpeechId(input.id) ||
    typeof input.text !== "string" ||
    input.text.length > SPEECH_LIMITS.maximumTextLength ||
    !input.text.trim()
  )
    throw new Error("Invalid selection speech part.");
  return { id: input.id, text: input.text };
}

function parseResult(input: unknown): SelectionSpeechResult {
  if (!isObject(input) || !isSelectionSpeechId(input.id) || !isOneOf(SELECTION_SPEECH_OUTCOMES, input.outcome))
    throw new Error("Invalid selection speech result.");
  return { id: input.id, outcome: input.outcome };
}

export function selectionSpeechIpcHandlers({
  selectionSpeech,
  mainRendererIds,
}: SelectionSpeechIpcDependencies): Pick<IpcGroupHandlers, "selectionSpeech"> {
  const fromMain = (event: IpcMainInvokeEvent) => {
    if (!event.senderFrame || event.senderFrame !== event.sender.mainFrame || !mainRendererIds().has(event.sender.id))
      throw new Error("Expected the main window.");
  };
  const fromPopup = (event: IpcMainInvokeEvent) => {
    const id = selectionSpeech.popupRendererId;
    if (
      id === undefined ||
      !event.senderFrame ||
      event.senderFrame !== event.sender.mainFrame ||
      event.sender.id !== id
    )
      throw new Error("Expected the selection popup.");
  };
  return {
    selectionSpeech: {
      configure: authorizedHandler(
        fromMain,
        (input) => {
          if (input === null) return null;
          if (
            !isObject(input) ||
            (input.shortcut !== null &&
              (!isGlobalShortcutKey(input.shortcut) ||
                isReservedDesktopShortcut(input.shortcut, process.platform === "darwin")))
          )
            throw new Error("Invalid selection speech shortcut.");
          const { shortcut, controls } = input;
          if (controls === null) return { shortcut, controls };
          if (!isObject(controls) || !isSpeechSpeed(controls.speed) || !isSpeechVoice(controls.voice))
            throw new Error("Invalid selection speech controls.");
          return { shortcut, controls: { speed: controls.speed, voice: controls.voice } };
        },
        (_event, input) => selectionSpeech.configure(input),
      ),
      popupReady: authorizedHandler(
        fromPopup,
        (input) => {
          if (typeof input !== "number" || !Number.isInteger(input) || input < 80 || input > 360)
            throw new Error("Invalid selection popup width.");
          return input;
        },
        (_event, width) => selectionSpeech.popupReady(width),
      ),
      popupAction: authorizedHandler(fromPopup, parsePopupAction, (_event, action) =>
        selectionSpeech.popupAction(action),
      ),
      speak: authorizedHandler(fromMain, parsePart, (_event, part) => selectionSpeech.speak(part)),
      publishLevel: authorizedHandler(fromMain, parseLevel, (_event, level) => selectionSpeech.publishLevel(level)),
      finish: authorizedHandler(fromMain, parseResult, (_event, result) => selectionSpeech.finish(result)),
    },
  };
}
