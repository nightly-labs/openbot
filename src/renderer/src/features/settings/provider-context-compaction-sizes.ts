import {
  type AgentProviderId,
  type ContextCompactionSizes,
  type ContextCompactionSizeUpdate,
  contextCompactionSizeOf,
  isContextCompactionSizeProvider,
  type OpenBotDesktopApi,
} from "@openbot/contracts/ipc";
import type { ProviderCompactionSize } from "@openbot/ui/features/settings/ProviderSettingsPage";
import { useText } from "@openbot/ui/text";
import { createHostSetting } from "./host-setting-state";

export type HostContextCompactionSizesCalls = Pick<
  OpenBotDesktopApi["hostAdmin"],
  "getContextCompactionSizes" | "setContextCompactionSize"
>;

export interface HostContextCompactionSizesOptions {
  calls?: HostContextCompactionSizesCalls;
}

export interface ProviderContextCompactionSizesSource extends HostContextCompactionSizesOptions {
  serverId: string;
  perProvider: boolean;
}

export function createProviderContextCompactionSizes(
  source: () => ProviderContextCompactionSizesSource | undefined,
  status: () => unknown,
): () => ((provider: AgentProviderId) => ProviderCompactionSize | undefined) | undefined {
  const { t } = useText();
  const calls = (): HostContextCompactionSizesCalls => source()?.calls ?? window.openbot.hostAdmin;
  const setting = createHostSetting<ContextCompactionSizes, ContextCompactionSizeUpdate>({
    serverId: () => source()?.serverId,
    status,
    read: (serverId) => calls().getContextCompactionSizes(serverId),
    save: (update, serverId) => calls().setContextCompactionSize(update, serverId),
    loadFailed: () => t("provider.settings.compactWindowLoadFailed"),
  });
  const control = (provider: AgentProviderId): ProviderCompactionSize | undefined => {
    if (!isContextCompactionSizeProvider(provider)) return undefined;
    if (provider !== "claude" && !source()?.perProvider) return undefined;
    return {
      get value() {
        const tokens = contextCompactionSizeOf(setting.state.value, provider);
        return tokens === undefined ? null : { tokens };
      },
      get pending() {
        return setting.state.pending;
      },
      get error() {
        return setting.state.error;
      },
      onChange: (tokens) => void setting.choose({ provider, tokens }),
    };
  };
  return () => (source() ? control : undefined);
}
