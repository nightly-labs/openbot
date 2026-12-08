import { Typography } from "heroui-native";
import { useEffect, useState } from "react";
import { useUniwind } from "uniwind";
import { dictationLanguageOptions } from "@/features/chat/model/voice-dictation";
import { SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { SettingsPicker } from "@/features/settings/components/settings-controls";
import {
  AUTOMATIC_DICTATION_LANGUAGE,
  saveDictationLanguage,
  useDictationLanguage,
} from "@/features/settings/model/dictation-language";
import { SaveError } from "@/shared/components/save-error";
import { haptics } from "@/shared/lib/haptics";
import { isIOS } from "@/shared/lib/platform";
import { recognitionLocales, speechRecognition } from "@/shared/lib/speech-recognition";
import { useText } from "@/shared/lib/text";
import { type RecognitionEngine, saveVoiceSettings, useVoiceSettings } from "../model/voice-settings";

const FINDS_LANGUAGE_ITSELF: readonly RecognitionEngine[] = [
  "parakeet",
  "parakeet-ultra",
  "qwen3-asr",
  "whisper-turbo",
  "sense-voice",
];

export function findsLanguageItself(recognition: RecognitionEngine): boolean {
  return FINDS_LANGUAGE_ITSELF.includes(recognition);
}

async function dictateWithPhoneRecognizer(language: string): Promise<void> {
  await saveDictationLanguage(language);
  await saveVoiceSettings({ recognition: "system" });
}

export function DictationLanguageSection() {
  const { theme } = useUniwind();
  const dark = theme === "dark";
  const { t } = useText();
  const language = useDictationLanguage();
  const recognition = useVoiceSettings((state) => state.recognition);
  const voiceReady = useVoiceSettings((state) => state.ready);
  const [supported, setSupported] = useState<string[]>([]);
  const [error, setError] = useState<{ text: string; cause: unknown } | null>(null);
  useEffect(() => {
    const module = speechRecognition;
    if (!module) return;
    let active = true;
    void recognitionLocales(module)
      .then(({ locales }) => {
        if (active) setSupported(locales);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  if (!speechRecognition) return null;
  const modelFindsLanguage = findsLanguageItself(recognition);
  const shown = modelFindsLanguage ? AUTOMATIC_DICTATION_LANGUAGE : language.value;
  const automatic = shown === AUTOMATIC_DICTATION_LANGUAGE;
  const options = dictationLanguageOptions(supported, automatic ? null : shown, t);
  const modelFooter = isIOS ? "mobile.settings.dictation.modelFooter" : "mobile.settings.dictation.modelFooterAndroid";
  return (
    <>
      <SettingsSection
        title={modelFindsLanguage ? undefined : t("mobile.settings.voice.recognition.system")}
        footer={modelFindsLanguage ? t(modelFooter) : t("mobile.settings.dictation.footer")}
      >
        <SettingsRow
          trailing={
            <SettingsPicker
              value={shown}
              options={[
                { value: AUTOMATIC_DICTATION_LANGUAGE, label: t("mobile.settings.dictation.automatic") },
                ...options.map((option) => ({ value: option.value, label: option.label })),
              ]}
              enabled={language.ready && !language.saving && voiceReady}
              dark={dark}
              label={t("mobile.settings.dictation.language")}
              onChange={(next) => {
                if (next === shown) return;
                setError(null);
                void haptics.selection();
                const save = modelFindsLanguage ? dictateWithPhoneRecognizer(next) : saveDictationLanguage(next);
                void save.catch((cause: unknown) => {
                  setError({ text: t("mobile.settings.saveFailed"), cause });
                  void haptics.notification("error");
                });
              }}
            />
          }
        >
          <Typography.Paragraph>{t("mobile.settings.dictation.language")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      <SaveError error={error?.text ?? null} cause={error?.cause} className="px-4" />
    </>
  );
}
