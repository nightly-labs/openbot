import { MCP_GRANT_AGENT_LIMIT } from "@openbot/contracts/openbot-mcp";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, View } from "react-native";
import { useCSSVariable, useUniwind } from "uniwind";
import { AgentSelectAllMenu } from "@/features/agents/components/agent-choice-list";
import { BloubAvatarThumbnail } from "@/features/agents/components/bloub-avatar";
import {
  ActionRow,
  copyValue,
  HeaderTextAction,
  McpAccessUnavailable,
  useGrantSummary,
  useMcpAccessGate,
} from "@/features/servers/components/openbot-mcp-parts";
import {
  COMMON_MCP_ACTIONS,
  draftNamed,
  draftResourceIds,
  draftValid,
  MCP_CONNECTION_NAME,
  missingResourceAgents,
  nameTaken,
  needsAgent,
  needsResourceIds,
  useConnectionFlow,
} from "@/features/servers/model/openbot-mcp-connection";
import { roleFolderGroups } from "@/features/servers/model/role-folders";
import { useLockedAction } from "@/features/servers/model/use-locked-action";
import { useOpenBotMcp } from "@/features/servers/model/use-openbot-mcp";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { SettingsSwitch } from "@/features/settings/components/settings-controls";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { haptics } from "@/shared/lib/haptics";
import { isIOS } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";
import { useDiscardGuard } from "@/shared/lib/use-discard-guard";
import { Check, ChevronDown, ChevronUp, CircleCheck, Copy, FileCode, KeyRound } from "@/shared/ui/icons";

function backToMcpAccess(serverId: string) {
  router.dismissTo({ pathname: "/server-settings/openbot-mcp", params: { serverId } });
}

export function ServerOpenBotMcpNewScreen() {
  const { t } = useText();
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const available = useMcpAccessGate(serverId);
  const { state } = useOpenBotMcp(serverId);
  const draft = useConnectionFlow((flow) => (flow.draft?.serverId === serverId ? flow.draft : null));
  const update = useConnectionFlow((flow) => flow.update);
  useDiscardGuard(Boolean(draft?.name));
  if (!available) return <McpAccessUnavailable serverId={serverId} />;
  if (!draft || !state) return <SettingsContent />;
  const taken = nameTaken(draft, state);
  const malformed = draft.name.length > 0 && !MCP_CONNECTION_NAME.test(draft.name);
  const ready = draftNamed(draft, state) && !needsAgent(draft);
  const agentCount = draft.agentIds.length;
  const agentsValue =
    agentCount === 0
      ? t("mobile.server.incomingMcp.noAgents")
      : agentCount === state.agents.length && agentCount > 1
        ? t("mobile.server.incomingMcp.allAgents", { count: agentCount })
        : t("mobile.server.incomingMcp.agentCount", { count: agentCount });
  return (
    <SettingsContent>
      <HeaderTextAction
        label={t("mobile.server.incomingMcp.next")}
        disabled={!ready}
        onPress={() => router.push({ pathname: "/server-settings/openbot-mcp-permissions", params: { serverId } })}
      />
      <SheetFormField
        label={t("mobile.server.incomingMcp.name")}
        placeholder={t("mobile.server.incomingMcp.namePlaceholder")}
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus
        maxLength={48}
        value={draft.name}
        hint={t("mobile.server.incomingMcp.nameHint")}
        error={
          taken
            ? t("mobile.server.incomingMcp.nameTaken", { name: draft.name })
            : malformed
              ? t("mobile.server.incomingMcp.nameHint")
              : undefined
        }
        returnKeyType="next"
        onChangeText={(name) => update({ name })}
      />
      <SettingsSection footer={needsAgent(draft) ? t("mobile.server.incomingMcp.needAgent") : null}>
        <SettingsRow
          value={agentsValue}
          onPress={() => router.push({ pathname: "/server-settings/openbot-mcp-agents", params: { serverId } })}
        >
          <Typography.Paragraph>{t("mobile.server.incomingMcp.agents")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
    </SettingsContent>
  );
}

export function ServerOpenBotMcpAgentsScreen() {
  const { t } = useText();
  const accent = String(useCSSVariable("--openbot-accent"));
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const available = useMcpAccessGate(serverId);
  const { state } = useOpenBotMcp(serverId);
  const draft = useConnectionFlow((flow) => (flow.draft?.serverId === serverId ? flow.draft : null));
  const update = useConnectionFlow((flow) => flow.update);
  const layout = useMobileWorkspaceSelector(({ sidebarByServer }) => sidebarByServer[serverId]?.layout);
  const workspaceAgents = useMobileWorkspaceSelector((workspace) => workspace.agents);
  const [search, setSearch] = useState("");
  const eligible = useMemo(() => {
    const profiles = new Map(
      workspaceAgents.filter((agent) => agent.serverId === serverId).map((agent) => [agent.id, agent]),
    );
    return (state?.agents ?? []).map((agent) => ({ ...agent, profile: profiles.get(agent.id) }));
  }, [serverId, state?.agents, workspaceAgents]);
  if (!available) return <McpAccessUnavailable serverId={serverId} />;
  if (!draft || !state) return <SettingsContent />;
  const chosen = new Set(draft.agentIds);
  const query = search.trim().toLocaleLowerCase();
  const shown = eligible.filter((agent) => !query || agent.name.toLocaleLowerCase().includes(query));
  const groups = roleFolderGroups(shown, layout);
  const canSelectAll = eligible.length <= MCP_GRANT_AGENT_LIMIT;
  const full = draft.agentIds.length >= MCP_GRANT_AGENT_LIMIT;
  const toggle = (agentId: string) => {
    void haptics.selection();
    update({
      agentIds: chosen.has(agentId) ? draft.agentIds.filter((id) => id !== agentId) : [...draft.agentIds, agentId],
    });
  };
  const placeholder = t("mobile.server.incomingMcp.searchAgents");
  return (
    <SettingsContent>
      <AgentSelectAllMenu
        label={t("mobile.server.incomingMcp.selectAll")}
        selectAll={t("mobile.server.incomingMcp.selectAll")}
        deselectAll={t("mobile.server.incomingMcp.deselectAll")}
        canSelect={canSelectAll && draft.agentIds.length < eligible.length}
        canDeselect={draft.agentIds.length > 0}
        onSelectAll={() => update({ agentIds: eligible.map((agent) => agent.id) })}
        onDeselectAll={() => update({ agentIds: [] })}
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
      {needsAgent(draft) ? <SettingsNote>{t("mobile.server.incomingMcp.needAgent")}</SettingsNote> : null}
      {!canSelectAll ? (
        <SettingsNote>{t("mobile.server.incomingMcp.agentLimit", { limit: MCP_GRANT_AGENT_LIMIT })}</SettingsNote>
      ) : null}
      {eligible.length > 0 && shown.length === 0 ? (
        <SettingsNote>{t("mobile.server.incomingMcp.noAgentsMatch")}</SettingsNote>
      ) : null}
      {groups.map((group) => (
        <SettingsSection key={group.id} title={group.name ?? t("mobile.server.incomingMcp.agents")}>
          {group.agents.map((agent) => {
            const checked = chosen.has(agent.id);
            return (
              <SettingsRow
                key={agent.id}
                checked={checked}
                multiple
                disclosure={false}
                disabled={!checked && full}
                leading={
                  agent.profile ? (
                    <BloubAvatarThumbnail
                      agentId={agent.id}
                      serverId={serverId}
                      seed={agent.profile.avatarSeed}
                      hue={agent.profile.avatarHue}
                      color={agent.profile.avatarColor}
                      avatarUrl={agent.profile.avatarUrl ?? null}
                      size={32}
                    />
                  ) : (
                    <BloubAvatarThumbnail agentId={agent.id} serverId={serverId} seed={agent.id} hue={null} size={32} />
                  )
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

export function ServerOpenBotMcpPermissionsScreen() {
  const { t, format, errorMessage } = useText();
  const { theme } = useUniwind();
  const dark = theme === "dark";
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const available = useMcpAccessGate(serverId);
  const { state, manage } = useOpenBotMcp(serverId);
  const draft = useConnectionFlow((flow) => (flow.draft?.serverId === serverId ? flow.draft : null));
  const update = useConnectionFlow((flow) => flow.update);
  const finish = useConnectionFlow((flow) => flow.finish);
  const summary = useGrantSummary(state);
  const action = useLockedAction();
  if (!available) return <McpAccessUnavailable serverId={serverId} />;
  if (!draft || !state) return <SettingsContent />;
  const shown = state.actions.filter(
    (item) => draft.more || COMMON_MCP_ACTIONS.has(item) || draft.actions.includes(item),
  );
  const toggleAction = (item: string, on: boolean) =>
    update({ actions: on ? [...draft.actions, item] : draft.actions.filter((value) => value !== item) });
  const toggleResource = (id: string, on: boolean) =>
    update({ selected: on ? [...draft.selected, id] : draft.selected.filter((value) => value !== id) });
  const redirectUri = draft.redirectUri.trim();
  const missingAgentsHint = (missing: readonly string[]) => {
    if (!missing.length) return undefined;
    const names = missing.flatMap((agentId) => {
      const name = state.agents.find((agent) => agent.id === agentId)?.name;
      return name ? [name] : [];
    });
    if (names.length < missing.length) return t("mobile.server.incomingMcp.channelUnavailable");
    return t("mobile.server.incomingMcp.channelNeedsAgents", { names: format.list(names) });
  };

  function create() {
    if (!draft || !draftValid(draft, state)) return;
    const current = draft;
    void action.perform(
      async () => {
        const created = await manage({
          action: "create",
          name: current.name,
          agentIds: current.agentIds,
          actions: current.actions,
          resourceIds: draftResourceIds(current, state),
          runsPerHour: 30,
          ...(current.remoteKey ? { remoteKey: true } : {}),
          ...(redirectUri ? { redirectUri } : {}),
        });
        finish({
          serverId,
          name: current.name,
          url: created.connection?.url ?? created.grants.find((grant) => grant.name === current.name)?.url ?? null,
          apiKey: created.connection?.apiKey ?? null,
          config: created.config ?? null,
          oauth: Boolean(redirectUri),
        });
        router.replace({ pathname: "/server-settings/openbot-mcp-created", params: { serverId } });
      },
      (failure) => errorMessage(failure, t("error.mcp.managementFailed")),
    );
  }

  return (
    <SettingsContent>
      <SheetSaveAction
        dirty
        canSave={draftValid(draft, state)}
        pending={action.busy}
        label={t("mobile.server.incomingMcp.create")}
        onSave={create}
      />
      {action.error ? <SettingsNote>{action.error}</SettingsNote> : null}
      <SettingsSection title={t("mobile.server.incomingMcp.permissions")}>
        {shown.map((item) => (
          <SettingsRow key={item} disclosure={false}>
            <SettingsSwitch
              value={draft.actions.includes(item)}
              disabled={action.busy}
              label={summary.actionLabel(item)}
              dark={dark}
              onValueChange={(on) => toggleAction(item, on)}
            />
          </SettingsRow>
        ))}
        <ActionRow
          icon={draft.more ? ChevronUp : ChevronDown}
          label={t(draft.more ? "mobile.server.incomingMcp.fewerOptions" : "mobile.server.incomingMcp.moreOptions")}
          onPress={() => update({ more: !draft.more })}
        />
      </SettingsSection>
      {draft.actions.map((item) => {
        const choices = (state.resources ?? []).filter((resource) => resource.action === item);
        if (choices.length === 0) return null;
        return (
          <SettingsSection key={item} title={summary.actionLabel(item)}>
            {choices.map((resource) => {
              const missing = missingResourceAgents(draft, state, resource.id);
              return (
                <SettingsRow key={resource.id} disclosure={false} description={missingAgentsHint(missing)}>
                  <SettingsSwitch
                    value={draft.selected.includes(resource.id) && !missing.length}
                    disabled={action.busy || missing.length > 0}
                    label={resource.name}
                    dark={dark}
                    onValueChange={(on) => toggleResource(resource.id, on)}
                  />
                </SettingsRow>
              );
            })}
          </SettingsSection>
        );
      })}
      {needsResourceIds(draft) ? (
        <SheetFormField
          label={t("mobile.server.incomingMcp.resourceIds")}
          placeholder={t("mobile.server.incomingMcp.resourceIdsPlaceholder")}
          hint={t("mobile.server.incomingMcp.resourceIdsHint")}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!action.busy}
          value={draft.resourceIds}
          onChangeText={(resourceIds) => update({ resourceIds })}
        />
      ) : null}
      {state.publicOrigin ? (
        <View className="gap-7">
          <SettingsSection title={t("mobile.server.incomingMcp.address")}>
            <SettingsRow disclosure={false}>
              <SettingsSwitch
                value={draft.remoteKey}
                disabled={action.busy || Boolean(redirectUri)}
                label={t("mobile.server.incomingMcp.publicKey")}
                dark={dark}
                onValueChange={(remoteKey) => update({ remoteKey })}
              />
            </SettingsRow>
          </SettingsSection>
          {!draft.remoteKey && (draft.more || redirectUri) ? (
            <SheetFormField
              label={t("mobile.server.incomingMcp.redirect")}
              placeholder={t("mobile.server.incomingMcp.redirectPlaceholder")}
              autoCapitalize="none"
              autoCorrect={false}
              inputMode="url"
              editable={!action.busy}
              value={draft.redirectUri}
              onChangeText={(value) => update({ redirectUri: value })}
            />
          ) : null}
        </View>
      ) : null}
    </SettingsContent>
  );
}

export function ServerOpenBotMcpCreatedScreen() {
  const { t } = useText();
  const success = String(useCSSVariable("--openbot-success"));
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const created = useConnectionFlow((flow) => (flow.created?.serverId === serverId ? flow.created : null));
  const clear = useConnectionFlow((flow) => flow.clear);
  const held = useRef(created);
  if (created) held.current = created;
  useEffect(() => clear, [clear]);
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      backToMcpAccess(serverId);
      return true;
    });
    return () => subscription.remove();
  }, [serverId]);
  const shown = held.current;
  if (!shown) return <SettingsContent />;
  return (
    <SettingsContent>
      <HeaderTextAction label={t("common.done")} onPress={() => backToMcpAccess(serverId)} />
      <View className="items-center gap-2">
        <CircleCheck size={48} color={success} />
        <Typography type="h4" className="text-center">
          {t("mobile.server.incomingMcp.createdReady", { name: shown.name })}
        </Typography>
      </View>
      <SettingsSection
        footer={
          shown.apiKey
            ? t("mobile.server.incomingMcp.keyHint")
            : shown.oauth && shown.config
              ? t("mobile.server.incomingMcp.appConfigHint")
              : null
        }
      >
        {shown.url ? (
          <SettingsRow disclosure={false} supportingText={shown.url}>
            <Typography.Paragraph>{t("mobile.server.incomingMcp.serverUrl")}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
        {shown.apiKey ? (
          <ActionRow
            icon={KeyRound}
            label={t("mobile.server.incomingMcp.copyKey")}
            onPress={() => copyValue(shown.apiKey ?? "")}
          />
        ) : null}
        {shown.url ? (
          <ActionRow
            icon={Copy}
            label={t("mobile.server.incomingMcp.copyUrl")}
            onPress={() => copyValue(shown.url ?? "")}
          />
        ) : null}
        {shown.config ? (
          <ActionRow
            icon={FileCode}
            label={t(shown.oauth ? "mobile.server.incomingMcp.copyAppConfig" : "mobile.server.incomingMcp.copyConfig")}
            onPress={() => copyValue(shown.config ?? "")}
          />
        ) : null}
      </SettingsSection>
    </SettingsContent>
  );
}
