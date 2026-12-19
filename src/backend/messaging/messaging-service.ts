import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, rm } from "node:fs/promises";
import { basename, join } from "node:path";
import { DISCORD_ORCHESTRATOR_AVATAR } from "@openbot/contracts/discord-app";
import { ATTACHMENT_LIMITS, INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type {
  AddMessagingOrchestratorInput,
  AddTelegramOrchestratorInput,
  AgentApproval,
  AgentEvent,
  AgentSummary,
  ConnectTelegramChatInput,
  ConnectWhatsAppAgentInput,
  ConnectWhatsAppAgentResult,
  DiscordAccess,
  DiscordRoleList,
  MessagingConnection,
  MessagingConnectionState,
  MessagingConnectPage,
  MessagingCredentialState,
  MessagingOverview,
  MessagingPlatform,
  MessagingStatusInput,
  MessagingStatusKey,
  MessagingStatusSettings,
  MessagingStatusTexts,
  RespondToApprovalInput,
  SetDiscordAccessInput,
  SidebarLayoutSnapshot,
  SidebarSection,
  StartWhatsAppLinkInput,
  WhatsAppAgentOverview,
  WhatsAppFailureNotices,
  WhatsAppLinkState,
  WhatsAppOverview,
  WhatsAppSender,
} from "@openbot/contracts/ipc";
import {
  MESSAGING_CONNECTION_STATES,
  MESSAGING_LIMITS,
  MESSAGING_STATUS_LIMIT,
  WHATSAPP_AGENT_LIMIT,
} from "@openbot/contracts/ipc";
import { isDynamicRecord, isOneOf, isString } from "@openbot/contracts/runtime-values";
import type { DiscordEmbed } from "@openbot/contracts/signal-protocol/discord-api";
import { TELEGRAM_LINK_CODE_TTL_SECONDS } from "@openbot/contracts/signal-protocol/telegram-route";
import { SLACK_ORCHESTRATOR_AVATAR } from "@openbot/contracts/slack-app";
import { TELEGRAM_ORCHESTRATOR_AVATAR } from "@openbot/contracts/telegram-app";
import { WHATSAPP_ORCHESTRATOR_AVATAR } from "@openbot/contracts/whatsapp-app";
import { localizeSourceText, sourceText, sourceTranslateFor, type TranslatedLocale } from "@openbot/i18n/source";
import { createOpenBotLogger, redactPostText, redactText } from "@openbot/logging";
import { Deferred, Effect, Exit, Result, Schedule, Schema, Scope, Semaphore } from "effect";
import type { AgentLifecycleFailed } from "../agent-service";
import { causeHelpers } from "../effect-boundary";
import type { MessagingOrigin } from "../mailbox-store";
import type { SidebarLayoutStore } from "../sidebar-layout-store";
import { type DiscordAppPort, DiscordConnect, type DiscordConnectFailed } from "./discord/discord-connect";
import { discordOrchestratorMemories, discordOrchestratorProfile } from "./discord/discord-orchestrator";
import { matchesHistoryFilter } from "./messaging-history-store";
import { messagingIdempotencyKey } from "./messaging-idempotency";
import { mentionNames, withMentionNames } from "./messaging-mentions";
import { QUIET_ANSWER } from "./messaging-prompt";
import { MessagingStatusPosts, type PendingFinal, type StatusPost, type StopButton } from "./messaging-status-posts";
import type { MessagingConnectionRecord, MessagingLink } from "./messaging-store";
import {
  MESSAGING_NOT_RUNNING,
  type MessagingActivity,
  type MessagingAnswerFile,
  type MessagingDiscordSend,
  type MessagingHistory,
  type MessagingHistoryScope,
  type MessagingSlackSend,
  type MessagingStopReason,
  type MessagingTelegramSend,
  type MessagingThreads,
  TELEGRAM_LINKED_CHATS,
} from "./messaging-threads";
import {
  CANCEL_TEXT,
  type ConnectionIdentity,
  DiscordApiError,
  type HistoryFilter,
  type InboundAction,
  type InboundFile,
  type InboundMessage,
  type IngressAnswer,
  type IngressDelivery,
  type IngressFailure,
  type IngressState,
  type MessageBody,
  type MessageTarget,
  type MessagingAdapter,
  type MessagingAdapterError,
  MessagingConnectionError,
  type MessagingDriver,
  type MessagingIngress,
  type MessagingTransport,
  type PostChange,
  PostTagsRefused,
  type RecentMessages,
  type StatusReaction,
  TelegramCallError,
  WhatsAppAnswerPartlySent,
  WhatsAppFailureSend,
  WhatsAppPostNeedsConfirmation,
  WhatsAppPostUnconfirmed,
  WhatsAppRefusedError,
} from "./messaging-types";
import { type SlackAppPort, SlackConnect, type SlackConnectFailed } from "./slack/slack-connect";
import { slackOrchestratorMemories, slackOrchestratorProfile } from "./slack/slack-orchestrator";
import { slackPingedUsers } from "./slack/slack-render";
import { SlackApiError, SlackWebApi } from "./slack/slack-web-api";
import { type TelegramAppPort, telegramLinkUrl } from "./telegram/telegram-connect";
import { telegramOrchestratorMemories, telegramOrchestratorProfile } from "./telegram/telegram-orchestrator";
import { parseTelegramUpdate, telegramLink, telegramMigration, telegramRemoval } from "./telegram/telegram-updates";
import { WHATSAPP_HISTORY_KEEP_MS } from "./whatsapp/whatsapp-archive";
import { WhatsAppConnect } from "./whatsapp/whatsapp-connect";
import {
  pendingWhatsAppFailure,
  whatsAppFailureNotice,
  whatsAppFailurePost,
} from "./whatsapp/whatsapp-failure-notices";
import { whatsAppOrchestratorMemories, whatsAppOrchestratorProfile } from "./whatsapp/whatsapp-orchestrator";
import type { WhatsAppRuntime } from "./whatsapp/whatsapp-runtime";
import {
  WHATSAPP_AGENT_CREDENTIAL,
  type WhatsAppAgentRuntime,
  type WhatsAppAgentStatePatch,
  whatsAppAgentWorkspaceId,
} from "./whatsapp-agent/whatsapp-agent-driver";

const logger = createOpenBotLogger("messaging");

export interface MessagingCredentials {
  keys(): string[];
  status(connectionId: string): MessagingCredentialState;
  get(connectionId: string): Record<string, string> | null;
  set(connectionId: string, values: Record<string, string>): Effect.Effect<void, MessagingOperationFailed>;
  clear(connectionId: string): Effect.Effect<void, MessagingOperationFailed>;
  retain(connectionIds: ReadonlySet<string>): Effect.Effect<void, MessagingOperationFailed>;
}

export interface MessagingAgents {
  listAgents(): AgentSummary[];
  respondToApproval(input: RespondToApprovalInput): Effect.Effect<void, AgentLifecycleFailed>;
  approvalExecutionThreadId(requestId: string | number): string | undefined;
  onEvent(listener: (event: AgentEvent) => void): () => void;
  createAgentProfile(
    input: Pick<AddMessagingOrchestratorInput, "provider" | "model" | "reasoningEffort"> & {
      name: string;
      title: string;
      description: string;
      avatarSeed: string;
      avatarHue: AgentSummary["avatarHue"];
      startOnRunnableProvider: boolean;
    },
  ): Effect.Effect<AgentSummary, AgentLifecycleFailed>;
  createMemory(input: { agentId: string; text: string }): unknown;
  ensureDeletable(agentId: string): Effect.Effect<void, AgentLifecycleFailed>;
  deleteAgent(agentId: string): Effect.Effect<void, AgentLifecycleFailed>;
  sidebarChatIds(): ReadonlySet<string>;
}

export interface MessagingServiceOptions {
  locale?: () => TranslatedLocale;
  threads: MessagingThreads;
  agents: MessagingAgents;
  credentials: MessagingCredentials;
  drivers: readonly MessagingDriver[];
  downloadsRoot: string;
  ingress?: MessagingIngress;
  slackApp?: SlackAppPort;
  discordApp?: DiscordAppPort;
  slackOrigin?: string;
  telegramApp?: TelegramAppPort;
  whatsapp?: WhatsAppRuntime;
  whatsappAgent?: WhatsAppAgentRuntime;
  sidebar?: Pick<SidebarLayoutStore, "getSnapshot" | "mutate" | "removeAgent">;
  statusPath?: string;
}

interface LiveConnection {
  record: MessagingConnectionRecord;
  adapter: MessagingAdapter;
  transport: MessagingTransport | null;
  identity: ConnectionIdentity | null;
  state: MessagingConnectionState;
  reported: MessagingConnectionState;
  retryAt: string | null;
}

interface PendingApproval {
  requestId: string | number;
  connectionId: string;
  target: MessageTarget;
  messageId: string | null;
  allowedUserId: string | null;
  text: string;
  answered: boolean;
  accept: string;
  decline: string;
  posting: boolean;
}

const FATAL_STATES = new Set<MessagingConnectionState>(["invalid_token", "removed"]);
const APPROVAL_TEXT_LIMIT = 2_500;
const PROGRESS_TEXT_LIMIT = 1_000;
const LIVE_STATES = new Set<MessagingConnectionState>(["connecting", "connected", "reconnecting", "rate_limited"]);
const STARTING_STATES = new Set<MessagingConnectionState>(["connecting", "reconnecting", "rate_limited"]);
const RECENT_MESSAGES = 2_000;
const HISTORY_PRUNE_INTERVAL = "1 hour";
const QUEUED_TRANSPORT_WAIT_MS = 60_000;
const TELEGRAM_READY_TIMEOUT_MS = 15_000;
const IDENTIFY_RETRY_MS = 30_000;
const SETTLE_RETRY_MS = 60_000;
const FINAL_POST_ATTEMPTS = 5;
const RECEIVE_NAME_DEADLINE_MS = 5_000;
const RECEIVE_CONTEXT_DEADLINE_MS = 5_000;
const MENTION_MARKERS = /[\uE000-\uE001]/g;
const RESULT_REPORT = /^\s*[*_]*Status:?[*_]*:?\s*(?:done|partial|blocked)\b/i;

export class MessagingService {
  readonly #locale: () => TranslatedLocale;
  readonly #threads: MessagingThreads;
  readonly #agents: MessagingAgents;
  readonly #credentials: MessagingCredentials;
  readonly #drivers: ReadonlyMap<MessagingPlatform, MessagingDriver>;
  readonly #downloadsRoot: string;
  readonly #live = new Map<string, LiveConnection>();
  readonly #transportWaiters = new Map<string, Set<() => void>>();
  readonly #transportDeadlines = new Map<string, number>();
  readonly #status: MessagingStatusPosts;
  readonly #posts: Map<string, StatusPost>;
  readonly #targets = new Map<string, MessageTarget>();
  readonly #approvals = new Map<string, PendingApproval>();
  readonly #stops: Map<string, StopButton>;
  readonly #settleTimers = new Map<string, ReturnType<typeof setTimeout>>();
  readonly #finalFailures = new Map<string, number>();
  readonly #chains = new Map<string, Deferred.Deferred<void>>();
  readonly #recent = new Set<string>();
  readonly #orchestratorLock = Semaphore.makeUnsafe(1);
  readonly #unsubscribe: Array<() => void> = [];
  readonly #ingress: MessagingIngress | null;
  readonly #connect: SlackConnect | null;
  readonly #discordConnect: DiscordConnect | null;
  readonly #slackOrigin: string | undefined;
  readonly #telegramApp: TelegramAppPort | null;
  readonly #whatsapp: WhatsAppConnect | null;
  readonly #whatsappRuntime: WhatsAppRuntime | null;
  readonly #whatsappAgent: WhatsAppAgentRuntime | null;
  readonly #sidebar: Pick<SidebarLayoutStore, "getSnapshot" | "mutate" | "removeAgent"> | null;
  #started = false;
  #connectionsStarted = false;
  #telegramLinkLease: { release: () => void; timer: ReturnType<typeof setTimeout> } | null = null;
  #scope = Scope.makeUnsafe();

  constructor(options: MessagingServiceOptions) {
    this.#locale = options.locale ?? (() => "en");
    this.#threads = options.threads;
    this.#agents = options.agents;
    this.#credentials = options.credentials;
    this.#drivers = new Map(options.drivers.map((driver) => [driver.platform, driver]));
    this.#downloadsRoot = options.downloadsRoot;
    this.#ingress = options.ingress ?? null;
    this.#connect = options.ingress && options.slackApp ? new SlackConnect(options.slackApp) : null;
    this.#discordConnect = options.ingress && options.discordApp ? new DiscordConnect(options.discordApp) : null;
    this.#slackOrigin = options.slackOrigin;
    this.#telegramApp = options.ingress && options.telegramApp ? options.telegramApp : null;
    this.#whatsappRuntime = options.whatsapp ?? null;
    this.#whatsapp = options.whatsapp
      ? new WhatsAppConnect({
          runtime: options.whatsapp,
          locale: this.#locale,
          statusTexts: (id) => this.#status.texts(id),
          store: options.threads.store,
          history: options.threads.history,
          credentials: options.credentials,
          hooks: {
            prepare: (workspaceId, workspaceName) => this.#prepareWhatsApp(workspaceId, workspaceName),
            finish: (connectionId, values) => this.#finishWhatsApp(connectionId, values),
            dispatch: (operation) => this.#dispatch(operation),
          },
        })
      : null;
    this.#whatsappAgent = options.whatsappAgent ?? null;
    if (this.#whatsappAgent) this.#whatsappAgent.locale = this.#locale;
    this.#whatsappAgent?.setSave((workspaceId, patch) => this.#saveWhatsAppAgent(workspaceId, patch));
    this.#sidebar = options.sidebar ?? null;
    this.#status = new MessagingStatusPosts(options.statusPath ?? null);
    this.#posts = this.#status.posts;
    this.#stops = this.#status.stops;
  }

  readonly start = Effect.fn("MessagingService.start")(function* (
    this: MessagingService,
  ): Effect.fn.Return<void, MessagingOperationFailed> {
    if (this.#started) return;
    this.#started = true;
    this.#scope = Scope.makeUnsafe();
    yield* Effect.forkIn(
      Effect.sync(() => this.#pruneHistory()).pipe(Effect.repeat(Schedule.spaced(HISTORY_PRUNE_INTERVAL))),
      this.#scope,
      { startImmediately: true },
    );
    this.#status.load(new Set(this.#threads.store.connections().map((record) => record.connectionId)));
    this.#unsubscribe.push(
      this.#threads.onActivity((activity) => {
        this.#dispatch(this.#serial(activity.link.linkId, this.#activity(activity)));
      }),
      this.#agents.onEvent((event) => this.#agentEvent(event)),
    );
    const ingress = this.#ingress;
    if (ingress)
      this.#unsubscribe.push(
        ingress.onState((state) => {
          if (state === "online") this.#transportDeadlines.clear();
        }),
      );
    this.#threads.setContextSource((link, origin) => this.#promptContext(link, origin));
    this.#threads.setOwnerPostSource(
      (link) => this.#whatsapp?.postsAsOwner(link.connectionId, link.platformChannelId) === true,
    );
    this.#threads.setEveryMessageSource(
      (link) => this.#whatsapp?.everyMessageGroup(link.connectionId, link.platformChannelId) === true,
    );
    this.#threads.setHistorySource((link, scope, limit, filter) => this.#recentMessages(link, scope, limit, filter));
    this.#threads.setOutbound({
      keysUnreadable: (connectionId) => {
        const record = this.#threads.store.connection(connectionId);
        return record ? this.#summary(record).state === "secret_storage_unavailable" : false;
      },
      stopped: (connectionId) => this.#stopReason(connectionId),
      places: (connectionId) => this.#outboundPlaces(connectionId),
      history: (connectionId, placeId, limit, filter) => this.#outboundHistory(connectionId, placeId, limit, filter),
      post: (connectionId, target, markdown, files, embeds) =>
        this.#outboundPost(connectionId, target, markdown, files, embeds),
      discord: (connectionId, send) => this.#outboundDiscord(connectionId, send),
      telegram: (connectionId, send) => this.#outboundTelegram(connectionId, send),
      slack: (connectionId, send) => this.#outboundSlack(connectionId, send),
      changePost: (connectionId, placeId, change, askerIds) =>
        this.#outboundChangePost(connectionId, placeId, change, askerIds),
    });
    this.#ingress?.handle((workspaceId, delivery) => this.deliver(workspaceId, delivery));
    const records = this.#threads.store.connections();
    yield* this.#credentials.retain(new Set(records.map((record) => record.connectionId)));
    yield* Effect.forEach(
      records.filter((record) => record.enabled),
      (record) => this.#startConnection(record),
      { concurrency: "unbounded", discard: true },
    );
    this.#connectionsStarted = true;
    for (const [connectionId, waiters] of [...this.#transportWaiters]) {
      if (!this.#live.has(connectionId)) for (const ready of [...waiters]) ready();
    }
  }).bind(this);

  readonly stop = Effect.fn("MessagingService.stop")(function* (
    this: MessagingService,
  ): Effect.fn.Return<void, MessagingOperationFailed> {
    this.#started = false;
    this.#connectionsStarted = false;
    for (const unsubscribe of this.#unsubscribe.splice(0)) unsubscribe();
    for (const waiters of [...this.#transportWaiters.values()]) for (const ready of [...waiters]) ready();
    this.#threads.setContextSource(null);
    this.#threads.setOwnerPostSource(null);
    this.#threads.setEveryMessageSource(null);
    this.#threads.setHistorySource(null);
    this.#threads.setOutbound(null);
    this.#ingress?.handle(null);
    this.#endTelegramLinkLease();
    if (this.#whatsapp) yield* this.#whatsapp.cancelLink();
    for (const timer of this.#settleTimers.values()) clearTimeout(timer);
    this.#settleTimers.clear();
    yield* Effect.forEach(
      [...this.#live.values()],
      (live) => {
        const transport = live.transport;
        return transport ? transport.stop() : Effect.void;
      },
      { concurrency: "unbounded", discard: true },
    );
    this.#live.clear();
    this.#whatsappRuntime?.closeAll();
    yield* Scope.close(this.#scope, Exit.void);
  }, Effect.uninterruptible).bind(this);

  hasLiveConnection(): boolean {
    return [...this.#live.values()].some((live) => LIVE_STATES.has(live.state));
  }

  resume(): void {
    this.#ingress?.reconnect();
    for (const live of this.#live.values()) live.transport?.reconnect();
  }

  slackOverview(): MessagingOverview {
    return this.#overview("slack");
  }

  discordOverview(): MessagingOverview {
    return this.#overview("discord");
  }

  telegramOverview(): MessagingOverview {
    return this.#overview("telegram");
  }

  get #translate() {
    return sourceTranslateFor(this.#locale());
  }

  readonly statusMessages = Effect.fn("MessagingService.statusMessages")(function* (
    this: MessagingService,
    input: MessagingStatusInput,
  ) {
    const record = yield* messagingStep(() => this.#requireConnection(input.platform, input.workspaceId));
    const id = record.connectionId;
    if (input.texts) {
      const changes = input.texts;
      yield* this.#status
        .setTexts(id, (saved) => cleanStatusTexts({ ...saved, ...changes }))
        .pipe(Effect.mapError((error) => new MessagingOperationFailed({ cause: error.cause })));
    }
    const t = this.#translate;
    return {
      texts: cleanStatusTexts(this.#status.texts(id)),
      defaults: {
        working: t("status.messaging.working"),
        queued: t("status.messaging.queued"),
        busy: t("status.messaging.busy"),
        failed: t("status.messaging.failed"),
        stopped: t("status.messaging.stopped"),
        delegated: t("status.messaging.delegated"),
        noAnswer: t("status.messaging.noAnswer"),
      },
    } satisfies MessagingStatusSettings;
  }).bind(this);

  #statusText(id: string, key: MessagingStatusKey, fallback?: string) {
    const custom = this.#status.texts(id)?.[key];
    return custom ? redactPostText(custom) : (fallback ?? this.#translate(`status.messaging.${key}`));
  }

  whatsappOverview(): WhatsAppOverview {
    return { ...this.#overview("whatsapp"), accounts: this.#whatsapp?.accounts() ?? [] };
  }

  whatsappLinkState(): WhatsAppLinkState {
    return this.#whatsapp?.linkState() ?? { status: "idle", qr: null, code: null, workspaceId: null, error: null };
  }

  readonly startWhatsAppLink = Effect.fn("MessagingService.startWhatsAppLink")(function* (
    this: MessagingService,
    input: StartWhatsAppLinkInput,
  ) {
    const whatsapp = yield* messagingStep(() => this.#requireWhatsApp());
    return yield* whatsapp.startLink(input);
  }).bind(this);

  readonly cancelWhatsAppLink = Effect.fn("MessagingService.cancelWhatsAppLink")(function* (this: MessagingService) {
    if (this.#whatsapp) yield* this.#whatsapp.cancelLink();
  }).bind(this);

  readonly listWhatsAppGroups = Effect.fn("MessagingService.listWhatsAppGroups")(function* (
    this: MessagingService,
    workspaceId: string,
  ) {
    const whatsapp = yield* messagingStep(() => this.#requireWhatsApp());
    return yield* whatsapp.groups(workspaceId).pipe(toMessagingOperationFailed);
  }).bind(this);

  readonly addWhatsAppSender = Effect.fn("MessagingService.addWhatsAppSender")(function* (
    this: MessagingService,
    workspaceId: string,
    sender: WhatsAppSender,
  ) {
    const whatsapp = yield* messagingStep(() => this.#requireWhatsApp());
    yield* whatsapp.addSender(workspaceId, sender).pipe(toMessagingOperationFailed);
  }).bind(this);

  readonly removeWhatsAppSender = Effect.fn("MessagingService.removeWhatsAppSender")(function* (
    this: MessagingService,
    workspaceId: string,
    senderId: string,
  ) {
    const whatsapp = yield* messagingStep(() => this.#requireWhatsApp());
    yield* whatsapp.removeSender(workspaceId, senderId).pipe(toMessagingOperationFailed);
  }).bind(this);

  readonly setWhatsAppSenderReadOnly = Effect.fn("MessagingService.setWhatsAppSenderReadOnly")(function* (
    this: MessagingService,
    workspaceId: string,
    senderId: string,
    readOnly: boolean,
  ) {
    const whatsapp = yield* messagingStep(() => this.#requireWhatsApp());
    yield* whatsapp.setSenderReadOnly(workspaceId, senderId, readOnly).pipe(toMessagingOperationFailed);
  }).bind(this);

  readonly setWhatsAppGroupEveryMessage = Effect.fn("MessagingService.setWhatsAppGroupEveryMessage")(function* (
    this: MessagingService,
    workspaceId: string,
    groupId: string,
    everyMessage: boolean,
  ) {
    const whatsapp = yield* messagingStep(() => this.#requireWhatsApp());
    yield* whatsapp.setGroupEveryMessage(workspaceId, groupId, everyMessage).pipe(toMessagingOperationFailed);
  }).bind(this);

  readonly answerWhatsAppRequest = Effect.fn("MessagingService.answerWhatsAppRequest")(function* (
    this: MessagingService,
    workspaceId: string,
    code: string,
    approve: boolean,
  ) {
    const whatsapp = yield* messagingStep(() => this.#requireWhatsApp());
    yield* whatsapp.answerRequest(workspaceId, code, approve).pipe(toMessagingOperationFailed);
  }).bind(this);

  readonly setWhatsAppOwnNumber = Effect.fn("MessagingService.setWhatsAppOwnNumber")(function* (
    this: MessagingService,
    workspaceId: string,
    ownNumber: boolean,
  ) {
    const whatsapp = yield* messagingStep(() => this.#requireWhatsApp());
    yield* whatsapp.setOwnNumber(workspaceId, ownNumber).pipe(toMessagingOperationFailed);
  }).bind(this);

  readonly setWhatsAppStatusReactions = Effect.fn("MessagingService.setWhatsAppStatusReactions")(function* (
    this: MessagingService,
    workspaceId: string,
    statusReactions: boolean,
  ) {
    const whatsapp = yield* messagingStep(() => this.#requireWhatsApp());
    yield* whatsapp.setStatusReactions(workspaceId, statusReactions).pipe(toMessagingOperationFailed);
  }).bind(this);

  readonly setWhatsAppFailureNotices = Effect.fn("MessagingService.setWhatsAppFailureNotices")(function* (
    this: MessagingService,
    workspaceId: string,
    failureNotices: Partial<WhatsAppFailureNotices>,
  ) {
    const whatsapp = yield* messagingStep(() => this.#requireWhatsApp());
    yield* whatsapp.setFailureNotices(workspaceId, failureNotices).pipe(toMessagingOperationFailed);
  }).bind(this);

  readonly setWhatsAppWorkingMessage = Effect.fn("MessagingService.setWhatsAppWorkingMessage")(function* (
    this: MessagingService,
    workspaceId: string,
    workingMessage: boolean,
  ) {
    const whatsapp = yield* messagingStep(() => this.#requireWhatsApp());
    yield* whatsapp.setWorkingMessage(workspaceId, workingMessage).pipe(toMessagingOperationFailed);
  }).bind(this);

  readonly disconnectWhatsAppNumber = Effect.fn("MessagingService.disconnectWhatsAppNumber")(function* (
    this: MessagingService,
    workspaceId: string,
  ) {
    const whatsapp = yield* messagingStep(() => this.#requireWhatsApp());
    const runtime = this.#whatsappRuntime;
    const record = yield* messagingStep(() => this.#requireConnection("whatsapp", workspaceId));
    const orphan = yield* this.#orphanedOrchestrator(record);
    const storeId = this.#credentials.get(record.connectionId)?.storeId;
    const handle = storeId ? runtime?.get(storeId) : null;
    if (handle) yield* handle.session.logout();
    yield* this.#stopConnection(record.connectionId);
    if (storeId) runtime?.delete(storeId);
    yield* messagingStep(() => {
      this.#threads.history.forget(record.connectionId);
      runtime?.deleteFiles(record.connectionId);
    });
    yield* whatsapp.clearCredentials(record.connectionId);
    yield* messagingStep(() =>
      this.#threads.store.updateConnection(record.connectionId, { enabled: false, lastErrorCode: null }),
    );
    whatsapp.forget(workspaceId);
    for (const [key, connectionId] of this.#status.receivedReactions)
      if (connectionId === record.connectionId) this.#status.receivedReactions.delete(key);
    yield* this.#status.save();
    if (orphan) yield* this.#deleteOrchestrator(orphan);
  }, Effect.uninterruptible).bind(this);

  readonly #prepareWhatsApp = Effect.fn("MessagingService.prepareWhatsApp")(function* (
    this: MessagingService,
    workspaceId: string,
    workspaceName: string,
  ) {
    const record = yield* messagingStep(() =>
      this.#threads.store.ensureConnection("whatsapp", workspaceId, workspaceName),
    );
    yield* this.#stopConnection(record.connectionId);
    return record.connectionId;
  });

  readonly #finishWhatsApp = Effect.fn("MessagingService.finishWhatsApp")(function* (
    this: MessagingService,
    connectionId: string,
    values: Record<string, string>,
  ) {
    yield* this.#credentials.set(connectionId, values);
    const record = this.#threads.store.connection(connectionId);
    if (!record) return;
    this.#threads.store.updateConnection(connectionId, {
      enabled: true,
      lastErrorCode: null,
      orchestratorAgentId: this.#orchestrator(record) ?? this.#platformOrchestrator("whatsapp"),
    });
    const updated = this.#threads.store.connection(connectionId);
    if (updated) yield* this.#startConnection(updated);
  }, Effect.uninterruptible);

  #withoutStatusPost(connectionId: string, target: MessageTarget): boolean {
    if (this.#threads.store.connection(connectionId)?.platform === "whatsapp-agent") return true;
    return this.#whatsapp?.postsStatus(connectionId, target.platformChannelId) === false;
  }

  #withoutNotice(connectionId: string, target: MessageTarget): boolean {
    if (this.#threads.store.connection(connectionId)?.platform === "whatsapp-agent") return true;
    return this.#whatsapp?.postsNotices(connectionId, target.platformChannelId) === false;
  }

  whatsappAgentOverview(): WhatsAppAgentOverview {
    return this.#overview("whatsapp-agent");
  }

  readonly connectWhatsAppAgent = Effect.fn("MessagingService.connectWhatsAppAgent")(function* (
    this: MessagingService,
    input: ConnectWhatsAppAgentInput,
  ): Effect.fn.Return<ConnectWhatsAppAgentResult, MessagingOperationFailed> {
    const runtime = yield* messagingStep(() => this.#requireWhatsAppAgent());
    const agent = this.#agents.listAgents().find((candidate) => candidate.id === input.agentId);
    if (!agent) return yield* messagingFailure("error.messaging.whatsappAgentAgentMissing");
    const workspaceId = this.#whatsAppAgentTarget(input);
    const active = this.#overview("whatsapp-agent").connections.filter(
      (connection) => connection.workspaceId !== workspaceId,
    );
    if (active.length >= WHATSAPP_AGENT_LIMIT) return yield* messagingFailure("error.messaging.whatsappAgentLimit");
    const existing = this.#threads.store.connectionForWorkspace("whatsapp-agent", workspaceId);
    if (existing) yield* this.#stopConnection(existing.connectionId);
    const restartExisting = Effect.suspend(() => {
      const current = existing?.enabled ? this.#threads.store.connection(existing.connectionId) : null;
      return current ? this.#startConnection(current) : Effect.void;
    }).pipe(Effect.catch(() => Effect.void));
    return yield* this.#linkWhatsAppAgent(runtime, input, agent, workspaceId).pipe(
      Effect.onError(() => restartExisting),
    );
  }, Effect.uninterruptible).bind(this);

  readonly #linkWhatsAppAgent = Effect.fn("MessagingService.linkWhatsAppAgent")(function* (
    this: MessagingService,
    runtime: WhatsAppAgentRuntime,
    input: ConnectWhatsAppAgentInput,
    agent: { id: string; name: string },
    workspaceId: string,
  ): Effect.fn.Return<ConnectWhatsAppAgentResult, MessagingOperationFailed> {
    const probe = yield* Effect.result(runtime.api(input.token).updates(null, 0));
    if (Result.isFailure(probe))
      return yield* messagingFailure(
        probe.failure.cause instanceof MessagingConnectionError
          ? "error.messaging.whatsappAgentTokenRefused"
          : "error.messaging.whatsappAgentUnreachable",
      );
    const name = agent.name.trim().slice(0, MESSAGING_LIMITS.name) || "WhatsApp";
    const record = yield* messagingStep(() =>
      this.#threads.store.ensureConnection("whatsapp-agent", workspaceId, name),
    );
    const earlier = this.#credentials.get(record.connectionId);
    const sameKey = earlier?.[WHATSAPP_AGENT_CREDENTIAL] === input.token;
    const offset = probe.success?.nextOffset ?? (sameKey ? earlier?.whatsappAgentOffset : undefined);
    runtime.forget(workspaceId);
    yield* this.#credentials.set(record.connectionId, {
      [WHATSAPP_AGENT_CREDENTIAL]: input.token,
      whatsappAgentWorkspaceId: workspaceId,
      chatTitle: name,
      ...(offset !== undefined ? { whatsappAgentOffset: String(offset) } : {}),
      ...(earlier?.whatsappAgentOwnerId ? { whatsappAgentOwnerId: earlier.whatsappAgentOwnerId } : {}),
    });
    this.#threads.store.updateConnection(record.connectionId, {
      workspaceName: name,
      enabled: true,
      lastErrorCode: null,
      orchestratorAgentId: agent.id,
    });
    const updated = this.#threads.store.connection(record.connectionId);
    if (updated) yield* this.#startConnection(updated);
    return { workspaceId };
  });

  readonly disconnectWhatsAppAgent = Effect.fn("MessagingService.disconnectWhatsAppAgent")(function* (
    this: MessagingService,
    workspaceId: string,
  ) {
    const runtime = yield* messagingStep(() => this.#requireWhatsAppAgent());
    const record = yield* messagingStep(() => this.#requireConnection("whatsapp-agent", workspaceId));
    yield* this.#stopConnection(record.connectionId);
    yield* this.#credentials.clear(record.connectionId);
    yield* messagingStep(() =>
      this.#threads.store.updateConnection(record.connectionId, { enabled: false, lastErrorCode: null }),
    );
    runtime.forget(workspaceId);
  }, Effect.uninterruptible).bind(this);

  #saveWhatsAppAgent(workspaceId: string, patch: WhatsAppAgentStatePatch): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const record = this.#threads.store.connectionForWorkspace("whatsapp-agent", workspaceId);
      const values = record ? this.#credentials.get(record.connectionId) : null;
      if (!record || !values?.[WHATSAPP_AGENT_CREDENTIAL]) return;
      yield* this.#credentials.set(record.connectionId, {
        ...values,
        ...(patch.offset !== undefined ? { whatsappAgentOffset: String(patch.offset) } : {}),
        ...(patch.ownerId ? { whatsappAgentOwnerId: patch.ownerId } : {}),
      });
    }).pipe(Effect.catch(() => Effect.void));
  }

  #whatsAppAgentTarget(input: ConnectWhatsAppAgentInput): string {
    const records = this.#threads.store.connections().filter((record) => record.platform === "whatsapp-agent");
    const sameKey = records.find(
      (record) => this.#credentials.get(record.connectionId)?.[WHATSAPP_AGENT_CREDENTIAL] === input.token,
    );
    if (sameKey) return sameKey.workspaceId;
    const replaced = records.find((record) => record.workspaceId === input.replaceWorkspaceId);
    return replaced?.workspaceId ?? whatsAppAgentWorkspaceId(input.token);
  }

  #requireWhatsAppAgent(): WhatsAppAgentRuntime {
    if (!this.#whatsappAgent) throw new Error(sourceText("error.messaging.whatsappAgentUnsupported"));
    return this.#whatsappAgent;
  }

  #react(
    live: LiveConnection,
    target: MessageTarget,
    messageId: string,
    reaction: StatusReaction,
  ): Effect.Effect<boolean> {
    const { connectionId, platform } = live.record;
    if (platform === "whatsapp") {
      if (this.#whatsapp?.statusReactions(connectionId) === false) return Effect.succeed(false);
      if (this.#whatsapp?.everyMessageGroup(connectionId, target.platformChannelId)) return Effect.succeed(false);
    }
    return Effect.isSuccess(live.adapter.react(target, messageId, reaction, true));
  }

  #quietEnd(connectionId: string, target: MessageTarget): boolean {
    return this.#whatsapp?.postsAsOwner(connectionId, target.platformChannelId) === true;
  }

  #requireWhatsApp(): WhatsAppConnect {
    if (!this.#whatsapp) throw new Error(sourceText("error.messaging.whatsappUnsupported"));
    return this.#whatsapp;
  }

  #overview(platform: MessagingPlatform): MessagingOverview {
    return {
      connections: this.#threads.store
        .connections()
        .filter((record) => record.platform === platform && this.#credentials.status(record.connectionId) !== "missing")
        .map((record) => this.#summary(record)),
    };
  }

  readonly reconnect = Effect.fn("MessagingService.reconnect")(function* (
    this: MessagingService,
    platform: MessagingPlatform,
    workspaceId: string,
    opensPage: boolean,
  ): Effect.fn.Return<MessagingConnectPage | null, MessagingOperationFailed> {
    const record = yield* messagingStep(() => this.#requireLinked(platform, workspaceId));
    if (platform === "discord" && record.lastErrorCode === "invalid_token")
      return yield* this.connectDiscordGuild(opensPage);
    if (this.#live.get(record.connectionId)?.state === "not_linked") {
      if (platform === "slack") return yield* this.connectSlackWorkspace(opensPage);
      if (platform === "discord") return yield* this.connectDiscordGuild(opensPage);
      if (platform === "telegram")
        return yield* this.connectTelegramChat(workspaceId.startsWith("-") ? "group" : "direct", opensPage);
    }
    yield* this.#stopConnection(record.connectionId);
    this.#threads.store.updateConnection(record.connectionId, { enabled: true, lastErrorCode: null });
    const updated = this.#threads.store.connection(record.connectionId);
    if (updated) yield* this.#startConnection(updated);
    this.#ingress?.reconnect();
    return null;
  }, Effect.uninterruptible).bind(this);

  readonly setEnabled = Effect.fn("MessagingService.setEnabled")(function* (
    this: MessagingService,
    platform: MessagingPlatform,
    workspaceId: string,
    enabled: boolean,
  ): Effect.fn.Return<void, MessagingOperationFailed> {
    const record = yield* messagingStep(() => this.#requireLinked(platform, workspaceId));
    yield* this.#stopConnection(record.connectionId);
    this.#threads.store.updateConnection(record.connectionId, { enabled, lastErrorCode: null });
    const updated = this.#threads.store.connection(record.connectionId);
    if (enabled && updated) yield* this.#startConnection(updated);
  }, Effect.uninterruptible).bind(this);

  readonly addOrchestrator = Effect.fn("MessagingService.addOrchestrator")(function* (
    this: MessagingService,
    platform: MessagingPlatform,
    input: AddMessagingOrchestratorInput,
  ) {
    return yield* this.#orchestratorLock.withPermit(
      platform === "whatsapp"
        ? this.#addSharedOrchestrator(platform, input)
        : this.#addOwnOrchestrator(platform, input),
    );
  }, Effect.uninterruptible).bind(this);

  readonly #addOwnOrchestrator = Effect.fn("MessagingService.addOwnOrchestrator")(function* (
    this: MessagingService,
    platform: MessagingPlatform,
    input: AddMessagingOrchestratorInput,
  ) {
    const record = yield* messagingStep(() => this.#requireConnection(platform, input.workspaceId));
    const current = this.#orchestrator(record) ?? this.#platformOrchestrator(platform);
    if (current) {
      this.#shareOrchestrator(platform, current);
      return { agentId: current, sectionId: null };
    }
    const discord = platform === "discord";
    const agent = yield* this.#agents
      .createAgentProfile({
        ...(discord ? discordOrchestratorProfile() : slackOrchestratorProfile()),
        ...(discord ? DISCORD_ORCHESTRATOR_AVATAR : SLACK_ORCHESTRATOR_AVATAR),
        ...(input.provider ? { provider: input.provider } : {}),
        ...(input.model ? { model: input.model } : {}),
        ...(input.reasoningEffort ? { reasoningEffort: input.reasoningEffort } : {}),
        startOnRunnableProvider: true,
      })
      .pipe(toMessagingOperationFailed);
    const memories = discord ? discordOrchestratorMemories() : slackOrchestratorMemories();
    for (const text of memories) this.#agents.createMemory({ agentId: agent.id, text });
    this.#shareOrchestrator(platform, agent.id);
    const sectionId = yield* this.#placeInIntegrations(agent.id).pipe(
      Effect.catch((failure) => {
        this.#warn(failure.cause);
        return Effect.succeed(null);
      }),
    );
    return { agentId: agent.id, sectionId };
  });

  readonly #placeInIntegrations = Effect.fn("MessagingService.placeInIntegrations")(function* (
    this: MessagingService,
    agentId: string,
  ) {
    const sidebar = this.#sidebar;
    if (!sidebar) return null;
    const name = sourceText("status.messaging.integrationsSection");
    const agentIds = new Set(this.#agents.listAgents().map((agent) => agent.id));
    const existing = integrationsSection(sidebar.getSnapshot());
    const layout = yield* sidebar
      .mutate(
        existing ? { type: "assign", agentId, sectionId: existing.id } : { type: "create", name, agentId },
        agentIds,
      )
      .pipe(toMessagingOperationFailed);
    return layout.agentAssignments[agentId] ?? null;
  });

  readonly #orphanedOrchestrator = Effect.fn("MessagingService.orphanedOrchestrator")(function* (
    this: MessagingService,
    record: MessagingConnectionRecord,
  ) {
    const agentId = this.#orchestrator(record);
    if (!agentId) return null;
    const shared = this.#threads.store
      .connections()
      .some(
        (other) =>
          other.connectionId !== record.connectionId &&
          other.orchestratorAgentId === agentId &&
          this.#credentials.status(other.connectionId) !== "missing",
      );
    if (shared) return null;
    yield* this.#agents.ensureDeletable(agentId).pipe(toMessagingOperationFailed);
    return agentId;
  });

  readonly #deleteOrchestrator = Effect.fn("MessagingService.deleteOrchestrator")(function* (
    this: MessagingService,
    agentId: string,
  ) {
    yield* Effect.gen({ self: this }, function* () {
      yield* this.#agents.deleteAgent(agentId).pipe(toMessagingOperationFailed);
      const sidebar = this.#sidebar;
      if (!sidebar) return;
      const layout = yield* sidebar.removeAgent(agentId).pipe(toMessagingOperationFailed);
      const section = integrationsSection(layout);
      const chatIds = this.#agents.sidebarChatIds();
      if (
        section &&
        !Object.entries(layout.agentAssignments).some(([id, sectionId]) => sectionId === section.id && chatIds.has(id))
      )
        yield* sidebar.mutate({ type: "delete", sectionId: section.id }, chatIds).pipe(toMessagingOperationFailed);
    }).pipe(Effect.catch((failure) => Effect.sync(() => this.#warn(failure.cause))));
  });

  readonly connectSlackWorkspace = Effect.fn("MessagingService.connectSlackWorkspace")(function* (
    this: MessagingService,
    opensPage: boolean,
  ): Effect.fn.Return<MessagingConnectPage, MessagingOperationFailed> {
    const connect = yield* messagingStep(() => this.#requireConnect());
    return yield* connect.start(opensPage).pipe(toMessagingOperationFailed);
  }).bind(this);

  readonly completeSlackWorkspace = Effect.fn("MessagingService.completeSlackWorkspace")(function* (
    this: MessagingService,
    nonce: string,
    grant: string,
  ): Effect.fn.Return<boolean, MessagingOperationFailed> {
    const connect = yield* messagingStep(() => this.#requireConnect());
    const opened = yield* connect.complete(nonce, grant).pipe(toMessagingOperationFailed);
    if (!opened) return false;
    const record = this.#threads.store.ensureConnection("slack", opened.workspaceId, opened.workspaceName);
    yield* this.#stopConnection(record.connectionId);
    yield* this.#credentials.set(record.connectionId, {
      botToken: opened.botToken,
      botUserId: opened.botUserId,
      appId: opened.appId,
      workspaceId: opened.workspaceId,
    });
    this.#threads.store.updateConnection(record.connectionId, {
      enabled: true,
      workspaceName: opened.workspaceName,
      botUserId: opened.botUserId,
      appId: opened.appId,
      lastErrorCode: null,
      orchestratorAgentId: this.#orchestrator(record) ?? this.#platformOrchestrator("slack"),
    });
    this.#ingress?.reconnect();
    const updated = this.#threads.store.connection(record.connectionId);
    if (updated) yield* this.#startConnection(updated);
    return true;
  }, Effect.uninterruptible).bind(this);

  readonly disconnectSlackWorkspace = Effect.fn("MessagingService.disconnectSlackWorkspace")(function* (
    this: MessagingService,
    workspaceId: string,
  ) {
    const record = yield* messagingStep(() => this.#requireConnection("slack", workspaceId));
    const orphan = yield* this.#orphanedOrchestrator(record);
    yield* this.#stopConnection(record.connectionId);
    const botToken = this.#credentials.get(record.connectionId)?.botToken;
    if (botToken)
      yield* new SlackWebApi({ token: botToken, origin: this.#slackOrigin })
        .call("auth.revoke")
        .pipe(Effect.catch((failure) => Effect.sync(() => this.#warn(failure.cause))));
    yield* this.#credentials.clear(record.connectionId);
    yield* messagingStep(() =>
      this.#threads.store.updateConnection(record.connectionId, { enabled: false, lastErrorCode: null }),
    );
    if (this.#connect)
      yield* this.#connect
        .unlink(workspaceId)
        .pipe(Effect.catch((failure) => Effect.sync(() => this.#warn(failure.cause))));
    this.#ingress?.reconnect();
    if (orphan) yield* this.#deleteOrchestrator(orphan);
  }, Effect.uninterruptible).bind(this);

  readonly discordAccess = Effect.fn("MessagingService.discordAccess")(function* (
    this: MessagingService,
    guildId: string,
  ): Effect.fn.Return<DiscordAccess, MessagingOperationFailed> {
    const record = yield* messagingStep(() => this.#requireConnection("discord", guildId));
    return { allowedRoles: this.#threads.store.allowedRoles(record.connectionId) };
  }).bind(this);

  readonly listDiscordRoles = Effect.fn("MessagingService.listDiscordRoles")(function* (
    this: MessagingService,
    guildId: string,
  ): Effect.fn.Return<DiscordRoleList, MessagingOperationFailed> {
    const record = yield* messagingStep(() => this.#requireConnection("discord", guildId));
    const live = this.#live.get(record.connectionId);
    const roles = live?.identity ? live.adapter.roles?.() : undefined;
    if (!roles)
      return yield* new MessagingOperationFailed({
        cause: new Error(sourceText("error.messaging.discordRelayUnavailable")),
      });
    return {
      roles: (yield* roles.pipe(
        Effect.mapError((failure) => {
          const code = failure.cause instanceof DiscordApiError ? failure.cause.code : null;
          return new MessagingOperationFailed({
            cause: new Error(
              sourceText(
                code === "invalid_request"
                  ? "error.messaging.discordRolesUnsupported"
                  : "error.messaging.discordRelayUnavailable",
              ),
            ),
          });
        }),
      )).map((role) => ({ id: role.id, name: roleName(role.name) })),
    };
  }).bind(this);

  readonly setDiscordAccess = Effect.fn("MessagingService.setDiscordAccess")(function* (
    this: MessagingService,
    input: SetDiscordAccessInput,
  ): Effect.fn.Return<DiscordAccess, MessagingOperationFailed> {
    const record = yield* messagingStep(() => this.#requireConnection("discord", input.workspaceId));
    yield* messagingStep(() => this.#threads.store.replaceAllowedRoles(record.connectionId, input.allowedRoles));
    return { allowedRoles: this.#threads.store.allowedRoles(record.connectionId) };
  }).bind(this);

  readonly connectDiscordGuild = Effect.fn("MessagingService.connectDiscordGuild")(function* (
    this: MessagingService,
    opensPage: boolean,
  ): Effect.fn.Return<MessagingConnectPage, MessagingOperationFailed> {
    const connect = yield* messagingStep(() => this.#requireDiscordConnect());
    return yield* connect.start(opensPage).pipe(toMessagingOperationFailed);
  }).bind(this);

  readonly completeDiscordGuild = Effect.fn("MessagingService.completeDiscordGuild")(function* (
    this: MessagingService,
    nonce: string,
    grant: string,
  ): Effect.fn.Return<boolean, MessagingOperationFailed> {
    const connect = yield* messagingStep(() => this.#requireDiscordConnect());
    const opened = yield* connect.complete(nonce, grant).pipe(toMessagingOperationFailed);
    if (!opened) return false;
    const record = this.#threads.store.ensureConnection("discord", opened.guildId, opened.guildName);
    yield* this.#stopConnection(record.connectionId);
    yield* this.#credentials.set(record.connectionId, {
      guildId: opened.guildId,
      guildName: opened.guildName,
      appId: opened.appId,
    });
    this.#threads.store.updateConnection(record.connectionId, {
      enabled: true,
      workspaceName: opened.guildName,
      appId: opened.appId,
      lastErrorCode: null,
      orchestratorAgentId: this.#orchestrator(record) ?? this.#platformOrchestrator("discord"),
    });
    const updated = this.#threads.store.connection(record.connectionId);
    if (updated) yield* this.#startConnection(updated);
    this.#ingress?.reconnect();
    return true;
  }, Effect.uninterruptible).bind(this);

  readonly disconnectDiscordGuild = Effect.fn("MessagingService.disconnectDiscordGuild")(function* (
    this: MessagingService,
    guildId: string,
  ) {
    const record = yield* messagingStep(() => this.#requireConnection("discord", guildId));
    const orphan = yield* this.#orphanedOrchestrator(record);
    if (this.#discordConnect) yield* this.#discordConnect.unlink(guildId).pipe(toMessagingOperationFailed);
    yield* this.#stopConnection(record.connectionId);
    yield* this.#credentials.clear(record.connectionId);
    yield* messagingStep(() =>
      this.#threads.store.updateConnection(record.connectionId, { enabled: false, lastErrorCode: null }),
    );
    this.#ingress?.reconnect();
    if (orphan) yield* this.#deleteOrchestrator(orphan);
  }, Effect.uninterruptible).bind(this);

  readonly deliver = Effect.fn("MessagingService.deliver")(function* (
    this: MessagingService,
    workspaceId: string,
    delivery: IngressDelivery,
  ): Effect.fn.Return<IngressAnswer> {
    if (delivery.platform === "telegram") {
      yield* this.#deliverTelegram(workspaceId, delivery).pipe(
        Effect.catch((failure) => Effect.sync(() => this.#warn(failure.cause))),
      );
      return { status: 200 };
    }
    const record = this.#threads.store.connectionForWorkspace(delivery.platform, workspaceId);
    if (!record) return { status: 404 };
    if (!record.enabled) return { status: 200 };
    const transport = yield* this.#transportFor(record, delivery.queued === true);
    if (!transport?.deliver) return { status: 503 };
    return yield* transport.deliver(delivery);
  }).bind(this);

  readonly addTelegramOrchestrator = Effect.fn("MessagingService.addTelegramOrchestrator")(function* (
    this: MessagingService,
    input: AddTelegramOrchestratorInput,
  ) {
    return yield* this.#orchestratorLock.withPermit(this.#addSharedOrchestrator("telegram", input));
  }, Effect.uninterruptible).bind(this);

  readonly addWhatsAppOrchestrator = Effect.fn("MessagingService.addWhatsAppOrchestrator")(function* (
    this: MessagingService,
    input: AddTelegramOrchestratorInput,
  ) {
    return yield* this.#orchestratorLock.withPermit(this.#addSharedOrchestrator("whatsapp", input));
  }, Effect.uninterruptible).bind(this);

  readonly #addSharedOrchestrator = Effect.fn("MessagingService.addSharedOrchestrator")(function* (
    this: MessagingService,
    platform: "telegram" | "whatsapp",
    input: AddTelegramOrchestratorInput,
  ) {
    const records = this.#threads.store.connections().filter((record) => record.platform === platform);
    if (!records.length)
      return yield* new MessagingOperationFailed({
        cause: new Error(
          sourceText(
            platform === "telegram" ? "error.messaging.telegramNotConnected" : "error.messaging.whatsappNotConnected",
          ),
        ),
      });
    const current = this.#platformOrchestrator(platform);
    if (current) {
      this.#assignSharedOrchestrator(platform, current);
      return { agentId: current, sectionId: null };
    }
    const telegram = platform === "telegram";
    const agent = yield* this.#agents
      .createAgentProfile({
        ...(telegram ? telegramOrchestratorProfile() : whatsAppOrchestratorProfile()),
        ...(telegram ? TELEGRAM_ORCHESTRATOR_AVATAR : WHATSAPP_ORCHESTRATOR_AVATAR),
        ...(input.provider ? { provider: input.provider } : {}),
        ...(input.model ? { model: input.model } : {}),
        ...(input.reasoningEffort ? { reasoningEffort: input.reasoningEffort } : {}),
        startOnRunnableProvider: true,
      })
      .pipe(toMessagingOperationFailed);
    const memories = telegram ? telegramOrchestratorMemories() : whatsAppOrchestratorMemories();
    for (const text of memories) this.#agents.createMemory({ agentId: agent.id, text });
    this.#assignSharedOrchestrator(platform, agent.id);
    const sectionId = yield* this.#placeInIntegrations(agent.id).pipe(
      Effect.catch((failure) => {
        this.#warn(failure.cause);
        return Effect.succeed(null);
      }),
    );
    return { agentId: agent.id, sectionId };
  });

  readonly connectTelegramChat = Effect.fn("MessagingService.connectTelegramChat")(function* (
    this: MessagingService,
    place: ConnectTelegramChatInput["place"],
    opensPage: boolean,
  ): Effect.fn.Return<MessagingConnectPage, MessagingOperationFailed> {
    const { app, ingress } = yield* messagingStep(() => this.#requireTelegram());
    this.#endTelegramLinkLease();
    const release = ingress.acquire("telegram");
    const timer = setTimeout(() => this.#endTelegramLinkLease(), TELEGRAM_LINK_CODE_TTL_SECONDS * 1_000);
    timer.unref?.();
    this.#telegramLinkLease = { release, timer };
    const link = yield* Effect.all([this.#telegramReady(ingress), app.createLink()], { concurrency: "unbounded" }).pipe(
      Effect.map(([, created]) => created),
      Effect.onError(() => Effect.sync(() => this.#endTelegramLinkLease())),
    );
    const url = telegramLinkUrl(link.botUsername, link.code, place);
    if (opensPage) yield* messagingIo(() => app.openExternal(url));
    return { url, nonce: null };
  }).bind(this);

  #transportFor(
    record: { connectionId: string; enabled: boolean },
    queued: boolean,
  ): Effect.Effect<LiveConnection["transport"] | undefined> {
    const current = () => (record.enabled ? this.#live.get(record.connectionId)?.transport : undefined);
    const live = this.#live.get(record.connectionId);
    const starting = live ? STARTING_STATES.has(live.state) : !this.#connectionsStarted;
    if (current()?.deliver || !queued || !record.enabled || !starting) return Effect.sync(current);
    const deadline = this.#transportDeadlines.get(record.connectionId) ?? Date.now() + QUEUED_TRANSPORT_WAIT_MS;
    this.#transportDeadlines.set(record.connectionId, deadline);
    return Effect.callback<void>((resume) => {
      const waiters = this.#transportWaiters.get(record.connectionId) ?? new Set<() => void>();
      const ready = () => resume(Effect.void);
      waiters.add(ready);
      this.#transportWaiters.set(record.connectionId, waiters);
      return Effect.sync(() => {
        waiters.delete(ready);
        if (waiters.size === 0) this.#transportWaiters.delete(record.connectionId);
      });
    }).pipe(
      Effect.timeoutOrElse({ duration: Math.max(0, deadline - Date.now()), orElse: () => Effect.void }),
      Effect.map(current),
    );
  }

  #telegramReady(ingress: MessagingIngress): Effect.Effect<void, MessagingOperationFailed> {
    return Effect.callback<void, MessagingOperationFailed>((resume) => {
      const settled = (state: IngressState) => {
        if (ingress.telegram.available()) resume(Effect.void);
        else if (state === "online") resume(Effect.fail(telegramNotReady(state, null)));
        else return false;
        return true;
      };
      if (settled(ingress.state())) return;
      const stop = ingress.onState((state) => {
        if (settled(state)) stop();
      });
      return Effect.sync(stop);
    }).pipe(
      Effect.timeoutOrElse({
        duration: TELEGRAM_READY_TIMEOUT_MS,
        orElse: () =>
          Effect.suspend(() =>
            ingress.telegram.available()
              ? Effect.void
              : Effect.fail(telegramNotReady(ingress.state(), ingress.failure?.() ?? null)),
          ),
      }),
    );
  }

  #endTelegramLinkLease(): void {
    const lease = this.#telegramLinkLease;
    this.#telegramLinkLease = null;
    if (!lease) return;
    clearTimeout(lease.timer);
    lease.release();
  }

  readonly disconnectTelegramChat = Effect.fn("MessagingService.disconnectTelegramChat")(function* (
    this: MessagingService,
    chatId: string,
  ) {
    const { app, ingress } = yield* messagingStep(() => this.#requireTelegram());
    const record = yield* messagingStep(() => this.#requireConnection("telegram", chatId));
    const orphan = yield* this.#orphanedOrchestrator(record);
    const botId = this.#credentials.get(record.connectionId)?.botId;
    yield* Effect.acquireUseRelease(
      Effect.sync(() => ingress.acquire("telegram")),
      () =>
        Effect.gen({ self: this }, function* () {
          yield* this.#stopConnection(record.connectionId);
          if (botId && record.lastErrorCode !== "removed")
            yield* ingress.telegram
              .call(botId, "leaveChat", { chat_id: Number(chatId) })
              .pipe(Effect.catch((failure) => Effect.sync(() => this.#warn(failure.cause))));
        }),
      (release) => Effect.sync(release),
    );
    yield* messagingStep(() => this.#threads.history.forget(record.connectionId));
    yield* this.#credentials.clear(record.connectionId);
    yield* messagingStep(() =>
      this.#threads.store.updateConnection(record.connectionId, { enabled: false, lastErrorCode: null }),
    );
    yield* app.unlink(chatId).pipe(Effect.catch((failure) => Effect.sync(() => this.#warn(failure.cause))));
    if (orphan) yield* this.#deleteOrchestrator(orphan);
  }, Effect.uninterruptible).bind(this);

  readonly #deliverTelegram = Effect.fn("MessagingService.deliverTelegram")(function* (
    this: MessagingService,
    chatId: string,
    delivery: Extract<IngressDelivery, { platform: "telegram" }>,
  ): Effect.fn.Return<void, MessagingOperationFailed> {
    const { botId } = delivery;
    const update = parseTelegramUpdate(delivery.body);
    if (!update) return;
    const link = delivery.linked ? telegramLink(update) : null;
    if (link) return yield* this.#linkTelegramChat(botId, chatId, link.title);
    const record = this.#threads.store.connectionForWorkspace("telegram", chatId);
    if (!record || (record.appId && record.appId !== botId)) return;
    const transport = yield* this.#transportFor(record, delivery.queued === true);
    if (transport?.deliver) {
      yield* transport.deliver(delivery);
      return;
    }
    if (
      record.lastErrorCode === "removed" ||
      this.#credentials.status(record.connectionId) === "missing" ||
      !telegramRemoval(update, botId, chatId)
    )
      return;
    const migratedTo = telegramMigration(update, chatId);
    if (migratedTo) yield* this.#rememberTelegramMove(record.connectionId, migratedTo);
    yield* this.#stopConnection(record.connectionId);
    this.#threads.store.updateConnection(record.connectionId, { enabled: true, lastErrorCode: "removed" });
    if (this.#telegramApp)
      yield* this.#telegramApp
        .unlink(chatId)
        .pipe(Effect.catch((failure) => Effect.sync(() => this.#warn(failure.cause))));
  });

  readonly #linkTelegramChat = Effect.fn("MessagingService.linkTelegramChat")(function* (
    this: MessagingService,
    botId: string,
    chatId: string,
    title: string,
  ) {
    const { ingress } = yield* messagingStep(() => this.#requireTelegram());
    const record = yield* messagingStep(() => this.#threads.store.ensureConnection("telegram", chatId, title));
    yield* this.#stopConnection(record.connectionId);
    const me = yield* ingress.telegram.call(botId, "getMe", {}).pipe(Effect.catch(() => Effect.succeed({})));
    const botUsername = "username" in me && me.username ? me.username : "";
    yield* this.#credentials.set(record.connectionId, {
      botId,
      chatId,
      chatTitle: title,
      ...(botUsername ? { botUsername } : {}),
    });
    this.#threads.store.updateConnection(record.connectionId, {
      enabled: true,
      workspaceName: title,
      botUserId: botId,
      appId: botId,
      lastErrorCode: null,
      orchestratorAgentId: this.#orchestrator(record) ?? this.#platformOrchestrator("telegram"),
    });
    const updated = this.#threads.store.connection(record.connectionId);
    if (updated) yield* this.#startConnection(updated);
    this.#endTelegramLinkLease();
    const live = this.#live.get(record.connectionId);
    if (live)
      yield* live.adapter
        .post(
          { platformChannelId: chatId, replyThreadId: null },
          {
            text: this.#translate("status.messaging.telegramLinked", {
              bot: botUsername ? `@${botUsername}` : "OpenBot",
            }),
          },
        )
        .pipe(Effect.catch((failure) => Effect.sync(() => this.#warn(failure.cause))));
  }, Effect.uninterruptible);

  #platformOrchestrator(platform: MessagingPlatform): string | null {
    const agents = new Set(this.#agents.listAgents().map((agent) => agent.id));
    for (const record of this.#threads.store.connections())
      if (record.platform === platform && record.orchestratorAgentId && agents.has(record.orchestratorAgentId))
        return record.orchestratorAgentId;
    return null;
  }

  #shareOrchestrator(platform: MessagingPlatform, agentId: string): void {
    for (const record of this.#threads.store.connections())
      if (record.platform === platform && !this.#orchestrator(record))
        this.#threads.store.updateConnection(record.connectionId, { orchestratorAgentId: agentId });
  }

  #assignSharedOrchestrator(platform: "telegram" | "whatsapp", agentId: string): void {
    for (const record of this.#threads.store.connections())
      if (record.platform === platform && record.orchestratorAgentId !== agentId)
        this.#threads.store.updateConnection(record.connectionId, { orchestratorAgentId: agentId });
  }

  readonly #startConnection = Effect.fn("MessagingService.startConnection")(function* (
    this: MessagingService,
    record: MessagingConnectionRecord,
  ) {
    const credentials = this.#credentials.get(record.connectionId);
    const driver = this.#drivers.get(record.platform);
    if (!driver || !credentials?.[driver.requiredCredential]) return;
    if (record.lastErrorCode === "removed") return;
    const live: LiveConnection = {
      record,
      adapter: driver.createAdapter(credentials, {
        connectionId: record.connectionId,
        rateLimited: (retryAt) => {
          live.retryAt = retryAt;
          this.#dispatch(this.#setState(live, "rate_limited"));
          const end = setTimeout(
            () => {
              if (this.#live.get(record.connectionId) !== live || live.retryAt !== retryAt) return;
              live.retryAt = null;
              if (live.state === "rate_limited") this.#dispatch(this.#setState(live, live.reported));
            },
            Math.max(0, Date.parse(retryAt) - Date.now()),
          );
          end.unref?.();
        },
      }),
      transport: null,
      identity: null,
      state: "connecting",
      reported: "connecting",
      retryAt: null,
    };
    this.#live.set(record.connectionId, live);
    const identified = yield* Effect.result(live.adapter.identify().pipe(toMessagingOperationFailed));
    if (Result.isFailure(identified)) {
      const error = identified.failure.cause;
      if (this.#live.get(record.connectionId) !== live) return;
      if (error instanceof MessagingConnectionError) return yield* this.#setState(live, error.state);
      const retry = setTimeout(() => {
        if (this.#live.get(record.connectionId) === live) this.#dispatch(this.#restart(record.connectionId));
      }, IDENTIFY_RETRY_MS);
      retry.unref?.();
      live.transport = {
        start: () => undefined,
        reconnect: () => this.#dispatch(this.#restart(record.connectionId)),
        stop: () => Effect.sync(() => clearTimeout(retry)),
      };
      return yield* this.#setState(live, "reconnecting");
    }
    live.identity = identified.success;
    if (this.#live.get(record.connectionId) !== live) return;
    const identity = live.identity;
    this.#threads.store.updateConnection(record.connectionId, {
      workspaceName: identity.workspaceName,
      botUserId: identity.botUserId,
      appId: identity.appId,
    });
    live.record = this.#threads.store.connection(record.connectionId) ?? record;
    const transport = driver.createTransport(credentials, identity);
    live.transport = transport;
    transport.start({
      state: (state, detail) => {
        live.reported = state;
        if (state === "connected") live.retryAt = null;
        const migratedTo = detail?.migratedTo;
        this.#dispatch(
          migratedTo
            ? this.#rememberTelegramMove(record.connectionId, migratedTo).pipe(
                Effect.andThen(this.#setState(live, state)),
              )
            : this.#setState(live, state),
        );
      },
      message: (message) => this.#dispatch(this.#receive(live, message)),
      action: (action) => this.#dispatch(this.#action(live, action)),
      renamed: (workspaceName) => this.#dispatch(this.#renamed(live, workspaceName)),
      placeCreated: (platformChannelId) => {
        const join = live.adapter.joinPlace?.(platformChannelId);
        if (join) this.#dispatch(join.pipe(toMessagingOperationFailed));
      },
    });
    this.#transportDeadlines.delete(record.connectionId);
    for (const ready of [...(this.#transportWaiters.get(record.connectionId) ?? [])]) ready();
    const join = live.adapter.joinPublicPlaces?.();
    if (join)
      yield* Effect.forkIn(
        join.pipe(Effect.catch((error) => Effect.sync(() => this.#warn(error.cause)))),
        this.#scope,
        { startImmediately: true },
      );
  });

  readonly #renamed = Effect.fn("MessagingService.renamed")(function* (
    this: MessagingService,
    live: LiveConnection,
    workspaceName: string,
  ) {
    const name = workspaceName.slice(0, 256);
    this.#threads.store.updateConnection(live.record.connectionId, { workspaceName: name });
    const values = this.#credentials.get(live.record.connectionId);
    if (values?.chatTitle !== undefined)
      yield* this.#credentials.set(live.record.connectionId, { ...values, chatTitle: name });
  });

  readonly #restart = Effect.fn("MessagingService.restart")(function* (
    this: MessagingService,
    connectionId: string,
  ): Effect.fn.Return<void, MessagingOperationFailed> {
    yield* this.#stopConnection(connectionId);
    const record = this.#threads.store.connection(connectionId);
    if (record?.enabled) yield* this.#startConnection(record);
  });

  readonly #stopConnection = Effect.fn("MessagingService.stopConnection")(function* (
    this: MessagingService,
    connectionId: string,
  ): Effect.fn.Return<void, MessagingOperationFailed> {
    const live = this.#live.get(connectionId);
    this.#live.delete(connectionId);
    const transport = live?.transport;
    if (transport) yield* transport.stop();
  });

  readonly #setState = Effect.fn("MessagingService.setState")(function* (
    this: MessagingService,
    live: LiveConnection,
    state: MessagingConnectionState,
  ) {
    const wasConnected = live.state === "connected";
    live.state = state;
    if (state === "connected" && !wasConnected && this.#live.get(live.record.connectionId) === live)
      this.#dispatch(this.#settleStatusPosts(live));
    if (FATAL_STATES.has(state)) {
      this.#threads.store.updateConnection(live.record.connectionId, { lastErrorCode: state });
      logger.warn("A messaging connection stopped.", { platform: live.record.platform, state });
      const unlink:
        | Effect.Effect<void, DiscordConnectFailed | SlackConnectFailed | MessagingOperationFailed>
        | undefined =
        live.record.platform === "whatsapp" || live.record.platform === "whatsapp-agent"
          ? undefined
          : live.record.platform === "telegram"
            ? this.#telegramApp?.unlink(live.record.workspaceId)
            : live.record.platform === "discord"
              ? this.#discordConnect?.unlink(live.record.workspaceId)
              : this.#connect?.unlink(live.record.workspaceId);
      if (unlink) yield* unlink.pipe(Effect.catch((error) => Effect.sync(() => this.#warn(error.cause))));
      if (state === "removed" && this.#live.get(live.record.connectionId) === live)
        yield* this.#stopConnection(live.record.connectionId);
    }
  });

  readonly #rememberTelegramMove = Effect.fn("MessagingService.rememberTelegramMove")(function* (
    this: MessagingService,
    connectionId: string,
    migratedTo: string,
  ) {
    const values = this.#credentials.get(connectionId);
    if (values)
      yield* this.#credentials
        .set(connectionId, { ...values, migratedTo })
        .pipe(Effect.catch((failure) => Effect.sync(() => this.#warn(failure.cause))));
  });

  #stopReason(connectionId: string): MessagingStopReason | null {
    const record = this.#threads.store.connection(connectionId);
    if (!record?.enabled) return null;
    const state = this.#summary(record).state;
    if (state === "invalid_token") return { kind: "access" };
    if (this.#live.get(connectionId)?.identity) return null;
    if (this.#credentials.status(connectionId) !== "saved" || state === "secret_storage_unavailable")
      return { kind: "keys" };
    if (state !== "removed") return null;
    const migratedTo = this.#credentials.get(connectionId)?.migratedTo;
    if (!migratedTo) return { kind: "removed" };
    const relinked = this.#threads.store.connectionForWorkspace("telegram", migratedTo);
    return { kind: "moved", relinkedAs: relinked?.enabled ? relinked.connectionId : null };
  }

  #summary(record: MessagingConnectionRecord): MessagingConnection {
    const live = this.#live.get(record.connectionId);
    const credentials = this.#credentials.status(record.connectionId);
    const values = credentials === "saved" ? this.#credentials.get(record.connectionId) : null;
    const stored = isOneOf(MESSAGING_CONNECTION_STATES, record.lastErrorCode) ? record.lastErrorCode : null;
    const required = this.#drivers.get(record.platform)?.requiredCredential;
    const state: MessagingConnectionState = !record.enabled
      ? "paused"
      : credentials === "unreadable" || (values && required && !values[required])
        ? "secret_storage_unavailable"
        : (live?.state ?? stored ?? "connecting");
    return {
      workspaceId: record.workspaceId,
      platform: record.platform,
      enabled: record.enabled,
      state,
      workspaceName: record.workspaceName,
      botUserId: record.botUserId,
      missingScopes: live?.identity?.missingScopes ?? [],
      retryAt: state === "rate_limited" ? (live?.retryAt ?? null) : null,
      credentials,
      orchestratorAgentId: record.orchestratorAgentId,
    };
  }

  readonly #receive = Effect.fn("MessagingService.receive")(function* (
    this: MessagingService,
    live: LiveConnection,
    message: InboundMessage,
  ) {
    if (!live.identity) return;
    if (!this.#authorAllowed(live.record.connectionId, message)) return;
    const store = this.#threads.store;
    const existing = store.linkByKey(live.record.connectionId, message.platformChannelId, message.threadKey);
    const pings =
      (live.record.platform === "slack" && !message.isDirect && (message.requiresLink || !existing)) ||
      (live.record.platform === "whatsapp" &&
        message.isDirect &&
        !existing &&
        message.authorId !== live.identity.botUserId)
        ? store.pings(live.record.connectionId, message.platformChannelId, message.threadKey)
        : [];
    const ping = pings.find((candidate) => candidate.userId === message.authorId) ?? null;
    const poster =
      live.record.platform === "whatsapp" &&
      ping &&
      this.#agents.listAgents().some((agent) => agent.id === ping.agentId)
        ? ping.agentId
        : null;
    if (message.requiresLink && (pings.length ? !ping : !existing)) return;
    const dedupKey = `${live.record.connectionId}:${message.dedupKey}`;
    if (this.#recent.has(dedupKey)) return;
    this.#recent.add(dedupKey);
    if (this.#recent.size > RECENT_MESSAGES) {
      const oldest = this.#recent.values().next().value;
      if (oldest !== undefined) this.#recent.delete(oldest);
    }
    const chatter =
      !message.mentioned &&
      this.#whatsapp?.everyMessageGroup(live.record.connectionId, message.platformChannelId) === true;
    if (existing && !chatter && CANCEL_TEXT.test(message.text) && message.files.length === 0) {
      if (yield* this.#threads.stop(existing.linkId, message.authorId).pipe(toMessagingOperationFailed)) {
        yield* this.#react(live, message.target, message.platformMessageId, "stopped");
        return;
      }
    }
    const { adapter } = live;
    const [authorName, mentioned, place, earlier] = yield* Effect.all(
      [
        adapter.authorName(message.authorId).pipe(
          toMessagingOperationFailed,
          Effect.timeoutOrElse({
            duration: RECEIVE_NAME_DEADLINE_MS,
            orElse: () => Effect.succeed(message.authorId),
          }),
        ),
        mentionNames([...message.mentionedUserIds, ...(message.replyTo?.mentionedUserIds ?? [])], (userId) =>
          adapter.authorName(userId),
        ),
        message.isDirect
          ? Effect.succeed(null)
          : adapter.placeName(message.platformChannelId).pipe(
              toMessagingOperationFailed,
              Effect.timeoutOrElse({
                duration: RECEIVE_NAME_DEADLINE_MS,
                orElse: () => Effect.succeed(message.platformChannelId),
              }),
            ),
        (adapter.platform === "discord" || adapter.platform === "telegram") && !message.isDirect
          ? adapter
              .history(
                message.platformChannelId,
                message.threadKey,
                existing?.historyCursor ?? null,
                message.platformMessageId,
              )
              .pipe(
                Effect.timeoutOrElse({ duration: RECEIVE_CONTEXT_DEADLINE_MS, orElse: () => Effect.succeed([]) }),
                Effect.catch(() => Effect.succeed([])),
              )
          : Effect.succeed([]),
      ],
      { concurrency: "unbounded" },
    );
    const named = withMentionNames(message.text, mentioned);
    const quote = message.replyTo;
    const replyTo = quote
      ? { authorName: quote.authorName, text: withMentionNames(quote.text, mentioned), sentAt: quote.sentAt }
      : ping && !existing
        ? { authorName: this.#pingAuthor(live.record, ping.agentId), text: ping.text, sentAt: ping.createdAt }
        : null;
    if (live.record.platform === "discord" && !message.isDirect && !existing) {
      const workflows = yield* this.#threads.workflowMention({
        connectionId: live.record.connectionId,
        serverName: live.record.workspaceName,
        channelId: message.platformChannelId,
        channelName: place ?? message.platformChannelId,
        messageId: message.platformMessageId,
        authorId: message.authorId,
        authorName,
        authorRoleIds: message.authorRoleIds ?? [],
        text: named,
        files: message.files,
        receivedAt: new Date().toISOString(),
      });
      if (workflows === "skipped")
        yield* adapter
          .react(message.target, message.platformMessageId, "failed", true)
          .pipe(Effect.catch(() => Effect.void));
      if (workflows !== "none") return;
    }
    if (live.record.platform === "telegram" && !message.isDirect && !existing) {
      const workflows = yield* this.#threads.workflowTelegramMention({
        connectionId: live.record.connectionId,
        chatName: live.record.workspaceName,
        chatId: message.platformChannelId,
        threadKey: message.threadKey,
        messageId: message.platformMessageId,
        authorId: message.authorId,
        authorName,
        text: named,
        receivedAt: new Date().toISOString(),
      });
      if (workflows === "skipped")
        yield* adapter
          .react(message.target, message.platformMessageId, "failed", true)
          .pipe(Effect.catch(() => Effect.void));
      if (workflows !== "none") return;
    }
    if (live.record.platform === "slack" && !message.isDirect && !existing && !ping) {
      const workflows = yield* this.#threads.slackWorkflowMention({
        connectionId: live.record.connectionId,
        workspaceName: live.record.workspaceName,
        channelId: message.platformChannelId,
        channelName: place ?? message.platformChannelId,
        messageId: message.platformMessageId,
        threadId: message.threadKey,
        authorId: message.authorId,
        authorName,
        text: named,
        files: message.files,
        receivedAt: new Date().toISOString(),
      });
      if (workflows === "skipped")
        yield* adapter
          .react(message.target, message.platformMessageId, "failed", true)
          .pipe(Effect.catch(() => Effect.void));
      if (workflows !== "none") return;
    }
    const agentId = existing?.agentId ?? this.#orchestrator(live.record) ?? poster;
    if (!agentId) {
      if (live.record.platform === "whatsapp" && message.authorId !== live.identity.botUserId) return;
      const noAgent =
        live.record.platform === "discord"
          ? "status.messaging.discordNoAgent"
          : live.record.platform === "telegram"
            ? "status.messaging.telegramNoAgent"
            : live.record.platform === "whatsapp"
              ? "status.messaging.whatsappNoAgent"
              : "status.messaging.noAgent";
      yield* adapter.post(message.target, { text: this.#translate(noAgent) }).pipe(toMessagingOperationFailed);
      return;
    }
    const staging = join(this.#downloadsRoot, randomUUID());
    yield* Effect.acquireUseRelease(
      Effect.succeed(staging),
      () =>
        Effect.gen({ self: this }, function* () {
          const delivered = (messageId: string) =>
            this.#threads.received(
              messagingIdempotencyKey(live.record.connectionId, `${message.platformChannelId}:${messageId}`),
            );
          const gave = (messageId: string) => Boolean(existing) && delivered(messageId);
          const quoted =
            quote?.messageId && !gave(quote.messageId)
              ? (quote.files ?? []).map((file) => ({ file, label: `${quote.authorName}: ${file.name}` }))
              : [];
          const hasOwnFiles = message.files.length > 0 || quoted.length > 0;
          const earlierFiles = [
            ...quoted,
            ...(hasOwnFiles ? [] : earlier)
              .filter((entry) => !delivered(entry.id))
              .toReversed()
              .flatMap((entry) =>
                (entry.files ?? []).map((file) => ({ file, label: `${entry.authorName}: ${file.name}` })),
              ),
          ];
          const { paths, skipped } = yield* this.#download(
            adapter,
            [...message.files, ...earlierFiles.map((item) => item.file)],
            staging,
          );
          const given = earlierFiles.filter((item) => !skipped.has(item.file)).map((item) => item.label);
          const notGiven = earlierFiles.filter((item) => skipped.has(item.file)).map((item) => item.label);
          const missing = message.files.flatMap((file) => {
            const reason = skipped.get(file);
            return reason ? [`${file.name} (${reason})`] : [];
          });
          const notes = [
            given.length ? `(Files of earlier messages, given with this one: ${given.join(", ")})` : "",
            notGiven.length ? `(Files of earlier messages that were not given: ${notGiven.join(", ")})` : "",
            missing.length ? `(Files that did not arrive: ${missing.join(", ")})` : "",
          ].filter(Boolean);
          const text = notes.length ? `${named}\n\n${notes.join("\n")}` : named;
          const result = yield* this.#threads
            .receive({
              connectionId: live.record.connectionId,
              agentId,
              platformChannelId: message.platformChannelId,
              threadKey: message.threadKey,
              isDirect: message.isDirect,
              title: message.isDirect ? authorName : `${place} · ${named.slice(0, 80) || authorName}`,
              text,
              sourcePaths: paths,
              origin: {
                authorId: message.authorId,
                authorName,
                platformMessageId: message.platformMessageId,
                ...(message.mentioned ? { mentioned: true } : {}),
                ...(replyTo ? { replyTo } : {}),
              },
              idempotencyKey: messagingIdempotencyKey(live.record.connectionId, message.dedupKey),
            })
            .pipe(toMessagingOperationFailed);
          if (result.status === "duplicate") return;
          const key = `${result.link.linkId}:${message.platformMessageId}`;
          if (result.status === "busy") {
            const { connectionId, platform } = live.record;
            const destination =
              platform === "whatsapp"
                ? this.#whatsapp?.failureDestination(connectionId, message.platformChannelId)
                : undefined;
            const notify = platform === "whatsapp-agent" || !this.#withoutNotice(connectionId, message.target);
            if (destination) {
              const busy: StatusPost = {
                connectionId,
                target: message.target,
                messageId: null,
                stopToken: null,
                final: whatsAppFailurePost(
                  sourceText("status.messaging.busy"),
                  true,
                  destination === "chat" && !notify ? "quiet" : destination,
                ),
              };
              this.#posts.set(key, busy);
              yield* this.#status.save();
              yield* this.#deliverFinal(live, key, busy);
              return;
            }
            if (notify)
              yield* adapter
                .post(message.target, { text: this.#statusText(live.record.connectionId, "busy") })
                .pipe(toMessagingOperationFailed);
            yield* this.#react(live, message.target, message.platformMessageId, "failed");
            return;
          }
          if (!result.merged) this.#targets.set(key, message.target);
          const receipt = this.#react(live, message.target, message.platformMessageId, "received");
          if (live.record.platform === "whatsapp")
            yield* this.#serial(
              result.link.linkId,
              Effect.gen({ self: this }, function* () {
                if (!(yield* receipt)) return;
                this.#status.receivedReactions.set(key, live.record.connectionId);
                yield* this.#status.save();
              }),
            );
          else yield* receipt;
          if (result.waiting)
            yield* this.#serial(
              result.link.linkId,
              Effect.gen({ self: this }, function* () {
                if (
                  this.#posts.has(key) ||
                  !this.#targets.has(key) ||
                  this.#withoutStatusPost(live.record.connectionId, message.target) ||
                  this.#quietEnd(live.record.connectionId, message.target)
                )
                  return;
                const messageId = yield* adapter
                  .post(message.target, { text: this.#statusText(live.record.connectionId, "queued") })
                  .pipe(toMessagingOperationFailed);
                this.#posts.set(key, {
                  connectionId: live.record.connectionId,
                  target: message.target,
                  messageId,
                  stopToken: null,
                });
                this.#status.restored.delete(key);
                yield* this.#status.save();
              }),
            );
        }),
      () => messagingIo(() => rm(staging, { recursive: true, force: true })).pipe(Effect.orDie),
    );
  }, Effect.uninterruptible);

  #authorAllowed(connectionId: string, message: InboundMessage): boolean {
    const allowed = this.#threads.store.allowedRoles(connectionId);
    if (allowed.length === 0) return true;
    const roles = new Set(message.authorRoleIds ?? []);
    return allowed.some((role) => roles.has(role.id));
  }

  #pingAuthor(record: MessagingConnectionRecord, agentId: string): string {
    if (agentId === (this.#orchestrator(record) ?? agentId)) return "OpenBot, a post of yours";
    const name = this.#agents.listAgents().find((agent) => agent.id === agentId)?.name;
    return name ? `OpenBot, a post by your teammate ${name}` : "OpenBot";
  }

  #delegatedStatus(linkId: string, platformMessageId: string | null, onlyThisMessage: boolean): string | null {
    const requests = this.#threads.teammateRequests(linkId, platformMessageId, onlyThisMessage);
    const [request] = requests;
    if (!request) return null;
    const agent =
      requests.length === 1
        ? this.#agents.listAgents().find((candidate) => candidate.id === request.agentId)
        : undefined;
    if (!agent)
      return sourceText(
        requests.some((candidate) => candidate.behindOtherWork)
          ? "status.messaging.delegatedBehindOtherWork"
          : "status.messaging.delegated",
      );
    return request.behindOtherWork
      ? sourceText("status.messaging.delegatedToBusy", { agent: agent.name })
      : sourceText("status.messaging.delegatedTo", { agent: agent.name });
  }

  #orchestrator(record: MessagingConnectionRecord): string | null {
    const id = this.#threads.store.connection(record.connectionId)?.orchestratorAgentId ?? null;
    return id && this.#agents.listAgents().some((agent) => agent.id === id) ? id : null;
  }

  readonly #download = Effect.fn("MessagingService.download")(function* (
    this: MessagingService,
    adapter: MessagingAdapter,
    files: readonly InboundFile[],
    staging: string,
  ) {
    const paths: string[] = [];
    const skipped = new Map<InboundFile, string>();
    let total = 0;
    for (const [index, file] of files.entries()) {
      if (paths.length >= INPUT_LIMITS.attachments) {
        skipped.set(file, `more than ${INPUT_LIMITS.attachments} files`);
        continue;
      }
      if (file.size > ATTACHMENT_LIMITS.fileBytes || total + file.size > ATTACHMENT_LIMITS.totalBytes) {
        skipped.set(file, "too large");
        continue;
      }
      const downloaded = yield* Effect.result(
        Effect.gen(function* () {
          yield* messagingIo(() => mkdir(join(staging, String(index)), { recursive: true, mode: 0o700 }));
          const destination = join(staging, String(index), basename(file.name) || "file");
          yield* adapter
            .download(file, destination, Math.min(ATTACHMENT_LIMITS.fileBytes, ATTACHMENT_LIMITS.totalBytes - total))
            .pipe(toMessagingOperationFailed);
          return destination;
        }),
      );
      if (Result.isFailure(downloaded)) {
        const cause = downloaded.failure.cause;
        skipped.set(file, tooLarge(cause) ? "too large" : "the download failed; the sender can send it again");
        this.#warn(cause, "A messaging file did not download.");
      } else {
        total += file.size;
        paths.push(downloaded.success);
      }
    }
    return { paths, skipped };
  });

  readonly #promptContext = Effect.fn("MessagingService.promptContext")(function* (
    this: MessagingService,
    link: MessagingLink,
    origin: MessagingOrigin,
  ) {
    const live = this.#live.get(link.connectionId);
    const workspaceName = live?.record.workspaceName ?? null;
    if (!live) return { workspaceName, place: link.title, messages: [], cursor: null, skippedFiles: [] };
    const place = link.isDirect
      ? "direct message"
      : yield* live.adapter.placeName(link.platformChannelId).pipe(toMessagingOperationFailed);
    const messages = yield* live.adapter
      .history(link.platformChannelId, link.threadKey, link.historyCursor, origin.platformMessageId)
      .pipe(Effect.catch(() => Effect.succeed([])));
    return { workspaceName, place, messages, cursor: origin.platformMessageId, skippedFiles: [] };
  });

  readonly #recentMessages = Effect.fn("MessagingService.recentMessages")(function* (
    this: MessagingService,
    link: MessagingLink,
    scope: MessagingHistoryScope,
    limit: number,
    filter: HistoryFilter,
  ): Effect.fn.Return<MessagingHistory | null, MessagingOperationFailed> {
    const live = this.#live.get(link.connectionId);
    if (!live?.identity) return null;
    const place = link.isDirect
      ? "direct message"
      : yield* live.adapter.placeName(link.platformChannelId).pipe(toMessagingOperationFailed);
    const recent = yield* filteredRecent(
      live.adapter,
      link.platformChannelId,
      scope === "conversation" ? link.threadKey : null,
      limit,
      filter,
    ).pipe(toMessagingOperationFailed);
    return { platform: live.record.platform, place, ...recent };
  });

  readonly #outboundPlaces = Effect.fn("MessagingService.outboundPlaces")(function* (
    this: MessagingService,
    connectionId: string,
  ) {
    const live = this.#live.get(connectionId);
    if (!live?.identity) return { error: MESSAGING_NOT_RUNNING };
    const note = PLACES_NOTES[live.record.platform];
    return yield* live.adapter.places().pipe(
      Effect.map((list) => (note ? { ...list, note: list.note ? `${list.note} ${note}` : note } : list)),
      Effect.catch((failure) => Effect.succeed({ error: refusal(failure) })),
    );
  });

  readonly #outboundHistory = Effect.fn("MessagingService.outboundHistory")(function* (
    this: MessagingService,
    connectionId: string,
    placeId: string,
    limit: number,
    filter: HistoryFilter,
  ) {
    const live = this.#live.get(connectionId);
    if (!live?.identity) return { error: MESSAGING_NOT_RUNNING };
    const platform = live.record.platform;
    return yield* Effect.gen(function* () {
      const place = live.adapter.place
        ? yield* live.adapter.place(placeId)
        : (yield* live.adapter.places()).places.find((candidate) => candidate.id === placeId);
      if (!place)
        return {
          error: `This connection has no place with that id. Call openbot.messaging_list_places with the connection for the ids.${platform === "discord" ? ` ${discordHiddenPlace(DISCORD_UNLISTED_READ_PERMISSIONS)}` : ""}`,
        };
      const recent = yield* filteredRecent(live.adapter, placeId, null, limit, filter);
      return { history: { platform, place: place.name, ...recent } };
    }).pipe(
      Effect.catch((failure) =>
        Effect.succeed({
          error: `${refusal(failure, DISCORD_READ_PERMISSIONS)} When the platform limits reads, try again in a minute.`,
        }),
      ),
    );
  });

  readonly #outboundPost = Effect.fn("MessagingService.outboundPost")(function* (
    this: MessagingService,
    connectionId: string,
    named: MessageTarget,
    markdown: string,
    files: MessagingAnswerFile[] = [],
    embeds: DiscordEmbed[] = [],
  ) {
    const live = this.#live.get(connectionId);
    if (!live?.identity) return { error: MESSAGING_NOT_RUNNING, failure: "not-running" as const };
    const target = {
      ...named,
      platformChannelId: live.adapter.placeId?.(named.platformChannelId) ?? named.platformChannelId,
    };
    const postEmbeds = live.adapter.postEmbeds;
    if (embeds.length && !postEmbeds)
      return { error: "Only a Discord post can have embeds. Post the text alone.", failure: "refused" as const };
    if (live.record.platform === "telegram" && target.platformChannelId !== live.identity.workspaceId)
      return {
        error: "A Telegram connection posts only in its own chat. Use the connection of that chat.",
        failure: "refused" as const,
      };
    const guildId = live.record.platform === "discord" ? live.identity.workspaceId : null;
    const text = redactPostText(markdown);
    const botUserId = live.identity.botUserId;
    const pinged =
      live.record.platform === "slack" ? slackPingedUsers(text).filter((userId) => userId !== botUserId) : [];
    const direct = live.adapter.directChat?.(target) ?? null;
    const directPing = (posted: string) =>
      direct
        ? {
            ping: {
              userIds: [direct.userId],
              text: posted,
              platformChannelId: target.platformChannelId,
              threadKey: direct.threadKey,
            },
          }
        : {};
    if (!text.trim() && !embeds.length && files.length) {
      const result = yield* Effect.result(
        live.adapter.upload(target, files).pipe(Effect.provideService(WhatsAppPostNeedsConfirmation, false)),
      );
      if (Result.isFailure(result))
        return {
          error: `${refusal(result.failure)} A file can be in the place already. Do not post it again only because of this error.`,
          failure: "unknown" as const,
        };
      const uploaded = result.success;
      const sentFiles = files.map((file) => file.name).filter((name) => !uploaded.skipped.includes(name));
      if (!sentFiles.length)
        return {
          error:
            "No file was sent: a file can be empty, too large for the platform or not readable, or its send failed on the way. A file can be in the place already. Do not post it again only because of this error.",
          failure: "unknown" as const,
        };
      if (uploaded.firstId) live.adapter.rememberPost?.(target, uploaded.firstId, `Files: ${sentFiles.join(", ")}`);
      return {
        posted: true as const,
        ...(uploaded.firstId ? { messageId: uploaded.firstId } : {}),
        ...(uploaded.skipped.length ? { skippedFiles: uploaded.skipped } : {}),
        ...directPing(`Files: ${sentFiles.join(", ")}`),
      };
    }
    const single = files.length === 1 && !embeds.length ? files[0] : undefined;
    if (single && live.adapter.postFileWithText) {
      const captioned = yield* Effect.result(live.adapter.postFileWithText(target, text, single));
      if (Result.isFailure(captioned)) {
        const unconfirmed = captioned.failure.cause;
        if (!(unconfirmed instanceof WhatsAppPostUnconfirmed))
          return { error: refusal(captioned.failure), failure: "unknown" as const };
        live.adapter.rememberPost?.(target, unconfirmed.messageId, `${text}\nFiles: ${single.name}`);
        return {
          error: refusal(captioned.failure),
          failure: "unknown" as const,
          ...directPing(`${text}\nFiles: ${single.name}`),
        };
      }
      if (captioned.success) {
        live.adapter.rememberPost?.(target, captioned.success, `${text}\nFiles: ${single.name}`);
        return {
          posted: true as const,
          messageId: captioned.success,
          ...(guildId
            ? { url: `https://discord.com/channels/${guildId}/${target.platformChannelId}/${captioned.success}` }
            : {}),
          ...directPing(`${text}\nFiles: ${single.name}`),
        };
      }
    }
    const uploadFiles: Effect.Effect<PostFileUpload> = files.length
      ? live.adapter.upload(target, files).pipe(
          Effect.provideService(WhatsAppPostNeedsConfirmation, false),
          Effect.map((uploaded) => ({ skipped: uploaded.skipped, reason: null })),
          Effect.catch((failure) =>
            Effect.sync(() => {
              this.#warn(failure.cause);
              return { skipped: files.map((file) => file.name), reason: refusal(failure) };
            }),
          ),
        )
      : Effect.succeed({ skipped: [], reason: null });
    const posted = yield* (
      postEmbeds && embeds.length
        ? postEmbeds.call(live.adapter, target, text, embeds.map(redactEmbed))
        : live.adapter.postAnswer(target, text, null)
    ).pipe(
      Effect.map((messageId) => ({
        posted: true as const,
        messageId,
        ...(guildId ? { url: `https://discord.com/channels/${guildId}/${target.platformChannelId}/${messageId}` } : {}),
        ...(pinged.length ? { ping: { userIds: pinged, text } } : directPing(text)),
      })),
      Effect.catch((failure) => {
        const error = `${refusal(failure)} A long text goes in more than one post, so a part of it can be posted already. Do not post it again only because of this error.`;
        if (!(failure.cause instanceof WhatsAppPostUnconfirmed))
          return Effect.succeed({ error, failure: "unknown" as const });
        return uploadFiles.pipe(
          Effect.map((upload) => ({
            error: `${error}${unconfirmedPostFilesNote(files, upload.skipped)}`,
            failure: "unknown" as const,
            ...directPing(text),
          })),
        );
      }),
    );
    if (!("posted" in posted)) return posted;
    const upload = yield* uploadFiles;
    const skippedFiles = upload.skipped;
    const sentFiles = files.map((file) => file.name).filter((name) => !skippedFiles.includes(name));
    live.adapter.rememberPost?.(
      target,
      posted.messageId,
      sentFiles.length ? `${text}\nFiles: ${sentFiles.join(", ")}` : text,
    );
    if (!skippedFiles.length) return posted;
    const { reason } = upload;
    return reason
      ? { ...posted, skippedFiles, skippedReasons: Object.fromEntries(skippedFiles.map((name) => [name, reason])) }
      : { ...posted, skippedFiles };
  });

  readonly #outboundChangePost = Effect.fn("MessagingService.outboundChangePost")(function* (
    this: MessagingService,
    connectionId: string,
    placeId: string,
    change: PostChange,
    askerIds: readonly string[],
  ) {
    const live = this.#live.get(connectionId);
    if (!live?.identity) return { error: MESSAGING_NOT_RUNNING };
    const adapter = live.adapter;
    if (!adapter.changePost || !adapter.canChangePosts) return { error: POST_CHANGE_DISCORD_ONLY };
    for (const askerId of askerIds) {
      const refused = yield* adapter.canChangePosts(placeId, askerId).pipe(
        Effect.map((allowed) => (allowed ? null : POST_CHANGE_NOT_MODERATOR)),
        Effect.catch((failure) =>
          Effect.succeed(passingFailure(failure) ? POST_CHANGE_UNCHECKED : postChangeRefusal(failure)),
        ),
      );
      if (refused) return { error: refused };
    }
    const applied = change.action === "rename" ? { ...change, name: redactPostText(change.name) } : change;
    return yield* adapter.changePost(placeId, applied).pipe(
      Effect.as({ changed: change.action }),
      Effect.catch((failure) => Effect.succeed({ error: postChangeRefusal(failure) })),
    );
  });

  readonly #outboundDiscord = Effect.fn("MessagingService.outboundDiscord")(function* (
    this: MessagingService,
    connectionId: string,
    send: MessagingDiscordSend,
  ) {
    const live = this.#live.get(connectionId);
    if (!live?.identity || live.record.platform !== "discord" || !live.adapter.addEmoji)
      return { failure: "not-running" as const };
    if (send.action === "react")
      return yield* live.adapter
        .addEmoji({ platformChannelId: send.channelId, replyThreadId: null }, send.messageId, send.emoji)
        .pipe(
          Effect.as({ posted: true as const }),
          Effect.catch((failure) =>
            Effect.sync(() => {
              this.#warn(failure.cause);
              return { failure: "refused" as const };
            }),
          ),
        );
    const target = {
      platformChannelId: send.channelId,
      replyThreadId: send.action === "reply" ? send.messageId : null,
    };
    const result = yield* this.#outboundPost(connectionId, target, send.text);
    return "posted" in result ? { posted: true as const } : { failure: result.failure };
  });

  readonly #outboundTelegram = Effect.fn("MessagingService.outboundTelegram")(function* (
    this: MessagingService,
    connectionId: string,
    send: MessagingTelegramSend,
  ) {
    const live = this.#live.get(connectionId);
    if (!live?.identity || live.record.platform !== "telegram" || !live.adapter.addEmoji)
      return { failure: "not-running" as const };
    const chatId = live.identity.workspaceId;
    if (send.action === "react")
      return yield* live.adapter
        .addEmoji({ platformChannelId: chatId, replyThreadId: null }, send.messageId, send.emoji)
        .pipe(
          Effect.as({ posted: true as const }),
          Effect.catch((failure) =>
            Effect.sync(() => {
              this.#warn(failure.cause);
              return { failure: "refused" as const };
            }),
          ),
        );
    const target = {
      platformChannelId: chatId,
      replyThreadId: send.action === "reply" ? `${send.threadKey}:${send.messageId}` : null,
    };
    const result = yield* this.#outboundPost(connectionId, target, send.text);
    return "posted" in result ? { posted: true as const } : { failure: result.failure };
  });

  readonly #outboundSlack = Effect.fn("MessagingService.outboundSlack")(function* (
    this: MessagingService,
    connectionId: string,
    send: MessagingSlackSend,
  ) {
    const live = this.#live.get(connectionId);
    if (!live?.identity || live.record.platform !== "slack" || !live.adapter.addEmoji)
      return { failure: "not-running" as const };
    if (send.action === "react")
      return yield* live.adapter
        .addEmoji({ platformChannelId: send.channelId, replyThreadId: null }, send.messageId, send.emoji)
        .pipe(
          Effect.as({ posted: true as const }),
          Effect.catch((failure) =>
            Effect.sync(() => {
              this.#warn(failure.cause);
              return { failure: "refused" as const };
            }),
          ),
        );
    const target = {
      platformChannelId: send.channelId,
      replyThreadId: send.action === "reply" ? send.threadId : null,
    };
    const result = yield* this.#outboundPost(connectionId, target, send.text);
    return "posted" in result ? { posted: true as const } : { failure: result.failure };
  });

  readonly #activity = Effect.fn("MessagingService.activity")(function* (
    this: MessagingService,
    activity: MessagingActivity,
  ) {
    if (!activity.origin) return;
    const live = this.#live.get(activity.link.connectionId);
    const origin = activity.origin;
    const key = `${activity.link.linkId}:${origin.platformMessageId}`;
    const target = this.#targets.get(key) ?? linkTarget(activity.link);
    const post = this.#posts.get(key);
    const merged = origin.mergedMessageIds?.length ? { mergedMessageIds: origin.mergedMessageIds } : {};
    if (activity.type === "progress") {
      if (!live || !post?.messageId || !post.stopToken || post.final) return;
      const messageId = post.messageId;
      const text = redactPostText(activity.text).replace(MENTION_MARKERS, "");
      const shown = yield* this.#replaceStatus(live.adapter, target, messageId, {
        text: text.length > PROGRESS_TEXT_LIMIT ? `${text.slice(0, PROGRESS_TEXT_LIMIT - 1)}…` : text,
        buttons: [{ action: "stop" as const, label: this.#translate("status.messaging.stop"), token: post.stopToken }],
      }).pipe(
        Effect.catch((failure) =>
          Effect.sync(() => {
            this.#warn(failure.cause);
            return messageId;
          }),
        ),
      );
      if (shown !== messageId && this.#posts.get(key) === post) {
        this.#posts.set(key, { ...post, messageId: shown });
        yield* this.#status.save();
      }
      return;
    }
    if (activity.type === "started") {
      if (!live) return;
      if (
        !post?.messageId &&
        (activity.teammateRequest ||
          this.#withoutStatusPost(live.record.connectionId, target) ||
          this.#quietEnd(live.record.connectionId, target))
      ) {
        this.#posts.set(key, {
          connectionId: live.record.connectionId,
          target,
          messageId: null,
          stopToken: null,
          ...merged,
        });
        this.#status.restored.delete(key);
        yield* this.#status.save();
        return;
      }
      const stopToken = token();
      this.#stops.set(stopToken, {
        linkId: activity.link.linkId,
        authorId: origin.authorId,
        connectionId: live.record.connectionId,
      });
      if (post?.stopToken) this.#stops.delete(post.stopToken);
      const body = {
        text: this.#statusText(live.record.connectionId, "working"),
        buttons: [{ action: "stop" as const, label: this.#translate("status.messaging.stop"), token: stopToken }],
      };
      const existingMessageId = post?.messageId ?? null;
      this.#posts.set(key, {
        connectionId: live.record.connectionId,
        target,
        messageId: existingMessageId,
        stopToken,
        ...merged,
      });
      this.#status.restored.delete(key);
      const messageId = existingMessageId
        ? yield* this.#replaceStatus(live.adapter, target, existingMessageId, body).pipe(toMessagingOperationFailed)
        : yield* live.adapter.post(target, body).pipe(toMessagingOperationFailed);
      this.#posts.set(key, { connectionId: live.record.connectionId, target, messageId, stopToken, ...merged });
      yield* this.#status.save();
      return;
    }
    this.#targets.delete(key);
    const whatsapp = this.#threads.store.connection(activity.link.connectionId)?.platform === "whatsapp";
    const groupFailure =
      whatsapp && !activity.link.isDirect && activity.type === "finished" && activity.status === "failed";
    if (groupFailure && activity.reason) this.#noteUndelivered(activity.link.linkId, activity.reason, "main");
    const final = finalPost(
      groupFailure ? { ...activity, reason: null } : activity,
      (onlyThisMessage) =>
        this.#delegatedStatus(activity.link.linkId, activity.origin?.platformMessageId ?? null, onlyThisMessage),
      this.#quietEnd(activity.link.connectionId, target),
      this.#withoutNotice(activity.link.connectionId, target),
      live !== undefined,
      whatsapp ? this.#whatsapp : null,
    );
    if (final.answer && live?.record.platform === "slack") {
      const botUserId = live.identity?.botUserId;
      const userIds = slackPingedUsers(final.text).filter((userId) => userId !== botUserId);
      if (userIds.length)
        yield* this.#threads.recordPings({
          connectionId: activity.link.connectionId,
          platformChannelId: activity.link.platformChannelId,
          threadKey: activity.link.threadKey,
          userIds,
          agentId: activity.link.agentId,
          text: final.text,
        });
    }
    const ended: StatusPost = {
      connectionId: activity.link.connectionId,
      target,
      messageId: post?.messageId ?? null,
      stopToken: post?.stopToken ?? null,
      final,
      ...merged,
    };
    this.#posts.set(key, ended);
    this.#status.restored.delete(key);
    yield* this.#status.save();
    if (!live) return;
    yield* this.#deliverFinal(live, key, ended);
    if (activity.type === "finished" && activity.status === "completed" && activity.files.length) {
      const { adapter } = live;
      const { skipped, firstId } = yield* adapter.upload(target, activity.files).pipe(toMessagingOperationFailed);
      const sentFiles = activity.files.map((file) => file.name).filter((name) => !skipped.includes(name));
      if (firstId && sentFiles.length) adapter.rememberPost?.(target, firstId, `Files: ${sentFiles.join(", ")}`);
      if (skipped.length)
        yield* adapter
          .post(target, {
            text: this.#translate("status.messaging.filesSkipped", { names: skipped.join(", ") }),
          })
          .pipe(toMessagingOperationFailed);
    }
  });

  readonly #deliverFinal = Effect.fn("MessagingService.deliverFinal")(function* (
    this: MessagingService,
    live: LiveConnection,
    key: string,
    stored: StatusPost,
  ): Effect.fn.Return<void, MessagingOperationFailed> {
    if (!stored.final || this.#posts.get(key) !== stored) return;
    const whatsapp = live.record.platform === "whatsapp" ? this.#whatsapp : null;
    const final = whatsapp
      ? pendingWhatsAppFailure(whatsapp, stored.connectionId, stored.target, stored.final)
      : stored.final;
    const post = final === stored.final ? stored : { ...stored, final };
    if (post !== stored) {
      this.#posts.set(key, post);
      yield* this.#status.save();
    }
    let next = final;
    const canSendFailure =
      whatsapp && final.whatsappFailure
        ? () => {
            if (next === final) next = pendingWhatsAppFailure(whatsapp, post.connectionId, post.target, final);
            return next === final;
          }
        : null;
    const { adapter } = live;
    const placeholder = (this.#finalFailures.get(key) ?? 0) + 1 >= FINAL_POST_ATTEMPTS ? null : post.messageId;
    yield* Effect.gen({ self: this }, function* () {
      const reaction = final.reaction;
      if (reaction || final.clearsReceived) {
        const linkId = key.slice(0, key.indexOf(":"));
        for (const platformMessageId of [key.slice(linkId.length + 1), ...(post.mergedMessageIds ?? [])]) {
          if (
            live.record.platform !== "whatsapp" ||
            this.#status.receivedReactions.delete(`${linkId}:${platformMessageId}`)
          )
            yield* adapter
              .react(post.target, platformMessageId, "received", false)
              .pipe(Effect.catch(() => Effect.void));
          if (reaction && (!canSendFailure || canSendFailure()))
            yield* this.#react(live, post.target, platformMessageId, reaction);
        }
      }
      if (whatsapp && final.whatsappFailure) {
        if (canSendFailure && !canSendFailure()) return;
        const notice = whatsAppFailureNotice(
          whatsapp,
          live.record,
          post.target,
          final.whatsappFailure,
          this.#status.texts(post.connectionId),
        );
        const inChat = final.whatsappFailure.destination === "chat";
        if (notice) yield* this.#say(adapter, notice.target, inChat ? placeholder : null, notice.text);
        if (!inChat && placeholder && adapter.remove)
          yield* adapter.remove(post.target, placeholder).pipe(Effect.catch(() => Effect.void));
      } else if (final.answer) {
        const messageId = yield* adapter
          .postAnswer(post.target, final.text, placeholder)
          .pipe(toMessagingOperationFailed);
        if (messageId) adapter.rememberPost?.(post.target, messageId, final.text);
      } else if (final.text) {
        const status = final.status ?? legacyFinalStatus(final);
        const fallback = localizeSourceText(final.text, this.#locale());
        const text = this.#statusText(post.connectionId, status, fallback);
        yield* this.#say(adapter, post.target, placeholder, text);
      } else if (placeholder && adapter.remove)
        yield* adapter.remove(post.target, placeholder).pipe(toMessagingOperationFailed);
      else if (placeholder)
        yield* this.#say(adapter, post.target, placeholder, this.#statusText(post.connectionId, "noAnswer"));
    }).pipe(
      Effect.provideService(WhatsAppFailureSend, canSendFailure),
      Effect.catchIf(
        () => next !== final,
        () => Effect.void,
      ),
      Effect.tapError((failure) =>
        Effect.gen({ self: this }, function* () {
          const cause = failure instanceof MessagingOperationFailed ? failure.cause : null;
          const partlySent = cause instanceof WhatsAppAnswerPartlySent;
          if ((partlySent ? cause.cause : cause) instanceof WhatsAppRefusedError) {
            if (final.answer || final.replacesAnswer)
              this.#noteUndelivered(
                key.slice(0, key.indexOf(":")),
                sourceText(
                  final.answer && partlySent
                    ? "status.messaging.whatsappPartlyDelivered"
                    : "status.messaging.whatsappNotDelivered",
                ),
              );
            return yield* this.#forgetPost(key, post);
          }
          const quiet = final.answer && this.#quietEnd(live.record.connectionId, post.target);
          if (quiet && partlySent) return yield* this.#forgetPost(key, post);
          const failures = (this.#finalFailures.get(key) ?? 0) + 1;
          this.#finalFailures.set(key, failures);
          let current = post;
          if (final.answer) {
            current = {
              ...post,
              final: {
                ...(whatsapp
                  ? whatsAppFailurePost(
                      null,
                      false,
                      whatsapp.failureDestination(post.connectionId, post.target.platformChannelId),
                    )
                  : {
                      answer: false,
                      text: quiet ? "" : sourceText("status.messaging.failed"),
                      reaction: null,
                      status: "failed",
                    }),
                replacesAnswer: true,
              },
            };
            this.#posts.set(key, current);
            yield* this.#status.save();
          }
          if (failures < FINAL_POST_ATTEMPTS) return this.#settleLater(live.record.connectionId);
          yield* this.#forgetPost(key, current);
        }),
      ),
    );
    if (next !== final && this.#posts.get(key) === post) {
      const moved = { ...post, final: next };
      this.#posts.set(key, moved);
      yield* this.#status.save();
      return yield* this.#deliverFinal(live, key, moved);
    }
    yield* this.#forgetPost(key, post);
  });

  #noteUndelivered(linkId: string, text: string, destination?: "linked" | "main"): void {
    try {
      this.#threads.noteUndelivered(linkId, text, destination);
    } catch (error) {
      this.#warn(error, "Could not record a WhatsApp failure in the agent's chat.");
    }
  }

  readonly #forgetPost = Effect.fn("MessagingService.forgetPost")(function* (
    this: MessagingService,
    key: string,
    post: StatusPost,
  ) {
    this.#finalFailures.delete(key);
    if (this.#posts.get(key) === post) this.#posts.delete(key);
    if (post.stopToken) this.#stops.delete(post.stopToken);
    yield* this.#status.save();
  });

  readonly #settleStatusPosts = Effect.fn("MessagingService.settleStatusPosts")(function* (
    this: MessagingService,
    live: LiveConnection,
  ) {
    const connectionId = live.record.connectionId;
    for (const [key, stored] of [...this.#posts]) {
      if (stored.connectionId !== connectionId) continue;
      const linkId = key.slice(0, key.indexOf(":"));
      let post = stored;
      if (!post.final) {
        if (!this.#status.restored.has(key)) continue;
        if (this.#threads.isPending(linkId, key.slice(linkId.length + 1))) continue;
        this.#status.restored.delete(key);
        const quiet = this.#withoutNotice(connectionId, post.target) || this.#quietEnd(connectionId, post.target);
        const text = quiet ? "" : sourceText("status.messaging.stopped");
        post = { ...post, final: { answer: false, text, status: "stopped", reaction: "stopped" } };
        this.#posts.set(key, post);
      }
      this.#dispatch(this.#serial(linkId, this.#deliverFinal(live, key, post)));
    }
    const unposted = new Set([...this.#approvals.values()].filter((pending) => pending.connectionId === connectionId));
    for (const pending of unposted) {
      if (pending.messageId === null && !pending.answered && !pending.posting)
        this.#dispatch(this.#postApproval(live, pending));
    }
  });

  #settleLater(connectionId: string): void {
    if (!this.#started || this.#settleTimers.has(connectionId)) return;
    const timer = setTimeout(() => {
      this.#settleTimers.delete(connectionId);
      const live = this.#live.get(connectionId);
      if (live?.state === "connected") this.#dispatch(this.#settleStatusPosts(live));
      else if (live) this.#settleLater(connectionId);
    }, SETTLE_RETRY_MS);
    timer.unref?.();
    this.#settleTimers.set(connectionId, timer);
  }

  readonly #say = Effect.fn("MessagingService.say")(function* (
    this: MessagingService,
    adapter: MessagingAdapter,
    target: MessageTarget,
    placeholder: string | null,
    text: string,
  ) {
    if (placeholder)
      yield* this.#replaceStatus(adapter, target, placeholder, { text }).pipe(toMessagingOperationFailed);
    else yield* adapter.post(target, { text }).pipe(toMessagingOperationFailed);
  });

  readonly #replaceStatus = Effect.fn("MessagingService.replaceStatus")(function* (
    this: MessagingService,
    adapter: MessagingAdapter,
    target: MessageTarget,
    messageId: string,
    body: MessageBody,
  ) {
    const shown = yield* adapter.edit(target, messageId, body);
    if (shown !== messageId && adapter.remove)
      yield* adapter
        .remove(target, messageId)
        .pipe(Effect.catch((failure) => Effect.sync(() => this.#warn(failure.cause))));
    return shown;
  });

  #dispatch<A>(operation: Effect.Effect<A, MessagingOperationFailed>): void {
    if (!this.#started) return;
    Effect.runFork(
      operation.pipe(
        Effect.catch((error) => Effect.sync(() => this.#warn(error.cause))),
        Effect.uninterruptible,
        Effect.forkIn(this.#scope, { startImmediately: true }),
      ),
    );
  }

  #agentEvent(event: AgentEvent): void {
    if (event.type === "approval")
      this.#dispatch(
        this.#approval(
          event.approval,
          this.#agents.approvalExecutionThreadId(event.approval.requestId) ?? event.approval.threadId,
        ),
      );
    else if (event.type === "agent-input-resolved" && event.kind === "approval")
      this.#dispatch(this.#approvalResolved(event.requestId));
  }

  readonly #approval = Effect.fn("MessagingService.approval")(function* (
    this: MessagingService,
    approval: AgentApproval,
    executionThreadId: string,
  ) {
    const own = this.#threads.store.linkForThread(executionThreadId);
    const request = own ? null : this.#threads.teammateRequest(approval.agentId, approval.turnId);
    const link = own ?? request?.link;
    if (!link) return;
    const origin = request?.origin ?? this.#threads.runningOrigin(link.linkId)?.origin;
    const key = origin ? `${link.linkId}:${origin.platformMessageId}` : null;
    const target = (key && this.#targets.get(key)) || (key && this.#posts.get(key)?.target) || linkTarget(link);
    const teammate = request
      ? this.#agents
          .listAgents()
          .find((agent) => agent.id === approval.agentId)
          ?.name.replace(MENTION_MARKERS, "")
      : undefined;
    const kind =
      approval.kind === "command"
        ? this.#translate("status.messaging.approvalCommand")
        : approval.kind === "file-change"
          ? this.#translate("status.messaging.approvalFileChange")
          : this.#translate("status.messaging.approvalPermissions");
    const detail = redactText([approval.command, approval.cwd, approval.reason].filter(Boolean).join("\n"))
      .replace(MENTION_MARKERS, "")
      .slice(0, APPROVAL_TEXT_LIMIT);
    const text = [
      teammate
        ? this.#translate("status.messaging.approvalTitleTeammate", { agent: teammate })
        : this.#translate("status.messaging.approvalTitle"),
      `**${kind}**`,
      detail ? `\`\`\`\n${detail}\n\`\`\`` : "",
    ]
      .filter(Boolean)
      .join("\n");
    const accept = token();
    const decline = token();
    const pending: PendingApproval = {
      requestId: approval.requestId,
      connectionId: link.connectionId,
      target,
      messageId: null,
      allowedUserId: origin?.authorId ?? null,
      text,
      answered: false,
      accept,
      decline,
      posting: false,
    };
    this.#approvals.set(accept, pending);
    this.#approvals.set(decline, pending);
    const live = this.#live.get(link.connectionId);
    if (live) yield* this.#postApproval(live, pending);
  });

  readonly #postApproval = Effect.fn("MessagingService.postApproval")(function* (
    this: MessagingService,
    live: LiveConnection,
    pending: PendingApproval,
  ) {
    pending.posting = true;
    yield* live.adapter
      .post(pending.target, {
        text: pending.text,
        buttons: [
          {
            action: "accept",
            label: this.#translate("status.messaging.approve"),
            token: pending.accept,
            style: "primary",
          },
          {
            action: "decline",
            label: this.#translate("status.messaging.deny"),
            token: pending.decline,
            style: "danger",
          },
        ],
      })
      .pipe(
        toMessagingOperationFailed,
        Effect.tap((messageId) =>
          Effect.sync(() => {
            pending.messageId = messageId;
          }),
        ),
        Effect.tapError(() => Effect.sync(() => this.#settleLater(pending.connectionId))),
        Effect.ensuring(
          Effect.sync(() => {
            pending.posting = false;
          }),
        ),
      );
  });

  readonly #approvalResolved = Effect.fn("MessagingService.approvalResolved")(function* (
    this: MessagingService,
    requestId: string | number,
  ) {
    const entries = [...this.#approvals.entries()].filter(([, pending]) => pending.requestId === requestId);
    const pending = entries[0]?.[1];
    for (const [key] of entries) this.#approvals.delete(key);
    if (!pending || pending.answered) return;
    const live = this.#live.get(pending.connectionId);
    const messageId = pending.messageId;
    if (!messageId || !live) return;
    yield* live.adapter
      .edit(pending.target, messageId, {
        text: `${pending.text}\n${this.#translate("status.messaging.answeredOnHost")}`,
      })
      .pipe(toMessagingOperationFailed);
  });

  readonly #action = Effect.fn("MessagingService.action")(function* (
    this: MessagingService,
    live: LiveConnection,
    action: InboundAction,
  ) {
    const { adapter } = live;
    if (action.type === "stop") {
      const stop = this.#stops.get(action.token);
      if (!stop || stop.connectionId !== live.record.connectionId) return;
      if (action.actorId !== stop.authorId) {
        yield* adapter
          .postPrivate(
            action.target,
            action.actorId,
            this.#translate("status.messaging.onlyRequester", { user: adapter.mention(stop.authorId) }),
            action.replyHandle,
          )
          .pipe(toMessagingOperationFailed);
        return;
      }
      yield* this.#threads.stop(stop.linkId, stop.authorId).pipe(toMessagingOperationFailed);
      return;
    }
    const pending = this.#approvals.get(action.token);
    if (!pending || pending.connectionId !== live.record.connectionId) {
      yield* adapter
        .edit(action.target, action.platformMessageId, { text: this.#translate("status.messaging.requestInactive") })
        .pipe(Effect.catch(() => Effect.void));
      return;
    }
    if (!pending.allowedUserId || action.actorId !== pending.allowedUserId) {
      yield* adapter
        .postPrivate(
          action.target,
          action.actorId,
          pending.allowedUserId
            ? this.#translate("status.messaging.onlyRequester", { user: adapter.mention(pending.allowedUserId) })
            : this.#translate("status.messaging.hostOnly"),
          action.replyHandle,
        )
        .pipe(toMessagingOperationFailed);
      return;
    }
    pending.answered = true;
    const answered = yield* Effect.result(
      this.#agents
        .respondToApproval({ requestId: pending.requestId, decision: action.decision })
        .pipe(toMessagingOperationFailed),
    );
    const outcome = Result.isFailure(answered)
      ? this.#translate("status.messaging.requestInactive")
      : this.#translate(action.decision === "accept" ? "status.messaging.approvedBy" : "status.messaging.deniedBy", {
          user: adapter.mention(action.actorId),
        });
    for (const [key, candidate] of this.#approvals) if (candidate === pending) this.#approvals.delete(key);
    yield* adapter
      .edit(pending.target, pending.messageId ?? action.platformMessageId, {
        text: `${pending.text}\n${outcome}`,
      })
      .pipe(toMessagingOperationFailed);
  }, Effect.uninterruptible);

  readonly #serial = Effect.fn("MessagingService.serial")(function* (
    this: MessagingService,
    linkId: string,
    task: Effect.Effect<void, MessagingOperationFailed>,
  ) {
    const previous = this.#chains.get(linkId);
    const next = Deferred.makeUnsafe<void>();
    this.#chains.set(linkId, next);
    yield* Effect.forkIn(
      Effect.gen({ self: this }, function* () {
        if (previous) yield* Deferred.await(previous);
        yield* task.pipe(Effect.catch((error) => Effect.sync(() => this.#warn(error.cause))));
      }).pipe(
        Effect.ensuring(
          Effect.sync(() => {
            Deferred.doneUnsafe(next, Effect.void);
            if (this.#chains.get(linkId) === next) this.#chains.delete(linkId);
          }),
        ),
      ),
      this.#scope,
      { startImmediately: true, uninterruptible: true },
    );
  });

  #requireConnection(platform: MessagingPlatform, workspaceId: string): MessagingConnectionRecord {
    const record = this.#threads.store.connectionForWorkspace(platform, workspaceId);
    if (!record)
      throw new Error(
        sourceText(
          platform === "discord"
            ? "error.messaging.discordNotConnected"
            : platform === "telegram"
              ? "error.messaging.telegramNotConnected"
              : platform === "whatsapp" || platform === "whatsapp-agent"
                ? "error.messaging.whatsappNotConnected"
                : "error.messaging.notConnected",
        ),
      );
    return record;
  }

  #requireLinked(platform: MessagingPlatform, workspaceId: string): MessagingConnectionRecord {
    const record = this.#requireConnection(platform, workspaceId);
    if (record.lastErrorCode === "removed") throw new Error(sourceText("error.messaging.telegramNotConnected"));
    return record;
  }

  #requireTelegram(): { app: TelegramAppPort; ingress: MessagingIngress } {
    if (!this.#telegramApp || !this.#ingress) throw new Error(sourceText("error.messaging.telegramUnsupported"));
    return { app: this.#telegramApp, ingress: this.#ingress };
  }

  #requireConnect(): SlackConnect {
    if (!this.#connect) throw new Error(sourceText("error.messaging.unsupported"));
    return this.#connect;
  }

  #requireDiscordConnect(): DiscordConnect {
    if (!this.#discordConnect) throw new Error(sourceText("error.messaging.discordUnsupported"));
    return this.#discordConnect;
  }

  #pruneHistory(): void {
    try {
      const cutoff = Date.now() - WHATSAPP_HISTORY_KEEP_MS;
      const paths = this.#threads.history.prune(new Date(cutoff).toISOString());
      this.#whatsappRuntime?.deleteSavedFiles(paths);
      this.#whatsappRuntime?.pruneFiles(cutoff);
    } catch (cause) {
      this.#warn(cause);
    }
  }

  #warn(error: unknown, message = "A messaging action failed."): void {
    const code = isDynamicRecord(error) && isString(error.code) ? error.code : undefined;
    logger.warn(message, {
      error: error instanceof Error ? error.name : "unknown",
      ...(code ? { code } : {}),
    });
  }
}

function tooLarge(cause: unknown): boolean {
  if (!(cause instanceof Error)) return false;
  return (
    (isDynamicRecord(cause) && cause.code === "too_large") ||
    cause.message === "file_too_large" ||
    cause.message.endsWith("file is too big")
  );
}

function integrationsSection(layout: SidebarLayoutSnapshot): SidebarSection | undefined {
  const name = sourceText("status.messaging.integrationsSection");
  return layout.sections.find((section) => section.name === name);
}

function linkTarget(link: MessagingLink): MessageTarget {
  return { platformChannelId: link.platformChannelId, replyThreadId: link.threadKey };
}

function redactEmbed(embed: DiscordEmbed): DiscordEmbed {
  const mask = (value: string | undefined) => (value === undefined ? undefined : redactPostText(value));
  return {
    title: mask(embed.title),
    description: mask(embed.description),
    url: mask(embed.url),
    color: embed.color,
    timestamp: embed.timestamp,
    author: embed.author && {
      name: redactPostText(embed.author.name),
      url: mask(embed.author.url),
      icon_url: mask(embed.author.icon_url),
    },
    footer: embed.footer && { text: redactPostText(embed.footer.text), icon_url: mask(embed.footer.icon_url) },
    thumbnail: embed.thumbnail && { url: redactPostText(embed.thumbnail.url) },
    image: embed.image && { url: redactPostText(embed.image.url) },
    fields: embed.fields?.map((field) => ({
      name: redactPostText(field.name),
      value: redactPostText(field.value),
      inline: field.inline,
    })),
  };
}

const WHATSAPP_ALLOWED_PLACES =
  "This list has only the WhatsApp chats that the user allowed, not all chats of this number. For a chat that is not in it, tell the user to open Marketplace, then Apps, then WhatsApp, and to use Add contact or Add group for this number. A place with readOnly is read only: read its history, but OpenBot cannot post in it.";

const DISCORD_PLACES_NOTE =
  "This list has only the Discord channels and threads where OpenBot can post, and Discord gives it new at each call. A private channel shows only when the OpenBot app, or a role that it has, can view the channel and send messages in it. When the user gives that access, the channel shows in the next list. OpenBot does not need to connect again.";

const PLACES_NOTES: Partial<Record<MessagingPlatform, string>> = {
  whatsapp: WHATSAPP_ALLOWED_PLACES,
  telegram: TELEGRAM_LINKED_CHATS,
  discord: DISCORD_PLACES_NOTE,
};

const WHATSAPP_NOT_CONNECTED =
  "WhatsApp is not connected on this number now. Tell the user to open Marketplace, then Apps, then WhatsApp, and to use Reconnect or Link again for this number.";

interface PostFileUpload {
  skipped: string[];
  reason: string | null;
}

function unconfirmedPostFilesNote(files: MessagingAnswerFile[], skipped: string[]): string {
  if (!files.length) return "";
  return skipped.length ? ` These files were not sent: ${skipped.join(", ")}.` : " The files of this post were sent.";
}

const WHATSAPP_LOCAL_REFUSALS = new Map([
  [
    "place_unknown",
    "OpenBot sent nothing: this place is not a WhatsApp chat id or phone number. Get the place ids with openbot.messaging_list_places. To answer the conversation that you answer now, give the answer in your normal reply. Do not tell the user to allow a chat because of this error.",
  ],
  [
    "place_not_allowed",
    "OpenBot sent nothing: the user did not allow this WhatsApp chat. Tell the user to open Marketplace, then Apps, then WhatsApp, and to use Add contact or Add group for this chat. Then the post can go to it.",
  ],
  [
    "place_read_only",
    "OpenBot sent nothing: the user made this WhatsApp chat read only. OpenBot reads it but never posts in it. Do not post it again: give the result in the conversation that you answer.",
  ],
  [
    "no_account",
    `OpenBot sent nothing: WhatsApp has no account for the number of this contact. Tell the user to open Marketplace, then Apps, then WhatsApp, and to check the number of this contact. ${sourceText("error.messaging.whatsappNumberNotFound")} When the number is not correct, the user must remove the contact and add it again.`,
  ],
  ["not_connected", WHATSAPP_NOT_CONNECTED],
  ["not_linked", WHATSAPP_NOT_CONNECTED],
  [
    "not_confirmed",
    "WhatsApp did not confirm the message. It can be in the chat already, or it can be missing. Do not post it again only because of this error: tell the user to check the chat.",
  ],
]);

const DISCORD_NOT_LINKED =
  "This Discord server is not linked to this OpenBot server now. Another OpenBot server of the user may answer there. Tell the user to open Marketplace, then Apps, then Discord, and to select Reconnect for this Discord server if this server must answer there.";

const POST_CHANGE_DISCORD_ONLY =
  "Only a Discord forum post or thread can be renamed, locked, closed, pinned or deleted. Use the connection of a Discord server.";

const POST_CHANGE_UNCHECKED =
  "OpenBot could not check the Discord permissions of the person who asked, so the post did not change. Try again in a minute.";

const POST_CHANGE_NOT_MODERATOR =
  "The person who asked does not have Manage Threads in this place, so the post did not change. Tell the person that only a moderator can ask for this change.";

const POST_CHANGE_NO_POST = "Discord has no post or thread with that id in this server. The post did not change.";

const POST_CHANGE_REFUSALS = new Map([
  [
    "forbidden",
    "Discord refused the change. The OpenBot bot needs the Manage Threads permission in this place: a Discord admin gives it to the OpenBot role in Server Settings, then Roles. Or the place is not in this Discord server.",
  ],
  [
    "invalid_request",
    "Discord refused the change. The place must be a forum post or a thread, pin and unpin work only on a forum post, and Discord keeps one pinned post in each forum. Do not try again with the same arguments.",
  ],
  ["not_found", POST_CHANGE_NO_POST],
  [
    "discord_failed",
    "Discord did not finish the change. A part of it can be applied already, and a closed post can be open now. Check the post with openbot.messaging_history before you try again.",
  ],
]);

const PASSING_DISCORD_CODES = new Set([
  "rate_limited",
  "discord_failed",
  "unavailable",
  "unreachable",
  "invalid_answer",
]);

function passingFailure(failure: MessagingAdapterError): boolean {
  const cause = failure.cause;
  return (
    !(cause instanceof DiscordApiError) || PASSING_DISCORD_CODES.has(cause.code) || cause.code.startsWith("http_5")
  );
}

function postChangeRefusal(failure: MessagingAdapterError): string {
  const cause = failure.cause;
  if (cause instanceof PostTagsRefused) return cause.message;
  return (cause instanceof DiscordApiError ? POST_CHANGE_REFUSALS.get(cause.code) : undefined) ?? refusal(failure);
}

const TELEGRAM_RELAY_REFUSALS = new Map([
  [
    "telegram_503 relay_unavailable",
    "OpenBot on this computer is not connected to the OpenBot service now. Telegram calls go through that service, so Telegram did not refuse this call, and the connection and place ids are not the cause. OpenBot connects again by itself. When a Telegram call fails again in a few minutes, tell the user that OpenBot on this computer cannot connect to its service, and that the computer must be online and signed in to OpenBot.",
  ],
  [
    "telegram_504 timeout",
    "The OpenBot service did not answer this Telegram call in time. Telegram did not refuse it, and the connection and place ids are not the cause.",
  ],
]);

function telegramNotReady(state: IngressState, failure: IngressFailure | null): MessagingOperationFailed {
  const text =
    state === "signed_out" || state === "no_host"
      ? sourceText("error.messaging.telegramRelayUnavailable")
      : state === "online" || failure === "refused"
        ? sourceText("error.messaging.telegramServiceUnavailable")
        : failure === "certificate"
          ? sourceText("error.messaging.telegramRelayCertificate")
          : sourceText("error.messaging.telegramRelayUnreachable");
  return new MessagingOperationFailed({ cause: new Error(text) });
}

const DISCORD_POST_PERMISSIONS =
  "View Channel and Send Messages, and also Attach Files for a post with files. For a thread, do this on its channel, and allow Send Messages in Threads in place of Send Messages";
const DISCORD_READ_PERMISSIONS = "View Channel and Read Message History";
const DISCORD_UNLISTED_READ_PERMISSIONS = "View Channel, Send Messages and Read Message History";

function discordAccessSteps(permissions: string): string {
  return `Tell the user: in Discord, open the settings of the channel, click Permissions, then Add members or roles, select the OpenBot app or a role that it has, and allow ${permissions}. A grant to a different bot or role does not give OpenBot access. Then call openbot.messaging_list_places again. OpenBot does not need to connect again.`;
}

function discordHiddenPlace(permissions: string): string {
  return `When this is a private Discord channel, Discord does not let OpenBot see it. ${discordAccessSteps(permissions)}`;
}

function discordForbidden(permissions: string): string {
  return `Discord refused OpenBot in this place. First check the place id with openbot.messaging_list_places: Discord also refuses an id that is not a channel of this server. When the id is correct, Discord does not give OpenBot access to this place. ${discordAccessSteps(permissions)}`;
}

function refusal(failure: MessagingAdapterError, discordPermissions = DISCORD_POST_PERMISSIONS): string {
  const cause = failure.cause;
  if (cause instanceof WhatsAppRefusedError)
    return `WhatsApp refused the message: ${cause.code}. It was not delivered. Do not post it again: tell the user that WhatsApp did not deliver it.`;
  const local = cause instanceof Error ? WHATSAPP_LOCAL_REFUSALS.get(cause.message) : undefined;
  if (local) return local;
  if (cause instanceof DiscordApiError && cause.code === "unknown_guild") return DISCORD_NOT_LINKED;
  if (cause instanceof DiscordApiError && cause.code === "forbidden") return discordForbidden(discordPermissions);
  const relay =
    cause instanceof TelegramCallError ? TELEGRAM_RELAY_REFUSALS.get(`${cause.code} ${cause.message}`) : undefined;
  if (relay) return relay;
  const code =
    cause instanceof SlackApiError || cause instanceof DiscordApiError || cause instanceof TelegramCallError
      ? cause.code
      : "no_answer";
  return `The platform refused the call: ${code}. Check the connection and place ids with openbot.messaging_list_places.`;
}

function roleName(name: string): string {
  if (name.length <= MESSAGING_LIMITS.roleName) return name;
  const cut = name.slice(0, MESSAGING_LIMITS.roleName);
  return /[\uD800-\uDBFF]$/u.test(cut) ? cut.slice(0, -1) : cut;
}

function isQuietAnswer(answer: string): boolean {
  return isQuietLine(answer) || isQuietLine(answer.trim().split("\n").at(-1) ?? "");
}

function isQuietLine(text: string): boolean {
  return text.trim().replace(/^[`*_"']+|[`*_"'.]+$/g, "") === QUIET_ANSWER;
}

function token(): string {
  return randomBytes(16).toString("hex");
}

function legacyFinalStatus(final: PendingFinal): MessagingStatusKey {
  if (final.reaction === "stopped" || final.text === sourceText("status.messaging.stopped")) return "stopped";
  if (final.text === sourceText("status.messaging.noAnswer")) return "noAnswer";
  if (final.reaction === "done") return "delegated";
  return "failed";
}

function cleanStatusTexts(texts?: Partial<MessagingStatusTexts>): MessagingStatusTexts {
  const clean = (key: MessagingStatusKey) =>
    redactPostText(texts?.[key] ?? "")
      .replace(MENTION_MARKERS, "")
      .trim()
      .slice(0, MESSAGING_STATUS_LIMIT);
  return {
    working: clean("working"),
    queued: clean("queued"),
    busy: clean("busy"),
    delegated: clean("delegated"),
    stopped: clean("stopped"),
    failed: clean("failed"),
    noAnswer: clean("noAnswer"),
  };
}

function finalPost(
  activity: Exclude<MessagingActivity, { type: "started" | "progress" }>,
  delegated: (onlyThisMessage: boolean) => string | null,
  quiet: boolean,
  answerOnly: boolean,
  sendsFiles: boolean,
  whatsapp: WhatsAppConnect | null,
): PendingFinal {
  const reacts = activity.type === "cancelled" || !activity.followUp;
  if (activity.type === "cancelled" || activity.status === "interrupted")
    return {
      answer: false,
      status: "stopped",
      text: quiet || answerOnly ? "" : sourceText("status.messaging.stopped"),
      reaction: reacts ? "stopped" : null,
    };
  if (activity.status === "failed" && whatsapp)
    return whatsAppFailurePost(
      activity.reason,
      reacts,
      whatsapp.failureDestination(activity.link.connectionId, activity.link.platformChannelId),
    );
  if (activity.status === "failed")
    return {
      answer: false,
      status: "failed",
      text: quiet ? "" : (activity.reason ?? sourceText("status.messaging.failed")),
      reaction: reacts ? "failed" : null,
    };
  const reaction = reacts ? "done" : null;
  const quietHandoff =
    whatsapp &&
    !quiet &&
    !answerOnly &&
    !activity.followUp &&
    !activity.teammateRequest &&
    activity.answer &&
    isQuietAnswer(activity.answer)
      ? delegated(true)
      : null;
  if (quietHandoff) return { answer: false, text: quietHandoff, status: "delegated", reaction };
  if (activity.answer && isQuietAnswer(activity.answer) && whatsapp)
    return { answer: false, text: "", reaction: null, ...(reacts ? { clearsReceived: true } : {}) };
  if (
    activity.answer &&
    (isQuietAnswer(activity.answer) || (activity.teammateRequest && RESULT_REPORT.test(activity.answer)))
  )
    return { answer: false, text: "", reaction };
  if (activity.answer) return { answer: true, text: redactPostText(activity.answer), reaction };
  if (answerOnly || activity.teammateRequest) return { answer: false, text: "", reaction };
  const delegatedText = activity.followUp ? null : delegated(false);
  if (delegatedText) return { answer: false, text: delegatedText, status: "delegated", reaction };
  if (sendsFiles && activity.files.length) return { answer: false, text: "", reaction };
  return { answer: false, status: "noAnswer", text: sourceText("status.messaging.noAnswer"), reaction };
}

function filteredRecent(
  adapter: MessagingAdapter,
  platformChannelId: string,
  threadKey: string | null,
  limit: number,
  filter: HistoryFilter,
): Effect.Effect<RecentMessages, MessagingAdapterError> {
  if (adapter.searchesHistory || (!filter.query && !filter.before))
    return adapter.recent(platformChannelId, threadKey, limit, filter);
  return adapter.recent(platformChannelId, threadKey, limit).pipe(
    Effect.map((recent) => ({
      messages: recent.messages.filter((entry) => matchesHistoryFilter(entry, filter)),
      note: [recent.note, `query and before searched only the newest ${limit} messages.`].filter(Boolean).join(" "),
    })),
  );
}

export class MessagingOperationFailed extends Schema.TaggedError<MessagingOperationFailed>()(
  "MessagingOperationFailed",
  {
    cause: Schema.Defect(),
  },
) {}

const {
  io: messagingIo,
  sync: messagingStep,
  rewrap: toMessagingOperationFailed,
} = causeHelpers(MessagingOperationFailed);

type WhatsAppAgentErrorKey =
  | "error.messaging.whatsappAgentAgentMissing"
  | "error.messaging.whatsappAgentTokenRefused"
  | "error.messaging.whatsappAgentUnreachable"
  | "error.messaging.whatsappAgentLimit";

function messagingFailure(key: WhatsAppAgentErrorKey): Effect.Effect<never, MessagingOperationFailed> {
  return Effect.fail(new MessagingOperationFailed({ cause: new Error(sourceText(key)) }));
}
