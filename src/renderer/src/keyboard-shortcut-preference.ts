import type { AppTextKey } from "@openbot/i18n";
import {
  type GlobalShortcutCommand,
  parseShortcutOverrides,
  punctuationPosition,
  resolveShortcut,
  type ShortcutChord,
  type ShortcutCommand,
  type ShortcutEnvironment,
  type ShortcutOverrides,
  serializeShortcutOverrides,
  shortcutHotkey,
  shortcutMatches,
  shortcutText,
  withShortcut,
} from "@openbot/ui/features/settings/keyboard-shortcuts";
import { createHotkeys } from "@tanstack/solid-hotkeys";
import { createSignal } from "solid-js";
import { currentDevicePlatform } from "./send-shortcut-preference";

const KEYBOARD_SHORTCUTS_STORAGE_KEY = "openbot:keyboard-shortcuts";

let unsavedOverrides: ShortcutOverrides | undefined;

function readOverrides(): ShortcutOverrides {
  if (unsavedOverrides !== undefined) return unsavedOverrides;
  try {
    return parseShortcutOverrides(window.localStorage.getItem(KEYBOARD_SHORTCUTS_STORAGE_KEY));
  } catch {
    return {};
  }
}

function writeOverrides(overrides: ShortcutOverrides): void {
  try {
    if (Object.keys(overrides).length === 0) window.localStorage.removeItem(KEYBOARD_SHORTCUTS_STORAGE_KEY);
    else window.localStorage.setItem(KEYBOARD_SHORTCUTS_STORAGE_KEY, serializeShortcutOverrides(overrides));
    unsavedOverrides = undefined;
  } catch {
    unsavedOverrides = overrides;
  }
}

const [overrides, setOverridesSignal] = createSignal<ShortcutOverrides>(
  typeof window === "undefined" ? {} : readOverrides(),
);

function readStorageIntoSignal(event: StorageEvent): void {
  if (event.key !== null && event.key !== KEYBOARD_SHORTCUTS_STORAGE_KEY) return;
  setOverridesSignal(readOverrides());
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", readStorageIntoSignal);
  import.meta.hot?.dispose(() => {
    window.removeEventListener("storage", readStorageIntoSignal);
  });
}

export function shortcutEnvironment(): ShortcutEnvironment {
  return {
    platform: currentDevicePlatform(),
    browser: typeof window === "undefined" || !("openbot" in window),
    development: import.meta.env.DEV,
  };
}

export function useShortcutOverrides(): () => ShortcutOverrides {
  return overrides;
}

export function setShortcut(command: ShortcutCommand, key: ShortcutChord | null): void {
  setOverridesSignal((previous) => {
    const next = withShortcut(previous, command, key);
    writeOverrides(next);
    return next;
  });
}

export function resetShortcuts(keep: GlobalShortcutCommand[]): void {
  const next: ShortcutOverrides = {};
  for (const command of keep) {
    const key = overrides()[command];
    if (key) next[command] = key;
  }
  writeOverrides(next);
  setOverridesSignal(next);
}

function currentShortcut(command: ShortcutCommand): ShortcutChord {
  return resolveShortcut(command, overrides(), shortcutEnvironment());
}

export function matchesShortcut(event: KeyboardEvent, command: ShortcutCommand): boolean {
  return shortcutMatches(event, currentShortcut(command));
}

export function insideOverlay(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest("[role=dialog], [role=alertdialog], [role=menu]") !== null;
}

export function createShortcut(
  command: Exclude<ShortcutCommand, GlobalShortcutCommand>,
  action: () => void,
  options: { target?: () => Window | Document | null; enabled?: () => boolean } = {},
): void {
  const callback = (event: KeyboardEvent) => {
    if (event.defaultPrevented || insideOverlay(event.target) || !matchesShortcut(event, command)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) action();
  };
  createHotkeys(
    () => {
      const key = currentShortcut(command);
      return [
        { hotkey: shortcutHotkey(key), callback, options: { scope: "workspace" } },
        { hotkey: punctuationPosition(key), callback },
      ];
    },
    () => ({
      target: options.target ? options.target() : window,
      enabled: options.enabled?.() ?? true,
      ignoreInputs: false,
      preventDefault: false,
      stopPropagation: false,
    }),
  );
}

export function shortcutLabel(command: ShortcutCommand, translate: (key: AppTextKey) => string): string {
  return shortcutText(currentShortcut(command), shortcutEnvironment().platform, translate);
}
