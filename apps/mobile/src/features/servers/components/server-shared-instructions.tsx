import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type { HostSharedInstructions } from "@openbot/contracts/ipc";
import SlidersHorizontal from "lucide-react-native/icons/sliders-horizontal";
import { useState } from "react";
import { useUniwind } from "uniwind";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { HostSettingLinkRow } from "@/features/servers/components/host-setting-pages";
import { HostSettingSection } from "@/features/servers/components/host-setting-section";
import { useHostSetting } from "@/features/servers/model/use-host-setting";
import { SettingsContent, SettingsRow } from "@/features/settings/components/settings-content";
import { SettingsSwitch } from "@/features/settings/components/settings-controls";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { useText } from "@/shared/lib/text";
import { useDiscardGuard } from "@/shared/lib/use-discard-guard";

type SharedInstructionsField = "aboutUser" | "rules";

const TEXT_LIMIT = INPUT_LIMITS.sharedInstructionsText;

function useSharedInstructions(serverId: string) {
  const { t } = useText();
  const { loadServerSharedInstructions } = useMobileWorkspaceActions();
  return useHostSetting(
    queryKeys.serverSharedInstructions(useQueryScope(), serverId),
    () => loadServerSharedInstructions(serverId),
    t("mobile.server.settings.sharedInstructionsLoadFailed"),
    t("mobile.server.settings.sharedInstructionsSaveFailed"),
  );
}

export function ServerSharedInstructionsRow({ serverId }: { serverId: string }) {
  const { t } = useText();
  const current = useSharedInstructions(serverId).value;
  return (
    <HostSettingLinkRow
      icon={SlidersHorizontal}
      title={t("mobile.server.settings.sharedInstructions")}
      value={current ? t(current.enabled ? "mobile.settings.agents.on" : "mobile.settings.agents.off") : undefined}
      serverId={serverId}
      setting="sharedInstructions"
    />
  );
}

export function ServerSharedInstructionsPage({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { theme } = useUniwind();
  const { setServerSharedInstructions } = useMobileWorkspaceActions();
  const setting = useSharedInstructions(serverId);
  const [drafts, setDrafts] = useState<Partial<Pick<HostSharedInstructions, SharedInstructionsField>>>({});
  const current = setting.value;

  function text(field: SharedInstructionsField): string {
    return drafts[field] ?? current?.[field] ?? "";
  }

  const dirty = (["aboutUser", "rules"] as const).some(
    (name) => drafts[name] !== undefined && drafts[name] !== current?.[name],
  );
  useDiscardGuard(dirty, { busy: () => setting.saving });

  function saveTexts() {
    if (!current || !dirty) return;
    const next = { ...current, ...drafts };
    setting.save(async () => {
      const saved = await setServerSharedInstructions(next, serverId);
      setDrafts({});
      return saved;
    });
  }

  function toggle(enabled: boolean) {
    if (!current || enabled === current.enabled) return;
    if (!enabled) setDrafts({});
    setting.save(() => setServerSharedInstructions({ ...current, enabled }, serverId));
  }

  function field(name: SharedInstructionsField, label: string, placeholder: string) {
    return (
      <SheetFormField
        multiline
        label={label}
        value={text(name)}
        placeholder={placeholder}
        editable={Boolean(current) && !setting.saving}
        maxLength={TEXT_LIMIT}
        onChangeText={(value: string) => setDrafts((previous) => ({ ...previous, [name]: value }))}
      />
    );
  }

  return (
    <SettingsContent>
      <SheetSaveAction dirty={dirty} canSave={Boolean(current)} pending={setting.saving} onSave={saveTexts} />
      <HostSettingSection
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
      </HostSettingSection>
      {current?.enabled ? (
        <>
          {field("aboutUser", t("mobile.server.settings.aboutUser"), t("mobile.server.settings.aboutUserPlaceholder"))}
          {field("rules", t("mobile.server.settings.sharedRules"), t("mobile.server.settings.sharedRulesPlaceholder"))}
        </>
      ) : null}
    </SettingsContent>
  );
}
