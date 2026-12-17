import { isBoolean, isDynamicRecord } from "./runtime-values";

export const GLOBAL_SHORTCUT_STATUS = ["on", "off", "taken", "unavailable"] as const;
export type GlobalShortcutStatus = (typeof GLOBAL_SHORTCUT_STATUS)[number];

export interface GlobalShortcutKey {
  readonly code: string;
  readonly ctrl: boolean;
  readonly alt: boolean;
  readonly shift: boolean;
  readonly meta: boolean;
}

const GLOBAL_KEYS = new Map([
  ["Space", "Space"],
  ["Escape", "Escape"],
  ["Tab", "Tab"],
  ["ArrowUp", "Up"],
  ["ArrowDown", "Down"],
  ["ArrowLeft", "Left"],
  ["ArrowRight", "Right"],
  ["BracketLeft", "["],
  ["BracketRight", "]"],
  ["Backslash", "\\"],
  ["Backquote", "`"],
  ["Comma", ","],
  ["Period", "."],
  ["Semicolon", ";"],
  ["Quote", "'"],
  ["Slash", "/"],
  ["Minus", "-"],
  ["Equal", "="],
]);

export function globalShortcutKeyName(code: string): string | undefined {
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  if (/^F(?:[1-9]|1\d|2[0-4])$/.test(code)) return code;
  return GLOBAL_KEYS.get(code);
}

export function isGlobalShortcutKey(value: unknown): value is GlobalShortcutKey {
  return (
    isDynamicRecord(value) &&
    isBoolean(value.ctrl) &&
    isBoolean(value.alt) &&
    isBoolean(value.shift) &&
    isBoolean(value.meta) &&
    typeof value.code === "string" &&
    globalShortcutKeyName(value.code) !== undefined &&
    (value.ctrl || value.alt || value.meta || value.code.startsWith("F"))
  );
}

const PRIMARY_RESERVED_CODES = new Set([
  "KeyA",
  "KeyC",
  "KeyG",
  "KeyH",
  "KeyL",
  "KeyM",
  "KeyQ",
  "KeyR",
  "KeyT",
  "KeyV",
  "KeyW",
  "KeyX",
  "KeyZ",
  "Comma",
  "Period",
  "Equal",
  "Minus",
  "Digit0",
  "Digit1",
  "Digit2",
  "Digit3",
  "Digit4",
  "Digit5",
  "Digit6",
  "Digit7",
  "Digit8",
  "Digit9",
]);

export function isReservedDesktopShortcut(key: GlobalShortcutKey, mac: boolean): boolean {
  const primaryOnly = (mac ? key.meta && !key.ctrl : key.ctrl && !key.meta) && !key.alt;
  if (!primaryOnly) return false;
  if (!key.shift) return PRIMARY_RESERVED_CODES.has(key.code);
  return key.code === "KeyZ" || key.code === "KeyG";
}
