import { base64ToBytes } from "@openbot/team-client/base64";
import { Stack } from "expo-router";
import { Typography } from "heroui-native";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useUniwind } from "uniwind";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { SettingsSwitch } from "@/features/settings/components/settings-controls";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { SaveError } from "@/shared/components/save-error";
import { haptics } from "@/shared/lib/haptics";
import { isIOS } from "@/shared/lib/platform";
import { speechRecognition } from "@/shared/lib/speech-recognition";
import { showConfirmSheet, showPermissionSheet } from "@/shared/lib/state-feedback";
import { currentText, useText } from "@/shared/lib/text";
import { Download, Mic, Square, Trash2 } from "@/shared/ui/icons";
import { speechNative } from "../model/speech-native";
import {
  deleteVoiceProfile,
  loadVoiceProfile,
  saveVoiceProfile,
  speakerModel,
  useSpeakerModel,
  useVoiceProfile,
  voiceEmbedding,
} from "../model/voice-profile";
import { saveVoiceSettings, useVoiceSettings } from "../model/voice-settings";

const SHORTEST_RECORDING_MS = 6_000;
const LONGEST_RECORDING_MS = 25_000;
const SAMPLE_BYTES_PER_SECOND = 32_000;

type Recording = { phase: "idle" } | { phase: "recording"; seconds: number } | { phase: "saving" };

function joinChunks(chunks: readonly Uint8Array[]): Uint8Array {
  const joined = new Uint8Array(chunks.reduce((total, chunk) => total + chunk.byteLength, 0));
  let offset = 0;
  for (const chunk of chunks) {
    joined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return joined;
}

function recordedMs(chunks: readonly Uint8Array[]): number {
  const bytes = chunks.reduce((total, chunk) => total + chunk.byteLength, 0);
  return (bytes / SAMPLE_BYTES_PER_SECOND) * 1_000;
}

async function storePhoneProfile(embedding: number[]): Promise<void> {
  await saveVoiceProfile(embedding);
  await saveVoiceSettings({ onlyMyVoice: true });
}

export interface VoiceProfileError {
  text: string;
  cause?: unknown;
}

export function useVoiceRecording(
  onError: (error: VoiceProfileError | null) => void,
  store: (embedding: number[]) => Promise<void>,
) {
  const [recording, setRecording] = useState<Recording>({ phase: "idle" });
  const chunks = useRef<Uint8Array[]>([]);
  const stopper = useRef<((keep: boolean) => void) | null>(null);
  const busy = useRef(false);

  useEffect(
    () => () => {
      stopper.current?.(false);
    },
    [],
  );

  const save = async (pcm: Uint8Array) => {
    const { t } = currentText();
    if (recordedMs([pcm]) < SHORTEST_RECORDING_MS) {
      onError({ text: t("mobile.settings.voice.profile.tooShort") });
      setRecording({ phase: "idle" });
      busy.current = false;
      return;
    }
    setRecording({ phase: "saving" });
    try {
      await store(await voiceEmbedding(pcm));
      void haptics.notification("success");
    } catch (cause) {
      onError({ text: t("mobile.settings.voice.profile.failed"), cause });
      void haptics.notification("error");
    }
    setRecording({ phase: "idle" });
    busy.current = false;
  };

  const stop = () => {
    const finish = stopper.current;
    stopper.current = null;
    finish?.(true);
  };

  const start = async () => {
    const native = speechNative;
    const startCapture = native?.startCapture;
    if (!native || !startCapture || busy.current) return;
    busy.current = true;
    onError(null);
    const permission = await speechRecognition?.requestMicrophonePermissionsAsync();
    if (!permission?.granted) {
      busy.current = false;
      showPermissionSheet("microphone");
      return;
    }
    chunks.current = [];
    const startedAt = Date.now();
    const audio = native.addListener("onCaptureAudio", ({ pcm }) => chunks.current.push(base64ToBytes(pcm)));
    const ended = native.addListener("onCaptureEnd", ({ error }) => {
      if (stopper.current !== finish) return;
      if (!error || recordedMs(chunks.current) >= SHORTEST_RECORDING_MS) {
        stop();
        return;
      }
      stopper.current = null;
      close();
      busy.current = false;
      setRecording({ phase: "idle" });
      onError({ text: currentText().t("mobile.settings.voice.profile.failed"), cause: new Error(error) });
      void haptics.notification("error");
    });
    const ticker = setInterval(() => {
      const elapsed = Date.now() - startedAt;
      if (elapsed >= LONGEST_RECORDING_MS) stop();
      else setRecording({ phase: "recording", seconds: Math.floor(elapsed / 1_000) });
    }, 250);
    const close = () => {
      clearInterval(ticker);
      audio.remove();
      ended.remove();
      native.cancelCapture?.();
      native.setConversation?.(false, false);
    };
    const finish = (keep: boolean) => {
      close();
      if (keep) void save(joinChunks(chunks.current));
      else busy.current = false;
    };
    stopper.current = finish;
    setRecording({ phase: "recording", seconds: 0 });
    void haptics.impact("light");
    native.setVoiceProfile?.(null, 0);
    native.setConversation?.(true, isIOS || useVoiceSettings.getState().interruptions);
    try {
      await (isIOS ? startCapture("stream", undefined, true) : startCapture("stream"));
    } catch (cause) {
      stopper.current = null;
      close();
      busy.current = false;
      setRecording({ phase: "idle" });
      onError({ text: currentText().t("mobile.settings.voice.profile.failed"), cause });
    }
  };

  return { recording, start, stop };
}

export function ModelSection() {
  const { t, format } = useText();
  const model = useSpeakerModel();
  const size = format.fileSize(speakerModel.bytes);
  if (model.phase === "ready") return null;
  const downloading = model.phase === "downloading";
  return (
    <SettingsSection
      title={t("mobile.settings.voice.profile.model")}
      footer={t("mobile.settings.voice.profile.modelFooter", { size })}
    >
      <SettingsRow
        leading={<RowIcon icon={downloading ? Square : Download} tone="accent" />}
        disclosure={false}
        supportingText={
          downloading
            ? t("mobile.settings.voice.supertonic.downloading", { percent: format.percent(model.progress) })
            : model.phase === "error"
              ? t(
                  model.failure === "verify"
                    ? "mobile.settings.voice.supertonic.verifyFailed"
                    : "mobile.settings.voice.supertonic.downloadFailed",
                )
              : size
        }
        onPress={() => (downloading ? speakerModel.cancel() : void speakerModel.download())}
      >
        <Typography.Paragraph className="text-accent">
          {t(downloading ? "mobile.settings.voice.stop" : "mobile.settings.voice.supertonic.download")}
        </Typography.Paragraph>
      </SettingsRow>
    </SettingsSection>
  );
}

export function VoiceProfileScreen() {
  const { t } = useText();
  const { theme } = useUniwind();
  const [error, setError] = useState<VoiceProfileError | null>(null);
  const settingsReady = useVoiceSettings((state) => state.ready);
  const onlyMyVoice = useVoiceSettings((state) => state.onlyMyVoice);
  const profileReady = useVoiceProfile((state) => state.ready);
  const hasProfile = useVoiceProfile((state) => state.embedding !== null);
  const modelReady = useSpeakerModel((state) => state.phase === "ready");
  const { recording, start, stop } = useVoiceRecording(setError, storePhoneProfile);

  useEffect(() => {
    void loadVoiceProfile();
  }, []);

  const remove = () =>
    showConfirmSheet(t("mobile.settings.voice.profile.deleteTitle"), t("mobile.settings.voice.profile.deleteBody"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.delete"),
        style: "destructive",
        onPress: () => {
          void Promise.all([deleteVoiceProfile(), saveVoiceSettings({ onlyMyVoice: false })]).catch((cause: unknown) =>
            setError({ text: currentText().t("mobile.settings.voice.removeFailed"), cause }),
          );
        },
      },
    ]);

  const recordLabel =
    recording.phase === "recording"
      ? t("mobile.settings.voice.profile.recording", { seconds: recording.seconds })
      : recording.phase === "saving"
        ? t("mobile.settings.voice.profile.saving")
        : t(hasProfile ? "mobile.settings.voice.profile.recordAgain" : "mobile.settings.voice.profile.record");

  return (
    <SettingsContent>
      <Stack.Screen options={{ title: t("mobile.settings.voice.profile.title") }} />
      <SettingsSection
        footer={t(hasProfile ? "mobile.settings.voice.profile.footer" : "mobile.settings.voice.profile.needsProfile")}
      >
        <SettingsRow>
          <SettingsSwitch
            value={onlyMyVoice && hasProfile}
            disabled={!settingsReady || !profileReady || !hasProfile || !modelReady}
            label={t("mobile.settings.voice.profile.title")}
            dark={theme === "dark"}
            onValueChange={(next) =>
              void saveVoiceSettings({ onlyMyVoice: next }).catch((cause: unknown) =>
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
          footer={hasProfile ? t("mobile.settings.voice.profile.saved") : undefined}
        >
          <View className="px-4 py-3">
            <Typography.Paragraph>{t("mobile.settings.voice.profile.text")}</Typography.Paragraph>
          </View>
          <SettingsRow
            leading={<RowIcon icon={recording.phase === "recording" ? Square : Mic} tone="accent" />}
            disclosure={false}
            disabled={recording.phase === "saving"}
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
