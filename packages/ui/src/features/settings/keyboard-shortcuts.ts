import { isGlobalShortcutKey, isReservedDesktopShortcut } from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import { type HotkeyChord, matchesKeyboardEvent, normalizeHotkey, PUNCTUATION_CODE_MAP } from "@tanstack/hotkeys";
import {
  isTalkKeyCode,
  sameTalkKey,
  type TalkKey,
  type TalkKeyPlatform,
  type TalkKeySymbol,
  talkKeyOfEvent,
  talkKeyParts,
} from "../conversation/talk-key";

export const SHORTCUT_COMMANDS = [
  "newThread",
  "previousThread",
  "nextThread",
  "previousAgent",
  "nextAgent",
  "newAgent",
  "globalSearch",
  "searchChat",
  "focusComposer",
  "toggleDictation",
  "back",
  "forward",
  "toggleSidebar",
  "showShortcuts",
] as const;

const GLOBAL_SHORTCUT_COMMANDS = ["askScreen", "readSelection"] as const;
export type GlobalShortcutCommand = (typeof GLOBAL_SHORTCUT_COMMANDS)[number];
export const ALL_SHORTCUT_COMMANDS = [...GLOBAL_SHORTCUT_COMMANDS, ...SHORTCUT_COMMANDS] as const;
export type ShortcutCommand = (typeof ALL_SHORTCUT_COMMANDS)[number];

export function globalShortcutCommand(command: ShortcutCommand): command is GlobalShortcutCommand {
  return command === "askScreen" || command === "readSelection";
}

export interface ShortcutChord extends TalkKey {
  readonly code: string;
}

export type ShortcutOverrides = Partial<Record<ShortcutCommand, ShortcutChord>>;

export interface ShortcutEnvironment {
  readonly platform: TalkKeyPlatform;
  readonly browser: boolean;
  readonly development?: boolean;
}

type ShortcutModifiers = Partial<Pick<TalkKey, "ctrl" | "alt" | "shift" | "meta">> & { readonly primary?: true };

interface ShortcutDefaults {
  readonly mac: ShortcutChord;
  readonly other: ShortcutChord;
}

function chord(code: string, modifiers: ShortcutModifiers, mac: boolean): ShortcutChord {
  return {
    ctrl: modifiers.ctrl === true || (modifiers.primary === true && !mac),
    alt: modifiers.alt === true,
    shift: modifiers.shift === true,
    meta: modifiers.meta === true || (modifiers.primary === true && mac),
    code,
  };
}

function both(code: string, modifiers: ShortcutModifiers): { mac: ShortcutChord; other: ShortcutChord } {
  return { mac: chord(code, modifiers, true), other: chord(code, modifiers, false) };
}

const DEFAULTS: Record<ShortcutCommand, ShortcutDefaults> = {
  askScreen: {
    mac: chord("Space", { alt: true }, true),
    other: chord("KeyQ", { alt: true }, false),
  },
  readSelection: both("KeyR", { alt: true, shift: true }),
  newThread: both("KeyO", { primary: true, shift: true }),
  previousThread: both("ArrowUp", { alt: true, shift: true }),
  nextThread: both("ArrowDown", { alt: true, shift: true }),
  previousAgent: both("ArrowUp", { primary: true, alt: true }),
  nextAgent: both("ArrowDown", { primary: true, alt: true }),
  newAgent: both("KeyE", { primary: true, shift: true }),
  globalSearch: both("KeyK", { primary: true }),
  searchChat: both("KeyF", { primary: true }),
  focusComposer: both("Escape", { shift: true }),
  toggleDictation: both("KeyD", { primary: true, shift: true }),
  back: { mac: chord("BracketLeft", { meta: true }, true), other: chord("ArrowLeft", { alt: true }, false) },
  forward: { mac: chord("BracketRight", { meta: true }, true), other: chord("ArrowRight", { alt: true }, false) },
  toggleSidebar: both("KeyB", { primary: true }),
  showShortcuts: both("Slash", { primary: true }),
};

export const SHORTCUT_TITLES: Record<ShortcutCommand, AppTextKey> = {
  askScreen: "agent.screenAsk.title",
  readSelection: "settings.shortcuts.command.readSelection",
  newThread: "settings.shortcuts.command.newThread",
  previousThread: "settings.shortcuts.command.previousThread",
  nextThread: "settings.shortcuts.command.nextThread",
  previousAgent: "settings.shortcuts.command.previousAgent",
  nextAgent: "settings.shortcuts.command.nextAgent",
  newAgent: "settings.shortcuts.command.newAgent",
  globalSearch: "settings.shortcuts.command.globalSearch",
  searchChat: "settings.shortcuts.command.searchChat",
  focusComposer: "settings.shortcuts.command.focusComposer",
  toggleDictation: "settings.shortcuts.command.toggleDictation",
  back: "settings.shortcuts.command.back",
  forward: "settings.shortcuts.command.forward",
  toggleSidebar: "settings.shortcuts.command.toggleSidebar",
  showShortcuts: "settings.shortcuts.command.showShortcuts",
};

export type FixedShortcut = "openSettings" | "stopAllAgents" | "switchAgent" | "switchServer" | "zoom";

export type NumberedShortcut = Extract<FixedShortcut, "switchAgent" | "switchServer">;

export const FIXED_SHORTCUT_TITLES: Record<FixedShortcut, AppTextKey> = {
  openSettings: "settings.shortcuts.command.openSettings",
  stopAllAgents: "settings.shortcuts.command.stopAllAgents",
  switchAgent: "settings.shortcuts.command.switchAgent",
  switchServer: "settings.shortcuts.command.switchServer",
  zoom: "settings.shortcuts.command.zoom",
};

export function fixedShortcuts(environment: ShortcutEnvironment): readonly FixedShortcut[] {
  return environment.browser
    ? ["openSettings"]
    : ["openSettings", "stopAllAgents", "switchAgent", "switchServer", "zoom"];
}

export function fixedShortcutChords(fixed: FixedShortcut, environment: ShortcutEnvironment): readonly ShortcutChord[] {
  const mac = environment.platform === "darwin";
  const primary = (code: string) => chord(code, { primary: true }, mac);
  if (fixed === "openSettings") return [primary("Comma")];
  if (fixed === "stopAllAgents") return [primary("Period")];
  if (fixed === "switchAgent") return [primary("Digit1"), primary("Digit9")];
  if (fixed === "switchServer") return [serverChord("Digit1", mac), serverChord("Digit9", mac)];
  return [primary("Equal"), primary("Minus"), primary("Digit0")];
}

function serverChord(code: string, mac: boolean): ShortcutChord {
  return chord(code, mac ? { meta: true, ctrl: true } : { ctrl: true, shift: true }, mac);
}

const NUMBERED_CODE = /^(?:Digit|Numpad)([1-9])$/;

function numberedIndex(
  key: ShortcutChord,
  numbered: NumberedShortcut,
  environment: ShortcutEnvironment,
): number | null {
  const digit = NUMBERED_CODE.exec(key.code)?.[1];
  const [first] = fixedShortcutChords(numbered, environment);
  if (!digit || !first || !sameModifiers(key, first)) return null;
  return Number(digit) - 1;
}

function sameModifiers(key: ShortcutChord, other: ShortcutChord): boolean {
  return key.ctrl === other.ctrl && key.alt === other.alt && key.shift === other.shift && key.meta === other.meta;
}

export function numberedShortcutIndex(
  event: Pick<KeyboardEvent, "code" | "ctrlKey" | "altKey" | "shiftKey" | "metaKey">,
  numbered: NumberedShortcut,
  environment: ShortcutEnvironment,
): number | null {
  const pressed = {
    ctrl: event.ctrlKey,
    alt: event.altKey,
    shift: event.shiftKey,
    meta: event.metaKey,
    code: event.code,
  };
  return numberedIndex(pressed, numbered, environment);
}

export function defaultShortcut(command: ShortcutCommand, environment: ShortcutEnvironment): ShortcutChord {
  const defaults = DEFAULTS[command];
  const shortcut = environment.platform === "darwin" ? defaults.mac : defaults.other;
  if (command === "askScreen" && environment.development && !environment.browser) return { ...shortcut, shift: true };
  return shortcut;
}

export function resolveShortcut(
  command: ShortcutCommand,
  overrides: ShortcutOverrides,
  environment: ShortcutEnvironment,
): ShortcutChord {
  return overrides[command] ?? defaultShortcut(command, environment);
}

const NAVIGATION_CODES = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Tab", "Escape"]);

export function isShortcutCode(code: string): boolean {
  return (isTalkKeyCode(code) && code !== "Space" && code !== "Enter") || NAVIGATION_CODES.has(code);
}

function isFunctionKey(code: string): boolean {
  return /^F\d+$/.test(code);
}

export function isValidShortcut(key: TalkKey): key is ShortcutChord {
  if (key.code === null || !isShortcutCode(key.code)) return false;
  return key.ctrl || key.alt || key.meta || isFunctionKey(key.code) || (key.shift && key.code === "Escape");
}

function validForCommand(command: ShortcutCommand, key: TalkKey): key is ShortcutChord {
  return globalShortcutCommand(command) ? isGlobalShortcutKey(key) : isValidShortcut(key);
}

const BROWSER_PRIMARY_RESERVED_CODES = new Set(["KeyN", "KeyT"]);

function isBrowserReserved(key: ShortcutChord, primaryOnly: boolean): boolean {
  if (key.code === "Tab") return key.ctrl && !key.alt && !key.meta;
  return primaryOnly && BROWSER_PRIMARY_RESERVED_CODES.has(key.code);
}

export function isReservedShortcut(key: ShortcutChord, environment: ShortcutEnvironment): boolean {
  const mac = environment.platform === "darwin";
  const primaryOnly = (mac ? key.meta && !key.ctrl : key.ctrl && !key.meta) && !key.alt;
  if (environment.browser && isBrowserReserved(key, primaryOnly)) return true;
  return isReservedDesktopShortcut(key, mac);
}

export const sameShortcut = sameTalkKey;

export function withShortcut(
  overrides: ShortcutOverrides,
  command: ShortcutCommand,
  key: ShortcutChord | null,
): ShortcutOverrides {
  const next: ShortcutOverrides = {};
  for (const name of ALL_SHORTCUT_COMMANDS) {
    const value = name === command ? key : overrides[name];
    if (value) next[name] = value;
  }
  return next;
}

export type ShortcutRefusal =
  | { readonly kind: "invalid" }
  | { readonly kind: "reserved" }
  | { readonly kind: "taken"; readonly command: ShortcutCommand };

export function defaultShortcutConflict(
  command: ShortcutCommand,
  overrides: ShortcutOverrides,
  environment: ShortcutEnvironment,
  enabled: Partial<Record<GlobalShortcutCommand, boolean>>,
) {
  if (overrides[command] || globalShortcutCommand(command)) return null;
  const refusal = shortcutRefusal(command, defaultShortcut(command, environment), overrides, environment, enabled);
  return refusal?.kind === "taken" ? refusal : null;
}

export function shortcutRefusal(
  command: ShortcutCommand,
  key: TalkKey,
  overrides: ShortcutOverrides,
  environment: ShortcutEnvironment,
  enabled: Partial<Record<GlobalShortcutCommand, boolean>> = {},
  recording?: KeyboardEvent,
): ShortcutRefusal | null {
  if (!validForCommand(command, key)) return { kind: "invalid" };
  if (isReservedShortcut(key, environment)) return { kind: "reserved" };
  const matches = (other: ShortcutCommand) => {
    if (other === command || (globalShortcutCommand(other) && !enabled[other])) return false;
    const binding = resolveShortcut(other, overrides, environment);
    if (sameShortcut(binding, key)) return true;
    if (!recording || globalShortcutCommand(command) || globalShortcutCommand(other)) return false;
    return shortcutKeyMatches(recording, binding);
  };
  const savedOwner = ALL_SHORTCUT_COMMANDS.find((other) => overrides[other] && matches(other));
  if (savedOwner) return { kind: "taken", command: savedOwner };
  const saved = overrides[command];
  const owner = saved && sameShortcut(saved, key) ? undefined : ALL_SHORTCUT_COMMANDS.find(matches);
  if (owner) return { kind: "taken", command: owner };
  if (recording && !environment.browser && numberedIndex(key, "switchServer", environment) !== null)
    return { kind: "reserved" };
  return null;
}

function editableTarget(target: EventTarget | null | undefined): boolean {
  if (typeof HTMLElement === "undefined" || !(target instanceof HTMLElement)) return false;
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
}

const CHARACTER_CODES = new Map(Object.entries(PUNCTUATION_CODE_MAP).map(([code, key]) => [key, code]));

export function shortcutHotkey({ code, ...modifiers }: ShortcutChord): HotkeyChord {
  if (code === "IntlBackslash") return normalizeHotkey({ code, ...modifiers });
  const symbol = PUNCTUATION_CODE_MAP[code];
  const key = typeof symbol === "string" ? symbol : code.replace(/^(?:Key|Digit)/, "");
  return normalizeHotkey({ key, ...modifiers });
}

export function punctuationPosition(key: ShortcutChord): HotkeyChord | undefined {
  return Object.hasOwn(PUNCTUATION_CODE_MAP, key.code) ? normalizeHotkey(key) : undefined;
}

function shortcutCodeOfEvent({ key = "", code }: KeyboardEvent): string {
  if (/^[a-z]$/i.test(key)) return `Key${key.toUpperCase()}`;
  if (/^[0-9]$/.test(key)) return `Digit${key}`;
  return CHARACTER_CODES.get(key) ?? (code || key);
}

function shortcutKeyMatches(event: KeyboardEvent, key: ShortcutChord): boolean {
  if (matchesKeyboardEvent(event, shortcutHotkey(key))) return true;
  if (!/^[!-~]$/.test(event.key) || shortcutCodeOfEvent(event) !== key.code) return false;
  const position = punctuationPosition(key);
  return position !== undefined && matchesKeyboardEvent(event, position);
}

export function recordedShortcut(command: ShortcutCommand, event: KeyboardEvent): ShortcutChord | null {
  const key = { ...talkKeyOfEvent(event), code: shortcutCodeOfEvent(event) };
  if (globalShortcutCommand(command) || !isShortcutCode(key.code)) return key;
  if (key.shift && CHARACTER_CODES.has(event.key)) {
    const symbol = { ...key, shift: false };
    if (matchesKeyboardEvent(event, shortcutHotkey(symbol))) return symbol;
  }
  return shortcutKeyMatches(event, key) ? key : null;
}

export function shortcutMatches(event: KeyboardEvent, key: ShortcutChord): boolean {
  const movesCaret = !key.ctrl && !key.meta && !key.shift && key.code.startsWith("Arrow");
  return !(movesCaret && editableTarget(event.target)) && shortcutKeyMatches(event, key);
}

export function parseShortcutOverrides(value: string | null): ShortcutOverrides {
  if (!value) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return {};
  }
  if (typeof parsed !== "object" || parsed === null) return {};
  const overrides: ShortcutOverrides = {};
  for (const [name, entry] of Object.entries(parsed)) {
    const command = ALL_SHORTCUT_COMMANDS.find((candidate) => candidate === name);
    const key = command ? parseShortcutChord(command, entry) : null;
    if (command && key) overrides[command] = key;
  }
  return overrides;
}

function parseShortcutChord(command: ShortcutCommand, value: unknown): ShortcutChord | null {
  if (typeof value !== "object" || value === null || !("code" in value)) return null;
  const code = value.code;
  if (typeof code !== "string") return null;
  const key: TalkKey = {
    ctrl: "ctrl" in value && value.ctrl === true,
    alt: "alt" in value && value.alt === true,
    shift: "shift" in value && value.shift === true,
    meta: "meta" in value && value.meta === true,
    code,
  };
  return validForCommand(command, key) ? key : null;
}

export function serializeShortcutOverrides(overrides: ShortcutOverrides): string {
  const entries = ALL_SHORTCUT_COMMANDS.flatMap((command) => {
    const key = overrides[command];
    return key ? [[command, { ctrl: key.ctrl, alt: key.alt, shift: key.shift, meta: key.meta, code: key.code }]] : [];
  });
  return JSON.stringify(Object.fromEntries(entries));
}

const SYMBOL_TEXT: Record<TalkKeySymbol, string> = { ctrl: "⌃", alt: "⌥", shift: "⇧", meta: "⌘", enter: "↩" };

export function shortcutText(
  key: ShortcutChord,
  platform: TalkKeyPlatform,
  translate: (key: AppTextKey) => string,
): string {
  const parts = talkKeyParts({ key, platform }).map((part) => {
    if ("symbol" in part) return SYMBOL_TEXT[part.symbol];
    if ("text" in part) return translate(part.text);
    return part.cap;
  });
  return parts.join(platform === "darwin" ? "" : "+");
}
