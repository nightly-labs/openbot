import {
  type NumberedShortcut,
  numberedShortcutIndex,
  SHORTCUT_COMMANDS,
} from "@openbot/ui/features/settings/keyboard-shortcuts";
import { matchesShortcut, shortcutEnvironment } from "../../keyboard-shortcut-preference";
import { isOpenSettingsShortcut } from "../settings/settings-shortcut";

const NUMBERED_SHORTCUTS: readonly NumberedShortcut[] = ["switchAgent", "switchServer"];

export function isChatVisualAppShortcut(event: KeyboardEvent): boolean {
  if (isOpenSettingsShortcut(event) || SHORTCUT_COMMANDS.some((command) => matchesShortcut(event, command)))
    return true;
  const environment = shortcutEnvironment();
  return (
    !environment.browser &&
    NUMBERED_SHORTCUTS.some((numbered) => numberedShortcutIndex(event, numbered, environment) !== null)
  );
}
