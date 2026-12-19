import type { AgentProviderId, OpenBotDesktopApi, SetVoiceAudioInput, VoiceAudioSetting } from "@openbot/contracts/ipc";
import type { ProviderSwitchSetting } from "@openbot/ui/features/settings/ProviderSettingsPage";
import { useText } from "@openbot/ui/text";
import { createHostSetting } from "./host-setting-state";

export type HostVoiceAudioCalls = Pick<OpenBotDesktopApi["hostAdmin"], "getVoiceAudio" | "setVoiceAudio">;

export interface HostVoiceAudioOptions {
  calls?: HostVoiceAudioCalls;
}

export interface ProviderVoiceAudioSource extends HostVoiceAudioOptions {
  serverId: string;
}

export function createProviderVoiceAudio(
  source: () => ProviderVoiceAudioSource | undefined,
  status: () => unknown,
): () => ((provider: AgentProviderId) => ProviderSwitchSetting | undefined) | undefined {
  const { t } = useText();
  const calls = (): HostVoiceAudioCalls => source()?.calls ?? window.openbot.hostAdmin;
  const setting = createHostSetting<VoiceAudioSetting, SetVoiceAudioInput>({
    serverId: () => source()?.serverId,
    status,
    read: (serverId) => calls().getVoiceAudio(serverId),
    save: (change, serverId) => calls().setVoiceAudio(change, serverId),
    loadFailed: () => t("provider.settings.voiceAudioLoadFailed"),
    shows: (change, current) => ({
      ...current,
      enabled: [
        ...current.enabled.filter((provider) => provider !== change.provider),
        ...(change.enabled ? [change.provider] : []),
      ],
    }),
  });
  const forProvider = (provider: AgentProviderId): ProviderSwitchSetting | undefined => {
    const value = setting.state.value;
    if (!value?.available.includes(provider) && !value?.enabled.includes(provider)) return undefined;
    return {
      get value() {
        return setting.state.value?.enabled.includes(provider) ?? null;
      },
      get pending() {
        return setting.state.pending;
      },
      get error() {
        return setting.state.error;
      },
      onChange: (enabled) => void setting.choose({ provider, enabled }),
    };
  };
  return () => (source() ? forProvider : undefined);
}
