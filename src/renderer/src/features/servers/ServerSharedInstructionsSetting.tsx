import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type { HostSharedInstructions, OpenBotDesktopApi } from "@openbot/contracts/ipc";
import { Item, SwitchField, Text } from "@openbot/ui";
import { ResizableTextarea } from "@openbot/ui/components/ResizableTextarea";
import { SettingsField } from "@openbot/ui/components/SettingsPanel";
import { InstructionsLimit, instructionsTooLong } from "@openbot/ui/features/agents/InstructionsLimit";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createEffect, createSignal, Show, untrack } from "solid-js";
import { createSwitchChoice } from "./switch-choice";

export type HostSharedInstructionsCalls = Pick<
  OpenBotDesktopApi["hostAdmin"],
  "getSharedInstructions" | "setSharedInstructions"
>;

export interface ServerSharedInstructionsOptions {
  calls?: HostSharedInstructionsCalls;
}

type SharedInstructionsField = "aboutUser" | "rules";

const TEXT_LIMIT = INPUT_LIMITS.sharedInstructionsText;

function sameText(left: HostSharedInstructions, right: HostSharedInstructions): boolean {
  return left.aboutUser === right.aboutUser && left.rules === right.rules;
}

export function ServerSharedInstructionsSetting(
  props: ServerSharedInstructionsOptions & {
    serverId: string;
    disabled: boolean;
    run: (key: string, action: () => Promise<void>) => Promise<boolean>;
    agentsCard: (customBehavior: JSX.Element) => JSX.Element;
  },
) {
  const { t, errorMessage } = useText();
  const calls = (): HostSharedInstructionsCalls => props.calls ?? window.openbot.hostAdmin;
  const [saved, setSaved] = createSignal<HostSharedInstructions | null>(null);
  const [draft, setDraft] = createSignal<HostSharedInstructions | null>(null);
  const [loadError, setLoadError] = createSignal<string | null>(null);
  const choice = createSwitchChoice(() => props.serverId);
  let generation = 0;

  createEffect(
    () => props.serverId,
    (serverId) => {
      const current = ++generation;
      setSaved(null);
      setDraft(null);
      setLoadError(null);
      untrack(calls)
        .getSharedInstructions(serverId)
        .then(
          (next) => {
            if (current !== generation) return;
            setSaved(next);
            setDraft(next);
          },
          (error: unknown) => {
            if (current === generation)
              setLoadError(errorMessage(error, t("server.settings.sharedInstructionsLoadFailed")));
          },
        );
    },
  );

  function store(build: (current: HostSharedInstructions) => HostSharedInstructions): Promise<boolean> {
    const serverId = props.serverId;
    const request = generation;
    return props.run("sharedInstructions", async () => {
      const current = saved();
      if (request !== generation || !current) return;
      const stored = await calls().setSharedInstructions(build(current), serverId);
      if (request !== generation) return;
      setSaved(stored);
      setDraft((previous) => (previous ? { ...previous, enabled: stored.enabled } : stored));
    });
  }

  function toggle(enabled: boolean): void {
    if (!saved()) return;
    choice.choose(enabled, () => store((current) => ({ ...current, enabled })));
  }

  function change(field: SharedInstructionsField, text: string): void {
    const current = draft();
    if (current) setDraft({ ...current, [field]: text });
  }

  async function save(): Promise<void> {
    const next = draft();
    const current = saved();
    if (!next || !current || sameText(next, current)) return;
    if (instructionsTooLong(next.aboutUser, TEXT_LIMIT) || instructionsTooLong(next.rules, TEXT_LIMIT)) return;
    const stored = await store((server) => ({ ...next, enabled: server.enabled }));
    const latest = draft();
    if (stored && latest && !sameText(latest, next)) await save();
  }

  const enabled = () => choice.shown(draft()?.enabled ?? false);
  const aboutUser = () => draft()?.aboutUser ?? "";
  const rules = () => draft()?.rules ?? "";
  const loading = () => draft() === null;
  const switchUnavailable = () => props.disabled || loading();

  const customBehavior = (
    <Show
      when={loadError() === null}
      fallback={
        <Item>
          <Text variant="caption" tone="danger" role="alert">
            {loadError()}
          </Text>
        </Item>
      }
    >
      <div class="server-custom-behavior">
        <SwitchField
          size="default"
          checked={enabled()}
          disabled={switchUnavailable()}
          onChange={toggle}
          label={t("server.settings.customBehavior")}
          description={t("server.settings.customBehaviorDescription")}
        />
        <Show when={enabled()}>
          <div class="server-custom-behavior-fields">
            <SettingsField label={t("server.settings.aboutUser")}>
              <ResizableTextarea
                class="settings-instructions-input"
                rows="4"
                aria-label={t("server.settings.aboutUser")}
                resizeLabel={t("server.settings.aboutUserResize")}
                placeholder={t("server.settings.aboutUserPlaceholder")}
                invalid={instructionsTooLong(aboutUser(), TEXT_LIMIT)}
                disabled={loading()}
                value={aboutUser()}
                onValueChange={(text) => change("aboutUser", text)}
                onBlur={() => void save()}
              />
              <InstructionsLimit text={aboutUser()} limit={TEXT_LIMIT} />
            </SettingsField>
            <SettingsField label={t("server.settings.sharedRules")}>
              <ResizableTextarea
                class="settings-instructions-input"
                rows="6"
                aria-label={t("server.settings.sharedRules")}
                resizeLabel={t("server.settings.sharedRulesResize")}
                placeholder={t("server.settings.sharedRulesPlaceholder")}
                invalid={instructionsTooLong(rules(), TEXT_LIMIT)}
                disabled={loading()}
                value={rules()}
                onValueChange={(text) => change("rules", text)}
                onBlur={() => void save()}
              />
              <InstructionsLimit text={rules()} limit={TEXT_LIMIT} />
            </SettingsField>
          </div>
        </Show>
      </div>
    </Show>
  );

  return props.agentsCard(customBehavior);
}
