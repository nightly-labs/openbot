import { type SelectionSpeechControls, SPEECH_VOICES } from "@openbot/contracts/ipc";
import { toast } from "@openbot/ui";
import { KeyboardShortcutsSettings } from "@openbot/ui/features/settings/KeyboardShortcutsSettings";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createSignal, onSettled } from "solid-js";
import { resetKeyboardShortcuts, screenShortcut, selectionShortcut } from "../../global-shortcut-preference";
import { setShortcut, shortcutEnvironment, useShortcutOverrides } from "../../keyboard-shortcut-preference";
import { saveSelectionSpeechControls, selectionSpeechControls } from "../speech/selection-speech-preference";
import { SpeechSettingsRows } from "./SpeechSettingsRows";
import { voicePort } from "./voice-port";

const VOICES = [...SPEECH_VOICES];

function ReaderSettings(props: { selectMount?: HTMLElement | undefined }) {
  const { t } = useText();
  const [defaults, setDefaults] = createSignal<SelectionSpeechControls | null>(null);
  const controls = () => selectionSpeechControls() ?? defaults();
  const change = (patch: Partial<SelectionSpeechControls>) => {
    const current = controls();
    if (current) saveSelectionSpeechControls({ ...current, ...patch });
  };

  onSettled(() => {
    if (selectionSpeechControls()) return;
    let open = true;
    void voicePort()
      .voice.getSpeechSettings()
      .then(
        ({ speed, voice }) => {
          if (open) setDefaults({ speed, voice });
        },
        () => {
          if (open) toast.error(t("settings.voice.loadFailed"));
        },
      );
    return () => {
      open = false;
    };
  });

  return (
    <SpeechSettingsRows
      voice={controls()?.voice ?? null}
      voices={VOICES}
      speed={controls()?.speed ?? 1}
      disabled={!controls()}
      selectMount={props.selectMount}
      onVoice={(voice) => change({ voice })}
      onSpeed={(speed) => change({ speed })}
    />
  );
}

export function SettingsKeyboardTab(props: { selectMount?: HTMLElement | undefined }): JSX.Element {
  const overrides = useShortcutOverrides();
  const environment = shortcutEnvironment();
  return (
    <KeyboardShortcutsSettings
      environment={environment}
      overrides={overrides()}
      screenAsk={screenShortcut.settings()}
      readSelection={selectionShortcut.settings()}
      readSelectionControls={<ReaderSettings selectMount={props.selectMount} />}
      onChange={(command, key) => {
        if (command === "askScreen") screenShortcut.change(key);
        else if (command === "readSelection") selectionShortcut.change(key);
        else setShortcut(command, key);
      }}
      onResetAll={resetKeyboardShortcuts}
    />
  );
}
