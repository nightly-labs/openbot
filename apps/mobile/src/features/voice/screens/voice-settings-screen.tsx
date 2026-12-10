import { type CodexLiveVoice, SPEECH_SPEEDS, type SpeechVoice } from "@openbot/contracts/ipc";
import type { MobileTranslate } from "@openbot/i18n/mobile";
import { isRunningInExpoGo } from "expo";
import { router } from "expo-router";
import { Typography } from "heroui-native";
import Check from "lucide-react-native/icons/check";
import Play from "lucide-react-native/icons/play";
import Square from "lucide-react-native/icons/square";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useCSSVariable, useUniwind } from "uniwind";
import { UsageSegments } from "@/features/agents/components/usage-segments";
import { CAR_NAME_KEY, carPlaySupported } from "@/features/car-play/car-play-native";
import { modelCaptureAvailable } from "@/features/chat/components/use-model-dictation";
import { takesDictationLanguage, useActiveRecognition } from "@/features/chat/components/use-voice-dictation";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { SettingsSwitch } from "@/features/settings/components/settings-controls";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { SaveError } from "@/shared/components/save-error";
import { haptics } from "@/shared/lib/haptics";
import { speechRecognition } from "@/shared/lib/speech-recognition";
import { useText } from "@/shared/lib/text";
import { DictationLanguageSection } from "../components/dictation-language-section";
import { GptLiveServerRows } from "../components/gpt-live-servers";
import { PauseSlider } from "../components/pause-slider";
import { useVoicePreview } from "../components/use-voice-preview";
import { loadElevenLabsVoices, useElevenLabsVoices } from "../model/elevenlabs-voices";
import { liveVoiceWebRtc } from "../model/live-voice-webrtc";
import { checkRecognitionModels } from "../model/recognition-models";
import { canChangeReplySpeed } from "../model/reply-voice";
import { conversationAudioSupported, speechNative } from "../model/speech-native";
import { playVoiceCue } from "../model/voice-cues";
import { chosenModelId, PREFERENCE_LANGUAGES, usePreferredLanguages, voiceModel } from "../model/voice-models";
import {
  loadCarVoiceProfile,
  loadVoiceProfile,
  speakerModelSupported,
  useCarVoiceProfile,
  useVoiceProfile,
} from "../model/voice-profile";
import { saveVoiceSettings, TURN_PAUSE_LIMITS, turnPauseMs, useVoiceSettings } from "../model/voice-settings";
import { languageListText } from "./voice-languages-screen";

export function supertonicVoiceLabel(voice: SpeechVoice, t: MobileTranslate): string {
  const number = voice.slice(1);
  return voice.startsWith("F")
    ? t("mobile.settings.voice.supertonic.female", { number })
    : t("mobile.settings.voice.supertonic.male", { number });
}

export function gptLiveVoiceLabel(voice: CodexLiveVoice | null, t: MobileTranslate): string {
  return voice ? voice.charAt(0).toUpperCase() + voice.slice(1) : t("mobile.settings.voice.gptLive.automatic");
}

const layoutPreview = __DEV__ && isRunningInExpoGo();

export function ChoiceRow({
  checked,
  disabled,
  supportingText,
  label,
  onPress,
}: {
  checked: boolean;
  disabled?: boolean;
  supportingText?: string;
  label: string;
  onPress: () => void;
}) {
  const accent = String(useCSSVariable("--openbot-accent"));
  return (
    <SettingsRow
      checked={checked}
      disclosure={false}
      disabled={disabled}
      supportingText={supportingText}
      trailing={checked ? <Check size={18} color={accent} /> : null}
      onPress={onPress}
    >
      <Typography.Paragraph>{label}</Typography.Paragraph>
    </SettingsRow>
  );
}

function ConversationSection({ onError }: { onError: (message: string, cause: unknown) => void }) {
  const { t, format } = useText();
  const { theme } = useUniwind();
  const ready = useVoiceSettings((state) => state.ready);
  const saved = useVoiceSettings((state) => state.turnPauseMs);
  const interruptions = useVoiceSettings((state) => state.interruptions);
  const speed = useVoiceSettings((state) => state.speed);
  const onlyMyVoice = useVoiceSettings((state) => state.onlyMyVoice);
  const hasProfile = useVoiceProfile((state) => state.embedding !== null);
  const carOnlyMyVoice = useVoiceSettings((state) => state.carOnlyMyVoice);
  const hasCarProfile = useCarVoiceProfile((state) => state.embedding !== null);
  useEffect(() => {
    void loadVoiceProfile();
    void loadCarVoiceProfile();
  }, []);
  const [dragged, setDragged] = useState<number | null>(null);
  const shown = dragged ?? saved;
  const lastStep = useRef(shown);
  const failed = (cause: unknown) => onError(t("mobile.settings.saveFailed"), cause);
  const showsInterruptions = conversationAudioSupported || layoutPreview;
  const showsSpeed = canChangeReplySpeed || layoutPreview;
  return (
    <SettingsSection
      title={t("mobile.settings.voice.conversation")}
      footer={showsInterruptions ? t("mobile.settings.voice.interruptions.footer") : undefined}
    >
      <View className="gap-3 px-4 py-3">
        <View className="flex-row items-center justify-between">
          <Typography.Paragraph>{t("mobile.settings.voice.pause.title")}</Typography.Paragraph>
          <Typography.Paragraph className="text-grouped-secondary">
            {t("mobile.settings.voice.pause.seconds", { seconds: format.number(shown / 1_000) })}
          </Typography.Paragraph>
        </View>
        <PauseSlider
          value={shown}
          minimum={TURN_PAUSE_LIMITS.minimum}
          maximum={TURN_PAUSE_LIMITS.maximum}
          step={TURN_PAUSE_LIMITS.step}
          disabled={!ready}
          label={t("mobile.settings.voice.pause.label")}
          onChange={(value) => {
            const next = turnPauseMs(value);
            if (next === lastStep.current) return;
            lastStep.current = next;
            void haptics.selection();
            setDragged(next);
          }}
          onChangeEnd={(value) => {
            const next = turnPauseMs(value);
            lastStep.current = next;
            setDragged(null);
            if (next === saved) return;
            void saveVoiceSettings({ turnPauseMs: next }).catch(failed);
          }}
        />
      </View>
      {showsInterruptions ? (
        <SettingsRow>
          <SettingsSwitch
            value={interruptions}
            disabled={!ready}
            label={t("mobile.settings.voice.interruptions.title")}
            dark={theme === "dark"}
            onValueChange={(next) => void saveVoiceSettings({ interruptions: next }).catch(failed)}
          />
        </SettingsRow>
      ) : null}
      {showsInterruptions && (speakerModelSupported || layoutPreview) ? (
        <SettingsRow
          value={t(
            onlyMyVoice && hasProfile ? "mobile.settings.voice.profile.on" : "mobile.settings.voice.profile.off",
          )}
          disabled={!ready}
          onPress={() => router.push("/settings/voice-profile")}
        >
          <Typography.Paragraph>{t("mobile.settings.voice.profile.title")}</Typography.Paragraph>
        </SettingsRow>
      ) : null}
      {showsInterruptions && ((speakerModelSupported && carPlaySupported) || layoutPreview) ? (
        <SettingsRow
          value={t(
            carOnlyMyVoice && hasCarProfile ? "mobile.settings.voice.profile.on" : "mobile.settings.voice.profile.off",
          )}
          disabled={!ready}
          onPress={() => router.push("/settings/voice-carplay")}
        >
          <Typography.Paragraph>{t(CAR_NAME_KEY)}</Typography.Paragraph>
        </SettingsRow>
      ) : null}
      {showsSpeed ? (
        <View className="gap-3 px-4 py-3">
          <Typography.Paragraph>{t("mobile.settings.voice.speed.title")}</Typography.Paragraph>
          <UsageSegments
            options={SPEECH_SPEEDS.map((value) => ({
              value: String(value),
              label: t("mobile.settings.voice.speed.value", { speed: format.number(value) }),
            }))}
            value={String(speed)}
            disabled={!ready}
            accessibilityLabel={t("mobile.settings.voice.speed.title")}
            onChange={(next) => {
              const chosen = SPEECH_SPEEDS.find((value) => String(value) === next);
              if (chosen === undefined) return;
              void saveVoiceSettings({ speed: chosen }).catch(failed);
            }}
          />
        </View>
      ) : null}
    </SettingsSection>
  );
}

function CueSoundsSection({ onError }: { onError: (message: string, cause: unknown) => void }) {
  const { t } = useText();
  const { theme } = useUniwind();
  const ready = useVoiceSettings((state) => state.ready);
  const cues = useVoiceSettings((state) => state.cues);
  return (
    <SettingsSection footer={t("mobile.settings.voice.cues.footer")}>
      <SettingsRow>
        <SettingsSwitch
          value={cues}
          disabled={!ready}
          label={t("mobile.settings.voice.cues.title")}
          dark={theme === "dark"}
          onValueChange={(next) => {
            if (next) void playVoiceCue("start", "separate");
            void saveVoiceSettings({ cues: next }).catch((cause: unknown) =>
              onError(t("mobile.settings.saveFailed"), cause),
            );
          }}
        />
      </SettingsRow>
    </SettingsSection>
  );
}

export function ListenRow({ enabled, playing, onPress }: { enabled: boolean; playing: boolean; onPress: () => void }) {
  const { t } = useText();
  return (
    <SettingsRow
      leading={<RowIcon icon={playing ? Square : Play} tone="accent" />}
      disclosure={false}
      disabled={!enabled}
      onPress={onPress}
    >
      <Typography.Paragraph className="text-accent">
        {t(playing ? "mobile.settings.voice.stop" : "mobile.settings.voice.listen")}
      </Typography.Paragraph>
    </SettingsRow>
  );
}

function GptLiveSection({ onError }: { onError: (message: string, cause: unknown) => void }) {
  const { t } = useText();
  const { theme } = useUniwind();
  const ready = useVoiceSettings((state) => state.ready);
  const enabled = useVoiceSettings((state) => state.gptLive);
  const voice = useVoiceSettings((state) => state.gptLiveVoice);
  return (
    <>
      <SettingsSection footer={t("mobile.settings.voice.gptLive.footer")}>
        <SettingsRow>
          <SettingsSwitch
            value={enabled}
            disabled={!ready}
            label={t("mobile.settings.voice.gptLive.title")}
            dark={theme === "dark"}
            onValueChange={(gptLive) =>
              void saveVoiceSettings({ gptLive }).catch((cause: unknown) =>
                onError(t("mobile.settings.saveFailed"), cause),
              )
            }
          />
        </SettingsRow>
      </SettingsSection>
      {enabled ? (
        <>
          <SettingsSection>
            <SettingsRow
              supportingText={gptLiveVoiceLabel(voice, t)}
              onPress={() => router.push({ pathname: "/settings/voice-choice", params: { engine: "gpt-live" } })}
            >
              <Typography.Paragraph>{t("mobile.settings.voice.voice")}</Typography.Paragraph>
            </SettingsRow>
          </SettingsSection>
          <SettingsSection
            title={t("mobile.settings.voice.gptLive.serversTitle")}
            footer={t("mobile.settings.voice.gptLive.serversFooter")}
          >
            <GptLiveServerRows />
          </SettingsSection>
        </>
      ) : null}
    </>
  );
}

export function VoiceSettingsScreen() {
  const { t } = useText();
  const preview = useVoicePreview();
  const engine = useVoiceSettings((state) => state.engine);
  const recognition = useVoiceSettings((state) => state.recognition);
  const elevenLabsModel = useVoiceSettings((state) => state.elevenLabsModel);
  const hasKey = useVoiceSettings((state) => state.hasElevenLabsKey);
  const ready = useVoiceSettings((state) => state.ready);
  const languages = usePreferredLanguages();
  const canRecognize = modelCaptureAvailable() || layoutPreview;
  const activeRecognition = useActiveRecognition();
  const showsDictationLanguage =
    speechRecognition !== null && (!canRecognize || takesDictationLanguage(activeRecognition));
  const [error, setError] = useState<{ text: string; cause: unknown } | null>(null);
  const showError = useRef((text: string, cause: unknown) => {
    setError({ text, cause });
    void haptics.notification("error");
  }).current;
  useEffect(() => {
    checkRecognitionModels();
  }, []);
  useEffect(() => {
    if (hasKey && useElevenLabsVoices.getState().phase === "idle") void loadElevenLabsVoices();
  }, [hasKey]);
  const stopPreview = useRef(preview.stop);
  stopPreview.current = preview.stop;
  const shownEngine = useRef(engine);
  useEffect(() => {
    if (shownEngine.current === engine) return;
    shownEngine.current = engine;
    stopPreview.current();
  }, [engine]);
  if (!speechNative && !layoutPreview)
    return (
      <SettingsContent>
        <SettingsNote>{t("mobile.settings.voice.unavailable")}</SettingsNote>
      </SettingsContent>
    );
  const listenModel = voiceModel("listen", recognition);
  const speakModel = voiceModel("speak", chosenModelId("speak", { recognition, engine, elevenLabsModel }));
  return (
    <SettingsContent>
      <SettingsSection
        footer={
          showsDictationLanguage
            ? t("mobile.settings.voice.languages.rowFooterDictation")
            : t("mobile.settings.voice.languages.rowFooter")
        }
      >
        <SettingsRow
          value={languageListText(languages, t)}
          disabled={!ready}
          onPress={() => router.push("/settings/voice-languages")}
        >
          <Typography.Paragraph>{t("mobile.settings.voice.languages.title")}</Typography.Paragraph>
        </SettingsRow>
        {canRecognize ? (
          <SettingsRow
            value={listenModel?.name(t)}
            disabled={!ready}
            onPress={() => router.push({ pathname: "/settings/voice-models", params: { kind: "listen" } })}
          >
            <Typography.Paragraph>{t("mobile.settings.voice.recognition.title")}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
        <SettingsRow
          value={speakModel?.name(t)}
          disabled={!ready}
          onPress={() => router.push({ pathname: "/settings/voice-models", params: { kind: "speak" } })}
        >
          <Typography.Paragraph>{t("mobile.settings.voice.engine.title")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      {showsDictationLanguage ? (
        <DictationLanguageSection
          title={voiceModel("listen", activeRecognition)?.name(t)}
          footer={
            activeRecognition === "system"
              ? t("mobile.settings.dictation.footer")
              : t("mobile.settings.dictation.serviceFooter")
          }
          fallbackLanguages={activeRecognition === "system" ? undefined : PREFERENCE_LANGUAGES}
        />
      ) : null}
      <ConversationSection onError={showError} />
      {speechNative || layoutPreview ? <CueSoundsSection onError={showError} /> : null}
      {liveVoiceWebRtc || layoutPreview ? <GptLiveSection onError={showError} /> : null}
      <SaveError error={error?.text ?? preview.error} cause={error?.cause} className="px-4" />
    </SettingsContent>
  );
}
