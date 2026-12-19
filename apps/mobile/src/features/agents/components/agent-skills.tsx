import { type InstalledSkill, SKILL_CREATION_REQUEST } from "@openbot/contracts/ipc";
import type { MobileTranslate } from "@openbot/i18n/mobile";
import { type QueryKey, useQueryClient } from "@tanstack/react-query";
import { Stack, useNavigation } from "expo-router";
import { StackActions } from "expo-router/react-navigation";
import { Typography } from "heroui-native";
import { useEffect, useRef, useState } from "react";
import { useUniwind } from "uniwind";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { requestComposerFocus, requestComposerText } from "@/features/chat/model/composer-requests";
import { SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { type MobileAgent, useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import { AndroidHeaderButton } from "@/shared/components/android-header-button";
import { AppSwitch } from "@/shared/components/app-switch";
import { SwitchHost } from "@/shared/components/switch-host";
import { haptics } from "@/shared/lib/haptics";
import { useNativeLabelFont } from "@/shared/lib/native-label-font";
import { isAndroid, isIOS } from "@/shared/lib/platform";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText, useText } from "@/shared/lib/text";
import { Plus } from "@/shared/ui/icons";

const CHAT_ROUTE = "chat/[agentId]";

export function CreateSkillAction({ agent }: { agent: MobileAgent }) {
  const { t } = useText();
  const sheetStack = useNavigation().getParent();
  const sent = useRef(false);
  useEffect(
    () => () => {
      if (sent.current) requestComposerFocus({ serverId: agent.serverId, agentId: agent.id });
    },
    [agent.serverId, agent.id],
  );
  const create = () => {
    if (!sheetStack) return;
    void haptics.impact("light");
    requestComposerText({ serverId: agent.serverId, agentId: agent.id, text: SKILL_CREATION_REQUEST });
    sent.current = true;
    const state = sheetStack.getState();
    const below = state?.routes[state.index - 1];
    const params = below?.params;
    if (below?.name === CHAT_ROUTE && params && "agentId" in params && params.agentId === agent.id) {
      sheetStack.goBack();
    } else {
      sheetStack.dispatch(StackActions.replace(CHAT_ROUTE, { agentId: agent.id }));
    }
  };
  if (isAndroid)
    return (
      <AndroidHeaderButton
        placement="right"
        icon={Plus}
        accessibilityLabel={t("mobile.agent.skill.create")}
        onPress={create}
      />
    );
  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Button
        icon={isIOS ? "plus" : undefined}
        accessibilityLabel={t("mobile.agent.skill.create")}
        onPress={create}
      >
        {isIOS ? undefined : "+"}
      </Stack.Toolbar.Button>
    </Stack.Toolbar>
  );
}

export function AgentSkills({
  agent,
  skills,
  manage,
  queryKey,
}: {
  agent: MobileAgent;
  skills: InstalledSkill[];
  manage: boolean;
  queryKey: QueryKey;
}) {
  const { t } = useText();
  const workspace = useMobileWorkspaceActions();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [removing, setRemoving] = useState<ReadonlySet<string>>(new Set());
  const [updating, setUpdating] = useState<ReadonlySet<string>>(new Set());

  function updateSkills(change: (list: InstalledSkill[]) => InstalledSkill[]) {
    queryClient.setQueryData<InstalledSkill[] | null>(queryKey, (list) => list && change(list));
  }

  function run(
    skill: InstalledSkill,
    send: () => Promise<void>,
    failure: string,
    onFailure?: () => void | Promise<void>,
  ) {
    setBusy((current) => new Set(current).add(skill.skillId));
    send()
      .then(() => void haptics.notification("success"))
      .catch((cause: unknown) => {
        const refresh = onFailure?.();
        const text = currentText();
        showFailureAlert(cause, "agent", failure, text.errorMessage(cause, text.t("mobile.agent.menu.actionFailed")));
        return refresh;
      })
      .finally(() => setBusy((current) => withoutItem(current, skill.skillId)));
  }

  function setEnabled(skill: InstalledSkill, enabled: boolean) {
    void haptics.selection();
    const replace = (next: InstalledSkill) =>
      updateSkills((list) => list.map((item) => (item.skillId === skill.skillId ? next : item)));
    void queryClient.cancelQueries({ queryKey, exact: true });
    replace({ ...skill, enabled });
    run(
      skill,
      async () => {
        const saved = await workspace.setAgentSkillEnabled(
          { agentId: agent.id, skillId: skill.skillId, enabled },
          agent.serverId,
        );
        replace({ ...skill, ...saved });
      },
      currentText().t(enabled ? "mobile.agent.skill.enableFailed" : "mobile.agent.skill.disableFailed", {
        name: skill.name,
      }),
      () => replace(skill),
    );
  }

  function uninstall(skill: InstalledSkill) {
    setRemoving((current) => new Set(current).add(skill.skillId));
    run(
      skill,
      async () => {
        await workspace.uninstallAgentSkill(
          {
            agentId: agent.id,
            skillId: skill.skillId,
            ...(skill.state === "modified" ? { removeModified: true } : {}),
          },
          agent.serverId,
        );
        updateSkills((list) => list.filter((item) => item.skillId !== skill.skillId));
        setRemoving((current) => withoutItem(current, skill.skillId));
      },
      currentText().t("mobile.agent.skill.uninstallFailed", { name: skill.name }),
      () => setRemoving((current) => withoutItem(current, skill.skillId)),
    );
  }

  function confirmUninstall(skill: InstalledSkill) {
    const { t } = currentText();
    showConfirmSheet(
      t("mobile.agent.skill.uninstallTitle", { name: skill.name }),
      t(skill.state === "modified" ? "mobile.agent.skill.uninstallModifiedBody" : "mobile.agent.skill.uninstallBody"),
      [
        { text: t("common.cancel"), style: "cancel" },
        { text: t("mobile.agent.skill.uninstall"), style: "destructive", onPress: () => uninstall(skill) },
      ],
    );
  }

  function update(skill: InstalledSkill) {
    setUpdating((current) => new Set(current).add(skill.skillId));
    run(
      skill,
      async () => {
        const saved = await workspace.installAgentSkill(
          {
            agentId: agent.id,
            skillId: skill.skillId,
            ...(skill.state === "modified" ? { replaceModified: true } : {}),
          },
          agent.serverId,
        );
        updateSkills((list) => list.map((item) => (item.skillId === skill.skillId ? saved : item)));
        setUpdating((current) => withoutItem(current, skill.skillId));
      },
      currentText().t("mobile.agent.skill.updateFailed", { name: skill.name }),
      () => {
        setUpdating((current) => withoutItem(current, skill.skillId));
        return queryClient.invalidateQueries({ queryKey, exact: true });
      },
    );
  }

  function confirmUpdate(skill: InstalledSkill) {
    if (skill.state !== "modified") {
      update(skill);
      return;
    }
    const { t } = currentText();
    showConfirmSheet(
      t("mobile.agent.skill.replaceTitle", { name: skill.name }),
      t("mobile.agent.skill.replaceBody", { version: skill.availableVersion }),
      [
        { text: t("common.cancel"), style: "cancel" },
        { text: t("mobile.agent.skill.replace"), style: "destructive", onPress: () => update(skill) },
      ],
    );
  }

  const managed = skills.filter((skill) => manage && skill.origin !== "workspace");
  const readOnly = skills.filter((skill) => !managed.includes(skill));
  return (
    <>
      {managed.map((skill) => (
        <ManagedSkill
          key={skill.skillId}
          skill={skill}
          busy={busy.has(skill.skillId)}
          removing={removing.has(skill.skillId)}
          updating={updating.has(skill.skillId)}
          onEnabledChange={(enabled) => setEnabled(skill, enabled)}
          onUpdate={() => confirmUpdate(skill)}
          onUninstall={() => confirmUninstall(skill)}
        />
      ))}
      {readOnly.length || !skills.length ? (
        <SettingsSection>
          {readOnly.map((skill) => (
            <SettingsRow key={skill.skillId} supportingText={skillMeta(skill, t, true)}>
              <Typography.Paragraph numberOfLines={1}>{skill.name}</Typography.Paragraph>
              <SkillDescription skill={skill} />
            </SettingsRow>
          ))}
          {!skills.length ? (
            <SettingsRow>
              <Typography.Paragraph className="text-grouped-secondary">
                {t("mobile.agent.info.noSkills")}
              </Typography.Paragraph>
            </SettingsRow>
          ) : null}
        </SettingsSection>
      ) : null}
    </>
  );
}

function ManagedSkill({
  skill,
  busy,
  removing,
  updating,
  onEnabledChange,
  onUpdate,
  onUninstall,
}: {
  skill: InstalledSkill;
  busy: boolean;
  removing: boolean;
  updating: boolean;
  onEnabledChange: (enabled: boolean) => void;
  onUpdate: () => void;
  onUninstall: () => void;
}) {
  const { t } = useText();
  const nativeLabelFont = useNativeLabelFont();
  const { theme } = useUniwind();
  return (
    <SettingsSection>
      <SettingsRow supportingText={skillMeta(skill, t, false)}>
        <SwitchHost
          matchContents={{ vertical: true }}
          style={{ width: "100%" }}
          colorScheme={theme === "dark" ? "dark" : "light"}
        >
          <AppSwitch
            label={skill.name}
            value={skill.enabled !== false}
            disabled={busy}
            modifiers={nativeLabelFont}
            onValueChange={onEnabledChange}
          />
        </SwitchHost>
        <SkillDescription skill={skill} />
      </SettingsRow>
      {skill.state !== "installed" ? (
        <SettingsRow
          disclosure={false}
          disabled={busy}
          accessibilityLabel={
            hasNewerVersion(skill)
              ? t("mobile.agent.skill.updateNamed", { name: skill.name, version: skill.availableVersion })
              : t("mobile.agent.skill.repairNamed", { name: skill.name })
          }
          onPress={onUpdate}
        >
          <Typography.Paragraph>
            {updating
              ? t("mobile.agent.skill.updating")
              : hasNewerVersion(skill)
                ? t("mobile.agent.skill.updateTo", { version: skill.availableVersion })
                : t("mobile.agent.skill.repair")}
          </Typography.Paragraph>
        </SettingsRow>
      ) : null}
      <SettingsRow
        disclosure={false}
        disabled={busy}
        accessibilityLabel={t("mobile.agent.skill.uninstallNamed", { name: skill.name })}
        onPress={onUninstall}
      >
        <Typography.Paragraph className="text-danger-text">
          {t(removing ? "mobile.agent.skill.uninstalling" : "mobile.agent.skill.uninstall")}
        </Typography.Paragraph>
      </SettingsRow>
    </SettingsSection>
  );
}

function SkillDescription({ skill }: { skill: InstalledSkill }) {
  return skill.description ? (
    <Typography.Paragraph type="body-xs" numberOfLines={3} className="text-grouped-secondary">
      {skill.description}
    </Typography.Paragraph>
  ) : null;
}

function withoutItem(set: ReadonlySet<string>, item: string): ReadonlySet<string> {
  const next = new Set(set);
  next.delete(item);
  return next;
}

function hasNewerVersion(skill: InstalledSkill): boolean {
  return skill.availableVersion > skill.installedVersion;
}

function skillMeta(skill: InstalledSkill, t: MobileTranslate, showDisabled: boolean): string {
  const parts = [
    skill.origin === "workspace"
      ? (skill.location ?? t("mobile.agent.skill.workspaceFolder"))
      : `v${skill.installedVersion}`,
    skill.origin !== "workspace" && hasNewerVersion(skill)
      ? t("mobile.agent.skill.updateAvailable", { version: skill.availableVersion })
      : null,
    skill.state === "needs-repair" ? t("mobile.agent.skill.needsRepair") : null,
    skill.state === "modified" ? t("mobile.agent.skill.modified") : null,
    showDisabled && skill.enabled === false ? t("mobile.agent.skill.disabled") : null,
  ];
  return parts.filter(Boolean).join(" · ");
}
