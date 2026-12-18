import type { ClientAgentSummary, OpenBotDesktopApi } from "@openbot/contracts/ipc";
import {
  MCP_GRANT_AGENT_LIMIT,
  type McpManagementInput,
  type McpManagementState,
} from "@openbot/contracts/openbot-mcp";
import { type AppTextKey, mcpLabel } from "@openbot/i18n";
import {
  Alert,
  AlertContent,
  AlertDescription,
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  CopyButton,
  Field,
  Input,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
  SettingsSection,
} from "@openbot/ui";
import { AgentAvatar } from "@openbot/ui/features/agents/AgentAvatar";
import { useText } from "@openbot/ui/text";
import { createSignal, createStore, For, onSettled, Show } from "solid-js";
import { type LinkServer, OpenBotMcpLinks } from "./OpenBotMcpLinks";

export type OpenBotMcpCalls = Pick<OpenBotDesktopApi["agent"], "manageOpenBotMcp" | "listAgents">;
export type { LinkServer } from "./OpenBotMcpLinks";

const ACTION_LABELS = new Map<string, AppTextKey>([
  ["tasks", "server.mcp.tasks"],
  ["control", "server.mcp.control"],
  ["files", "server.mcp.files"],
  ["publish", "server.mcp.publish"],
  ["delegate", "server.mcp.delegate"],
  ["routines", "server.mcp.routines"],
  ["workflows", "server.mcp.workflows"],
  ["chats", "server.mcp.chats"],
  ["memory", "server.mcp.memory"],
  ["channels", "server.mcp.channels"],
  ["agents", "server.mcp.agents"],
  ["library", "server.mcp.library"],
  ["tables", "server.mcp.tables"],
  ["admin", "server.mcp.admin"],
  ["dashboard", "dashboard.page.title"],
  ["crm", "crm.page.title"],
]);

const SHORT_ACTION_LABELS = new Map<string, AppTextKey>([
  ["tasks", "server.mcp.tasksShort"],
  ["control", "server.mcp.controlShort"],
  ["publish", "server.mcp.publishShort"],
  ["delegate", "server.mcp.delegateShort"],
  ["admin", "server.mcp.adminShort"],
]);

const SUMMARY_AGENT_NAMES = 3;

const commonPermissions = new Set(["tasks", "control", "files", "agents"]);
const manualTargets = new Set(["tables", "crm", "admin", "delegate"]);

function initialGrant() {
  const agentIds: string[] = [];
  const selected: string[] = [];
  return {
    name: "",
    agentIds,
    actions: ["tasks", "control"],
    selected,
    resourceIds: "",
    more: false,
    redirectUri: "",
    remoteKey: false,
  };
}

export function OpenBotMcpPanel(props: {
  serverId: string;
  calls: OpenBotMcpCalls;
  onCopyError: () => void;
  servers?: readonly LinkServer[] | undefined;
}) {
  const { t, format, errorMessage } = useText();
  const [profiles, setProfiles] = createSignal(new Map<string, ClientAgentSummary>());
  const [panel, setPanel] = createStore<{
    state: McpManagementState | null;
    busy: boolean;
    error: string;
    revoke: string;
    invite: string;
    creating: boolean;
    draft: ReturnType<typeof initialGrant>;
  }>({
    state: null,
    busy: false,
    error: "",
    revoke: "",
    invite: "",
    creating: false,
    draft: initialGrant(),
  });
  const date = (value: string) => format.date(new Date(value), { dateStyle: "medium", timeStyle: "short" });
  const label = (action: string) => {
    const key = ACTION_LABELS.get(action);
    return key ? t(key) : action;
  };
  const shortLabel = (action: string) => {
    const key = SHORT_ACTION_LABELS.get(action);
    return key ? t(key) : label(action);
  };
  const agentsSummary = (grant: McpManagementState["grants"][number]) => {
    const agents = panel.state?.agents ?? [];
    const granted = new Set(grant.agentIds);
    if (agents.length > 1 && agents.every((agent) => granted.has(agent.id)))
      return t("server.mcp.allAgents", { count: agents.length });
    const names = grant.agentIds.map((id) => panel.state?.agents.find((agent) => agent.id === id)?.name ?? id);
    if (names.length <= SUMMARY_AGENT_NAMES) return names.length ? format.list(names) : "";
    const shown = names.slice(0, SUMMARY_AGENT_NAMES - 1);
    return t("server.mcp.agentsMore", { names: format.list(shown), count: names.length - shown.length });
  };
  const grantSummary = (grant: McpManagementState["grants"][number]) =>
    [format.list(grant.actions.map(shortLabel)), agentsSummary(grant), format.list(grant.resourceIds)]
      .filter(Boolean)
      .join(" · ");
  const canSelectAll = () => (panel.state?.agents.length ?? 0) <= MCP_GRANT_AGENT_LIMIT;
  const allAgentIds = () => panel.state?.agents.map((agent) => agent.id) ?? [];
  const needsAgent = () => !panel.draft.agentIds.length && panel.draft.actions.includes("tasks");
  const agentHint = () => {
    if (!canSelectAll()) return t("server.mcp.agentLimit", { limit: MCP_GRANT_AGENT_LIMIT });
    if (needsAgent()) return t("server.mcp.eligible");
    return undefined;
  };
  const valid = () => {
    const { draft } = panel;
    return /^[A-Za-z0-9-]{1,48}$/.test(draft.name) && draft.actions.length > 0 && !needsAgent();
  };
  const needsResourceIds = () => panel.draft.actions.some((action) => manualTargets.has(action));
  const missingAgents = (id: string) =>
    panel.state?.resources
      ?.find((item) => item.id === id)
      ?.agentIds?.filter((agentId) => !panel.draft.agentIds.includes(agentId)) ?? [];
  const missingAgentsHint = (id: string) => {
    const missing = missingAgents(id);
    if (!missing.length) return undefined;
    const names = missing.flatMap((agentId) => {
      const name = panel.state?.agents.find((agent) => agent.id === agentId)?.name;
      return name ? [name] : [];
    });
    if (names.length < missing.length) return t("server.mcp.channelUnavailable");
    return t("server.mcp.channelNeedsAgents", { names: format.list(names) });
  };
  const permissions = () =>
    panel.state?.actions.filter(
      (action) => panel.draft.more || commonPermissions.has(action) || panel.draft.actions.includes(action),
    );
  async function submit(input: McpManagementInput) {
    if (panel.busy) return;
    setPanel((s) => {
      s.busy = true;
      s.error = "";
      s.revoke = "";
    });
    try {
      const state = await props.calls.manageOpenBotMcp(input, props.serverId);
      setPanel((s) => {
        s.state = state;
        if (input.action === "redeem") s.invite = "";
        if (input.action === "create") {
          s.creating = false;
          Object.assign(s.draft, initialGrant());
        }
      });
    } catch (error) {
      setPanel((s) => {
        s.error = errorMessage(error, t("error.mcp.managementFailed"));
      });
    } finally {
      setPanel((s) => {
        s.busy = false;
      });
    }
  }
  onSettled(() => {
    void submit({ action: "list" });
  });
  function newConnection() {
    const agentIds = canSelectAll() ? allAgentIds() : [];
    setPanel((s) => {
      s.error = "";
      s.creating = true;
      s.draft.agentIds = agentIds;
      s.draft.actions = s.draft.actions.filter((action) => s.state?.actions.includes(action));
    });
    void props.calls.listAgents(props.serverId).then(
      (agents) => setProfiles(new Map(agents.map((agent) => [agent.id, agent]))),
      () => setProfiles(new Map()),
    );
  }
  function create() {
    if (!valid()) return;
    const { draft } = panel;
    void submit({
      action: "create",
      name: draft.name,
      agentIds: [...draft.agentIds],
      actions: [...draft.actions],
      resourceIds: [
        ...draft.selected.filter((id) =>
          panel.state?.resources?.some((item) => item.id === id && draft.actions.includes(item.action)),
        ),
        ...(needsResourceIds() ? draft.resourceIds : "")
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean),
      ].filter((id) => !missingAgents(id).length),
      runsPerHour: 30,
      ...(draft.remoteKey ? { remoteKey: true } : {}),
      ...(draft.redirectUri.trim() ? { redirectUri: draft.redirectUri.trim() } : {}),
    });
  }
  function grantCheckbox(field: "agentIds" | "actions" | "selected", id: string) {
    return (
      <Checkbox
        id={`mcp-${field}-${id}`}
        checked={panel.draft[field].includes(id) && (field !== "selected" || !missingAgents(id).length)}
        disabled={
          panel.busy ||
          (field === "selected" && missingAgents(id).length > 0) ||
          (field === "agentIds" &&
            panel.draft.agentIds.length >= MCP_GRANT_AGENT_LIMIT &&
            !panel.draft.agentIds.includes(id))
        }
        onChange={(event) => {
          const checked = event.currentTarget.checked;
          setPanel((s) => {
            s.draft[field] = checked ? [...s.draft[field], id] : s.draft[field].filter((value) => value !== id);
          });
        }}
      />
    );
  }
  function option(field: "actions" | "selected", id: string, title: () => string) {
    return (
      <label for={`mcp-${field}-${id}`} class="mcp-grant-option">
        {grantCheckbox(field, id)}
        <Show when={field === "selected" && missingAgentsHint(id)} fallback={title()}>
          {(hint) => (
            <span class="mcp-grant-option-text">
              {title()}
              <ItemDescription>{hint()}</ItemDescription>
            </span>
          )}
        </Show>
      </label>
    );
  }
  const actionLabel = (action: string) => (action === "create_agent" ? t("agent.setup.create") : mcpLabel(action));
  const transferValue = () => (panel.state?.connection ? undefined : (panel.state?.config ?? panel.state?.invite));
  const transferLabel = () => (panel.state?.config ? t("server.mcp.config") : t("server.mcp.link"));
  return (
    <>
      <Show when={panel.error}>
        <Alert role="alert" tone="danger">
          <AlertContent>
            <AlertDescription>{panel.error}</AlertDescription>
          </AlertContent>
        </Alert>
      </Show>
      <Show when={!panel.creating && props.servers && panel.state?.hostId} keyed>
        {(hostId) => (
          <OpenBotMcpLinks
            serverId={props.serverId}
            hostId={hostId}
            links={panel.state?.links?.map((link) => link.hostId) ?? []}
            servers={props.servers ?? []}
            calls={props.calls}
          />
        )}
      </Show>
      <Show when={!panel.creating}>
        <SettingsSection
          title={t("server.mcp.access")}
          description={panel.state?.publicOrigin}
          actions={
            <div class="mcp-grant-header-actions">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={panel.busy}
                onClick={() => void submit({ action: "list" })}
              >
                {t("provider.refresh")}
              </Button>
              <Show when={panel.state}>
                <Button type="button" size="sm" disabled={panel.busy} onClick={newConnection}>
                  {t("server.mcp.add")}
                </Button>
              </Show>
            </div>
          }
        >
          <Show when={panel.state?.connection} keyed>
            {(connection) => (
              <ItemGroup class="settings-modal-card">
                <Item>
                  <ItemContent>
                    <ItemTitle>{t("provider.action.apiKey")}</ItemTitle>
                    <ItemDescription>{t("server.mcp.keyHint")}</ItemDescription>
                    <div class="company-sign-in-copy-row">
                      <Input aria-label={t("mcp.panel.serverUrl")} value={connection.url} readonly />
                      <CopyButton
                        value={connection.url}
                        label={t("server.mcp.copyUrl")}
                        variant="outline"
                        onCopyError={props.onCopyError}
                      />
                    </div>
                    <ItemActions class="mcp-grant-buttons">
                      <Show when={panel.state?.config} keyed>
                        {(config) => (
                          <CopyButton
                            value={config}
                            label={t("server.mcp.copyConfig")}
                            variant="outline"
                            onCopyError={props.onCopyError}
                          />
                        )}
                      </Show>
                      <CopyButton
                        value={connection.apiKey}
                        label={t("server.mcp.copyKey")}
                        variant="outline"
                        onCopyError={props.onCopyError}
                      />
                    </ItemActions>
                  </ItemContent>
                </Item>
              </ItemGroup>
            )}
          </Show>
          <Show when={transferValue()} keyed>
            {(value) => (
              <ItemGroup class="settings-modal-card">
                <Item>
                  <ItemContent>
                    <ItemTitle>{transferLabel()}</ItemTitle>
                    <ItemDescription>{t("server.mcp.private")}</ItemDescription>
                    <div class="company-sign-in-copy-row">
                      <Show when={panel.state?.invite}>
                        <Input aria-label={transferLabel()} value={value} readonly />
                      </Show>
                      <CopyButton value={value} size="sm" variant="outline" onCopyError={props.onCopyError} />
                    </div>
                  </ItemContent>
                </Item>
              </ItemGroup>
            )}
          </Show>
          <Show when={panel.state}>
            <ItemGroup class="settings-modal-card">
              <For
                each={panel.state?.grants}
                fallback={
                  <Item>
                    <ItemContent>
                      <ItemDescription>{t("server.mcp.empty")}</ItemDescription>
                    </ItemContent>
                  </Item>
                }
              >
                {(grant) => (
                  <Item class="mcp-grant-row">
                    <ItemContent>
                      <ItemTitle class="mcp-grant-title">
                        {grant.name}
                        <Show when={grant.remote}>
                          <Badge variant="outline">{t("server.mcp.serverBadge")}</Badge>
                        </Show>
                      </ItemTitle>
                      <ItemDescription class="mcp-grant-summary" title={grantSummary(grant)}>
                        {grantSummary(grant)}
                      </ItemDescription>
                      <Show when={grant.expiresAt}>
                        {(expiresAt) => (
                          <ItemDescription>
                            {t("server.join.expires")} {date(expiresAt())}
                          </ItemDescription>
                        )}
                      </Show>
                    </ItemContent>
                    <ItemActions>
                      <Show when={panel.state?.publicOrigin && !grant.remote && grant.expiresAt === null}>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={panel.busy}
                          onClick={() => void submit({ action: "invite", name: grant.name })}
                        >
                          {t("server.mcp.invite")}
                        </Button>
                      </Show>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={panel.busy}
                        onClick={() =>
                          setPanel((s) => {
                            s.revoke = grant.name;
                          })
                        }
                      >
                        {t("server.invite.revoke")}
                      </Button>
                    </ItemActions>
                  </Item>
                )}
              </For>
            </ItemGroup>
          </Show>
        </SettingsSection>
      </Show>
      <Show when={panel.creating}>
        <SettingsSection title={t("server.mcp.add")}>
          <Field label={t("mcp.panel.name")} description={t("server.mcp.nameHint")}>
            <Input
              value={panel.draft.name}
              maxlength={48}
              onValueChange={(value) =>
                setPanel((s) => {
                  s.draft.name = value;
                })
              }
            />
          </Field>
          <SettingsSection
            title={t("server.settings.agents")}
            description={agentHint()}
            actions={
              <Show when={panel.state?.agents.length && canSelectAll()}>
                <label class="mcp-grant-option mcp-all-agents" for="mcp-all-agents">
                  {t("server.mcp.selectAll")}
                  <Checkbox
                    id="mcp-all-agents"
                    checked={panel.draft.agentIds.length === panel.state?.agents.length}
                    disabled={panel.busy}
                    onChange={(event) => {
                      const agentIds = event.currentTarget.checked ? allAgentIds() : [];
                      setPanel((s) => {
                        s.draft.agentIds = agentIds;
                      });
                    }}
                  />
                </label>
              </Show>
            }
          >
            <Show when={panel.state?.agents.length}>
              <ItemGroup class="settings-modal-card">
                <For each={panel.state?.agents}>
                  {(agent) => (
                    <Item class="settings-modal-row mcp-agent-row">
                      <ItemMedia>
                        <span class="integrations-agent-face" data-size="md" aria-hidden="true">
                          <AgentAvatar agent={profiles().get(agent.id)} motion="idle" />
                        </span>
                      </ItemMedia>
                      <ItemContent>
                        <ItemTitle>
                          <label for={`mcp-agentIds-${agent.id}`}>{agent.name}</label>
                        </ItemTitle>
                      </ItemContent>
                      <ItemActions>{grantCheckbox("agentIds", agent.id)}</ItemActions>
                    </Item>
                  )}
                </For>
              </ItemGroup>
            </Show>
          </SettingsSection>
          <SettingsSection
            title={t("server.mcp.permissions")}
            actions={
              <Button
                type="button"
                size="sm"
                variant="ghost"
                aria-expanded={panel.draft.more ? "true" : "false"}
                onClick={() =>
                  setPanel((s) => {
                    s.draft.more = !s.draft.more;
                  })
                }
              >
                {panel.draft.more ? t("server.mcp.less") : t("server.mcp.more")}
              </Button>
            }
          >
            <div class="mcp-grant-fields">
              <For each={permissions()}>{(action) => option("actions", action, () => label(action))}</For>
            </div>
          </SettingsSection>
          <For each={panel.draft.actions}>
            {(action) => {
              const choices = () => panel.state?.resources?.filter((item) => item.action === action) ?? [];
              return (
                <Show when={choices().length}>
                  <SettingsSection title={label(action)}>
                    <div class="mcp-grant-fields">
                      <For each={choices()}>{(item) => option("selected", item.id, () => item.name)}</For>
                    </div>
                  </SettingsSection>
                </Show>
              );
            }}
          </For>
          <Show when={needsResourceIds()}>
            <Field label={t("server.mcp.resources")}>
              <Input
                value={panel.draft.resourceIds}
                onValueChange={(value) =>
                  setPanel((s) => {
                    s.draft.resourceIds = value;
                  })
                }
              />
            </Field>
          </Show>
          <Show when={panel.state?.publicOrigin}>
            <label class="mcp-grant-option" for="mcp-remote-key">
              <Checkbox
                id="mcp-remote-key"
                checked={panel.draft.remoteKey}
                disabled={panel.busy || Boolean(panel.draft.redirectUri.trim())}
                onChange={(event) => {
                  const checked = event.currentTarget.checked;
                  setPanel((s) => {
                    s.draft.remoteKey = checked;
                  });
                }}
              />
              {t("server.mcp.remoteKey")}
            </label>
            <Show when={!panel.draft.remoteKey && (panel.draft.more || panel.draft.redirectUri.trim())}>
              <Field label={t("server.mcp.redirect")}>
                <Input
                  type="url"
                  autocomplete="off"
                  value={panel.draft.redirectUri}
                  onValueChange={(value) =>
                    setPanel((s) => {
                      s.draft.redirectUri = value;
                    })
                  }
                />
              </Field>
            </Show>
          </Show>
          <ItemActions>
            <Button
              type="button"
              variant="outline"
              disabled={panel.busy}
              onClick={() =>
                setPanel((s) => {
                  s.error = "";
                  s.creating = false;
                  Object.assign(s.draft, initialGrant());
                })
              }
            >
              {t("common.cancel")}
            </Button>
            <Button type="button" disabled={panel.busy || !valid()} onClick={create}>
              {t("common.create")}
            </Button>
          </ItemActions>
        </SettingsSection>
      </Show>
      <Show when={!panel.creating && panel.state}>
        <SettingsSection title={t("server.mcp.redeem")} description={t("server.mcp.redeemHint")}>
          <div class="company-sign-in-copy-row">
            <Input
              type="password"
              aria-label={t("server.mcp.link")}
              autocomplete="off"
              value={panel.invite}
              onValueChange={(value) =>
                setPanel((s) => {
                  s.invite = value;
                })
              }
            />
            <Button
              type="button"
              variant="outline"
              disabled={panel.busy || !panel.invite.trim()}
              onClick={() => void submit({ action: "redeem", invite: panel.invite.trim() })}
            >
              {t("server.join.connect")}
            </Button>
          </div>
        </SettingsSection>
      </Show>
      <Show when={!panel.creating && panel.state?.activity.length}>
        <SettingsSection title={t("server.mcp.activity")}>
          <ItemGroup class="settings-modal-card">
            <For each={panel.state?.activity}>
              {(item) => (
                <Item>
                  <ItemContent>
                    <ItemTitle>
                      {item.name} · {actionLabel(item.action)}
                    </ItemTitle>
                    <ItemDescription>
                      {date(item.at)} · {mcpLabel(item.outcome)}
                    </ItemDescription>
                  </ItemContent>
                </Item>
              )}
            </For>
          </ItemGroup>
        </SettingsSection>
      </Show>
      <ConfirmDialog
        open={Boolean(panel.revoke)}
        title={t("server.mcp.revoke", { name: panel.revoke })}
        description={t("server.mcp.revocation")}
        confirmLabel={t("server.invite.revoke")}
        onCancel={() =>
          setPanel((s) => {
            s.revoke = "";
          })
        }
        onConfirm={() => submit({ action: "revoke", name: panel.revoke })}
      />
    </>
  );
}
