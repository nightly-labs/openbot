import { router, Stack } from "expo-router";
import { Typography } from "heroui-native";
import Trash2 from "lucide-react-native/icons/trash-2";
import { useEffect, useRef, useState } from "react";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { SaveError } from "@/shared/components/save-error";
import { haptics } from "@/shared/lib/haptics";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText, useText } from "@/shared/lib/text";
import { useVoicePreview } from "../components/use-voice-preview";
import { elevenLabsVoiceParts } from "../model/elevenlabs";
import { clearElevenLabsVoices, loadElevenLabsVoices, useElevenLabsVoices } from "../model/elevenlabs-voices";
import { removeElevenLabsKey, useVoiceSettings } from "../model/voice-settings";
import { ListenRow } from "./voice-settings-screen";

function ElevenLabsSection({
  preview,
  onError,
}: {
  preview: ReturnType<typeof useVoicePreview>;
  onError: (message: string, cause: unknown) => void;
}) {
  const readsReplies = useVoiceSettings((state) => state.engine === "elevenlabs");
  const { t } = useText();
  const voice = useVoiceSettings((state) => state.elevenLabsVoice);
  const remove = () =>
    showConfirmSheet(
      t("mobile.settings.voice.elevenLabs.removeTitle"),
      t("mobile.settings.voice.elevenLabs.removeBody"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("mobile.settings.voice.elevenLabs.removeKey"),
          style: "destructive",
          onPress: () => {
            preview.stop();
            clearElevenLabsVoices();
            void removeElevenLabsKey().catch((cause: unknown) =>
              onError(currentText().t("mobile.settings.voice.removeFailed"), cause),
            );
          },
        },
      ],
    );
  return (
    <>
      <SettingsSection
        footer={t(
          readsReplies
            ? "mobile.settings.voice.elevenLabs.footer"
            : "mobile.settings.voice.elevenLabs.recognitionFooter",
        )}
      >
        <SettingsRow
          supportingText={t("mobile.settings.voice.elevenLabs.keySaved")}
          onPress={() => router.push({ pathname: "/settings/elevenlabs-key", params: { use: "setup" } })}
        >
          <Typography.Paragraph>{t("mobile.settings.voice.elevenLabs.key")}</Typography.Paragraph>
        </SettingsRow>
        <SettingsRow
          supportingText={
            voice ? elevenLabsVoiceParts(voice.name).title : t("mobile.settings.voice.elevenLabs.chooseVoice")
          }
          onPress={() => router.push({ pathname: "/settings/voice-choice", params: { engine: "elevenlabs" } })}
        >
          <Typography.Paragraph>{t("mobile.settings.voice.voice")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      <SettingsSection>
        <ListenRow
          enabled={voice !== null}
          playing={preview.playing === "settings"}
          onPress={() => {
            if (voice) preview.toggle("settings", { engine: "elevenlabs", elevenLabsVoice: voice });
          }}
        />
      </SettingsSection>
      <SettingsSection>
        <SettingsRow leading={<RowIcon icon={Trash2} tone="danger" />} disclosure={false} onPress={remove}>
          <Typography.Paragraph className="text-danger-text">
            {t("mobile.settings.voice.elevenLabs.removeKey")}
          </Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
    </>
  );
}

export function ElevenLabsSetupScreen() {
  const { t } = useText();
  const preview = useVoicePreview();
  const hasKey = useVoiceSettings((state) => state.hasElevenLabsKey);
  const [error, setError] = useState<{ text: string; cause: unknown } | null>(null);
  const showError = useRef((text: string, cause: unknown) => {
    setError({ text, cause });
    void haptics.notification("error");
  }).current;
  useEffect(() => {
    if (hasKey && useElevenLabsVoices.getState().phase === "idle") void loadElevenLabsVoices();
  }, [hasKey]);
  return (
    <SettingsContent>
      <Stack.Screen options={{ title: t("mobile.settings.voice.elevenLabs.title") }} />
      {hasKey ? (
        <ElevenLabsSection preview={preview} onError={showError} />
      ) : (
        <SettingsSection footer={t("mobile.settings.voice.elevenLabs.footer")}>
          <SettingsRow
            supportingText={t("mobile.settings.voice.models.keyMissing")}
            onPress={() => router.push({ pathname: "/settings/elevenlabs-key", params: { use: "setup" } })}
          >
            <Typography.Paragraph>{t("mobile.settings.voice.elevenLabs.key")}</Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      )}
      <SaveError error={error?.text ?? null} cause={error?.cause} className="px-4" />
      {preview.error ? <SettingsNote>{preview.error}</SettingsNote> : null}
    </SettingsContent>
  );
}
