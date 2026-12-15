import type { ClientAgentSummary, OpenBotDesktopApi } from "@openbot/contracts/ipc";
import type { McpManagementInput, McpManagementState } from "@openbot/contracts/openbot-mcp";
import { type AppTextKey, mcpLabel } from "@openbot/i18n";
import {
  Alert,
  AlertContent,
  AlertDescription,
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
  ItemTitle,
  SettingsSection,
} from "@openbot/ui";
import { AgentAvatar } from "@openbot/ui/features/agents/AgentAvatar";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createSignal, createStore, For, onSettled, Show } from "solid-js";

export type OpenBotMcpCalls = Pick<OpenBotDesktopApi["agent"], "manageOpenBotMcp" | "listAgents">;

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

const commonPermissions = new Set(["tasks", "control", "files", "agents"]);
const manualTargets = new Set(["tables", "crm", "admin", "delegate"]);
const maxGrantAgents = 100;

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

const daysFrom = (days: number, start = Date.now()) => new Date(start + days * 86_400_000).toISOString();

export function OpenBotMcpPanel(props: { serverId: string; calls: OpenBotMcpCalls; onCopyError: () => void }) {
  const { t, format, errorMessage } = useText();
  const [profiles, setProfiles] = createSignal(new Map<string, ClientAgentSummary>());
  const [panel, setPanel] = createStore<{
    state: McpManagementState | null;
    busy: boolean;
    error: string;
    revoke: string;
    invite: string;
    creating: boolean;
    accepted: boolean;
    draft: ReturnType<typeof initialGrant>;
  }>({
    state: null,
    accepted: false,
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
  const allAgentIds = () => panel.state?.agents.map((agent) => agent.id) ?? [];
  const agentHint = () => {
    if (panel.draft.agentIds.length > maxGrantAgents) return t("server.mcp.agentLimit", { limit: maxGrantAgents });
    if (!panel.draft.agentIds.length && panel.draft.actions.includes("tasks")) return t("server.mcp.eligible");
    return undefined;
  };
  const valid = () => {
    const { draft } = panel;
    return (
      /^[A-Za-z0-9-]{1,48}$/.test(draft.name) && panel.accepted && draft.actions.length > 0 && agentHint() === undefined
    );
  };
  const needsResourceIds = () => panel.draft.actions.some((action) => manualTargets.has(action));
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
    const agentIds = allAgentIds();
    setPanel((s) => {
      s.error = "";
      s.creating = true;
      s.accepted = false;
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
      ],
      expiresAt: daysFrom(30),
      runsPerHour: 30,
      ...(draft.remoteKey ? { remoteKey: true } : {}),
      ...(draft.redirectUri.trim() ? { redirectUri: draft.redirectUri.trim() } : {}),
    });
  }
  function option(field: "agentIds" | "actions" | "selected", getId: () => string, title: () => JSX.Element) {
    return (
      <label for={`mcp-${field}-${getId()}`} class="mcp-grant-option">
        <Checkbox
          id={`mcp-${field}-${getId()}`}
          checked={panel.draft[field].includes(getId())}
          disabled={panel.busy}
          onChange={(event) => {
            const checked = event.currentTarget.checked;
            const id = getId();
            setPanel((s) => {
              s.draft[field] = checked ? [...s.draft[field], id] : s.draft[field].filter((value) => value !== id);
            });
          }}
        />
        {title()}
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
      <Show when={!panel.creating}>
        <SettingsSection
          title={t("server.mcp.access")}
          description={panel.state?.publicOrigin}
          actions={
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={panel.busy}
              onClick={() => void submit({ action: "list" })}
            >
              {t("provider.refresh")}
            </Button>
          }
        >
          <Show when={panel.state?.test !== undefined}>
            <ItemDescription role="status">
              {panel.state?.test ? t("server.mcp.passed") : t("server.mcp.failed")}
            </ItemDescription>
          </Show>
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
                  <Item>
                    <ItemContent>
                      <ItemTitle>{grant.name}</ItemTitle>
                      <ItemDescription>{format.list(grant.actions.map(label))}</ItemDescription>
                      <ItemDescription>
                        {format.list([
                          ...grant.agentIds.map(
                            (id) => panel.state?.agents.find((agent) => agent.id === id)?.name ?? id,
                          ),
                          ...grant.resourceIds,
                        ])}
                      </ItemDescription>
                      <ItemDescription>
                        {t("server.join.expires")} {date(grant.expiresAt)}
                      </ItemDescription>
                      <ItemActions class="mcp-grant-buttons">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={panel.busy}
                          onClick={() => void submit({ action: "test", name: grant.name })}
                        >
                          {t("mcp.panel.testTitle")}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={panel.busy}
                          onClick={() =>
                            void submit({
                              action: "renew",
                              name: grant.name,
                              expiresAt: daysFrom(30, Math.max(Date.now(), Date.parse(grant.expiresAt))),
                            })
                          }
                        >
                          {t("server.mcp.renew")}
                        </Button>
                        <Show
                          when={panel.state?.publicOrigin && !grant.remote && Date.parse(grant.expiresAt) > Date.now()}
                        >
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
                    </ItemContent>
                  </Item>
                )}
              </For>
            </ItemGroup>
            <Button type="button" variant="outline" disabled={panel.busy} onClick={newConnection}>
              {t("server.mcp.add")}
            </Button>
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
              <Show when={panel.state?.agents.length}>
                <label class="mcp-grant-option" for="mcp-all-agents">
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
                  {t("server.mcp.selectAll")}
                </label>
              </Show>
            }
          >
            <div class="mcp-grant-fields">
              <For each={panel.state?.agents}>
                {(agent) =>
                  option(
                    "agentIds",
                    () => agent.id,
                    () => (
                      <>
                        <span class="integrations-agent-face" data-size="sm" aria-hidden="true">
                          <AgentAvatar agent={profiles().get(agent.id)} motion="idle" />
                        </span>
                        {agent.name}
                      </>
                    ),
                  )
                }
              </For>
            </div>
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
              <For each={permissions()}>
                {(action) =>
                  option(
                    "actions",
                    () => action,
                    () => label(action),
                  )
                }
              </For>
            </div>
          </SettingsSection>
          <For each={panel.draft.actions}>
            {(action) => {
              const choices = () => panel.state?.resources?.filter((item) => item.action === action) ?? [];
              return (
                <Show when={choices().length}>
                  <SettingsSection title={label(action)}>
                    <div class="mcp-grant-fields">
                      <For each={choices()}>
                        {(item) =>
                          option(
                            "selected",
                            () => item.id,
                            () => item.name,
                          )
                        }
                      </For>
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
          <label class="mcp-grant-option" for="mcp-trust">
            <Checkbox
              id="mcp-trust"
              checked={panel.accepted}
              disabled={panel.busy}
              onChange={(event) => {
                const checked = event.currentTarget.checked;
                setPanel((s) => {
                  s.accepted = checked;
                });
              }}
            />
            {t("server.mcp.warning")}
          </label>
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
