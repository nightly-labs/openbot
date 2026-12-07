import type { ConnectTelegramChatInput, MessagingConnection } from "@openbot/contracts/ipc";
import { TELEGRAM_LINK_CODE_TTL_SECONDS } from "@openbot/contracts/signal-protocol/telegram-route";
import { TELEGRAM_ORCHESTRATOR_AVATAR } from "@openbot/contracts/telegram-app";
import type { AppTextKey } from "@openbot/i18n";
import { Button, CopyButton, ExternalLink, ItemGroup, QrCode, SettingsSection, Text } from "@openbot/ui";
import { createEffect, createSignal, For, Match, onCleanup, Show, Switch } from "solid-js";
import { useText } from "../../text";
import { TelegramTile } from "./brand-marks";
import {
  type ChannelAgent,
  ChannelConnectChecklist,
  ChannelConnectionRow,
  ChannelDisconnectDialog,
  type ChannelOrchestratorChoice,
  type ChannelOrchestratorModels,
  ChannelOrchestratorSection,
  ChannelOrchestratorStep,
  ChannelPage,
  type ChannelState,
  type ChannelText,
  channelRowKind,
  pausedChannelState,
} from "./ChannelParts";
import { type IntegrationPageSlots, Stepper, UNKNOWN_STATUS, WizardDialog, type WizardLink } from "./IntegrationLayout";
import { messagingStateUnknown } from "./SlackIntegrationPanel";

export type TelegramIntegrationAgent = ChannelAgent;
export type TelegramOrchestratorChoice = ChannelOrchestratorChoice;
export type TelegramOrchestratorModels = ChannelOrchestratorModels;
export type TelegramChatPlace = ConnectTelegramChatInput["place"];
export type TelegramConnectResult = { link: string | null } | null;

export interface TelegramIntegrationPanelProps extends IntegrationPageSlots {
  agents: TelegramIntegrationAgent[];
  connections: MessagingConnection[];
  busy: boolean;
  models?: TelegramOrchestratorModels | undefined;
  onConnectChat: (place: TelegramChatPlace) => Promise<TelegramConnectResult>;
  onOpenLink?: ((url: string) => void) | undefined;
  onDisconnectChat: (workspaceId: string) => void;
  onDisconnectAll: () => void;
  onReconnect: (workspaceId: string) => void;
  onSetEnabled: (workspaceId: string, enabled: boolean) => void;
  onAddOrchestrator: (choice: TelegramOrchestratorChoice | null) => void;
  hostName?: string | undefined;
  loadError?: string | null | undefined;
  onRetry?: (() => void) | undefined;
}

const TELEGRAM_TEXT = {
  title: "connector.telegram.title",
  description: "connector.telegram.description",
  connect: "connector.telegram.connect",
  attentionTitle: "connector.telegram.attentionTitle",
  attentionDescription: "connector.telegram.attentionDescription",
  disconnectAllTitle: "connector.telegram.disconnectAllTitle",
  disconnect: "connector.telegram.disconnectChat",
  reconnect: "connector.telegram.reconnect",
  pause: "connector.telegram.pause",
  resume: "connector.telegram.resume",
  rowAction: "connector.telegram.rowAction",
  addAgent: "connector.telegram.addAgent",
  orchestratorTitle: "connector.telegram.orchestratorTitle",
  orchestratorDescription: "connector.telegram.orchestratorDescription",
  orchestratorNone: "connector.telegram.orchestratorNone",
  orchestratorNoneDescription: "connector.telegram.orchestratorNoneDescription",
  note: "connector.telegram.mentionNote",
  connectStepBrowser: "connector.telegram.connectStepBrowser",
  connectStepAllow: "connector.telegram.connectStepPick",
  connectStepReturn: "connector.telegram.connectStepReturn",
  connectWaiting: "connector.telegram.connectWaiting",
  orchestratorName: "connector.telegram.orchestratorName",
  orchestratorRole: "connector.telegram.orchestratorRole",
  orchestratorDoesReceive: "connector.telegram.orchestratorDoesReceive",
  orchestratorDoesDelegate: "connector.telegram.orchestratorDoesDelegate",
  orchestratorDoesAnswer: "connector.telegram.orchestratorDoesAnswer",
  orchestratorModel: "connector.telegram.orchestratorModel",
  removeEffectKept: "connector.telegram.removeEffectKept",
  removeEffectDeleted: "connector.telegram.removeEffectDeleted",
  keep: "connector.telegram.keep",
  close: "connector.telegram.close",
} as const satisfies ChannelText;

const STATE_HELP: Partial<Record<MessagingConnection["state"], AppTextKey>> = {
  removed: "connector.telegram.helpRemoved",
  relay_unavailable: "connector.telegram.helpRelayUnavailable",
  not_linked: "connector.telegram.helpNotLinked",
  invalid_token: "connector.telegram.helpError",
  secret_storage_unavailable: "connector.telegram.helpError",
  error: "connector.telegram.helpError",
};

function isGroupChat(connection: MessagingConnection): boolean {
  return connection.workspaceId.startsWith("-");
}

export function telegramOrchestrator<Agent extends { id: string }>(
  connections: readonly MessagingConnection[],
  agents: readonly Agent[],
): Agent | null {
  for (const connection of connections) {
    const agent = agents.find((candidate) => candidate.id === connection.orchestratorAgentId);
    if (agent) return agent;
  }
  return null;
}

export function telegramIntegrationState(
  connections: readonly MessagingConnection[],
  agents: readonly { id: string }[],
  loadError?: string | null,
): ChannelState {
  if (messagingStateUnknown({ connections, loadError })) return { ...UNKNOWN_STATUS, attention: 0 };
  const orchestrator = telegramOrchestrator(connections, agents);
  const attention = connections.filter(
    (connection) => channelRowKind(connection) === "attention" || !orchestrator,
  ).length;
  if (attention > 0) return { status: "attention", label: "connector.telegram.statusAttention", attention };
  if (connections.length === 0) return { status: "idle", label: "marketplace.app.notConnected", attention };
  return (
    pausedChannelState(connections) ?? { status: "connected", label: "connector.telegram.statusConnected", attention }
  );
}

type DialogStart = "chat" | "agent";

export function TelegramIntegrationPanel(props: TelegramIntegrationPanelProps) {
  const { t, format } = useText();
  const [dialogOpen, setDialogOpen] = createSignal(false);
  const [dialogStart, setDialogStart] = createSignal<DialogStart>("chat");
  const [disconnecting, setDisconnecting] = createSignal<MessagingConnection | null>(null);
  const orchestrator = () => telegramOrchestrator(props.connections, props.agents);
  const disconnectAllSummary = () =>
    t(
      orchestrator() === null
        ? "connector.telegram.disconnectAllSummary"
        : "connector.telegram.disconnectAllSummaryOrchestrator",
    );
  const note = (connection: MessagingConnection) => {
    if (connection.retryAt)
      return t("connector.telegram.retryAt", {
        time: format.date(new Date(connection.retryAt), { hour: "numeric", minute: "2-digit" }),
      });
    if (connection.state === "relay_unavailable" && props.hostName)
      return t("connector.telegram.helpRelayUnavailableHost", { host: props.hostName });
    const help = STATE_HELP[connection.state];
    if (help) return t(help);
    return isGroupChat(connection)
      ? t("connector.telegram.groupDescription")
      : t("connector.telegram.directDescription");
  };
  const disconnectingName = () => disconnecting()?.workspaceName ?? "";
  const openDialog = (start: DialogStart) => {
    setDialogStart(start);
    setDialogOpen(true);
  };

  return (
    <ChannelPage
      text={TELEGRAM_TEXT}
      logo={<TelegramTile />}
      state={telegramIntegrationState(props.connections, props.agents, props.loadError)}
      connections={props.connections}
      unknown={messagingStateUnknown(props)}
      busy={props.busy}
      loadError={props.loadError}
      onRetry={props.onRetry}
      onConnect={() => openDialog("chat")}
      disconnectAllSummary={disconnectAllSummary()}
      onDisconnectAll={props.onDisconnectAll}
      tagline={props.tagline}
      intro={props.intro}
      details={props.details}
      sections={
        <>
          <SettingsSection
            title={t("connector.telegram.chatsTitle")}
            actions={
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={props.busy}
                onClick={() => openDialog("chat")}
              >
                {t("connector.telegram.linkChat")}
              </Button>
            }
          >
            <ItemGroup class="settings-modal-card">
              <For each={props.connections}>
                {(connection) => (
                  <ChannelConnectionRow
                    text={TELEGRAM_TEXT}
                    logo={<TelegramTile />}
                    connection={connection}
                    note={note(connection)}
                    busy={props.busy}
                    canReconnect={connection.state !== "removed"}
                    onReconnect={() => props.onReconnect(connection.workspaceId)}
                    onSetEnabled={(enabled) => props.onSetEnabled(connection.workspaceId, enabled)}
                    onDisconnect={() => setDisconnecting(connection)}
                  />
                )}
              </For>
            </ItemGroup>
          </SettingsSection>

          <ChannelOrchestratorSection
            text={TELEGRAM_TEXT}
            avatar={TELEGRAM_ORCHESTRATOR_AVATAR}
            agents={orchestratorList(orchestrator())}
            busy={props.busy}
            onAddAgent={() => openDialog("agent")}
          />
        </>
      }
    >
      <TelegramConnectDialog
        open={dialogOpen()}
        start={dialogStart()}
        connections={props.connections}
        agents={props.agents}
        busy={props.busy}
        models={props.models}
        onConnectChat={props.onConnectChat}
        onOpenLink={props.onOpenLink}
        onAddOrchestrator={props.onAddOrchestrator}
        onClose={() => setDialogOpen(false)}
      />
      <ChannelDisconnectDialog
        text={TELEGRAM_TEXT}
        logo={<TelegramTile />}
        connection={disconnecting()}
        title={t("connector.telegram.disconnectTitle", { chat: disconnectingName() })}
        description={t("connector.telegram.leaveDescription", { chat: disconnectingName() })}
        effect={t("connector.telegram.disconnectEffect", { chat: disconnectingName() })}
        deletesOrchestrator={props.connections.length === 1 && orchestrator() !== null}
        onConfirm={(workspaceId) => {
          setDisconnecting(null);
          props.onDisconnectChat(workspaceId);
        }}
        onClose={() => setDisconnecting(null)}
      />
    </ChannelPage>
  );
}

function orchestratorList(agent: TelegramIntegrationAgent | null): TelegramIntegrationAgent[] {
  return agent ? [agent] : [];
}

type ConnectStep = 0 | 1 | 2;

export function TelegramConnectDialog(props: {
  open: boolean;
  start: DialogStart;
  connections: readonly MessagingConnection[];
  agents: readonly { id: string }[];
  busy: boolean;
  models?: TelegramOrchestratorModels | undefined;
  onConnectChat: (place: TelegramChatPlace) => Promise<TelegramConnectResult>;
  onOpenLink?: ((url: string) => void) | undefined;
  onAddOrchestrator: (choice: TelegramOrchestratorChoice | null) => void;
  onClose: () => void;
}) {
  const { t } = useText();
  const [waiting, setWaiting] = createSignal(false);
  const [link, setLink] = createSignal<string | null>(null);
  const [expired, setExpired] = createSignal(false);
  const [choice, setChoice] = createSignal<TelegramOrchestratorChoice | null>(null);
  const [before, setBefore] = createSignal<ReadonlySet<string>>(new Set());
  let attempt = 0;
  let expiry: ReturnType<typeof setTimeout> | undefined;
  const forgetLink = () => {
    attempt += 1;
    clearTimeout(expiry);
    setLink(null);
    setExpired(false);
  };
  onCleanup(forgetLink);
  createEffect(
    () => props.open,
    (open) => {
      forgetLink();
      if (!open) return;
      setWaiting(false);
      setChoice(props.models?.initial ?? null);
      setBefore(new Set(props.connections.map((connection) => connection.workspaceId)));
    },
  );
  const linked = () => props.connections.find((connection) => !before().has(connection.workspaceId)) ?? null;
  const current = () => linked() ?? (props.start === "agent" ? (props.connections[0] ?? null) : null);
  const step = (): ConnectStep => {
    if (!current()) return 0;
    return telegramOrchestrator(props.connections, props.agents) ? 2 : 1;
  };
  createEffect(step, (current) => {
    if (current !== 0) forgetLink();
  });
  const dialogLink = (): WizardLink => (step() === 2 ? "connected" : "connecting");
  const chat = () => current()?.workspaceName ?? "";
  const copy = () => {
    switch (step()) {
      case 0:
        return { title: t("connector.telegram.connectTitle"), description: t("connector.telegram.connectDescription") };
      case 1:
        return {
          title: t("connector.telegram.agentStepTitle"),
          description: t("connector.telegram.agentStepDescription", { chat: chat() }),
        };
      case 2:
        return {
          title: t("connector.telegram.doneTitle", { chat: chat() }),
          description: t("connector.telegram.mentionNote"),
        };
    }
  };
  const steps = () => [t("connector.telegram.stepChat"), t("connector.telegram.stepAgent")];
  const connect = (place: TelegramChatPlace) => {
    forgetLink();
    const current = attempt;
    const expiresAt = Date.now() + TELEGRAM_LINK_CODE_TTL_SECONDS * 1_000;
    setWaiting(true);
    void props.onConnectChat(place).then((result) => {
      if (current !== attempt) return;
      if (!result) {
        setWaiting(false);
        return;
      }
      setLink(result.link);
      expiry = setTimeout(
        () => {
          forgetLink();
          setWaiting(false);
          setExpired(true);
        },
        Math.max(0, expiresAt - Date.now()),
      );
    });
  };
  return (
    <WizardDialog
      open={props.open}
      closeLabel={t("connector.telegram.close")}
      onClose={props.onClose}
      logo={<TelegramTile />}
      link={dialogLink()}
      title={copy().title}
      description={copy().description}
      stepper={<Stepper steps={steps()} current={step()} label={t("connector.telegram.connect")} />}
      footer={
        <Switch>
          <Match when={step() === 0}>
            <Button type="button" size="sm" variant="outline" loading={props.busy} onClick={() => connect("direct")}>
              <ExternalLink size={14} aria-hidden="true" />
              {t("connector.telegram.openDirectChat")}
            </Button>
            <Button type="button" size="sm" loading={props.busy} onClick={() => connect("group")}>
              <ExternalLink size={14} aria-hidden="true" />
              {t("connector.telegram.addToGroup")}
            </Button>
          </Match>
          <Match when={step() === 1}>
            <Button type="button" size="sm" loading={props.busy} onClick={() => props.onAddOrchestrator(choice())}>
              {t("connector.telegram.addAgent")}
            </Button>
          </Match>
          <Match when={step() === 2}>
            <Button type="button" size="sm" onClick={props.onClose}>
              {t("connector.telegram.done")}
            </Button>
          </Match>
        </Switch>
      }
    >
      <Switch>
        <Match when={step() === 0}>
          <ChannelConnectChecklist text={TELEGRAM_TEXT} waiting={waiting()} />
          <Show when={waiting() && link()}>
            {(address) => (
              <div class="channel-link-qr">
                <QrCode value={address()} size={160} label={t("connector.telegram.qrLabel")} />
                <Text as="p" variant="caption" tone="muted">
                  {t("connector.telegram.linkScan")}
                </Text>
                <div class="channel-link-actions">
                  <CopyButton
                    value={address()}
                    size="sm"
                    variant="outline"
                    label={t("connector.telegram.copyLink")}
                    copiedLabel={t("common.copied")}
                  />
                  <Show when={props.onOpenLink}>
                    {(open) => (
                      <Button type="button" size="sm" variant="outline" onClick={() => open()(address())}>
                        <ExternalLink size={14} aria-hidden="true" />
                        {t("connector.telegram.openAgain")}
                      </Button>
                    )}
                  </Show>
                </div>
              </div>
            )}
          </Show>
          <Show when={expired()}>
            <Text as="p" variant="caption" tone="muted" role="status">
              {t("connector.telegram.linkExpired")}
            </Text>
          </Show>
        </Match>
        <Match when={step() === 1}>
          <ChannelOrchestratorStep
            text={TELEGRAM_TEXT}
            avatar={TELEGRAM_ORCHESTRATOR_AVATAR}
            models={props.models}
            choice={choice()}
            busy={props.busy}
            onChoose={setChoice}
          />
        </Match>
      </Switch>
    </WizardDialog>
  );
}
