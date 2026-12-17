import type { AgentDefaultChoice, AgentDefaultSetting, AgentDefaultsOverview } from "@openbot/contracts/ipc";
import type { MobileTranslate } from "@openbot/i18n/mobile";
import { View } from "react-native";
import { BloubAvatar } from "@/features/agents/components/bloub-avatar";
import { agentDefaultOn, type useAgentDefaults } from "@/features/servers/model/agent-defaults";
import { SettingsNote } from "@/features/settings/components/settings-content";
import type { MobileAgent } from "@/features/workspace/context/mobile-workspace-context";
import { SaveError } from "@/shared/components/save-error";
import { LoadFailedView, UnavailableView } from "@/shared/components/states/state-views";
import type { SaveFailure } from "@/shared/lib/save-failure";
import { useText } from "@/shared/lib/text";

const AVATAR_SIZE = 26;

export function agentDefaultValueLabel(t: MobileTranslate, setting: AgentDefaultSetting, on: boolean): string {
  if (setting === "busyMessageMode") return t(on ? "mobile.agent.busyMessage.steer" : "mobile.agent.busyMessage.queue");
  return t(on ? "mobile.settings.agents.on" : "mobile.settings.agents.off");
}

export function agentDefaultChoiceLabel(
  t: MobileTranslate,
  overview: AgentDefaultsOverview,
  setting: AgentDefaultSetting,
  choice: AgentDefaultChoice,
): string {
  if (choice !== "default") return agentDefaultValueLabel(t, setting, choice === "on");
  return t("mobile.settings.agents.followDefault", {
    value: agentDefaultValueLabel(t, setting, agentDefaultOn(overview, setting)),
  });
}

export function AgentDefaultsStatus({ state }: { state: ReturnType<typeof useAgentDefaults> }) {
  const { t, errorMessage } = useText();
  const { overview, online, rowState, query } = state;
  if (overview) return online ? null : <SettingsNote>{t("mobile.settings.agents.offline")}</SettingsNote>;
  if (rowState === "hidden" || query.data === null)
    return <UnavailableView cause="update" message={t("mobile.agent.host.unsupported")} />;
  if (!online) return <UnavailableView cause="offline" message={t("mobile.settings.agents.offline")} />;
  if (query.isError) {
    const message = errorMessage(query.error, t("mobile.settings.agents.loadFailed"));
    return (
      <LoadFailedView
        title={t("mobile.settings.agents.loadFailed")}
        message={message === t("mobile.settings.agents.loadFailed") ? null : message}
        error={query.error}
        retrying={query.isFetching}
        onRetry={() => void query.refetch()}
      />
    );
  }
  return <SettingsNote>{t("common.loading")}</SettingsNote>;
}

export function AgentDefaultsError({ error }: { error: SaveFailure | null }) {
  return <SaveError error={error?.message ?? null} cause={error?.cause} className="px-4" />;
}

export function AgentDefaultsAvatar({ agent }: { agent: MobileAgent }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <BloubAvatar
        agentId={agent.id}
        serverId={agent.serverId}
        hue={agent.avatarHue}
        color={agent.avatarColor}
        seed={agent.avatarSeed}
        size={AVATAR_SIZE}
        animateIdle={false}
      />
    </View>
  );
}
