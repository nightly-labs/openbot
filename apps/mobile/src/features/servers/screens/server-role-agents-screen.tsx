import { AGENT_ACCESS_LEVELS, type AgentAccessLevel, agentAccessRank } from "@openbot/contracts/ipc";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useRef, useState } from "react";
import { useCSSVariable, useUniwind } from "uniwind";
import { BloubAvatar } from "@/features/agents/components/bloub-avatar";
import { AccessLevelMenu } from "@/features/servers/components/access-level-menu";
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
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { isIOS } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";
import { useDiscardGuard } from "@/shared/lib/use-discard-guard";
import { Check } from "@/shared/ui/icons";

const ROLE_LEVELS = AGENT_ACCESS_LEVELS.filter((level) => level !== "none");
const EVERYONE_LEVELS = AGENT_ACCESS_LEVELS.filter((level) => level !== "manage");

export function ServerRoleAgentsScreen() {
  const { t, errorMessage } = useText();
  const { theme } = useUniwind();
  const accent = String(useCSSVariable("--openbot-accent"));
  const {
    serverId,
    roleId,
    everyone: everyonePage,
  } = useLocalSearchParams<{
    serverId: string;
    roleId?: string;
    everyone?: string;
  }>();
  const { available, roles, action, everyone, list, agents, save, formFailure } = useServerRoles(serverId);
  const layout = useMobileWorkspaceSelector(({ sidebarByServer }) => sidebarByServer[serverId]?.layout);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [levelChoice, setLevelChoice] = useState<AgentAccessLevel | undefined>();
  const [search, setSearch] = useState("");
  const leaving = useRef(false);
  const role = roleId ? list?.find((candidate) => candidate.id === roleId) : undefined;

  const level = levelChoice ?? (role ? "manage" : "chat");
  const blocked = (agentId: string) =>
    role !== undefined &&
    everyone !== undefined &&
    agentAccessRank(everyoneLevel(everyone, agentId)) >= agentAccessRank(level);
  const pickedIds = [...chosen].filter((agentId) => !blocked(agentId));

  useDiscardGuard(pickedIds.length > 0, { busy: () => action.isPending, leaving: () => leaving.current });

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

  const candidates = agents.filter((agent) =>
    role
      ? roleLevel(role, agent.id) === "none" && everyoneLevel(everyone, agent.id) !== "manage"
      : everyoneLevel(everyone, agent.id) === "manage",
  );
  const query = search.trim().toLocaleLowerCase();
  const shown = candidates.filter((agent) => !query || agent.name.toLocaleLowerCase().includes(query));
  const picked = candidates.filter((agent) => chosen.has(agent.id) && !blocked(agent.id)).map((agent) => agent.id);
  const groups = roleFolderGroups(shown, layout, t("mobile.agent.section.unassigned"));
  const toggle = (agentId: string) => {
    const next = new Set(chosen);
    if (next.has(agentId)) next.delete(agentId);
    else next.add(agentId);
    setChosen(next);
  };
  const add = () =>
    void save((change) => {
      if (!role) {
        for (const agentId of picked) change.everyone[agentId] = level;
        return;
      }
      const target = change.roles.find((candidate) => candidate.id === role.id);
      if (target) for (const agentId of picked) target.agents[agentId] = level;
    }, "form").then((saved) => {
      if (!saved) return;
      leaving.current = true;
      router.back();
    });
  const placeholder = t("mobile.server.roles.searchAgents");

  return (
    <SettingsContent>
      <Stack.Screen options={{ title: t("mobile.server.roles.addAgents") }} />
      <SheetSaveAction
        dirty={picked.length > 0}
        canSave={picked.length > 0}
        pending={action.isPending}
        label={t("mobile.server.roles.addCount", { count: picked.length })}
        onSave={add}
      />
      {isIOS ? (
        <Stack.SearchBar
          placeholder={placeholder}
          autoCapitalize="none"
          hideWhenScrolling={false}
          hideNavigationBar={false}
          onChangeText={(event) => setSearch(event.nativeEvent.text)}
          onCancelButtonPress={() => setSearch("")}
        />
      ) : (
        <SheetFormField
          label={placeholder}
          hideLabel
          appearance="soft"
          placeholder={placeholder}
          autoCapitalize="none"
          autoCorrect={false}
          value={search}
          onChangeText={setSearch}
        />
      )}
      <SettingsSection
        footer={
          role ? t("mobile.server.roles.addRoleHint", { role: role.name }) : t("mobile.server.roles.addEveryoneHint")
        }
      >
        <SettingsRow
          disclosure={false}
          trailing={
            <AccessLevelMenu
              value={level}
              options={(role ? ROLE_LEVELS : EVERYONE_LEVELS).map((option) => ({
                value: option,
                label: t(AGENT_ACCESS_LEVEL_KEYS[option]),
              }))}
              enabled={!action.isPending}
              dark={theme === "dark"}
              label={t("mobile.server.roles.levelToGive")}
              onChange={setLevelChoice}
            />
          }
        >
          <Typography.Paragraph>{t("mobile.server.roles.levelToGive")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      <SaveError
        error={formFailure === undefined ? null : errorMessage(formFailure, t("mobile.server.roles.saveFailed"))}
        cause={formFailure}
        className="px-4"
      />
      {candidates.length === 0 ? <SettingsNote>{t("mobile.server.roles.noCandidates")}</SettingsNote> : null}
      {candidates.length > 0 && shown.length === 0 ? (
        <SettingsNote>{t("mobile.server.roles.noMatch", { query: search.trim() })}</SettingsNote>
      ) : null}
      {groups.map((group) => (
        <SettingsSection key={group.id} title={group.name ?? t("mobile.server.roles.agents")}>
          {group.agents.map((agent) => {
            const off = blocked(agent.id) || action.isPending;
            const checked = !blocked(agent.id) && chosen.has(agent.id);
            const floor = everyoneLevel(everyone, agent.id);
            return (
              <SettingsRow
                key={agent.id}
                checked={checked}
                multiple
                disclosure={false}
                disabled={off}
                supportingText={
                  role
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
                trailing={checked ? <Check size={18} color={accent} /> : null}
                onPress={() => toggle(agent.id)}
              >
                <Typography.Paragraph numberOfLines={1}>{agent.name}</Typography.Paragraph>
              </SettingsRow>
            );
          })}
        </SettingsSection>
      ))}
    </SettingsContent>
  );
}
