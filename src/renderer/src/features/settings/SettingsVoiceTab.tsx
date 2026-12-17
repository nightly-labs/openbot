import {
  AUTOMATIC_VOICE_LANGUAGE,
  CODEX_LIVE_VOICES,
  type CodexLiveVoice,
  cloudSpeechModel,
  type DictationKeyProvider,
  ELEVENLABS_SPEECH_VOICES,
  ELEVENLABS_VOICE_MODEL_ID,
  GEMINI_LIVE_PROVIDER_NAME,
  isElevenLabsSpeechVoice,
  isSpeechVoice,
  isVoiceModelId,
  isVoiceTurnPause,
  isXaiSpeechVoice,
  LOCAL_SERVER_ID,
  modelLanguage,
  SPEECH_MODEL,
  SPEECH_MODEL_ID,
  SPEECH_SPEEDS,
  SPEECH_VOICES,
  type SpeechKeyProvider,
  type SpeechModelId,
  type SpeechVoice,
  VOICE_KEY_PROVIDER_NAMES,
  VOICE_MODELS,
  VOICE_TURN_PAUSE_LIMITS,
  VOICE_TURN_PAUSES,
  type VoiceLanguage,
  type VoiceModelId,
  type VoiceModelInfo,
  WHISPER_LANGUAGES,
  whisperModelBytes,
  XAI_SPEECH_VOICES,
} from "@openbot/contracts/ipc";
import { shortVoiceServerModel, voiceServerHost } from "@openbot/contracts/voice-server";
import type { AppTextKey } from "@openbot/i18n";
import {
  Button,
  buttonVariants,
  Input,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  Pencil,
  Play,
  Popover,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SettingsSection,
  Stop,
  SwitchField,
} from "@openbot/ui";
import { TalkKeyRecorder } from "@openbot/ui/features/settings/TalkKeyRecorder";
import { useText } from "@openbot/ui/text";
import { createMemo, createSignal, createStore, Show } from "solid-js";
import { setVoiceTalkKey, useVoiceTalkKey } from "../conversation/voice-talk-key";
import type { CodexLiveAccess } from "../speech/codex-live-access";
import { type LiveVoiceAccountChoice, LiveVoiceAccountRow } from "./LiveVoiceAccountRow";
import { MeetModelSetting } from "./MeetModelSetting";
import type { SettingsVoiceStore } from "./settings-voice-store";
import { VoiceLanguagesDialog } from "./VoiceLanguagesDialog";
import { ChoiceSegments, type ModelState, VoiceModelCard, VoiceModelSheet } from "./VoiceModelPicker";
import { type ModelDownload, ModelDownloadToasts, VoiceKeyRow } from "./VoiceModelRow";
import { VoiceServerDialog } from "./VoiceServerDialog";
import {
  type CatalogModel,
  defaultPreferredLanguages,
  listenModel,
  type ModelKind,
  SPEAK_MODELS,
  VOICE_LANGUAGE_NAME,
} from "./voice-model-catalog";

const VOICE_OPTIONS: Record<"local" | SpeechKeyProvider, string[]> = {
  local: [...SPEECH_VOICES],
  elevenlabs: [...ELEVENLABS_SPEECH_VOICES],
  xai: [...XAI_SPEECH_VOICES],
};

const FIXED_LANGUAGE: Partial<Record<VoiceModelInfo["id"], { language: VoiceLanguage; description: AppTextKey }>> = {
  "parakeet-ultra": { language: AUTOMATIC_VOICE_LANGUAGE, description: "settings.voice.language.findsItself" },
  "qwen3-asr-0.6b": { language: AUTOMATIC_VOICE_LANGUAGE, description: "settings.voice.language.findsItself" },
  "sense-voice-small": { language: AUTOMATIC_VOICE_LANGUAGE, description: "settings.voice.language.findsItself" },
  "zipformer-thai": { language: "th", description: "settings.voice.language.thaiOnly" },
  "lomasub-open": { language: "th", description: "settings.voice.language.lomasubThaiOnly" },
  "parakeet-unified-en-0.6b": { language: "en", description: "settings.voice.language.parakeetUnifiedEnglishOnly" },
  "bark-3.0-plus": { language: "en", description: "settings.voice.language.englishOnly" },
};

function flagFor(language: VoiceLanguage): string {
  if (language === AUTOMATIC_VOICE_LANGUAGE) return "🌐";
  try {
    const region = new Intl.Locale(language === "jw" ? "jv" : language).maximize().region;
    if (region && /^[A-Z]{2}$/u.test(region))
      return String.fromCodePoint(...[...region].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));
  } catch {}
  return "🌐";
}

type LiveVoiceChoice = CodexLiveVoice | "automatic";

function pauseMilliseconds(input: string, digits: ReadonlyMap<string, string>): number | null {
  const seconds = input
    .trim()
    .replace(/./gu, (character) => digits.get(character) ?? character)
    .replace(/[,٫]/u, ".");
  if (!/^(?:\d+(?:\.\d{0,3})?|\.\d{1,3})$/u.test(seconds)) return null;
  const ms = Math.round(Number(seconds) * 1_000);
  return isVoiceTurnPause(ms) ? ms : null;
}

function VoicePauseControl(props: {
  value: number | undefined;
  mount: HTMLElement | undefined;
  onChange: (ms: number) => void;
}) {
  const { t, format } = useText();
  const [draft, setDraft] = createSignal<string | null>(null);
  const preset = () => VOICE_TURN_PAUSES.find((ms) => ms === props.value);
  const seconds = (ms: number) => format.number(ms / 1_000);
  const label = (ms: number) => t("settings.voice.pause.seconds", { seconds: seconds(ms) });
  const custom = () => props.value !== undefined && preset() === undefined;
  const triggerText = () =>
    custom() && props.value !== undefined ? label(props.value) : t("settings.voice.pause.custom");
  const digits = createMemo(() => {
    const map = new Map<string, string>();
    for (let digit = 0; digit < 10; digit++) {
      map.set(format.number(digit), String(digit));
      map.set(String.fromCharCode(0x660 + digit), String(digit));
    }
    return map;
  });
  const parsed = createMemo(() => pauseMilliseconds(draft() ?? "", digits()));
  let input: HTMLInputElement | undefined;

  function save() {
    const ms = parsed();
    if (ms === null) return;
    setDraft(null);
    if (ms !== props.value) props.onChange(ms);
  }

  return (
    <ItemActions class="voice-pause-actions">
      <ChoiceSegments
        label={t("settings.voice.pause.title")}
        value={preset() ?? null}
        disabled={props.value === undefined}
        options={VOICE_TURN_PAUSES.map((ms) => ({ value: ms, label: label(ms) }))}
        onChange={props.onChange}
      />
      <Popover.Root
        modal
        open={draft() !== null}
        onOpenChange={(open) => setDraft(open && props.value !== undefined ? seconds(props.value) : null)}
        placement="bottom-end"
        gutter={6}
      >
        <Popover.Trigger
          class={buttonVariants({ variant: "outline", size: "sm" })}
          disabled={props.value === undefined}
        >
          {triggerText()}
          <Show when={custom()}>
            <Pencil aria-hidden="true" />
          </Show>
        </Popover.Trigger>
        <Popover.Portal mount={props.mount ?? document.body}>
          <Popover.Content
            class="ui-popover-menu-surface voice-pause-popover"
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              input?.focus({ preventScroll: true });
              input?.select();
            }}
          >
            <Popover.Title class="voice-pause-title">{t("settings.voice.pause.title")}</Popover.Title>
            <Input
              ref={(element) => {
                input = element;
              }}
              type="text"
              inputmode="decimal"
              size="sm"
              aria-label={t("settings.voice.pause.title")}
              value={draft() ?? ""}
              invalid={parsed() === null}
              onValueChange={setDraft}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || event.isComposing) return;
                event.preventDefault();
                save();
              }}
            />
            <Popover.Description class="voice-pause-range">
              {t("settings.voice.pause.range", {
                min: seconds(VOICE_TURN_PAUSE_LIMITS.minimum),
                max: seconds(VOICE_TURN_PAUSE_LIMITS.maximum),
              })}
            </Popover.Description>
            <div class="voice-pause-buttons">
              <Button type="button" size="sm" variant="ghost" onClick={() => setDraft(null)}>
                {t("common.cancel")}
              </Button>
              <Button type="button" size="sm" disabled={parsed() === null} onClick={save}>
                {t("common.save")}
              </Button>
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </ItemActions>
  );
}

interface SettingsVoiceTabProps {
  meetEnabled?: boolean | undefined;
  store: SettingsVoiceStore;
  selectMount: HTMLElement | undefined;
  codexLiveAccess?: CodexLiveAccess | undefined;
  onConnectCodex?: (() => void) | undefined;
  liveVoiceAccount?: LiveVoiceAccountChoice | undefined;
  platform?: "darwin" | "win32" | "linux" | undefined;
}

export function SettingsVoiceTab(props: SettingsVoiceTabProps) {
  const { t, format } = useText();
  const talkKey = useVoiceTalkKey(() => props.platform);
  const [panel, setPanel] = createStore<{ sheet: ModelKind | null; languages: boolean; server: boolean }>({
    sheet: null,
    languages: false,
    server: false,
  });
  const settings = () => props.store.state.settings;
  const activeModel = () => VOICE_MODELS.find((model) => model.id === settings()?.modelId);
  const shownModels = createMemo(() =>
    VOICE_MODELS.filter(
      (model) =>
        model.kind === "cloud" ||
        !model.retired ||
        settings()?.modelId === model.id ||
        (props.store.state.statuses[model.id]?.phase ?? "missing") !== "missing",
    ),
  );
  const listenModels = createMemo(() => shownModels().map(listenModel));
  const preferredLanguages = createMemo(
    () => settings()?.preferredLanguages ?? defaultPreferredLanguages([format.locale, ...navigator.languages]),
  );
  const server = () => props.store.state.server;
  const serverDictates = () => server()?.routes.dictation === true;
  const serverSpeaks = () => server()?.routes.speech === true;
  const serverSpeakNote = () => {
    if (!serverSpeaks()) return undefined;
    return speech().settings?.readReplies
      ? t("settings.voice.speech.serverSpeaks")
      : t("settings.voice.speech.serverVoice");
  };
  const fixedLanguage = () => {
    const model = activeModel();
    return model && !model.supportsLanguage && !serverDictates() ? FIXED_LANGUAGE[model.id] : undefined;
  };
  const parakeetFindsLanguage = () => !serverDictates() && settings()?.modelId === "parakeet-tdt-0.6b-v3";
  const modelLanguages = createMemo(() => (serverDictates() ? undefined : activeModel()?.languages));
  const shownLanguage = (): VoiceLanguage | null => {
    if (parakeetFindsLanguage()) return AUTOMATIC_VOICE_LANGUAGE;
    const fixed = fixedLanguage();
    if (fixed) return fixed.language;
    const model = activeModel();
    const saved = settings()?.language;
    if (!saved) return null;
    return model && !serverDictates() ? modelLanguage(model, saved) : saved;
  };
  const languageDescription = (): string => {
    if (parakeetFindsLanguage())
      return t("settings.voice.language.parakeetChoose", { size: format.fileSize(whisperModelBytes()) });
    const fixed = fixedLanguage();
    if (fixed) return t(fixed.description);
    return t(modelLanguages() ? "settings.voice.language.modelLanguages" : "settings.voice.language.description");
  };
  const languageLocked = () =>
    !settings() || (!serverDictates() && activeModel()?.supportsLanguage === false && !parakeetFindsLanguage());
  const chooseLanguage = (language: VoiceLanguage) => {
    if (parakeetFindsLanguage()) props.store.useModelForLanguage("whisper-turbo", language);
    else props.store.setLanguage(language);
  };
  const languageName = (language: VoiceLanguage) =>
    language === AUTOMATIC_VOICE_LANGUAGE ? t("settings.voice.language.automatic") : t(VOICE_LANGUAGE_NAME[language]);
  const languageOptions = createMemo((): VoiceLanguage[] => {
    const collator = new Intl.Collator(format.locale);
    const own = modelLanguages();
    const languages = own ?? WHISPER_LANGUAGES;
    const names = new Map(languages.map((language) => [language, languageName(language)]));
    const sorted = [...languages].sort((left, right) =>
      collator.compare(names.get(left) ?? left, names.get(right) ?? right),
    );
    return own ? sorted : [AUTOMATIC_VOICE_LANGUAGE, ...sorted];
  });
  const preferredText = () => format.list(preferredLanguages().map((language) => t(VOICE_LANGUAGE_NAME[language])));

  const speech = () => props.store.state.speech;
  const voiceName = (voice: SpeechVoice) =>
    t(voice.startsWith("F") ? "settings.voice.speech.voice.female" : "settings.voice.speech.voice.male", {
      number: voice.slice(1),
    });

  const elevenLabsKeySaved = () => props.store.state.statuses[ELEVENLABS_VOICE_MODEL_ID]?.phase === "ready";
  const cloudProvider = (): DictationKeyProvider | undefined => {
    const model = activeModel();
    return model?.kind === "cloud" ? model.provider : undefined;
  };
  const cloudKeySaved = () => {
    const id = settings()?.modelId;
    return id ? props.store.state.statuses[id]?.phase === "ready" : false;
  };
  const saveCloudKey = (provider: DictationKeyProvider, key: string) =>
    provider === "elevenlabs"
      ? props.store.saveSpeechApiKey(provider, key)
      : props.store.saveDictationApiKey(provider, key);
  const removeCloudKey = (provider: DictationKeyProvider) =>
    void (provider === "elevenlabs"
      ? props.store.removeSpeechApiKey(provider)
      : props.store.removeDictationApiKey(provider));

  const listenState = (id: VoiceModelId): ModelState => {
    const status = props.store.state.statuses[id] ?? null;
    const chosen = settings()?.modelId === id;
    if (VOICE_MODELS.find((model) => model.id === id)?.kind === "cloud")
      return { phase: null, progress: null, message: null, chosen, needsKey: status?.phase !== "ready" };
    return {
      phase: status?.phase ?? null,
      progress: status?.progress ?? null,
      message: status?.message ?? null,
      chosen,
      needsKey: false,
    };
  };
  const activeListen = (): CatalogModel<VoiceModelId> | undefined => {
    const model = activeModel();
    return model ? listenModel(model) : undefined;
  };
  const downloads = createMemo((): ModelDownload[] => {
    const local: ModelDownload[] = VOICE_MODELS.flatMap((model) => {
      const status = props.store.state.statuses[model.id];
      return model.kind === "local" && status
        ? [{ id: model.id, name: model.name, progress: status.progress ?? 0, ready: status.phase === "ready" }]
        : [];
    });
    const status = speech().status;
    if (status?.modelId === SPEECH_MODEL_ID)
      local.push({
        id: SPEECH_MODEL_ID,
        name: SPEECH_MODEL.name,
        progress: status.progress ?? 0,
        ready: status.phase === "ready",
      });
    return local;
  });
  const running = createMemo(() => {
    const ids = VOICE_MODELS.filter((model) => props.store.state.statuses[model.id]?.phase === "downloading").map(
      (model): string => model.id,
    );
    const status = speech().status;
    if (status?.modelId === SPEECH_MODEL_ID && status.phase === "downloading") ids.push(SPEECH_MODEL_ID);
    return ids;
  });
  const cancelDownload = (id: string) => {
    if (id === SPEECH_MODEL_ID) props.store.cancelSpeech();
    else if (isVoiceModelId(id)) props.store.cancel(id);
  };

  const speechModel = () => speech().settings?.modelId;
  const speechCloud = () => {
    const id = speechModel();
    return id ? cloudSpeechModel(id) : undefined;
  };
  const speechStatus = () => {
    const status = speech().status;
    return status && status.modelId === speechModel() ? status : null;
  };
  const speechReady = () => speechStatus()?.phase === "ready";
  const speechKeySaved = (provider: SpeechKeyProvider) =>
    provider === "elevenlabs" ? elevenLabsKeySaved() : speechStatus()?.phase === "ready";
  const speakState = (id: SpeechModelId): ModelState => {
    const chosen = speechModel() === id;
    const cloud = cloudSpeechModel(id);
    if (cloud) {
      const needsKey = chosen
        ? !speechKeySaved(cloud.provider)
        : cloud.provider === "elevenlabs" && !elevenLabsKeySaved();
      return { phase: null, progress: null, message: null, chosen, needsKey };
    }
    const status = chosen ? speechStatus() : null;
    return {
      phase: status?.phase ?? null,
      progress: status?.progress ?? null,
      message: status?.message ?? null,
      chosen,
      needsKey: false,
    };
  };
  const activeSpeak = () => SPEAK_MODELS.find((model) => model.id === speechModel());

  const voiceOptions = (): string[] => VOICE_OPTIONS[speechCloud()?.provider ?? "local"];
  const chosenVoice = (): string | null => {
    const saved = speech().settings;
    if (!saved) return null;
    const provider = speechCloud()?.provider;
    if (provider === "elevenlabs") return saved.elevenLabsVoice;
    if (provider === "xai") return saved.xaiVoice;
    return saved.voice;
  };
  const anyVoiceName = (voice: string) =>
    isSpeechVoice(voice) ? voiceName(voice) : voice.charAt(0).toUpperCase() + voice.slice(1);
  const chooseVoice = (voice: string) => {
    if (voice === chosenVoice()) return;
    if (isSpeechVoice(voice)) props.store.setSpeechVoice(voice);
    else if (isElevenLabsSpeechVoice(voice)) props.store.setElevenLabsVoice(voice);
    else if (isXaiSpeechVoice(voice)) props.store.setXaiVoice(voice);
  };

  const keyNeeded = (provider: DictationKeyProvider | SpeechKeyProvider) =>
    t("settings.voice.apiKey.needed", { provider: VOICE_KEY_PROVIDER_NAMES[provider] });
  const listenKeyNote = () => {
    const provider = cloudProvider();
    return provider && !cloudKeySaved() ? keyNeeded(provider) : undefined;
  };
  const speakKeyNote = () => {
    const provider = speechCloud()?.provider;
    return provider && !speechKeySaved(provider) ? keyNeeded(provider) : undefined;
  };
  const activeListenState = () => {
    const id = settings()?.modelId;
    return id ? listenState(id) : null;
  };
  const activeSpeakState = () => {
    const id = speechModel();
    return id ? speakState(id) : null;
  };
  const closeSheet = () =>
    setPanel((current) => {
      current.sheet = null;
    });

  const liveVoice = (): LiveVoiceChoice => speech().settings?.codexLiveVoice ?? "automatic";
  const liveVoiceName = (voice: LiveVoiceChoice) =>
    voice === "automatic" ? t("settings.voice.language.automatic") : voice.charAt(0).toUpperCase() + voice.slice(1);

  const LanguageLabel = (labelProps: { language: VoiceLanguage | undefined }) => (
    <Show when={labelProps.language}>
      {(language) => (
        <>
          <span aria-hidden="true">{flagFor(language())}</span> {languageName(language())}
        </>
      )}
    </Show>
  );

  return (
    <>
      <div class="voice-model-cards">
        <div data-settings-row="settings.voice.recognition.title">
          <VoiceModelCard
            kind="listen"
            model={activeListen()}
            state={activeListenState()}
            languages={preferredLanguages()}
            note={serverDictates() ? t("settings.voice.model.serverDictates") : undefined}
            noteAction={
              <Show when={activeModel()}>
                {(model) => (
                  <Button
                    variant="outline"
                    size="sm"
                    type="button"
                    aria-label={t("settings.voice.model.useLabel", { name: model().name })}
                    onClick={() => props.store.useModel(model().id)}
                  >
                    {t("settings.voice.model.use")}
                  </Button>
                )}
              </Show>
            }
            keyNote={listenKeyNote()}
            disabled={!settings()}
            onChange={() =>
              setPanel((current) => {
                current.sheet = "listen";
              })
            }
            onDownload={() => {
              const id = settings()?.modelId;
              if (id) props.store.download(id);
            }}
            onCancel={() => {
              const id = settings()?.modelId;
              if (id) props.store.cancel(id);
            }}
          />
        </div>
        <div data-settings-row="settings.voice.replyVoice.title">
          <VoiceModelCard
            kind="speak"
            model={activeSpeak()}
            state={activeSpeakState()}
            languages={preferredLanguages()}
            note={serverSpeakNote()}
            keyNote={speakKeyNote()}
            disabled={!speech().settings}
            onChange={() =>
              setPanel((current) => {
                current.sheet = "speak";
              })
            }
            onDownload={() => props.store.downloadSpeech()}
            onCancel={() => props.store.cancelSpeech()}
          />
        </div>
      </div>

      <SettingsSection
        data-settings-row="settings.voice.dictation.section"
        title={t("settings.voice.dictation.section")}
      >
        <ItemGroup class="settings-modal-card">
          <Item data-settings-row="settings.voice.languages.title" class="settings-modal-row">
            <ItemContent>
              <ItemTitle>{t("settings.voice.languages.title")}</ItemTitle>
              <ItemDescription>{t("settings.voice.languages.description")}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <span class="voice-languages-value">{preferredText()}</span>
              <Button
                variant="ghost"
                size="sm"
                type="button"
                aria-label={t("settings.voice.languages.edit")}
                disabled={!settings()}
                onClick={() =>
                  setPanel((current) => {
                    current.languages = true;
                  })
                }
              >
                {t("common.edit")}
              </Button>
            </ItemActions>
          </Item>
          <Item data-settings-row="settings.voice.language.section" class="settings-modal-row">
            <ItemContent>
              <ItemTitle>{t("settings.voice.language.section")}</ItemTitle>
              <ItemDescription>{languageDescription()}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Select<VoiceLanguage>
                class="settings-modal-select"
                options={languageOptions()}
                value={shownLanguage()}
                onChange={(next) => next && next !== shownLanguage() && chooseLanguage(next)}
                disabled={languageLocked()}
                placement="bottom-end"
                itemComponent={(selectProps) => (
                  <SelectItem item={selectProps.item}>
                    <LanguageLabel language={selectProps.item.rawValue} />
                  </SelectItem>
                )}
              >
                <SelectTrigger size="sm" aria-label={t("settings.voice.language.section")}>
                  <SelectValue<VoiceLanguage>>
                    {(state) => <LanguageLabel language={state.selectedOption()} />}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent mount={props.selectMount} />
              </Select>
            </ItemActions>
          </Item>
          <Show when={cloudProvider()} keyed>
            {(provider) => (
              <VoiceKeyRow
                providerName={VOICE_KEY_PROVIDER_NAMES[provider]}
                saved={cloudKeySaved()}
                onSave={(key) => saveCloudKey(provider, key)}
                onRemove={() => removeCloudKey(provider)}
              />
            )}
          </Show>
        </ItemGroup>
      </SettingsSection>

      <Show when={props.meetEnabled}>
        <MeetModelSetting serverId={LOCAL_SERVER_ID} callId={null} mount={props.selectMount} store={props.store} />
      </Show>

      <SettingsSection title={t("settings.voice.speech.section")}>
        <ItemGroup class="settings-modal-card">
          <SwitchField
            data-settings-row="settings.voice.speech.readReplies.title"
            checked={speech().settings?.readReplies ?? false}
            disabled={!speech().settings}
            onChange={(checked) => props.store.setReadReplies(checked)}
            label={t("settings.voice.speech.readReplies.title")}
            description={t("settings.voice.speech.readReplies.description")}
          />
          <Show when={!serverSpeaks()}>
            <Item data-settings-row="settings.voice.speech.voice.title" class="settings-modal-row">
              <ItemContent>
                <ItemTitle>{t("settings.voice.speech.voice.title")}</ItemTitle>
              </ItemContent>
              <ItemActions>
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  disabled={!speechReady()}
                  onClick={() => void props.store.listen(t("settings.voice.speech.sample"))}
                >
                  <Show when={speech().listening} fallback={<Play size={14} aria-hidden="true" />}>
                    <Stop size={14} aria-hidden="true" />
                  </Show>
                  {speech().listening ? t("settings.voice.speech.voice.stop") : t("settings.voice.speech.voice.listen")}
                </Button>
                <Select<string>
                  class="settings-modal-select"
                  options={voiceOptions()}
                  value={chosenVoice()}
                  onChange={(next) => next && chooseVoice(next)}
                  disabled={!speech().settings}
                  placement="bottom-end"
                  itemComponent={(selectProps) => (
                    <SelectItem item={selectProps.item}>{anyVoiceName(selectProps.item.rawValue)}</SelectItem>
                  )}
                >
                  <SelectTrigger size="sm" aria-label={t("settings.voice.speech.voice.title")}>
                    <SelectValue<string>>
                      {(state) => {
                        const voice = state.selectedOption();
                        return voice && anyVoiceName(voice);
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent mount={props.selectMount} />
                </Select>
              </ItemActions>
            </Item>
          </Show>
          <Item data-settings-row="settings.voice.speech.speed.title" class="settings-modal-row">
            <ItemContent>
              <ItemTitle>{t("settings.voice.speech.speed.title")}</ItemTitle>
            </ItemContent>
            <ItemActions>
              <ChoiceSegments
                label={t("settings.voice.speech.speed.title")}
                value={props.store.speechSpeed()}
                disabled={!speech().settings}
                options={SPEECH_SPEEDS.map((speed) => ({
                  value: speed,
                  label: t("chat.voice.speedValue", { speed: format.number(speed) }),
                }))}
                onChange={(speed) => props.store.setSpeechSpeed(speed)}
              />
            </ItemActions>
          </Item>
          <Show when={speechCloud()?.provider} keyed>
            {(provider) => (
              <VoiceKeyRow
                providerName={VOICE_KEY_PROVIDER_NAMES[provider]}
                saved={speechKeySaved(provider)}
                onSave={(key) => props.store.saveSpeechApiKey(provider, key)}
                onRemove={() => void props.store.removeSpeechApiKey(provider)}
              />
            )}
          </Show>
        </ItemGroup>
      </SettingsSection>

      <SettingsSection title={t("settings.voice.talk.section")}>
        <ItemGroup class="settings-modal-card">
          <Item data-settings-row="settings.voice.pause.title" class="settings-modal-row voice-pause-row">
            <ItemContent>
              <ItemTitle>{t("settings.voice.pause.title")}</ItemTitle>
              <ItemDescription>{t("settings.voice.pause.description")}</ItemDescription>
            </ItemContent>
            <VoicePauseControl
              value={speech().settings?.turnPauseMs}
              mount={props.selectMount}
              onChange={props.store.setTurnPause}
            />
          </Item>
          <Item data-settings-row="settings.voice.talkKey.title" class="settings-modal-row">
            <ItemContent>
              <ItemTitle>{t("settings.voice.talkKey.title")}</ItemTitle>
              <ItemDescription>{t("settings.voice.talkKey.description")}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <TalkKeyRecorder binding={talkKey()} onChange={(key) => setVoiceTalkKey(key, talkKey().platform)} />
            </ItemActions>
          </Item>
        </ItemGroup>
      </SettingsSection>

      <SettingsSection title={t("settings.voice.live.section")}>
        <ItemGroup class="settings-modal-card">
          <Show
            when={props.codexLiveAccess !== "signIn"}
            fallback={
              <Item data-settings-row="settings.voice.speech.codexLive.title" class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{t("settings.voice.speech.codexLive.title")}</ItemTitle>
                  <ItemDescription>{t("settings.voice.live.signIn")}</ItemDescription>
                </ItemContent>
                <Show when={props.onConnectCodex}>
                  {(connect) => (
                    <ItemActions>
                      <Button variant="outline" size="sm" type="button" onClick={() => connect()()}>
                        {t("settings.voice.server.connect")}
                      </Button>
                    </ItemActions>
                  )}
                </Show>
              </Item>
            }
          >
            <SwitchField
              data-settings-row="settings.voice.speech.codexLive.title"
              checked={speech().settings?.codexLive ?? false}
              disabled={!speech().settings}
              onChange={(checked) => props.store.setCodexLive(checked)}
              label={t("settings.voice.speech.codexLive.title")}
              description={t("settings.voice.speech.codexLive.description")}
            />
            <Item class="settings-modal-row">
              <ItemContent>
                <ItemTitle>{t("settings.voice.speech.voice.title")}</ItemTitle>
                <ItemDescription>{t("settings.voice.speech.voice.description")}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <Select<LiveVoiceChoice>
                  class="settings-modal-select"
                  options={["automatic", ...CODEX_LIVE_VOICES]}
                  value={liveVoice()}
                  onChange={(next) => next && props.store.setCodexLiveVoice(next === "automatic" ? null : next)}
                  disabled={!speech().settings?.codexLive}
                  placement="bottom-end"
                  itemComponent={(selectProps) => (
                    <SelectItem item={selectProps.item}>{liveVoiceName(selectProps.item.rawValue)}</SelectItem>
                  )}
                >
                  <SelectTrigger size="sm" aria-label={t("settings.voice.speech.voice.title")}>
                    <SelectValue<LiveVoiceChoice>>
                      {(state) => {
                        const voice = state.selectedOption();
                        return voice && liveVoiceName(voice);
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent mount={props.selectMount} />
                </Select>
              </ItemActions>
            </Item>
            <Show when={props.liveVoiceAccount}>
              {(choice) => (
                <LiveVoiceAccountRow
                  choice={choice()}
                  disabled={!speech().settings?.codexLive}
                  selectMount={props.selectMount}
                />
              )}
            </Show>
          </Show>
          <SwitchField
            data-settings-row="settings.voice.geminiLive.title"
            checked={speech().settings?.geminiLive ?? false}
            disabled={!speech().settings}
            onChange={(checked) => props.store.setGeminiLive(checked)}
            label={t("settings.voice.geminiLive.title")}
            description={t("settings.voice.geminiLive.description")}
          />
          <Show when={speech().settings?.geminiLive}>
            <VoiceKeyRow
              providerName={GEMINI_LIVE_PROVIDER_NAME}
              saved={props.store.state.geminiLiveKey}
              onSave={(key) => props.store.saveGeminiLiveKey(key)}
              onRemove={() => void props.store.removeGeminiLiveKey()}
            />
          </Show>
        </ItemGroup>
      </SettingsSection>

      <SettingsSection data-settings-row="settings.voice.server.section" title={t("settings.voice.server.section")}>
        <ItemGroup class="settings-modal-card">
          <Show
            when={server()}
            fallback={
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{t("settings.voice.server.title")}</ItemTitle>
                  <ItemDescription>{t("settings.voice.server.notSetUp")}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Button
                    variant="outline"
                    size="sm"
                    type="button"
                    onClick={() =>
                      setPanel((current) => {
                        current.server = true;
                      })
                    }
                  >
                    {t("settings.voice.server.setUp")}
                  </Button>
                </ItemActions>
              </Item>
            }
          >
            {(saved) => (
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{voiceServerHost(saved().address)}</ItemTitle>
                  <Show when={!serverDictates() && !serverSpeaks()}>
                    <ItemDescription>{t("settings.voice.server.notInUse")}</ItemDescription>
                  </Show>
                  <Show when={serverDictates()}>
                    <ItemDescription>
                      {t("settings.voice.server.dictationSummary", {
                        model: shortVoiceServerModel(saved().routes.transcriptionModel),
                      })}
                    </ItemDescription>
                  </Show>
                  <Show when={serverSpeaks()}>
                    <ItemDescription>
                      {t("settings.voice.server.speechSummary", {
                        model: shortVoiceServerModel(saved().routes.speechModel),
                        voice: saved().routes.voice ?? "",
                      })}
                    </ItemDescription>
                  </Show>
                </ItemContent>
                <ItemActions>
                  <Button
                    variant="ghost"
                    size="sm"
                    type="button"
                    onClick={() =>
                      setPanel((current) => {
                        current.server = true;
                      })
                    }
                  >
                    {t("common.edit")}
                  </Button>
                  <Button variant="ghost" size="sm" type="button" onClick={() => void props.store.saveServer(null)}>
                    {t("common.remove")}
                  </Button>
                </ItemActions>
              </Item>
            )}
          </Show>
        </ItemGroup>
      </SettingsSection>

      <Show when={panel.sheet === "listen"}>
        <VoiceModelSheet<VoiceModelId>
          kind="listen"
          models={listenModels()}
          languages={preferredLanguages()}
          state={listenState}
          onUse={(id) => {
            props.store.useModel(id);
            closeSheet();
          }}
          onDownload={(id) => props.store.download(id)}
          onCancel={(id) => props.store.cancel(id)}
          onRemove={(id) => props.store.remove(id)}
          onEditLanguages={() =>
            setPanel((current) => {
              current.languages = true;
            })
          }
          onClose={closeSheet}
        />
      </Show>
      <Show when={panel.sheet === "speak"}>
        <VoiceModelSheet<SpeechModelId>
          kind="speak"
          models={SPEAK_MODELS}
          languages={preferredLanguages()}
          state={speakState}
          onUse={(id) => {
            props.store.setSpeechModel(id);
            closeSheet();
          }}
          onDownload={() => props.store.downloadSpeech()}
          onCancel={() => props.store.cancelSpeech()}
          onRemove={() => props.store.removeSpeech()}
          onEditLanguages={() =>
            setPanel((current) => {
              current.languages = true;
            })
          }
          onClose={closeSheet}
        />
      </Show>
      <Show when={panel.languages}>
        <VoiceLanguagesDialog
          chosen={preferredLanguages()}
          onChange={(languages) => props.store.setPreferredLanguages(languages)}
          onClose={() =>
            setPanel((current) => {
              current.languages = false;
            })
          }
        />
      </Show>
      <ModelDownloadToasts downloads={downloads()} running={running()} onCancel={cancelDownload} />
      <Show when={panel.server}>
        <VoiceServerDialog
          saved={server()}
          probe={props.store.probeServer}
          onSave={props.store.saveServer}
          onClose={() =>
            setPanel((current) => {
              current.server = false;
            })
          }
        />
      </Show>
    </>
  );
}
