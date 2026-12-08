import type { OpenBotDesktopApi } from "@openbot/contracts/ipc";
import type { ProviderCommandCodeTasteLearning } from "@openbot/ui/features/settings/ProviderSettingsPage";
import { useText } from "@openbot/ui/text";
import { createHostSetting } from "./host-setting-state";

export type HostCommandCodeTasteLearningCalls = Pick<
  OpenBotDesktopApi["hostAdmin"],
  "getCommandCodeTasteLearning" | "setCommandCodeTasteLearning"
>;

export interface HostCommandCodeTasteLearningOptions {
  calls?: HostCommandCodeTasteLearningCalls;
}

export interface ProviderCommandCodeTasteLearningSource extends HostCommandCodeTasteLearningOptions {
  serverId: string;
}

export function createProviderCommandCodeTasteLearning(
  source: () => ProviderCommandCodeTasteLearningSource | undefined,
  status: () => unknown,
): () => ProviderCommandCodeTasteLearning | undefined {
  const { t } = useText();
  const calls = (): HostCommandCodeTasteLearningCalls => source()?.calls ?? window.openbot.hostAdmin;
  const setting = createHostSetting<boolean, boolean>({
    serverId: () => source()?.serverId,
    status,
    read: async (serverId) => (await calls().getCommandCodeTasteLearning(serverId)).enabled,
    save: async (enabled, serverId) => (await calls().setCommandCodeTasteLearning(enabled, serverId)).enabled,
    loadFailed: () => t("provider.settings.commandCodeTasteLearningLoadFailed"),
  });
  const taste: ProviderCommandCodeTasteLearning = {
    get value() {
      return setting.state.value;
    },
    get pending() {
      return setting.state.pending;
    },
    get error() {
      return setting.state.error;
    },
    onChange: (enabled) => void setting.choose(enabled),
  };
  return () => (source() ? taste : undefined);
}
