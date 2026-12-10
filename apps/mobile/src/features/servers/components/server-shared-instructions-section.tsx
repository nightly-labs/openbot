import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type { HostSharedInstructions } from "@openbot/contracts/ipc";
import { TextArea, Typography } from "heroui-native";
import SlidersHorizontal from "lucide-react-native/icons/sliders-horizontal";
import { useState } from "react";
import { View } from "react-native";
import { useUniwind } from "uniwind";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { HostSettingSection } from "@/features/servers/components/host-setting-section";
import { useHostSetting } from "@/features/servers/model/use-host-setting";
import { SettingsRow } from "@/features/settings/components/settings-content";
import { SettingsSwitch } from "@/features/settings/components/settings-controls";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { useText } from "@/shared/lib/text";

type SharedInstructionsField = "aboutUser" | "rules";

const TEXT_LIMIT = INPUT_LIMITS.sharedInstructionsText;

export function ServerSharedInstructionsSection({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { theme } = useUniwind();
  const { loadServerSharedInstructions, setServerSharedInstructions } = useMobileWorkspaceActions();
  const setting = useHostSetting(
    queryKeys.serverSharedInstructions(useQueryScope(), serverId),
    () => loadServerSharedInstructions(serverId),
    t("mobile.server.settings.sharedInstructionsLoadFailed"),
    t("mobile.server.settings.sharedInstructionsSaveFailed"),
  );
  const [drafts, setDrafts] = useState<Partial<Pick<HostSharedInstructions, SharedInstructionsField>>>({});
  const current = setting.value;

  function text(field: SharedInstructionsField): string {
    return drafts[field] ?? current?.[field] ?? "";
  }

  function dropDraft(field: SharedInstructionsField, draft: string) {
    setDrafts((previous) => {
      if (previous[field] !== draft) return previous;
      const { [field]: _saved, ...rest } = previous;
      return rest;
    });
  }

  function commit(field: SharedInstructionsField) {
    const draft = drafts[field];
    if (!current || draft === undefined) return;
    if (draft === current[field]) {
      dropDraft(field, draft);
      return;
    }
    setting.save(async () => {
      const saved = await setServerSharedInstructions({ ...current, [field]: draft }, serverId);
      dropDraft(field, draft);
      return saved;
    });
  }

  function toggle(enabled: boolean) {
    if (current && enabled !== current.enabled)
      setting.save(() => setServerSharedInstructions({ ...current, enabled }, serverId));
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
            editable={Boolean(current)}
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
      <SettingsRow leading={<RowIcon icon={SlidersHorizontal} />}>
        <SettingsSwitch
          value={current?.enabled ?? false}
          disabled={!current || setting.saving}
          label={t("mobile.server.settings.customBehavior")}
          dark={theme === "dark"}
          onValueChange={toggle}
        />
      </SettingsRow>
      {current?.enabled ? (
        <>
          {field("aboutUser", t("mobile.server.settings.aboutUser"), t("mobile.server.settings.aboutUserPlaceholder"))}
          {field("rules", t("mobile.server.settings.sharedRules"), t("mobile.server.settings.sharedRulesPlaceholder"))}
        </>
      ) : null}
    </HostSettingSection>
  );
}
