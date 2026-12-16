import type { ChatVisualKey } from "@openbot/contracts/chat-visual";
import {
  type NumberedShortcut,
  numberedShortcutIndex,
  SHORTCUT_COMMANDS,
} from "@openbot/ui/features/settings/keyboard-shortcuts";
import { matchesShortcut, shortcutEnvironment } from "../../keyboard-shortcut-preference";
import { isOpenSettingsShortcut } from "../settings/settings-shortcut";

const NUMBERED_SHORTCUTS: readonly NumberedShortcut[] = ["switchAgent", "switchServer"];

export function isChatVisualAppShortcut(key: ChatVisualKey): boolean {
  if (isOpenSettingsShortcut(key) || SHORTCUT_COMMANDS.some((command) => matchesShortcut(key, command))) return true;
  return NUMBERED_SHORTCUTS.some((numbered) => numberedShortcutIndex(key, numbered, shortcutEnvironment()) !== null);
}
