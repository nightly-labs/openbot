import type {
  MessagingConnection,
  StartWhatsAppLinkInput,
  WhatsAppAccount,
  WhatsAppFailureNotices,
  WhatsAppGroup,
  WhatsAppLinkState,
  WhatsAppPairingRequest,
  WhatsAppSender,
} from "@openbot/contracts/ipc";
import { MESSAGING_LIMITS, parseWhatsAppPhoneNumber } from "@openbot/contracts/ipc";
import { WHATSAPP_ORCHESTRATOR_AVATAR } from "@openbot/contracts/whatsapp-app";
import { type AppTextKey, loadLocale, localeLoaded } from "@openbot/i18n";
import { sourceTranslateFor } from "@openbot/i18n/source";
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertIcon,
  AlertTitle,
  Button,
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
  OctagonX,
  QrCode,
  RadioGroup,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SettingsSection,
  Spinner,
  SwitchField,
  Text,
  Textarea,
  UserRound,
  UsersRound,
} from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import {
  createEffect,
  createMemo,
  createSignal,
  createStore,
  For,
  Match,
  onCleanup,
  Show,
  Switch,
  untrack,
} from "solid-js";
import { useText } from "../../text";
import { WhatsAppTile } from "./brand-marks";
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
import {
  type IntegrationPageSlots,
  LogoTile,
  ReadFailedAlert,
  Stepper,
  UNKNOWN_STATUS,
  WizardDialog,
  type WizardLink,
} from "./IntegrationLayout";
import { LanguageSelect } from "./LanguageSelect";
import { messagingStateUnknown } from "./SlackIntegrationPanel";
import { telegramOrchestrator } from "./TelegramIntegrationPanel";

export type WhatsAppIntegrationAgent = ChannelAgent;
export type WhatsAppOrchestratorChoice = ChannelOrchestratorChoice;
export type WhatsAppOrchestratorModels = ChannelOrchestratorModels;

export const WHATSAPP_LINK_IDLE: WhatsAppLinkState = {
  status: "idle",
  qr: null,
  code: null,
  workspaceId: null,
  error: null,
};

export interface WhatsAppIntegrationPanelProps extends IntegrationPageSlots {
  agents: WhatsAppIntegrationAgent[];
  hostName?: string | undefined;
  connections: MessagingConnection[];
  accounts: WhatsAppAccount[];
  busy: boolean;
  models?: WhatsAppOrchestratorModels | undefined;
  link: WhatsAppLinkState;
  onStartLink: (input: StartWhatsAppLinkInput) => void;
  onEndLink: () => void;
  onDisconnectNumber: (workspaceId: string) => void;
  onDisconnectAll: () => void;
  onReconnect: (workspaceId: string) => void;
  onSetEnabled: (workspaceId: string, enabled: boolean) => void;
  onSetOwnNumber: (workspaceId: string, ownNumber: boolean) => void;
  onSetWorkingMessage: (workspaceId: string, workingMessage: boolean) => void;
  onSetStatusReactions: (workspaceId: string, statusReactions: boolean) => void;
  onSetFailureNotices: (workspaceId: string, failureNotices: Partial<WhatsAppFailureNotices>) => void;
  onAddOrchestrator: (choice: WhatsAppOrchestratorChoice | null) => void;
  loadGroups: (workspaceId: string) => Promise<readonly WhatsAppGroup[]>;
  onAddSender: (workspaceId: string, sender: WhatsAppSender) => void;
  onRemoveSender: (workspaceId: string, senderId: string) => void;
  onSetSenderReadOnly: (workspaceId: string, senderId: string, readOnly: boolean) => void;
  onSetGroupEveryMessage: (workspaceId: string, groupId: string, everyMessage: boolean) => void;
  onAnswerRequest: (workspaceId: string, request: WhatsAppPairingRequest, approve: boolean) => void;
  loadError?: string | null | undefined;
  onRetry?: (() => void) | undefined;
  legacySwitch?: JSX.Element;
}

const WHATSAPP_TEXT = {
  title: "connector.whatsapp.title",
  description: "connector.whatsapp.description",
  connect: "connector.whatsapp.connect",
  attentionTitle: "connector.whatsapp.attentionTitle",
  attentionDescription: "connector.whatsapp.attentionDescription",
  disconnectAllTitle: "connector.whatsapp.disconnectAllTitle",
  disconnect: "connector.whatsapp.disconnect",
  reconnect: "connector.whatsapp.reconnect",
  pause: "connector.whatsapp.pause",
  resume: "connector.whatsapp.resume",
  rowAction: "connector.whatsapp.rowAction",
  addAgent: "connector.whatsapp.addAgent",
  orchestratorTitle: "connector.whatsapp.orchestratorTitle",
  orchestratorDescription: "connector.whatsapp.orchestratorDescription",
  orchestratorNone: "connector.whatsapp.orchestratorNone",
  orchestratorNoneDescription: "connector.whatsapp.orchestratorNoneDescription",
  note: "connector.whatsapp.note",
  connectStepBrowser: "connector.whatsapp.connectStepOpen",
  connectStepAllow: "connector.whatsapp.connectStepDevices",
  connectStepReturn: "connector.whatsapp.connectStepScan",
  connectWaiting: "connector.whatsapp.connectWaiting",
  orchestratorName: "connector.whatsapp.orchestratorName",
  orchestratorRole: "connector.whatsapp.orchestratorRole",
  orchestratorDoesReceive: "connector.whatsapp.orchestratorDoesReceive",
  orchestratorDoesDelegate: "connector.whatsapp.orchestratorDoesDelegate",
  orchestratorDoesAnswer: "connector.whatsapp.orchestratorDoesAnswer",
  orchestratorModel: "connector.whatsapp.orchestratorModel",
  removeEffectKept: "connector.whatsapp.removeEffectKept",
  removeEffectDeleted: "connector.whatsapp.removeEffectDeleted",
  keep: "connector.whatsapp.keep",
  close: "connector.whatsapp.close",
} as const satisfies ChannelText;

const WHATSAPP_HOST_TEXT = {
  ...WHATSAPP_TEXT,
  description: "connector.whatsapp.descriptionHost",
} as const satisfies ChannelText;

const STATE_HELP: Partial<Record<MessagingConnection["state"], AppTextKey>> = {
  invalid_token: "connector.whatsapp.helpLoggedOut",
  secret_storage_unavailable: "connector.whatsapp.helpKeysUnreadable",
  error: "connector.whatsapp.helpError",
};

const needsNewLink = (connection: MessagingConnection) =>
  connection.state === "invalid_token" || connection.state === "secret_storage_unavailable";

const LINK_ERROR = {
  timeout: "connector.whatsapp.failedTimeout",
  refused: "connector.whatsapp.failedRefused",
  busy: "connector.whatsapp.failedBusy",
  unavailable: "connector.whatsapp.failedUnavailable",
} as const satisfies Record<NonNullable<WhatsAppLinkState["error"]>, AppTextKey>;

function phoneNumber(digits: string): string {
  return `+${digits}`;
}

function maskedNumber(digits: string): string {
  return `+${digits.slice(0, 2)} ••• ${digits.slice(-3)}`;
}

export function whatsAppRequestName(request: WhatsAppPairingRequest): string {
  return request.name || maskedNumber(request.senderId);
}

function groupedCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

function numberName(connection: MessagingConnection): string {
  return connection.workspaceName || phoneNumber(connection.workspaceId);
}

export const whatsappOrchestrator = telegramOrchestrator;

export function whatsappIntegrationState(
  connections: readonly MessagingConnection[],
  agents: readonly { id: string }[],
  loadError?: string | null,
): ChannelState {
  if (messagingStateUnknown({ connections, loadError })) return { ...UNKNOWN_STATUS, attention: 0 };
  const orchestrator = whatsappOrchestrator(connections, agents);
  const attention = connections.filter(
    (connection) => channelRowKind(connection) === "attention" || !orchestrator,
  ).length;
  if (attention > 0) return { status: "attention", label: "connector.whatsapp.statusAttention", attention };
  if (connections.length === 0) return { status: "idle", label: "marketplace.app.notConnected", attention };
  return (
    pausedChannelState(connections) ?? { status: "connected", label: "connector.whatsapp.statusConnected", attention }
  );
}

type DialogStart = "number" | "agent";

export function WhatsAppIntegrationPanel(props: WhatsAppIntegrationPanelProps) {
  const { t, format } = useText();
  const [dialogOpen, setDialogOpen] = createSignal(false);
  const [dialogStart, setDialogStart] = createSignal<DialogStart>("number");
  const [disconnecting, setDisconnecting] = createSignal<MessagingConnection | null>(null);
  const [addingContact, setAddingContact] = createSignal<string | null>(null);
  const [addingGroup, setAddingGroup] = createSignal<string | null>(null);
  const orchestrator = () => whatsappOrchestrator(props.connections, props.agents);
  const account = (workspaceId: string) => props.accounts.find((entry) => entry.workspaceId === workspaceId);
  const linked = () =>
    props.connections.flatMap((connection) => {
      const settings = account(connection.workspaceId);
      return settings ? [{ connection, account: settings }] : [];
    });
  const disconnectAllSummary = () =>
    t(
      orchestrator() === null
        ? "connector.whatsapp.disconnectAllSummary"
        : "connector.whatsapp.disconnectAllSummaryOrchestrator",
    );
  const note = (connection: MessagingConnection) => {
    if (connection.retryAt)
      return t("connector.whatsapp.retryAt", {
        time: format.date(new Date(connection.retryAt), { hour: "numeric", minute: "2-digit" }),
      });
    const help =
      connection.state === "invalid_token" && props.hostName
        ? "connector.whatsapp.helpLoggedOutHost"
        : STATE_HELP[connection.state];
    if (help) return t(help);
    return account(connection.workspaceId)?.ownNumber === false
      ? t("connector.whatsapp.dedicatedNote")
      : t("connector.whatsapp.ownNumberNote");
  };
  const rowLabel = (action: string, name: string) => t("connector.whatsapp.rowAction", { action, name });
  const disconnectingName = () => {
    const connection = disconnecting();
    return connection ? numberName(connection) : "";
  };
  const openDialog = (start: DialogStart) => {
    setDialogStart(start);
    setDialogOpen(true);
  };
  const closeDialog = () => {
    setDialogOpen(false);
    if (dialogStart() === "number") props.onEndLink();
  };
  onCleanup(() => {
    if (dialogOpen() && dialogStart() === "number") props.onEndLink();
  });

  return (
    <ChannelPage
      text={props.hostName ? WHATSAPP_HOST_TEXT : WHATSAPP_TEXT}
      logo={<WhatsAppTile />}
      state={whatsappIntegrationState(props.connections, props.agents, props.loadError)}
      connections={props.connections}
      unknown={messagingStateUnknown(props)}
      busy={props.busy}
      loadError={props.loadError}
      onRetry={props.onRetry}
      onConnect={() => openDialog("number")}
      lead={props.legacySwitch}
      disconnectAllSummary={disconnectAllSummary()}
      onDisconnectAll={props.onDisconnectAll}
      tagline={props.tagline}
      intro={props.intro}
      details={props.details}
      sections={
        <>
          <SettingsSection
            title={t("connector.whatsapp.numbersTitle")}
            actions={
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={props.busy}
                onClick={() => openDialog("number")}
              >
                {t("connector.whatsapp.linkNumber")}
              </Button>
            }
          >
            <ItemGroup class="settings-modal-card">
              <For each={props.connections} keyed={(connection) => connection.workspaceId}>
                {(connection) => (
                  <>
                    <ChannelConnectionRow
                      text={WHATSAPP_TEXT}
                      logo={<WhatsAppTile />}
                      connection={connection()}
                      note={note(connection())}
                      busy={props.busy}
                      canReconnect={!needsNewLink(connection())}
                      action={
                        <Show when={needsNewLink(connection())}>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={props.busy}
                            aria-label={rowLabel(t("connector.whatsapp.linkAgain"), numberName(connection()))}
                            onClick={() => openDialog("number")}
                          >
                            {t("connector.whatsapp.linkAgain")}
                          </Button>
                        </Show>
                      }
                      onReconnect={() => props.onReconnect(connection().workspaceId)}
                      onSetEnabled={(enabled) => props.onSetEnabled(connection().workspaceId, enabled)}
                      onDisconnect={() => setDisconnecting(connection())}
                    />
                    <Show when={account(connection().workspaceId)}>
                      {(settings) => (
                        <>
                          <SwitchField
                            class="settings-modal-row"
                            checked={settings().ownNumber}
                            disabled={props.busy}
                            onChange={(checked) => props.onSetOwnNumber(connection().workspaceId, checked)}
                            label={t("connector.whatsapp.ownNumber")}
                            description={t("connector.whatsapp.ownNumberDescription")}
                          />
                          <Show when={settings().workingMessage !== undefined}>
                            <SwitchField
                              class="settings-modal-row"
                              checked={settings().workingMessage !== false}
                              disabled={props.busy}
                              onChange={(checked) => props.onSetWorkingMessage(connection().workspaceId, checked)}
                              label={t("connector.whatsapp.workingMessage")}
                              description={t("connector.whatsapp.workingMessageDescription")}
                            />
                          </Show>
                          <Show when={settings().statusReactions !== undefined}>
                            <SwitchField
                              class="settings-modal-row"
                              checked={settings().statusReactions !== false}
                              disabled={props.busy}
                              onChange={(checked) => props.onSetStatusReactions(connection().workspaceId, checked)}
                              label={t("connector.whatsapp.statusReactions")}
                              description={t("connector.whatsapp.statusReactionsDescription")}
                            />
                          </Show>
                          <Show when={settings().failureNotices}>
                            {(notices) => (
                              <FailureNoticeSettings
                                number={numberName(connection())}
                                notices={notices()}
                                busy={props.busy}
                                onChange={(next) => props.onSetFailureNotices(connection().workspaceId, next)}
                              />
                            )}
                          </Show>
                        </>
                      )}
                    </Show>
                  </>
                )}
              </For>
            </ItemGroup>
          </SettingsSection>

          <ChannelOrchestratorSection
            text={WHATSAPP_TEXT}
            avatar={WHATSAPP_ORCHESTRATOR_AVATAR}
            agents={orchestratorList(orchestrator())}
            busy={props.busy}
            onAddAgent={() => openDialog("agent")}
          />

          <For each={linked()} keyed={(entry) => entry.connection.workspaceId}>
            {(entry) => (
              <>
                <SendersSection
                  connection={entry().connection}
                  account={entry().account}
                  busy={props.busy}
                  onAddContact={() => setAddingContact(entry().connection.workspaceId)}
                  onAddGroup={() => setAddingGroup(entry().connection.workspaceId)}
                  onRemove={(senderId) => props.onRemoveSender(entry().connection.workspaceId, senderId)}
                  onSetReadOnly={(senderId, readOnly) =>
                    props.onSetSenderReadOnly(entry().connection.workspaceId, senderId, readOnly)
                  }
                  onSetEveryMessage={(groupId, everyMessage) =>
                    props.onSetGroupEveryMessage(entry().connection.workspaceId, groupId, everyMessage)
                  }
                />
                <Show when={!entry().account.ownNumber || entry().account.pendingRequests.length > 0}>
                  <RequestsSection
                    connection={entry().connection}
                    requests={entry().account.pendingRequests}
                    busy={props.busy}
                    onAnswer={(request, approve) =>
                      props.onAnswerRequest(entry().connection.workspaceId, request, approve)
                    }
                  />
                </Show>
              </>
            )}
          </For>
        </>
      }
    >
      <WhatsAppLinkDialog
        open={dialogOpen()}
        start={dialogStart()}
        connections={props.connections}
        agents={props.agents}
        busy={props.busy}
        models={props.models}
        link={props.link}
        host={props.hostName !== undefined}
        onStartLink={props.onStartLink}
        onAddOrchestrator={props.onAddOrchestrator}
        onClose={closeDialog}
      />
      <ContactDialog
        workspaceId={addingContact()}
        busy={props.busy}
        onAdd={(workspaceId, sender) => {
          setAddingContact(null);
          props.onAddSender(workspaceId, sender);
        }}
        onClose={() => setAddingContact(null)}
      />
      <GroupDialog
        workspaceId={addingGroup()}
        allowed={account(addingGroup() ?? "")?.allowedSenders ?? []}
        busy={props.busy}
        loadGroups={props.loadGroups}
        onAdd={(workspaceId, sender) => {
          setAddingGroup(null);
          props.onAddSender(workspaceId, sender);
        }}
        onClose={() => setAddingGroup(null)}
      />
      <ChannelDisconnectDialog
        text={WHATSAPP_TEXT}
        logo={<WhatsAppTile />}
        connection={disconnecting()}
        title={t("connector.whatsapp.disconnectTitle", { number: disconnectingName() })}
        description={t("connector.whatsapp.disconnectDescription", { number: disconnectingName() })}
        effect={t("connector.whatsapp.disconnectEffect", { number: disconnectingName() })}
        deletesOrchestrator={props.connections.length === 1 && orchestrator() !== null}
        onConfirm={(workspaceId) => {
          setDisconnecting(null);
          props.onDisconnectNumber(workspaceId);
        }}
        onClose={() => setDisconnecting(null)}
      />
    </ChannelPage>
  );
}

function orchestratorList(agent: WhatsAppIntegrationAgent | null): WhatsAppIntegrationAgent[] {
  return agent ? [agent] : [];
}

function FailureNoticeSettings(props: {
  number: string;
  notices: WhatsAppFailureNotices;
  busy: boolean;
  onChange: (notices: Partial<WhatsAppFailureNotices>) => void;
}) {
  const { t } = useText();
  const saved = createMemo(() => props.notices.text);
  const [draft, setDraft] = createSignal(saved);
  const forNumber = (action: string) => t("connector.whatsapp.rowAction", { action, name: props.number });
  const [placeholder, setPlaceholder] = createSignal("");
  createEffect(
    () => props.notices.language,
    (language) => {
      if (language === "system") {
        setPlaceholder("");
        return;
      }
      const notice = () => sourceTranslateFor(language)("status.messaging.whatsappGroupFailed");
      if (localeLoaded(language)) {
        setPlaceholder(notice());
        return;
      }
      setPlaceholder("");
      let active = true;
      void loadLocale(language).then(
        () => {
          if (active) setPlaceholder(notice());
        },
        () => undefined,
      );
      return () => {
        active = false;
      };
    },
  );
  return (
    <>
      <SwitchField
        class="settings-modal-row"
        checked={props.notices.privateGroups}
        disabled={props.busy}
        onChange={(privateGroups) => props.onChange({ privateGroups })}
        label={
          <>
            {t("connector.whatsapp.privateGroupFailures")}
            <span class="sr-only">{props.number}</span>
          </>
        }
        description={t("connector.whatsapp.privateGroupFailuresDescription")}
      />
      <Item class="settings-modal-row">
        <ItemContent>
          <ItemTitle>{t("connector.whatsapp.failureLanguage")}</ItemTitle>
        </ItemContent>
        <ItemActions>
          <LanguageSelect
            label={forNumber(t("connector.whatsapp.failureLanguage"))}
            value={props.notices.language}
            disabled={props.busy}
            onChange={(language) => {
              if (language !== props.notices.language) props.onChange({ language });
            }}
          />
        </ItemActions>
      </Item>
      <Item class="settings-modal-row">
        <ItemContent>
          <Field
            label={t("connector.whatsapp.failureText")}
            description={t("connector.whatsapp.failureTextDescription")}
          >
            <Textarea
              rows={3}
              aria-label={forNumber(t("connector.whatsapp.failureText"))}
              value={draft()}
              onValueChange={setDraft}
              placeholder={placeholder()}
              maxlength={MESSAGING_LIMITS.failureNotice}
              disabled={props.busy}
            />
          </Field>
        </ItemContent>
        <ItemActions>
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-label={forNumber(t("common.save"))}
            disabled={props.busy || draft().trim() === saved()}
            onClick={() => props.onChange({ text: draft().trim() })}
          >
            {t("common.save")}
          </Button>
        </ItemActions>
      </Item>
    </>
  );
}

function SendersSection(props: {
  connection: MessagingConnection;
  account: WhatsAppAccount;
  busy: boolean;
  onAddContact: () => void;
  onAddGroup: () => void;
  onRemove: (senderId: string) => void;
  onSetReadOnly: (senderId: string, readOnly: boolean) => void;
  onSetEveryMessage: (groupId: string, everyMessage: boolean) => void;
}) {
  const { t } = useText();
  const senders = () => props.account.allowedSenders;
  const atCap = () => senders().length >= MESSAGING_LIMITS.allowedSenders;
  return (
    <SettingsSection
      title={t("connector.whatsapp.sendersTitle", { number: numberName(props.connection) })}
      description={t("connector.whatsapp.sendersDescription")}
      actions={
        <>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={props.busy || atCap()}
            onClick={props.onAddContact}
          >
            {t("connector.whatsapp.addContact")}
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={props.busy || atCap()} onClick={props.onAddGroup}>
            {t("connector.whatsapp.addGroup")}
          </Button>
        </>
      }
    >
      <ItemGroup class="settings-modal-card">
        <For each={senders()} keyed={(sender) => sender.id}>
          {(sender) => (
            <Item class="settings-modal-row">
              <ItemMedia>
                <LogoTile>
                  <Show when={sender().kind === "group"} fallback={<UserRound aria-hidden="true" />}>
                    <UsersRound aria-hidden="true" />
                  </Show>
                </LogoTile>
              </ItemMedia>
              <ItemContent>
                <ItemTitle>{sender().name}</ItemTitle>
                <ItemDescription>
                  {sender().kind === "group" ? t("connector.whatsapp.senderGroup") : phoneNumber(sender().id)}
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                <Show when={sender().readOnly !== undefined}>
                  <SenderAccessSelect
                    sender={sender()}
                    busy={props.busy}
                    onChange={(next, previous) => {
                      if (next === "every") props.onSetEveryMessage(sender().id, true);
                      else if (next === "read") props.onSetReadOnly(sender().id, true);
                      else if (previous === "every") props.onSetEveryMessage(sender().id, false);
                      else props.onSetReadOnly(sender().id, false);
                    }}
                  />
                </Show>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive-ghost"
                  disabled={props.busy}
                  aria-label={t("connector.whatsapp.rowAction", {
                    action: t("connector.whatsapp.removeSender"),
                    name: sender().name,
                  })}
                  onClick={() => props.onRemove(sender().id)}
                >
                  {t("connector.whatsapp.removeSender")}
                </Button>
              </ItemActions>
            </Item>
          )}
        </For>
        <Show when={senders().length === 0}>
          <Text class="integration-card-note" variant="caption" tone="muted">
            {t("connector.whatsapp.sendersEmpty")}
          </Text>
        </Show>
        <Show when={atCap()}>
          <Text class="integration-card-note" variant="caption" tone="muted">
            {t("connector.whatsapp.sendersLimit", { count: MESSAGING_LIMITS.allowedSenders })}
          </Text>
        </Show>
      </ItemGroup>
    </SettingsSection>
  );
}

const SENDER_ACCESS = ["reply", "read"] as const;
const GROUP_ACCESS = ["reply", "every", "read"] as const;
type SenderAccess = (typeof GROUP_ACCESS)[number];
const SENDER_ACCESS_LABEL = {
  reply: "connector.whatsapp.senderReplies",
  every: "connector.whatsapp.senderEveryMessage",
  read: "connector.whatsapp.senderReadOnly",
} as const satisfies Record<SenderAccess, AppTextKey>;
const GROUP_ACCESS_LABEL = {
  ...SENDER_ACCESS_LABEL,
  reply: "connector.whatsapp.senderMentions",
} as const satisfies Record<SenderAccess, AppTextKey>;

function SenderAccessSelect(props: {
  sender: WhatsAppSender;
  busy: boolean;
  onChange: (next: SenderAccess, previous: SenderAccess) => void;
}) {
  const { t } = useText();
  const everyMessageShown = () => props.sender.kind === "group" && props.sender.everyMessage !== undefined;
  const labels = () => (everyMessageShown() ? GROUP_ACCESS_LABEL : SENDER_ACCESS_LABEL);
  const value = (): SenderAccess => {
    if (props.sender.readOnly) return "read";
    return props.sender.everyMessage && everyMessageShown() ? "every" : "reply";
  };
  return (
    <Select<SenderAccess>
      options={everyMessageShown() ? [...GROUP_ACCESS] : [...SENDER_ACCESS]}
      value={value()}
      disabled={props.busy}
      placement="bottom-end"
      onChange={(next) => {
        const previous = value();
        if (next !== null && next !== previous) props.onChange(next, previous);
      }}
      itemComponent={(item) => <SelectItem item={item.item}>{t(labels()[item.item.rawValue])}</SelectItem>}
    >
      <SelectTrigger size="sm" aria-label={t("connector.whatsapp.senderAccess", { name: props.sender.name })}>
        <SelectValue<SenderAccess>>{(state) => t(labels()[state.selectedOption()])}</SelectValue>
      </SelectTrigger>
      <SelectContent />
    </Select>
  );
}

function RequestsSection(props: {
  connection: MessagingConnection;
  requests: readonly WhatsAppPairingRequest[];
  busy: boolean;
  onAnswer: (request: WhatsAppPairingRequest, approve: boolean) => void;
}) {
  const { t } = useText();
  return (
    <SettingsSection
      title={t("connector.whatsapp.requestsTitle", { number: numberName(props.connection) })}
      description={t("connector.whatsapp.requestsDescription")}
    >
      <ItemGroup class="settings-modal-card">
        <For each={props.requests}>
          {(request) => {
            const name = () => whatsAppRequestName(request);
            const label = (action: string) => t("connector.whatsapp.rowAction", { action, name: name() });
            return (
              <Item class="settings-modal-row">
                <ItemMedia>
                  <LogoTile>
                    <UserRound aria-hidden="true" />
                  </LogoTile>
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{name()}</ItemTitle>
                  <ItemDescription>
                    {t("connector.whatsapp.requestDetail", {
                      code: request.code,
                      number: maskedNumber(request.senderId),
                    })}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={props.busy}
                    aria-label={label(t("connector.whatsapp.approve"))}
                    onClick={() => props.onAnswer(request, true)}
                  >
                    {t("connector.whatsapp.approve")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive-ghost"
                    disabled={props.busy}
                    aria-label={label(t("connector.whatsapp.deny"))}
                    onClick={() => props.onAnswer(request, false)}
                  >
                    {t("connector.whatsapp.deny")}
                  </Button>
                </ItemActions>
              </Item>
            );
          }}
        </For>
        <Show when={props.requests.length === 0}>
          <Text class="integration-card-note" variant="caption" tone="muted">
            {t("connector.whatsapp.requestsEmpty")}
          </Text>
        </Show>
      </ItemGroup>
    </SettingsSection>
  );
}

function ContactDialog(props: {
  workspaceId: string | null;
  busy: boolean;
  onAdd: (workspaceId: string, sender: WhatsAppSender) => void;
  onClose: () => void;
}) {
  const { t } = useText();
  const [form, setForm] = createStore({ phone: "", name: "", invalid: false });
  createEffect(
    () => props.workspaceId,
    (workspaceId) => {
      if (!workspaceId) return;
      setForm((draft) => {
        draft.phone = "";
        draft.name = "";
        draft.invalid = false;
      });
    },
  );
  const submit = () => {
    const workspaceId = props.workspaceId;
    if (!workspaceId) return;
    if (!parseWhatsAppPhoneNumber(form.phone)) {
      setForm((draft) => {
        draft.invalid = true;
      });
      return;
    }
    props.onAdd(workspaceId, { kind: "contact", id: form.phone.trim(), name: form.name.trim() });
  };
  return (
    <WizardDialog
      open={props.workspaceId !== null}
      closeLabel={t("connector.whatsapp.close")}
      onClose={props.onClose}
      logo={<WhatsAppTile />}
      link="connected"
      title={t("connector.whatsapp.contactTitle")}
      description={t("connector.whatsapp.contactDescription")}
      onSubmit={submit}
      footer={
        <>
          <Button type="button" size="sm" variant="ghost" onClick={props.onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" size="sm" disabled={props.busy}>
            {t("connector.whatsapp.add")}
          </Button>
        </>
      }
    >
      <Field
        label={t("connector.whatsapp.phoneLabel")}
        description={t("connector.whatsapp.phoneDescription")}
        error={form.invalid ? t("connector.whatsapp.phoneInvalid") : undefined}
        required
      >
        <Input
          type="tel"
          autocomplete="off"
          value={form.phone}
          onValueChange={(value) =>
            setForm((draft) => {
              draft.phone = value;
              draft.invalid = false;
            })
          }
        />
      </Field>
      <Field label={t("connector.whatsapp.contactName")} description={t("connector.whatsapp.contactNameDescription")}>
        <Input
          maxlength={MESSAGING_LIMITS.name}
          autocomplete="off"
          value={form.name}
          onValueChange={(value) =>
            setForm((draft) => {
              draft.name = value;
            })
          }
        />
      </Field>
    </WizardDialog>
  );
}

function GroupDialog(props: {
  workspaceId: string | null;
  allowed: readonly WhatsAppSender[];
  busy: boolean;
  loadGroups: (workspaceId: string) => Promise<readonly WhatsAppGroup[]>;
  onAdd: (workspaceId: string, sender: WhatsAppSender) => void;
  onClose: () => void;
}) {
  const { t, errorMessage } = useText();
  const [view, setView] = createStore<{
    status: "loading" | "ready" | "failed";
    groups: WhatsAppGroup[];
    error: string;
    query: string;
  }>({ status: "loading", groups: [], error: "", query: "" });
  let reads = 0;
  const load = (workspaceId: string) => {
    const read = ++reads;
    setView((draft) => {
      draft.status = "loading";
      draft.error = "";
    });
    void props.loadGroups(workspaceId).then(
      (groups) => {
        if (read !== reads) return;
        setView((draft) => {
          draft.status = "ready";
          draft.groups = groups.map((group) => ({ ...group }));
        });
      },
      (error: unknown) => {
        if (read !== reads) return;
        setView((draft) => {
          draft.status = "failed";
          draft.error = errorMessage(error, t("connector.whatsapp.groupsLoadFailed"));
        });
      },
    );
  };
  createEffect(
    () => props.workspaceId,
    (workspaceId) => {
      reads += 1;
      if (!workspaceId) return;
      setView((draft) => {
        draft.groups = [];
        draft.query = "";
      });
      load(workspaceId);
    },
  );
  const shown = () => {
    const query = view.query.trim().toLocaleLowerCase();
    return query ? view.groups.filter((group) => group.name.toLocaleLowerCase().includes(query)) : view.groups;
  };
  const added = (groupId: string) => props.allowed.some((sender) => sender.id === groupId);
  return (
    <WizardDialog
      open={props.workspaceId !== null}
      closeLabel={t("connector.whatsapp.close")}
      onClose={props.onClose}
      logo={<WhatsAppTile />}
      link="connected"
      title={t("connector.whatsapp.groupTitle")}
      description={t("connector.whatsapp.groupDescription")}
      footer={
        <Button type="button" size="sm" variant="ghost" onClick={props.onClose}>
          {t("common.cancel")}
        </Button>
      }
    >
      <Switch>
        <Match when={view.status === "loading"}>
          <div class="channel-waiting" aria-live="polite">
            <Spinner size="sm" />
            <Text variant="caption" tone="muted">
              {t("connector.whatsapp.groupsLoading")}
            </Text>
          </div>
        </Match>
        <Match when={view.status === "failed"}>
          <ReadFailedAlert
            message={view.error}
            onRetry={() => {
              const workspaceId = props.workspaceId;
              if (workspaceId) load(workspaceId);
            }}
          />
        </Match>
        <Match when={view.groups.length === 0}>
          <Text variant="body-sm" tone="muted" role="status">
            {t("connector.whatsapp.groupsEmpty")}
          </Text>
        </Match>
        <Match when={view.status === "ready"}>
          <Input
            type="search"
            aria-label={t("connector.whatsapp.groupSearch")}
            placeholder={t("connector.whatsapp.groupSearch")}
            value={view.query}
            onValueChange={(value) =>
              setView((draft) => {
                draft.query = value;
              })
            }
          />
          <Show
            when={shown().length > 0}
            fallback={
              <Text variant="body-sm" tone="muted" role="status">
                {t("connector.whatsapp.groupsNoMatch")}
              </Text>
            }
          >
            <ul class="whatsapp-groups" aria-label={t("connector.whatsapp.groupTitle")}>
              <For each={shown()}>
                {(group) => (
                  <li class="whatsapp-group-row">
                    <Text variant="body-sm" class="whatsapp-group-name">
                      {group.name}
                    </Text>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={props.busy || added(group.id)}
                      aria-label={t("connector.whatsapp.rowAction", {
                        action: added(group.id) ? t("connector.whatsapp.groupAdded") : t("connector.whatsapp.add"),
                        name: group.name,
                      })}
                      onClick={() => {
                        const workspaceId = props.workspaceId;
                        if (workspaceId) props.onAdd(workspaceId, { kind: "group", id: group.id, name: group.name });
                      }}
                    >
                      {added(group.id) ? t("connector.whatsapp.groupAdded") : t("connector.whatsapp.add")}
                    </Button>
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </Match>
      </Switch>
    </WizardDialog>
  );
}

type LinkStep = 0 | 1 | 2;

type LinkPhase = "choose" | "starting" | "waiting" | "failed" | "linked";

export function WhatsAppLinkDialog(props: {
  open: boolean;
  start: DialogStart;
  connections: readonly MessagingConnection[];
  agents: readonly { id: string }[];
  busy: boolean;
  models?: WhatsAppOrchestratorModels | undefined;
  link: WhatsAppLinkState;
  host?: boolean | undefined;
  onStartLink: (input: StartWhatsAppLinkInput) => void;
  onAddOrchestrator: (choice: WhatsAppOrchestratorChoice | null) => void;
  onClose: () => void;
}) {
  const { t } = useText();
  const [form, setForm] = createStore<{
    ownNumber: boolean;
    method: StartWhatsAppLinkInput["method"];
    phone: string;
    invalid: boolean;
    choosing: boolean;
  }>({ ownNumber: true, method: "qr", phone: "", invalid: false, choosing: true });
  const [choice, setChoice] = createSignal<WhatsAppOrchestratorChoice | null>(null);
  createEffect(
    () => props.open,
    (open) => {
      if (!open) return;
      const running = untrack(() => props.link.status) !== "idle";
      setForm((draft) => {
        draft.ownNumber = true;
        draft.method = "qr";
        draft.phone = "";
        draft.invalid = false;
        draft.choosing = !running;
      });
      setChoice(props.models?.initial ?? null);
    },
  );
  const phase = (): LinkPhase => {
    if (form.choosing) return "choose";
    switch (props.link.status) {
      case "waiting":
        return "waiting";
      case "failed":
        return "failed";
      case "linked":
        return "linked";
      case "idle":
        return props.busy ? "starting" : "choose";
    }
  };
  const current = () => {
    if (props.start === "agent") return props.connections[0] ?? null;
    const workspaceId = props.link.workspaceId;
    return phase() === "linked"
      ? (props.connections.find((connection) => connection.workspaceId === workspaceId) ?? null)
      : null;
  };
  const step = (): LinkStep => {
    if (props.start === "number" && phase() !== "linked") return 0;
    return whatsappOrchestrator(props.connections, props.agents) ? 2 : 1;
  };
  const name = () => {
    const connection = current();
    if (connection) return numberName(connection);
    const workspaceId = props.link.workspaceId;
    return workspaceId ? phoneNumber(workspaceId) : "";
  };
  const dialogLink = (): WizardLink => {
    if (step() === 2) return "connected";
    return phase() === "failed" ? "broken" : "connecting";
  };
  const copy = () => {
    switch (step()) {
      case 0:
        return {
          title: t("connector.whatsapp.connectTitle"),
          description: t(
            props.host ? "connector.whatsapp.connectDescriptionHost" : "connector.whatsapp.connectDescription",
          ),
        };
      case 1:
        return {
          title: t("connector.whatsapp.agentStepTitle"),
          description: t("connector.whatsapp.agentStepDescription", { number: name() }),
        };
      case 2:
        return {
          title: t("connector.whatsapp.doneTitle", { number: name() }),
          description: t("connector.whatsapp.note"),
        };
    }
  };
  const steps = () => [t("connector.whatsapp.stepNumber"), t("connector.whatsapp.stepAgent")];
  const submit = () => {
    const phoneNumber = form.method === "code" ? parseWhatsAppPhoneNumber(form.phone) : null;
    if (form.method === "code" && !phoneNumber) {
      setForm((draft) => {
        draft.invalid = true;
      });
      return;
    }
    setForm((draft) => {
      draft.choosing = false;
    });
    props.onStartLink({ method: form.method, phoneNumber, ownNumber: form.ownNumber });
  };
  return (
    <WizardDialog
      open={props.open}
      closeLabel={t("connector.whatsapp.close")}
      onClose={props.onClose}
      dismissible={phase() !== "waiting"}
      logo={<WhatsAppTile />}
      link={dialogLink()}
      title={copy().title}
      description={copy().description}
      stepper={<Stepper steps={steps()} current={step()} label={t("connector.whatsapp.connect")} />}
      onSubmit={() => {
        if (step() === 0 && phase() === "choose") submit();
      }}
      footer={
        <Switch>
          <Match when={step() === 0 && phase() === "choose"}>
            <Button type="submit" size="sm" loading={props.busy}>
              {form.method === "qr" ? t("connector.whatsapp.showQr") : t("connector.whatsapp.getCode")}
            </Button>
          </Match>
          <Match when={step() === 0 && phase() === "failed"}>
            <Button type="button" size="sm" variant="ghost" onClick={props.onClose}>
              {t("common.cancel")}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() =>
                setForm((draft) => {
                  draft.choosing = true;
                })
              }
            >
              {t("connector.whatsapp.tryAgain")}
            </Button>
          </Match>
          <Match when={step() === 0}>
            <Button type="button" size="sm" variant="ghost" onClick={props.onClose}>
              {t("common.cancel")}
            </Button>
          </Match>
          <Match when={step() === 1}>
            <Button type="button" size="sm" loading={props.busy} onClick={() => props.onAddOrchestrator(choice())}>
              {t("connector.whatsapp.addAgent")}
            </Button>
          </Match>
          <Match when={step() === 2}>
            <Button type="button" size="sm" onClick={props.onClose}>
              {t("connector.whatsapp.done")}
            </Button>
          </Match>
        </Switch>
      }
    >
      <Switch>
        <Match when={step() === 0 && phase() === "choose"}>
          <LinkChoice
            ownNumber={form.ownNumber}
            method={form.method}
            phone={form.phone}
            invalid={form.invalid}
            disabled={props.busy}
            onOwnNumber={(ownNumber) =>
              setForm((draft) => {
                draft.ownNumber = ownNumber;
              })
            }
            onMethod={(method) =>
              setForm((draft) => {
                draft.method = method;
              })
            }
            onPhone={(phone) =>
              setForm((draft) => {
                draft.phone = phone;
                draft.invalid = false;
              })
            }
          />
        </Match>
        <Match when={step() === 0 && phase() === "failed"}>
          <Alert tone="danger" role="alert">
            <AlertIcon>
              <OctagonX />
            </AlertIcon>
            <AlertContent>
              <AlertTitle>{t("connector.whatsapp.failedTitle")}</AlertTitle>
              <AlertDescription>{t(LINK_ERROR[props.link.error ?? "unavailable"])}</AlertDescription>
            </AlertContent>
          </Alert>
        </Match>
        <Match when={step() === 0 && phase() === "waiting" && props.link.qr}>
          {(qr) => (
            <div class="whatsapp-link-qr">
              <QrCode value={qr()} size={196} label={t("connector.whatsapp.qrLabel")} />
              <LinkSteps
                steps={[
                  "connector.whatsapp.connectStepOpen",
                  "connector.whatsapp.connectStepDevices",
                  "connector.whatsapp.connectStepScan",
                ]}
              />
              <LinkWaiting text={t("connector.whatsapp.connectWaiting")} />
            </div>
          )}
        </Match>
        <Match when={step() === 0 && phase() === "waiting" && props.link.code}>
          {(code) => (
            <>
              <div class="whatsapp-pairing-code">
                <output
                  class="whatsapp-pairing-digits"
                  aria-label={t("connector.whatsapp.codeLabel", { code: code().split("").join(" ") })}
                >
                  {groupedCode(code())}
                </output>
                <CopyButton
                  value={code()}
                  label={t("connector.whatsapp.copyCode")}
                  copiedLabel={t("common.copied")}
                  variant="outline"
                />
              </div>
              <LinkSteps
                steps={[
                  "connector.whatsapp.codeStepDevices",
                  "connector.whatsapp.codeStepPhone",
                  "connector.whatsapp.codeStepType",
                ]}
              />
              <LinkWaiting text={t("connector.whatsapp.codeWaiting")} />
            </>
          )}
        </Match>
        <Match when={step() === 0}>
          <LinkWaiting text={t("connector.whatsapp.starting")} />
        </Match>
        <Match when={step() === 1}>
          <ChannelOrchestratorStep
            text={WHATSAPP_TEXT}
            avatar={WHATSAPP_ORCHESTRATOR_AVATAR}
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

function LinkChoice(props: {
  ownNumber: boolean;
  method: StartWhatsAppLinkInput["method"];
  phone: string;
  invalid: boolean;
  disabled: boolean;
  onOwnNumber: (ownNumber: boolean) => void;
  onMethod: (method: StartWhatsAppLinkInput["method"]) => void;
  onPhone: (phone: string) => void;
}) {
  const { t } = useText();
  return (
    <>
      <RadioGroup.Root
        class="whatsapp-choice"
        aria-label={t("connector.whatsapp.kindLabel")}
        value={props.ownNumber ? "own" : "dedicated"}
        disabled={props.disabled}
        onChange={(value) => props.onOwnNumber(value === "own")}
      >
        <ChoiceCard
          value="own"
          label={t("connector.whatsapp.kindPersonal")}
          description={t("connector.whatsapp.kindPersonalDescription")}
        />
        <ChoiceCard
          value="dedicated"
          label={t("connector.whatsapp.kindDedicated")}
          description={t("connector.whatsapp.kindDedicatedDescription")}
        />
      </RadioGroup.Root>
      <RadioGroup.Root
        class="whatsapp-choice"
        data-layout="row"
        aria-label={t("connector.whatsapp.methodLabel")}
        value={props.method}
        disabled={props.disabled}
        onChange={(value) => props.onMethod(value === "code" ? "code" : "qr")}
      >
        <ChoiceCard value="qr" label={t("connector.whatsapp.methodQr")} />
        <ChoiceCard value="code" label={t("connector.whatsapp.methodCode")} />
      </RadioGroup.Root>
      <Show when={props.method === "code"}>
        <Field
          label={t("connector.whatsapp.phoneLabel")}
          description={t("connector.whatsapp.phoneDescription")}
          error={props.invalid ? t("connector.whatsapp.phoneInvalid") : undefined}
          required
        >
          <Input
            type="tel"
            autocomplete="tel"
            value={props.phone}
            disabled={props.disabled}
            onValueChange={props.onPhone}
          />
        </Field>
      </Show>
    </>
  );
}

function ChoiceCard(props: { value: string; label: string; description?: string }) {
  return (
    <RadioGroup.Item class="whatsapp-choice-option" value={props.value}>
      <RadioGroup.ItemInput />
      <RadioGroup.ItemControl class="whatsapp-choice-card">
        <span class="whatsapp-choice-dot" aria-hidden="true" />
        <span class="whatsapp-choice-text">
          <RadioGroup.ItemLabel class="whatsapp-choice-name">{props.label}</RadioGroup.ItemLabel>
          <Show when={props.description}>
            {(description) => (
              <RadioGroup.ItemDescription class="whatsapp-choice-hint">{description()}</RadioGroup.ItemDescription>
            )}
          </Show>
        </span>
      </RadioGroup.ItemControl>
    </RadioGroup.Item>
  );
}

function LinkSteps(props: { steps: readonly AppTextKey[] }) {
  const { t } = useText();
  return (
    <ol class="channel-checklist whatsapp-link-steps">
      <For each={props.steps}>
        {(step, index) => (
          <li>
            <span class="whatsapp-link-step-index" aria-hidden="true">
              {index() + 1}
            </span>
            {t(step)}
          </li>
        )}
      </For>
    </ol>
  );
}

function LinkWaiting(props: { text: JSX.Element }) {
  return (
    <div class="channel-waiting" aria-live="polite">
      <Spinner size="sm" />
      <Text variant="caption" tone="muted">
        {props.text}
      </Text>
    </div>
  );
}
