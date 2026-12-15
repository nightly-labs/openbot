import {
  Button,
  CopyButton,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  Pencil,
  SettingsSection,
  Switch,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createSignal, createUniqueId, For, onCleanup, Show } from "solid-js";
import { TalkKeyCaps } from "../conversation/TalkKeyCaps";
import { isModifierCode, type TalkKey, talkKeyOfEvent } from "../conversation/talk-key";
import {
  defaultShortcut,
  FIXED_SHORTCUT_TITLES,
  type FixedShortcut,
  fixedShortcutChords,
  fixedShortcuts,
  resolveShortcut,
  SHORTCUT_COMMANDS,
  SHORTCUT_TITLES,
  type ShortcutChord,
  type ShortcutCommand,
  type ShortcutEnvironment,
  type ShortcutOverrides,
  type ShortcutRefusal,
  sameShortcut,
  shortcutCodeOfEvent,
  shortcutRefusal,
  shortcutText,
} from "./keyboard-shortcuts";

export interface KeyboardShortcutsSettingsProps {
  environment: ShortcutEnvironment;
  overrides: ShortcutOverrides;
  onChange: (command: ShortcutCommand, key: ShortcutChord | null) => void;
  onResetAll: () => void;
  screenAsk?: ScreenShortcutSettings | undefined;
}

interface ScreenShortcutSettings {
  enabled: boolean;
  unavailable: ShortcutChord | null;
  inFrontOnly?: ScreenShortcutInFrontOnly | null | undefined;
  onEnabledChange: (enabled: boolean) => void;
  onRecordingChange?: (recording: boolean) => void;
}

interface ScreenShortcutInFrontOnly {
  command: string;
  onOpenSettings?: (() => void) | undefined;
}

function ScreenShortcutInFrontOnlyNotice(props: { notice: ScreenShortcutInFrontOnly; shortcut: string }): JSX.Element {
  const { t } = useText();
  return (
    <>
      <ItemDescription>{t("agent.screenAsk.inFrontOnly", { shortcut: props.shortcut })}</ItemDescription>
      <span class="keyboard-shortcut-command">
        <code title={props.notice.command}>{props.notice.command}</code>
        <CopyButton value={props.notice.command} iconOnly label={t("agent.screenAsk.copyCommand")} />
        <Show when={props.notice.onOpenSettings}>
          {(open) => (
            <Button variant="ghost" size="sm" type="button" onClick={() => open()()}>
              {t("agent.screenAsk.keyboardSettings")}
            </Button>
          )}
        </Show>
      </span>
    </>
  );
}

interface ShortcutRowProps {
  command: ShortcutCommand;
  environment: ShortcutEnvironment;
  overrides: ShortcutOverrides;
  screenAsk?: ScreenShortcutSettings | undefined;
  onChange: (key: ShortcutChord | null) => void;
}

function hasNoModifier(event: KeyboardEvent): boolean {
  return !event.ctrlKey && !event.altKey && !event.shiftKey && !event.metaKey;
}

function heldModifiers(event: KeyboardEvent): TalkKey | null {
  if (hasNoModifier(event)) return null;
  return { ctrl: event.ctrlKey, alt: event.altKey, shift: event.shiftKey, meta: event.metaKey, code: null };
}

type RecorderProps = Omit<ShortcutRowProps, "screenAsk" | "command"> & {
  screenAsk?: Omit<ScreenShortcutSettings, "onEnabledChange"> | undefined;
};

function createShortcutRecorder(props: RecorderProps, command: ShortcutCommand) {
  const { t } = useText();
  const [recording, setRecording] = createSignal(false);
  const [pressed, setPressed] = createSignal<TalkKey | null>(null);
  const [refusal, setRefusal] = createSignal<ShortcutRefusal | null>(null);
  let recorder!: HTMLDivElement;
  let recordingChange: ((recording: boolean) => void) | undefined;
  const keysId = `keyboard-shortcut-keys-${createUniqueId()}`;
  const title = () => t(SHORTCUT_TITLES[command]);
  const current = () => resolveShortcut(command, props.overrides, props.environment);
  const screenControl = () => (command === "askScreen" ? props.screenAsk : undefined);
  const isDefault = () => sameShortcut(current(), defaultShortcut(command, props.environment));
  const refusedState = () => (refusal() ? "true" : undefined);
  const recordingState = () => (recording() ? "true" : "false");

  const refusalText = (value: ShortcutRefusal): string => {
    if (value.kind === "invalid") return t("settings.shortcuts.refused.invalid");
    if (value.kind === "reserved") return t("settings.shortcuts.refused.reserved");
    return t("settings.shortcuts.refused.taken", { command: t(SHORTCUT_TITLES[value.command]) });
  };
  const problem = () => {
    const refused = refusal();
    if (refused) return refusalText(refused);
    const key = screenControl()?.unavailable;
    if (key && !recording()) {
      return t("agent.screenAsk.taken", { shortcut: shortcutText(key, props.environment.platform, t) });
    }
  };

  const swallow = (event: KeyboardEvent) => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const down = (event: KeyboardEvent) => {
    swallow(event);
    if (event.code === "Escape" && hasNoModifier(event)) {
      stop();
      return;
    }
    if (event.repeat) return;
    if (isModifierCode(event.code)) {
      setRefusal(null);
      setPressed(heldModifiers(event));
      return;
    }
    const chord: ShortcutChord = { ...talkKeyOfEvent(event), code: shortcutCodeOfEvent(event) };
    const refused = shortcutRefusal(command, chord, props.overrides, props.environment, props.screenAsk?.enabled);
    if (refused) {
      setPressed(chord);
      setRefusal(refused);
      return;
    }
    stop();
    if (sameShortcut(chord, current())) return;
    props.onChange(sameShortcut(chord, defaultShortcut(command, props.environment)) ? null : chord);
  };
  const up = (event: KeyboardEvent) => {
    swallow(event);
    if (refusal() === null) setPressed(heldModifiers(event));
  };
  const pressOutside = (event: PointerEvent) => {
    if (!(event.target instanceof Node && recorder.contains(event.target))) stop();
  };

  const reset = () => {
    const refused = shortcutRefusal(
      command,
      defaultShortcut(command, props.environment),
      props.overrides,
      props.environment,
      props.screenAsk?.enabled,
    );
    if (refused) setRefusal(refused);
    else props.onChange(null);
  };

  function start(): void {
    if (recording()) return;
    setPressed(null);
    setRefusal(null);
    setRecording(true);
    recordingChange = props.screenAsk?.onRecordingChange;
    recordingChange?.(true);
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    window.addEventListener("blur", stop);
    window.addEventListener("pointerdown", pressOutside, true);
  }

  function stop(): void {
    if (!recording()) return;
    setRecording(false);
    recordingChange?.(false);
    recordingChange = undefined;
    setPressed(null);
    setRefusal(null);
    window.removeEventListener("keydown", down, true);
    window.removeEventListener("keyup", up, true);
    window.removeEventListener("blur", stop);
    window.removeEventListener("pointerdown", pressOutside, true);
  }

  onCleanup(stop);

  const control = (mode: "settings" | "welcome") => (
    <div class="keyboard-shortcut-recorder" ref={recorder}>
      <span id={keysId} class="sr-only">
        {shortcutText(current(), props.environment.platform, t)}
      </span>
      <Show when={mode === "settings" && !isDefault() && !recording()}>
        <Button variant="ghost" size="sm" type="button" onClick={reset}>
          {t("settings.shortcuts.reset")}
        </Button>
      </Show>
      <Button
        variant="ghost"
        size="sm"
        type="button"
        class="keyboard-shortcut-button"
        aria-label={t("settings.shortcuts.change", { command: title() })}
        aria-describedby={keysId}
        aria-pressed={recordingState()}
        data-refused={refusedState()}
        onClick={start}
        onBlur={stop}
      >
        <Show
          when={recording()}
          fallback={
            <>
              <TalkKeyCaps
                binding={{ key: current(), platform: props.environment.platform }}
                class="keyboard-shortcut-caps"
              />
              <Show when={mode === "welcome"}>
                <Pencil aria-hidden="true" />
              </Show>
            </>
          }
        >
          <Show
            when={pressed()}
            fallback={<span class="keyboard-shortcut-prompt">{t("settings.shortcuts.recording")}</span>}
          >
            {(key) => (
              <TalkKeyCaps
                binding={{ key: key(), platform: props.environment.platform }}
                class="keyboard-shortcut-caps"
              />
            )}
          </Show>
        </Show>
      </Button>
    </div>
  );
  return { title, problem, control };
}

export function ScreenShortcutRecorder(props: RecorderProps): JSX.Element {
  const { t } = useText();
  const { control, problem } = createShortcutRecorder(props, "askScreen");
  return (
    <>
      {control("welcome")}
      <Show when={problem()} fallback={<span>{t("agent.screenAsk.shortcut")}</span>}>
        {(message) => (
          <span role="alert" class="keyboard-shortcut-refusal">
            {message()}
          </span>
        )}
      </Show>
    </>
  );
}

function ShortcutRow(props: ShortcutRowProps): JSX.Element {
  const { t } = useText();
  const { title, problem, control } = createShortcutRecorder(props, props.command);
  const screenControl = () => (props.command === "askScreen" ? props.screenAsk : undefined);
  return (
    <Item data-settings-row={SHORTCUT_TITLES[props.command]} class="settings-modal-row">
      <ItemContent>
        <ItemTitle>{title()}</ItemTitle>
        <Show
          when={problem()}
          fallback={
            <Show when={screenControl()}>
              {(control) => (
                <Show
                  when={control().inFrontOnly}
                  fallback={<ItemDescription>{t("agent.screenAsk.shortcut")}</ItemDescription>}
                >
                  {(notice) => (
                    <ScreenShortcutInFrontOnlyNotice
                      notice={notice()}
                      shortcut={shortcutText(
                        resolveShortcut("askScreen", props.overrides, props.environment),
                        props.environment.platform,
                        t,
                      )}
                    />
                  )}
                </Show>
              )}
            </Show>
          }
        >
          {(value) => (
            <ItemDescription class="keyboard-shortcut-refusal" role="alert">
              {value()}
            </ItemDescription>
          )}
        </Show>
      </ItemContent>
      <ItemActions>
        {control("settings")}
        <Show when={screenControl()}>
          {(control) => (
            <Switch
              size="sm"
              checked={control().enabled}
              onChange={(value) => control().onEnabledChange(value)}
              aria-label={title()}
            />
          )}
        </Show>
      </ItemActions>
    </Item>
  );
}

function FixedShortcutCaps(props: { fixed: FixedShortcut; environment: ShortcutEnvironment }): JSX.Element {
  const chords = () => fixedShortcutChords(props.fixed, props.environment);
  const separator = () => (props.fixed === "switchServer" ? "–" : " ");
  return (
    <span class="keyboard-shortcut-fixed">
      <For each={chords()}>
        {(key, index) => (
          <>
            <Show when={index() > 0}>
              <span class="keyboard-shortcut-separator" aria-hidden="true">
                {separator()}
              </span>
            </Show>
            <TalkKeyCaps binding={{ key, platform: props.environment.platform }} class="keyboard-shortcut-caps" />
          </>
        )}
      </For>
    </span>
  );
}

export function KeyboardShortcutsSettings(props: KeyboardShortcutsSettingsProps): JSX.Element {
  const { t } = useText();
  const changed = () =>
    (props.screenAsk && props.overrides.askScreen !== undefined) ||
    SHORTCUT_COMMANDS.some((command) => props.overrides[command] !== undefined);

  return (
    <>
      <SettingsSection
        title={t("settings.shortcuts.section")}
        actions={
          <Show when={changed()}>
            <Button variant="ghost" size="sm" type="button" onClick={() => props.onResetAll()}>
              {t("settings.shortcuts.resetAll")}
            </Button>
          </Show>
        }
      >
        <ItemGroup class="settings-modal-card">
          <Show when={props.screenAsk}>
            <ShortcutRow
              command="askScreen"
              environment={props.environment}
              overrides={props.overrides}
              screenAsk={props.screenAsk}
              onChange={(key) => props.onChange("askScreen", key)}
            />
          </Show>
          <For each={SHORTCUT_COMMANDS}>
            {(command) => (
              <ShortcutRow
                command={command}
                environment={props.environment}
                overrides={props.overrides}
                screenAsk={props.screenAsk}
                onChange={(key) => props.onChange(command, key)}
              />
            )}
          </For>
        </ItemGroup>
      </SettingsSection>

      <SettingsSection title={t("settings.shortcuts.fixed.section")}>
        <ItemGroup class="settings-modal-card">
          <For each={fixedShortcuts(props.environment)}>
            {(fixed) => (
              <Item data-settings-row={FIXED_SHORTCUT_TITLES[fixed]} class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{t(FIXED_SHORTCUT_TITLES[fixed])}</ItemTitle>
                </ItemContent>
                <ItemActions>
                  <FixedShortcutCaps fixed={fixed} environment={props.environment} />
                </ItemActions>
              </Item>
            )}
          </For>
        </ItemGroup>
      </SettingsSection>
    </>
  );
}
