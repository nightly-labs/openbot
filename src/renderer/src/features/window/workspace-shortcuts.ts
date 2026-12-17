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

interface NeighborAgents {
  order: () => readonly string[];
  activeId: () => string;
  open: (agentId: string) => void;
  enabled?: () => boolean;
}

export function createNeighborAgentShortcuts(agents: NeighborAgents): void {
  const openNeighbor = (offset: 1 | -1) => {
    const order = agents.order();
    const index = order.indexOf(agents.activeId());
    const next = index === -1 ? (offset === 1 ? 0 : order.length - 1) : (index + offset + order.length) % order.length;
    const agentId = order[next];
    if (agentId !== undefined && next !== index) agents.open(agentId);
  };
  const options = agents.enabled ? { enabled: agents.enabled } : {};
  createShortcut("previousAgent", () => openNeighbor(-1), options);
  createShortcut("nextAgent", () => openNeighbor(1), options);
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
