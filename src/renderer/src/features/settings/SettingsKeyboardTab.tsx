import { KeyboardShortcutsSettings } from "@openbot/ui/features/settings/KeyboardShortcutsSettings";
import type { JSX } from "@solidjs/web";
import { setShortcut, shortcutEnvironment, useShortcutOverrides } from "../../keyboard-shortcut-preference";
import { changeScreenShortcut, screenShortcutSettings } from "../screen-ask/screen-ask-preference";

export function SettingsKeyboardTab(): JSX.Element {
  const overrides = useShortcutOverrides();
  const environment = shortcutEnvironment();
  return (
    <KeyboardShortcutsSettings
      environment={environment}
      overrides={overrides()}
      screenAsk={screenShortcutSettings()}
      onChange={(command, key) => {
        if (command === "askScreen") changeScreenShortcut(key);
        else setShortcut(command, key);
      }}
      onResetAll={() => changeScreenShortcut(null, true)}
    />
  );
}
