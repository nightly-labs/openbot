import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type { HostSharedInstructions } from "@openbot/contracts/ipc";
import { TextArea, Typography } from "heroui-native";
import { useState } from "react";
import { View } from "react-native";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { HostSettingSection } from "@/features/servers/components/host-setting-section";
import { useHostSetting } from "@/features/servers/model/use-host-setting";
import { SettingsRow } from "@/features/settings/components/settings-content";
import { useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { useText } from "@/shared/lib/text";

type SharedInstructionsField = keyof HostSharedInstructions;

const TEXT_LIMIT = INPUT_LIMITS.sharedInstructionsText;

export function ServerSharedInstructionsSection({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { loadServerSharedInstructions, setServerSharedInstructions } = useMobileWorkspaceActions();
  const setting = useHostSetting(
    queryKeys.serverSharedInstructions(useQueryScope(), serverId),
    () => loadServerSharedInstructions(serverId),
    t("mobile.server.settings.sharedInstructionsLoadFailed"),
    t("mobile.server.settings.sharedInstructionsSaveFailed"),
  );
  const [drafts, setDrafts] = useState<Partial<HostSharedInstructions>>({});
  const current = setting.value;

  function text(field: SharedInstructionsField): string {
    return drafts[field] ?? current?.[field] ?? "";
  }

  function commit(field: SharedInstructionsField) {
    const draft = drafts[field];
    if (!current || draft === undefined) return;
    setDrafts(({ [field]: _committed, ...rest }) => rest);
    if (draft !== current[field])
      setting.save(() => setServerSharedInstructions({ ...current, [field]: draft }, serverId));
  }

  function field(name: SharedInstructionsField, label: string, placeholder: string) {
    return (
      <SettingsRow disclosure={false}>
        <View className="flex-1 gap-2 py-1">
          <Typography.Paragraph>{label}</Typography.Paragraph>
          <TextArea
            accessibilityLabel={label}
            className="min-h-28"
            value={text(name)}
            placeholder={placeholder}
            editable={Boolean(current) && !setting.saving}
            maxLength={TEXT_LIMIT}
            onChangeText={(value: string) => setDrafts((previous) => ({ ...previous, [name]: value }))}
            onBlur={() => commit(name)}
          />
        </View>
      </SettingsRow>
    );
  }

  return (
    <HostSettingSection
      title={t("mobile.server.settings.sharedInstructions")}
      footer={t("mobile.server.settings.sharedInstructionsDescription")}
      failure={setting.failure}
      query={setting.query}
      loadFailed={setting.loadFailed}
    >
      {field("aboutUser", t("mobile.server.settings.aboutUser"), t("mobile.server.settings.aboutUserPlaceholder"))}
      {field("rules", t("mobile.server.settings.sharedRules"), t("mobile.server.settings.sharedRulesPlaceholder"))}
    </HostSettingSection>
  );
}
