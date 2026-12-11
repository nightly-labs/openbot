import type { MessagingConnection, WeChatLinkState } from "@openbot/contracts/ipc";
import { WECHAT_ORCHESTRATOR_AVATAR } from "@openbot/contracts/wechat-app";
import type { AppTextKey } from "@openbot/i18n";
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertIcon,
  AlertTitle,
  Button,
  ItemGroup,
  OctagonX,
  QrCode,
  SettingsSection,
  Spinner,
  Text,
} from "@openbot/ui";
import { createEffect, createSignal, For, Match, Show, Switch } from "solid-js";
import { useText } from "../../text";
import { WeChatTile } from "./brand-marks";
import {
  type ChannelAgent,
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
import { type IntegrationPageSlots, Stepper, UNKNOWN_STATUS, WizardDialog } from "./IntegrationLayout";
import { messagingStateUnknown } from "./SlackIntegrationPanel";
import { telegramOrchestrator } from "./TelegramIntegrationPanel";

export type WeChatIntegrationAgent = ChannelAgent;
export type WeChatOrchestratorChoice = ChannelOrchestratorChoice;
export type WeChatOrchestratorModels = ChannelOrchestratorModels;

export const WECHAT_LINK_IDLE: WeChatLinkState = {
  status: "idle",
  qr: null,
  workspaceId: null,
  error: null,
};

export interface WeChatIntegrationPanelProps extends IntegrationPageSlots {
  agents: WeChatIntegrationAgent[];
  hostName?: string | undefined;
  connections: MessagingConnection[];
  busy: boolean;
  models?: WeChatOrchestratorModels | undefined;
  link: WeChatLinkState;
  onStartLink: () => void;
  onEndLink: () => void;
  onDisconnectAccount: (workspaceId: string) => void;
  onDisconnectAll: () => void;
  onReconnect: (workspaceId: string) => void;
  onSetEnabled: (workspaceId: string, enabled: boolean) => void;
  onAddOrchestrator: (choice: WeChatOrchestratorChoice | null) => void;
  loadError?: string | null | undefined;
  onRetry?: (() => void) | undefined;
}

const WECHAT_TEXT = {
  title: "connector.wechat.title",
  description: "connector.wechat.description",
  connect: "connector.wechat.connect",
  attentionTitle: "connector.wechat.attentionTitle",
  attentionDescription: "connector.wechat.attentionDescription",
  disconnectAllTitle: "connector.wechat.disconnectAllTitle",
  disconnect: "connector.wechat.disconnect",
  reconnect: "connector.wechat.reconnect",
  pause: "connector.wechat.pause",
  resume: "connector.wechat.resume",
  rowAction: "connector.wechat.rowAction",
  addAgent: "connector.wechat.addAgent",
  orchestratorTitle: "connector.wechat.orchestratorTitle",
  orchestratorDescription: "connector.wechat.orchestratorDescription",
  orchestratorNone: "connector.wechat.orchestratorNone",
  orchestratorNoneDescription: "connector.wechat.orchestratorNoneDescription",
  note: "connector.wechat.note",
  connectStepBrowser: "connector.wechat.connectStepOpen",
  connectStepAllow: "connector.wechat.connectStepScan",
  connectStepReturn: "connector.wechat.connectStepConfirm",
  connectWaiting: "connector.wechat.connectWaiting",
  orchestratorName: "connector.wechat.orchestratorName",
  orchestratorRole: "connector.wechat.orchestratorRole",
  orchestratorDoesReceive: "connector.wechat.orchestratorDoesReceive",
  orchestratorDoesDelegate: "connector.wechat.orchestratorDoesDelegate",
  orchestratorDoesAnswer: "connector.wechat.orchestratorDoesAnswer",
  orchestratorModel: "connector.wechat.orchestratorModel",
  removeEffectKept: "connector.wechat.removeEffectKept",
  removeEffectDeleted: "connector.wechat.removeEffectDeleted",
  keep: "connector.wechat.keep",
  close: "connector.wechat.close",
} as const satisfies ChannelText;

const STATE_HELP: Partial<Record<MessagingConnection["state"], AppTextKey>> = {
  invalid_token: "connector.wechat.helpLoggedOut",
  secret_storage_unavailable: "connector.wechat.helpLoggedOut",
  error: "connector.wechat.helpError",
};

const LINK_ERROR = {
  timeout: "connector.wechat.failedTimeout",
  refused: "connector.wechat.failedRefused",
  unavailable: "connector.wechat.failedUnavailable",
} as const satisfies Record<NonNullable<WeChatLinkState["error"]>, AppTextKey>;

export const wechatOrchestrator = telegramOrchestrator;

export function wechatIntegrationState(
  connections: readonly MessagingConnection[],
  agents: readonly { id: string }[],
  loadError?: string | null,
): ChannelState {
  if (messagingStateUnknown({ connections, loadError })) return { ...UNKNOWN_STATUS, attention: 0 };
  const orchestrator = wechatOrchestrator(connections, agents);
  const attention = connections.filter(
    (connection) => channelRowKind(connection) === "attention" || !orchestrator,
  ).length;
  if (attention > 0) return { status: "attention", label: "connector.wechat.statusAttention", attention };
  if (connections.length === 0) return { status: "idle", label: "marketplace.app.notConnected", attention };
  return (
    pausedChannelState(connections) ?? { status: "connected", label: "connector.wechat.statusConnected", attention }
  );
}

type DialogStart = "account" | "agent";

export function WeChatIntegrationPanel(props: WeChatIntegrationPanelProps) {
  const { t } = useText();
  const [dialogOpen, setDialogOpen] = createSignal(false);
  const [dialogStart, setDialogStart] = createSignal<DialogStart>("account");
  const [disconnecting, setDisconnecting] = createSignal<MessagingConnection | null>(null);
  const orchestrator = () => wechatOrchestrator(props.connections, props.agents);
  const orchestratorList = () => {
    const agent = orchestrator();
    return agent ? [agent] : [];
  };

  const openLink = () => {
    setDialogStart("account");
    setDialogOpen(true);
    props.onStartLink();
  };

  const openAgent = () => {
    setDialogStart("agent");
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    props.onEndLink();
  };

  const state = () => wechatIntegrationState(props.connections, props.agents, props.loadError);
  const note = (connection: MessagingConnection) => {
    const help = STATE_HELP[connection.state];
    return help ? t(help) : "";
  };

  const disconnectAllSummary = () =>
    t(
      orchestrator() === null
        ? "connector.wechat.disconnectAllSummary"
        : "connector.wechat.disconnectAllSummaryOrchestrator",
    );

  const disconnectingName = () => disconnecting()?.workspaceName ?? "";

  return (
    <ChannelPage
      text={WECHAT_TEXT}
      logo={<WeChatTile />}
      state={state()}
      connections={props.connections}
      unknown={messagingStateUnknown(props)}
      busy={props.busy}
      loadError={props.loadError}
      onRetry={props.onRetry}
      onConnect={openLink}
      disconnectAllSummary={disconnectAllSummary()}
      onDisconnectAll={props.onDisconnectAll}
      tagline={props.tagline}
      intro={props.intro}
      details={props.details}
      sections={
        <>
          <SettingsSection
            title={t("connector.wechat.accountsTitle")}
            actions={
              <Button type="button" size="sm" variant="outline" disabled={props.busy} onClick={openLink}>
                {t("connector.wechat.connect")}
              </Button>
            }
          >
            <ItemGroup class="settings-modal-card">
              <For each={props.connections}>
                {(connection) => (
                  <ChannelConnectionRow
                    text={WECHAT_TEXT}
                    logo={<WeChatTile />}
                    connection={connection}
                    note={note(connection)}
                    busy={props.busy}
                    canReconnect={connection.state !== "invalid_token"}
                    onReconnect={() => props.onReconnect(connection.workspaceId)}
                    onSetEnabled={(enabled) => props.onSetEnabled(connection.workspaceId, enabled)}
                    onDisconnect={() => setDisconnecting(connection)}
                  />
                )}
              </For>
            </ItemGroup>
          </SettingsSection>

          <ChannelOrchestratorSection
            text={WECHAT_TEXT}
            avatar={WECHAT_ORCHESTRATOR_AVATAR}
            agents={orchestratorList()}
            busy={props.busy}
            onAddAgent={openAgent}
          />
        </>
      }
    >
      <WeChatLinkDialog
        open={dialogOpen()}
        start={dialogStart()}
        link={props.link}
        busy={props.busy}
        hasOrchestrator={orchestrator() !== null}
        models={props.models}
        onStartLink={props.onStartLink}
        onAddOrchestrator={props.onAddOrchestrator}
        onClose={closeDialog}
      />

      <ChannelDisconnectDialog
        text={WECHAT_TEXT}
        logo={<WeChatTile />}
        connection={disconnecting()}
        title={t("connector.wechat.disconnectTitle", { name: disconnectingName() })}
        description={t("connector.wechat.disconnectSummary")}
        effect={t("connector.wechat.disconnectSummary")}
        deletesOrchestrator={props.connections.length === 1 && orchestrator() !== null}
        onConfirm={(workspaceId) => {
          setDisconnecting(null);
          props.onDisconnectAccount(workspaceId);
        }}
        onClose={() => setDisconnecting(null)}
      />
    </ChannelPage>
  );
}

function WeChatLinkDialog(props: {
  open: boolean;
  start: DialogStart;
  link: WeChatLinkState;
  busy: boolean;
  hasOrchestrator: boolean;
  models?: WeChatOrchestratorModels | undefined;
  onStartLink: () => void;
  onAddOrchestrator: (choice: WeChatOrchestratorChoice | null) => void;
  onClose: () => void;
}) {
  const { t } = useText();
  const [step, setStep] = createSignal(0);
  const [choice, setChoice] = createSignal<WeChatOrchestratorChoice | null>(null);

  createEffect(
    () => (props.open ? props.start : null),
    (start) => {
      if (start !== null) setStep(start === "agent" ? 1 : 0);
    },
  );

  createEffect(
    () => (props.open && step() === 0 ? props.link.status : null),
    (status) => {
      if (status !== "linked") return;
      if (props.hasOrchestrator) props.onClose();
      else setStep(1);
    },
  );

  const steps = () => [t("connector.wechat.connect"), t("connector.wechat.addAgent")];

  return (
    <WizardDialog
      open={props.open}
      closeLabel={t("connector.wechat.close")}
      onClose={props.onClose}
      dismissible={props.link.status !== "waiting" && props.link.status !== "scanned"}
      logo={<WeChatTile />}
      title={t("connector.wechat.connect")}
      description={t("connector.wechat.description")}
      stepper={
        <Show when={props.start === "account"}>
          <Stepper steps={steps()} current={step()} label={t("connector.wechat.connect")} />
        </Show>
      }
      footer={
        <Show
          when={step() === 1}
          fallback={
            <Button type="button" size="sm" variant="ghost" onClick={props.onClose}>
              {t("connector.wechat.close")}
            </Button>
          }
        >
          <Button type="button" size="sm" variant="ghost" onClick={props.onClose}>
            {t("connector.wechat.close")}
          </Button>
          <Button
            type="button"
            size="sm"
            loading={props.busy}
            onClick={() => {
              props.onAddOrchestrator(choice());
              props.onClose();
            }}
          >
            {t("connector.wechat.addAgent")}
          </Button>
        </Show>
      }
    >
      <Switch>
        <Match when={step() === 0 && props.link.status === "failed"}>
          <Alert tone="danger" role="alert">
            <AlertIcon>
              <OctagonX />
            </AlertIcon>
            <AlertContent>
              <AlertTitle>{t("connector.wechat.failedTitle")}</AlertTitle>
              <AlertDescription>{t(LINK_ERROR[props.link.error ?? "unavailable"])}</AlertDescription>
            </AlertContent>
          </Alert>
          <Button type="button" size="sm" variant="outline" onClick={props.onStartLink}>
            {t("connector.wechat.tryAgain")}
          </Button>
        </Match>
        <Match
          when={step() === 0 && (props.link.status === "waiting" || props.link.status === "scanned") && props.link.qr}
        >
          {(qr) => (
            <div class="whatsapp-link-qr">
              <QrCode value={qr()} size={196} label={t("connector.wechat.qrLabel")} />
              <Text tone="muted">
                {t(
                  props.link.status === "scanned"
                    ? "connector.wechat.connectScanned"
                    : "connector.wechat.connectWaiting",
                )}
              </Text>
              <ol class="channel-connect-steps">
                <li>{t("connector.wechat.connectStepOpen")}</li>
                <li>{t("connector.wechat.connectStepScan")}</li>
                <li>{t("connector.wechat.connectStepConfirm")}</li>
              </ol>
            </div>
          )}
        </Match>
        <Match when={step() === 0}>
          <div class="whatsapp-link-qr">
            <Spinner />
            <Text tone="muted">{t("connector.wechat.connectWaiting")}</Text>
          </div>
        </Match>
        <Match when={step() === 1}>
          <ChannelOrchestratorStep
            text={WECHAT_TEXT}
            avatar={WECHAT_ORCHESTRATOR_AVATAR}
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
