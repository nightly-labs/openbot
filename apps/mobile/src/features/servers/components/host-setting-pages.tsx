import { router } from "expo-router";
import { Typography } from "heroui-native";
import type { LucideIcon } from "lucide-react-native";
import Check from "lucide-react-native/icons/check";
import { useCSSVariable, useUniwind } from "uniwind";
import { HostSettingSection } from "@/features/servers/components/host-setting-section";
import { SettingsContent, SettingsRow } from "@/features/settings/components/settings-content";
import { SettingsSwitch } from "@/features/settings/components/settings-controls";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import type { SaveFailure } from "@/shared/lib/save-failure";
import { useText } from "@/shared/lib/text";

export type ServerAgentSetting =
  | "turnLimit"
  | "agentTaskLimit"
  | "agentLimit"
  | "personality"
  | "sharedInstructions"
  | "memoryLimit"
  | "memoryReview"
  | "skillLearning"
  | "browsingMemory"
  | "remoteChatContent"
  | "credits"
  | "commitCoAuthor"
  | "backgroundProcesses";

export interface HostSettingQuery {
  isError: boolean;
  error: unknown;
  isFetching: boolean;
  refetch: () => Promise<unknown>;
}

function openServerAgentSetting(serverId: string, setting: ServerAgentSetting) {
  router.push({ pathname: "/server-settings/agent-setting", params: { serverId, setting } });
}

export function HostSettingLinkRow({
  icon,
  title,
  value,
  serverId,
  setting,
}: {
  icon?: LucideIcon;
  title: string;
  value: string | undefined;
  serverId: string;
  setting: ServerAgentSetting;
}) {
  return (
    <SettingsRow
      leading={icon ? <RowIcon icon={icon} /> : undefined}
      value={value}
      onPress={() => openServerAgentSetting(serverId, setting)}
    >
      <Typography.Paragraph>{title}</Typography.Paragraph>
    </SettingsRow>
  );
}

export function HostChoicePage<Choice extends string | number>({
  choices,
  selected,
  label,
  enabled,
  footer,
  failure,
  query,
  loadFailed,
  onChoose,
}: {
  choices: readonly Choice[];
  selected: Choice | undefined;
  label: (choice: Choice) => string;
  enabled: boolean;
  footer?: string;
  failure: SaveFailure | null;
  query: HostSettingQuery;
  loadFailed: string;
  onChoose: (choice: Choice) => void;
}) {
  const { t } = useText();
  const accent = String(useCSSVariable("--openbot-accent"));
  return (
    <SettingsContent>
      <HostSettingSection footer={footer} failure={failure} query={query} loadFailed={loadFailed}>
        {selected === undefined ? (
          query.isError ? null : (
            <SettingsRow disclosure={false}>
              <Typography.Paragraph className="text-grouped-secondary">{t("common.loading")}</Typography.Paragraph>
            </SettingsRow>
          )
        ) : (
          choices.map((choice) => {
            const checked = choice === selected;
            return (
              <SettingsRow
                key={String(choice)}
                checked={checked}
                disabled={!enabled}
                disclosure={false}
                trailing={checked ? <Check size={18} color={accent} /> : null}
                onPress={() => {
                  if (!checked) onChoose(choice);
                }}
              >
                <Typography.Paragraph>{label(choice)}</Typography.Paragraph>
              </SettingsRow>
            );
          })
        )}
      </HostSettingSection>
    </SettingsContent>
  );
}

export function HostSwitchPage({
  icon,
  title,
  value,
  enabled,
  footer,
  failure,
  query,
  loadFailed,
  onChange,
}: {
  icon: LucideIcon;
  title: string;
  value: boolean | undefined;
  enabled: boolean;
  footer?: string;
  failure: SaveFailure | null;
  query: HostSettingQuery;
  loadFailed: string;
  onChange: (value: boolean) => void;
}) {
  const { theme } = useUniwind();
  return (
    <SettingsContent>
      <HostSettingSection footer={footer} failure={failure} query={query} loadFailed={loadFailed}>
        <SettingsRow leading={<RowIcon icon={icon} />}>
          <SettingsSwitch
            value={value ?? false}
            disabled={value === undefined || !enabled}
            label={title}
            dark={theme === "dark"}
            onValueChange={(next) => {
              if (next !== value) onChange(next);
            }}
          />
        </SettingsRow>
      </HostSettingSection>
    </SettingsContent>
  );
}

export function choicesWithSaved<Choice extends string | number>(
  choices: readonly Choice[],
  saved: Choice | undefined,
): readonly Choice[] {
  if (saved === undefined || choices.includes(saved)) return choices;
  const named = [...choices, saved].filter((choice) => typeof choice === "string");
  const counts = [...choices, saved].filter((choice) => typeof choice === "number").sort((left, right) => left - right);
  return [...named, ...counts];
}
