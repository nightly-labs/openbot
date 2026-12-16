import { shortcutKey } from "@openbot/contracts/shortcut-key";

interface SettingsShortcutKey {
  readonly key: string;
  readonly metaKey: boolean;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly shiftKey: boolean;
}

export function isOpenSettingsShortcut(event: SettingsShortcutKey): boolean {
  return shortcutKey(event) === "," && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey;
}
