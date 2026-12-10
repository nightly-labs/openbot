import { GEMINI_LIVE_PROVIDER_NAME, type OpenBotDesktopApi } from "@openbot/contracts/ipc";
import { ItemGroup, SettingsSection } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, Show, untrack } from "solid-js";
import { VoiceKeyRow } from "../settings/VoiceModelRow";

export type GeminiLiveKeyCalls = Pick<OpenBotDesktopApi["voice"], "getGeminiLiveStatus" | "setGeminiLiveKey">;

export interface ServerGeminiLiveKeyOptions {
  calls?: GeminiLiveKeyCalls;
}

export function ServerGeminiLiveKeySetting(
  props: ServerGeminiLiveKeyOptions & {
    serverId: string;
    run: (key: string, action: () => Promise<void>) => Promise<boolean>;
  },
) {
  const { t } = useText();
  const calls = (): GeminiLiveKeyCalls => props.calls ?? window.openbot.voice;
  const [saved, setSaved] = createSignal<boolean | null>(null);

  createEffect(
    () => props.serverId,
    (serverId) => {
      setSaved(null);
      untrack(calls)
        .getGeminiLiveStatus(serverId)
        .then(
          (status) => {
            if (serverId === props.serverId) setSaved(status.available);
          },
          () => undefined,
        );
    },
  );

  function write(key: string | null): Promise<boolean> {
    const serverId = props.serverId;
    return props.run("gemini-live-key", async () => {
      const status = await calls().setGeminiLiveKey({ key }, serverId);
      if (serverId === props.serverId) setSaved(status.available);
    });
  }

  return (
    <Show when={saved() !== null}>
      <SettingsSection title={t("settings.voice.geminiLive.title")}>
        <ItemGroup class="settings-modal-card">
          <VoiceKeyRow
            providerName={GEMINI_LIVE_PROVIDER_NAME}
            saved={saved() === true}
            onSave={(key) => write(key)}
            onRemove={() => void write(null)}
          />
        </ItemGroup>
      </SettingsSection>
    </Show>
  );
}
