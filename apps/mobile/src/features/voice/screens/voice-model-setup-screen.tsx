import { router, Stack, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useState } from "react";
import { takesDictationLanguage, useActiveRecognition } from "@/features/chat/components/use-voice-dictation";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { SaveError } from "@/shared/components/save-error";
import { haptics } from "@/shared/lib/haptics";
import { speechRecognition } from "@/shared/lib/speech-recognition";
import { useText } from "@/shared/lib/text";
import { DictationLanguageSection } from "../components/dictation-language-section";
import { useVoicePreview } from "../components/use-voice-preview";
import { useSupertonicModel } from "../model/supertonic-model";
import { voiceModel } from "../model/voice-models";
import { saveVoiceSettings, useVoiceSettings } from "../model/voice-settings";
import { ListenRow, supertonicVoiceLabel } from "./voice-settings-screen";

function SupertonicSetup() {
  const { t } = useText();
  const preview = useVoicePreview();
  const modelReady = useSupertonicModel((state) => state.phase === "ready");
  const voice = useVoiceSettings((state) => state.supertonicVoice);
  return (
    <>
      <Stack.Screen options={{ title: t("mobile.settings.voice.supertonic.title") }} />
      <SettingsSection>
        <SettingsRow
          supportingText={supertonicVoiceLabel(voice, t)}
          onPress={() => router.push({ pathname: "/settings/voice-choice", params: { engine: "supertonic" } })}
        >
          <Typography.Paragraph>{t("mobile.settings.voice.voice")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      <SettingsSection>
        <ListenRow
          enabled={modelReady}
          playing={preview.playing === "settings"}
          onPress={() => preview.toggle("settings", { engine: "supertonic", supertonicVoice: voice })}
        />
      </SettingsSection>
      {preview.error ? <SettingsNote>{preview.error}</SettingsNote> : null}
    </>
  );
}

function OtherEngineInUse() {
  const { t } = useText();
  const active = useActiveRecognition();
  const [error, setError] = useState<{ text: string; cause: unknown } | null>(null);
  const model = voiceModel("listen", active);
  if (!speechRecognition || !model || takesDictationLanguage(active)) return null;
  const selectPhoneRecognizer = () => {
    setError(null);
    void haptics.selection();
    void saveVoiceSettings({ recognition: "system" }).catch((cause: unknown) => {
      setError({ text: t("mobile.settings.saveFailed"), cause });
      void haptics.notification("error");
    });
  };
  return (
    <>
      <SettingsSection footer={t("mobile.settings.dictation.otherEngineInUse", { model: model.name(t) })}>
        <SettingsRow disclosure={false} onPress={selectPhoneRecognizer}>
          <Typography.Paragraph className="text-accent-text">
            {t("mobile.settings.dictation.usePhoneRecognizer")}
          </Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      <SaveError error={error?.text ?? null} cause={error?.cause} className="px-4" />
    </>
  );
}

function PhoneRecognizerSetup() {
  const { t } = useText();
  return (
    <>
      <Stack.Screen options={{ title: t("mobile.settings.voice.recognition.system") }} />
      <OtherEngineInUse />
      <DictationLanguageSection />
    </>
  );
}

export function VoiceModelSetupScreen() {
  const { model } = useLocalSearchParams<{ model?: string }>();
  return <SettingsContent>{model === "supertonic" ? <SupertonicSetup /> : <PhoneRecognizerSetup />}</SettingsContent>;
}
