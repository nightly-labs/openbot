import { AGENT_ACCESS_LEVELS, type AgentAccessLevel, agentAccessRank } from "@openbot/contracts/ipc";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useState } from "react";
import { I18nManager, Pressable, View } from "react-native";
import { useCSSVariable, useUniwind } from "uniwind";
import { BloubAvatar } from "@/features/agents/components/bloub-avatar";
import { AccessLevelMenu } from "@/features/servers/components/access-level-menu";
import { RoleHeaderActions } from "@/features/servers/components/role-header-actions";
import { ServerLoadFailedView } from "@/features/servers/components/server-load-failed-view";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { roleFolderGroups } from "@/features/servers/model/role-folders";
import { AGENT_ACCESS_LEVEL_KEYS } from "@/features/servers/model/server-role";
import { everyoneLevel, roleLevel, useServerRoles } from "@/features/servers/model/use-server-roles";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import type { MobileAgent } from "@/features/workspace/model/workspace-types";
import { haptics } from "@/shared/lib/haptics";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { useText } from "@/shared/lib/text";
import { ChevronDown, Folder } from "@/shared/ui/icons";

const ROLE_LEVELS = AGENT_ACCESS_LEVELS.filter((level) => level !== "none");

function FolderHeader({
  name,
  count,
  open,
  onToggle,
}: {
  name: string;
  count: number;
  open: boolean;
  onToggle: () => void;
}) {
  const { t } = useText();
  const muted = String(useCSSVariable("--openbot-text-grouped-secondary"));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("mobile.server.roles.folderLabel", { name, count })}
      accessibilityState={{ expanded: open }}
      className="min-h-8 flex-row items-center gap-1.5 self-start px-4"
      hitSlop={8}
      onPress={() => {
        void haptics.selection();
        onToggle();
      }}
    >
      <Folder size={14} color={muted} />
      <Typography type="body-xs" className="shrink text-grouped-secondary" numberOfLines={1}>
        {t("mobile.server.roles.folder", { name, count })}
      </Typography>
      <ChevronDown
        size={14}
        color={muted}
        style={{ transform: [{ rotate: open ? "0deg" : I18nManager.isRTL ? "90deg" : "-90deg" }] }}
      />
    </Pressable>
  );
}

export function ServerRoleScreen() {
  const { t } = useText();
  const { theme } = useUniwind();
  const {
    serverId,
    roleId,
    everyone: everyonePage,
  } = useLocalSearchParams<{
    serverId: string;
    roleId?: string;
    everyone?: string;
  }>();
  const { available, roles, action, everyone, list, agents, save } = useServerRoles(serverId);
  const layout = useMobileWorkspaceSelector(({ sidebarByServer }) => sidebarByServer[serverId]?.layout);
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const role = roleId ? list?.find((candidate) => candidate.id === roleId) : undefined;

  if (!available)
    return <ServerUnavailablePage serverId={serverId} permits={(checks) => checks.canManageServerRoles(serverId)} />;
  if ((!everyone || !list) && roles.isError)
    return (
      <SettingsContent>
        <ServerLoadFailedView
          title={t("mobile.server.roles.loadFailed")}
          error={roles.error}
          retrying={roles.isFetching}
          onRetry={() => void roles.refetch()}
        />
      </SettingsContent>
    );
  if (!everyone || !list || !(role || everyonePage))
    return (
      <SettingsContent>
        <SettingsNote>
          {!everyone || !list ? t("mobile.server.roles.loading") : t("mobile.server.roles.gone")}
        </SettingsNote>
      </SettingsContent>
    );

  const title = role ? role.name : t("mobile.server.roles.everyone");
  const level = (agentId: string) => (role ? roleLevel(role, agentId) : everyoneLevel(everyone, agentId));
  const assigned = agents.filter((agent) =>
    role ? roleLevel(role, agent.id) !== "none" : everyoneLevel(everyone, agent.id) !== "manage",
  );
  const shownIds = new Set(assigned.map((agent) => agent.id));
  const canAdd = agents.some(
    (agent) => !shownIds.has(agent.id) && (!role || everyoneLevel(everyone, agent.id) !== "manage"),
  );
  const give = (agentId: string, next: AgentAccessLevel) => {
    if (next === level(agentId)) return;
    void save((change) => {
      if (!role) {
        change.everyone[agentId] = next;
        return;
      }
      const target = change.roles.find((candidate) => candidate.id === role.id);
      if (target) target.agents[agentId] = next;
    });
  };
  const groups = roleFolderGroups(assigned, layout, t("mobile.agent.section.unassigned"));
  const summary = t("mobile.server.roles.summary", {
    members: role
      ? t("mobile.server.roles.memberCount", { count: role.memberIds.length })
      : t("mobile.server.roles.allMembers"),
    agents: t("mobile.server.roles.agentCount", { count: assigned.length }),
  });

  const agentRow = (agent: MobileAgent) => {
    const floor = role ? everyoneLevel(everyone, agent.id) : undefined;
    const levels = role ? ROLE_LEVELS : AGENT_ACCESS_LEVELS;
    return (
      <SettingsRow
        key={agent.id}
        disclosure={false}
        supportingText={
          floor && floor !== "none"
            ? t("mobile.server.roles.everyoneLevel", { level: t(AGENT_ACCESS_LEVEL_KEYS[floor]) })
            : undefined
        }
        leading={
          <BloubAvatar
            agentId={agent.id}
            serverId={agent.serverId}
            hue={agent.avatarHue}
            color={agent.avatarColor}
            seed={agent.avatarSeed}
            size={36}
            animateIdle={false}
          />
        }
        trailing={
          <AccessLevelMenu
            value={level(agent.id)}
            options={levels.map((option) => ({
              value: option,
              label: t(AGENT_ACCESS_LEVEL_KEYS[option]),
              disabled: floor !== undefined && agentAccessRank(option) <= agentAccessRank(floor),
            }))}
            enabled={!action.isPending}
            dark={theme === "dark"}
            label={t("mobile.server.roles.agentLevel", { role: title, agent: agent.name })}
            extra={
              role
                ? {
                    label: t("mobile.server.roles.removeAgent", { role: role.name }),
                    onPress: () => give(agent.id, "none"),
                  }
                : undefined
            }
            onChange={(next) => give(agent.id, next)}
          />
        }
      >
        <Typography.Paragraph numberOfLines={1}>{agent.name}</Typography.Paragraph>
      </SettingsRow>
    );
  };

  return (
    <SettingsContent>
      <Stack.Screen options={{ title }} />
      <RoleHeaderActions
        canAdd={canAdd}
        disabled={action.isPending}
        onAdd={() =>
          router.push({
            pathname: "/server-settings/role-agents",
            params: role ? { serverId, roleId: role.id } : { serverId, everyone: "1" },
          })
        }
        menu={
          role
            ? {
                roleName: role.name,
                onRename: () =>
                  router.push({ pathname: "/server-settings/role-name", params: { serverId, roleId: role.id } }),
                onDelete: () =>
                  showConfirmSheet(
                    t("mobile.server.roles.deleteTitle", { name: role.name }),
                    t("mobile.server.roles.deleteBody"),
                    [
                      { text: t("common.cancel"), style: "cancel" },
                      {
                        text: t("mobile.server.roles.delete"),
                        style: "destructive",
                        onPress: () =>
                          void save((change) => {
                            change.roles = change.roles.filter((candidate) => candidate.id !== role.id);
                          }).then((deleted) => {
                            if (deleted) router.back();
                          }),
                      },
                    ],
                  ),
              }
            : null
        }
      />
      <SettingsNote>{summary}</SettingsNote>
      {role ? null : (
        <SettingsSection footer={t("mobile.server.roles.everyoneHint")}>
          <SettingsRow disclosure={false} value={t(AGENT_ACCESS_LEVEL_KEYS.manage)}>
            <Typography.Paragraph>
              {t("mobile.server.roles.otherAgents", { count: agents.length - assigned.length })}
            </Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      )}
      {groups.length === 0 ? (
        <SettingsSection title={t("mobile.server.roles.agents")}>
          <SettingsRow disclosure={false}>
            <Typography.Paragraph className="text-grouped-secondary">
              {t(role ? "mobile.server.roles.noRoleAgents" : "mobile.server.roles.noEveryoneAgents")}
            </Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
      {groups.map((group) => {
        if (group.name === null)
          return (
            <SettingsSection key={group.id} title={t("mobile.server.roles.agents")}>
              {group.agents.map(agentRow)}
            </SettingsSection>
          );
        const open = !closed.has(group.id);
        return (
          <View key={group.id} className="gap-2">
            <FolderHeader
              name={group.name}
              count={group.agents.length}
              open={open}
              onToggle={() => {
                const next = new Set(closed);
                if (open) next.add(group.id);
                else next.delete(group.id);
                setClosed(next);
              }}
            />
            {open ? <SettingsSection>{group.agents.map(agentRow)}</SettingsSection> : null}
          </View>
        );
      })}
      {role ? <SettingsNote>{t("mobile.server.roles.memberHint")}</SettingsNote> : null}
    </SettingsContent>
  );
}
