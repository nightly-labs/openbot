import { VOICE_KEY_PROVIDER_NAMES, type VoiceModelPhase, type WhisperLanguage } from "@openbot/contracts/ipc";
import {
  Badge,
  Button,
  CircleAlert,
  CircleArrowDown,
  CircleCheck,
  Cloud,
  Dialog,
  Download,
  Heading,
  IconButton,
  Input,
  Mic,
  Monitor,
  Progress,
  RadioGroup,
  RefreshCw,
  Search,
  Spinner,
  Square,
  Text,
  Volume2,
  X,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createMemo, createStore, For, Show } from "solid-js";
import {
  byLanguageFit,
  type CatalogModel,
  type GradeValue,
  type LanguageGrade,
  type ModelBadge,
  type ModelKind,
  type ModelSpeed,
  modelFullName,
  suitsLanguages,
  VOICE_LANGUAGE_NAME,
  weakestGrade,
} from "./voice-model-catalog";

export interface ModelState {
  phase: VoiceModelPhase | null;
  progress: number | null;
  message: string | null;
  chosen: boolean;
  needsKey: boolean;
}

type ModelFilter = "all" | "local" | "cloud";

const BADGE_TEXT = {
  recommended: "settings.voice.model.badge.recommended",
  fastest: "settings.voice.model.badge.fastest",
  accurate: "settings.voice.model.badge.accurate",
} as const satisfies Record<ModelBadge, string>;

const SPEED_TEXT = {
  1: "settings.voice.model.speed.slow",
  2: "settings.voice.model.speed.medium",
  3: "settings.voice.model.speed.fast",
  4: "settings.voice.model.speed.fastest",
} as const satisfies Record<ModelSpeed, string>;

const SPEED_STEPS: readonly ModelSpeed[] = [1, 2, 3, 4];
const MANY_LANGUAGES = 3;

function isUsable(state: ModelState): boolean {
  return (state.phase === null || state.phase === "ready") && !state.needsKey;
}

function gradeShown(grade: GradeValue): LanguageGrade | "—" {
  return grade ?? "—";
}

function ModelGrades(props: { model: CatalogModel; languages: readonly WhisperLanguage[] }) {
  const { t } = useText();
  const spoken = (grade: GradeValue) => grade ?? t("settings.voice.model.notSupported");
  const label = () =>
    props.languages
      .map((language) =>
        t("settings.voice.model.gradeLabel", {
          language: t(VOICE_LANGUAGE_NAME[language]),
          grade: spoken(props.model.grade(language)),
        }),
      )
      .join(", ");
  const pairs = () =>
    props.languages.length >= MANY_LANGUAGES
      ? [{ code: t("settings.voice.model.allLanguages"), grade: weakestGrade(props.model, props.languages) }]
      : props.languages.map((language) => ({ code: language.toUpperCase(), grade: props.model.grade(language) }));
  return (
    <span class="voice-model-grades" role="img" aria-label={label()}>
      <For each={pairs()}>
        {(pair) => (
          <span class="voice-model-grade" aria-hidden="true">
            <span class="voice-model-grade-code">{pair.code}</span>
            <span class={["voice-model-grade-value", { "voice-model-grade-missing": pair.grade === null }]}>
              {gradeShown(pair.grade)}
            </span>
          </span>
        )}
      </For>
    </span>
  );
}

function ModelSpeedBars(props: { speed: ModelSpeed }) {
  const { t } = useText();
  return (
    <span
      class="voice-model-speed"
      role="img"
      aria-label={t("settings.voice.model.speedLabel", { speed: t(SPEED_TEXT[props.speed]) })}
    >
      <span aria-hidden="true">{t("settings.voice.model.speed")}</span>
      <span class="voice-model-speed-bars" aria-hidden="true">
        <For each={SPEED_STEPS}>
          {(step) => <span class={["voice-model-speed-bar", { "voice-model-speed-bar-on": step <= props.speed }]} />}
        </For>
      </span>
    </span>
  );
}

function shownBadge(model: CatalogModel, languages: readonly WhisperLanguage[]): ModelBadge | null {
  if (model.badge === "recommended" && !suitsLanguages(model, languages)) return null;
  return model.badge;
}

function ModelBadges(props: { model: CatalogModel; languages: readonly WhisperLanguage[] }) {
  const { t } = useText();
  return (
    <>
      <Show when={shownBadge(props.model, props.languages)}>
        {(badge) => <Badge variant="outline">{t(BADGE_TEXT[badge()])}</Badge>}
      </Show>
      <Show when={props.model.isNew}>
        <Badge variant="primary-light">{t("settings.voice.model.badge.new")}</Badge>
      </Show>
    </>
  );
}

function PlaceIcon(props: { model: CatalogModel }) {
  return (
    <Show when={props.model.place === "local"} fallback={<Cloud aria-hidden="true" />}>
      <Monitor aria-hidden="true" />
    </Show>
  );
}

function usePlaceText() {
  const { t, format } = useText();
  return (model: CatalogModel): string => {
    if (model.place !== "local") return VOICE_KEY_PROVIDER_NAMES[model.place];
    const where = t("settings.voice.model.group.local");
    return model.bytes === null ? where : `${where} · ${format.fileSize(model.bytes)}`;
  };
}

function DownloadMeter(props: { name: string; progress: number | null }) {
  const { t, format } = useText();
  const value = () => props.progress ?? 0;
  return (
    <span class="voice-model-meter">
      <Progress value={value()} aria-label={t("settings.voice.model.progressLabel", { name: props.name })} />
      <Text variant="caption" tone="secondary" aria-live="polite">
        {format.percent(value() / 100, { maximumFractionDigits: 0 })}
      </Text>
    </span>
  );
}

interface VoiceModelCardProps {
  kind: ModelKind;
  model: CatalogModel | undefined;
  state: ModelState | null;
  languages: readonly WhisperLanguage[];
  note?: string | undefined;
  noteAction?: JSX.Element | undefined;
  keyNote?: string | undefined;
  disabled: boolean;
  onChange: () => void;
  onDownload: () => void;
  onCancel: () => void;
}

export function VoiceModelCard(props: VoiceModelCardProps) {
  const { t, format, errorMessage } = useText();
  const placeText = usePlaceText();
  const title = () =>
    t(props.kind === "listen" ? "settings.voice.recognition.title" : "settings.voice.replyVoice.title");
  const changeLabel = () =>
    t(props.kind === "listen" ? "settings.voice.recognition.changeLabel" : "settings.voice.replyVoice.changeLabel");
  const phase = () => props.state?.phase ?? null;
  const name = () => (props.model ? modelFullName(props.model) : "");
  return (
    <section class="voice-model-card" aria-label={title()}>
      <header class="voice-model-card-top">
        <span class="voice-model-card-icon" aria-hidden="true">
          <Show when={props.kind === "listen"} fallback={<Volume2 />}>
            <Mic />
          </Show>
        </span>
        <Text variant="label-sm" tone="secondary" class="voice-model-card-eyebrow">
          {title()}
        </Text>
        <Button
          variant="ghost"
          size="sm"
          type="button"
          aria-label={changeLabel()}
          disabled={props.disabled}
          onClick={() => props.onChange()}
        >
          {t("settings.voice.model.change")}
        </Button>
      </header>
      <Show when={props.model}>
        {(model) => (
          <>
            <div class="voice-model-card-name">
              <Heading as="h4" size="md">
                {name()}
              </Heading>
              <ModelBadges model={model()} languages={props.languages} />
            </div>
            <Text variant="caption" tone="secondary" class="voice-model-card-place">
              <PlaceIcon model={model()} />
              {placeText(model())}
            </Text>
            <div class="voice-model-card-foot">
              <Show
                when={!props.note}
                fallback={
                  <>
                    <Text variant="body-sm" tone="secondary">
                      {props.note}
                    </Text>
                    {props.noteAction}
                  </>
                }
              >
                <Show
                  when={phase() !== "downloading"}
                  fallback={
                    <>
                      <DownloadMeter name={name()} progress={props.state?.progress ?? null} />
                      <Button variant="ghost" size="sm" type="button" onClick={() => props.onCancel()}>
                        <Square aria-hidden="true" />
                        {t("common.cancel")}
                      </Button>
                    </>
                  }
                >
                  <Show
                    when={phase() !== "missing"}
                    fallback={
                      <>
                        <Text variant="body-sm" tone="secondary">
                          {t("settings.voice.model.size", { size: format.fileSize(model().bytes ?? 0) })}
                        </Text>
                        <Button
                          size="sm"
                          type="button"
                          aria-label={t("settings.voice.model.downloadLabel", { name: name() })}
                          disabled={props.disabled}
                          onClick={() => props.onDownload()}
                        >
                          <Download aria-hidden="true" />
                          {t("common.download")}
                        </Button>
                      </>
                    }
                  >
                    <Show
                      when={phase() !== "error"}
                      fallback={
                        <>
                          <Text variant="body-sm" tone="danger">
                            {errorMessage(props.state?.message ?? null, t("settings.voice.model.failed"))}
                          </Text>
                          <Button
                            variant="outline"
                            size="sm"
                            type="button"
                            aria-label={t("settings.voice.model.retryLabel", { name: name() })}
                            onClick={() => props.onDownload()}
                          >
                            <RefreshCw aria-hidden="true" />
                            {t("common.tryAgain")}
                          </Button>
                        </>
                      }
                    >
                      <Show
                        when={!props.keyNote}
                        fallback={
                          <Text variant="body-sm" tone="warning">
                            {props.keyNote}
                          </Text>
                        }
                      >
                        <ModelGrades model={model()} languages={props.languages} />
                        <ModelSpeedBars speed={model().speed} />
                      </Show>
                    </Show>
                  </Show>
                </Show>
              </Show>
            </div>
          </>
        )}
      </Show>
    </section>
  );
}

interface VoiceModelSheetProps<Id extends string> {
  kind: ModelKind;
  models: readonly CatalogModel<Id>[];
  languages: readonly WhisperLanguage[];
  state: (id: Id) => ModelState;
  onUse: (id: Id) => void;
  onDownload: (id: Id) => void;
  onCancel: (id: Id) => void;
  onRemove: (id: Id) => void;
  onEditLanguages: () => void;
  onClose: () => void;
}

export function VoiceModelSheet<Id extends string>(props: VoiceModelSheetProps<Id>) {
  const { t, format } = useText();
  const [view, setView] = createStore<{ search: string; filter: ModelFilter; open: string | null }>({
    search: "",
    filter: "all",
    open: null,
  });
  const title = () =>
    t(props.kind === "listen" ? "settings.voice.recognition.title" : "settings.voice.replyVoice.title");
  const words = () => view.search.trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean);
  const searching = () => words().length > 0;
  const shown = createMemo(() => {
    const filter = view.filter;
    const query = words();
    return byLanguageFit(props.models, props.languages)
      .filter((model) => filter === "all" || (filter === "local") === (model.place === "local"))
      .filter((model) => {
        const text = `${modelFullName(model)} ${t(model.description)}`.toLocaleLowerCase();
        return query.every((word) => text.includes(word));
      });
  });
  const suggested = () => (searching() ? [] : shown().filter((model) => suitsLanguages(model, props.languages)));
  const other = () => shown().filter((model) => !suggested().includes(model));
  const languageList = () => format.list(props.languages.map((language) => t(VOICE_LANGUAGE_NAME[language])));
  const row = (model: CatalogModel<Id>) => (
    <VoiceModelSheetRow
      model={model}
      languages={props.languages}
      state={props.state(model.id)}
      open={view.open === model.id}
      onToggle={() =>
        setView((current) => {
          current.open = current.open === model.id ? null : model.id;
        })
      }
      onUse={() => props.onUse(model.id)}
      onDownload={() => props.onDownload(model.id)}
      onCancel={() => props.onCancel(model.id)}
      onRemove={() => props.onRemove(model.id)}
    />
  );

  return (
    <Dialog.Root open onOpenChange={(next) => !next && props.onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay class="voice-model-sheet-backdrop">
          <Dialog.Content
            as="section"
            class="custom-provider-dialog voice-model-sheet"
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              if (event.currentTarget instanceof HTMLElement)
                event.currentTarget.querySelector<HTMLElement>("input")?.focus({ preventScroll: true });
            }}
          >
            <header class="custom-provider-header">
              <div class="custom-provider-title">
                <Dialog.Title as="h2" class="voice-model-sheet-title">
                  {title()}
                </Dialog.Title>
              </div>
              <IconButton
                class="custom-provider-close"
                label={t("common.close")}
                variant="ghost"
                onClick={props.onClose}
              >
                <X />
              </IconButton>
            </header>
            <div class="voice-model-sheet-tools">
              <span class="voice-model-search">
                <Search aria-hidden="true" />
                <Input
                  type="search"
                  size="sm"
                  value={view.search}
                  placeholder={t("settings.voice.model.search")}
                  aria-label={t("settings.voice.model.search")}
                  autocomplete="off"
                  spellcheck={false}
                  onValueChange={(search) =>
                    setView((current) => {
                      current.search = search;
                    })
                  }
                />
              </span>
              <ChoiceSegments<ModelFilter>
                label={t("settings.voice.model.filter")}
                value={view.filter}
                options={[
                  { value: "all", label: t("settings.voice.model.filter.all") },
                  { value: "local", label: t("settings.voice.model.filter.local") },
                  { value: "cloud", label: t("settings.voice.model.filter.cloud") },
                ]}
                onChange={(filter) =>
                  setView((current) => {
                    current.filter = filter;
                    current.open = null;
                  })
                }
              />
            </div>
            <div class="voice-model-sheet-body">
              <Show when={!searching()}>
                <div class="voice-model-sheet-heading">
                  <Text variant="caption" tone="secondary">
                    {t("settings.voice.model.suggested", { languages: languageList() })}
                  </Text>
                  <Button variant="link" size="xs" type="button" onClick={() => props.onEditLanguages()}>
                    {t("settings.voice.model.changeLanguages")}
                  </Button>
                </div>
                <Show
                  when={suggested().length > 0}
                  fallback={
                    <Text as="p" variant="body-sm" tone="secondary" class="voice-model-sheet-empty">
                      {t("settings.voice.model.noSuggested")}
                    </Text>
                  }
                >
                  <div class="voice-model-list">
                    <For each={suggested()}>{(model) => row(model)}</For>
                  </div>
                </Show>
              </Show>
              <Show
                when={other().length > 0}
                fallback={
                  <Show when={searching()}>
                    <Text as="p" variant="body-sm" tone="secondary" class="voice-model-sheet-empty">
                      {t("settings.voice.model.noMatches")}
                    </Text>
                  </Show>
                }
              >
                <div class="voice-model-sheet-heading">
                  <Text variant="caption" tone="secondary">
                    {t(searching() ? "settings.voice.model.results" : "settings.voice.model.other")}
                  </Text>
                </div>
                <div class="voice-model-list">
                  <For each={other()}>{(model) => row(model)}</For>
                </div>
              </Show>
              <Text as="p" variant="caption" tone="secondary" class="voice-model-sheet-help">
                {t("settings.voice.model.gradeHelp")}
              </Text>
            </div>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface VoiceModelSheetRowProps {
  model: CatalogModel;
  languages: readonly WhisperLanguage[];
  state: ModelState;
  open: boolean;
  onToggle: () => void;
  onUse: () => void;
  onDownload: () => void;
  onCancel: () => void;
  onRemove: () => void;
}

function VoiceModelSheetRow(props: VoiceModelSheetRowProps) {
  const { t, errorMessage } = useText();
  const placeText = usePlaceText();
  const name = () => modelFullName(props.model);
  const local = () => props.model.place === "local";
  const phase = () => props.state.phase;
  const inUse = () => props.state.chosen && isUsable(props.state);
  const placeName = () => (props.model.place === "local" ? "" : VOICE_KEY_PROVIDER_NAMES[props.model.place]);
  const needsFile = () => local() && (phase() === "missing" || phase() === "error");
  const removable = () => local() && phase() === "ready";
  return (
    <div class={["voice-model-row", { "voice-model-row-open": props.open }]}>
      <Button
        variant="ghost"
        type="button"
        class="voice-model-row-head"
        aria-expanded={props.open ? "true" : "false"}
        aria-label={`${name()}. ${t(props.model.description)}`}
        onClick={() => props.onToggle()}
      >
        <span
          class={[
            "voice-model-row-lead",
            { "voice-model-row-lead-on": inUse(), "voice-model-row-lead-error": phase() === "error" },
          ]}
        >
          <Show when={phase() !== "downloading"} fallback={<Spinner size="sm" />}>
            <Show when={phase() !== "error"} fallback={<CircleAlert aria-hidden="true" />}>
              <Show when={!inUse()} fallback={<CircleCheck aria-hidden="true" />}>
                <Show when={!needsFile()} fallback={<CircleArrowDown aria-hidden="true" />}>
                  <PlaceIcon model={props.model} />
                </Show>
              </Show>
            </Show>
          </Show>
        </span>
        <span class="voice-model-row-name">
          <span class="voice-model-row-title">{name()}</span>
          <ModelBadges model={props.model} languages={props.languages} />
        </span>
        <ModelGrades model={props.model} languages={props.languages} />
        <span class="voice-model-row-description">{t(props.model.description)}</span>
        <ModelSpeedBars speed={props.model.speed} />
      </Button>
      <Show when={props.open}>
        <div class="voice-model-row-detail">
          <Show when={props.languages.length >= MANY_LANGUAGES}>
            <dl class="voice-model-row-languages">
              <For each={props.languages}>
                {(language) => (
                  <div>
                    <dt>{t(VOICE_LANGUAGE_NAME[language])}</dt>
                    <dd class={{ "voice-model-grade-missing": props.model.grade(language) === null }}>
                      {gradeShown(props.model.grade(language))}
                    </dd>
                  </div>
                )}
              </For>
            </dl>
          </Show>
          <div class="voice-model-row-actions">
            <Text variant="caption" tone="secondary" class="voice-model-row-meta">
              {placeText(props.model)}
            </Text>
            <Show when={removable()}>
              <Button
                variant="destructive-ghost"
                size="sm"
                type="button"
                aria-label={t("settings.voice.model.removeLabel", { name: name() })}
                onClick={() => props.onRemove()}
              >
                {t("common.remove")}
              </Button>
            </Show>
            <Show
              when={phase() !== "downloading"}
              fallback={
                <Button variant="ghost" size="sm" type="button" onClick={() => props.onCancel()}>
                  <Square aria-hidden="true" />
                  {t("common.cancel")}
                </Button>
              }
            >
              <Show
                when={!inUse()}
                fallback={
                  <Text variant="label-sm" class="voice-model-in-use">
                    <CircleCheck aria-hidden="true" />
                    {t("settings.voice.model.inUse")}
                  </Text>
                }
              >
                <Show
                  when={needsFile()}
                  fallback={
                    <Show
                      when={!(props.state.chosen && props.state.needsKey)}
                      fallback={
                        <Text variant="caption" tone="warning">
                          {t("settings.voice.apiKey.needed", { provider: placeName() })}
                        </Text>
                      }
                    >
                      <Button
                        size="sm"
                        type="button"
                        aria-label={t("settings.voice.model.useNamed", { name: name() })}
                        onClick={() => props.onUse()}
                      >
                        {t("settings.voice.model.use")}
                      </Button>
                    </Show>
                  }
                >
                  <Button
                    size="sm"
                    type="button"
                    aria-label={t(
                      phase() === "error" ? "settings.voice.model.retryLabel" : "settings.voice.model.downloadLabel",
                      { name: name() },
                    )}
                    onClick={() => props.onDownload()}
                  >
                    <Show when={phase() === "error"} fallback={<Download aria-hidden="true" />}>
                      <RefreshCw aria-hidden="true" />
                    </Show>
                    {t(phase() === "error" ? "common.tryAgain" : "common.download")}
                  </Button>
                </Show>
              </Show>
            </Show>
          </div>
          <Show when={phase() === "downloading"}>
            <DownloadMeter name={name()} progress={props.state.progress} />
          </Show>
          <Show when={phase() === "error"}>
            <Text variant="caption" tone="danger">
              {errorMessage(props.state.message, t("settings.voice.model.failed"))}
            </Text>
          </Show>
        </div>
      </Show>
    </div>
  );
}

interface ChoiceSegmentsProps<Value extends string | number> {
  label: string;
  value: Value | null;
  options: readonly { value: Value; label: string }[];
  disabled?: boolean | undefined;
  onChange: (value: Value) => void;
}

export function ChoiceSegments<Value extends string | number>(props: ChoiceSegmentsProps<Value>) {
  return (
    <RadioGroup.Root
      class="voice-segments"
      aria-label={props.label}
      value={props.value === null ? "" : String(props.value)}
      disabled={props.disabled ?? false}
      onChange={(next) => {
        const chosen = props.options.find((option) => String(option.value) === next);
        if (chosen) props.onChange(chosen.value);
      }}
    >
      <For each={props.options}>
        {(option) => (
          <RadioGroup.Item class="voice-segment" value={String(option.value)}>
            <RadioGroup.ItemInput />
            <RadioGroup.ItemControl class="voice-segment-control">
              <RadioGroup.ItemLabel class="voice-segment-label">{option.label}</RadioGroup.ItemLabel>
            </RadioGroup.ItemControl>
          </RadioGroup.Item>
        )}
      </For>
    </RadioGroup.Root>
  );
}
