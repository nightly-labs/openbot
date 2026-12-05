import type { AgentDefaultChoice, AgentDefaultSetting, AgentDefaultsOverview } from "@openbot/contracts/ipc";
import { Stack, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useUniwind } from "uniwind";
import {
  AgentDefaultsAvatar,
  AgentDefaultsError,
  AgentDefaultsStatus,
  agentDefaultChoiceLabel,
} from "@/features/settings/components/agent-defaults-parts";
import { PlanStartPicker, planStartNote } from "@/features/settings/components/plan-start-picker";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { SettingsPicker, SettingsSwitch } from "@/features/settings/components/settings-controls";
import {
  AGENT_DEFAULT_CHOICE_ORDER,
  type AgentDefaultsRow,
  agentDefaultChoice,
  agentDefaultInput,
  agentDefaultOn,
  agentDefaultSettingInfo,
  useAgentDefaults,
} from "@/features/settings/model/agent-defaults";
import { CoveringMenuView } from "@/shared/components/covering-menu-view";
import type { MenuAction } from "@/shared/components/menu-view";
import { useText } from "@/shared/lib/text";

const LIMIT_PRESETS: readonly number[] = [30, 60, 120, 300, 1_000];

function limitChoices(limit: number): number[] {
  return LIMIT_PRESETS.includes(limit) ? [...LIMIT_PRESETS] : [...LIMIT_PRESETS, limit].sort((a, b) => a - b);
}

function commonChoice(
  agents: readonly AgentDefaultsRow[],
  setting: AgentDefaultSetting,
): AgentDefaultChoice | undefined {
  const [first, ...rest] = agents.map((row) => agentDefaultChoice(row.values, setting));
  return first !== undefined && rest.every((choice) => choice === first) ? first : undefined;
}

export function AgentDefaultSettingScreen() {
  const text = useText();
  const { t, format } = text;
  const { theme } = useUniwind();
  const dark = theme === "dark";
  const { serverId, setting } = useLocalSearchParams<{ serverId: string; setting: string }>();
  const state = useAgentDefaults(serverId);
  const info = agentDefaultSettingInfo(setting);
  if (!info) return null;
  const { overview, agents, enabled } = state;
  const { key } = info;
  const title = t(info.title);
  const choiceLabel = (current: AgentDefaultsOverview, choice: AgentDefaultChoice) =>
    agentDefaultChoiceLabel(t, current, key, choice);

  const setAll = (current: AgentDefaultsOverview) => {
    const common = commonChoice(agents, key);
    const label = t("mobile.settings.agents.setAllLabel", { setting: title });
    const row = (
      <SettingsRow disabled={!enabled} value={common ? choiceLabel(current, common) : undefined}>
        <Typography.Paragraph className="text-accent">{t("mobile.settings.agents.setAll")}</Typography.Paragraph>
      </SettingsRow>
    );
    if (!enabled) return row;
    return (
      <CoveringMenuView
        accessibilityLabel={label}
        title={label}
        actions={AGENT_DEFAULT_CHOICE_ORDER.map<MenuAction>((choice) => ({
          id: choice,
          title: choiceLabel(current, choice),
          state: common === choice ? "on" : "off",
        }))}
        onPressAction={({ nativeEvent }) => {
          const choice = AGENT_DEFAULT_CHOICE_ORDER.find((candidate) => candidate === nativeEvent.event);
          if (!choice) return;
          const changed = agents
            .filter((row) => agentDefaultChoice(row.values, key) !== choice)
            .map((row) => row.agent.id);
          if (changed.length > 0) void state.setChoice(changed, key, choice);
        }}
      >
        {row}
      </CoveringMenuView>
    );
  };

  const planStart = (current: AgentDefaultsOverview) => {
    const ms = current.defaults.planStartAfterMs;
    return (
      <SettingsSection footer={planStartNote(text, ms)}>
        <SettingsRow
          trailing={
            <PlanStartPicker
              value={ms}
              enabled={enabled}
              dark={dark}
              onChange={(planStartAfterMs) => void state.updateDefaults({ planStartAfterMs })}
            />
          }
        >
          <Typography.Paragraph>{t("mobile.settings.agents.planStart.title")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
    );
  };

  const limit = (current: AgentDefaultsOverview) => {
    const value = current.defaults.automationRunsPerHour;
    return (
      <SettingsSection
        title={t("mobile.settings.agents.limit.section")}
        footer={t("mobile.settings.agents.limit.footer")}
      >
        <SettingsRow
          trailing={
            <SettingsPicker<number>
              value={value}
              options={limitChoices(value).map((choice) => ({
                value: choice,
                label: t("mobile.settings.agents.limit.option", { limit: format.number(choice) }),
              }))}
              enabled={enabled}
              dark={dark}
              label={t("mobile.settings.agents.limit.title")}
              onChange={(next) => {
                if (next !== value) void state.updateDefaults({ automationRunsPerHour: next });
              }}
            />
          }
        >
          <Typography.Paragraph>{t("mobile.settings.agents.limit.title")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
    );
  };

  return (
    <SettingsContent>
      <Stack.Screen options={{ title }} />
      <AgentDefaultsStatus state={state} />
      <AgentDefaultsError error={state.error} />
      {overview ? (
        <>
          <SettingsSection title={t("mobile.settings.agents.default")} footer={t(info.description)}>
            <SettingsRow>
              <SettingsSwitch
                value={agentDefaultOn(overview, key)}
                disabled={!enabled}
                label={title}
                dark={dark}
                onValueChange={(on) => void state.updateDefaults(agentDefaultInput(key, on))}
              />
            </SettingsRow>
          </SettingsSection>
          {key === "quickAcknowledgement" ? planStart(overview) : null}
          {agents.length > 0 ? (
            <SettingsSection
              title={t("mobile.settings.agents.agentsSection")}
              footer={t("mobile.settings.agents.agentsFooter")}
            >
              {setAll(overview)}
              {agents.map(({ agent, values }) => {
                const choice = agentDefaultChoice(values, key);
                return (
                  <SettingsRow
                    key={agent.id}
                    leading={<AgentDefaultsAvatar agent={agent} />}
                    trailing={
                      <SettingsPicker<AgentDefaultChoice>
                        value={choice}
                        options={AGENT_DEFAULT_CHOICE_ORDER.map((option) => ({
                          value: option,
                          label: choiceLabel(overview, option),
                        }))}
                        enabled={enabled}
                        dark={dark}
                        label={t("mobile.settings.agents.agentLabel", { setting: title, agent: agent.name })}
                        onChange={(next) => {
                          if (next !== choice) void state.setChoice([agent.id], key, next);
                        }}
                      />
                    }
                  >
                    <Typography.Paragraph numberOfLines={1}>{agent.name}</Typography.Paragraph>
                  </SettingsRow>
                );
              })}
            </SettingsSection>
          ) : null}
          {key === "allowAutomation" ? limit(overview) : null}
        </>
      ) : null}
    </SettingsContent>
  );
}
