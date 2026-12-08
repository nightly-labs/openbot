import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type { HostSharedInstructions, OpenBotDesktopApi } from "@openbot/contracts/ipc";
import { Text } from "@openbot/ui";
import { ResizableTextarea } from "@openbot/ui/components/ResizableTextarea";
import { SettingsField } from "@openbot/ui/components/SettingsPanel";
import { InstructionsLimit, instructionsTooLong } from "@openbot/ui/features/agents/InstructionsLimit";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, Show, untrack } from "solid-js";
import { ServerSettingPendingLine } from "./ServerSettingPendingControl";

export type HostSharedInstructionsCalls = Pick<
  OpenBotDesktopApi["hostAdmin"],
  "getSharedInstructions" | "setSharedInstructions"
>;

export interface ServerSharedInstructionsOptions {
  calls?: HostSharedInstructionsCalls;
}

type SharedInstructionsField = keyof HostSharedInstructions;

const TEXT_LIMIT = INPUT_LIMITS.sharedInstructionsText;

export function ServerSharedInstructionsSetting(
  props: ServerSharedInstructionsOptions & {
    serverId: string;
    disabled: boolean;
    run: (key: string, action: () => Promise<void>) => Promise<boolean>;
  },
) {
  const { t, errorMessage } = useText();
  const calls = (): HostSharedInstructionsCalls => props.calls ?? window.openbot.hostAdmin;
  const [saved, setSaved] = createSignal<HostSharedInstructions | null>(null);
  const [draft, setDraft] = createSignal<HostSharedInstructions | null>(null);
  const [loadError, setLoadError] = createSignal<string | null>(null);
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

  function change(field: SharedInstructionsField, text: string): void {
    const current = draft();
    if (current) setDraft({ ...current, [field]: text });
  }

  function save(): void {
    const next = draft();
    const current = saved();
    if (!next || !current) return;
    if (next.aboutUser === current.aboutUser && next.rules === current.rules) return;
    if (instructionsTooLong(next.aboutUser, TEXT_LIMIT) || instructionsTooLong(next.rules, TEXT_LIMIT)) return;
    const serverId = props.serverId;
    const request = generation;
    void props.run("sharedInstructions", async () => {
      const stored = await calls().setSharedInstructions(next, serverId);
      if (request === generation) setSaved(stored);
    });
  }

  const aboutUser = () => draft()?.aboutUser ?? "";
  const rules = () => draft()?.rules ?? "";
  const unavailable = () => props.disabled || draft() === null;

  return (
    <Show
      when={loadError() === null}
      fallback={
        <Text variant="caption" tone="danger" role="alert">
          {loadError()}
        </Text>
      }
    >
      <Show when={draft()} fallback={<ServerSettingPendingLine />}>
        <SettingsField label={t("server.settings.aboutUser")}>
          <ResizableTextarea
            class="settings-instructions-input"
            rows="4"
            aria-label={t("server.settings.aboutUser")}
            resizeLabel={t("server.settings.aboutUserResize")}
            placeholder={t("server.settings.aboutUserPlaceholder")}
            invalid={instructionsTooLong(aboutUser(), TEXT_LIMIT)}
            disabled={unavailable()}
            value={aboutUser()}
            onValueChange={(text) => change("aboutUser", text)}
            onBlur={save}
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
            disabled={unavailable()}
            value={rules()}
            onValueChange={(text) => change("rules", text)}
            onBlur={save}
          />
          <InstructionsLimit text={rules()} limit={TEXT_LIMIT} />
        </SettingsField>
      </Show>
    </Show>
  );
}
