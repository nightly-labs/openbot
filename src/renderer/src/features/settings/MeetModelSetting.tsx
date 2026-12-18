import {
  isMeetModelId,
  type MeetModelChoice,
  type MeetModelId,
  type MeetModelSettings,
  meetModelChoices,
  type OpenBotDesktopApi,
  VOICE_MODELS,
} from "@openbot/contracts/ipc";
import {
  buttonVariants,
  Check,
  ChevronRight,
  ChevronsUpDown,
  Cloud,
  Download,
  DropdownMenu,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  SettingsSection,
  SlidersHorizontal,
  Spinner,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, For, Show, untrack } from "solid-js";
import { actionToast } from "../../action-toast";
import type { SettingsVoiceStore } from "./settings-voice-store";

export type MeetModelCall = OpenBotDesktopApi["agent"]["meetModelSettings"];

interface MeetModelSettingProps {
  serverId: string;
  store?: SettingsVoiceStore | undefined;
  callId: string | null;
  modelId?: MeetModelId | undefined;
  request?: MeetModelCall | undefined;
  mount?: HTMLElement | undefined;
  disabled?: boolean | undefined;
}

export function MeetModelSetting(props: MeetModelSettingProps) {
  const { t, errorMessage, format } = useText();
  const [settings, setSettings] = createSignal<MeetModelSettings | null>(null);
  const [error, setError] = createSignal<string | null>(null);
  const [saving, setSaving] = createSignal(false);
  let generation = 0;
  const live = () => props.callId !== null;
  const selected = () => settings()?.modelId ?? props.modelId;
  const downloadable = createMemo(() =>
    VOICE_MODELS.flatMap((model) => {
      if (model.kind !== "local" || model.retired || !props.store) return [];
      const phase = props.store.state.statuses[model.id]?.phase;
      return phase === "missing" || phase === "error" ? [model] : [];
    }),
  );
  const missing = () => {
    const state = settings();
    return state && !state.available.includes(state.modelId);
  };
  const available = createMemo(() => {
    const state = settings();
    return state ? meetModelChoices(state) : [];
  });
  const current = () =>
    available().find((model) => model.id === selected()) ?? VOICE_MODELS.find((model) => model.id === selected());
  const local = createMemo(() => available().filter((model) => model.kind === "local"));
  const cloud = createMemo(() => available().filter((model) => model.kind === "cloud"));
  const name = () =>
    current()?.name ?? (error() ? t("common.retry") : missing() ? t("chat.meet.model") : t("common.loading"));
  const label = () => (live() ? t("chat.meet.modelActive", { name: name() }) : t("chat.meet.model"));

  async function update(modelId?: MeetModelId) {
    if (saving()) return;
    const run = ++generation;
    const callId = props.callId;
    if (modelId) setSaving(true);
    try {
      const request = props.request ?? window.openbot.agent.meetModelSettings;
      const snapshot = await request(modelId ? { callId, modelId } : { callId }, props.serverId);
      if (run !== generation) return;
      setSettings(snapshot);
      setError(null);
    } catch (failure) {
      if (run !== generation) return;
      const detail = errorMessage(failure, t("chat.meet.modelFailed"));
      setError(detail);
      if (modelId) actionToast.error(detail);
    } finally {
      if (run === generation) setSaving(false);
    }
  }

  createEffect(
    () => [props.serverId, props.callId] as const,
    () => {
      setError(null);
      setSettings(null);
      setSaving(false);
      untrack(() => void update());
      return () => {
        generation++;
      };
    },
  );
  createEffect(
    () => props.modelId,
    (id) => {
      if (id) setSettings((state) => (state && state.modelId !== id ? { ...state, modelId: id } : state));
    },
  );

  const option = (model: MeetModelChoice) => (
    <DropdownMenu.RadioItem value={model.id} closeOnSelect textValue={model.name}>
      <span class="ui-menu-check" data-checked={selected() === model.id ? "" : undefined}>
        <Show when={selected() === model.id}>
          <Check aria-hidden="true" />
        </Show>
      </span>
      <span>
        {live() && model.id === settings()?.defaultModelId
          ? t("chat.meet.modelDefault", { name: model.name })
          : model.name}
      </span>
    </DropdownMenu.RadioItem>
  );
  const menu = () => (
    <DropdownMenu.Root
      placement="bottom-end"
      gutter={4}
      onOpenChange={(open) => {
        if (open) void update();
      }}
    >
      <DropdownMenu.Trigger
        class={live() ? buttonVariants({ variant: "ghost", size: "icon-sm" }) : "ui-select-trigger"}
        data-size={live() ? "icon-sm" : "sm"}
        aria-label={label()}
        title={label()}
        disabled={saving() || props.disabled}
      >
        <Show when={!saving()} fallback={<Spinner size="sm" />}>
          <Show
            when={current()?.kind === "cloud"}
            fallback={
              <Show when={live()}>
                <SlidersHorizontal aria-hidden="true" />
              </Show>
            }
          >
            <Cloud aria-hidden="true" />
          </Show>
        </Show>
        <Show when={!live()}>
          <span class="ui-select-value">{name()}</span>
          <span class="ui-select-trigger-icon">
            <ChevronsUpDown aria-hidden="true" />
          </span>
        </Show>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal mount={props.mount ?? document.body}>
        <DropdownMenu.Content class="meet-model-menu">
          <Show when={live()}>
            <div class="ui-menu-label">{t("chat.meet.modelCall")}</div>
          </Show>
          <Show when={error() || missing()}>
            <div class="ui-menu-label" role="alert">
              {error() ?? t("chat.meet.modelMissing")}
            </div>
          </Show>
          <Show
            when={settings()}
            fallback={
              <Show when={!error()}>
                <div class="ui-menu-label">{t("common.loading")}</div>
              </Show>
            }
          >
            <DropdownMenu.RadioGroup
              value={selected() ?? ""}
              onChange={(value: string) => {
                if (isMeetModelId(value) && value !== selected()) void update(value);
              }}
            >
              <Show when={local().length}>
                <div class="ui-menu-label">{t("chat.meet.modelLocal")}</div>
                <For each={local()}>{option}</For>
              </Show>
              <Show when={cloud().length}>
                <Show when={local().length}>
                  <DropdownMenu.Separator />
                </Show>
                <div class="ui-menu-label">{t("chat.meet.modelCloud")}</div>
                <For each={cloud()}>{option}</For>
              </Show>
            </DropdownMenu.RadioGroup>
            <Show when={downloadable().length}>
              <DropdownMenu.Separator />
              <DropdownMenu.Sub>
                <DropdownMenu.SubTrigger>
                  <Download aria-hidden="true" />
                  <span>{t("chat.meet.modelDownload")}</span>
                  <ChevronRight class="ui-menu-trailing" aria-hidden="true" />
                </DropdownMenu.SubTrigger>
                <DropdownMenu.Portal mount={props.mount ?? document.body}>
                  <DropdownMenu.SubContent class="ui-action-menu meet-model-menu">
                    <For each={downloadable()}>
                      {(model) => (
                        <DropdownMenu.Item
                          aria-label={t("settings.voice.model.downloadLabel", { name: model.name })}
                          onSelectAfterClose={() => props.store?.download(model.id)}
                        >
                          <span>{model.name}</span>
                          <span class="ui-menu-trailing">{format.fileSize(model.bytes)}</span>
                        </DropdownMenu.Item>
                      )}
                    </For>
                  </DropdownMenu.SubContent>
                </DropdownMenu.Portal>
              </DropdownMenu.Sub>
            </Show>
          </Show>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );

  return (
    <Show when={!live()} fallback={menu()}>
      <SettingsSection title={t("chat.meet.modelSection")} data-settings-row="chat.meet.modelSection">
        <ItemGroup class="settings-modal-card">
          <Item class="settings-modal-row" data-settings-row="chat.meet.model">
            <ItemContent>
              <ItemTitle>{t("chat.meet.model")}</ItemTitle>
              <ItemDescription>
                {error() ?? (missing() ? t("chat.meet.modelMissing") : t("chat.meet.modelDetails"))}
              </ItemDescription>
            </ItemContent>
            <ItemActions>{menu()}</ItemActions>
          </Item>
        </ItemGroup>
      </SettingsSection>
    </Show>
  );
}
