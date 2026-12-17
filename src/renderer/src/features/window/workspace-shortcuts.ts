import {
  fixedShortcutChords,
  type NumberedShortcut,
  SHORTCUT_COMMANDS,
} from "@openbot/ui/features/settings/keyboard-shortcuts";
import { createHotkeys, normalizeHotkey } from "@tanstack/solid-hotkeys";
import {
  createShortcut,
  insideOverlay,
  matchesShortcut,
  shortcutEnvironment,
} from "../../keyboard-shortcut-preference";

interface WorkspaceShortcutActions {
  canCreateAgent: () => boolean;
  newAgent: () => void;
  toggleSidebar: () => void;
  showShortcuts: () => void;
}

export function useWorkspaceShortcuts(actions: WorkspaceShortcutActions): void {
  createShortcut("newAgent", actions.newAgent, { enabled: actions.canCreateAgent });
  createShortcut("toggleSidebar", actions.toggleSidebar);
  createShortcut("showShortcuts", actions.showShortcuts);
}

export function createNumberedShortcuts(numbered: NumberedShortcut, select: (index: number) => boolean): void {
  const environment = shortcutEnvironment();
  const [first] = fixedShortcutChords(numbered, environment);
  if (!first || environment.browser) return;
  createHotkeys(
    Array.from({ length: 9 }, (_, index) => ({
      hotkey: {
        default: normalizeHotkey({ ...first, code: `Digit${index + 1}` }),
        alternates: [normalizeHotkey({ ...first, code: `Numpad${index + 1}` })],
      },
      callback: (event) => {
        if (event.defaultPrevented || event.repeat || insideOverlay(event.target)) return;
        if (numbered === "switchServer" && SHORTCUT_COMMANDS.some((command) => matchesShortcut(event, command))) return;
        if (!select(index)) return;
        event.preventDefault();
        event.stopImmediatePropagation();
      },
    })),
    { target: window, preventDefault: false, stopPropagation: false },
  );
}
