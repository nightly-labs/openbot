import { router, useLocalSearchParams } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { Typography } from "heroui-native";
import { useState } from "react";
import { Linking, View } from "react-native";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import { aliceElevenLabsVoice, ElevenLabsError, listElevenLabsVoices } from "../model/elevenlabs";
import { useElevenLabsVoices } from "../model/elevenlabs-voices";
import { saveElevenLabsKey, saveVoiceSettings, useVoiceSettings } from "../model/voice-settings";

const KEY_MAX_LENGTH = 512;
const KEYS_PAGE = "https://elevenlabs.io/app/developers/api-keys";

const FAILURES = {
  "invalid-key": "mobile.chat.liveVoice.elevenLabsKeyInvalid",
  "missing-voices-permission": "mobile.settings.voice.elevenLabs.missingVoicesPermission",
  "missing-speech-permission": "mobile.settings.voice.elevenLabs.missingSpeechPermission",
  "missing-transcription-permission": "mobile.chat.dictation.elevenLabsPermission",
  network: "mobile.chat.liveVoice.networkNeeded",
  failed: "mobile.settings.voice.elevenLabs.testFailed",
} as const;

export function ElevenLabsKeyScreen() {
  const { t } = useText();
  const { use } = useLocalSearchParams<{ use?: string }>();
  const [key, setKey] = useState("");
  const [state, setState] = useState<{
    phase: "idle" | "saving";
    error: { text: string; cause: unknown } | null;
  }>({
    phase: "idle",
    error: null,
  });
  const saving = state.phase === "saving";
  usePreventRemove(saving, () => undefined);
  const trimmed = key.trim();

  const save = async () => {
    setState({ phase: "saving", error: null });
    try {
      const voices = await listElevenLabsVoices(trimmed);
      await saveElevenLabsKey(trimmed);
      useElevenLabsVoices.setState({ phase: "ready", voices, failure: null, reason: null });
      const chosen = useVoiceSettings.getState().elevenLabsVoice;
      const kept = chosen && voices.some((voice) => voice.id === chosen.id) ? chosen : aliceElevenLabsVoice(voices);
      await saveVoiceSettings(
        use === "recognition"
          ? { recognition: "elevenlabs", elevenLabsVoice: kept }
          : use === "setup"
            ? { elevenLabsVoice: kept }
            : { engine: "elevenlabs", elevenLabsVoice: kept },
      );
      void haptics.notification("success");
      setState({ phase: "idle", error: null });
      router.back();
    } catch (error) {
      void haptics.notification("error");
      setState({
        phase: "idle",
        error: {
          text: !(error instanceof ElevenLabsError)
            ? t("mobile.settings.saveFailed")
            : error.reason
              ? t("mobile.settings.voice.elevenLabs.refused", { reason: error.reason })
              : t(FAILURES[error.code]),
          cause: error,
        },
      });
    }
  };

  return (
    <SettingsContent>
      <SheetSaveAction
        dirty={Boolean(trimmed)}
        canSave={trimmed.length > 0 && trimmed.length <= KEY_MAX_LENGTH}
        pending={saving}
        label={t("mobile.settings.voice.elevenLabs.saveKey")}
        pendingLabel={t("mobile.settings.voice.elevenLabs.testing")}
        onSave={() => void save()}
      />
      <View className="gap-2">
        <SheetFormField
          label={t("mobile.settings.voice.elevenLabs.key")}
          placeholder={t("mobile.settings.voice.elevenLabs.keyPlaceholder")}
          value={key}
          editable={!saving}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
          maxLength={KEY_MAX_LENGTH}
          hint={t("mobile.settings.voice.elevenLabs.keyHint")}
          onChangeText={setKey}
          onSubmitEditing={() => {
            if (trimmed && !saving) void save();
          }}
          returnKeyType="done"
        />
        <SaveError error={state.error?.text ?? null} cause={state.error?.cause} className="px-4" />
      </View>
      <SettingsSection
        title={t("mobile.settings.voice.elevenLabs.permissionsTitle")}
        footer={t("mobile.settings.voice.elevenLabs.permissionsFooter")}
      >
        <SettingsRow supportingText={t("mobile.settings.voice.elevenLabs.permissionSpeechHint")}>
          <Typography.Paragraph>{t("mobile.settings.voice.elevenLabs.permissionSpeech")}</Typography.Paragraph>
        </SettingsRow>
        <SettingsRow supportingText={t("mobile.settings.voice.elevenLabs.permissionVoicesHint")}>
          <Typography.Paragraph>{t("mobile.settings.voice.elevenLabs.permissionVoices")}</Typography.Paragraph>
        </SettingsRow>
        <SettingsRow supportingText={t("mobile.settings.voice.elevenLabs.permissionTranscriptionHint")}>
          <Typography.Paragraph>{t("mobile.settings.voice.elevenLabs.permissionTranscription")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      <SettingsSection footer={t("mobile.settings.voice.elevenLabs.footer")}>
        <SettingsRow onPress={() => void Linking.openURL(KEYS_PAGE).catch(() => undefined)}>
          <Typography.Paragraph>{t("mobile.settings.voice.elevenLabs.getKey")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
    </SettingsContent>
  );
}
