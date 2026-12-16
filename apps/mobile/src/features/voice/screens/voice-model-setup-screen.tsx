import { router, Stack, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { useText } from "@/shared/lib/text";
import { DictationLanguageSection } from "../components/dictation-language-section";
import { useVoicePreview } from "../components/use-voice-preview";
import { useSupertonicModel } from "../model/supertonic-model";
import { useVoiceSettings } from "../model/voice-settings";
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

function PhoneRecognizerSetup() {
  const { t } = useText();
  return (
    <>
      <Stack.Screen options={{ title: t("mobile.settings.voice.recognition.system") }} />
      <DictationLanguageSection />
    </>
  );
}

export function VoiceModelSetupScreen() {
  const { model } = useLocalSearchParams<{ model?: string }>();
  return <SettingsContent>{model === "supertonic" ? <SupertonicSetup /> : <PhoneRecognizerSetup />}</SettingsContent>;
}
