import { isSpeechVoice, SPEECH_SPEEDS, type SpeechSpeed } from "@openbot/contracts/ipc";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { ChoiceSegments } from "./VoiceModelPicker";

interface SpeechSettingsRowsProps<Voice extends string> {
  voices: Voice[];
  voice: Voice | null;
  speed: SpeechSpeed;
  disabled?: boolean;
  hideVoice?: boolean;
  selectMount?: HTMLElement | undefined;
  onVoice: (voice: Voice) => void;
  onSpeed: (speed: SpeechSpeed) => void;
  children?: JSX.Element;
}

export function SpeechSettingsRows<Voice extends string>(props: SpeechSettingsRowsProps<Voice>) {
  const { t, format } = useText();
  const voiceName = (voice: string) =>
    isSpeechVoice(voice)
      ? t(voice.startsWith("F") ? "settings.voice.speech.voice.female" : "settings.voice.speech.voice.male", {
          number: voice.slice(1),
        })
      : voice.charAt(0).toUpperCase() + voice.slice(1);
  return (
    <>
      <Show when={!props.hideVoice}>
        <Item data-settings-row="settings.voice.speech.voice.title" class="settings-modal-row settings-speech-row">
          <ItemContent>
            <ItemTitle>{t("settings.voice.speech.voice.title")}</ItemTitle>
          </ItemContent>
          <ItemActions>
            {props.children}
            <Select<Voice>
              class="settings-modal-select"
              options={props.voices}
              value={props.voice}
              onChange={(voice) => {
                if (voice && voice !== props.voice) props.onVoice(voice);
              }}
              disabled={props.disabled ?? false}
              placement="bottom-end"
              itemComponent={(selectProps) => (
                <SelectItem item={selectProps.item}>{voiceName(selectProps.item.rawValue)}</SelectItem>
              )}
            >
              <SelectTrigger size="sm" aria-label={t("settings.voice.speech.voice.title")}>
                <SelectValue<Voice>>
                  {(state) => {
                    const voice = state.selectedOption();
                    return voice && voiceName(voice);
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent mount={props.selectMount} />
            </Select>
          </ItemActions>
        </Item>
      </Show>
      <Item data-settings-row="settings.voice.speech.speed.title" class="settings-modal-row settings-speech-row">
        <ItemContent>
          <ItemTitle>{t("settings.voice.speech.speed.title")}</ItemTitle>
        </ItemContent>
        <ItemActions>
          <ChoiceSegments
            label={t("settings.voice.speech.speed.title")}
            value={props.speed}
            disabled={props.disabled ?? false}
            options={SPEECH_SPEEDS.map((speed) => ({
              value: speed,
              label: t("chat.voice.speedValue", { speed: format.number(speed) }),
            }))}
            onChange={(speed) => props.onSpeed(speed)}
          />
        </ItemActions>
      </Item>
    </>
  );
}
