import { router } from "expo-router";
import { Typography } from "heroui-native";
import GitCommitHorizontal from "lucide-react-native/icons/git-commit-horizontal";
import { View } from "react-native";
import { useUniwind } from "uniwind";
import {
  AgentDefaultsError,
  AgentDefaultsStatus,
  agentDefaultValueLabel,
} from "@/features/servers/components/agent-defaults-parts";
import { BackgroundProcessesRow, useBackgroundProcesses } from "@/features/servers/components/background-processes";
import { HostSettingLinkRow } from "@/features/servers/components/host-setting-pages";
import {
  AGENT_DEFAULT_SETTINGS,
  agentDefaultApplies,
  agentDefaultOn,
  useAgentDefaults,
} from "@/features/servers/model/agent-defaults";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { SettingsSwitch } from "@/features/settings/components/settings-controls";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { RetryLine } from "@/shared/components/states/state-views";
import { useText } from "@/shared/lib/text";

export function ServerAgentDefaultsSections({ serverId }: { serverId: string }) {
  const { t, format, errorMessage } = useText();
  const state = useAgentDefaults(serverId);
  const { overview, agents, query } = state;
  const processes = useBackgroundProcesses(serverId, state.online);
  if (state.rowState === "hidden" || query.data === null) return null;
  return (
    <>
      {!state.online ? <SettingsNote>{t("mobile.settings.agents.offline")}</SettingsNote> : null}
      {!overview && query.isError ? (
        <View className="px-4">
          <RetryLine
            message={errorMessage(query.error, t("mobile.settings.agents.loadFailed"))}
            retrying={query.isFetching}
            onRetry={() => void query.refetch()}
          />
        </View>
      ) : null}
      <AgentDefaultsError error={state.error} />
      {overview ? (
        <SettingsSection title={t("mobile.settings.agents.defaults")}>
          {AGENT_DEFAULT_SETTINGS.map((setting) => {
            const on = agents.filter((row) => agentDefaultApplies(overview, row.values, setting.key)).length;
            return (
              <SettingsRow
                key={setting.key}
                value={
                  agents.length > 0
                    ? t("mobile.settings.agents.count", {
                        on: format.number(on),
                        total: format.number(agents.length),
                      })
                    : agentDefaultValueLabel(t, setting.key, agentDefaultOn(overview, setting.key))
                }
                onPress={() =>
                  router.push({
                    pathname: "/server-settings/agent-default",
                    params: { serverId, setting: setting.key },
                  })
                }
              >
                <Typography.Paragraph>{t(setting.title)}</Typography.Paragraph>
              </SettingsRow>
            );
          })}
          <HostSettingLinkRow
            title={t("mobile.settings.agents.commitSection")}
            value={t(overview.defaults.commitCoAuthor ? "mobile.settings.agents.on" : "mobile.settings.agents.off")}
            serverId={serverId}
            setting="commitCoAuthor"
          />
        </SettingsSection>
      ) : null}
      {overview && processes.shown ? (
        <SettingsSection>
          <BackgroundProcessesRow serverId={serverId} online={state.online} />
        </SettingsSection>
      ) : null}
    </>
  );
}

export function ServerCommitCoAuthorPage({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { theme } = useUniwind();
  const state = useAgentDefaults(serverId);
  const { overview } = state;
  return (
    <SettingsContent>
      <AgentDefaultsStatus state={state} />
      <AgentDefaultsError error={state.error} />
      {overview ? (
        <SettingsSection footer={t("mobile.settings.agents.commitCoAuthorFooter")}>
          <SettingsRow leading={<RowIcon icon={GitCommitHorizontal} />}>
            <SettingsSwitch
              value={overview.defaults.commitCoAuthor}
              disabled={!state.enabled}
              label={t("mobile.settings.agents.commitCoAuthor")}
              dark={theme === "dark"}
              onValueChange={(commitCoAuthor) => void state.updateDefaults({ commitCoAuthor })}
            />
          </SettingsRow>
        </SettingsSection>
      ) : null}
    </SettingsContent>
  );
}
