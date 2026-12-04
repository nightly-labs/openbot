import { Stack } from "expo-router";
import { Typography } from "heroui-native";
import Mic from "lucide-react-native/icons/mic";
import Square from "lucide-react-native/icons/square";
import Trash2 from "lucide-react-native/icons/trash-2";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useUniwind } from "uniwind";
import { CAR_NAME_KEY, useCarPlayConnected } from "@/features/car-play/car-play-native";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { SettingsSwitch } from "@/features/settings/components/settings-controls";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { SaveError } from "@/shared/components/save-error";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText, useText } from "@/shared/lib/text";
import {
  deleteCarVoiceProfile,
  loadCarVoiceProfile,
  saveCarVoiceProfile,
  useCarVoiceProfile,
  useSpeakerModel,
} from "../model/voice-profile";
import { saveVoiceSettings, useVoiceSettings } from "../model/voice-settings";
import { ModelSection, useVoiceRecording, type VoiceProfileError } from "./voice-profile-screen";

async function storeCarProfile(embedding: number[]): Promise<void> {
  await saveCarVoiceProfile(embedding);
  await saveVoiceSettings({ carOnlyMyVoice: true });
}

export function VoiceCarPlayScreen() {
  const { t } = useText();
  const { theme } = useUniwind();
  const [error, setError] = useState<VoiceProfileError | null>(null);
  const settingsReady = useVoiceSettings((state) => state.ready);
  const carOnlyMyVoice = useVoiceSettings((state) => state.carOnlyMyVoice);
  const profileReady = useCarVoiceProfile((state) => state.ready);
  const hasProfile = useCarVoiceProfile((state) => state.embedding !== null);
  const modelReady = useSpeakerModel((state) => state.phase === "ready");
  const connected = useCarPlayConnected();
  const { recording, start, stop } = useVoiceRecording(setError, storeCarProfile);
  const car = t(CAR_NAME_KEY);

  useEffect(() => {
    void loadCarVoiceProfile();
  }, []);

  const remove = () =>
    showConfirmSheet(
      t("mobile.settings.voice.profile.deleteTitle"),
      t("mobile.settings.voice.carPlay.deleteBody", { car }),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("common.delete"),
          style: "destructive",
          onPress: () => {
            void Promise.all([deleteCarVoiceProfile(), saveVoiceSettings({ carOnlyMyVoice: false })]).catch(
              (cause: unknown) => setError({ text: currentText().t("mobile.settings.voice.removeFailed"), cause }),
            );
          },
        },
      ],
    );

  const recordLabel =
    recording.phase === "recording"
      ? t("mobile.settings.voice.profile.recording", { seconds: recording.seconds })
      : recording.phase === "saving"
        ? t("mobile.settings.voice.profile.saving")
        : t(hasProfile ? "mobile.settings.voice.profile.recordAgain" : "mobile.settings.voice.profile.record");

  return (
    <SettingsContent>
      <Stack.Screen options={{ title: car }} />
      <SettingsSection
        footer={t(hasProfile ? "mobile.settings.voice.carPlay.footer" : "mobile.settings.voice.carPlay.needsProfile", {
          car,
        })}
      >
        <SettingsRow>
          <SettingsSwitch
            value={carOnlyMyVoice && hasProfile}
            disabled={!settingsReady || !profileReady || !hasProfile || !modelReady}
            label={t("mobile.settings.voice.carPlay.toggle")}
            dark={theme === "dark"}
            onValueChange={(next) =>
              void saveVoiceSettings({ carOnlyMyVoice: next }).catch((cause: unknown) =>
                setError({ text: t("mobile.settings.saveFailed"), cause }),
              )
            }
          />
        </SettingsRow>
      </SettingsSection>
      <ModelSection />
      {modelReady ? (
        <SettingsSection
          title={t("mobile.settings.voice.profile.readTitle")}
          footer={
            connected || recording.phase !== "idle"
              ? hasProfile
                ? t("mobile.settings.voice.profile.saved")
                : undefined
              : t("mobile.settings.voice.carPlay.connect", { car })
          }
        >
          <View className="px-4 py-3">
            <Typography.Paragraph>{t("mobile.settings.voice.profile.text")}</Typography.Paragraph>
          </View>
          <SettingsRow
            leading={<RowIcon icon={recording.phase === "recording" ? Square : Mic} tone="accent" />}
            disclosure={false}
            disabled={recording.phase === "saving" || (recording.phase === "idle" && !connected)}
            supportingText={recording.phase === "recording" ? t("mobile.settings.voice.profile.stopHint") : undefined}
            onPress={() => (recording.phase === "recording" ? stop() : void start())}
          >
            <Typography.Paragraph className="text-accent">{recordLabel}</Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
      {hasProfile ? (
        <SettingsSection>
          <SettingsRow leading={<RowIcon icon={Trash2} tone="danger" />} disclosure={false} onPress={remove}>
            <Typography.Paragraph className="text-danger-text">
              {t("mobile.settings.voice.profile.delete")}
            </Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
      <SaveError error={error?.text ?? null} cause={error?.cause} className="px-4" />
    </SettingsContent>
  );
}
