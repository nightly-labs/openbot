import { createHotkey, matchesKeyboardEvent } from "@tanstack/solid-hotkeys";
import { insideOverlay } from "../../keyboard-shortcut-preference";

const SETTINGS_KEYS = ["Control+,", "Meta+,", "Control+Meta+,"] as const;

export function isOpenSettingsShortcut(event: KeyboardEvent): boolean {
  return SETTINGS_KEYS.some((key) => matchesKeyboardEvent(event, key));
}

export function createSettingsShortcut(open: (trigger: HTMLElement | null) => void): void {
  const [key, ...alternates] = SETTINGS_KEYS;
  createHotkey(
    { default: key, alternates },
    (event) => {
      if (event.defaultPrevented || insideOverlay(event.target)) return;
      event.preventDefault();
      if (!event.repeat) open(event.target instanceof HTMLElement ? event.target : null);
    },
    { target: window, preventDefault: false, stopPropagation: false },
  );
}
