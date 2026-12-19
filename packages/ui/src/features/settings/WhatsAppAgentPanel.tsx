import type { MessagingConnection } from "@openbot/contracts/ipc";
import { parseWhatsAppAgentToken, WHATSAPP_AGENT_LIMIT } from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertIcon,
  AlertTitle,
  Button,
  Check,
  Field,
  Input,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
  Link2Off,
  SettingsSection,
  SwitchField,
  TriangleAlert,
} from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createEffect, createMemo, createSignal, createStore, For, Show } from "solid-js";
import { useText } from "../../text";
import { AgentAvatar } from "../agents/AgentAvatar";
import { AgentSearchSelect, type AgentSearchSelectAgent, agentOf } from "../agents/AgentSearchSelect";
import { WhatsAppTile } from "./brand-marks";
import { type ChannelState, channelRowKind } from "./ChannelParts";
import { IntegrationPage, type IntegrationPageSlots, UNKNOWN_STATUS, WizardDialog } from "./IntegrationLayout";
import { type MessagingStatusProps, MessagingStatusRow } from "./MessagingStatusRow";
import { messagingStateUnknown } from "./SlackIntegrationPanel";
import { WhatsAppIntegrationPanel, type WhatsAppIntegrationPanelProps } from "./WhatsAppIntegrationPanel";

export interface WhatsAppAgentSetupProps {
  agents: readonly AgentSearchSelectAgent[];
  connections: readonly MessagingConnection[];
  busy: boolean;
  loadError?: string | null | undefined;
  onRetry?: (() => void) | undefined;
  onConnect: (token: string, agentId: string, replaceWorkspaceId: string | null, done: () => void) => void;
  onDisconnect: (workspaceId: string) => void;
}

const STEPS: readonly AppTextKey[] = [
  "connector.whatsappAgent.stepSettings",
  "connector.whatsappAgent.stepAdd",
  "connector.whatsappAgent.stepPaste",
];

const STATE_HELP: Partial<Record<MessagingConnection["state"], AppTextKey>> = {
  invalid_token: "connector.whatsappAgent.helpInvalidKey",
  secret_storage_unavailable: "connector.whatsappAgent.helpInvalidKey",
  error: "connector.whatsappAgent.helpError",
};

export function whatsappAgentState(
  connections: readonly MessagingConnection[],
  loadError?: string | null,
): ChannelState {
  if (messagingStateUnknown({ connections, loadError })) return { ...UNKNOWN_STATUS, attention: 0 };
  const attention = connections.filter((connection) => channelRowKind(connection) === "attention").length;
  if (attention > 0) return { status: "attention", label: "connector.whatsapp.statusAttention", attention };
  if (connections.length === 0) return { status: "idle", label: "marketplace.app.notConnected", attention };
  return { status: "connected", label: "connector.whatsapp.statusConnected", attention };
}

export function whatsappAgentAnswerers<Agent extends { id: string }>(
  connections: readonly MessagingConnection[],
  agents: readonly Agent[],
): Agent[] {
  const found = connections.flatMap(
    (connection) => agents.find((agent) => agent.id === connection.orchestratorAgentId) ?? [],
  );
  return found.filter((agent, index) => found.indexOf(agent) === index);
}

interface ConnectStart {
  agentId: string;
  replaceWorkspaceId: string | null;
}

export function WhatsAppAgentPanel(
  props: IntegrationPageSlots &
    MessagingStatusProps & {
      setup: WhatsAppAgentSetupProps;
      hostName?: string | undefined;
      legacySwitch: JSX.Element;
      onLinkNumber: () => void;
    },
) {
  const { t } = useText();
  const [connecting, setConnecting] = createSignal<ConnectStart | null>(null);
  const [disconnecting, setDisconnecting] = createSignal<MessagingConnection | null>(null);
  const state = () => whatsappAgentState(props.setup.connections, props.setup.loadError);
  const unknown = () => messagingStateUnknown(props.setup);
  const answerer = (connection: MessagingConnection) =>
    agentOf(props.setup.agents, connection.orchestratorAgentId ?? "");
  const note = (connection: MessagingConnection) => {
    const help = STATE_HELP[connection.state];
    if (help) return t(help);
    const agent = answerer(connection);
    return agent
      ? t("connector.whatsappAgent.rowNote", { agent: agent.name })
      : t("connector.whatsappAgent.rowNoAgent");
  };
  const needsNewKey = (connection: MessagingConnection) =>
    connection.state === "invalid_token" || connection.state === "secret_storage_unavailable" || !answerer(connection);
  const rowLabel = (action: string, name: string) => t("connector.whatsapp.rowAction", { action, name });
  const freeAgent = () => {
    const used = new Set(props.setup.connections.map((connection) => connection.orchestratorAgentId));
    return (props.setup.agents.find((agent) => !used.has(agent.id)) ?? props.setup.agents[0])?.id ?? "";
  };
  const canAdd = () => !unknown() && props.setup.connections.length < WHATSAPP_AGENT_LIMIT;
  const connectVariant = () => (props.setup.connections.length === 0 ? "default" : "outline");
  const connectLabel = () =>
    props.setup.connections.length === 0 ? t("connector.whatsappAgent.connect") : t("connector.whatsappAgent.addKey");

  return (
    <IntegrationPage
      class="channel-page"
      logo={<WhatsAppTile />}
      name={t("connector.whatsapp.title")}
      status={state().status}
      statusLabel={t(state().label)}
      subtitle={t(props.hostName ? "connector.whatsappAgent.descriptionHost" : "connector.whatsappAgent.description")}
      actions={
        <Show when={canAdd()}>
          <Button
            type="button"
            size="sm"
            variant={connectVariant()}
            disabled={props.setup.busy}
            onClick={() => setConnecting({ agentId: freeAgent(), replaceWorkspaceId: null })}
          >
            {connectLabel()}
          </Button>
        </Show>
      }
      lead={props.legacySwitch}
      readError={props.setup.loadError}
      onRetry={props.setup.onRetry}
      alert={
        <Show when={state().attention > 0}>
          <Alert tone="warning" role="alert">
            <AlertIcon>
              <TriangleAlert />
            </AlertIcon>
            <AlertContent>
              <AlertTitle>{t("connector.whatsappAgent.attentionTitle", { count: state().attention })}</AlertTitle>
              <AlertDescription>{t("connector.whatsapp.attentionDescription")}</AlertDescription>
            </AlertContent>
          </Alert>
        </Show>
      }
      tagline={props.tagline}
      intro={props.intro}
      details={props.details}
    >
      <Show when={props.setup.connections.length > 0}>
        <SettingsSection title={t("connector.whatsappAgent.chatsTitle")}>
          <ItemGroup class="settings-modal-card">
            <For each={props.setup.connections} keyed={(connection) => connection.workspaceId}>
              {(connection) => (
                <>
                  <Item class="settings-modal-row" data-status={channelRowKind(connection())}>
                    <ItemMedia>
                      <AgentAvatar agent={answerer(connection())} />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{connection().workspaceName}</ItemTitle>
                      <ItemDescription>{note(connection())}</ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Show when={needsNewKey(connection())}>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={props.setup.busy}
                          aria-label={rowLabel(t("connector.whatsappAgent.newKey"), connection().workspaceName)}
                          onClick={() =>
                            setConnecting({
                              agentId: answerer(connection())?.id ?? freeAgent(),
                              replaceWorkspaceId: connection().workspaceId,
                            })
                          }
                        >
                          {t("connector.whatsappAgent.newKey")}
                        </Button>
                      </Show>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive-ghost"
                        disabled={props.setup.busy}
                        aria-label={rowLabel(t("connector.whatsapp.disconnect"), connection().workspaceName)}
                        onClick={() => setDisconnecting(connection())}
                      >
                        {t("connector.whatsapp.disconnect")}
                      </Button>
                    </ItemActions>
                  </Item>
                  <MessagingStatusRow
                    connection={connection()}
                    statusMessages={props.statusMessages}
                    statusServer={props.statusServer}
                    busy={props.setup.busy}
                  />
                </>
              )}
            </For>
          </ItemGroup>
        </SettingsSection>
      </Show>
      <ConnectDialog
        start={connecting()}
        agents={props.setup.agents}
        busy={props.setup.busy}
        onConnect={(token, agentId) =>
          props.setup.onConnect(token, agentId, connecting()?.replaceWorkspaceId ?? null, () => setConnecting(null))
        }
        onClose={() => setConnecting(null)}
        onLinkNumber={() => {
          setConnecting(null);
          props.onLinkNumber();
        }}
      />
      <DisconnectDialog
        connection={disconnecting()}
        onConfirm={(workspaceId) => {
          setDisconnecting(null);
          props.setup.onDisconnect(workspaceId);
        }}
        onClose={() => setDisconnecting(null)}
      />
    </IntegrationPage>
  );
}

function ConnectDialog(props: {
  start: ConnectStart | null;
  agents: readonly AgentSearchSelectAgent[];
  busy: boolean;
  onConnect: (token: string, agentId: string) => void;
  onClose: () => void;
  onLinkNumber: () => void;
}) {
  const { t } = useText();
  const [form, setForm] = createStore({ token: "", agentId: "", invalid: false });
  createEffect(
    () => props.start,
    (start) => {
      if (!start) return;
      setForm((draft) => {
        draft.token = "";
        draft.agentId = start.agentId;
        draft.invalid = false;
      });
    },
  );
  const keyError = () => (form.invalid ? t("connector.whatsappAgent.keyInvalid") : undefined);
  const submit = () => {
    const token = parseWhatsAppAgentToken(form.token);
    if (!token) {
      setForm((draft) => {
        draft.invalid = true;
      });
      return;
    }
    if (form.agentId) props.onConnect(token, form.agentId);
  };
  return (
    <WizardDialog
      open={props.start !== null}
      closeLabel={t("connector.whatsapp.close")}
      onClose={props.onClose}
      logo={<WhatsAppTile />}
      title={t("connector.whatsappAgent.dialogTitle")}
      description={t("connector.whatsappAgent.dialogDescription")}
      onSubmit={submit}
      footer={
        <>
          <Button type="button" size="sm" variant="ghost" onClick={props.onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" size="sm" loading={props.busy} disabled={!form.agentId}>
            {t("connector.whatsappAgent.connectButton")}
          </Button>
        </>
      }
    >
      <ol class="channel-checklist whatsapp-link-steps">
        <For each={STEPS}>
          {(step, index) => (
            <li>
              <span class="whatsapp-link-step-index" aria-hidden="true">
                {index() + 1}
              </span>
              <Show when={index() === 0 && props.start?.replaceWorkspaceId === null} fallback={t(step)}>
                <span class="channel-stack">
                  {t(step)}
                  <span>
                    {t("connector.whatsappAgent.stepNoAgents")}{" "}
                    <Button type="button" variant="link" disabled={props.busy} onClick={props.onLinkNumber}>
                      {t("connector.whatsappAgent.linkNumberInstead")}
                    </Button>
                  </span>
                </span>
              </Show>
            </li>
          )}
        </For>
      </ol>
      <Field label={t("connector.whatsappAgent.keyLabel")} error={keyError()} required>
        <Input
          type="password"
          autocomplete="off"
          spellcheck={false}
          value={form.token}
          onValueChange={(value) =>
            setForm((draft) => {
              draft.token = value;
              draft.invalid = false;
            })
          }
        />
      </Field>
      <Field label={t("connector.whatsappAgent.agentLabel")}>
        <AgentSearchSelect
          agents={props.agents}
          agentId={form.agentId}
          label={t("connector.whatsappAgent.agentLabel")}
          variant="outline"
          menuClass="whatsapp-agent-picker-menu"
          onChange={(agentId) =>
            setForm((draft) => {
              draft.agentId = agentId;
            })
          }
        />
      </Field>
    </WizardDialog>
  );
}

function DisconnectDialog(props: {
  connection: MessagingConnection | null;
  onConfirm: (workspaceId: string) => void;
  onClose: () => void;
}) {
  const { t } = useText();
  const name = () => props.connection?.workspaceName ?? "";
  return (
    <WizardDialog
      open={props.connection !== null}
      closeLabel={t("connector.whatsapp.close")}
      onClose={props.onClose}
      logo={<WhatsAppTile />}
      link="broken"
      title={t("connector.whatsappAgent.disconnectTitle", { name: name() })}
      description={t("connector.whatsappAgent.disconnectDescription")}
      footer={
        <>
          <Button type="button" size="sm" variant="ghost" onClick={props.onClose}>
            {t("connector.whatsapp.keep")}
          </Button>
          <Show when={props.connection}>
            {(connection) => (
              <Button
                type="button"
                size="sm"
                variant="destructive"
                class="integration-confirm"
                onClick={() => props.onConfirm(connection().workspaceId)}
              >
                <Link2Off aria-hidden="true" />
                {t("connector.whatsapp.disconnect")}
              </Button>
            )}
          </Show>
        </>
      }
    >
      <ul class="integration-effects">
        <li data-tone="danger">
          <span class="integration-effect-icon" aria-hidden="true">
            <Link2Off />
          </span>
          {t("connector.whatsappAgent.disconnectEffect", { name: name() })}
        </li>
        <li data-tone="success">
          <span class="integration-effect-icon" aria-hidden="true">
            <Check />
          </span>
          {t("connector.whatsappAgent.disconnectKept")}
        </li>
      </ul>
    </WizardDialog>
  );
}

export type WhatsAppConnectorPanelProps = WhatsAppIntegrationPanelProps & {
  agentSetup?: WhatsAppAgentSetupProps | undefined;
  ready?: boolean | undefined;
};

export function WhatsAppConnectorPanel(props: WhatsAppConnectorPanelProps) {
  const { t } = useText();
  const [legacyChoice, setLegacyChoice] = createSignal<boolean | null>(null);
  const firstMode = createMemo(
    (previous?: boolean | null) => previous ?? (props.ready === false ? null : props.connections.length > 0),
  );
  const legacy = () => legacyChoice() ?? firstMode() ?? false;
  const agentSetup = () => (legacy() ? undefined : props.agentSetup);
  const legacySwitch = () => (
    <Show when={props.agentSetup}>
      <ItemGroup class="settings-modal-card">
        <SwitchField
          class="settings-modal-row"
          checked={legacy()}
          onChange={setLegacyChoice}
          label={t("connector.whatsappAgent.legacyLabel")}
          description={t("connector.whatsappAgent.legacyDescription")}
        />
      </ItemGroup>
    </Show>
  );
  return (
    <Show when={firstMode() !== null}>
      <Show when={agentSetup()} fallback={<WhatsAppIntegrationPanel {...props} legacySwitch={legacySwitch()} />}>
        {(setup) => (
          <WhatsAppAgentPanel
            statusMessages={props.statusMessages}
            statusServer={props.statusServer}
            setup={setup()}
            hostName={props.hostName}
            legacySwitch={legacySwitch()}
            onLinkNumber={() => setLegacyChoice(true)}
            tagline={props.tagline}
            intro={props.intro}
            details={props.details}
          />
        )}
      </Show>
    </Show>
  );
}
