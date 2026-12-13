import type { MobileTranslate } from "@openbot/i18n/mobile";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Spinner, Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import CircleAlert from "lucide-react-native/icons/circle-alert";
import CircleArrowDown from "lucide-react-native/icons/circle-arrow-down";
import CircleCheck from "lucide-react-native/icons/circle-check";
import Cloud from "lucide-react-native/icons/cloud";
import Server from "lucide-react-native/icons/server";
import Smartphone from "lucide-react-native/icons/smartphone";
import Square from "lucide-react-native/icons/square";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useCSSVariable } from "uniwind";
import { create } from "zustand";
import { localeName } from "@/features/chat/model/language-names";
import { HeaderChoiceMenu } from "@/features/settings/components/header-choice-menu";
import { SettingsContent, SettingsNote, SettingsSection } from "@/features/settings/components/settings-content";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { haptics } from "@/shared/lib/haptics";
import { useReducedMotion } from "@/shared/lib/motion";
import { isIOS } from "@/shared/lib/platform";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText, useText } from "@/shared/lib/text";
import type { ModelState } from "../model/model-download";
import { checkRecognitionModels, isLocalRecognition, localRecognitionSupported } from "../model/recognition-models";
import {
  chosenModelId,
  type GradeValue,
  isSpeakModelId,
  languageScore,
  suitsLanguages,
  usePreferredLanguages,
  type VoiceModel,
  type VoiceModelKind,
  voiceModels,
  weakestGrade,
} from "../model/voice-models";
import { useVoiceServer } from "../model/voice-server";
import { isRecognitionEngine, saveVoiceSettings, useVoiceSettings } from "../model/voice-settings";
import { useLanguageListText } from "./voice-languages-screen";

const LEADING = 22;
const METRICS_WIDTH = 92;
const SPEED_WORDS = {
  1: "mobile.settings.voice.models.speedSlow",
  2: "mobile.settings.voice.models.speedMedium",
  3: "mobile.settings.voice.models.speedFast",
  4: "mobile.settings.voice.models.speedFastest",
} as const;
const BADGES = {
  recommended: "mobile.settings.voice.models.badge.recommended",
  fastest: "mobile.settings.voice.models.badge.fastest",
  accurate: "mobile.settings.voice.models.badge.accurate",
} as const;

type Filter = "all" | "phone" | "cloud";

const READY = create<ModelState>(() => ({ phase: "ready", progress: 1, failure: null }));

function useColors() {
  return {
    ink: String(useThemeColor("foreground")),
    muted: String(useCSSVariable("--openbot-text-grouped-secondary")),
    accent: String(useCSSVariable("--openbot-accent")),
    danger: String(useCSSVariable("--openbot-danger-text")),
  };
}

function gradeLabel(grade: GradeValue): string {
  if (grade === null) return "—";
  if (grade === "unknown") return "?";
  return grade;
}

function gradeTone(grade: GradeValue) {
  if (grade === null || grade === "unknown") return "text-grouped-secondary";
  return grade === "C" ? "text-danger-text" : "text-foreground";
}

function gradeAccessibility(grade: GradeValue, t: MobileTranslate): string {
  if (grade === null) return t("mobile.settings.voice.models.notSupported");
  if (grade === "unknown") return t("mobile.settings.voice.models.gradeUnknown");
  return grade;
}

function useModelRow(model: VoiceModel) {
  const state = (model.download?.useModel ?? READY)();
  const chosen = useVoiceSettings((settings) => chosenModelId(model.kind, settings) === model.id);
  const hasKey = useVoiceSettings((settings) =>
    model.setup === "groq" ? settings.hasGroqKey : settings.hasElevenLabsKey,
  );
  const serverReady = useVoiceServer((current) =>
    model.kind === "listen" ? current.server?.routes.dictation === true : current.server?.routes.speech === true,
  );
  const needsKey = model.place === "cloud" && !hasKey;
  const needsServer = model.place === "server" && !serverReady;
  const unsupported = isLocalRecognition(model.id) && !localRecognitionSupported(model.id);
  const ready = state.phase === "ready";
  return {
    state,
    ready,
    unsupported,
    needsSetup: needsKey || needsServer,
    needsKey,
    inUse: chosen && ready && !needsKey && !needsServer,
  };
}

async function saveChoice(model: VoiceModel): Promise<void> {
  if (model.kind === "listen") {
    if (isRecognitionEngine(model.id)) await saveVoiceSettings({ recognition: model.id });
    return;
  }
  if (!isSpeakModelId(model.id)) return;
  if (model.id === "supertonic" || model.id === "voice-server") await saveVoiceSettings({ engine: model.id });
  else await saveVoiceSettings({ engine: "elevenlabs", elevenLabsModel: model.id });
}

type ModelFailure = (action: "choose" | "remove", cause: unknown) => void;

function choose(model: VoiceModel, onError: ModelFailure) {
  void haptics.selection();
  void saveChoice(model).then(
    () => {
      if (model.setup === "elevenlabs" && model.kind === "speak" && !useVoiceSettings.getState().elevenLabsVoice)
        router.push({ pathname: "/settings/voice-choice", params: { engine: "elevenlabs" } });
    },
    (cause: unknown) => onError("choose", cause),
  );
}

function openSetup(model: VoiceModel) {
  void haptics.selection();
  if (model.setup === "voice-server") router.push("/settings/voice-server");
  else if (model.setup === "groq") router.push("/settings/groq");
  else if (model.setup === "elevenlabs") router.push("/settings/elevenlabs");
  else if (model.setup === "supertonic" || model.setup === "phone-recognizer")
    router.push({ pathname: "/settings/voice-model-setup", params: { model: model.setup } });
}

function download(model: VoiceModel, onError: ModelFailure) {
  const files = model.download;
  if (!files) return;
  void haptics.selection();
  void files.download().then(() => {
    if (files.useModel.getState().phase === "ready")
      void saveChoice(model).catch((cause: unknown) => onError("choose", cause));
  });
}

function remove(model: VoiceModel, onError: ModelFailure) {
  const files = model.download;
  if (!files) return;
  const { t } = currentText();
  const listen = model.kind === "listen";
  showConfirmSheet(
    t(listen ? "mobile.settings.voice.recognition.removeTitle" : "mobile.settings.voice.supertonic.removeTitle"),
    t(listen ? "mobile.settings.voice.recognition.removeBody" : "mobile.settings.voice.supertonic.removeBody"),
    [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("mobile.settings.voice.supertonic.remove"),
        style: "destructive",
        onPress: () => void files.remove().catch((cause: unknown) => onError("remove", cause)),
      },
    ],
  );
}

function SpeedBars({ speed }: { speed: number }) {
  const { ink, muted } = useColors();
  return (
    <View className="flex-row items-end gap-[2px]">
      {[1, 2, 3, 4].map((bar) => (
        <View
          key={bar}
          style={{
            width: 3,
            height: 3 + bar * 2.5,
            borderRadius: 1.5,
            backgroundColor: bar <= speed ? ink : muted,
            opacity: bar <= speed ? 1 : 0.35,
          }}
        />
      ))}
    </View>
  );
}

function GradePair({ label, grade }: { label: string; grade: GradeValue }) {
  return (
    <View className="flex-row items-baseline gap-[3px]">
      <Typography type="body-xs" className="text-[11px] text-grouped-secondary">
        {label}
      </Typography>
      <Typography type="body-sm" className={`w-[20px] font-semibold ${gradeTone(grade)}`}>
        {gradeLabel(grade)}
      </Typography>
    </View>
  );
}

function Grades({ model, languages }: { model: VoiceModel; languages: readonly string[] }) {
  const { t } = useText();
  const label = languages
    .map((code) => `${localeName(code, t) ?? code}: ${gradeAccessibility(model.grade(code), t)}`)
    .join(", ");
  if (languages.length > 2)
    return (
      <View accessible accessibilityLabel={label}>
        <GradePair label={t("mobile.settings.voice.models.allLanguages")} grade={weakestGrade(model, languages)} />
      </View>
    );
  return (
    <View accessible accessibilityLabel={label} className="flex-row items-baseline gap-3">
      {languages.map((code) => (
        <GradePair key={code} label={code.toUpperCase()} grade={model.grade(code)} />
      ))}
    </View>
  );
}

function PlaceIcon({ model }: { model: VoiceModel }) {
  const { muted } = useColors();
  const Icon = model.place === "cloud" ? Cloud : model.place === "server" ? Server : Smartphone;
  return <Icon size={18} color={muted} />;
}

function Leading({ model }: { model: VoiceModel }) {
  const { accent, danger, muted } = useColors();
  const { state, ready, inUse } = useModelRow(model);
  return (
    <View className="items-center justify-center" style={{ width: LEADING }}>
      {state.phase === "downloading" ? (
        <Spinner size="sm" />
      ) : state.phase === "error" ? (
        <CircleAlert size={20} color={danger} />
      ) : inUse ? (
        <CircleCheck size={20} color={accent} />
      ) : !ready ? (
        <CircleArrowDown size={20} color={muted} />
      ) : (
        <PlaceIcon model={model} />
      )}
    </View>
  );
}

function TextAction({
  label,
  tone,
  icon,
  disabled = false,
  onPress,
}: {
  label: string;
  tone: "accent" | "danger" | "muted";
  icon?: ReactNode;
  disabled?: boolean;
  onPress: () => void;
}) {
  const color =
    tone === "accent" ? "text-accent-text" : tone === "danger" ? "text-danger-text" : "text-grouped-secondary";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={10}
      onPress={onPress}
      className="flex-row items-center gap-1"
      style={{ opacity: disabled ? 0.4 : 1 }}
    >
      {icon}
      <Typography type="body-sm" className={`font-medium ${color}`}>
        {label}
      </Typography>
    </Pressable>
  );
}

function ProgressBar({ progress }: { progress: number }) {
  const reduced = useReducedMotion();
  const value = useSharedValue(progress);
  useEffect(() => {
    value.set(reduced ? progress : withTiming(progress, { duration: 240 }));
  }, [progress, reduced, value]);
  const style = useAnimatedStyle(() => ({ width: `${value.get() * 100}%` }));
  return (
    <View className="h-1 overflow-hidden rounded-full bg-grouped-border">
      <Animated.View className="h-1 rounded-full bg-accent" style={style} />
    </View>
  );
}

function ModelDetails({
  model,
  languages,
  onError,
}: {
  model: VoiceModel;
  languages: readonly string[];
  onError: ModelFailure;
}) {
  const { t, format } = useText();
  const reduced = useReducedMotion();
  const { muted, accent } = useColors();
  const { state, ready, unsupported, needsSetup, inUse } = useModelRow(model);
  const size =
    model.place === "builtIn"
      ? t("mobile.settings.voice.models.builtIn")
      : model.place === "phone" && model.download
        ? format.fileSize(model.download.bytes)
        : null;
  const place =
    model.place === "cloud"
      ? t("mobile.settings.voice.models.cloud")
      : model.place === "server"
        ? t("mobile.settings.voice.models.server")
        : t("mobile.settings.voice.models.onPhone");
  const meta = [size, place].filter((part): part is string => part !== null).join(" · ");
  const removable = model.download !== null && ready && !inUse;
  const hasSetup = model.setup !== undefined && ready;
  const downloading = state.phase === "downloading";
  const action = unsupported ? null : downloading ? (
    <TextAction
      label={t("mobile.settings.voice.stop")}
      tone="muted"
      icon={<Square size={12} color={muted} />}
      onPress={() => model.download?.cancel()}
    />
  ) : inUse ? (
    <Typography type="body-sm" className="font-medium text-accent-text">
      {t("mobile.settings.voice.models.inUse")}
    </Typography>
  ) : needsSetup ? (
    <TextAction label={t("mobile.settings.voice.models.setUp")} tone="accent" onPress={() => openSetup(model)} />
  ) : ready ? (
    <TextAction label={t("mobile.settings.voice.models.use")} tone="accent" onPress={() => choose(model, onError)} />
  ) : (
    <TextAction
      label={state.phase === "error" ? t("common.tryAgain") : t("mobile.settings.voice.supertonic.download")}
      tone="accent"
      icon={<CircleArrowDown size={14} color={accent} />}
      disabled={state.phase === "unknown"}
      onPress={() => download(model, onError)}
    />
  );
  return (
    <Animated.View
      entering={reduced ? undefined : FadeIn.duration(180)}
      exiting={reduced ? undefined : FadeOut.duration(120)}
      className="gap-1 pt-1"
      style={{ paddingLeft: LEADING + 12 }}
    >
      {languages.length > 2 ? (
        <View className="flex-row flex-wrap pt-1">
          {languages.map((code) => {
            const grade = model.grade(code);
            return (
              <View key={code} className="w-1/2 flex-row items-baseline gap-2 py-[2px] pr-4">
                <Typography type="body-xs" numberOfLines={1} className="flex-1 text-grouped-secondary">
                  {localeName(code, t) ?? code}
                </Typography>
                <Typography type="body-xs" className={`font-semibold ${gradeTone(grade)}`}>
                  {gradeLabel(grade)}
                </Typography>
              </View>
            );
          })}
        </View>
      ) : null}
      <View className="min-h-9 flex-row items-center gap-3">
        <View className="flex-1 flex-row flex-wrap items-center gap-x-3">
          <Typography type="body-xs" className="text-grouped-secondary">
            {meta}
          </Typography>
          {removable ? (
            <TextAction
              label={t("mobile.settings.voice.supertonic.remove")}
              tone="danger"
              onPress={() => remove(model, onError)}
            />
          ) : null}
          {hasSetup && !needsSetup ? (
            <TextAction
              label={t("mobile.settings.voice.models.setUp")}
              tone="accent"
              onPress={() => openSetup(model)}
            />
          ) : null}
        </View>
        <View className={`flex-row ${downloading ? "justify-end" : ""}`} style={{ width: METRICS_WIDTH }}>
          {action}
        </View>
      </View>
      {downloading ? (
        <View className="gap-1 pb-1">
          <ProgressBar progress={state.progress} />
          <Typography type="body-xs" className="text-grouped-secondary">
            {t("mobile.settings.voice.supertonic.downloading", { percent: format.percent(state.progress) })}
          </Typography>
        </View>
      ) : state.phase === "error" ? (
        <Typography type="body-xs" className="pb-1 text-danger-text">
          {t(
            state.failure === "verify"
              ? "mobile.settings.voice.supertonic.verifyFailed"
              : "mobile.settings.voice.supertonic.downloadFailed",
          )}
        </Typography>
      ) : null}
    </Animated.View>
  );
}

function ModelRow({
  model,
  languages,
  open,
  onToggle,
  onError,
}: {
  model: VoiceModel;
  languages: readonly string[];
  open: boolean;
  onToggle: () => void;
  onError: ModelFailure;
}) {
  const { t } = useText();
  const reduced = useReducedMotion();
  const { inUse, unsupported } = useModelRow(model);
  const name = model.name(t);
  const description = unsupported ? t("mobile.settings.voice.recognition.parakeetUnsupported") : t(model.description);
  return (
    <Animated.View layout={reduced ? undefined : LinearTransition.duration(220)}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open, selected: inUse }}
        accessibilityLabel={`${name}. ${description}. ${t("mobile.settings.voice.models.speed")}: ${t(SPEED_WORDS[model.speed])}`}
        onPress={onToggle}
        className="px-4 py-[10px]"
      >
        <View className="flex-row items-center gap-3">
          <Leading model={model} />
          <View className="flex-1">
            <View className="flex-row items-center gap-3">
              <View className="flex-1 flex-row items-center gap-2">
                <Typography.Paragraph numberOfLines={1} className="shrink font-medium">
                  {name}
                </Typography.Paragraph>
                {model.badge ? (
                  <View className="rounded-full border border-grouped-border px-[6px] py-px">
                    <Typography type="body-xs" className="text-[11px] text-grouped-secondary">
                      {t(BADGES[model.badge])}
                    </Typography>
                  </View>
                ) : null}
              </View>
              <View style={{ width: METRICS_WIDTH }}>
                <Grades model={model} languages={languages} />
              </View>
            </View>
            <View className="flex-row items-center gap-3">
              <Typography
                type="body-sm"
                numberOfLines={open ? undefined : 1}
                className={`flex-1 ${unsupported ? "text-danger-text" : "text-grouped-secondary"}`}
              >
                {description}
              </Typography>
              <View className="flex-row items-end gap-[6px]" style={{ width: METRICS_WIDTH }}>
                <Typography type="body-xs" className="text-[11px] leading-[11px] text-grouped-secondary">
                  {t("mobile.settings.voice.models.speed")}
                </Typography>
                <View style={{ paddingBottom: 2 }}>
                  <SpeedBars speed={model.speed} />
                </View>
              </View>
            </View>
          </View>
        </View>
        {open ? <ModelDetails model={model} languages={languages} onError={onError} /> : null}
      </Pressable>
    </Animated.View>
  );
}

function matches(model: VoiceModel, words: readonly string[], t: MobileTranslate): boolean {
  if (words.length === 0) return true;
  const haystack = `${model.name(t)} ${t(model.description)}`.toLocaleLowerCase();
  return words.every((word) => haystack.includes(word));
}

function useFilteredModels(kind: VoiceModelKind, filter: Filter, words: readonly string[]) {
  const { t } = useText();
  const languages = usePreferredLanguages();
  const models = useMemo(() => voiceModels(kind), [kind]);
  return models
    .filter((model) => matches(model, words, t))
    .filter((model) => {
      if (filter === "phone") return model.place === "phone" || model.place === "builtIn";
      if (filter === "cloud") return model.place === "cloud" || model.place === "server";
      return true;
    })
    .sort((a, b) => languageScore(b, languages) - languageScore(a, languages));
}

export function VoiceModelsScreen() {
  const { kind: param } = useLocalSearchParams<{ kind?: string }>();
  const kind: VoiceModelKind = param === "speak" ? "speak" : "listen";
  const { t } = useText();
  const languages = usePreferredLanguages();
  const languageText = useLanguageListText(languages);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<{ text: string; cause: unknown } | null>(null);
  const words = search.trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean);
  useEffect(() => {
    checkRecognitionModels();
  }, []);
  const onError: ModelFailure = (action, cause) => {
    setError({
      text: t(action === "remove" ? "mobile.settings.voice.removeFailed" : "mobile.settings.voice.models.chooseFailed"),
      cause,
    });
    void haptics.notification("error");
  };
  const shown = useFilteredModels(kind, filter, words);
  const suggested = words.length > 0 ? [] : shown.filter((model) => suitsLanguages(model, languages));
  const other = shown.filter((model) => !suggested.includes(model));
  const rows = (models: readonly VoiceModel[]) =>
    models.map((model) => (
      <ModelRow
        key={model.id}
        model={model}
        languages={languages}
        open={open === model.id}
        onError={onError}
        onToggle={() => {
          void haptics.selection();
          setOpen((current) => (current === model.id ? null : model.id));
        }}
      />
    ));
  const title = t(kind === "listen" ? "mobile.settings.voice.recognition.title" : "mobile.settings.voice.engine.title");
  const placeholder = t("mobile.settings.voice.models.search");
  return (
    <SettingsContent>
      <Stack.Screen options={{ title }} />
      <HeaderChoiceMenu
        label={t("mobile.settings.voice.models.filter")}
        choices={[
          { value: "all", label: t("mobile.settings.voice.models.filterAll") },
          { value: "phone", label: t("mobile.settings.voice.models.onPhone") },
          { value: "cloud", label: t("mobile.settings.voice.models.cloud") },
        ]}
        value={filter}
        onChange={(next: Filter) => {
          setOpen(null);
          setFilter(next);
        }}
      />
      {isIOS ? (
        <Stack.SearchBar
          placeholder={placeholder}
          autoCapitalize="none"
          hideWhenScrolling={false}
          hideNavigationBar={false}
          onChangeText={(event) => setSearch(event.nativeEvent.text)}
          onCancelButtonPress={() => setSearch("")}
        />
      ) : (
        <SheetFormField
          label={placeholder}
          hideLabel
          appearance="soft"
          placeholder={placeholder}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          value={search}
          onChangeText={setSearch}
        />
      )}
      {words.length === 0 ? (
        <View className="gap-2">
          <Typography type="body-xs" numberOfLines={1} className="px-4 text-grouped-secondary">
            {t("mobile.settings.voice.models.suggested", { languages: languageText })}
          </Typography>
          {suggested.length > 0 ? (
            <SettingsSection>{rows(suggested)}</SettingsSection>
          ) : (
            <SettingsNote>{t("mobile.settings.voice.models.noSuggested")}</SettingsNote>
          )}
        </View>
      ) : null}
      {other.length > 0 ? (
        <SettingsSection
          title={t(words.length > 0 ? "mobile.settings.voice.models.results" : "mobile.settings.voice.models.other")}
          footer={t("mobile.settings.voice.models.gradeHelp")}
        >
          {rows(other)}
        </SettingsSection>
      ) : words.length > 0 ? (
        <SettingsNote>{t("mobile.settings.voice.models.noMatches")}</SettingsNote>
      ) : null}
      <SaveError error={error?.text ?? null} cause={error?.cause} className="px-4" />
    </SettingsContent>
  );
}
