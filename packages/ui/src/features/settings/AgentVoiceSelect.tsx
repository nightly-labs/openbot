import {
  type AgentVoiceChange,
  type AgentVoiceEntry,
  CODEX_LIVE_VOICES,
  type CodexLiveVoice,
  LIVE_VOICE_GENDERS,
  SPEECH_VOICES,
  type SpeechVoice,
  speechVoiceGender,
  type VoiceGender,
} from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import {
  Button,
  Input,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  Search,
  Select,
  SelectContent,
  SelectItem,
  SelectSection,
  SelectTrigger,
  SelectValue,
  SettingsSection,
  Shuffle,
  Text,
} from "@openbot/ui";
import { createMemo, createSignal, For, Show } from "solid-js";
import { SettingsLinkGroup } from "../../components/SettingsPanel";
import { useText } from "../../text";

type GroupId = "default" | "female" | "male" | "other";
type LiveChoice = "default" | CodexLiveVoice;
type SpokenChoice = "default" | SpeechVoice;

interface VoiceGroup<Choice extends string> {
  id: GroupId;
  voices: Choice[];
}

const GROUP_LABEL = {
  female: "agentSettings.voice.female",
  male: "agentSettings.voice.male",
  other: "agentSettings.voice.other",
} as const satisfies Record<Exclude<GroupId, "default">, AppTextKey>;

const LIVE_GROUPS: VoiceGroup<LiveChoice>[] = [
  { id: "default", voices: ["default"] },
  { id: "female", voices: CODEX_LIVE_VOICES.filter((voice) => LIVE_VOICE_GENDERS[voice] === "female") },
  { id: "male", voices: CODEX_LIVE_VOICES.filter((voice) => LIVE_VOICE_GENDERS[voice] === "male") },
  { id: "other", voices: CODEX_LIVE_VOICES.filter((voice) => LIVE_VOICE_GENDERS[voice] === undefined) },
];

const SPOKEN_GROUPS: VoiceGroup<SpokenChoice>[] = [
  { id: "default", voices: ["default"] },
  { id: "female", voices: SPEECH_VOICES.filter((voice) => speechVoiceGender(voice) === "female") },
  { id: "male", voices: SPEECH_VOICES.filter((voice) => speechVoiceGender(voice) === "male") },
];

function pick<Voice>(voices: readonly Voice[], index: number): Voice {
  const voice = voices[index % voices.length];
  if (voice === undefined) throw new Error("Empty voice list.");
  return voice;
}

function distinctAgentVoices(agentIds: readonly string[]): AgentVoiceEntry[] {
  const used: Record<VoiceGender, number> = { female: 0, male: 0 };
  return agentIds.map((agentId, index) => {
    const live = pick(CODEX_LIVE_VOICES, index);
    const gender = LIVE_VOICE_GENDERS[live] ?? (index % 2 === 0 ? "female" : "male");
    const spoken = pick(
      SPEECH_VOICES.filter((voice) => speechVoiceGender(voice) === gender),
      used[gender],
    );
    used[gender] += 1;
    return { agentId, live, spoken };
  });
}

function useVoiceNames() {
  const { t } = useText();
  return {
    live: (voice: LiveChoice) =>
      voice === "default" ? t("agentSettings.voice.default") : voice.charAt(0).toUpperCase() + voice.slice(1),
    spoken: (voice: SpokenChoice) =>
      voice === "default"
        ? t("agentSettings.voice.default")
        : t(
            speechVoiceGender(voice) === "female"
              ? "settings.voice.speech.voice.female"
              : "settings.voice.speech.voice.male",
            { number: voice.slice(1) },
          ),
  };
}

function useLiveNote(unused: () => AgentLiveVoiceUnused | undefined) {
  const { t } = useText();
  return () => {
    const reason = unused();
    return t(reason ? LIVE_UNUSED_REASON[reason] : "agentSettings.voice.liveNote");
  };
}

interface VoiceSelectProps<Choice extends string> {
  label: string;
  rowLabel?: string | undefined;
  groups: VoiceGroup<Choice>[];
  value: Choice;
  name: (voice: Choice) => string;
  onChange: (voice: Choice) => void;
  selectClass: string;
  triggerClass?: string | undefined;
  disabled?: boolean | undefined;
  mount?: HTMLElement | undefined;
}

function VoiceSelect<Choice extends string>(props: VoiceSelectProps<Choice>) {
  const { t } = useText();
  return (
    <Select<Choice, VoiceGroup<Choice>>
      class={props.selectClass}
      options={props.groups}
      optionGroupChildren="voices"
      value={props.value}
      onChange={(next) => {
        if (next && next !== props.value) props.onChange(next);
      }}
      disabled={props.disabled ?? false}
      placement="bottom-end"
      sameWidth={false}
      sectionComponent={(section) => {
        const id = section.section.rawValue.id;
        return (
          <Show when={id !== "default" && id}>
            {(group) => <SelectSection>{t(GROUP_LABEL[group()])}</SelectSection>}
          </Show>
        );
      }}
      itemComponent={(item) => <SelectItem item={item.item}>{props.name(item.item.rawValue)}</SelectItem>}
    >
      <SelectTrigger class={props.triggerClass} size="sm" aria-label={props.label}>
        <Show when={props.rowLabel}>{(label) => <span class="agent-settings-runtime-label">{label()}</span>}</Show>
        <SelectValue<Choice>>{(state) => props.name(state.selectedOption() ?? props.value)}</SelectValue>
      </SelectTrigger>
      <SelectContent mount={props.mount} />
    </Select>
  );
}

export type AgentLiveVoiceUnused = "spoken" | "gemini";

const LIVE_UNUSED_REASON = {
  spoken: "agentSettings.voice.liveUnused.spoken",
  gemini: "agentSettings.voice.liveUnused.gemini",
} as const satisfies Record<AgentLiveVoiceUnused, AppTextKey>;

export interface AgentVoiceValue {
  liveVoice?: CodexLiveVoice | undefined;
  spokenVoice?: SpeechVoice | undefined;
}

export function AgentVoiceRows(props: {
  value: AgentVoiceValue;
  onLiveChange: (voice: CodexLiveVoice | null) => void;
  onSpokenChange: (voice: SpeechVoice | null) => void;
  liveUnused?: AgentLiveVoiceUnused | undefined;
  onOpenVoiceSettings?: (() => void) | undefined;
}) {
  const { t } = useText();
  const names = useVoiceNames();
  const liveNote = useLiveNote(() => props.liveUnused);
  const openVoiceSettings = () => (props.liveUnused ? props.onOpenVoiceSettings : undefined);
  return (
    <>
      <SettingsLinkGroup inset title={t("agentSettings.voice.title")} class="agent-settings-runtime-rows">
        <VoiceSelect<LiveChoice>
          label={t("settings.voice.talk.section")}
          rowLabel={t("settings.voice.talk.section")}
          groups={LIVE_GROUPS}
          value={props.value.liveVoice ?? "default"}
          name={names.live}
          onChange={(voice) => props.onLiveChange(voice === "default" ? null : voice)}
          selectClass="agent-settings-runtime-select"
          triggerClass="agent-settings-runtime-row"
          disabled={props.liveUnused !== undefined}
        />
        <VoiceSelect<SpokenChoice>
          label={t("settings.voice.speech.section")}
          rowLabel={t("settings.voice.speech.section")}
          groups={SPOKEN_GROUPS}
          value={props.value.spokenVoice ?? "default"}
          name={names.spoken}
          onChange={(voice) => props.onSpokenChange(voice === "default" ? null : voice)}
          selectClass="agent-settings-runtime-select"
          triggerClass="agent-settings-runtime-row"
        />
      </SettingsLinkGroup>
      <Text as="p" class="agent-settings-runtime-note" variant="caption" tone="muted">
        {liveNote()}
      </Text>
      <Show when={openVoiceSettings()}>
        {(open) => (
          <Button
            class="agent-settings-runtime-action"
            variant="outline"
            size="sm"
            type="button"
            onClick={() => open()()}
          >
            {t("agentSettings.voice.liveUnused.open")}
          </Button>
        )}
      </Show>
    </>
  );
}

export interface AgentVoicesListAgent extends AgentVoiceValue {
  id: string;
  name: string;
  title?: string | undefined;
}

export function AgentVoicesList(props: {
  agents: readonly AgentVoicesListAgent[];
  onChange: (changes: AgentVoiceChange[]) => void;
  disabled?: boolean | undefined;
  menuMount?: HTMLElement | undefined;
  liveUnused?: AgentLiveVoiceUnused | undefined;
}) {
  const { t } = useText();
  const names = useVoiceNames();
  const liveNote = useLiveNote(() => props.liveUnused);
  const liveDisabled = () => props.disabled === true || props.liveUnused !== undefined;
  const [search, setSearch] = createSignal("");
  const shown = createMemo(() => {
    const query = search().trim().toLocaleLowerCase();
    if (!query) return props.agents;
    return props.agents.filter((agent) => `${agent.name} ${agent.title ?? ""}`.toLocaleLowerCase().includes(query));
  });
  return (
    <SettingsSection
      class="agent-voices-list"
      title={t("agentSettings.voice.list.title")}
      description={liveNote()}
      actions={
        <>
          <label class="server-settings-search">
            <Search aria-hidden="true" />
            <span class="sr-only">{t("agentSettings.voice.list.search")}</span>
            <Input
              size="sm"
              type="search"
              placeholder={t("agentSettings.voice.list.search")}
              value={search()}
              onValueChange={setSearch}
            />
          </label>
          <Button
            variant="ghost"
            size="sm"
            type="button"
            disabled={props.disabled || props.agents.length === 0}
            onClick={() => props.onChange(distinctAgentVoices(props.agents.map((agent) => agent.id)))}
          >
            <Shuffle size={14} aria-hidden="true" />
            {t("agentSettings.voice.list.distinct")}
          </Button>
        </>
      }
    >
      <ItemGroup class="settings-modal-card">
        <Item class="settings-modal-row agent-voices-columns" aria-hidden="true">
          <ItemContent />
          <ItemActions>
            <span>{t("settings.voice.talk.section")}</span>
            <span>{t("settings.voice.speech.section")}</span>
          </ItemActions>
        </Item>
        <Show
          when={shown().length > 0}
          fallback={
            <Item class="settings-modal-row">
              <ItemContent>
                <ItemDescription>{t("agentSettings.voice.list.noMatch")}</ItemDescription>
              </ItemContent>
            </Item>
          }
        >
          <For each={shown()} keyed={(agent) => agent.id}>
            {(agent) => (
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{agent().name}</ItemTitle>
                  <Show when={agent().title}>{(title) => <ItemDescription>{title()}</ItemDescription>}</Show>
                </ItemContent>
                <ItemActions>
                  <VoiceSelect<LiveChoice>
                    label={t("agentSettings.voice.liveFor", { name: agent().name })}
                    groups={LIVE_GROUPS}
                    value={agent().liveVoice ?? "default"}
                    name={names.live}
                    onChange={(voice) =>
                      props.onChange([{ agentId: agent().id, live: voice === "default" ? null : voice }])
                    }
                    selectClass="settings-modal-select"
                    disabled={liveDisabled()}
                    mount={props.menuMount}
                  />
                  <VoiceSelect<SpokenChoice>
                    label={t("agentSettings.voice.spokenFor", { name: agent().name })}
                    groups={SPOKEN_GROUPS}
                    value={agent().spokenVoice ?? "default"}
                    name={names.spoken}
                    onChange={(voice) =>
                      props.onChange([{ agentId: agent().id, spoken: voice === "default" ? null : voice }])
                    }
                    selectClass="settings-modal-select"
                    disabled={props.disabled}
                    mount={props.menuMount}
                  />
                </ItemActions>
              </Item>
            )}
          </For>
        </Show>
      </ItemGroup>
    </SettingsSection>
  );
}
