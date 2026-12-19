import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { readFile, rm, stat } from "node:fs/promises";
import { resolve } from "node:path";
import {
  CLIENT_METHODS,
  type ClientSideConnection,
  type ContentBlock,
  type CreateElicitationRequest,
  type CreateElicitationResponse,
  type ElicitationContentValue,
  type InitializeResponse,
  type LoadSessionRequest,
  type LoadSessionResponse,
  type McpServer,
  type PermissionOption,
  PROTOCOL_METHODS,
  type PromptResponse,
  RequestError,
  type RequestPermissionRequest,
  type RequestPermissionResponse,
  type ResumeSessionRequest,
  type ResumeSessionResponse,
  type SessionConfigOption,
  type SessionNotification,
  type SessionUpdate,
  type ToolCallLocation,
} from "@agentclientprotocol/sdk";
import { agentProviderName } from "@openbot/contracts/agent-providers";
import { attachmentMimeTypeForName } from "@openbot/contracts/attachment-files";
import {
  type AgentSessionSettingsSnapshot,
  type AgentSessionSettingValue,
  COMPUTER_USE_MCP_SERVER_ID,
  type McpServerConfig,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isBoolean, isString } from "@openbot/contracts/runtime-values";
import { type SourceMessages, sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, redactText } from "@openbot/logging";
import { type CauseCode, classifyFailure, httpStatusCause, structuredCause } from "@openbot/telemetry";
import { classifyUserError } from "@openbot/user-errors";
import { Deferred, Effect, Exit, Fiber, Option, Result, Scope, Semaphore } from "effect";
import {
  AcpConfiguration,
  type AcpModel,
  currentModelFromSessionSetup,
  modelsFromSessionSetup,
} from "./acp-configuration";
import { AcpConnection, type AcpConnectionOptions } from "./acp-connection";
import {
  type AcpCompactionNotice,
  type AcpConnectionFailure,
  type AcpCustomEndpoint,
  type AcpFlavor,
  type AcpMcpServerFailure,
  type AcpReplyEvent,
  type AcpRetryCause,
  type AcpRetryNotice,
  PARTIAL_LIST_RECHECK_MS,
} from "./acp-flavor";
import {
  foldAcpSubagentTool,
  foldOpenCodeChildUpdate,
  markOpenCodeBackground,
  noteOpenCodeLaunch,
  OPENCODE_CHILD_SESSION_UPDATES,
  OPENCODE_CHILD_UPDATE_METHOD,
  type OpenCodeLaunches,
} from "./agent/acp-subagent-updates";
import {
  BACKGROUND_WAKE_NOTE,
  geminiCommandSteerNote,
  isTurnContextBlock,
  SELF_WAKE_NOTE,
  SESSION_RELOAD_NOTE,
  withoutTurnContext,
} from "./agent/developer-instructions";
import type { GeneratedMediaKind } from "./agent/image-generation";
import type { ImageFitter } from "./agent/image-reader";
import { acpPlanSteps, acpToolPlanSteps, PLAN_UPDATED_METHOD, type PlanUpdateStep } from "./agent/plan-updates";
import { acpElicitationQuestions, elicitationValue, isElicitationChoiceAnswer } from "./agent/prompts";
import {
  isMcpSessionClosingDiagnostic,
  MCP_PROVIDER_FAILURE_TEXT,
  mcpProviderFailureKind,
} from "./agent/provider-diagnostics";
import { ROUTINE_NO_UPDATE_TOOL } from "./agent/routine-quiet-runs";
import {
  endSubagentTurn,
  newSubagentState,
  SUBAGENTS_UPDATED_METHOD,
  type SubagentChange,
  stopSubagents,
} from "./agent/subagent-updates";
import { toolProgressText } from "./agent/thread-items";
import {
  visibleDynamicTools,
  withCatalogTools,
  withChannelTools,
  withCompactDiscoveryTools,
} from "./agent/tool-catalog";
import { TurnContext } from "./agent/turn-context";
import {
  AgentProcessExitError,
  type AgentProvider,
  type DiagnosticOrigin,
  ProviderSessionBusyError,
  ProviderSessionOpenTimedOutError,
  ProviderStoppedError,
  ProviderTurnActiveError,
  processStoppedTurnText,
} from "./agent-client";
import { type AgentCliInfo, cliPathEnvironment, compareReleases, isVersion, olderVersion } from "./cli";
import { runCauseEffect } from "./effect-boundary";
import {
  encodedAfterProvider,
  encodedModelId,
  providerModelValue,
  providerModelValueAfterProvider,
} from "./encoded-model-id";
import { IdleThreadPool } from "./idle-thread-pool";
import { imageMimeTypeOfBytes } from "./image-size";
import { LeadingThoughtSplitter, splitLeadingThought } from "./leading-thought";
import { type DynamicToolNamespace, LocalMcpBridge, type LocalMcpSession } from "./local-mcp-bridge";
import type { McpToolArguments } from "./mcp-probe";
import {
  type AcpMcpServer,
  acpMcpServerName,
  acpMcpServers,
  agentMcpServers,
  computerUseParam,
  MCP_RECONNECT_HEADER,
  type McpDropReporter,
  type McpEndpointSource,
  type McpReconnectSource,
  type McpServerSource,
  type McpToolRuntimeSource,
  mcpAgentParam,
  type UsableMcpServer,
  usableMcpServers,
} from "./mcp-provider-shapes";
import { type RelayedMcpToolOutcome, type StdioMcpRelay, startStdioMcpRelay } from "./mcp-stdio-relay";
import { McpToolCheck } from "./mcp-tool-check";
import { PendingServerRequests } from "./pending-server-requests";
import type { SpawnTarget } from "./process-confinement";
import {
  type AccountRateLimitsReadResult,
  type AppServerNotification,
  type AppServerRequest,
  type DynamicToolResult,
  getArray,
  getRecord,
  getString,
  isRecord,
  PROVIDER_STOPPED_WAITING,
  type RequestId,
  type ResponseDecoder,
  type RpcError,
  type ThreadItem,
} from "./protocol";
import {
  type ProviderClientOperationError,
  ProviderSignInError,
  providerCall,
  providerFailure,
  providerResult,
  providerSync,
  requiredString,
  toProviderClientOperationError,
} from "./provider-client-effects";
import type {
  ProviderHistoryConsumer,
  ProviderHistoryFragment,
  ProviderHistoryRequest,
  ReadProviderHistory,
} from "./provider-history";
import { TimeoutError } from "./with-timeout";

const logger = createOpenBotLogger("acp-client");

const RESTORE_LIST_RETRY_MS = 500;

const RESTORE_START_RETRY_MS = 2_000;

const SESSION_SIGN_IN_RETRY_MS = 2_000;

const SESSION_LIST_PAGES = 50;

const UNCLAIMED_MCP_FAILURE_MS = 60_000;
const UNCLAIMED_MCP_FAILURE_LIMIT = 50;

const ACP_HISTORY_REPLAY_QUEUE_LIMIT = 256;
const ACP_UNSAVED_HISTORY_LIMIT = 8;

const ACP_PROMPT_AUDIO_BASE64_BYTES = 19 * 1024 * 1024;

const ACP_PROMPT_MEDIA_BASE64_BYTES = 24 * 1024 * 1024;

const ACP_PROMPT_IMAGE_FIT_BYTES = 1024 * 1024;

const ACP_TURN_STALL_MS = 5 * 60_000;

const ACP_COMPACTION_STALL_MS = 60 * 60_000;

const ACP_MODEL_RETRY_GRACE = 1.2;

const ACP_FIRST_UPDATE_MS = 3 * 60_000;

const ACP_STEER_FIRST_UPDATE_WAIT_MS = 10_000;

const MCP_TOOL_CALL_ANSWER_MARGIN_MS = 15_000;

const SILENT_PROMPT = Symbol("silent prompt");

const SESSION_STATE_UPDATES: ReadonlySet<SessionUpdate["sessionUpdate"]> = new Set([
  "available_commands_update",
  "current_mode_update",
  "session_info_update",
  "user_message_chunk",
]);

const PROMPT_CONFIRMING_UPDATES: ReadonlySet<SessionUpdate["sessionUpdate"]> = new Set([
  "user_message_chunk",
  "agent_message_chunk",
  "agent_thought_chunk",
  "tool_call",
  "tool_call_update",
]);

const MODEL_RETRY_STATUS = {
  unreachable: "status.provider.modelRetryUnreachable",
  outOfMemory: "status.provider.modelRetryOutOfMemory",
  serverError: "status.provider.modelRetryServerError",
  rateLimited: "status.provider.modelRetryRateLimited",
} as const satisfies Record<AcpRetryCause, keyof SourceMessages>;

const ENDPOINT_RETRY_STATUS = {
  notFound: "status.provider.endpointRetryNotFound",
  refused: "status.provider.endpointRetryRefused",
  certificate: "status.provider.endpointRetryCertificate",
  unknown: "status.provider.endpointRetryUnreachable",
} as const satisfies Record<AcpConnectionFailure, keyof SourceMessages>;

const ACP_STOP_GRACE_MS = 10_000;

const ACP_REPEATED_TOOL_FAILURES = 5;

const ACP_REPEATED_STEPS = 8;

const ACP_REPEATED_STEP_CYCLE = 3;

const ACP_REPEATED_TEXT_MIN_LENGTH = 40;

const ACP_WAITING_TOOL = /(?:^|[^a-z])(?:sleep|wait|waiting|poll|polling|status)(?:[^a-z]|$)/iu;

const ACP_WAITING_COMMAND = /(?:^|[^a-z])(?:sleep|wait|poll)(?:[^a-z]|$)/iu;

const ACP_TOOL_IDENTIFIER = /^[\w-]+$/u;

const ACP_STEER_ANSWER_MS = 3_000;

const STEER_READ_UPDATES: ReadonlySet<string> = new Set(["agent_message_chunk", "agent_thought_chunk", "tool_call"]);

const OWN_REPLY_UPDATES: ReadonlySet<string> = new Set([...STEER_READ_UPDATES, "plan"]);

const ACP_MCP_LIST_MARGIN_MS = 1_000;

const ACP_SESSION_DELETE_MS = 3_000;

const ACP_BACKGROUND_POLL_MS = 2_000;

const ACP_BACKGROUND_WATCH_MS = 30 * 60_000;

const ACP_OWN_REPLY_WAIT_MS = 30_000;

const ACP_OWN_REPLY_SETTLE_MS = 3_000;

const ACP_OWN_REPLY_QUIET_MS = 2 * 60_000;

const ACP_WORK_HOLD_POLL_MS = 60_000;

const ACP_WORK_HOLD_MAX_MS = 4 * 60 * 60_000;

const idleStoppedSessions = new Set<string>();

type StoppedSessionPrompts = Pick<AcpThread, "instructionsSent" | "contextUsed" | "promptsSinceInstructions">;

const STOPPED_SESSION_PROMPTS_LIMIT = 200;

const stoppedSessionPrompts = new Map<string, StoppedSessionPrompts>();

const ACP_WORK_HOLD_QUIET_RELEASE_MS = 10 * 60_000;

const ACP_BACKGROUND_TURN_QUIET_MS = 15_000;

interface ShownTail {
  readonly text: string;
  readonly thought: string;
}

const EMPTY_SHOWN_TAIL: ShownTail = { text: "", thought: "" };

const ACP_STOPPED_OUTPUT_MS = 30_000;

const ACP_STALL_CHECK_MS = 60_000;

const ACP_SYSTEM_SLEEP_MIN_MS = 1_000;

function sleepMeasuringSystemSleep(ms: number): Effect.Effect<number> {
  return Effect.suspend(() => {
    const startedAt = Date.now();
    return Effect.sleep(ms).pipe(Effect.map(() => Date.now() - startedAt - ms));
  });
}

function skipSystemSleep(at: number, asleepMs: number): number {
  return asleepMs < ACP_SYSTEM_SLEEP_MIN_MS ? at : Math.min(Date.now(), at + asleepMs);
}

interface ClientEvents {
  notification: [notification: AppServerNotification];
  request: [request: AppServerRequest];
  exit: [error: Error];
  diagnostic: [message: string, origin?: DiagnosticOrigin];
}

type AcpEventReply = Omit<AcpReplyEvent, "sessionId">;

type RepeatedStepStop = "error.agent.toolLoopStopped" | "error.agent.repeatedStepStopped";

interface AcpStep {
  readonly id: string;
  readonly key: string;
  readonly output: string;
  readonly failed: boolean;
}

type AcpTextKind = "thought" | "commentary";

interface AcpTurn {
  id: string;
  startedAt: number;
  itemId: string;
  thoughtItemId: string;
  text: string;
  thought: string;
  thoughtStarted: boolean;
  thoughtPart: string | null;
  receivedOutput: boolean;
  promptConfirmed: boolean;
  reasoned: boolean;
  showedPlanOrCompaction: boolean;
  compactionRequested?: true;
  contextCompacted?: true;
  interruptedAnswer: string | null;
  providerError: string | null;
  signInLost: boolean;
  failureCause: CauseCode | null;
  stoppedByOpenBot: boolean;
  quietStop: boolean;
  refusedTool: boolean;
  needsFreshSession: boolean;
  accountLink: string | null;
  accountVerification: boolean;
  sessionLost: boolean;
  sdkFailureAt: number | null;
  retryNotices: string;
  eventReplies: AcpEventReply[];
  replyFailure: AcpEventReply | null;
  eventRetries: number;
  textToolCallAt: number | null;
  answerPaused: boolean;
  answerOptional: boolean;
  messages: ThreadItem[];
  toolNames: Map<string, string>;
  toolKinds: Map<string, string>;
  mediaKinds: Map<string, GeneratedMediaKind>;
  toolItems: Map<string, ThreadItem>;
  toolLocations: Map<string, ToolCallLocation[]>;
  unshownTools: Set<string>;
  heldToolFailures: Map<string, AcpToolCallUpdate>;
  attemptText: boolean;
  retriedAttemptItemId: string | null;
  waitTextItemId: string | null;
  approvedEdits: { id: string; paths: readonly string[] }[];
  approvedEditRuns: Map<string, string>;
  approvedEditsRan: Set<string>;
  recentSteps: AcpStep[];
  repeatedTexts: Map<AcpTextKind, { key: string; count: number }>;
  quietNoUpdate: boolean;
  stopped: boolean;
  readonly stop: AbortController;
  completing: boolean;
  task: Fiber.Fiber<void, ProviderClientOperationError> | null;
  readonly steerReplies: Deferred.Deferred<Result.Result<PromptResponse, ProviderClientOperationError>>[];
  lastPrompt: Deferred.Deferred<void> | null;
  readonly steerLock: Semaphore.Semaphore;
  readonly unreadSteers: Map<string, boolean>;
  lastActivityAt: number;
  modelRetries: number;
  answered: boolean;
  answer: Deferred.Deferred<void>;
  retrying?: "agent" | "model";
  compacting?: true;
  waitingOnUser: number;
  userAnswered: Deferred.Deferred<void> | null;
  openbotToolCalls: number;
  awaitingCommands: boolean;
  commandReplyPending: boolean;
  ownReply: "none" | "reported" | "open" | "ended";
  abandoned: boolean;
  stallCancel: "waiting" | "answered" | null;
  reportedCost: number | null;
  unprompted: boolean;
  textMessageId: string | null;
  textMessageStart: number;
  leadingThought: LeadingThoughtSplitter;
  steeredReplyId: string | null;
  readonly heldReplies: ThreadItem[];
  messageChunks: number;
  lastChunkAt: number | null;
  wake: boolean;
  beforeWakeEcho: SessionUpdate[] | null;
}

type AcpSessionRestore = Omit<LoadSessionRequest, "sessionId">;

interface SharedStdioRelay {
  launch: string;
  relay: Deferred.Deferred<StdioMcpRelay, ProviderClientOperationError>;
  replaced: Deferred.Deferred<StdioMcpRelay, ProviderClientOperationError>[];
  users: number;
}

interface RelayedMcpServers {
  own: readonly string[];
  byName: ReadonlyMap<string, StdioMcpRelay>;
}

interface AcpThread {
  id: string;
  cwd: string;
  developerInstructions: string;
  instructionsSent: string | null;
  contextUsed: number | null;
  promptsSinceInstructions: number;
  configOptions: SessionConfigOption[];
  currentModelId: string | null;
  mcp: LocalMcpSession;
  mcpListed: boolean;
  mcpSentAt: number;
  mcpDropped: boolean;
  relays: Effect.Effect<void>;
  relayed: RelayedMcpServers;
  activeTurn: AcpTurn | null;
  lastTurnId: string | null;
  needsResume: boolean;
  abandonedTurn: boolean;
  openPrompts: number;
  transport: AcpConnection | null;
  dynamicTools: DynamicToolNamespace[];
  workspaceRoots: string[];
  computerUse: boolean;
  agentId: string | null;
  idleRelease: ReturnType<typeof setTimeout> | null;
  idleSince: number;
  restore: AcpSessionRestore;
  shownIds: Set<string>;
  shownTail: ShownTail;
  backgroundUntil: number;
  backgroundSince: number;
  backgroundUpdatedAt: string | null;
  backgroundSkipUntil: number;
  promptUnconfirmed: boolean;
  backgroundReplay: Deferred.Deferred<void> | null;
  workHold: { since: number; changedAt: number; commands: Map<string, number> } | null;
  wakesAfterCommands: boolean;
  showsCommandWait: boolean;
  leftOutMcpServers: Map<McpServer, string>;
  throwaway: boolean;
  keepsHistory: boolean;
  unsavedHistory: ProviderHistoryFragment[];
}

type ReleasedAcpThread = Pick<
  AcpThread,
  | "cwd"
  | "developerInstructions"
  | "dynamicTools"
  | "workspaceRoots"
  | "computerUse"
  | "agentId"
  | "instructionsSent"
  | "contextUsed"
  | "promptsSinceInstructions"
  | "throwaway"
  | "unsavedHistory"
>;

export interface AcpHistoryPersistence {
  readonly read?: ReadProviderHistory;
  readonly complete?: (request: ProviderHistoryRequest) => Effect.Effect<boolean, ProviderClientOperationError>;
  readonly append?: (
    threadId: string,
    fragment: ProviderHistoryFragment,
  ) => Effect.Effect<void, ProviderClientOperationError>;
}

const ACP_SESSION_IDLE_RELEASE_MS = 5 * 60_000;

export const ACP_SESSION_PROCESS_START_TIMEOUT_MS = 180_000;

const ACP_INSTRUCTIONS_REFRESH_PROMPTS = 10;

const SLASH_COMMAND = /^\/[^\s/]+(?:\s|$)/u;
const COMPACT_COMMAND = "/compact";

const ACP_COMPACTION_CONTEXT_RATIO = 0.6;

const ACP_IDLE_SESSION_LIMIT = 1;

interface AcpProviderAccount {
  email: string | null;
  planType: string | null;
}

interface HistoryReplay {
  readonly consume: ProviderHistoryConsumer;
  readonly items: "none" | "full";
  readonly itemsById: Map<string, ThreadItem>;
  readonly queue: ProviderHistoryFragment[];
  readonly controller: AbortController;
  currentTurnId: string | null;
  currentUserMessageId: string | null;
  currentUserItemId: string | null;
  currentAgentItemId: string | null;
  currentThoughtPart: string | null;
  turnHasOutput: boolean;
  turnSequence: number;
  currentTurnStartedAt: number | undefined;
  hasUpdates: boolean;
  stopped: boolean;
  sourceDone: boolean;
  draining: boolean;
  done: Promise<void>;
  resolveDone: () => void;
  ended: Promise<void>;
  pending: number;
  error: unknown;
}

export const OPENBOT_ACP_CLIENT_CAPABILITIES = {
  fs: { readTextFile: false, writeTextFile: false },
  terminal: false,
  elicitation: { form: {} },
  session: { configOptions: { boolean: {} } },
} as const;

const PROMPT_SUGGESTIONS_UPDATE = "prompt_suggestions_update";

function promptSuggestionText(update: DynamicRecord | null): string | null {
  for (const suggestion of getArray(update, "suggestions")) {
    const blocks = getArray(suggestion, "prompt");
    if (!blocks.every((block) => getString(block, "type") === "text")) continue;
    const text = blocks.map((block) => getString(block, "text") ?? "").join("");
    if (text.trim()) return text;
  }
  return null;
}

export const OPENBOT_ACP_CLIENT_INFO = { name: "openbot", title: "OpenBot", version: "0.1.0" } as const;

const START_MODELS_PARAM = "openbotStartModels";

export function withStartModels(params: unknown): DynamicRecord {
  return { ...(isRecord(params) ? params : {}), [START_MODELS_PARAM]: true };
}

function ownReplyStep(update: SessionUpdate): "reported" | "open" | null {
  if (update.sessionUpdate === "tool_call_update")
    return update.status === "completed" || update.status === "failed" ? "reported" : null;
  return OWN_REPLY_UPDATES.has(update.sessionUpdate) ? "open" : null;
}

function ownReplyQuiet(turn: AcpTurn): boolean {
  const quietMs = turn.ownReply === "ended" ? ACP_OWN_REPLY_SETTLE_MS : ACP_OWN_REPLY_QUIET_MS;
  if (turn.waitingOnUser > 0 || Date.now() - turn.lastActivityAt < quietMs) return false;
  return [...turn.toolItems.values()].every((item) => item.toolKind === "execute");
}

function markAnswered(turn: AcpTurn): void {
  turn.answered = true;
  endAnswerWait(turn);
}

function endAnswerWait(turn: AcpTurn): void {
  Deferred.doneUnsafe(turn.answer, Effect.void);
}

function releaseUserWait(turn: AcpTurn): void {
  if (!turn.userAnswered) return;
  Deferred.doneUnsafe(turn.userAnswered, Effect.void);
  turn.userAnswered = null;
}

function asksForStartModels(params: unknown): boolean {
  return isRecord(params) && params[START_MODELS_PARAM] === true;
}

export interface AcpSavedSignInCheck {
  refusedAfterEmptyAnswer(model: string | null): Effect.Effect<"lasting" | "turn" | null>;
  refusedAtStart(): Effect.Effect<boolean>;
}

export interface AcpProviderOptions {
  provider: AgentProvider;
  promptSuggestions?: (() => boolean) | undefined;
  history?: AcpHistoryPersistence | undefined;
  label?: string;
  flavor: AcpFlavor;
  allowNoModels?: boolean;
  noModelsWhenSignedOut?: boolean;
  discoveryCwd?: () => string;
  additionalModels?: () => Effect.Effect<AcpModel[]>;
  modelName?: (id: string, name: string) => string;
  encodesModelIds?: "whole" | "afterProvider";
  customEndpoint?: (modelId: string | null) => AcpCustomEndpoint | null;
  localModel?: (modelId: string | null) => boolean;
  savedKey?: (modelId: string | null) => boolean;
  providerKeyStored?: (provider: string) => boolean;
  providerRefusalStatus?: (sessionId: string) => number | null;
  savedKeyShadowed?: () => boolean;
  redactValues?: () => readonly string[];
  profileGeneration?: boolean;
  mediaGeneration?: boolean;
  argv: readonly string[];
  env: Record<string, string>;
  extraEnv?: () => Record<string, string>;
  confine?(target: SpawnTarget): SpawnTarget;
  causeLine?: AcpConnectionOptions["causeLine"];
  privateTemp?: AcpConnectionOptions["privateTemp"];
  launchProcess?: AcpConnectionOptions["launchProcess"];
  hostedPlan?: boolean | undefined;
  signInMessage: string;
  servesModel?: ((modelId: string) => boolean) | undefined;
  mcpServers?: McpServerSource | undefined;
  fitImage?: ImageFitter | null | undefined;
  turnStallMs?: number;
  firstUpdateMs?: number;
  reportMcpDrops?: McpDropReporter | undefined;
  mcpToolRuntimes?: McpToolRuntimeSource | undefined;
  mcpEndpoint?: McpEndpointSource | undefined;
  mcpReconnect?: McpReconnectSource | undefined;
  authenticate?(
    connection: ClientSideConnection,
    initialization: InitializeResponse,
  ): Effect.Effect<void, ProviderClientOperationError>;
  savedKeyRefusedMessage?: () => string | null;
  savedKeyLimitMessage?: (detail: string, error?: unknown) => string | null;
  authBlockedMessage?: () => string | null;
  savedSignInCheck?: AcpSavedSignInCheck;
  diagnoseTurnFailure?(
    session: string,
    sentAt: number,
    requestCode?: number,
  ): Effect.Effect<{ causeCode: CauseCode; message: string } | null>;
  readAccount?(
    connection: ClientSideConnection,
  ): Effect.Effect<Partial<AcpProviderAccount>, ProviderClientOperationError>;
  readRateLimits?(
    connection: ClientSideConnection,
    model: string | null,
  ): Effect.Effect<AccountRateLimitsReadResult, ProviderClientOperationError>;
  steer?(
    connection: ClientSideConnection,
    message: { sessionId: string; messageId: string | null; blocks: ContentBlock[] },
  ): Effect.Effect<void, ProviderClientOperationError>;
  steers?(initialization: InitializeResponse): boolean;
  carriedSessionId?(sessionId: string): Effect.Effect<string | null, ProviderClientOperationError>;
}

export class AcpAgentClient extends EventEmitter<ClientEvents> {
  get contextCompaction(): "handoff" | "events" | "unsupported" {
    return this.#flavor.contextCompaction ?? "unsupported";
  }
  readonly compactsItself = (): boolean => this.#flavor.compactsItself === true;
  get provisionalAnswers(): boolean {
    return this.#flavor.streamAnswerBeforePromptReturns === true && !this.#flavor.promptOpenForBackgroundTasks;
  }
  get provider(): AgentProvider {
    return this.options.provider;
  }
  readonly mcpToolsFixedAtStart = (): boolean => this.#flavor.mcpToolsFixedAtStart === true;
  readonly threadOpen = (externalThreadId: string): boolean => this.#threads.has(externalThreadId);
  readonly carriedSessionId = (sessionId: string): Effect.Effect<string | null, ProviderClientOperationError> =>
    this.options.carriedSessionId?.(sessionId) ?? Effect.succeed(null);
  readonly quietAnswerMarker = (): boolean => this.#flavor.quietAnswerMarker === true;
  readonly catalogAsMcpTools = (): boolean => this.#flavor.catalogAsMcpTools === true;
  readonly sessionMcpServerName = (config: McpServerConfig, cwd: string): string =>
    acpMcpServerName(config, this.#ownMcpServerNames(cwd), this.#flavor.mcpServerName);
  readonly imageInput = (): boolean => this.#initialization?.agentCapabilities?.promptCapabilities?.image === true;
  readonly turnContext = true;
  readonly #turnContext = new TurnContext();
  readonly #flavor: AcpFlavor;
  readonly #transport: AcpConnection;
  readonly #configuration: AcpConfiguration;
  readonly #requestTimeoutMs: number;
  readonly #cli: AgentCliInfo;
  #probing = false;
  #promptAnswered = false;
  readonly #bridge = new LocalMcpBridge();
  readonly #sharedRelays = new Map<string, SharedStdioRelay>();
  #unclaimedMcpFailures: Array<AcpMcpServerFailure & { at: number }> = [];
  readonly #closedSessions = new Map<string, number>();
  readonly #threads = new IdleThreadPool<AcpThread, ReleasedAcpThread>({
    scope: () => this.#scope,
    releaseAfterMs: ACP_SESSION_IDLE_RELEASE_MS,
    idleLimit: ACP_IDLE_SESSION_LIMIT,
    canRelease: (thread) =>
      this.#loadsSessions &&
      (thread.transport !== null || this.#closesSessions) &&
      thread.backgroundUntil === 0 &&
      thread.workHold === null,
    snapshot: ({
      cwd,
      developerInstructions,
      dynamicTools,
      workspaceRoots,
      computerUse,
      agentId,
      instructionsSent,
      contextUsed,
      promptsSinceInstructions,
      throwaway,
      unsavedHistory,
    }) => ({
      cwd,
      developerInstructions,
      dynamicTools,
      workspaceRoots,
      computerUse,
      agentId,
      instructionsSent,
      contextUsed,
      promptsSinceInstructions,
      throwaway,
      unsavedHistory,
    }),
    dispose: (thread) => this.#closeSession(thread),
    reopen: (threadId, released) =>
      this.#startThread(
        {
          threadId,
          cwd: released.cwd,
          developerInstructions: released.developerInstructions,
          dynamicTools: released.dynamicTools,
          runtimeWorkspaceRoots: released.workspaceRoots,
          computerUse: released.computerUse,
          openbotAgentId: released.agentId ?? undefined,
        },
        true,
      ),
  });
  readonly #startingThreads = new Map<
    string,
    Deferred.Deferred<{ thread: { id: string } }, ProviderClientOperationError>
  >();
  readonly #openingSessionProcesses = new Set<AcpConnection>();
  readonly #historyReplays = new Map<string, HistoryReplay>();
  readonly #backgroundReplays = new Map<string, SessionUpdate[]>();
  readonly #openingTurns = new Map<string, number>();
  readonly #processWideTurnReleases = new WeakMap<AcpTurn, () => void>();
  #processWideTurnQueue: Promise<void> = Promise.resolve();
  #privateSession: { connection: ClientSideConnection; sessionId: string } | null = null;
  readonly #discardedSessions = new Set<string>();
  #privateAnswer: string[] | null = null;
  readonly #privatePromptLock = Semaphore.makeUnsafe(1);
  readonly #serverRequests = new PendingServerRequests((request) => this.emit("request", request));
  readonly #openQuestionToolCalls = new Map<string, AbortController>();
  readonly #openPermissionToolCalls = new Map<string, AbortController>();
  readonly #cancelledPermissionCalls = new Set<string>();
  #initialized: Deferred.Deferred<void, ProviderClientOperationError> | null = null;
  #scope = Scope.makeUnsafe();
  #mcpToolCheck: McpToolCheck | undefined;
  #initialization: InitializeResponse | null = null;
  #startTimeoutMs: number | null = null;
  #models: AcpModel[] = [];
  #firstModelListAt: number | null = null;
  #modelListSettled = false;
  #lastTurnStartedAt = 0;
  #signedIn = false;
  #mainSignInCheck: Deferred.Deferred<boolean> | null = null;
  readonly #subagents = newSubagentState();
  readonly #subagentThreads = new Map<string, string>();
  readonly #openCodeLaunches: OpenCodeLaunches = new Map();
  readonly #selfWakes = new WeakMap<AcpThread, { left: number; until: number; commands: string }>();

  constructor(
    cli: AgentCliInfo,
    requestTimeoutMs = 30_000,
    private readonly options: AcpProviderOptions,
  ) {
    super();
    this.#flavor = options.flavor;
    this.#cli = cli;
    this.#transport = this.#newTransport((error) => {
      this.#stopSubagents();
      this.emit("exit", error);
    });
    this.#requestTimeoutMs = requestTimeoutMs;
    this.#configuration = new AcpConfiguration({
      connection: () => this.#requireConnection(),
      scope: () => this.#scope,
      label: () => this.#label,
      provider: options.provider,
      requestTimeoutMs,
      discoveryCwd: options.discoveryCwd,
      processWideModel: options.flavor.processWideModel === true,
      setsConfigOnlyOnChange: options.flavor.setsConfigOnlyOnChange === true,
      modelSetUnsaved: options.flavor.modelSetUnsaved,
      modelNotOffered: options.flavor.modelNotOffered,
      listedModelRefused: options.flavor.listedModelRefused,
      modelConfigId: options.flavor.modelConfigId,
      configSetUnsaved: options.flavor.configSetUnsaved,
      configConflict: options.flavor.configConflict,
      keepProbeSession: () => options.flavor.closeKeepsSession === true && this.#supportsSessionResume,
      probeCloseDelayMs: options.flavor.probeCloseDelayMs,
      deletesSessions: () => this.#deletesSessions,
      discarded: (sessionId) => this.#discardedSessions.add(sessionId),
      effortCategories: options.flavor.effortCategories,
      stillStarting: options.flavor.stillStarting,
    });
  }

  #newTransport(exit: (error: Error) => void): AcpConnection {
    const permissionRequests: PermissionRequestCalls = new Map();
    return new AcpConnection({
      provider: this.options.provider,
      cli: this.#cli,
      argv: this.options.argv,
      env: this.options.env,
      extraEnv: this.options.extraEnv,
      confine: this.options.confine,
      causeLine: this.options.causeLine,
      privateTemp: this.options.privateTemp,
      launchProcess: this.options.launchProcess,
      label: () => this.#label,
      redact: (text) => this.#redact(text),
      consume: (message) => this.#consumeMessage(message, permissionRequests),
      diagnostic: (message, origin) => {
        const failedSession = this.options.flavor.sdkHarness?.failedSession(message);
        const failedTurn = failedSession ? this.#threads.get(failedSession)?.activeTurn : undefined;
        if (failedTurn && failedTurn.sdkFailureAt === null) failedTurn.sdkFailureAt = failedTurn.text.length;
        this.emit("diagnostic", message, origin);
      },
      exit,
      client: () => ({
        requestPermission: (params) =>
          runCauseEffect(
            this.#requestPermission(params).pipe(
              Effect.ensuring(Effect.sync(() => this.#forgetPermissionRequest(permissionRequests, params))),
            ),
          ),
        sessionUpdate: (params) => this.#sessionUpdate(params),
        createElicitation: (params) => runCauseEffect(this.#createElicitation(params)),
        extMethod: (method, params) =>
          runCauseEffect(
            method.replace(/^_/u, "") === this.#flavor.mcpElicitationMethod
              ? this.#requestMcpElicitation(params)
              : this.#requestUserInput(method, params),
          ),
        extNotification: (method, params) => this.#extNotification(method, params),
      }),
    });
  }

  readonly readHistory = Effect.fn("AcpAgentClient.readHistory")(function* (
    this: AcpAgentClient,
    request: ProviderHistoryRequest,
    consume: ProviderHistoryConsumer,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    const history = this.options.history;
    const reader = history?.read;
    const append = history?.append;
    const stored = request.providerOnly ? undefined : reader;
    const complete = history?.complete;
    if (request.providerOnly && complete && (yield* complete(request))) return;
    const durableReplay = append && reader;
    let storedStopped = false;
    const readStored = (storedRequest: ProviderHistoryRequest) =>
      reader
        ? reader(storedRequest, (fragment) =>
            consume(fragment).pipe(
              Effect.tap((continueReading) =>
                Effect.sync(() => {
                  storedStopped = !continueReading;
                }),
              ),
            ),
          )
        : Effect.void;
    if (stored && !durableReplay) {
      yield* readStored(request);
      if (storedStopped) return;
      if (complete && (yield* complete(request))) return;
    } else if (stored && durableReplay) {
      if (complete && (yield* complete(request))) {
        yield* readStored(request);
        return;
      }
    }
    if (!request.cwd) {
      if (stored && durableReplay) yield* readStored(request);
      return;
    }
    yield* this.#ensureInitializedEffect();
    if (this.#supportsSessionResume || !this.#loadsSessions) {
      if (stored && durableReplay) yield* readStored(request);
      return;
    }
    if (this.#openingTurns.has(request.threadId) || this.#threads.get(request.threadId)?.activeTurn) {
      if (stored && durableReplay) yield* readStored(request);
      return;
    }
    let resolveDone!: () => void;
    const done = new Promise<void>((resolve) => {
      resolveDone = resolve;
    });
    let resolveEnded!: () => void;
    const ended = new Promise<void>((resolve) => {
      resolveEnded = resolve;
    });
    const controller = new AbortController();
    const replay: HistoryReplay = {
      consume:
        durableReplay && append ? (fragment) => append(request.threadId, fragment).pipe(Effect.as(true)) : consume,
      items: request.items,
      itemsById: new Map(),
      currentTurnId: null,
      currentUserMessageId: null,
      currentUserItemId: null,
      currentAgentItemId: null,
      currentThoughtPart: null,
      turnHasOutput: false,
      turnSequence: 0,
      currentTurnStartedAt: undefined,
      hasUpdates: false,
      queue: [],
      controller,
      stopped: false,
      sourceDone: false,
      draining: false,
      done,
      resolveDone,
      ended,
      pending: 0,
      error: null,
    };
    this.#historyReplays.set(request.threadId, replay);
    try {
      try {
        providerResult(
          yield* Effect.result(
            this.#startThread(
              {
                threadId: request.threadId,
                cwd: request.cwd,
                includeTurns: request.items === "full",
                dynamicTools: visibleDynamicTools(this.provider),
              },
              true,
            ),
          ),
        );
      } catch (error) {
        if (error instanceof MissingAcpSessionError) {
          if (stored && durableReplay) yield* readStored(request);
          return;
        }
        return yield* providerFailure(error);
      }
      this.#finishHistoryTurn(replay);
      this.#finishHistoryReplay(replay);
      yield* Effect.promise(() => replay.done);
      if (replay.error) return yield* providerFailure(replay.error);
      if (durableReplay && (!request.providerOnly || replay.hasUpdates)) {
        yield* readStored({
          threadId: request.threadId,
          items: request.items,
          ...(request.cwd === undefined ? {} : { cwd: request.cwd }),
        });
      }
    } finally {
      controller.abort();
      if (!replay.sourceDone) this.#abortHistoryReplay(replay);
      this.#historyReplays.delete(request.threadId);
      resolveEnded();
      const thread = this.#threads.get(request.threadId);
      if (thread && !thread.activeTurn) yield* this.#threads.markIdle(thread);
    }
  });

  get #label(): string {
    return this.options.label ?? agentProviderName(this.provider);
  }

  #redact(text: string): string {
    let result = redactText(text);
    for (const value of this.options.redactValues?.() ?? []) {
      if (value.length < 4) continue;
      result = result.split(value).join("[redacted]");
    }
    return result;
  }

  #withFailureDetail(error: unknown): unknown {
    if (!(error instanceof RequestError) || failureDetail(error) === null) return error;
    return new RequestError(error.code, this.#redact(failureText(error).replace(/^RequestError:\s*/u, "")), error.data);
  }

  get running(): boolean {
    return this.#transport.running;
  }

  #notRunning(): ProviderStoppedError {
    return new ProviderStoppedError(this.#label, "ACP client is not running.");
  }

  start(): void {
    if (this.running) return;
    this.#scope = Scope.makeUnsafe();
    if (this.#flavor.mcpToolCheck) {
      this.#mcpToolCheck = new McpToolCheck(this.#flavor.mcpToolCheck, this.#scope, !!this.options.confine);
    }
    this.#promptAnswered = false;
    this.#transport.start();
  }

  markTurnsStoppedForShutdown(): void {
    for (const id of this.#threads.ids()) {
      const turn = this.#threads.get(id)?.activeTurn;
      if (!turn) continue;
      turn.stopped = true;
      turn.stop.abort();
    }
  }

  readonly stop = Effect.fn("AcpAgentClient.stop")(function* (
    this: AcpAgentClient,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    yield* this.#deleteThrowawaySessions();
    const leftovers = this.#leftoverSessionFiles();
    yield* this.#transport
      .stop(
        Effect.gen({ self: this }, function* () {
          this.#initialized = null;
          for (const replay of this.#historyReplays.values()) this.#abortHistoryReplay(replay);
          this.#historyReplays.clear();
          for (const [id, released] of this.#threads.releasedThreads()) this.#keepPrompts(id, released);
          const threads = this.#threads.clear();
          for (const thread of threads) this.#noteIdleStop(thread);
          for (const thread of threads) this.#keepStoppedPrompts(thread);
          for (const thread of threads) thread.mcp.close();
          yield* Effect.forEach(
            threads,
            (thread) => (thread.transport ? thread.transport.stop(Effect.void).pipe(Effect.ignore) : Effect.void),
            { concurrency: "unbounded", discard: true },
          );
          yield* Effect.forEach(
            this.#openingSessionProcesses,
            (transport) => transport.stop(Effect.void).pipe(Effect.ignore),
            { concurrency: "unbounded", discard: true },
          );
          yield* Effect.forEach(threads, (thread) => thread.relays, { concurrency: "unbounded", discard: true });
          this.#startingThreads.clear();
          this.#stopSubagents();
          this.#serverRequests.rejectAll("ACP session stopped.");
          this.#cancelledPermissionCalls.clear();
          yield* this.#bridge.close().pipe(toProviderClientOperationError);
        }),
      )
      .pipe(Effect.ensuring(Scope.close(this.#scope, Exit.void)));
    yield* Effect.forEach(
      leftovers,
      (path) => Effect.tryPromise(() => rm(path, { recursive: true, force: true })).pipe(Effect.ignore),
      { concurrency: "unbounded", discard: true },
    );
  }, Effect.uninterruptible);

  #leftoverSessionFiles(): readonly string[] {
    const ids = new Set(this.#discardedSessions);
    this.#discardedSessions.clear();
    const sessionFiles = this.#flavor.sessionFiles;
    if (!sessionFiles || this.#deletesSessions) return [];
    for (const id of this.#threads.ids()) if (this.#threads.get(id)?.throwaway) ids.add(id);
    if (this.#privateSession) ids.add(this.#privateSession.sessionId);
    const keptProbe = this.#configuration.takeKeptProbe();
    if (keptProbe) ids.add(keptProbe);
    return [...ids].flatMap((id) => sessionFiles(this.options.argv, id));
  }

  readonly #deleteThrowawaySessions = Effect.fn("AcpAgentClient.deleteThrowawaySessions")(function* (
    this: AcpAgentClient,
  ) {
    if (!this.#deletesSessions) return;
    const throwaway = [...this.#threads.ids()].flatMap((id) => {
      const thread = this.#threads.get(id);
      return thread?.throwaway ? [thread] : [];
    });
    yield* Effect.forEach(throwaway, (thread) => this.deleteThread(thread.id).pipe(Effect.ignore), {
      concurrency: "unbounded",
      discard: true,
    });
  });

  readonly readSessionSettings = Effect.fn("AcpAgentClient.readSessionSettings")(function* (
    this: AcpAgentClient,
    threadId: string,
  ): Effect.fn.Return<AgentSessionSettingsSnapshot, ProviderClientOperationError> {
    yield* this.#threads.wake(threadId).pipe(toProviderClientOperationError);
    const thread = yield* providerSync(() => this.#requireThread(threadId));
    return this.#configuration.sessionSettings(thread.configOptions);
  });

  readonly setSessionSetting = Effect.fn("AcpAgentClient.setSessionSetting")(function* (
    this: AcpAgentClient,
    threadId: string,
    configId: string,
    value: AgentSessionSettingValue,
  ): Effect.fn.Return<AgentSessionSettingsSnapshot, ProviderClientOperationError> {
    yield* this.#threads.wake(threadId).pipe(toProviderClientOperationError);
    let thread = yield* providerSync(() => this.#requireThread(threadId));
    if (thread.activeTurn) return yield* providerFailure(new Error(sourceText("error.provider.sessionSettingsBusy")));
    if (thread.needsResume && thread.transport && !thread.transport.running) {
      yield* this.#reopenThread(thread);
      thread = yield* providerSync(() => this.#requireThread(threadId));
    }
    const snapshot = yield* this.#configuration.set(thread, configId, value);
    this.#publishSessionSettings(thread);
    return snapshot;
  });

  #publishSessionSettings(thread: AcpThread): void {
    this.emit("notification", {
      method: "openbot/sessionSettings/updated",
      params: { threadId: thread.id, ...this.#configuration.sessionSettings(thread.configOptions) },
    });
  }

  #compacted(thread: AcpThread, compactionId?: string): void {
    if (thread.activeTurn) {
      markAnswered(thread.activeTurn);
      thread.activeTurn.showedPlanOrCompaction = true;
      thread.activeTurn.contextCompacted = true;
    }
    this.#contextCompacted(thread, compactionId);
  }

  #contextCompacted(thread: AcpThread, compactionId?: string): void {
    thread.instructionsSent = null;
    this.#turnContext.noteCompaction(thread.id);
    this.emit("notification", {
      method: "openbot/context-compaction",
      params: { threadId: thread.id, status: "completed", ...(compactionId ? { compactionId } : {}) },
    });
  }

  #agentCompaction({ sessionId, status }: AcpCompactionNotice): void {
    const thread = this.#threads.get(sessionId);
    if (!thread) return;
    const turn = thread.activeTurn;
    const turnOpen = turn !== null && !turn.completing && !turn.stopped;
    if (turnOpen) {
      turn.lastActivityAt = Date.now();
      if (status === "running") turn.compacting = true;
      else delete turn.compacting;
    } else if (status === "running") return;
    if (status === "completed") this.#contextCompacted(thread);
    else this.emit("notification", { method: "openbot/context-compaction", params: { threadId: thread.id, status } });
  }

  releaseIdleThreads(): Effect.Effect<void, ProviderClientOperationError> {
    return this.#threads.releaseIdle();
  }

  readonly releaseQuietBackgroundThreads = Effect.fn("AcpAgentClient.releaseQuietBackgroundThreads")(function* (
    this: AcpAgentClient,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    if (!this.#loadsSessions) return;
    const now = Date.now();
    const closed = yield* this.#threads.releaseWhere(
      (thread) =>
        thread.workHold !== null &&
        (thread.transport !== null || this.#closesSessions) &&
        now - thread.workHold.changedAt >= ACP_WORK_HOLD_QUIET_RELEASE_MS,
    );
    for (const thread of closed)
      logger.warn("Closed an ACP session with quiet running work, because memory is low.", {
        provider: this.provider,
        threadId: thread.id,
      });
  });

  canReleaseProcess(): boolean {
    if (this.#threads.ids().next().done) return true;
    if (this.runsBackgroundWork()) return false;
    return this.#supportsSessionResume || this.#loadsSessions;
  }

  runsBackgroundWork(): boolean {
    return this.backgroundWorkThreads().length > 0;
  }

  backgroundWorkThreads(): string[] {
    return [...this.#threads.ids()].filter((id) => {
      const thread = this.#threads.get(id);
      return thread && (thread.workHold || this.#heldByBackgroundSubagent(thread) || this.#watchesBackground(thread));
    });
  }

  runsTurn(externalThreadId: string, turnId: string): boolean {
    return this.#openingTurns.has(externalThreadId) || this.#threads.get(externalThreadId)?.activeTurn?.id === turnId;
  }

  callRelayedMcpTool(
    externalThreadId: string,
    config: McpServerConfig,
    tool: string,
    args: McpToolArguments,
  ): Effect.Effect<RelayedMcpToolOutcome | null> {
    return this.#relayFor(externalThreadId, config)?.callTool(tool, args) ?? Effect.succeed(null);
  }

  relaysMcpServer(externalThreadId: string, config: McpServerConfig): boolean {
    return this.#relayFor(externalThreadId, config) !== undefined;
  }

  #relayFor(externalThreadId: string, config: McpServerConfig): StdioMcpRelay | undefined {
    const thread = this.#threads.get(externalThreadId);
    if (!thread || thread.relayed.byName.size === 0) return undefined;
    return thread.relayed.byName.get(acpMcpServerName(config, thread.relayed.own, this.#flavor.mcpServerName));
  }

  readonly releaseThread = Effect.fn("AcpAgentClient.releaseThread")(function* (
    this: AcpAgentClient,
    sessionId: string,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    this.#threads.forget(sessionId);
    this.#turnContext.forget(sessionId);
    stoppedSessionPrompts.delete(this.#stoppedPromptsKey(sessionId));
    const thread = this.#threads.get(sessionId);
    if (thread) {
      this.#showCommandWait(thread, false);
      yield* this.#threads.close(thread).pipe(toProviderClientOperationError);
    }
    idleStoppedSessions.delete(sessionId);
  });

  readonly deleteThread = Effect.fn("AcpAgentClient.deleteThread")(function* (
    this: AcpAgentClient,
    sessionId: string,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    if (!this.#deletesSessions) return;
    const thread = this.#threads.get(sessionId);
    const connection = thread?.transport ? thread.transport.connection : this.#transport.connection;
    if (!connection) return;
    yield* providerCall(() => connection.deleteSession({ sessionId })).pipe(
      Effect.timeout(ACP_SESSION_DELETE_MS),
      Effect.mapError(providerFailure),
    );
  });

  #forgetMissingSession(sessionId: string): void {
    this.#threads.forget(sessionId);
    this.#turnContext.forget(sessionId);
    stoppedSessionPrompts.delete(this.#stoppedPromptsKey(sessionId));
    idleStoppedSessions.delete(sessionId);
    const thread = this.#threads.get(sessionId);
    if (!thread) return;
    this.#threads.detach(thread);
    this.#stopThreadSubagents(thread.id);
    thread.mcp.close();
    Effect.runFork(
      thread.transport
        ? thread.transport.stop(Effect.void).pipe(Effect.ignore, Effect.andThen(thread.relays))
        : thread.relays,
    );
  }

  readonly #closeSession = Effect.fn("AcpAgentClient.closeSession")(function* (
    this: AcpAgentClient,
    thread: AcpThread,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    this.#markSessionClosed(thread.id);
    this.#noteIdleStop(thread);
    this.#stopThreadSubagents(thread.id);
    thread.mcp.close();
    if (thread.transport) return yield* thread.transport.stop(Effect.void).pipe(Effect.ensuring(thread.relays));
    yield* thread.relays;
    yield* providerCall(() =>
      this.#transport.connection?.closeSession({ sessionId: thread.id, ...this.#forcedClose }).catch(() => undefined),
    );
  });

  #stoppedPromptsKey(sessionId: string): string {
    return `${this.provider}\u0000${this.options.argv[0] ?? ""}\u0000${sessionId}`;
  }

  #keepStoppedPrompts(thread: AcpThread): void {
    if (thread.activeTurn || thread.promptUnconfirmed) return;
    this.#keepPrompts(thread.id, thread);
  }

  #keepPrompts(sessionId: string, state: StoppedSessionPrompts & Pick<AcpThread, "throwaway">): void {
    if (!this.#flavor.reopenKeepsPrompts || state.throwaway || state.instructionsSent === null) return;
    const key = this.#stoppedPromptsKey(sessionId);
    stoppedSessionPrompts.delete(key);
    stoppedSessionPrompts.set(key, {
      instructionsSent: state.instructionsSent,
      contextUsed: null,
      promptsSinceInstructions: state.promptsSinceInstructions,
    });
    for (const oldest of stoppedSessionPrompts.keys()) {
      if (stoppedSessionPrompts.size <= STOPPED_SESSION_PROMPTS_LIMIT) break;
      stoppedSessionPrompts.delete(oldest);
    }
  }

  #noteIdleStop(thread: AcpThread): void {
    if (!this.#flavor.restartNoticeOnReload || thread.activeTurn) return;
    if (thread.workHold !== null || thread.backgroundUntil !== 0 || this.#heldByBackgroundSubagent(thread)) return;
    idleStoppedSessions.add(thread.id);
  }

  #markSessionClosed(sessionId: string): void {
    const now = Date.now();
    for (const [id, at] of this.#closedSessions)
      if (now - at >= UNCLAIMED_MCP_FAILURE_MS) this.#closedSessions.delete(id);
    this.#closedSessions.set(sessionId, now);
  }

  #closedRecently(sessionId: string): boolean {
    const at = this.#closedSessions.get(sessionId);
    return at !== undefined && Date.now() - at < UNCLAIMED_MCP_FAILURE_MS;
  }

  readonly readUsageText = Effect.fn("AcpAgentClient.readUsageText")(function* (
    this: AcpAgentClient,
    _model: string,
    prompt: string,
  ): Effect.fn.Return<string | null, ProviderClientOperationError> {
    if (!this.running) return yield* providerFailure(this.#notRunning());
    yield* this.#ensureInitializedEffect();
    if (!this.#signedIn) return null;
    const answer = yield* this.#privatePromptLock.withPermit(
      this.#privatePromptOnce(prompt).pipe(
        Effect.timeoutOrElse({
          duration: this.#requestTimeoutMs,
          orElse: () =>
            Effect.fail(providerFailure(new TimeoutError(`${this.#label} request timed out: usage prompt`))),
        }),
      ),
    );
    return this.#redact(answer).trim() || null;
  });

  readonly #privatePromptOnce = Effect.fn("AcpAgentClient.privatePrompt")(function* (
    this: AcpAgentClient,
    text: string,
  ): Effect.fn.Return<string, ProviderClientOperationError> {
    const connection = yield* providerSync(() => this.#requireConnection());
    if (this.#privateSession?.connection !== connection) {
      if (this.#privateSession) this.#discardedSessions.add(this.#privateSession.sessionId);
      const { sessionId } = yield* providerCall(() =>
        connection.newSession({
          cwd: this.options.discoveryCwd?.() ?? process.cwd(),
          mcpServers: [],
          ...(this.#flavor.sessionMeta ? { _meta: this.#flavor.sessionMeta } : {}),
        }),
      );
      this.#privateSession = { connection, sessionId };
    }
    const { sessionId } = this.#privateSession;
    const answer: string[] = [];
    this.#privateAnswer = answer;
    return yield* providerCall(() => connection.prompt({ sessionId, prompt: [{ type: "text", text }] })).pipe(
      Effect.map(() => answer.join("")),
      Effect.onExit((exit) =>
        Effect.gen({ self: this }, function* () {
          this.#privateAnswer = null;
          if (!Exit.hasInterrupts(exit)) return;
          this.#discardedSessions.add(sessionId);
          this.#privateSession = null;
          yield* providerCall(() => connection.cancel({ sessionId })).pipe(Effect.ignore);
        }),
      ),
    );
  });

  readonly request = Effect.fn("AcpAgentClient.request")(function* <T>(
    this: AcpAgentClient,
    method: string,
    params: unknown,
    decoder: ResponseDecoder<T>,
    timeoutMs?: number,
  ): Effect.fn.Return<T, ProviderClientOperationError> {
    const sessionId = getString(params, "threadId");
    const transport = (sessionId ? this.#threads.get(sessionId)?.transport : null) ?? this.#transport;
    const ended = transport.ended;
    let result = yield* Effect.result(this.#requestEffect(method, params, decoder, timeoutMs));
    if (
      Result.isFailure(result) &&
      sessionId &&
      (method === "turn/start" || method === "thread/resume") &&
      (yield* this.#discardLostTurns(sessionId, result.failure.cause))
    )
      result = yield* Effect.result(this.#requestEffect(method, params, decoder, timeoutMs));
    try {
      return providerResult(result);
    } catch (error) {
      if (error instanceof TimeoutError)
        yield* Effect.forkIn(
          this.#endIfUnresponsive(sessionId ? this.#threads.get(sessionId) : undefined),
          this.#scope,
        );
      if (
        sessionId &&
        (method === "turn/start" || method === "thread/resume") &&
        !this.#threads.get(sessionId)?.transport &&
        !this.#threads.get(sessionId)?.activeTurn &&
        this.#flavor.lostServerUntilRestart?.(error)
      ) {
        logger.warn("An ACP agent lost the connection to its server.", {
          provider: this.provider,
          reason: this.#redact(failureText(error)),
        });
        yield* this.#endFailingProcess(sessionId, this.#serverLostEnd(), false);
        return yield* providerFailure(new Error(sourceText("error.provider.acpServerLost", { provider: this.#label })));
      }
      if (
        sessionId &&
        (method === "turn/start" ||
          (method === "thread/resume" && this.#flavor.restoreFailure?.(error, "resume") !== "confirm-missing")) &&
        !this.#threads.get(sessionId)?.activeTurn &&
        isSessionNotFound(error, sessionId, this.#flavor)
      ) {
        this.#forgetMissingSession(sessionId);
        return yield* providerFailure(new MissingAcpSessionError(`ACP session not found: ${sessionId}`, error));
      }
      if (
        error instanceof RequestError &&
        (method === "turn/start" ||
          method === "turn/steer" ||
          ((method === "thread/start" || method === "thread/resume") && failureDetail(error) !== null))
      ) {
        return yield* providerFailure(
          new RequestError(error.code, this.#redact(failureText(error).replace(/^RequestError:\s*/u, ""))),
        );
      }
      return yield* providerFailure(yield* transport.explainEnd(error, ended));
    }
  });

  readonly #requestEffect = Effect.fn("AcpAgentClient.request")(function* <T>(
    this: AcpAgentClient,
    method: string,
    params: unknown,
    decoder: ResponseDecoder<T>,
    timeoutMs?: number,
  ): Effect.fn.Return<T, ProviderClientOperationError> {
    if (!this.running) return yield* providerFailure(this.#notRunning());
    switch (method) {
      case "initialize":
        yield* this.#ensureInitializedEffect(timeoutMs);
        return yield* providerSync(() => decoder({}));
      case "account/read": {
        if (!this.#signedIn) return yield* providerSync(() => decoder({ account: null, requiresOpenaiAuth: false }));
        const account = yield* this.#readProviderAccountEffect(timeoutMs);
        return yield* providerSync(() =>
          decoder({
            account: { type: this.provider, email: account.email, planType: account.planType },
            requiresOpenaiAuth: false,
          }),
        );
      }
      case "account/rateLimits/read":
        yield* this.#ensureInitializedEffect();
        if (!this.#signedIn) return yield* providerSync(() => decoder({ rateLimits: null, rateLimitsByLimitId: null }));
        {
          const readRateLimits = this.options.readRateLimits;
          const response = readRateLimits
            ? yield* readRateLimits(this.#requireConnection(), this.#requestedModel(params)).pipe(
                Effect.timeoutOrElse({
                  duration: timeoutMs ?? this.#requestTimeoutMs,
                  orElse: () =>
                    Effect.fail(
                      providerFailure(new TimeoutError(`${this.#label} request timed out: account/rateLimits/read`)),
                    ),
                }),
                Effect.mapError((failure) => providerFailure(this.#withFailureDetail(failure.cause))),
              )
            : { rateLimits: null, rateLimitsByLimitId: null };
          return yield* providerSync(() => decoder(response));
        }
      case "model/list":
        yield* this.#ensureInitializedEffect();
        if (this.#signedIn && !asksForStartModels(params)) {
          const firstRead = this.#firstModelListAt === null;
          const listedSince = this.#firstModelListAt ?? Date.now();
          this.#firstModelListAt = listedSince;
          try {
            const models = providerResult(yield* Effect.result(this.#discoverModels(timeoutMs)));
            if (models.length === 0 && this.#flavor.keepModelsOnRefreshFailure && !this.options.allowNoModels)
              throw new Error(sourceText("error.provider.acpNoModels"));
            this.#models = models;
            if (Date.now() - listedSince >= PARTIAL_LIST_RECHECK_MS) this.#modelListSettled = true;
          } catch (error) {
            if (!this.#keepsModelsAfterFailedRefresh(firstRead) || isAuthenticationError(error))
              return yield* providerFailure(error);
            logger.warn("An ACP agent kept its last model list after a failed refresh.", {
              provider: this.provider,
              models: this.#models.length,
              reason: this.#redact(failureText(error)),
            });
          }
        }
        return yield* providerSync(() =>
          decoder({
            ...(this.#steerExtension || this.#steersByPrompt ? { steersTurns: true } : {}),
            ...(this.#hearsAudio(null) ? { hearsAudio: true } : {}),
            data: this.#models.map((model) => ({
              model: this.#listedModelId(model.id),
              ...(this.#hearsAudio(model.id) ? { hearsAudio: true } : {}),
              displayName: model.name,
              description: model.description,
              defaultReasoningEffort: model.defaultReasoningEffort,
              supportedReasoningEfforts: model.supportedReasoningEfforts.map((reasoningEffort) => ({
                reasoningEffort,
              })),
              ...(model.reasoningEffortConfigurable ? {} : { reasoningEffortConfigurable: false }),
            })),
          }),
        );
      case "plugin/list":
        return yield* providerSync(() => decoder({ marketplaces: [] }));
      case "thread/start":
      case "thread/resume": {
        const response = yield* this.#startThread(params, method === "thread/resume");
        const resumed = method === "thread/resume" && getString(params, "threadId") === response.thread.id;
        this.#turnContext.set(response.thread.id, params, resumed);
        return yield* providerSync(() => decoder(response));
      }
      case "thread/read": {
        const threadId = yield* providerSync(() => requiredString(params, "threadId"));
        const includeTurns = isRecord(params) && params.includeTurns === true;
        if (includeTurns) {
          const turns = new Map<string, { id: string; status?: string; startedAt?: number; items: ThreadItem[] }>();
          const seenItems = new Map<string, Set<string>>();
          const cwd = getString(params, "cwd");
          yield* this.readHistory(
            {
              threadId,
              items: "full",
              ...(cwd === null ? {} : { cwd }),
            },
            (fragment) =>
              Effect.sync(() => {
                let turn = turns.get(fragment.turnId);
                if (!turn) {
                  turn = { id: fragment.turnId, items: [] };
                  turns.set(fragment.turnId, turn);
                }
                if (fragment.status !== undefined) turn.status = fragment.status;
                if (fragment.startedAt !== undefined) turn.startedAt = fragment.startedAt;
                const ids = seenItems.get(fragment.turnId) ?? new Set<string>();
                for (const item of fragment.items) {
                  if (item.id && ids.has(item.id)) continue;
                  if (item.id) ids.add(item.id);
                  turn.items.push(item);
                }
                seenItems.set(fragment.turnId, ids);
                return true;
              }),
          );
          return yield* providerSync(() =>
            decoder({
              thread: {
                id: threadId,
                turns: [...turns.values()].reverse(),
              },
            }),
          );
        }
        yield* this.#readableThreadEffect(threadId, params);
        return yield* providerSync(() => decoder({ thread: { id: threadId, turns: [] } }));
      }
      case "turn/start": {
        const response = yield* this.#startTurnEffect(params);
        return yield* providerSync(() => decoder(response));
      }
      case "turn/steer": {
        const steer = this.#steerExtension;
        const byPrompt = this.#steersByPrompt;
        if (!steer && !byPrompt) return yield* providerFailure(new Error(sourceText("error.backend.steerUnsupported")));
        const threadId = yield* providerSync(() => requiredString(params, "threadId"));
        const thread = this.#threads.get(threadId);
        const blocks = yield* promptBlocksEffect(params, this.#promptMedia(thread?.currentModelId));
        const turn = thread?.activeTurn;
        if (!thread || !turn) return yield* providerFailure(new Error(sourceText("error.backend.steerTurnChanged")));
        const turnChanged = () =>
          thread.activeTurn !== turn ||
          turn.id !== getString(params, "expectedTurnId") ||
          turn.stopped ||
          turn.completing ||
          turn.stallCancel !== null ||
          turn.userAnswered !== null ||
          (!steer && (turn.unprompted || turn.waitingOnUser > 0));
        if (turnChanged()) return yield* providerFailure(new Error(sourceText("error.backend.steerTurnChanged")));
        if (!steer && !turn.answered)
          yield* Effect.raceFirst(
            Deferred.await(turn.answer),
            Effect.sleep(Math.min(this.options.firstUpdateMs ?? ACP_FIRST_UPDATE_MS, ACP_STEER_FIRST_UPDATE_WAIT_MS)),
          );
        if (turnChanged() || (!steer && !turn.answered))
          return yield* providerFailure(new Error(sourceText("error.backend.steerTurnChanged")));
        turn.quietNoUpdate = false;
        if (steer) yield* this.#steerSession(steer, thread, turn, getString(params, "clientUserMessageId"), blocks);
        else
          yield* turn.steerLock.withPermit(
            this.#steerByPrompt(thread, turn, blocks, isRecord(params) && params.steerDuringCommand === true),
          );
        turn.lastActivityAt = Date.now();
        turn.modelRetries = 0;
        return yield* providerSync(() => decoder({ turnId: turn.id }));
      }
      case "turn/interrupt": {
        const threadId = yield* providerSync(() => requiredString(params, "threadId"));
        const requestedTurnId = getString(params, "turnId");
        const notRunning = requestedTurnId === null ? {} : { turnActive: false };
        if (this.#threads.isReleased(threadId)) return yield* providerSync(() => decoder(notRunning));
        const thread = yield* providerSync(() => this.#requireThread(threadId));
        const turn = thread.activeTurn;
        if (!turn || (requestedTurnId !== null && requestedTurnId !== turn.id))
          return yield* providerSync(() => decoder(notRunning));
        turn.stopped = true;
        turn.stop.abort();
        endAnswerWait(turn);
        releaseUserWait(turn);
        const cancel = providerCall(() => this.#sessionConnection(thread).cancel({ sessionId: thread.id }));
        if (turn.unprompted) {
          turn.abandoned = true;
          yield* cancel.pipe(Effect.ignore);
          yield* this.#completeTurn(thread, turn, "interrupted", null);
        } else if (this.#flavor.cancelLocallyThenResume) {
          yield* cancel.pipe(Effect.ensuring(this.#abandonTurn(thread, turn, "interrupted", null)));
        } else {
          yield* Effect.forkIn(
            Effect.sleep(ACP_STOP_GRACE_MS).pipe(Effect.andThen(this.#abandonTurn(thread, turn, "interrupted", null))),
            this.#scope,
          );
          yield* cancel;
        }
        return yield* providerSync(() => decoder({}));
      }
      case "thread/compact/start": {
        if (this.#flavor.contextCompaction !== "events") return yield* providerSync(() => decoder({}));
        const threadId = yield* providerSync(() => requiredString(params, "threadId"));
        yield* this.#startTurnEffect({
          threadId,
          input: [{ type: "text", text: COMPACT_COMMAND }],
          answerOptional: true,
        });
        const turn = this.#threads.get(threadId)?.activeTurn;
        if (turn) turn.compactionRequested = true;
        return yield* providerSync(() => decoder({}));
      }
      default:
        return yield* providerFailure(new Error(`ACP adapter does not implement ${method}.`));
    }
  });

  notify(): void {}

  respond(id: RequestId, result: unknown): void {
    this.#serverRequests.resolve(id, result);
  }

  respondError(id: RequestId, error: RpcError): void {
    this.#serverRequests.reject(id, error);
  }

  readonly #ensureInitializedEffect: (timeoutMs?: number) => Effect.Effect<void, ProviderClientOperationError> =
    Effect.fn("AcpAgentClient.ensureInitialized")(function* (
      this: AcpAgentClient,
      timeoutMs?: number,
    ): Effect.fn.Return<void, ProviderClientOperationError> {
      if (this.#initialized) return yield* Deferred.await(this.#initialized);
      const initialized = Deferred.makeUnsafe<void, ProviderClientOperationError>();
      this.#initialized = initialized;
      const exit = yield* Effect.exit(this.#initialize(timeoutMs ?? this.#requestTimeoutMs));
      yield* Deferred.done(initialized, exit);
      return yield* exit;
    }, Effect.uninterruptible);

  readonly #readProviderAccountEffect = Effect.fn("AcpAgentClient.readProviderAccount")(function* (
    this: AcpAgentClient,
    timeoutMs?: number,
  ): Effect.fn.Return<AcpProviderAccount, ProviderClientOperationError> {
    const readAccount = this.options.readAccount;
    if (!readAccount) return { email: null, planType: null };
    try {
      const account = providerResult(
        yield* Effect.result(
          readAccount(this.#requireConnection()).pipe(
            Effect.timeoutOrElse({
              duration: timeoutMs ?? this.#requestTimeoutMs,
              orElse: () =>
                Effect.fail(providerFailure(new TimeoutError(`${this.#label} request timed out: account/read`))),
            }),
          ),
        ),
      );
      return { email: account.email ?? null, planType: account.planType ?? null };
    } catch {
      return { email: null, planType: null };
    }
  });

  #keepsModelsAfterFailedRefresh(firstRead: boolean): boolean {
    if (!this.#flavor.keepModelsOnRefreshFailure || this.#models.length === 0) return false;
    return !this.#flavor.partialModelsAtStart || firstRead || this.#modelListSettled;
  }

  readonly #discoverModels = Effect.fn("AcpAgentClient.discoverModels")(function* (
    this: AcpAgentClient,
    timeoutMs?: number,
  ): Effect.fn.Return<AcpModel[], ProviderClientOperationError> {
    const [listed, additional] = yield* Effect.all(
      [this.#configuration.discoverModels(timeoutMs), this.options.additionalModels?.() ?? Effect.succeed([])],
      { concurrency: "unbounded" },
    );
    if (listed.length === 0) return listed;
    const modelName = this.options.modelName;
    const named = modelName ? listed.map((model) => ({ ...model, name: modelName(model.id, model.name) })) : listed;
    const ids = new Set(named.map((model) => model.id));
    return [...named, ...additional.filter((model) => !ids.has(model.id))];
  });

  readonly #initialize = Effect.fn("AcpAgentClient.initialize")(function* (
    this: AcpAgentClient,
    timeoutMs: number,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    const connection = yield* providerSync(() => this.#requireConnection());
    const startTimeout = this.#startTimeout(timeoutMs);
    this.#startTimeoutMs = timeoutMs;
    this.#initialization = yield* this.#initializeConnection(connection).pipe(startTimeout);
    const initialization = this.#initialization;
    try {
      providerResult(
        yield* Effect.result(
          (this.options.authenticate?.(connection, initialization) ?? Effect.void).pipe(startTimeout),
        ),
      );
      let discovered = yield* Effect.result(this.#discoverModels(timeoutMs));
      if (Result.isFailure(discovered) && this.#signInUnusable(discovered.failure.cause))
        discovered = yield* Effect.result(this.#discoverModels(timeoutMs));
      const noModelsAfterRetry = this.#flavor.noModelsAfterRetry;
      if (noModelsAfterRetry && Result.isSuccess(discovered) && discovered.success.length === 0)
        discovered = yield* Effect.result(this.#discoverModels(timeoutMs));
      this.#models = providerResult(discovered);
      this.#firstModelListAt = null;
      this.#modelListSettled = false;
      if (this.#models.length === 0 && this.options.noModelsWhenSignedOut) {
        this.#signedIn = false;
        return;
      }
      if (this.#models.length === 0 && !this.options.allowNoModels) {
        throw new Error(noModelsAfterRetry?.() ?? sourceText("error.provider.acpNoModels"));
      }
      if (yield* this.options.savedSignInCheck?.refusedAtStart() ?? Effect.succeed(false)) {
        this.#models = [];
        this.#signedIn = false;
        return;
      }
      this.#signedIn = true;
    } catch (error) {
      if (isAuthenticationError(error)) {
        const keyRefused = this.options.savedKeyRefusedMessage?.();
        if (keyRefused) return yield* providerFailure(new ProviderSignInError({ message: keyRefused }));
        const blocked = this.options.authBlockedMessage?.();
        if (blocked) return yield* providerFailure(new Error(blocked));
        logger.warn("An ACP agent reported no sign-in.", {
          provider: this.provider,
          message: this.#redact(failureText(error)),
        });
        this.#signedIn = false;
        return;
      }
      const unusable = this.#signInUnusable(error);
      if (unusable) {
        logger.warn("An ACP agent could not use its sign-in.", {
          provider: this.provider,
          message: this.#redact(failureText(error)),
        });
        return yield* providerFailure(new ProviderSignInError({ message: unusable }));
      }
      const unreachable = error instanceof RequestError ? this.#flavor.startUnreachable?.(error) : null;
      if (unreachable) {
        logger.warn("An ACP agent could not reach its service.", {
          provider: this.provider,
          message: this.#redact(failureText(error)),
        });
        return yield* providerFailure(new Error(unreachable, { cause: error }));
      }
      return yield* providerFailure(this.#withFailureDetail(error));
    }
  });

  #signInUnusable(error: unknown): string | null {
    return error instanceof RequestError ? (this.#flavor.signInUnusable?.(error) ?? null) : null;
  }

  #startTimeout(timeoutMs: number) {
    return Effect.timeoutOrElse({
      duration: timeoutMs,
      orElse: () =>
        Effect.fail(
          providerFailure(
            new TimeoutError(
              sourceText("error.provider.acpStartTimedOut", {
                provider: this.#label,
                seconds: String(Math.round(timeoutMs / 1_000)),
              }),
            ),
          ),
        ),
    });
  }

  #initializeConnection(
    connection: ClientSideConnection,
  ): Effect.Effect<InitializeResponse, ProviderClientOperationError> {
    const flavorCapabilities = {
      ...OPENBOT_ACP_CLIENT_CAPABILITIES,
      ...this.#flavor.clientCapabilities,
    };
    const capabilities = this.options.promptSuggestions?.()
      ? {
          ...flavorCapabilities,
          session: { ...flavorCapabilities.session, promptSuggestions: {} },
        }
      : flavorCapabilities;
    return providerCall(() =>
      connection.initialize({
        protocolVersion: 1,
        clientCapabilities: this.#flavor.childSessionUpdates
          ? { ...capabilities, _meta: { [OPENCODE_CHILD_SESSION_UPDATES]: true } }
          : this.#flavor.clientMeta
            ? { ...capabilities, _meta: this.#flavor.clientMeta }
            : capabilities,
        clientInfo: this.#flavor.clientInfo ?? OPENBOT_ACP_CLIENT_INFO,
      }),
    );
  }

  readonly #startSessionProcess = Effect.fn("AcpAgentClient.startSessionProcess")(function* (
    this: AcpAgentClient,
    owner: () => AcpThread | null,
  ): Effect.fn.Return<AcpConnection, ProviderClientOperationError> {
    const transport: AcpConnection = this.#newTransport(() => {
      const thread = owner();
      if (thread?.transport !== transport) return;
      thread.needsResume = true;
      thread.workHold?.commands.clear();
    });
    this.#openingSessionProcesses.add(transport);
    const startTimeout = this.#startTimeout(
      Math.max(this.#startTimeoutMs ?? this.#requestTimeoutMs, ACP_SESSION_PROCESS_START_TIMEOUT_MS),
    );
    yield* Effect.gen({ self: this }, function* () {
      yield* providerSync(() => {
        if (!this.running) throw this.#notRunning();
        transport.start();
      });
      const connection = yield* providerSync(() => transport.requireConnection());
      const initialization = yield* this.#initializeConnection(connection).pipe(startTimeout);
      yield* (this.options.authenticate?.(connection, initialization) ?? Effect.void).pipe(startTimeout);
    }).pipe(
      Effect.catch((failure) => this.#explainSessionEnd(transport, failure.cause).pipe(Effect.flatMap(Effect.fail))),
      Effect.onExit((exit) => {
        if (Exit.isSuccess(exit)) return Effect.void;
        this.#openingSessionProcesses.delete(transport);
        return transport.stop(Effect.void).pipe(Effect.ignore);
      }),
    );
    return transport;
  });

  #stoppedBeforeStart(): ProviderStoppedError {
    return new ProviderStoppedError(
      this.#label,
      sourceText("error.provider.stoppedBeforeStart", { provider: this.#label }),
    );
  }

  readonly #mainConnectionSignedIn = Effect.fn("AcpAgentClient.mainConnectionSignedIn")(function* (
    this: AcpAgentClient,
  ): Effect.fn.Return<boolean> {
    const pending = this.#mainSignInCheck;
    if (pending) return yield* Deferred.await(pending);
    const check = Deferred.makeUnsafe<boolean>();
    this.#mainSignInCheck = check;
    return yield* Effect.result(this.#discoverModels()).pipe(
      Effect.map((discovered) => Result.isSuccess(discovered) || !isAuthenticationError(discovered.failure.cause)),
      Effect.onExit((exit) =>
        Effect.suspend(() => {
          if (this.#mainSignInCheck === check) this.#mainSignInCheck = null;
          return Deferred.succeed(check, Exit.isSuccess(exit) ? exit.value : true);
        }),
      ),
    );
  });

  #explainSessionEnd(
    transport: AcpConnection,
    error: unknown,
    serverLost = false,
  ): Effect.Effect<ProviderClientOperationError> {
    return transport.explainEnd(error, transport.ended, serverLost).pipe(
      Effect.catch(() => Effect.succeed(error)),
      Effect.map(providerFailure),
    );
  }

  #reopenThread(thread: AcpThread): Effect.Effect<{ thread: { id: string } }, ProviderClientOperationError> {
    return this.#startThread(
      {
        threadId: thread.id,
        cwd: thread.cwd,
        developerInstructions: thread.developerInstructions,
        dynamicTools: thread.dynamicTools,
        runtimeWorkspaceRoots: thread.workspaceRoots,
        computerUse: thread.computerUse,
        openbotAgentId: thread.agentId ?? undefined,
        model: thread.currentModelId,
      },
      true,
    );
  }

  #sessionConnection(thread: AcpThread): ClientSideConnection {
    return thread.transport ? thread.transport.requireConnection() : this.#requireConnection();
  }

  readonly #readableThreadEffect = Effect.fn("AcpAgentClient.readableThread")(function* (
    this: AcpAgentClient,
    id: string,
    params: unknown,
  ): Effect.fn.Return<AcpThread | null, ProviderClientOperationError> {
    const held = this.#threads.get(id);
    if (held) return yield* providerSync(() => held);
    if (!isRecord(params) || !getString(params, "cwd")) return null;
    const resuming = this.#startingThreads.has(id);
    try {
      providerResult(yield* Effect.result(this.#ensureInitializedEffect()));
      if (!this.#loadsSessions) return null;
      providerResult(
        yield* Effect.result(this.#startThread({ ...params, dynamicTools: visibleDynamicTools(this.provider) }, true)),
      );
    } catch (error) {
      if (!(error instanceof MissingAcpSessionError)) {
        this.emit("diagnostic", this.#redact(`ACP session load for a read failed: ${String(error)}`));
      }
      return null;
    }
    const thread = this.#threads.get(id) ?? null;
    if (thread && !resuming && thread.idleSince === 0 && !thread.activeTurn) yield* this.#threads.markIdle(thread);
    return yield* providerSync(() => thread);
  });

  get #loadsSessions(): boolean {
    return this.#initialization?.agentCapabilities?.loadSession === true;
  }

  get #closesSessions(): boolean {
    return Boolean(this.#initialization?.agentCapabilities?.sessionCapabilities?.close);
  }

  get #deletesSessions(): boolean {
    return this.#initialization?.agentCapabilities?.sessionCapabilities?.delete != null;
  }

  get #forcedClose(): { _meta?: { "cognition.ai/force": true } } {
    const meta = this.#initialization?.agentCapabilities?.sessionCapabilities?.close?._meta;
    return meta?.["cognition.ai/force"] === true ? { _meta: { "cognition.ai/force": true } } : {};
  }

  #promptMedia(modelId: string | null | undefined): PromptMedia {
    return {
      acceptsAudio: this.#hearsAudio(modelId),
      acceptsImages: this.imageInput(),
      fitImage: this.options.fitImage,
      base64Bytes: this.#flavor.promptMediaBase64Bytes ?? ACP_PROMPT_MEDIA_BASE64_BYTES,
    };
  }

  #hearsAudio(modelId: string | null | undefined): boolean {
    if (this.#initialization?.agentCapabilities?.promptCapabilities?.audio !== true) return false;
    const modelHearsAudio = this.#flavor.modelHearsAudio;
    return !modelHearsAudio || (typeof modelId === "string" && modelHearsAudio(modelId));
  }

  get #steerExtension(): AcpProviderOptions["steer"] {
    const { steer, steers } = this.options;
    if (!steers) return steer;
    return this.#initialization && steers(this.#initialization) ? steer : undefined;
  }

  get #steersByPrompt(): boolean {
    const capability = this.#flavor.steerByPromptCapability;
    const meta = this.#initialization?.agentCapabilities?._meta;
    if (capability !== undefined && isRecord(meta) && meta[capability] === true) return true;
    const since = this.#flavor.steerByPromptSince;
    const version = this.#initialization?.agentInfo?.version;
    return (
      since !== undefined && typeof version === "string" && isVersion(version) && compareReleases(version, since) >= 0
    );
  }

  #openBotToolsDropped(thread: AcpThread): boolean {
    const limit = this.#flavor.mcpConnectLimitMs;
    if (limit === undefined || !this.#supportsSessionResume || Date.now() - thread.mcpSentAt < limit) return false;
    if (thread.mcp.servers.length === 0 || thread.mcp.listedWithin(0, Number.POSITIVE_INFINITY)) return false;
    if (thread.mcp.dropped(thread.mcpSentAt, limit)) thread.mcpDropped = true;
    return thread.mcpDropped;
  }

  #listedInTime(mcp: LocalMcpSession, sentAt: number, waitedMs = 0): boolean {
    const limit = this.#flavor.mcpListLimit;
    const version = this.#initialization?.agentInfo?.version;
    if (
      !limit ||
      mcp.servers.length === 0 ||
      typeof version !== "string" ||
      !isVersion(version) ||
      compareReleases(version, limit.since) < 0
    )
      return true;
    return mcp.listedWithin(sentAt, Math.max(limit.ms + ACP_MCP_LIST_MARGIN_MS, waitedMs));
  }

  get #sessionProcesses(): boolean {
    if (this.#flavor.sessionProcesses) return true;
    const before = this.#flavor.sessionProcessesBefore;
    const version = this.#initialization?.agentInfo?.version;
    return before !== undefined && typeof version === "string" && olderVersion(version, before);
  }

  #handsOffComputerUse(usable: readonly UsableMcpServer[], given: readonly AcpMcpServer[]): boolean {
    if (!this.#flavor.computerUseSessionProcesses) return false;
    const names = new Set(given.map((server) => server.name));
    return usable.some(
      (server) =>
        server.config.id === COMPUTER_USE_MCP_SERVER_ID && server.error === undefined && names.has(server.config.name),
    );
  }

  get #supportsSessionResume(): boolean {
    if (this.#flavor.loadInsteadOfResume) return false;
    return this.#initialization?.agentCapabilities?.sessionCapabilities?.resume != null;
  }

  get #acceptsAdditionalDirectories(): boolean {
    return (
      this.#flavor.workspaceAsAdditionalDirectory === true ||
      this.#initialization?.agentCapabilities?.sessionCapabilities?.additionalDirectories != null
    );
  }

  #workspaceRootsChanged(thread: AcpThread, params: unknown): boolean {
    if (!this.#acceptsAdditionalDirectories || !isRecord(params) || !Array.isArray(params.runtimeWorkspaceRoots))
      return false;
    const roots = params.runtimeWorkspaceRoots.filter(isString);
    return roots.join("\n") !== thread.workspaceRoots.join("\n");
  }

  readonly #startThread = Effect.fn("AcpAgentClient.startThread")(function* (
    this: AcpAgentClient,
    params: unknown,
    resume: boolean,
  ): Effect.fn.Return<{ thread: { id: string } }, ProviderClientOperationError> {
    yield* this.#ensureInitializedEffect();
    if (!this.#signedIn) return yield* providerFailure(new Error(this.options.signInMessage));
    const requestedThreadId = getString(params, "threadId");
    if (!resume || !requestedThreadId) return yield* this.#openThreadWithModels(params, false);
    const held = this.#threads.get(requestedThreadId);
    const recovering = held && !held.activeTurn && held.needsResume;
    if (
      held &&
      !recovering &&
      !held.activeTurn &&
      (held.computerUse !== computerUseParam(params) || this.#workspaceRootsChanged(held, params))
    ) {
      yield* this.#threads.close(held).pipe(toProviderClientOperationError);
    } else if (held && !recovering) {
      held.developerInstructions = getString(params, "developerInstructions") ?? held.developerInstructions;
      held.agentId ??= mcpAgentParam(params);
      yield* this.#configuration.applyConfig(
        held,
        this.#requestedModel(params),
        getString(params, "effort"),
        this.#models,
      );
      return { thread: { id: requestedThreadId } };
    }
    const starting = this.#startingThreads.get(requestedThreadId);
    if (starting) return yield* Deferred.await(starting);
    const completion = Deferred.makeUnsafe<{ thread: { id: string } }, ProviderClientOperationError>();
    this.#startingThreads.set(requestedThreadId, completion);
    this.#closedSessions.delete(requestedThreadId);
    if (recovering && held.transport) yield* held.transport.stop(Effect.void).pipe(Effect.ignore);
    else if (
      (recovering && this.#closesSessions && !this.#supportsSessionResume && held.backgroundUntil === 0) ||
      (!held && this.#loadsSessions && this.#forcedClose._meta && !this.#threads.isReleased(requestedThreadId))
    ) {
      this.#stopThreadSubagents(requestedThreadId);
      yield* providerCall(() =>
        this.#requireConnection().closeSession({ sessionId: requestedThreadId, ...this.#forcedClose }),
      ).pipe(this.#backgroundTimeout("session/close"), Effect.ignore);
    }
    const exit = yield* Effect.exit(
      this.#openThreadWithModels(params, true).pipe(
        Effect.catchIf(
          (failure) => recovering === true && this.#refusedAsActive(held, params, failure),
          (failure) => (held ? this.#reopenActiveSession(held, params) : Effect.fail(failure)),
        ),
      ),
    );
    if (recovering && Exit.isSuccess(exit) && this.#threads.get(requestedThreadId) !== held) {
      held.mcp.close();
      yield* held.relays;
    }
    yield* Deferred.done(completion, exit);
    if (this.#startingThreads.get(requestedThreadId) === completion) this.#startingThreads.delete(requestedThreadId);
    return yield* exit;
  }, Effect.uninterruptible);

  #refusedAsActive(held: AcpThread | undefined, params: unknown, failure: ProviderClientOperationError): boolean {
    return (
      held !== undefined &&
      held.transport === null &&
      held.abandonedTurn &&
      held.computerUse === computerUseParam(params) &&
      !this.#workspaceRootsChanged(held, params) &&
      this.#flavor.sessionStillActive?.(failure.cause) === true
    );
  }

  readonly #reopenActiveSession = Effect.fn("AcpAgentClient.reopenActiveSession")(function* (
    this: AcpAgentClient,
    held: AcpThread,
    params: unknown,
  ): Effect.fn.Return<{ thread: { id: string } }, ProviderClientOperationError> {
    if (held.backgroundUntil !== 0) return yield* this.#keepActiveSession(held, params);
    this.#stopThreadSubagents(held.id);
    const connection = yield* providerSync(() => this.#requireConnection());
    yield* providerCall(() => connection.cancel({ sessionId: held.id })).pipe(Effect.ignore);
    yield* providerCall(() => connection.closeSession({ sessionId: held.id, ...this.#forcedClose })).pipe(
      this.#backgroundTimeout("session/close"),
      Effect.ignore,
    );
    return yield* this.#openThreadWithModels(params, true).pipe(
      Effect.catchIf(
        (failure) => this.#refusedAsActive(held, params, failure),
        () => this.#keepActiveSession(held, params),
      ),
    );
  });

  readonly #keepActiveSession = Effect.fn("AcpAgentClient.keepActiveSession")(function* (
    this: AcpAgentClient,
    held: AcpThread,
    params: unknown,
  ): Effect.fn.Return<{ thread: { id: string } }, ProviderClientOperationError> {
    if (held.openPrompts > 0) return yield* providerFailure(new ProviderSessionBusyError(this.#label));
    held.developerInstructions = getString(params, "developerInstructions") ?? held.developerInstructions;
    held.agentId ??= mcpAgentParam(params);
    yield* this.#configuration.applyConfig(
      held,
      this.#requestedModel(params),
      getString(params, "effort"),
      this.#models,
    );
    held.needsResume = false;
    held.abandonedTurn = false;
    logger.warn("An ACP agent still holds a session after a stopped turn. OpenBot keeps using it.", {
      provider: this.provider,
    });
    return { thread: { id: held.id } };
  });

  #openThreadWithModels(
    params: unknown,
    resume: boolean,
  ): Effect.Effect<{ thread: { id: string } }, ProviderClientOperationError> {
    return this.#openThread(params, resume).pipe(
      Effect.catchIf(
        (failure) => failure.cause instanceof SessionModelsNotLoadedError,
        () => {
          logger.warn("An agent session opened without its model list. The session opens again.", {
            provider: this.provider,
          });
          return this.#openThread(params, resume);
        },
      ),
    );
  }

  readonly #openThread = Effect.fn("AcpAgentClient.openThread")(function* (
    this: AcpAgentClient,
    params: unknown,
    resume: boolean,
  ): Effect.fn.Return<{ thread: { id: string } }, ProviderClientOperationError> {
    const requestedThreadId = getString(params, "threadId");
    if (resume && requestedThreadId && !this.#supportsSessionResume && !this.#loadsSessions) {
      return yield* providerFailure(new Error(`Unknown ACP session: ${requestedThreadId}`));
    }
    const cwd = yield* providerSync(() => requiredString(params, "cwd"));
    const listed = getArray(params, "dynamicTools").filter(isDynamicToolNamespace);
    const given = isRecord(params) && params.channelTools === true ? withChannelTools(listed) : listed;
    const dynamicTools = this.#flavor.catalogAsMcpTools
      ? withCatalogTools(given, this.provider)
      : this.#flavor.toolCallRunsHiddenMcpTools
        ? withCompactDiscoveryTools(given)
        : given;
    const computerUse = computerUseParam(params);
    const agentId = mcpAgentParam(params);
    let threadRef: AcpThread | null = null;
    let transport: AcpConnection | null = null;
    let closeRelays: Effect.Effect<void> | null = null;
    let relayedServers: RelayedMcpServers = { own: [], byName: new Map() };
    let retained = false;
    const relaysStdio =
      this.#flavor.relayStdioMcpServers === true ||
      (this.#flavor.relayStdioMcpServers === "unconfined" && !this.options.confine);
    return yield* Effect.acquireUseRelease(
      this.#bridge
        .createSession(
          requestedThreadId ?? randomUUID(),
          dynamicTools,
          () => threadRef?.activeTurn?.id ?? null,
          (call, signal, detachAfterMs, subagent) => this.#callDynamicTool(call, signal, detachAfterMs, subagent),
          this.#flavor.mcpServersPerDirectory ? cwd : undefined,
        )
        .pipe(toProviderClientOperationError),
      (mcp) =>
        Effect.gen({ self: this }, function* () {
          try {
            const ownMcpServerNames = this.#ownMcpServerNames(cwd);
            const usable = providerResult(
              yield* Effect.result(
                usableMcpServers(
                  agentMcpServers(this.options.mcpServers?.(agentId) ?? [], computerUse),
                  this.options.mcpToolRuntimes?.(),
                  this.options.mcpEndpoint,
                  agentId,
                ).pipe(toProviderClientOperationError),
              ),
            );
            const offered = acpMcpServers(
              usable,
              ownMcpServerNames,
              this.#flavor.mcpServerName,
              relaysStdio,
              Math.max(0, (this.#flavor.mcpServerLimit ?? Number.POSITIVE_INFINITY) - mcp.servers.length),
            );
            const handoff = this.#mcpToolCheck
              ? yield* this.#mcpToolCheck.handoff(usable, offered, ownMcpServerNames, this.#flavor.mcpServerName)
              : offered;
            if (this.#sessionProcesses || this.#handsOffComputerUse(usable, handoff.servers))
              transport = providerResult(yield* Effect.result(this.#startSessionProcess(() => threadRef)));
            const sessionTransport = transport;
            const connection = () =>
              sessionTransport ? sessionTransport.requireConnection() : this.#requireConnection();
            const afterSignInRead = <A>(request: Effect.Effect<A, ProviderClientOperationError>) =>
              sessionTransport && this.#flavor.authRequiredSignsOut
                ? request.pipe(
                    Effect.catchIf(
                      (failure) => failure.cause instanceof RequestError && failure.cause.code === -32000,
                      () => Effect.sleep(SESSION_SIGN_IN_RETRY_MS).pipe(Effect.andThen(request)),
                    ),
                  )
                : request;
            const additionalDirectories = getArray(params, "runtimeWorkspaceRoots").filter(isString);
            const directories = this.#acceptsAdditionalDirectories
              ? {
                  additionalDirectories: this.#flavor.workspaceAsAdditionalDirectory
                    ? [cwd, ...additionalDirectories.filter((root) => root !== cwd)]
                    : additionalDirectories,
                }
              : {};
            const meta = this.#flavor.sessionMeta ? { _meta: this.#flavor.sessionMeta } : {};
            let id: string;
            let configOptions: SessionConfigOption[];
            let currentModelId: string | null;
            let listsModels: boolean;
            this.options.reportMcpDrops?.(this.provider, handoff.dropped);
            let given = handoff.servers;
            if (relaysStdio) {
              const relayed = providerResult(yield* Effect.result(this.#relayStdioMcpServers(given, cwd)));
              given = relayed.servers;
              closeRelays = relayed.close;
              relayedServers = { own: ownMcpServerNames, byName: relayed.byName };
            }
            given = this.#withMcpReconnects(given, usable, ownMcpServerNames);
            let mcpServers = [...given, ...mcp.servers];
            const trustFolder = this.#flavor.trustFolder;
            if (trustFolder) {
              yield* Effect.try({ try: () => trustFolder(cwd), catch: String }).pipe(
                Effect.catch((error) =>
                  Effect.sync(() =>
                    this.emit(
                      "diagnostic",
                      this.#redact(`OpenBot could not trust the ${this.#label} folder: ${error}`),
                    ),
                  ),
                ),
              );
            }
            const enableMcpServers = this.#flavor.enableMcpServers;
            if (enableMcpServers) {
              const names = mcp.servers.map((server) => server.name);
              yield* Effect.try({ try: () => enableMcpServers(cwd, names), catch: String }).pipe(
                Effect.catch((error) =>
                  Effect.sync(() =>
                    this.emit(
                      "diagnostic",
                      this.#redact(`OpenBot could not turn on its ${this.#label} MCP servers: ${error}`),
                    ),
                  ),
                ),
              );
            }
            const sentAt = Date.now();
            if (resume && requestedThreadId) {
              const restoreMethod = this.#supportsSessionResume ? "resume" : "load";
              const restored = this.#restoreSessionEffect(
                connection,
                { sessionId: requestedThreadId, cwd, ...directories, mcpServers, ...meta },
                restoreMethod,
              );
              const response = providerResult(
                yield* Effect.result(
                  afterSignInRead(this.#boundSessionOpen(restored, `session/${restoreMethod}`, sessionTransport)),
                ),
              );
              id = requestedThreadId;
              configOptions = response.configOptions ?? [];
              currentModelId = currentModelFromSessionSetup(response);
              listsModels = modelsFromSessionSetup(response).length > 0;
            } else {
              const created = providerCall(() => connection().newSession({ cwd, ...directories, mcpServers, ...meta }));
              const response = providerResult(
                yield* Effect.result(afterSignInRead(this.#boundSessionOpen(created, "session/new", sessionTransport))),
              );
              id = response.sessionId;
              configOptions = response.configOptions ?? [];
              currentModelId = currentModelFromSessionSetup(response);
              listsModels = modelsFromSessionSetup(response).length > 0;
            }
            if (sessionTransport && this.#flavor.modelsLoadWithSession && !listsModels && this.#models.length > 0)
              return yield* providerFailure(
                new SessionModelsNotLoadedError(
                  sourceText("error.provider.acpModelsNotLoaded", { provider: this.#label }),
                ),
              );
            const openedAt = Date.now();
            const connectLimit = this.#flavor.mcpConnectLimitMs;
            let mcpSentAt = sentAt;
            let mcpDropped = false;
            if (connectLimit !== undefined && this.#supportsSessionResume && mcp.dropped(sentAt, connectLimit)) {
              this.emit("diagnostic", `${this.#label} did not load OpenBot's tools in time. The session opens again.`);
              mcpServers = [...given, ...mcp.renew()];
              const retriedAt = Date.now();
              mcpSentAt = retriedAt;
              const retry = this.#restoreSessionEffect(
                connection,
                { sessionId: id, cwd, ...directories, mcpServers, ...meta },
                "resume",
              );
              const retried = yield* Effect.result(this.#boundSessionOpen(retry, "session/resume", sessionTransport));
              mcpDropped = mcp.dropped(retriedAt, connectLimit);
              if (Result.isFailure(retried) || mcpDropped)
                this.emit("diagnostic", `${this.#label} still did not load OpenBot's tools.`);
            }
            if (this.#flavor.mcpServersLoadWithSession && !mcp.reached())
              throw new Error(sourceText("error.provider.acpMcpNotLoaded", { provider: this.#label }));
            mcp.setThreadId(id);
            const held = this.#flavor.keepsFailedPrompts ? this.#threads.get(id) : undefined;
            const stopped = stoppedSessionPrompts.get(this.#stoppedPromptsKey(id));
            stoppedSessionPrompts.delete(this.#stoppedPromptsKey(id));
            const kept =
              resume && this.#flavor.reopenKeepsPrompts
                ? ((held?.promptUnconfirmed === false ? held : undefined) ?? this.#threads.released(id) ?? stopped)
                : undefined;
            const thread: AcpThread = {
              id,
              cwd,
              developerInstructions: getString(params, "developerInstructions") ?? "",
              instructionsSent: kept?.instructionsSent ?? null,
              contextUsed: kept?.contextUsed ?? null,
              promptsSinceInstructions: kept?.promptsSinceInstructions ?? 0,
              configOptions,
              currentModelId,
              mcp,
              mcpListed: this.#listedInTime(mcp, sentAt, openedAt - sentAt),
              mcpSentAt,
              mcpDropped,
              relays: closeRelays ?? Effect.void,
              relayed: relayedServers,
              activeTurn: null,
              lastTurnId: null,
              needsResume: false,
              abandonedTurn: false,
              openPrompts: 0,
              transport: sessionTransport,
              dynamicTools,
              workspaceRoots: additionalDirectories,
              computerUse,
              agentId,
              idleRelease: null,
              idleSince: 0,
              restore: { cwd, ...directories, mcpServers, ...meta },
              shownIds: new Set(),
              shownTail: EMPTY_SHOWN_TAIL,
              backgroundUntil: 0,
              backgroundSince: 0,
              backgroundUpdatedAt: null,
              backgroundSkipUntil: 0,
              promptUnconfirmed: false,
              backgroundReplay: null,
              workHold: null,
              wakesAfterCommands: false,
              showsCommandWait: false,
              leftOutMcpServers: new Map(),
              throwaway: isRecord(params) && params.ephemeral === true,
              keepsHistory: !isRecord(params) || params.persistSession !== false,
              unsavedHistory: this.#threads.released(id)?.unsavedHistory ?? [],
            };
            threadRef = thread;
            providerResult(
              yield* Effect.result(
                this.#configuration.applyConfig(
                  thread,
                  this.#requestedModel(params),
                  getString(params, "effort"),
                  this.#models,
                ),
              ),
            );
            if (sessionTransport && !this.running) throw this.#notRunning();
            this.#threads.add(thread);
            retained = true;
            const early = this.#unclaimedMcpFailures.filter((failure) => failure.sessionId === id);
            this.#unclaimedMcpFailures = this.#unclaimedMcpFailures.filter((failure) => failure.sessionId !== id);
            for (const failure of early) this.#reportMcpServerFailure(thread, failure);
            return { thread: { id } };
          } catch (error) {
            if (this.#flavor.authRequiredSignsOut && error instanceof RequestError && error.code === -32000) {
              const keyRefused = this.options.savedKeyRefusedMessage?.();
              if (keyRefused) return yield* providerFailure(new ProviderSignInError({ message: keyRefused }));
              const blocked = this.options.authBlockedMessage?.();
              if (blocked) {
                this.emit("exit", new Error(blocked));
                return yield* providerFailure(new Error(blocked));
              }
              if (transport && this.#signedIn && (yield* this.#mainConnectionSignedIn())) {
                logger.warn("An ACP session process refused its sign-in, but the main connection accepted it.", {
                  provider: this.provider,
                });
                return yield* providerFailure(this.#stoppedBeforeStart());
              }
              if (this.#signedIn) {
                this.#signedIn = false;
                this.emit(
                  "exit",
                  transport
                    ? new ProviderSignInError({ message: this.options.signInMessage })
                    : new Error(this.options.signInMessage),
                );
              }
            }
            if (!this.#signedIn) return yield* providerFailure(new Error(this.options.signInMessage));
            if (error instanceof ProviderStoppedError) return yield* providerFailure(error);
            return yield* transport ? yield* this.#explainSessionEnd(transport, error) : providerFailure(error);
          }
        }),
      (mcp) =>
        Effect.gen({ self: this }, function* () {
          if (transport) this.#openingSessionProcesses.delete(transport);
          if (retained) return;
          mcp.close();
          if (transport) yield* transport.stop(Effect.void).pipe(Effect.ignore);
          if (closeRelays) yield* closeRelays;
        }),
    );
  });

  readonly #relayStdioMcpServers = Effect.fn("AcpAgentClient.relayStdioMcpServers")(function* (
    this: AcpAgentClient,
    servers: readonly AcpMcpServer[],
    cwd: string,
  ) {
    const used: Array<{ key: string | null; entry: SharedStdioRelay }> = [];
    const release = ({ key, entry }: { key: string | null; entry: SharedStdioRelay }) =>
      Effect.suspend(() => {
        entry.users -= 1;
        if (entry.users > 0) return Effect.void;
        if (key !== null && this.#sharedRelays.get(key) === entry) this.#sharedRelays.delete(key);
        return Effect.forEach(
          [entry.relay, ...entry.replaced],
          (relay) =>
            Deferred.await(relay).pipe(
              Effect.flatMap((started) => started.close()),
              Effect.ignore,
            ),
          { discard: true, concurrency: "unbounded" },
        );
      });
    const close = Effect.suspend(() =>
      Effect.forEach(used.splice(0), release, { discard: true, concurrency: "unbounded" }),
    );
    const byName = new Map<string, StdioMcpRelay>();
    const environment = () => {
      const values: Record<string, string> = {};
      for (const [key, value] of Object.entries(process.env)) if (value !== undefined) values[key] = value;
      return Object.assign(values, cliPathEnvironment(this.#cli), this.options.env, this.options.extraEnv?.());
    };
    const relayed = yield* Effect.forEach(servers, (server) =>
      Effect.gen({ self: this }, function* () {
        if ("type" in server) return server;
        const key = this.#flavor.mcpServersPerDirectory ? JSON.stringify([cwd, server.name]) : null;
        const launch = JSON.stringify([server.command, server.args, server.env, server.cwd]);
        const shared = key === null ? undefined : this.#sharedRelays.get(key);
        const entry: SharedStdioRelay = shared ?? { launch, relay: Deferred.makeUnsafe(), replaced: [], users: 0 };
        entry.users += 1;
        used.push({ key, entry });
        if (key !== null && !shared) this.#sharedRelays.set(key, entry);
        if (!shared || entry.launch !== launch) {
          if (shared) {
            entry.replaced.push(entry.relay);
            entry.relay = Deferred.makeUnsafe();
            entry.launch = launch;
          }
          const relay = entry.relay;
          yield* Effect.exit(
            startStdioMcpRelay({
              command: server.command,
              args: server.args,
              env: { ...environment(), ...Object.fromEntries(server.env.map(({ name, value }) => [name, value])) },
              cwd: server.cwd ? resolve(cwd, server.cwd) : cwd,
              launchProcess: this.options.launchProcess,
              onStartAbandoned: () =>
                this.#reportFailedMcpServer(
                  cwd,
                  server.name,
                  sourceText("error.backend.mcpServerStartAbandoned", { provider: this.#label }),
                ),
            }),
          ).pipe(
            Effect.flatMap((started) => {
              if (Exit.isFailure(started) && entry.relay === relay) entry.launch = "";
              return Deferred.done(relay, started);
            }),
            Effect.uninterruptible,
          );
        }
        const relay = yield* Deferred.await(entry.relay);
        byName.set(server.name, relay);
        return {
          type: "http" as const,
          name: server.name,
          url: relay.url,
          headers: [{ name: "Authorization", value: `Bearer ${relay.token}` }],
        };
      }),
    ).pipe(Effect.onError(() => close));
    return { servers: relayed, close, byName };
  });

  readonly #restoreSessionEffect = Effect.fn("AcpAgentClient.restoreSession")(function* (
    this: AcpAgentClient,
    connection: () => ClientSideConnection,
    request: LoadSessionRequest,
    method: "load" | "resume",
  ): Effect.fn.Return<LoadSessionResponse | ResumeSessionResponse, ProviderClientOperationError> {
    const restore = (current: ClientSideConnection) =>
      providerCall(() =>
        method === "resume"
          ? current.resumeSession(request satisfies ResumeSessionRequest)
          : current.loadSession(request),
      );
    let failure: unknown;
    let recovery: ReturnType<NonNullable<AcpFlavor["restoreFailure"]>> = null;
    let restored: LoadSessionResponse | ResumeSessionResponse | undefined;
    try {
      restored = providerResult(yield* Effect.result(providerSync(connection).pipe(Effect.flatMap(restore))));
    } catch (error) {
      if (method === "load" && isSessionNotFound(error, request.sessionId, this.#flavor)) {
        return yield* providerFailure(new MissingAcpSessionError(`ACP session not found: ${request.sessionId}`, error));
      }
      if (this.#flavor.sessionBusy?.(error)) return yield* providerFailure(new ProviderSessionBusyError(this.#label));
      recovery = this.#flavor.restoreFailure?.(error, method) ?? null;
      if (!recovery && isUnloadableSession(error, method)) {
        logger.warn("An ACP agent could not open a saved session. OpenBot starts a new one.", {
          provider: this.provider,
          method,
          reason: this.#redact(failureText(error)),
        });
        return yield* providerFailure(new MissingAcpSessionError(`ACP session not found: ${request.sessionId}`, error));
      }
      if (!recovery) return yield* providerFailure(error);
      failure = error;
    }
    if (restored) {
      if (method === "load" && this.#flavor.loadInsteadOfResume?.missing(restored))
        return yield* providerFailure(
          new MissingAcpSessionError(`ACP session not found: ${request.sessionId}`, "empty session/load reply"),
        );
      return restored;
    }
    if (recovery === "wait-for-start") {
      yield* Effect.sleep(RESTORE_START_RETRY_MS);
      const current = yield* providerSync(connection);
      return yield* restore(current);
    }
    const listing = yield* this.#sessionListingEffect(yield* providerSync(connection), request);
    if (recovery === "confirm-missing")
      return yield* providerFailure(
        listing === "absent"
          ? new MissingAcpSessionError(`ACP session not found: ${request.sessionId}`, failure)
          : failure,
      );
    if (listing === "absent")
      return yield* providerFailure(
        new MissingAcpSessionError(
          `OpenCode session not found: ${request.sessionId} (OpenCode service failure)`,
          failure,
        ),
      );
    yield* Effect.sleep(RESTORE_LIST_RETRY_MS);
    try {
      return providerResult(yield* Effect.result(providerSync(connection).pipe(Effect.flatMap(restore))));
    } catch (error) {
      if (this.#flavor.restoreFailure?.(error, method) !== "list-sessions") return yield* providerFailure(error);
      return yield* providerFailure(new Error(sourceText("error.provider.opencodeServiceFailure"), { cause: error }));
    }
  });

  #enqueueHistoryFragment(replay: HistoryReplay, fragment: ProviderHistoryFragment): void {
    if (replay.stopped || replay.error) return;
    if (replay.pending >= ACP_HISTORY_REPLAY_QUEUE_LIMIT) {
      this.#abortHistoryReplay(replay, new Error("ACP history consumer is too slow."));
      return;
    }
    replay.pending += 1;
    replay.queue.push(fragment);
    void this.#drainHistoryReplay(replay);
  }

  async #drainHistoryReplay(replay: HistoryReplay): Promise<void> {
    if (replay.draining) return;
    replay.draining = true;
    try {
      while (replay.queue.length > 0 && !replay.stopped && !replay.error) {
        const fragment = replay.queue.shift();
        if (!fragment) break;
        try {
          replay.stopped = !(await Effect.runPromise(replay.consume(fragment), { signal: replay.controller.signal }));
          replay.pending -= 1;
          if (replay.stopped) {
            replay.queue.length = 0;
            replay.pending = 0;
          }
        } catch (error) {
          this.#abortHistoryReplay(replay, error);
        }
      }
    } finally {
      replay.draining = false;
      this.#resolveHistoryReplay(replay);
    }
  }

  #finishHistoryReplay(replay: HistoryReplay): void {
    replay.sourceDone = true;
    this.#resolveHistoryReplay(replay);
  }

  #abortHistoryReplay(replay: HistoryReplay, error?: unknown): void {
    replay.error ??= error ?? new Error("ACP history replay was cancelled.");
    replay.controller.abort();
    replay.stopped = true;
    replay.queue.length = 0;
    replay.pending = 0;
    this.#resolveHistoryReplay(replay);
  }

  #resolveHistoryReplay(replay: HistoryReplay): void {
    if ((replay.sourceDone || replay.stopped || replay.error) && !replay.draining && replay.queue.length === 0)
      replay.resolveDone();
  }

  #historyUpdate(replay: HistoryReplay, notification: SessionNotification): void {
    replay.hasUpdates = true;
    let update = notification.update;
    const messageId = contentMessageId(update);
    const startsTurn =
      update.sessionUpdate === "user_message_chunk" &&
      (replay.currentTurnId === null ||
        (messageId !== null && replay.currentUserMessageId !== null && messageId !== replay.currentUserMessageId) ||
        replay.turnHasOutput);
    if (startsTurn) {
      this.#finishHistoryTurn(replay);
      replay.turnSequence += 1;
      replay.currentTurnId = `${notification.sessionId}:history:${String(replay.turnSequence).padStart(12, "0")}`;
      replay.currentTurnStartedAt = undefined;
      replay.currentUserMessageId = messageId;
      replay.currentUserItemId = null;
      replay.currentAgentItemId = null;
      replay.currentThoughtPart = null;
    } else if (replay.currentTurnId === null) {
      replay.turnSequence += 1;
      replay.currentTurnId = `${notification.sessionId}:history:${String(replay.turnSequence).padStart(12, "0")}`;
      replay.currentTurnStartedAt = undefined;
      replay.currentUserMessageId = update.sessionUpdate === "user_message_chunk" ? messageId : null;
      replay.currentUserItemId = null;
      replay.currentAgentItemId = null;
      replay.currentThoughtPart = null;
    } else if (update.sessionUpdate === "user_message_chunk" && replay.currentUserMessageId === null) {
      replay.currentUserMessageId = messageId;
    }
    if (
      update.sessionUpdate === "agent_message_chunk" ||
      update.sessionUpdate === "agent_thought_chunk" ||
      update.sessionUpdate === "tool_call" ||
      update.sessionUpdate === "tool_call_update"
    ) {
      replay.turnHasOutput = true;
    }
    if (replay.items === "none") return;
    if (
      update.sessionUpdate === "user_message_chunk" &&
      update.content.type === "text" &&
      isTurnContextBlock(update.content.text)
    ) {
      const text = withoutTurnContext(update.content.text);
      if (!text) return;
      update = { ...update, content: { ...update.content, text } };
    }
    if (
      (update.sessionUpdate === "agent_message_chunk" || update.sessionUpdate === "user_message_chunk") &&
      update.content.type === "text" &&
      update.content.text
    ) {
      const turnId = replay.currentTurnId;
      if (!turnId) return;
      const isUser = update.sessionUpdate === "user_message_chunk";
      const previousId = isUser ? replay.currentUserItemId : replay.currentAgentItemId;
      const id = messageId ?? previousId ?? `${turnId}:${update.sessionUpdate}`;
      const previous = replay.itemsById.get(id);
      if (!previous) this.#flushHistoryItems(replay);
      if (replay.stopped || replay.error) return;
      if (!previous && replay.itemsById.size >= ACP_HISTORY_REPLAY_QUEUE_LIMIT) {
        this.#abortHistoryReplay(replay, new Error("ACP history replay has too many active items."));
        return;
      }
      replay.itemsById.set(id, {
        ...(previous ?? {}),
        id,
        type: update.sessionUpdate === "user_message_chunk" ? "userMessage" : "agentMessage",
        ...(update.sessionUpdate === "agent_message_chunk" ? { phase: "final_answer" } : {}),
        ...(isUser
          ? {
              content: [
                {
                  type: "text",
                  text: `${previous?.content?.find((part) => part.type === "text")?.text ?? ""}${update.content.text}`,
                },
              ],
            }
          : {}),
        text: `${previous?.text ?? ""}${update.content.text}`,
      });
      if (isUser) replay.currentUserItemId = id;
      else replay.currentAgentItemId = id;
      return;
    }
    if (update.sessionUpdate === "agent_thought_chunk" && update.content.type === "text" && update.content.text) {
      const turnId = replay.currentTurnId;
      if (!turnId) return;
      replay.currentAgentItemId = null;
      const id = `${turnId}:thought`;
      const previous = replay.itemsById.get(id);
      const part = this.#thoughtPart(update);
      const opensPart = part !== null && replay.currentThoughtPart !== null && part !== replay.currentThoughtPart;
      replay.currentThoughtPart = part ?? replay.currentThoughtPart;
      const before = previous?.text ?? "";
      replay.itemsById.set(id, {
        ...(previous ?? {}),
        id,
        type: "agentMessage",
        phase: "commentary",
        text: `${before}${thoughtPartText(before, opensPart, update.content.text)}`,
      });
      return;
    }
    if (update.sessionUpdate === "tool_call" || update.sessionUpdate === "tool_call_update") {
      const turnId = replay.currentTurnId;
      if (!turnId) return;
      replay.currentAgentItemId = null;
      const previous = replay.itemsById.get(update.toolCallId);
      if (!previous) this.#flushHistoryItems(replay);
      if (replay.stopped || replay.error) return;
      if (!previous && replay.itemsById.size >= ACP_HISTORY_REPLAY_QUEUE_LIMIT) {
        this.#abortHistoryReplay(replay, new Error("ACP history replay has too many active items."));
        return;
      }
      const status = update.status ?? previous?.status;
      const item: ThreadItem = {
        ...(previous ?? {}),
        id: update.toolCallId,
        type: "toolCall",
        name: update.name ?? update.title ?? previous?.name,
        toolKind: update.kind ?? previous?.toolKind,
        ...(status === undefined ? {} : { status }),
        arguments: update.rawInput ?? previous?.arguments,
        result: update.rawOutput ?? previous?.result,
      };
      replay.itemsById.set(update.toolCallId, item);
      if (update.status === "completed" || update.status === "failed") {
        this.#flushHistoryItem(replay, update.toolCallId);
      }
    }
  }

  #finishHistoryTurn(replay: HistoryReplay): boolean {
    const turnId = replay.currentTurnId;
    if (!turnId) return false;
    this.#flushHistoryItems(replay);
    this.#enqueueHistoryFragment(replay, {
      turnId,
      ...(replay.currentTurnStartedAt === undefined ? {} : { startedAt: replay.currentTurnStartedAt }),
      recordsOnly: true,
      items: [],
      complete: true,
    });
    replay.itemsById.clear();
    replay.currentTurnId = null;
    replay.currentUserMessageId = null;
    replay.currentUserItemId = null;
    replay.currentAgentItemId = null;
    replay.turnHasOutput = false;
    replay.currentTurnStartedAt = undefined;
    return true;
  }

  #flushHistoryItem(replay: HistoryReplay, id: string): void {
    const item = replay.itemsById.get(id);
    if (!item || !replay.currentTurnId) return;
    replay.itemsById.delete(id);
    this.#enqueueHistoryFragment(replay, {
      turnId: replay.currentTurnId,
      ...(replay.currentTurnStartedAt === undefined ? {} : { startedAt: replay.currentTurnStartedAt }),
      recordsOnly: true,
      items: this.#flavor.leadingTaggedThoughts ? withLeadingThought(item) : [item],
      complete: false,
    });
  }

  #flushHistoryItems(replay: HistoryReplay): void {
    for (const id of replay.itemsById.keys()) {
      if (replay.stopped || replay.error) return;
      this.#flushHistoryItem(replay, id);
    }
  }

  readonly #sessionListingEffect = Effect.fn("AcpAgentClient.sessionListing")(function* (
    this: AcpAgentClient,
    connection: ClientSideConnection,
    request: LoadSessionRequest,
  ): Effect.fn.Return<"listed" | "absent" | "unknown", ProviderClientOperationError> {
    if (!this.#initialization?.agentCapabilities?.sessionCapabilities?.list) return "unknown";
    let cursor: string | undefined;
    try {
      for (let page = 0; page < SESSION_LIST_PAGES; page += 1) {
        const response = providerResult(
          yield* Effect.result(
            providerCall(() => connection.listSessions({ cwd: request.cwd, ...(cursor ? { cursor } : {}) })),
          ),
        );
        if (response.sessions.some((session) => session.sessionId === request.sessionId)) return "listed";
        cursor = response.nextCursor ?? undefined;
        if (!cursor) return "absent";
      }
    } catch {
      return "unknown";
    }
    return "unknown";
  });

  readonly #startTurnEffect = Effect.fn("AcpAgentClient.startTurn")(function* (
    this: AcpAgentClient,
    params: unknown,
  ): Effect.fn.Return<{ turn: { id: string; status: string }; turnId?: string }, ProviderClientOperationError> {
    const threadId = yield* providerSync(() => requiredString(params, "threadId"));
    return yield* this.#threads
      .startTurn(threadId, () => this.#openTurn(threadId, params))
      .pipe(toProviderClientOperationError);
  });

  readonly #openTurn = Effect.fn("AcpAgentClient.openTurn")(function* (
    this: AcpAgentClient,
    threadId: string,
    params: unknown,
  ): Effect.fn.Return<{ turn: { id: string; status: string }; turnId?: string }, ProviderClientOperationError> {
    this.#openingTurns.set(threadId, (this.#openingTurns.get(threadId) ?? 0) + 1);
    return yield* this.#prepareTurn(threadId, params).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          const count = (this.#openingTurns.get(threadId) ?? 1) - 1;
          if (count > 0) this.#openingTurns.set(threadId, count);
          else this.#openingTurns.delete(threadId);
        }),
      ),
    );
  });

  #acquireProcessWideTurn(): Effect.Effect<() => void> {
    return Effect.suspend(() => {
      const previous = this.#processWideTurnQueue;
      let release = () => {};
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      this.#processWideTurnQueue = previous.then(() => held);
      return Effect.promise(() => previous).pipe(
        Effect.as(release),
        Effect.onExit((exit) => (Exit.isSuccess(exit) ? Effect.void : Effect.sync(release))),
      );
    });
  }

  readonly #prepareTurn = Effect.fn("AcpAgentClient.prepareTurn")(function* (
    this: AcpAgentClient,
    threadId: string,
    params: unknown,
  ): Effect.fn.Return<{ turn: { id: string; status: string }; turnId?: string }, ProviderClientOperationError> {
    if (!this.#flavor.processWideModel) return yield* this.#prepareTurnBody(threadId, params);
    const release = yield* this.#acquireProcessWideTurn();
    const gate = { release, transferred: false };
    return yield* this.#prepareTurnBody(threadId, params, gate).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          if (!gate.transferred) release();
        }),
      ),
    );
  });

  readonly #prepareTurnBody = Effect.fn("AcpAgentClient.prepareTurnBody")(function* (
    this: AcpAgentClient,
    threadId: string,
    params: unknown,
    processWideGate?: { release: () => void; transferred: boolean },
  ): Effect.fn.Return<{ turn: { id: string; status: string }; turnId?: string }, ProviderClientOperationError> {
    yield* this.#threads.wake(threadId).pipe(toProviderClientOperationError);
    for (;;) {
      const reading = this.#historyReplays.get(threadId);
      if (!reading) break;
      const ended = yield* Effect.promise(() => reading.ended).pipe(
        Effect.timeoutOption(this.options.turnStallMs ?? ACP_TURN_STALL_MS),
      );
      if (Option.isNone(ended)) break;
    }
    let thread = yield* providerSync(() => this.#requireThread(threadId));
    yield* this.#awaitBackgroundReplay(thread);
    if (thread.needsResume && !thread.activeTurn) {
      yield* this.#reopenThread(thread);
      thread = yield* providerSync(() => this.#requireThread(threadId));
    }
    if (thread.activeTurn) return yield* providerFailure(this.#turnActiveError(thread.activeTurn));
    yield* this.#applyTurnSettings(thread, params, true);
    this.#publishSessionSettings(thread);
    const turnId = getString(params, "clientTurnId") ?? getString(params, "clientUserMessageId") ?? randomUUID();
    const blocks = yield* promptBlocksEffect(params, this.#promptMedia(thread.currentModelId));
    yield* providerSync(() => this.#requireServedModel(thread));
    thread.promptsSinceInstructions += 1;
    const first = blocks[0];
    const command = first?.type === "text" && SLASH_COMMAND.test(first.text);
    const sendInstructions =
      !command &&
      thread.developerInstructions &&
      (thread.instructionsSent !== thread.developerInstructions ||
        (thread.contextUsed === null && thread.promptsSinceInstructions > ACP_INSTRUCTIONS_REFRESH_PROMPTS));
    if (sendInstructions) this.#turnContext.resend(thread.id);
    blocks.unshift(
      ...this.#turnContext.take(thread.id, params, command).map((text) => ({ type: "text" as const, text })),
    );
    if (!command && idleStoppedSessions.delete(thread.id)) blocks.unshift({ type: "text", text: SESSION_RELOAD_NOTE });
    if (sendInstructions) {
      blocks.unshift({
        type: "text",
        text: `<openbot-developer-instructions>\n${thread.developerInstructions}\n</openbot-developer-instructions>`,
      });
      thread.instructionsSent = thread.developerInstructions;
      thread.promptsSinceInstructions = 1;
    }
    thread.wakesAfterCommands = isRecord(params) && params.wakeAfterCommands === true;
    const turn = this.#beginTurn(thread, turnId, {
      unprompted: false,
      answerOptional: isRecord(params) && params.answerOptional === true,
    });
    turn.task = yield* Effect.forkIn(this.#consumePrompt(thread, turn, blocks, params), this.#scope, {
      startImmediately: true,
    });
    yield* Effect.forkIn(this.#watchStall(thread, turn), this.#scope);
    if (processWideGate) {
      processWideGate.transferred = true;
      this.#processWideTurnReleases.set(turn, processWideGate.release);
    }
    return { turn: { id: turn.id, status: "inProgress" } };
  });

  readonly #applyTurnSettings = Effect.fn("AcpAgentClient.applyTurnSettings")(function* (
    this: AcpAgentClient,
    thread: AcpThread,
    params: unknown,
    requireModel = false,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    yield* this.#configuration.applyConfig(
      thread,
      this.#requestedModel(params),
      getString(params, "effort"),
      this.#models,
      requireModel,
    );
    const overrides = getRecord(params, "sessionSettings");
    for (const [configId, value] of Object.entries(overrides ?? {})) {
      if (typeof value !== "boolean" && typeof value !== "string")
        return yield* providerFailure(new Error(sourceText("error.provider.sessionSettingInvalid")));
      const option = this.#configuration
        .sessionSettings(thread.configOptions)
        .options.find((entry) => entry.id === configId);
      const available =
        option?.type === "boolean"
          ? typeof value === "boolean"
          : option?.type === "select" &&
            typeof value === "string" &&
            option.options.some((choice) => choice.value === value);
      if (available && option?.currentValue !== value) yield* this.#configuration.set(thread, configId, value);
    }
  });

  #turnActiveError(turn: AcpTurn): Error {
    return turn.unprompted || turn.wake
      ? new ProviderTurnActiveError(this.#label)
      : new Error("The ACP thread already has an active turn.");
  }

  #beginTurn(
    thread: AcpThread,
    turnId: string,
    {
      unprompted,
      answerOptional,
      wake = false,
    }: {
      unprompted: boolean;
      answerOptional: boolean;
      wake?: boolean;
    },
  ): AcpTurn {
    const currentSecond = Date.now() / 1_000;
    const startedAt = Math.max(currentSecond, this.#lastTurnStartedAt + 0.001);
    this.#lastTurnStartedAt = startedAt;
    const turn: AcpTurn = {
      id: turnId,
      startedAt,
      itemId: `${turnId}:assistant`,
      thoughtItemId: `${turnId}:thought`,
      text: "",
      thought: "",
      thoughtStarted: false,
      thoughtPart: null,
      receivedOutput: false,
      promptConfirmed: false,
      reasoned: false,
      showedPlanOrCompaction: false,
      interruptedAnswer: null,
      providerError: null,
      signInLost: false,
      failureCause: null,
      stoppedByOpenBot: false,
      quietStop: false,
      refusedTool: false,
      needsFreshSession: false,
      accountLink: null,
      accountVerification: false,
      sessionLost: false,
      sdkFailureAt: null,
      retryNotices: "",
      eventReplies: [],
      replyFailure: null,
      eventRetries: 0,
      textToolCallAt: null,
      answerPaused: false,
      answerOptional,
      messages: [],
      toolNames: new Map(),
      toolKinds: new Map(),
      mediaKinds: new Map(),
      toolItems: new Map(),
      toolLocations: new Map(),
      unshownTools: new Set(),
      heldToolFailures: new Map(),
      attemptText: false,
      retriedAttemptItemId: null,
      waitTextItemId: null,
      approvedEdits: [],
      approvedEditRuns: new Map(),
      approvedEditsRan: new Set(),
      recentSteps: [],
      repeatedTexts: new Map(),
      quietNoUpdate: false,
      stopped: false,
      stop: new AbortController(),
      completing: false,
      task: null,
      steerReplies: [],
      lastPrompt: null,
      steerLock: Semaphore.makeUnsafe(1),
      unreadSteers: new Map(),
      lastActivityAt: Date.now(),
      modelRetries: 0,
      answered: false,
      answer: Deferred.makeUnsafe(),
      waitingOnUser: 0,
      userAnswered: null,
      openbotToolCalls: 0,
      awaitingCommands: false,
      commandReplyPending: false,
      ownReply: "none",
      abandoned: false,
      stallCancel: null,
      reportedCost: null,
      unprompted,
      textMessageId: null,
      textMessageStart: 0,
      leadingThought: new LeadingThoughtSplitter(),
      steeredReplyId: null,
      heldReplies: [],
      messageChunks: 0,
      lastChunkAt: null,
      wake,
      beforeWakeEcho: wake ? [] : null,
    };
    thread.activeTurn = turn;
    thread.lastTurnId = turn.id;
    this.#threads.holdForTurn(thread);
    this.#showCommandWait(thread, false);
    this.emit("notification", {
      method: "turn/started",
      params: {
        threadId: thread.id,
        turn: { id: turn.id, status: "inProgress" },
        ...(unprompted || wake ? { unprompted: true } : {}),
      },
    });
    return turn;
  }

  #listedModelId(id: string): string {
    if (this.options.encodesModelIds === "whole") return encodedModelId("", id);
    if (this.options.encodesModelIds === "afterProvider") return encodedAfterProvider(id);
    return id;
  }

  #requestedModel(params: unknown): string | null {
    const model = getString(params, "model");
    if (model === null) return null;
    if (this.options.encodesModelIds === "whole") return providerModelValue(model);
    if (this.options.encodesModelIds === "afterProvider") return providerModelValueAfterProvider(model);
    return model;
  }

  #requireServedModel(thread: AcpThread): void {
    const model = thread.currentModelId;
    if (!model || !this.options.servesModel) return;
    if (!this.options.servesModel(model)) {
      throw new Error(sourceText("error.agent.endpointRemoved"));
    }
  }

  readonly #consumePrompt = Effect.fn("AcpAgentClient.consumePrompt")(function* (
    this: AcpAgentClient,
    thread: AcpThread,
    turn: AcpTurn,
    prompt: ContentBlock[],
    params: unknown,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    let sentAt = 0;
    try {
      let promptedAgain = false;
      const send = () =>
        Effect.suspend(() => {
          sentAt = Date.now();
          return this.#sendPrompt(thread, turn, prompt, params);
        });
      let sent = yield* send();
      if (
        Result.isFailure(sent) &&
        thread.activeTurn === turn &&
        !turn.stopped &&
        (yield* this.#discardLostTurns(thread.id, sent.failure.cause)) &&
        this.#flavor.lostTurns?.unsent.test(failureText(sent.failure.cause)) &&
        thread.activeTurn === turn &&
        !turn.stopped
      )
        sent = yield* send();
      if (
        Result.isFailure(sent) &&
        this.#flavor.staleSession?.(sent.failure.cause, thread.id) &&
        this.#closesSessions &&
        this.#supportsSessionResume &&
        thread.activeTurn === turn &&
        !turn.stopped
      )
        sent = yield* this.#sendAfterStaleSession(thread, turn, params, send);
      let response = providerResult(sent);
      if (!thread.transport) this.#promptAnswered = true;
      while (providerResult(yield* Effect.result(this.#leaveOutFailedMcpServer(thread, turn, response, params))))
        response = providerResult(yield* send());
      if (thread.activeTurn !== turn || turn.completing) return;
      if (
        turn.stallCancel !== null &&
        !turn.stopped &&
        (response.stopReason !== "end_turn" || turn.stallCancel === "waiting")
      )
        return;
      const cancelledUnstarted = () =>
        response.stopReason === "cancelled" && !turn.stopped && !turn.answered && turn.failureCause === null;
      if (cancelledUnstarted()) {
        this.#reportPromptUsage(thread, turn, response);
        turn.lastActivityAt = Date.now();
        response = providerResult(yield* send());
        if (thread.activeTurn !== turn || turn.completing) return;
        if (cancelledUnstarted() && !turn.answerOptional) {
          this.#reportPromptUsage(thread, turn, response);
          turn.failureCause = "cancelled";
          yield* this.#completeTurn(
            thread,
            turn,
            "failed",
            sourceText("error.agent.promptCancelled", { provider: this.#providerName(thread) }),
          );
          return;
        }
      }
      let staleWake = false;
      for (;;) {
        for (let steer = turn.steerReplies.shift(); steer; steer = turn.steerReplies.shift()) {
          promptedAgain = true;
          const run = this.#flavor.promptRun?.(response);
          if (run === undefined) this.#reportPromptUsage(thread, turn, response);
          const reply = yield* Deferred.await(steer);
          if (run !== undefined && !(Result.isSuccess(reply) && this.#flavor.promptRun?.(reply.success) === run))
            this.#reportPromptUsage(thread, turn, response);
          if (thread.activeTurn !== turn || turn.completing) return;
          response = providerResult(reply);
        }
        const running: string = response.stopReason === "end_turn" && !staleWake ? this.#backgroundCommands(turn) : "";
        if (!running || thread.wakesAfterCommands) break;
        if (turn.textToolCallAt === null) this.#completeWaitText(thread, turn);
        turn.ownReply = "none";
        turn.awaitingCommands = true;
        const wake = yield* this.#awaitSessionChange(thread, turn);
        turn.awaitingCommands = false;
        if (thread.activeTurn !== turn || turn.completing) return;
        if (wake === "steered") continue;
        if (wake === "none") break;
        if (wake === "replied") {
          staleWake = this.#backgroundCommands(turn) === running;
          promptedAgain = true;
          continue;
        }
        this.#reportPromptUsage(thread, turn, response);
        response = providerResult(
          yield* this.#sendPrompt(thread, turn, [{ type: "text", text: BACKGROUND_WAKE_NOTE }], params),
        );
        if (thread.activeTurn !== turn || turn.completing) return;
        turn.lastActivityAt = Date.now();
        staleWake = this.#backgroundCommands(turn) === running;
        promptedAgain = true;
      }
      if (this.#flavor.leadingTaggedThoughts) this.#releaseLeadingThought(thread, turn);
      this.#reportPromptUsage(thread, turn, response);
      if (
        this.#flavor.holdsTurnWhileAsking &&
        response.stopReason === "end_turn" &&
        !turn.stopped &&
        turn.waitingOnUser > 0
      ) {
        const answered = Deferred.makeUnsafe<void>();
        turn.userAnswered = answered;
        yield* Deferred.await(answered);
        if (thread.activeTurn !== turn || turn.completing) return;
      }
      if (turn.compactionRequested && !turn.contextCompacted && !turn.stopped) {
        yield* this.#completeTurn(thread, turn, "failed", null);
        return;
      }
      const emptyAnswerFailure =
        response.stopReason === "end_turn" && !turn.receivedOutput && !turn.answerOptional && !turn.stopped
          ? (this.#flavor.emptyAnswerFailure?.(turn, this.#label) ?? null)
          : null;
      if (emptyAnswerFailure !== null) {
        const reported = this.options.diagnoseTurnFailure
          ? yield* this.options.diagnoseTurnFailure(thread.id, sentAt)
          : null;
        if (thread.activeTurn !== turn || turn.completing) return;
        const savedSignInCheck =
          !reported || reported.causeCode === "authentication" ? this.options.savedSignInCheck : undefined;
        const refusal =
          savedSignInCheck && !turn.stopped
            ? yield* savedSignInCheck.refusedAfterEmptyAnswer(thread.currentModelId)
            : null;
        if (thread.activeTurn !== turn || turn.completing) return;
        if (turn.stopped) {
          yield* this.#completeTurn(thread, turn, "interrupted", null);
          return;
        }
        if (refusal !== null) {
          logger.warn("An ACP agent's server refused its saved sign-in.", { provider: this.provider, refusal });
          turn.failureCause = "authentication";
          yield* this.#completeTurn(thread, turn, "failed", this.options.signInMessage);
          if (refusal === "turn") return;
          this.#signedIn = false;
          yield* this.#endAgentProcess(this.options.signInMessage);
          return;
        }
        turn.failureCause = reported?.causeCode ?? "empty_answer";
        yield* this.#completeTurn(thread, turn, "failed", reported?.message ?? emptyAnswerFailure);
        return;
      }
      const sdkHarness = this.#flavor.sdkHarness;
      const textToolCallAt = turn.textToolCallAt;
      if (
        sdkHarness &&
        !turn.providerError &&
        !turn.stopped &&
        response.stopReason === "end_turn" &&
        turn.sdkFailureAt === null &&
        textToolCallAt !== null &&
        sdkHarness.textToolCall?.whole.test(turn.text.slice(textToolCallAt))
      ) {
        if (!turn.answerOptional) {
          turn.failureCause = "empty_answer";
          turn.providerError = sourceText("error.provider.acpNoAnswer", { provider: this.#label });
        }
      } else if (sdkHarness && !turn.providerError && !turn.stopped && response.stopReason === "end_turn") {
        if (turn.retryNotices) {
          turn.sdkFailureAt ??= turn.text.length;
          turn.text += turn.retryNotices;
          turn.retryNotices = "";
        }
        const failureAt = turn.sdkFailureAt ?? (sdkHarness.answerIsFailure.test(turn.text) ? 0 : null);
        const failure = failureAt === null ? "" : turn.text.slice(failureAt).trim();
        if (failureAt !== null) {
          const answer = failure || turn.text.trim();
          const logged = sdkHarness.loggedFailure?.(answer, this.options.argv, thread.id) ?? null;
          if (logged) this.emit("diagnostic", this.#redact(logged));
          const detail = logged ?? answer;
          turn.text = failure ? turn.text.slice(0, failureAt) : "";
          if (!((turn.receivedOutput || turn.answerOptional) && sdkHarness.emptyOutputFailure?.test(detail))) {
            turn.accountLink = sdkHarness.accountLink?.(detail, this.options.argv, thread.id) ?? null;
            turn.accountVerification =
              turn.accountLink !== null || sdkHarness.accountVerification?.test(detail) === true;
            const rawCause = classifyFailure(detail);
            turn.failureCause = turn.accountVerification
              ? "authentication"
              : rawCause === "unknown"
                ? (sdkHarness.fallbackCause?.(detail, failureAt > 0 || turn.reasoned || turn.toolNames.size > 0) ??
                  rawCause)
                : rawCause;
            const loadFailure = this.#mcpLoadFailureMessage(thread, detail);
            turn.providerError =
              loadFailure ?? this.options.savedKeyLimitMessage?.(detail) ?? sdkHarness.turnFailure(detail);
            if (!logged && !loadFailure && !turn.providerError.includes(detail))
              this.emit("diagnostic", this.#redact(`${this.#label} turn failed: ${detail}`));
            turn.sessionLost = sdkHarness.sessionLost?.test(detail) === true;
          }
        }
      }
      if (!turn.providerError && !turn.stopped && response.stopReason === "end_turn") {
        const reported = this.#flavor.failureFromReply?.(turn.text, response, (text) => this.#redact(text));
        if (reported) {
          turn.text = "";
          turn.failureCause = reported.causeCode;
          turn.providerError = reported.message;
        }
      }
      if (!thread.mcpListed)
        thread.mcpListed = this.#listedInTime(thread.mcp, sentAt) || thread.mcp.calledSince(sentAt);
      if (
        !promptedAgain &&
        !turn.wake &&
        !turn.providerError &&
        !turn.stopped &&
        response.stopReason === "end_turn" &&
        (!thread.mcpListed || this.#openBotToolsDropped(thread))
      ) {
        turn.failureCause = "unknown";
        turn.providerError = sourceText("error.provider.acpToolsNotLoaded", { provider: this.#label });
        thread.needsResume = true;
        logger.warn("An ACP agent ran a message without OpenBot's tools.", {
          provider: this.provider,
          version: this.#initialization?.agentInfo?.version ?? null,
          listed: thread.mcpListed,
          dropped: thread.mcpDropped,
          bridge: thread.mcp.trace(thread.mcpSentAt),
        });
      }
      const textToolCallFailure =
        !turn.providerError && !turn.stopped && !turn.answerOptional && response.stopReason === "end_turn"
          ? (this.#flavor.textToolCallFailure?.(turn.text) ?? null)
          : null;
      if (textToolCallFailure !== null) {
        turn.failureCause = "empty_answer";
        turn.providerError = textToolCallFailure;
      }
      const status =
        turn.stopped || response.stopReason === "cancelled"
          ? "interrupted"
          : response.stopReason === "end_turn"
            ? turn.providerError
              ? "failed"
              : "completed"
            : "failed";
      yield* this.#completeTurn(
        thread,
        turn,
        status,
        status === "failed" ? (turn.providerError ?? response.stopReason) : null,
      );
      if (turn.signInLost)
        yield* this.#endAgentProcess(sourceText("error.provider.acpSignInLost", { provider: this.#label }));
    } catch (error) {
      if (turn.stallCancel !== null && !turn.stopped) return;
      const transport = thread.transport;
      const lost = !turn.stopped && this.#flavor.serverLost?.(error) === true;
      const serverLost = lost && !transport;
      const failure = turn.stopped
        ? error
        : serverLost
          ? yield* this.#transport
              .explainEnd(error, this.#transport.ended, true)
              .pipe(Effect.catch(() => Effect.succeed(error)))
          : transport
            ? (yield* this.#explainSessionEnd(transport, error, lost)).cause
            : this.#transport.explainClose(error);
      if (lost && failure instanceof AgentProcessExitError) {
        if (!transport) return;
        if (this.#othersBusy(thread.id, false)) {
          yield* this.#completeTurn(thread, turn, "failed", error);
          return;
        }
        yield* this.#endAgentProcess(failure.message);
        return;
      }
      if (!turn.stopped && this.options.diagnoseTurnFailure && failure instanceof RequestError) {
        const reported = yield* this.options.diagnoseTurnFailure(thread.id, sentAt, failure.code);
        if (thread.activeTurn !== turn || turn.completing) return;
        if (reported && !turn.stopped) {
          turn.failureCause = reported.causeCode;
          yield* this.#completeTurn(thread, turn, "failed", reported.message);
          return;
        }
      }
      if (!turn.stopped && this.#flavor.emptyAnswerError?.test(failureText(failure))) {
        if (turn.answerOptional) {
          yield* this.#completeTurn(thread, turn, "completed", null);
          return;
        }
        if (turn.receivedOutput) {
          yield* this.#completeTurn(thread, turn, turn.providerError ? "failed" : "completed", turn.providerError);
          return;
        }
        turn.failureCause = "empty_answer";
        yield* this.#completeTurn(
          thread,
          turn,
          "failed",
          sourceText("error.provider.acpNoAnswer", { provider: this.#label }),
        );
        return;
      }
      yield* this.#completeTurn(thread, turn, turn.stopped ? "interrupted" : "failed", turn.stopped ? null : failure);
      if (!turn.stopped && !transport) {
        if (this.#flavor.refusesUntilRestart?.(failure))
          yield* this.#endFailingProcess(
            thread.id,
            sourceText("error.provider.acpRefusedUntilRestart", { provider: this.#label }),
            true,
          );
        else if (this.#flavor.lostServerUntilRestart?.(failure))
          yield* this.#endFailingProcess(thread.id, this.#serverLostEnd(), false);
      }
    }
  });

  #othersBusy(threadId: string, answeredFirst: boolean): boolean {
    return (
      (answeredFirst && !this.#promptAnswered) ||
      this.#startingThreads.size > 0 ||
      [...this.#openingTurns.keys()].some((id) => id !== threadId) ||
      [...this.#threads.ids()].some((id) => id !== threadId && this.#threads.get(id)?.activeTurn)
    );
  }

  #endFailingProcess(threadId: string, message: string, answeredFirst: boolean): Effect.Effect<void> {
    return Effect.suspend(() => {
      if (this.#othersBusy(threadId, answeredFirst)) return Effect.void;
      this.#promptAnswered = false;
      return this.#endAgentProcess(message);
    });
  }

  #serverLostEnd(): string {
    return sourceText("error.provider.acpServerLostEnded", { provider: this.#label });
  }

  #reportPromptUsage(thread: AcpThread, turn: AcpTurn, response: PromptResponse): void {
    const usage = this.#flavor.promptUsage ? this.#flavor.promptUsage(response) : response.usage;
    if (!usage) return;
    const subagentUsage = this.#flavor.subagentUsage?.(this.options.argv, thread.id) ?? [];
    this.emit("notification", {
      method: "openbot/usage",
      params: {
        threadId: thread.id,
        turnId: turn.id,
        promptId: randomUUID(),
        usage,
        ...(subagentUsage.length === 0 ? {} : { subagentUsage }),
        ...(turn.reportedCost === null ? {} : { cost: turn.reportedCost }),
      },
    });
  }

  #backgroundCommands(turn: AcpTurn): string {
    return this.#backgroundCommandIds(turn).join("\n");
  }

  #backgroundCommandIds(turn: AcpTurn): string[] {
    const failed =
      turn.providerError !== null ||
      turn.sdkFailureAt !== null ||
      this.#flavor.sdkHarness?.answerIsFailure.test(turn.text) === true;
    if (!this.#flavor.wakesAfterPromptEnds || !this.#steersByPrompt || turn.stopped || turn.quietNoUpdate || failed)
      return [];
    const ids: string[] = [];
    for (const [id, item] of turn.toolItems) {
      if (item.toolKind !== "execute" || item.status !== "in_progress") continue;
      if (isRecord(item.arguments) && item.arguments.IsDaemon === true) continue;
      ids.push(id);
    }
    return ids;
  }

  readonly #awaitSessionChange = Effect.fn("AcpAgentClient.awaitSessionChange")(function* (
    this: AcpAgentClient,
    thread: AcpThread,
    turn: AcpTurn,
  ) {
    const until = Date.now() + ACP_BACKGROUND_WATCH_MS;
    let before: string | undefined;
    let changedAt: number | null = null;
    while (Date.now() < until) {
      yield* Effect.sleep(ACP_BACKGROUND_POLL_MS);
      if (thread.activeTurn !== turn || turn.completing || turn.stopped) return "none";
      if (turn.steerReplies.length > 0) return "steered";
      if (turn.ownReply !== "none") {
        if (!ownReplyQuiet(turn)) continue;
        return turn.ownReply === "reported" ? "changed" : "replied";
      }
      if (changedAt !== null) {
        if (Date.now() - changedAt >= ACP_OWN_REPLY_WAIT_MS) return "changed";
        continue;
      }
      const read = yield* Effect.result(this.#sessionUpdatedAt(thread));
      if (Result.isFailure(read)) continue;
      if (read.success === null) return "none";
      if (before !== undefined && read.success !== before) changedAt = Date.now();
      before = read.success;
    }
    return "none";
  });

  readonly #steerSession = Effect.fn("AcpAgentClient.steerSession")(function* (
    this: AcpAgentClient,
    steer: NonNullable<AcpProviderOptions["steer"]>,
    thread: AcpThread,
    turn: AcpTurn,
    messageId: string | null,
    blocks: ContentBlock[],
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    if (messageId !== null) turn.unreadSteers.set(messageId, false);
    const openReplyId = openReplyMessageId(turn);
    const sent = yield* Effect.exit(
      steer(this.#sessionConnection(thread), { sessionId: thread.id, messageId, blocks }),
    );
    if (Exit.isFailure(sent)) {
      if (messageId !== null) turn.unreadSteers.delete(messageId);
      return yield* Effect.failCause(sent.cause);
    }
    if (thread.activeTurn !== turn || turn.completing)
      return yield* providerFailure(new Error(sourceText("error.backend.steerTurnChanged")));
    if (openReplyId !== null && openReplyId === openReplyMessageId(turn)) turn.steeredReplyId = openReplyId;
    if (messageId !== null) turn.unreadSteers.set(messageId, true);
  });

  readonly #steerByPrompt = Effect.fn("AcpAgentClient.steerByPrompt")(function* (
    this: AcpAgentClient,
    thread: AcpThread,
    turn: AcpTurn,
    prompt: ContentBlock[],
    userSteer: boolean,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    if (thread.activeTurn !== turn || turn.stopped || turn.completing || turn.waitingOnUser > 0)
      return yield* providerFailure(new Error(sourceText("error.backend.steerTurnChanged")));
    const open = turn.lastPrompt;
    const running = userSteer ? this.#backgroundCommandIds(turn) : [];
    if (running.length) prompt.unshift({ type: "text", text: geminiCommandSteerNote(running.length) });
    const reply = Deferred.makeUnsafe<Result.Result<PromptResponse, ProviderClientOperationError>>();
    turn.steerReplies.push(reply);
    yield* Effect.forkIn(
      this.#turnPrompt(thread, turn, prompt, running.length > 0).pipe(
        Effect.flatMap((result) => Deferred.succeed(reply, result)),
      ),
      this.#scope,
      { startImmediately: true },
    );
    if (this.#flavor.steerByPromptSince === undefined || !open || Deferred.isDoneUnsafe(open)) return;
    const first = yield* Effect.raceFirst(
      Effect.raceFirst(Deferred.await(reply), Deferred.await(open).pipe(Effect.as("taken" as const))),
      Effect.sleep(ACP_STEER_ANSWER_MS).pipe(Effect.as(null)),
    );
    if (first === "taken") {
      if (thread.activeTurn === turn && !turn.completing) this.#closeReplyBeforeSteer(thread, turn);
      return;
    }
    if (first === null || Result.isSuccess(first)) return;
    const index = turn.steerReplies.indexOf(reply);
    if (index >= 0) turn.steerReplies.splice(index, 1);
    turn.lastPrompt = open;
    turn.commandReplyPending = false;
    logger.warn("An ACP agent refused a steer prompt. The message waits in the queue.", {
      provider: this.provider,
      cause: this.#redact(failureText(first.failure.cause)),
    });
    return yield* providerFailure(new Error(sourceText("error.backend.steerTurnChanged")));
  });

  #turnPrompt(
    thread: AcpThread,
    turn: AcpTurn,
    prompt: ContentBlock[],
    commandReplyPending = false,
  ): Effect.Effect<Result.Result<PromptResponse, ProviderClientOperationError>> {
    return Effect.suspend(() => {
      const answered = Deferred.makeUnsafe<void>();
      turn.commandReplyPending = commandReplyPending;
      turn.lastPrompt = answered;
      return providerCall(() =>
        this.#trackedPrompt(thread, this.#sessionConnection(thread).prompt({ sessionId: thread.id, prompt })),
      ).pipe(Effect.result, Effect.ensuring(Deferred.succeed(answered, undefined)));
    });
  }

  #trackedPrompt(thread: AcpThread, request: Promise<PromptResponse>): Promise<PromptResponse> {
    thread.openPrompts += 1;
    const settle = () => {
      thread.openPrompts -= 1;
    };
    request.then(settle, settle);
    return request;
  }

  readonly #sendPrompt = Effect.fn("AcpAgentClient.sendPrompt")(function* (
    this: AcpAgentClient,
    thread: AcpThread,
    turn: AcpTurn,
    prompt: ContentBlock[],
    params: unknown,
  ): Effect.fn.Return<Result.Result<PromptResponse, ProviderClientOperationError>> {
    const send = this.#turnPrompt(thread, turn, prompt);
    if (!this.#flavor.promptOpenForBackgroundTasks || !this.#supportsSessionResume) return yield* send;
    const limit = this.options.firstUpdateMs ?? ACP_FIRST_UPDATE_MS;
    const silent = Effect.sleep(limit).pipe(
      Effect.flatMap(() => (turn.answered || turn.stopped ? Effect.never : Effect.succeed(SILENT_PROMPT))),
    );
    for (let attempt = 1; ; attempt += 1) {
      turn.answered = false;
      if (Deferred.isDoneUnsafe(turn.answer)) turn.answer = Deferred.makeUnsafe();
      const outcome = yield* Effect.raceFirst(send, silent);
      if (outcome !== SILENT_PROMPT) return outcome;
      logger.warn("An ACP agent sent nothing for a prompt.", { provider: this.provider, attempt, silentMs: limit });
      yield* providerCall(() => this.#sessionConnection(thread).cancel({ sessionId: thread.id })).pipe(Effect.ignore);
      const resumed =
        attempt === 1
          ? yield* Effect.result(
              this.#resumeWithTurnSettings(thread, thread.restore, params).pipe(
                this.#backgroundTimeout("session/resume", Math.max(this.#requestTimeoutMs, limit)),
              ),
            )
          : Result.fail(providerFailure(new Error("The prompt got no update after it was sent again.")));
      if (thread.activeTurn !== turn || turn.completing || turn.stopped)
        return Result.succeed({ stopReason: "cancelled" } satisfies PromptResponse);
      if (Result.isFailure(resumed)) {
        if (resumed.failure.cause instanceof TimeoutError)
          yield* Effect.forkIn(this.#endIfUnresponsive(thread), this.#scope);
        logger.warn("OpenBot ended a turn whose prompt got no update.", {
          provider: this.provider,
          reason: this.#redact(failureText(resumed.failure.cause)),
        });
        thread.needsResume = true;
        turn.failureCause = "stalled";
        turn.stoppedByOpenBot = true;
        turn.needsFreshSession = true;
        return Result.fail(
          providerFailure(
            sourceText("error.agent.turnStalled", {
              provider: this.#providerName(thread),
            }),
          ),
        );
      }
      turn.lastActivityAt = Date.now();
    }
  });

  readonly #resumeWithTurnSettings = Effect.fn("AcpAgentClient.resumeWithTurnSettings")(function* (
    this: AcpAgentClient,
    thread: AcpThread,
    restore: AcpSessionRestore,
    params: unknown,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    const model = thread.currentModelId;
    const resumedAt = Date.now();
    const restored = yield* this.#restoreSessionEffect(
      () => this.#sessionConnection(thread),
      { sessionId: thread.id, ...restore },
      "resume",
    );
    if (!thread.mcpListed) thread.mcpListed = this.#listedInTime(thread.mcp, resumedAt, Date.now() - resumedAt);
    thread.restore = restore;
    thread.configOptions = restored.configOptions ?? thread.configOptions;
    thread.currentModelId = currentModelFromSessionSetup(restored) ?? thread.currentModelId;
    yield* this.#configuration.applyConfig(thread, model, null, this.#models);
    yield* this.#applyTurnSettings(thread, params);
    this.#publishSessionSettings(thread);
  });

  readonly #sendAfterStaleSession = Effect.fn("AcpAgentClient.sendAfterStaleSession")(function* (
    this: AcpAgentClient,
    thread: AcpThread,
    turn: AcpTurn,
    params: unknown,
    send: () => Effect.Effect<Result.Result<PromptResponse, ProviderClientOperationError>>,
  ): Effect.fn.Return<Result.Result<PromptResponse, ProviderClientOperationError>> {
    logger.warn("An ACP agent refused a prompt for a stale session. OpenBot opens it again.", {
      provider: this.provider,
    });
    yield* providerCall(() => this.#sessionConnection(thread).closeSession({ sessionId: thread.id })).pipe(
      this.#backgroundTimeout("session/close"),
      Effect.ignore,
    );
    const reopened = yield* Effect.result(
      this.#resumeWithTurnSettings(thread, thread.restore, params).pipe(this.#backgroundTimeout("session/resume")),
    );
    if (thread.activeTurn !== turn || turn.stopped)
      return Result.succeed({ stopReason: "cancelled" } satisfies PromptResponse);
    if (Result.isSuccess(reopened)) {
      const sent = yield* send();
      if (Result.isSuccess(sent) || !this.#flavor.staleSession?.(sent.failure.cause, thread.id)) return sent;
    } else {
      thread.needsResume = true;
      logger.warn("OpenBot could not open again a stale session.", {
        provider: this.provider,
        reason: this.#redact(failureText(reopened.failure.cause)),
      });
    }
    return Result.fail(
      providerFailure(sourceText("error.provider.acpSessionStale", { provider: this.#providerName(thread) })),
    );
  });

  readonly #discardLostTurns = Effect.fn("AcpAgentClient.discardLostTurns")(function* (
    this: AcpAgentClient,
    sessionId: string,
    error: unknown,
  ): Effect.fn.Return<boolean> {
    const lostTurns = this.#flavor.lostTurns;
    if (!lostTurns || !(error instanceof RequestError) || !lostTurns.refusal.test(failureText(error))) return false;
    const transport = this.#threads.get(sessionId)?.transport ?? this.#transport;
    const discarded = yield* Effect.result(transport.run(lostTurns.discard(sessionId), this.#requestTimeoutMs));
    if (Result.isFailure(discarded)) {
      logger.warn("OpenBot could not discard the turns that an ACP agent lost.", {
        provider: this.provider,
        reason: this.#redact(failureText(discarded.failure.cause)),
      });
      return false;
    }
    logger.info("OpenBot discarded the turns that an ACP agent lost.", { provider: this.provider });
    return true;
  });

  readonly #leaveOutFailedMcpServer = Effect.fn("AcpAgentClient.leaveOutFailedMcpServer")(function* (
    this: AcpAgentClient,
    thread: AcpThread,
    turn: AcpTurn,
    response: PromptResponse,
    params: unknown,
  ): Effect.fn.Return<boolean, ProviderClientOperationError> {
    if (
      !this.#flavor.sdkHarness ||
      thread.activeTurn !== turn ||
      turn.completing ||
      turn.stopped ||
      response.stopReason !== "end_turn" ||
      turn.sdkFailureAt !== 0 ||
      turn.thoughtStarted ||
      turn.toolItems.size > 0 ||
      !this.#supportsSessionResume
    )
      return false;
    const failed = this.#failedMcpServer(thread, turn, turn.text);
    if (!failed) return false;
    const { server, detail, started } = failed;
    thread.leftOutMcpServers.set(server, turn.id);
    this.#reportFailedMcpServer(thread.cwd, server.name, detail);
    const stale = thread.transport;
    if (started && stale) {
      const transport = yield* this.#startSessionProcess(() => thread);
      this.#openingSessionProcesses.delete(transport);
      thread.transport = transport;
      yield* stale.stop(Effect.void).pipe(Effect.ignore);
    }
    const restore = { ...thread.restore, mcpServers: thread.restore.mcpServers.filter((entry) => entry !== server) };
    yield* this.#resumeWithTurnSettings(thread, restore, params).pipe(
      Effect.onError(() =>
        Effect.sync(() => {
          if (started && stale) thread.needsResume = true;
        }),
      ),
    );
    turn.text = "";
    turn.sdkFailureAt = null;
    turn.textToolCallAt = null;
    turn.receivedOutput = false;
    turn.textMessageId = null;
    turn.textMessageStart = 0;
    turn.leadingThought = new LeadingThoughtSplitter();
    turn.steeredReplyId = null;
    turn.messageChunks = 0;
    turn.lastChunkAt = null;
    return true;
  });

  #failedMcpServer(
    thread: AcpThread,
    turn: AcpTurn,
    text: string,
  ): { server: McpServer; detail: string; started: boolean } | undefined {
    const harness = this.#flavor.sdkHarness;
    const given = thread.restore.mcpServers.filter((entry) => !thread.mcp.servers.some((bridge) => bridge === entry));
    const failure = harness?.mcpLoadFailure(text);
    if (failure) {
      const server = given.find((entry) => entry.name === failure.name);
      const detail = sourceText("error.backend.mcpServerFailedToStart", { reason: failure.reason });
      return server && { server, detail, started: false };
    }
    const refusable = [...given];
    for (const [server, turnId] of thread.leftOutMcpServers) if (turnId !== turn.id) refusable.push(server);
    if (refusable.length === 0 || !harness?.refusedMcpTools) return undefined;
    const names = [...refusable.map((entry) => entry.name), ...this.#ownMcpServerNames(thread.cwd)];
    for (const tool of harness.refusedMcpTools(text, this.options.argv, thread.id)) {
      const name = names
        .filter((candidate) => tool.startsWith(`mcp_${candidate}_`))
        .sort((a, b) => b.length - a.length)[0];
      const server = refusable.find((entry) => entry.name === name);
      if (server) {
        const shown = tool.slice(`mcp_${server.name}_`.length);
        return { server, detail: sourceText("error.backend.mcpToolSchemaRefused", { tool: shown }), started: true };
      }
    }
    return undefined;
  }

  #reportMcpServerFailure(thread: AcpThread, { name, reason }: AcpMcpServerFailure): void {
    const server = thread.restore.mcpServers.find((entry) => entry.name === name);
    if (!server) return;
    if (thread.mcp.servers.some((bridge) => bridge === server)) {
      this.emit("diagnostic", this.#redact(`${this.#label} could not start OpenBot's MCP server ${name}: ${reason}`));
      return;
    }
    const kind = mcpProviderFailureKind(reason);
    if (kind !== "sign_in" && kind !== "timeout") {
      this.#reportFailedMcpServer(thread.cwd, name, sourceText("error.backend.mcpServerFailedToStart", { reason }));
      return;
    }
    const saved = this.#savedMcpServerName(thread.cwd, name);
    logger.warn("An ACP agent could not start an MCP server.", {
      provider: this.provider,
      server: saved,
      reason: this.#redact(reason),
    });
    this.options.reportMcpDrops?.(this.provider, [
      {
        name: saved,
        reason: "failed_in_provider",
        detail: sourceText(MCP_PROVIDER_FAILURE_TEXT[kind], {
          provider: agentProviderName(this.provider),
          name: saved,
        }),
        ...(kind === "sign_in" ? { signIn: true } : {}),
      },
    ]);
  }

  #reportFailedMcpServer(cwd: string, name: string, detail: string): void {
    this.options.reportMcpDrops?.(this.provider, [
      { name: this.#savedMcpServerName(cwd, name), reason: "failed_to_start", detail },
    ]);
  }

  #savedMcpServerName(cwd: string, name: string): string {
    const own = this.#ownMcpServerNames(cwd);
    const configured = this.options
      .mcpServers?.()
      .find((config) => acpMcpServerName(config, own, this.#flavor.mcpServerName) === name);
    return configured?.name ?? name;
  }

  #ownMcpServerNames(cwd: string): readonly string[] {
    return this.#flavor.ownMcpServerNames?.(cwd, this.options.argv) ?? [];
  }

  #mcpPermissionCall(
    thread: AcpThread,
    toolCall: RequestPermissionRequest["toolCall"],
  ): { reason: string; input: string | null; appTool: string } | null {
    const names = [...thread.restore.mcpServers.map((entry) => entry.name), ...this.#ownMcpServerNames(thread.cwd)];
    const call = mcpToolCallTarget(toolCall, names, this.#flavor.serverToolTitle);
    if (!call) return null;
    const app = this.#savedMcpServerName(thread.cwd, call.server);
    const input = printableInput(call.input);
    const shown = input && input !== "{}" ? this.#redact(input) : null;
    return {
      reason: sourceText("status.agent.mcpToolApproval", { app, tool: readableToolName(call.tool, call.server) }),
      input: shown && cutApprovalInput(shown),
      appTool: [call.server, call.tool].join("\u0000"),
    };
  }

  #withMcpReconnects(
    servers: readonly AcpMcpServer[],
    usable: readonly UsableMcpServer[],
    own: readonly string[],
  ): AcpMcpServer[] {
    const reconnect = this.#flavor.mcpServersPerDirectory ? this.options.mcpReconnect : undefined;
    if (!reconnect) return [...servers];
    const counts = new Map<string, number>();
    for (const { config, error } of usable) {
      const name = acpMcpServerName(config, own, this.#flavor.mcpServerName);
      if (error === undefined && !counts.has(name)) counts.set(name, reconnect(config.id));
    }
    return servers.map((server) => {
      const count = counts.get(server.name) ?? 0;
      if (!("type" in server) || count === 0) return server;
      return { ...server, headers: [...server.headers, { name: MCP_RECONNECT_HEADER, value: String(count) }] };
    });
  }

  #mcpLoadFailureMessage(thread: AcpThread, detail: string): string | null {
    const failure = this.#flavor.sdkHarness?.mcpLoadFailure(detail);
    if (!failure || thread.mcp.servers.some((bridge) => bridge.name === failure.name)) return null;
    this.emit("diagnostic", this.#redact(detail));
    const own = this.#ownMcpServerNames(thread.cwd);
    const configured = this.options
      .mcpServers?.()
      .find((config) => acpMcpServerName(config, own, this.#flavor.mcpServerName) === failure.name);
    return configured
      ? sourceText("error.backend.mcpServerFailedForProvider", { provider: this.#label, name: configured.name })
      : sourceText("error.provider.acpOwnMcpServerFailed", { provider: this.#label, name: failure.name });
  }

  #sessionUpdate(notification: SessionNotification): void {
    if (notification.sessionId === this.#privateSession?.sessionId) {
      const update = notification.update;
      if (update.sessionUpdate === "agent_message_chunk" && update.content.type === "text")
        this.#privateAnswer?.push(update.content.text);
      return;
    }
    const replay = this.#historyReplays.get(notification.sessionId);
    if (replay) {
      this.#historyUpdate(replay, notification);
      return;
    }
    const background = this.#backgroundReplays.get(notification.sessionId);
    if (background) {
      background.push(notification.update);
      return;
    }
    const thread = this.#threads.get(notification.sessionId);
    if (!thread) return;
    const update = notification.update;
    if (update.sessionUpdate === "tool_call_update" && (update.status === "completed" || update.status === "failed"))
      thread.workHold?.commands.delete(update.toolCallId);
    const active = thread.activeTurn;
    if (active && this.#confirmsPrompt(thread, update)) active.promptConfirmed = true;
    if (active && !this.#flavor.modelRetryUpdate?.(update)) {
      active.lastActivityAt = Date.now();
      active.modelRetries = 0;
    } else if (active && ++active.modelRetries === 1) {
      active.lastActivityAt = Date.now();
    }
    if (update.sessionUpdate === "config_option_update") {
      thread.configOptions = update.configOptions;
      this.#publishSessionSettings(thread);
      return;
    }
    if (update.sessionUpdate === "usage_update") {
      if (active?.awaitingCommands && active.ownReply === "open") active.ownReply = "ended";
      if (
        active?.commandReplyPending &&
        !active.completing &&
        active.text.trim() &&
        active.textToolCallAt === null &&
        this.#backgroundCommandIds(active).length > 0
      ) {
        active.commandReplyPending = false;
        this.#completeMessage(thread, active, "final_answer");
      }
      if (thread.contextUsed !== null && update.used < thread.contextUsed * ACP_COMPACTION_CONTEXT_RATIO)
        this.#compacted(thread);
      thread.contextUsed = update.used;
      const cost = update.cost;
      if (thread.activeTurn && cost?.currency === "USD" && Number.isFinite(cost.amount) && cost.amount >= 0)
        thread.activeTurn.reportedCost = cost.amount;
      if (Number.isFinite(update.used) && update.used >= 0 && Number.isFinite(update.size) && update.size > 0)
        this.emit("notification", {
          method: "thread/tokenUsage/updated",
          params: {
            threadId: thread.id,
            tokenUsage: { last: { totalTokens: update.used }, modelContextWindow: update.size },
          },
        });
      return;
    }
    if (update.sessionUpdate === "compaction_update") {
      if (update.status === "completed") this.#compacted(thread);
      return;
    }
    const compactionId = this.#flavor.finishedCompaction?.(update);
    if (compactionId) {
      this.#compacted(thread, compactionId);
      return;
    }
    const turn = thread.activeTurn ?? this.#catchOwnReply(thread, update);
    if (!turn || turn.completing) return;
    const step = turn.awaitingCommands ? ownReplyStep(update) : null;
    if (step === "open" || (step === "reported" && turn.ownReply === "none")) turn.ownReply = step;
    if (turn.beforeWakeEcho) {
      if (update.sessionUpdate === "user_message_chunk" && update.content.type === "text") {
        if (isTurnContextBlock(update.content.text)) turn.beforeWakeEcho = null;
        return;
      }
      if (SESSION_STATE_UPDATES.has(update.sessionUpdate) || update.sessionUpdate === "tool_call_update") return;
      if (update.sessionUpdate !== "tool_call") {
        markAnswered(turn);
        turn.beforeWakeEcho.push(update);
        return;
      }
      this.#releaseBeforeWakeEcho(thread, turn);
    }
    if (this.#isEventReply(thread, turn, update)) return;
    if (!turn.stopped && this.#flavor.attemptRetry?.(update)) this.#closeRetriedAttempt(thread, turn);
    const retry = turn.stopped ? null : this.#flavor.retryUpdate?.(update);
    if (retry) {
      turn.retrying = "model";
      this.#emitTurnProgress(thread, turn, this.#modelRetryStatus(thread, retry));
    }
    if (turn.retrying && !SESSION_STATE_UPDATES.has(update.sessionUpdate)) {
      const recovered =
        turn.retrying === "model"
          ? sourceText("status.provider.modelRetryRecovered")
          : sourceText("status.provider.retryRecovered", { provider: this.#providerName(thread) });
      delete turn.retrying;
      this.#emitTurnProgress(thread, turn, recovered);
    }
    this.#applyTurnUpdate(thread, turn, update);
  }

  #isEventReply(thread: AcpThread, turn: AcpTurn, update: SessionUpdate): boolean {
    const failure = turn.replyFailure;
    if (failure && !SESSION_STATE_UPDATES.has(update.sessionUpdate)) {
      turn.replyFailure = null;
      if (turn.providerError === failure.failure) turn.providerError = null;
      this.#applyTurnUpdate(thread, turn, {
        sessionUpdate: "agent_message_chunk",
        content: { type: "text", text: failure.reply },
      });
    }
    const text =
      update.sessionUpdate === "agent_message_chunk" && update.content.type === "text" ? update.content.text : null;
    const event = text === null ? undefined : turn.eventReplies.find(({ reply }) => reply === text);
    if (!event) return false;
    turn.eventReplies.splice(turn.eventReplies.indexOf(event), 1);
    if (event.failure === null) {
      turn.retrying = "model";
      turn.eventRetries += 1;
      this.#emitTurnProgress(
        thread,
        turn,
        sourceText("status.provider.modelRetryServerError", { provider: this.#label, attempt: turn.eventRetries }),
      );
      return true;
    }
    turn.receivedOutput = true;
    turn.replyFailure = event;
    turn.providerError ??= event.failure;
    return true;
  }

  #consumeMessage(message: unknown, permissionRequests: PermissionRequestCalls): boolean {
    if (!isRecord(message) || typeof message.method !== "string" || !isRecord(message.params)) return false;
    if (message.method === CLIENT_METHODS.session_update && this.#promptSuggestionUpdate(message.params)) return true;
    if (message.method === CLIENT_METHODS.session_request_permission)
      this.#notePermissionRequest(permissionRequests, message.id, message.params);
    if (message.method === PROTOCOL_METHODS.cancel_request)
      this.#permissionRequestCancelled(permissionRequests, message.params.requestId);
    const event = this.#flavor.replyEvent?.(message.method, message.params);
    const turn = event ? this.#threads.get(event.sessionId)?.activeTurn : undefined;
    if (!event || !turn || turn.completing || turn.stopped) return false;
    turn.eventReplies.push({ reply: event.reply, failure: event.failure });
    return false;
  }

  #promptSuggestionUpdate(params: DynamicRecord): boolean {
    const update = getRecord(params, "update");
    if (getString(update, "sessionUpdate") !== PROMPT_SUGGESTIONS_UPDATE) return false;
    const sessionId = getString(params, "sessionId");
    const thread = sessionId ? this.#threads.get(sessionId) : undefined;
    const turnId = thread?.activeTurn?.id ?? thread?.lastTurnId;
    const text = promptSuggestionText(update);
    if (thread && turnId && text)
      this.emit("notification", {
        method: "openbot/prompt-suggestion",
        params: { threadId: thread.id, turnId, text },
      });
    return true;
  }

  #notePermissionRequest(permissionRequests: PermissionRequestCalls, id: unknown, params: DynamicRecord): void {
    const sessionId = getString(params, "sessionId");
    const toolCallId = getString(getRecord(params, "toolCall"), "toolCallId");
    if ((typeof id === "string" || typeof id === "number") && sessionId && toolCallId)
      permissionRequests.set(id, toolCallKey(sessionId, toolCallId));
  }

  #permissionRequestCancelled(permissionRequests: PermissionRequestCalls, requestId: unknown): void {
    if (typeof requestId !== "string" && typeof requestId !== "number") return;
    const call = permissionRequests.get(requestId);
    if (call === undefined) return;
    permissionRequests.delete(requestId);
    const waiting = this.#openPermissionToolCalls.get(call);
    if (waiting) waiting.abort(PROVIDER_STOPPED_WAITING);
    else this.#cancelledPermissionCalls.add(call);
  }

  #forgetPermissionRequest(permissionRequests: PermissionRequestCalls, params: RequestPermissionRequest): void {
    const call = toolCallKey(params.sessionId, params.toolCall.toolCallId);
    this.#cancelledPermissionCalls.delete(call);
    for (const [requestId, requestCall] of permissionRequests) {
      if (requestCall !== call) continue;
      permissionRequests.delete(requestId);
      return;
    }
  }

  #releaseBeforeWakeEcho(thread: AcpThread, turn: AcpTurn): void {
    const held = turn.beforeWakeEcho ?? [];
    turn.beforeWakeEcho = null;
    for (const update of held) this.#applyTurnUpdate(thread, turn, update);
  }

  #emitTurnProgress(thread: AcpThread, turn: AcpTurn, detail: string): void {
    this.emit("notification", {
      method: "openbot/turn-progress",
      params: { threadId: thread.id, turnId: turn.id, detail },
    });
  }

  contextWindow(externalThreadId: string): number | null {
    const thread = this.#threads.get(externalThreadId);
    return (thread && this.options.customEndpoint?.(thread.currentModelId)?.contextWindow) ?? null;
  }

  servesLocalModel(externalThreadId: string): boolean {
    const thread = this.#threads.get(externalThreadId);
    return thread !== undefined && this.options.localModel?.(thread.currentModelId) === true;
  }

  #modelRetryStatus(
    thread: AcpThread,
    retry: { attempt: number; cause: AcpRetryCause; connection?: AcpConnectionFailure },
  ): string {
    const endpoint = this.options.customEndpoint?.(thread.currentModelId);
    if (retry.connection && endpoint?.host)
      return sourceText(ENDPOINT_RETRY_STATUS[retry.connection], {
        provider: endpoint.name,
        host: endpoint.host,
        attempt: retry.attempt,
      });
    return sourceText(MODEL_RETRY_STATUS[retry.cause], { provider: this.#label, attempt: retry.attempt });
  }

  #providerName(thread: AcpThread): string {
    return this.options.customEndpoint?.(thread.currentModelId)?.name ?? this.#label;
  }

  #applyTurnUpdate(thread: AcpThread, turn: AcpTurn, update: SessionUpdate): void {
    const heldFailure =
      update.sessionUpdate === "tool_call_update" &&
      update.status === "failed" &&
      turn.unshownTools.has(update.toolCallId);
    if (!SESSION_STATE_UPDATES.has(update.sessionUpdate) && !heldFailure) this.#releaseHeldToolFailures(thread, turn);
    if (STEER_READ_UPDATES.has(update.sessionUpdate))
      for (const [messageId, accepted] of turn.unreadSteers) if (accepted) turn.unreadSteers.delete(messageId);
    if (!SESSION_STATE_UPDATES.has(update.sessionUpdate)) markAnswered(turn);
    const text =
      update.sessionUpdate === "agent_message_chunk" && update.content.type === "text" ? update.content.text : null;
    const attempt = text === null ? null : (this.#flavor.sdkHarness?.retryNotice?.(text) ?? null);
    if (text !== null && attempt !== null) {
      turn.retryNotices += text;
      this.#emitTurnProgress(
        thread,
        turn,
        sourceText("status.provider.modelRetryServerError", { provider: this.#label, attempt }),
      );
      return;
    }
    if (turn.retryNotices && !SESSION_STATE_UPDATES.has(update.sessionUpdate)) {
      const notices = turn.retryNotices;
      turn.retryNotices = "";
      if (text !== null && this.#flavor.sdkHarness?.answerIsFailure.test(`\n${text.replace(/^\n+/u, "")}`)) {
        turn.sdkFailureAt ??= turn.text.length;
        turn.text += notices;
      } else this.#emitTurnProgress(thread, turn, sourceText("status.provider.modelRetryRecovered"));
    }
    if (this.#flavor.unsentBackgroundTurns) {
      const taskTurns = this.#flavor.unsentTaskTurns;
      const id = shownEntryId(update, taskTurns?.toolCallKey);
      if (taskTurns && !id) thread.shownTail = withShownText(thread.shownTail, update);
      else if (id && taskTurns && !thread.shownIds.has(id)) thread.shownTail = EMPTY_SHOWN_TAIL;
      if (id) thread.shownIds.add(id);
    }
    if (update.sessionUpdate === "agent_message_chunk" && update.content.type === "text") {
      if (this.#flavor.noiseChunk?.test(update.content.text)) return;
      if (this.#flavor.signInLostChunk?.test(update.content.text)) {
        turn.receivedOutput = true;
        turn.signInLost = true;
        turn.failureCause = "authentication";
        turn.providerError = sourceText("error.provider.acpSignInLost", { provider: this.#label });
        return;
      }
      if (this.#flavor.planUsedUpChunk?.test(update.content.text)) {
        turn.receivedOutput = true;
        turn.failureCause = "usage_limit";
        turn.providerError = sourceText("error.provider.acpPlanUsedUp", { provider: this.#label });
        return;
      }
      if (this.#flavor.connectionLostChunk?.test(update.content.text)) {
        turn.receivedOutput = true;
        turn.failureCause = "network";
        turn.providerError = sourceText("error.provider.acpServerLost", { provider: this.#label });
        return;
      }
      if (!turn.text.trim() && this.#flavor.emptyReplyChunk?.test(update.content.text)) {
        if (turn.answerOptional) return;
        turn.receivedOutput = true;
        turn.failureCause = "empty_answer";
        turn.providerError = sourceText("error.provider.acpNoAnswer", { provider: this.#label });
        return;
      }
      const quota = this.#flavor.sdkHarness?.quota(update.content.text) ?? null;
      if (quota !== null) {
        turn.receivedOutput = true;
        turn.failureCause = "usage_limit";
        turn.providerError = quota;
        return;
      }
      if (this.#flavor.resumesAnswerAfterThought?.report.test(update.content.text)) {
        turn.receivedOutput = true;
        this.#completeThought(thread, turn);
        this.#appendThought(thread, turn, update.content.text.trim());
        this.#completeThought(thread, turn);
        return;
      }
      if (HARNESS_ERROR_CHUNK.test(update.content.text)) {
        const error = update.content.text.trim();
        turn.receivedOutput = true;
        turn.leadingThought = new LeadingThoughtSplitter();
        turn.interruptedAnswer = [turn.text.trim() || turn.interruptedAnswer, error].filter(Boolean).join("\n\n");
        this.#completeThought(thread, turn);
        this.#completeMessage(thread, turn, "commentary");
        this.#appendThought(thread, turn, error);
        this.#completeThought(thread, turn);
        return;
      }
      if (turn.failureCause === "network" && update.content.text.trim()) {
        turn.failureCause = null;
        turn.providerError = null;
      }
      if (update.content.text) this.#completeThought(thread, turn);
      const messageId = contentMessageId(update);
      let text = update.content.text;
      if (this.#flavor.leadingTaggedThoughts) {
        text = this.#takeLeadingThought(thread, turn, messageId, text);
        if (!text && update.content.text) return;
      }
      const chunk = text;
      if (
        this.#flavor.messagePerId &&
        text &&
        messageId &&
        turn.textMessageId &&
        messageId !== turn.textMessageId &&
        turn.text
      ) {
        if (answersSteer(turn)) this.#holdReply(turn);
        else {
          text = `${turn.text.endsWith("\n\n") ? "" : turn.text.endsWith("\n") ? "\n" : "\n\n"}${text}`;
          turn.textMessageStart = turn.text.length + text.length - chunk.length;
        }
      }
      if (this.#flavor.resendsAnswer && text) {
        turn.messageChunks = turn.text && messageId && messageId === turn.textMessageId ? turn.messageChunks + 1 : 1;
        turn.lastChunkAt = turn.messageChunks > 2 ? turn.text.length : null;
      }
      if (messageId && (text || !turn.textMessageId)) turn.textMessageId = messageId;
      if (
        turn.sdkFailureAt === null &&
        (this.#flavor.sdkHarness?.answerIsFailure.test(text) ||
          (!turn.text && this.#flavor.sdkHarness?.mcpLoadFailure(text)))
      )
        turn.sdkFailureAt = turn.text.length;
      const textToolCall = turn.sdkFailureAt === null ? this.#flavor.sdkHarness?.textToolCall : undefined;
      let released = "";
      if (
        textToolCall &&
        turn.textToolCallAt === null &&
        textToolCall.starts.some((start) => text.trimStart().startsWith(start))
      )
        turn.textToolCallAt = turn.text.length;
      else if (textToolCall && (turn.textToolCallAt === 0 || (turn.textToolCallAt === null && !turn.text))) {
        const message = (turn.text + text).trimStart();
        if (textToolCall.starts.some((start) => message.startsWith(start) || start.startsWith(message)))
          turn.textToolCallAt = 0;
        else if (turn.textToolCallAt === 0) {
          turn.textToolCallAt = null;
          released = turn.text;
        }
      }
      const held = turn.sdkFailureAt !== null || turn.textToolCallAt !== null;
      if (turn.answerPaused && text) {
        turn.answerPaused = false;
        if (!/\s$/u.test(turn.text) && !/^\s/u.test(text)) text = `\n${text}`;
      }
      if ((chunk.trim() || released.trim()) && !held) {
        turn.receivedOutput = true;
        turn.interruptedAnswer = null;
        if (turn.stallCancel) turn.stallCancel = "answered";
      }
      if (text.trim() && !held) {
        turn.attemptText = true;
        this.#replaceRetriedAttempt(thread, turn);
      }
      if (this.#flavor.streamAnswerBeforePromptReturns && text && !held) {
        if (!turn.text || released)
          this.emit("notification", {
            method: "item/started",
            params: {
              threadId: thread.id,
              turnId: turn.id,
              item: { id: turn.itemId, type: "agentMessage", phase: "final_answer" },
            },
          });
        this.emit("notification", {
          method: "item/agentMessage/delta",
          params: { threadId: thread.id, turnId: turn.id, itemId: turn.itemId, delta: released + text },
        });
      }
      turn.text += text;
      return;
    }
    if (update.sessionUpdate === "agent_thought_chunk" && update.content.type === "text") {
      if (update.content.text.trim()) turn.reasoned = true;
      const part = update.content.text ? this.#thoughtPart(update) : null;
      const opensPart = part !== null && turn.thoughtPart !== null && part !== turn.thoughtPart;
      turn.thoughtPart = part ?? turn.thoughtPart;
      this.#appendThought(thread, turn, thoughtPartText(turn.thought, opensPart, update.content.text));
      return;
    }
    if (update.sessionUpdate === "tool_call" || update.sessionUpdate === "tool_call_update") {
      turn.receivedOutput = true;
      if (update.sessionUpdate === "tool_call") {
        this.#completeThought(thread, turn);
        this.#completeMessage(thread, turn, "commentary");
      }
      const name = update.name ?? update.title ?? turn.toolNames.get(update.toolCallId) ?? "tool";
      turn.toolNames.set(update.toolCallId, name);
      const toolKind = update.kind ?? turn.toolKinds.get(update.toolCallId) ?? "other";
      turn.toolKinds.set(update.toolCallId, toolKind);
      const swept = this.#isApprovedEditSweep(turn, update, toolKind);
      const reported = swept ? "completed" : update.status;
      const status = reported ?? turn.toolItems.get(update.toolCallId)?.status;
      const item: ThreadItem = {
        ...(turn.toolItems.get(update.toolCallId) ?? {}),
        id: update.toolCallId,
        type: "toolCall",
        name,
        toolKind,
        ...(status === undefined ? {} : { status }),
        arguments: update.rawInput ?? turn.toolItems.get(update.toolCallId)?.arguments,
        result: (swept ? undefined : update.rawOutput) ?? turn.toolItems.get(update.toolCallId)?.result,
        ...(reported === "failed" && update.content ? { error: update.content } : {}),
      };
      turn.toolItems.set(update.toolCallId, item);
      if (update.locations?.length) turn.toolLocations.set(update.toolCallId, update.locations);
      if (this.#holdsUnshownTool(turn, update, reported)) return;
      if (reported === "in_progress" || reported === "completed" || reported === "failed") turn.attemptText = false;
      this.#foldSubagentTool(thread, turn, update.toolCallId, update.content, item);
      const mediaKind = this.#flavor.mediaTools?.kind(update) ?? turn.mediaKinds.get(update.toolCallId);
      if (mediaKind) turn.mediaKinds.set(update.toolCallId, mediaKind);
      const shown =
        mediaKind && this.#flavor.mediaTools ? this.#flavor.mediaTools.item(mediaKind, item, update.content) : item;
      this.emit("notification", {
        method: reported === "completed" || reported === "failed" ? "item/completed" : "item/started",
        params: {
          threadId: thread.id,
          turnId: turn.id,
          filePaths: (update.locations?.length ? update.locations : turn.toolLocations.get(update.toolCallId))?.map(
            (location) => location.path,
          ),
          item: shown,
        },
      });
      const toolPlan =
        update.status === "completed" && name === this.#flavor.planTool ? acpToolPlanSteps(update.rawOutput) : null;
      if (toolPlan) this.#showPlan(thread, turn, toolPlan);
      if (reported === "completed" || reported === "failed") {
        if (!turn.stopped) {
          const call = toolCallKey(thread.id, update.toolCallId);
          this.#openQuestionToolCalls.get(call)?.abort(PROVIDER_STOPPED_WAITING);
          this.#openPermissionToolCalls.get(call)?.abort(PROVIDER_STOPPED_WAITING);
        }
        turn.messages.push(shown);
        turn.toolItems.delete(update.toolCallId);
        turn.toolLocations.delete(update.toolCallId);
        turn.mediaKinds.delete(update.toolCallId);
        this.#countRepeatedStep(thread, turn, update.toolCallId, item, update.content, reported === "failed");
      }
      if (
        this.#flavor.unsentBackgroundTurns &&
        ((update.status === "completed" &&
          startsBackgroundTask(update.rawOutput, this.#flavor.backgroundJobTurns === true)) ||
          this.#flavor.unsentTaskTurns?.startsTask(update.toolCallId, update.rawInput))
      )
        this.#watchBackground(thread);
      return;
    }
    if (update.sessionUpdate === "plan") this.#showPlan(thread, turn, acpPlanSteps(update.entries));
  }

  #showPlan(thread: AcpThread, turn: AcpTurn, plan: PlanUpdateStep[]): void {
    turn.showedPlanOrCompaction = true;
    this.emit("notification", {
      method: PLAN_UPDATED_METHOD,
      params: { threadId: thread.id, turnId: turn.id, explanation: null, plan },
    });
  }

  #holdReply(turn: AcpTurn, phase?: "final_answer"): void {
    const item = {
      id: turn.itemId,
      type: "agentMessage",
      text: turn.text,
      ...(phase === undefined ? {} : { phase }),
    } satisfies ThreadItem;
    turn.messages.push(item);
    turn.heldReplies.push(item);
    this.#endMessage(turn);
  }

  #closeReplyBeforeSteer(thread: AcpThread, turn: AcpTurn): void {
    this.#completeThought(thread, turn);
    if (turn.text.trim() && turn.sdkFailureAt === null && turn.textToolCallAt === null)
      this.#holdReply(turn, "final_answer");
  }

  #settleHeldReplies(thread: AcpThread, turn: AcpTurn, phase: "commentary" | "final_answer"): void {
    for (const held of turn.heldReplies.splice(0)) {
      held.phase ??= phase;
      this.emit("notification", {
        method: "item/completed",
        params: { threadId: thread.id, turnId: turn.id, item: held },
      });
    }
  }

  #holdsUnshownTool(turn: AcpTurn, update: AcpToolCallUpdate, reported: string | null | undefined): boolean {
    if (!this.#flavor.attemptRetry) return false;
    const id = update.toolCallId;
    const waitsForInput = reported === "pending" && isEmptyToolInput(update.rawInput);
    if (update.sessionUpdate === "tool_call" && waitsForInput) {
      turn.unshownTools.add(id);
      return true;
    }
    if (!turn.unshownTools.has(id)) return false;
    if (reported === "failed") {
      turn.heldToolFailures.set(id, update);
      return true;
    }
    if (waitsForInput) return true;
    turn.unshownTools.delete(id);
    return false;
  }

  #releaseHeldToolFailures(thread: AcpThread, turn: AcpTurn): void {
    for (const [id, failure] of turn.heldToolFailures) {
      turn.heldToolFailures.delete(id);
      turn.unshownTools.delete(id);
      this.#applyTurnUpdate(thread, turn, failure);
    }
  }

  #forgetUnshownTools(turn: AcpTurn): void {
    for (const id of turn.unshownTools) {
      turn.toolItems.delete(id);
      turn.toolNames.delete(id);
      turn.toolKinds.delete(id);
      turn.toolLocations.delete(id);
      turn.mediaKinds.delete(id);
    }
    turn.unshownTools.clear();
    turn.heldToolFailures.clear();
  }

  #closeRetriedAttempt(thread: AcpThread, turn: AcpTurn): void {
    this.#forgetUnshownTools(turn);
    turn.leadingThought = new LeadingThoughtSplitter();
    if (!turn.attemptText) return;
    turn.attemptText = false;
    this.#completeThought(thread, turn);
    const cutItemId = turn.itemId;
    this.#completeMessage(thread, turn, "commentary");
    if (turn.messages.some((item) => item.id === cutItemId)) turn.retriedAttemptItemId = cutItemId;
    else this.#showRetryNote(thread, turn);
    turn.repeatedTexts.delete("commentary");
  }

  #completeWaitText(thread: AcpThread, turn: AcpTurn): void {
    this.#settleHeldReplies(thread, turn, "final_answer");
    if (!turn.text.trim() && turn.interruptedAnswer) turn.text = turn.interruptedAnswer;
    turn.interruptedAnswer = null;
    const itemId = turn.itemId;
    const counted = turn.repeatedTexts.get("commentary");
    turn.repeatedTexts.delete("commentary");
    this.#completeMessage(thread, turn, "commentary");
    if (counted) turn.repeatedTexts.set("commentary", counted);
    else turn.repeatedTexts.delete("commentary");
    if (turn.messages.some((item) => item.id === itemId)) turn.waitTextItemId = itemId;
  }

  #answerWithWaitText(thread: AcpThread, turn: AcpTurn, status: string): void {
    const id = turn.waitTextItemId;
    turn.waitTextItemId = null;
    if (id === null || status !== "completed" || turn.stopped || turn.providerError !== null) return;
    const index = turn.messages.findIndex((item) => item.id === id);
    const waitText = turn.messages[index];
    if (waitText === undefined) return;
    const answered = turn.messages
      .slice(index + 1)
      .some((item) => item.type === "agentMessage" && item.phase === "final_answer" && item.text?.trim());
    if (answered) return;
    const item = { ...waitText, phase: "final_answer" } satisfies ThreadItem;
    turn.messages[index] = item;
    this.emit("notification", { method: "item/completed", params: { threadId: thread.id, turnId: turn.id, item } });
  }

  #showRetryNote(thread: AcpThread, turn: AcpTurn): void {
    turn.text = sourceText("status.provider.modelAttemptRetried", { provider: this.#label });
    this.#completeMessage(thread, turn, "commentary");
  }

  #replaceRetriedAttempt(thread: AcpThread, turn: AcpTurn): void {
    const id = turn.retriedAttemptItemId;
    if (id === null) return;
    turn.retriedAttemptItemId = null;
    const index = turn.messages.findIndex((item) => item.id === id);
    if (index < 0) return;
    const item = {
      id,
      type: "agentMessage",
      phase: "commentary",
      text: sourceText("status.provider.modelAttemptRetried", { provider: this.#label }),
    } satisfies ThreadItem;
    turn.messages[index] = item;
    this.emit("notification", { method: "item/completed", params: { threadId: thread.id, turnId: turn.id, item } });
  }

  #completeMessage(
    thread: AcpThread,
    turn: AcpTurn,
    phase: "commentary" | "final_answer",
    failureReport = false,
  ): void {
    if (this.#flavor.leadingTaggedThoughts) this.#releaseLeadingThought(thread, turn);
    this.#settleHeldReplies(thread, turn, phase);
    if (phase === "final_answer") {
      if (!turn.text.trim() && turn.interruptedAnswer) turn.text = turn.interruptedAnswer;
      turn.interruptedAnswer = null;
    }
    const textToolCallAt = turn.textToolCallAt;
    if (textToolCallAt !== null) {
      const held = turn.text.slice(textToolCallAt);
      if (this.#flavor.sdkHarness?.textToolCall?.whole.test(held)) {
        turn.text = turn.text.slice(0, textToolCallAt);
        if (!turn.text.trim()) {
          this.#endMessage(turn);
          return;
        }
      } else if (held.trim() && turn.sdkFailureAt === null) {
        turn.receivedOutput = true;
        if (phase === "commentary") turn.interruptedAnswer = null;
      }
    }
    const failureAt = turn.sdkFailureAt;
    if (
      phase === "commentary" &&
      failureAt !== null &&
      (turn.receivedOutput || turn.answerOptional) &&
      this.#flavor.sdkHarness?.emptyOutputFailure?.test(turn.text.slice(failureAt))
    ) {
      turn.text = turn.text.slice(0, failureAt);
      if (!turn.text) {
        this.#endMessage(turn);
        return;
      }
    }
    if (!turn.text) return;
    const item = {
      id: turn.itemId,
      type: "agentMessage",
      phase,
      text: turn.text,
      ...(failureReport ? { failureReport: true } : {}),
    } satisfies ThreadItem;
    turn.messages.push(item);
    this.emit("notification", { method: "item/completed", params: { threadId: thread.id, turnId: turn.id, item } });
    if (phase === "commentary") this.#countRepeatedText(thread, turn, "commentary", turn.text);
    this.#endMessage(turn);
  }

  #endMessage(turn: AcpTurn): void {
    turn.text = "";
    turn.sdkFailureAt = null;
    turn.textToolCallAt = null;
    turn.answerPaused = false;
    turn.textMessageId = null;
    turn.textMessageStart = 0;
    turn.leadingThought = new LeadingThoughtSplitter();
    turn.steeredReplyId = null;
    turn.messageChunks = 0;
    turn.lastChunkAt = null;
    turn.itemId = `${turn.id}:assistant:${turn.messages.length}`;
  }

  #takeLeadingThought(thread: AcpThread, turn: AcpTurn, messageId: string | null, text: string): string {
    if (messageId && turn.leadingThought.messageId && messageId !== turn.leadingThought.messageId)
      this.#releaseLeadingThought(thread, turn);
    turn.leadingThought.messageId ??= messageId;
    const { thought, answer } = turn.leadingThought.feed(text);
    if (thought) {
      turn.reasoned = true;
      this.#appendThought(thread, turn, thought);
      if (answer) this.#completeThought(thread, turn);
    }
    return answer;
  }

  #releaseLeadingThought(thread: AcpThread, turn: AcpTurn): void {
    const { messageId } = turn.leadingThought;
    const text = turn.leadingThought.release();
    if (text)
      this.#applyTurnUpdate(thread, turn, {
        sessionUpdate: "agent_message_chunk",
        ...(messageId ? { messageId } : {}),
        content: { type: "text", text },
      });
    turn.leadingThought = new LeadingThoughtSplitter();
  }

  #dropStreamedCopy(turn: AcpTurn): void {
    if (turn.lastChunkAt === null) return;
    const streamed = turn.text.slice(0, turn.lastChunkAt).trim();
    const last = turn.text.slice(turn.lastChunkAt);
    if (streamed && last.includes(streamed)) turn.text = last;
    turn.lastChunkAt = null;
  }

  #appendThought(thread: AcpThread, turn: AcpTurn, text: string): void {
    const resumes =
      this.#flavor.resumesAnswerAfterThought !== undefined &&
      turn.text.trim() !== "" &&
      turn.sdkFailureAt === null &&
      turn.textToolCallAt === null;
    if (resumes) turn.answerPaused = true;
    else if (!this.#flavor.thoughtsInsideAnswer) this.#completeMessage(thread, turn, "commentary");
    if (!turn.thoughtStarted) {
      turn.thoughtStarted = true;
      this.emit("notification", {
        method: "item/started",
        params: {
          threadId: thread.id,
          turnId: turn.id,
          item: { id: turn.thoughtItemId, type: "agentMessage", phase: "commentary" },
        },
      });
    }
    turn.thought += text;
    this.emit("notification", {
      method: "item/agentMessage/delta",
      params: { threadId: thread.id, turnId: turn.id, itemId: turn.thoughtItemId, delta: text },
    });
  }

  #completeThought(thread: AcpThread, turn: AcpTurn): void {
    if (!turn.thoughtStarted) return;
    const item = {
      id: turn.thoughtItemId,
      type: "agentMessage",
      phase: "commentary",
      text: turn.thought,
    } satisfies ThreadItem;
    turn.messages.push(item);
    this.emit("notification", { method: "item/completed", params: { threadId: thread.id, turnId: turn.id, item } });
    this.#countRepeatedText(thread, turn, "thought", turn.thought);
    turn.thought = "";
    turn.thoughtStarted = false;
    turn.thoughtPart = null;
    turn.thoughtItemId = `${turn.id}:thought:${turn.messages.length}`;
  }

  #thoughtPart(update: SessionNotification["update"]): string | null {
    const id = contentMessageId(update);
    return id !== null && this.#flavor.thoughtPartIds?.test(id) ? id : null;
  }

  #countRepeatedStep(
    thread: AcpThread,
    turn: AcpTurn,
    id: string,
    step: ThreadItem,
    content: unknown,
    failed: boolean,
  ): void {
    if (turn.unprompted || turn.recentSteps.some((recent) => recent.id === id)) return;
    if (!failed && waitsOrPolls(step)) {
      turn.recentSteps = [];
      turn.repeatedTexts.clear();
      return;
    }
    const output = JSON.stringify(step.error ?? step.result ?? content ?? null);
    if (!turn.recentSteps.some((recent) => recent.output === output)) turn.repeatedTexts.clear();
    const key = JSON.stringify([step.name, step.arguments ?? null, output]);
    turn.recentSteps = [...turn.recentSteps, { id, key, output, failed }].slice(
      -ACP_REPEATED_STEPS * ACP_REPEATED_STEP_CYCLE,
    );
    const repeated = repeatsSteps(turn.recentSteps);
    if (repeated) this.#stopRepeatingTurn(thread, turn, repeated);
  }

  #countRepeatedText(thread: AcpThread, turn: AcpTurn, kind: AcpTextKind, text: string): void {
    if (turn.unprompted) return;
    const key = text.trim();
    if (key.length < ACP_REPEATED_TEXT_MIN_LENGTH) return;
    const last = turn.repeatedTexts.get(kind);
    const count = last?.key === key ? last.count + 1 : 1;
    turn.repeatedTexts.set(kind, { key, count });
    if (count >= ACP_REPEATED_STEPS) this.#stopRepeatingTurn(thread, turn, "error.agent.repeatedStepStopped");
  }

  #stopRepeatingTurn(thread: AcpThread, turn: AcpTurn, reason: RepeatedStepStop): void {
    if (turn.stopped || turn.stoppedByOpenBot) return;
    turn.quietStop = turn.quietNoUpdate;
    if (!turn.quietStop) turn.failureCause = "turn_limit";
    turn.stoppedByOpenBot = true;
    Effect.runFork(
      Effect.gen({ self: this }, function* () {
        yield* providerCall(() => this.#sessionConnection(thread).cancel({ sessionId: thread.id })).pipe(Effect.ignore);
        if (turn.quietStop) {
          yield* this.#abandonTurn(thread, turn, "interrupted", null);
          return;
        }
        yield* this.#abandonTurn(
          thread,
          turn,
          "failed",
          sourceText(reason, {
            provider: this.options.customEndpoint?.(thread.currentModelId)?.name ?? this.#label,
          }),
        );
      }).pipe(Effect.forkIn(this.#scope)),
    );
  }

  readonly #abandonTurn = Effect.fn("AcpAgentClient.abandonTurn")(function* (
    this: AcpAgentClient,
    thread: AcpThread,
    turn: AcpTurn,
    status: "interrupted" | "failed",
    error: string | null,
  ) {
    if (thread.activeTurn !== turn || turn.completing) return;
    if (this.#supportsSessionResume || this.#loadsSessions) {
      thread.needsResume = true;
      thread.abandonedTurn = true;
    }
    turn.abandoned = true;
    if (turn.task) yield* Fiber.interrupt(turn.task);
    yield* this.#completeTurn(thread, turn, status, error);
  });

  readonly #watchStall = Effect.fn("AcpAgentClient.watchStall")(function* (
    this: AcpAgentClient,
    thread: AcpThread,
    turn: AcpTurn,
  ) {
    const agentLimit = this.options.turnStallMs ?? this.#flavor.turnStallMs ?? ACP_TURN_STALL_MS;
    const grace = this.#flavor.modelRetryUpdate ? ACP_MODEL_RETRY_GRACE : 1;
    let answeredAt = 0;
    while (thread.activeTurn === turn && !turn.completing && !turn.stopped) {
      const limit = (this.options.customEndpoint?.(thread.currentModelId)?.stallMs ?? agentLimit) * grace;
      if (this.#flavor.promptOpenForBackgroundTasks) {
        const silentFor = Date.now() - Math.max(turn.lastActivityAt, answeredAt);
        if (silentFor < limit) {
          const asleep = yield* sleepMeasuringSystemSleep(Math.min(limit - silentFor, ACP_STALL_CHECK_MS));
          turn.lastActivityAt = skipSystemSleep(turn.lastActivityAt, asleep);
          if (answeredAt > 0) answeredAt = skipSystemSleep(answeredAt, asleep);
          continue;
        }
        if (yield* this.#endIfUnresponsive(thread)) return;
        answeredAt = Date.now();
        if (yield* this.#endSilentTurn(thread, turn)) return;
        continue;
      }
      const silentFor = Date.now() - turn.lastActivityAt;
      const silenceLimit = this.#silenceLimit(turn, limit);
      if (silentFor < silenceLimit) {
        const asleep = yield* sleepMeasuringSystemSleep(Math.min(silenceLimit - silentFor, limit, ACP_STALL_CHECK_MS));
        turn.lastActivityAt = skipSystemSleep(turn.lastActivityAt, asleep);
        continue;
      }
      this.emit("diagnostic", `${this.#label} sent nothing for ${silentFor} ms; ending turn ${turn.id}.`);
      const failure = this.#stallFailure(thread, turn);
      turn.stallCancel = "waiting";
      yield* providerCall(() => this.#sessionConnection(thread).cancel({ sessionId: thread.id })).pipe(Effect.ignore);
      if (turn.task) yield* Fiber.await(turn.task).pipe(Effect.timeoutOption(Math.min(ACP_STOP_GRACE_MS, limit)));
      if (thread.activeTurn !== turn || turn.completing || turn.stopped) return;
      turn.failureCause = "stalled";
      turn.stoppedByOpenBot = true;
      yield* this.#abandonTurn(thread, turn, "failed", failure);
    }
  });

  #stallFailure(thread: AcpThread, turn: AcpTurn): string {
    const openStep = [...turn.toolItems.values()].at(-1);
    const step = openStep ? toolProgressText(openStep, false) : null;
    return step
      ? sourceText("error.agent.stepStalled", { detail: step })
      : sourceText("error.agent.turnStalled", { provider: this.#providerName(thread) });
  }

  #silenceLimit(turn: AcpTurn, limit: number): number {
    if (turn.waitingOnUser > 0) return Number.POSITIVE_INFINITY;
    if (turn.compacting) return Math.max(limit, ACP_COMPACTION_STALL_MS);
    if (turn.toolItems.size === 0) return limit;
    if (turn.openbotToolCalls > 0 || this.#flavor.openToolStallMs === undefined) return Number.POSITIVE_INFINITY;
    return Math.max(limit, this.#flavor.openToolStallMs);
  }

  readonly #endSilentTurn = Effect.fn("AcpAgentClient.endSilentTurn")(function* (
    this: AcpAgentClient,
    thread: AcpThread,
    turn: AcpTurn,
  ) {
    const limit = this.#flavor.silentTurnLimitMs;
    const silentFor = Date.now() - turn.lastActivityAt;
    if (limit === undefined || turn.awaitingCommands || silentFor < this.#silenceLimit(turn, limit)) return false;
    if (thread.activeTurn !== turn || turn.completing || turn.stopped) return false;
    const sdkHarness = this.#flavor.sdkHarness;
    const logged = sdkHarness?.silentFailure?.(this.options.argv, thread.id, turn.startedAt) ?? null;
    this.emit("diagnostic", `${this.#label} sent nothing for ${silentFor} ms; ending turn ${turn.id}.`);
    if (logged) this.emit("diagnostic", this.#redact(logged));
    const cause = logged ? classifyFailure(logged) : "stalled";
    turn.failureCause =
      cause === "unknown"
        ? (sdkHarness?.fallbackCause?.(
            logged ?? "",
            turn.text.length > 0 || turn.reasoned || turn.toolNames.size > 0,
          ) ?? cause)
        : cause;
    turn.stoppedByOpenBot = true;
    const failure = logged && sdkHarness ? sdkHarness.turnFailure(logged) : this.#stallFailure(thread, turn);
    yield* providerCall(() => this.#sessionConnection(thread).cancel({ sessionId: thread.id })).pipe(Effect.ignore);
    yield* this.#abandonTurn(thread, turn, "failed", failure);
    return true;
  });

  readonly #endIfUnresponsive = Effect.fn("AcpAgentClient.endIfUnresponsive")(function* (
    this: AcpAgentClient,
    thread?: AcpThread,
  ) {
    const transport = thread?.transport ?? this.#transport;
    if (!this.#flavor.promptOpenForBackgroundTasks || this.#probing || !transport.running) return false;
    this.#probing = true;
    const probedAt = Date.now();
    const hung = yield* Effect.gen({ self: this }, function* () {
      const connection = yield* providerSync(() => transport.requireConnection());
      yield* providerCall(() => connection.listSessions({ cwd: this.options.discoveryCwd?.() ?? process.cwd() })).pipe(
        this.#backgroundTimeout("session/list"),
      );
    }).pipe(
      Effect.as(false),
      Effect.catch((failure) => Effect.succeed(failure.cause instanceof TimeoutError)),
      Effect.ensuring(
        Effect.sync(() => {
          this.#probing = false;
        }),
      ),
    );
    if (!hung || !transport.running) return false;
    if (transport.lastStdoutAt >= probedAt) {
      this.emit(
        "diagnostic",
        `${this.#label} did not answer session/list in ${Date.now() - probedAt} ms but still sends ACP messages; keeping its process.`,
      );
      return false;
    }
    this.emit("diagnostic", `${this.#label} did not answer session/list in ${Date.now() - probedAt} ms.`);
    if (thread && transport !== this.#transport) {
      const turn = thread.activeTurn;
      const message = sourceText("error.provider.acpUnresponsive", { provider: this.#label });
      if (turn) {
        turn.failureCause = "timeout";
        yield* this.#abandonTurn(thread, turn, "failed", message);
      }
      thread.needsResume = true;
      yield* transport.stop(Effect.void).pipe(Effect.ignore);
      return true;
    }
    yield* this.#endAgentProcess(sourceText("error.provider.acpUnresponsive", { provider: this.#label }));
    return true;
  });

  #boundSessionOpen<A>(
    request: Effect.Effect<A, ProviderClientOperationError>,
    method: string,
    sessionTransport: AcpConnection | null,
  ) {
    if (!sessionTransport) return this.#whileProcessWrites(request, method);
    const limit = this.options.turnStallMs ?? ACP_TURN_STALL_MS;
    return Effect.raceFirst(
      request,
      Effect.sleep(limit).pipe(Effect.andThen(Effect.suspend(() => this.#sessionOpenTimedOut(method, limit)))),
    );
  }

  readonly #awaitBackgroundReplay = Effect.fn("AcpAgentClient.awaitBackgroundReplay")(function* (
    this: AcpAgentClient,
    thread: AcpThread,
  ) {
    const replay = thread.backgroundReplay;
    if (!replay) return;
    const limit = this.options.turnStallMs ?? ACP_TURN_STALL_MS;
    const ended = yield* Deferred.await(replay).pipe(Effect.timeoutOption(limit));
    if (Option.isSome(ended) || thread.backgroundReplay !== replay) return;
    this.#backgroundReplays.delete(thread.id);
    Deferred.doneUnsafe(replay, Exit.void);
    thread.needsResume = true;
    logger.warn("An ACP agent did not end a background session read in time, so OpenBot opens the session again.", {
      provider: this.provider,
      limitMs: limit,
    });
  });

  #sessionOpenTimedOut(method: string, limit: number): Effect.Effect<never, ProviderClientOperationError> {
    logger.warn("An ACP agent did not open a session in time. Only this message fails.", {
      provider: this.provider,
      method,
      limitMs: limit,
    });
    const message = sourceText("error.provider.acpSessionOpenTimedOut", { provider: this.#label });
    return providerFailure(
      method === "session/new" ? new ProviderSessionOpenTimedOutError(message) : new Error(message),
    );
  }

  #whileProcessWrites<A>(request: Effect.Effect<A, ProviderClientOperationError>, method: string) {
    const limit = this.options.turnStallMs ?? ACP_TURN_STALL_MS;
    const startedAt = Date.now();
    const busy = () =>
      [...this.#threads.ids()].some((id) => {
        const thread = this.#threads.get(id);
        const turn = thread?.transport ? null : thread?.activeTurn;
        return turn ? turn.toolItems.size > 0 || turn.waitingOnUser > 0 : false;
      });
    const silent = Effect.gen({ self: this }, function* () {
      for (let openFor = 0; openFor < limit; openFor = Date.now() - startedAt) yield* Effect.sleep(limit - openFor);
      const silentFor = Date.now() - Math.max(startedAt, this.#transport.lastOutputAt);
      if (silentFor < limit || busy()) return yield* this.#sessionOpenTimedOut(method, limit);
      const message = sourceText("error.provider.acpUnresponsive", { provider: this.#label });
      logger.warn("An ACP agent wrote nothing while a session opened, so OpenBot ended its process.", {
        provider: this.provider,
        method,
        silentMs: limit,
      });
      yield* this.#endAgentProcess(message);
      return yield* providerFailure(new TimeoutError(message));
    });
    return Effect.raceFirst(request, silent);
  }

  #endAgentProcess(message: string): Effect.Effect<void> {
    return Effect.suspend(() => {
      this.emit("exit", new Error(message));
      return Effect.forkDetach(this.stop().pipe(Effect.ignore), { startImmediately: true }).pipe(Effect.asVoid);
    });
  }

  #watchBackground(thread: AcpThread): void {
    if (!this.#loadsSessions) return;
    const watching = thread.backgroundUntil > 0;
    thread.backgroundUntil = Date.now() + ACP_BACKGROUND_WATCH_MS;
    thread.backgroundSince = Date.now();
    if (watching) return;
    this.#threads.holdForTurn(thread);
    Effect.runFork(this.#watchBackgroundTurns(thread).pipe(Effect.forkIn(this.#scope)));
  }

  readonly #watchBackgroundTurns = Effect.fn("AcpAgentClient.watchBackgroundTurns")(function* (
    this: AcpAgentClient,
    thread: AcpThread,
  ) {
    const stallLimit = this.options.turnStallMs ?? ACP_TURN_STALL_MS;
    while (
      this.#threads.get(thread.id) === thread &&
      (Date.now() < thread.backgroundUntil ||
        thread.activeTurn?.unprompted === true ||
        this.#heldByBackgroundSubagent(thread))
    ) {
      yield* Effect.sleep(ACP_BACKGROUND_POLL_MS);
      if (this.#threads.get(thread.id) !== thread) break;
      const active = thread.activeTurn;
      if ((active && !active.unprompted) || this.#openingTurns.has(thread.id)) continue;
      const updatedAt = this.#backgroundSubagentRuns(thread)
        ? null
        : yield* this.#sessionUpdatedAt(thread).pipe(Effect.orElseSucceed(() => null));
      if (updatedAt !== null && updatedAt !== thread.backgroundUpdatedAt) {
        const replayed = yield* this.#replayBackground(thread).pipe(
          Effect.catch((error) =>
            Effect.sync(() => {
              this.emit("diagnostic", this.#redact(`ACP background replay failed: ${failureText(error)}`));
              return false;
            }),
          ),
        );
        if (replayed) {
          thread.backgroundUpdatedAt = updatedAt;
          thread.backgroundUntil = Math.max(thread.backgroundUntil, Date.now() + ACP_BACKGROUND_WATCH_MS);
        }
      }
      const turn = thread.activeTurn;
      if (!turn?.unprompted || turn.completing || turn.waitingOnUser > 0) continue;
      const limit = turn.toolItems.size > 0 ? stallLimit : ACP_BACKGROUND_TURN_QUIET_MS;
      if (Date.now() - turn.lastActivityAt >= limit) yield* this.#completeTurn(thread, turn, "completed", null);
    }
    thread.backgroundUntil = 0;
    thread.backgroundSince = 0;
    thread.backgroundUpdatedAt = null;
    if (this.#threads.get(thread.id) === thread && !thread.activeTurn) yield* this.#threads.markIdle(thread);
  });

  #backgroundSubagentRuns(thread: AcpThread): boolean {
    return this.#runningBackgroundSubagents(thread).length > 0;
  }

  #watchesBackground(thread: AcpThread): boolean {
    const now = Date.now();
    return now < thread.backgroundUntil && now - thread.backgroundSince < ACP_WORK_HOLD_MAX_MS;
  }

  #heldByBackgroundSubagent(thread: AcpThread): boolean {
    const since = Date.now() - ACP_WORK_HOLD_MAX_MS;
    return this.#runningBackgroundSubagents(thread).some((subagent) => Date.parse(subagent.startedAt) > since);
  }

  #runningBackgroundSubagents(thread: AcpThread) {
    return [...this.#subagentThreads]
      .filter(([, threadId]) => threadId === thread.id)
      .flatMap(([turnId]) => this.#subagents.turns.get(turnId)?.subagents ?? [])
      .filter((subagent) => subagent.background && subagent.status === "running");
  }

  readonly #sessionUpdatedAt = Effect.fn("AcpAgentClient.sessionUpdatedAt")(function* (
    this: AcpAgentClient,
    thread: AcpThread,
  ) {
    const connection = yield* providerSync(() => this.#sessionConnection(thread));
    const response = yield* providerCall(() => connection.listSessions({ cwd: thread.cwd })).pipe(
      this.#backgroundTimeout("session/list"),
    );
    return response.sessions.find((session) => session.sessionId === thread.id)?.updatedAt ?? null;
  });

  readonly #replayBackground = Effect.fn("AcpAgentClient.replayBackground")(function* (
    this: AcpAgentClient,
    thread: AcpThread,
  ) {
    if (
      thread.backgroundReplay ||
      this.#openingTurns.has(thread.id) ||
      (thread.activeTurn && !thread.activeTurn.unprompted)
    )
      return false;
    const done = Deferred.makeUnsafe<void>();
    const updates: SessionUpdate[] = [];
    thread.backgroundReplay = done;
    this.#backgroundReplays.set(thread.id, updates);
    const release = () => {
      if (this.#backgroundReplays.get(thread.id) === updates) this.#backgroundReplays.delete(thread.id);
      if (thread.backgroundReplay === done) thread.backgroundReplay = null;
      Deferred.doneUnsafe(done, Exit.void);
    };
    let started = false;
    let settled = false;
    let givenUp = false;
    const settle = () => {
      settled = true;
      if (givenUp) release();
    };
    yield* Effect.gen({ self: this }, function* () {
      const connection = yield* providerSync(() => this.#sessionConnection(thread));
      const load = Promise.resolve().then(() => connection.loadSession({ sessionId: thread.id, ...thread.restore }));
      started = true;
      load.then(settle, settle);
      yield* providerCall(() => load).pipe(this.#backgroundTimeout("session/load"));
      if (this.#threads.get(thread.id) === thread) this.#applyBackgroundEntries(thread, updates);
    }).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          if (!started || settled) release();
          else givenUp = true;
        }),
      ),
    );
    return true;
  });

  #backgroundTimeout(method: string, duration = this.#requestTimeoutMs) {
    return <A>(request: Effect.Effect<A, ProviderClientOperationError>) =>
      request.pipe(
        Effect.timeoutOrElse({
          duration,
          orElse: () => Effect.fail(providerFailure(new TimeoutError(`${this.#label} request timed out: ${method}`))),
        }),
      );
  }

  #applyBackgroundEntries(thread: AcpThread, loaded: SessionUpdate[]): void {
    const taskTurns = this.#flavor.unsentTaskTurns;
    const updates = taskTurns ? withLoadedMessageIds(loaded, taskTurns.toolCallKey) : loaded;
    const ids = updates.map((update) => shownEntryId(update, taskTurns?.toolCallKey));
    const lastShown = ids.findLastIndex((id) => id !== null && thread.shownIds.has(id));
    if (lastShown < 0) return;
    const firstUnshown = taskTurns ? afterShownTail(updates, lastShown + 1, thread.shownTail) : lastShown + 1;
    const fresh = new Set(ids.slice(firstUnshown).filter((id) => id !== null && !thread.shownIds.has(id)));
    if (Date.now() < thread.backgroundSkipUntil) {
      for (const id of fresh) if (id) thread.shownIds.add(id);
      if (taskTurns && fresh.size > 0) thread.shownTail = EMPTY_SHOWN_TAIL;
      return;
    }
    const open = thread.activeTurn?.unprompted ? thread.activeTurn : null;
    const held = open?.leadingThought.hidden ? open.leadingThought.messageId : null;
    const growing = held ?? open?.textMessageId ?? null;
    const grown = growing ? replayedText(updates, growing) : "";
    const shown = open
      ? `${held ? open.leadingThought.hidden : ""}${open.textMessageId === growing ? open.text.slice(open.textMessageStart) : ""}`
      : "";
    const added = open && grown.startsWith(shown) ? grown.slice(shown.length) : "";
    if (fresh.size === 0 && !open?.toolItems.size && !added) return;
    const turn = open ?? this.#beginTurn(thread, randomUUID(), { unprompted: true, answerOptional: true });
    if (growing && added)
      this.#applyTurnUpdate(thread, turn, {
        sessionUpdate: "agent_message_chunk",
        messageId: growing,
        content: { type: "text", text: added },
      });
    for (const [index, update] of updates.entries()) {
      const id = ids[index];
      const itemId =
        update.sessionUpdate === "tool_call" || update.sessionUpdate === "tool_call_update" ? update.toolCallId : id;
      if (id && (fresh.has(id) || turn.toolItems.has(itemId ?? id))) this.#applyTurnUpdate(thread, turn, update);
    }
    turn.lastActivityAt = Date.now();
  }

  #waitForUser<A, E>(turn: AcpTurn | null | undefined, request: Effect.Effect<A, E>): Effect.Effect<A, E> {
    if (!turn) return request;
    return Effect.suspend(() => {
      markAnswered(turn);
      turn.waitingOnUser += 1;
      turn.recentSteps = [];
      turn.repeatedTexts.clear();
      return request;
    }).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          turn.waitingOnUser -= 1;
          turn.lastActivityAt = Date.now();
          if (turn.waitingOnUser === 0) releaseUserWait(turn);
        }),
      ),
    );
  }

  #foldSubagentTool(thread: AcpThread, turn: AcpTurn, toolCallId: string, content: unknown, item: ThreadItem): void {
    const call = {
      id: toolCallId,
      name: isString(item.name) ? item.name : "",
      status: isString(item.status) ? item.status : undefined,
      rawInput: item.arguments,
      rawOutput: item.result,
      content,
    };
    const subagentTools = this.#flavor.subagentTools;
    if (subagentTools) {
      this.#subagentThreads.set(turn.id, thread.id);
      this.#emitSubagents(foldAcpSubagentTool(this.#subagents, turn.id, subagentTools, call, new Date().toISOString()));
    }
    if (this.#flavor.childSessionUpdates) {
      noteOpenCodeLaunch(this.#openCodeLaunches, call);
      if (call.status === "completed") this.#emitSubagents(markOpenCodeBackground(this.#subagents, call.rawOutput));
    }
  }

  #agentRetryStatus(thread: AcpThread, retry: AcpRetryNotice): string {
    const provider = this.#providerName(thread);
    if (retry.attempts === null)
      return retry.unreachable
        ? sourceText("status.provider.retryUnreachableAgain", { provider })
        : sourceText("status.provider.retryServerErrorAgain", { provider });
    return sourceText(retry.unreachable ? "status.provider.retryUnreachable" : "status.provider.retryServerError", {
      provider,
      ...retry.attempts,
    });
  }

  #extNotification(method: string, params: DynamicRecord): void {
    const compaction = this.#flavor.compactionNotice?.(method, params);
    if (compaction) {
      this.#agentCompaction(compaction);
      return;
    }
    const retry = this.#flavor.retryNotice?.(method, params);
    if (retry) {
      const thread = this.#threads.get(retry.sessionId);
      const turn = thread?.activeTurn;
      if (!thread || !turn || turn.completing || turn.stopped) return;
      turn.lastActivityAt = Date.now();
      turn.retrying = "agent";
      this.#emitTurnProgress(thread, turn, this.#agentRetryStatus(thread, retry));
      return;
    }
    const failure = this.#flavor.mcpServerFailure?.(method.replace(/^_/, ""), params);
    if (failure) {
      if (this.#closedRecently(failure.sessionId) || isMcpSessionClosingDiagnostic(failure.reason)) {
        logger.warn("An ACP agent did not start an MCP server of a closing session.", {
          provider: this.provider,
          server: failure.name,
          reason: this.#redact(failure.reason),
        });
        return;
      }
      const thread = this.#threads.get(failure.sessionId);
      if (thread) {
        this.#reportMcpServerFailure(thread, failure);
        return;
      }
      const now = Date.now();
      this.#unclaimedMcpFailures = [
        ...this.#unclaimedMcpFailures.filter((entry) => now - entry.at < UNCLAIMED_MCP_FAILURE_MS),
        { ...failure, at: now },
      ].slice(-UNCLAIMED_MCP_FAILURE_LIMIT);
      return;
    }
    if (method.replace(/^_/, "") !== OPENCODE_CHILD_UPDATE_METHOD || !this.#flavor.childSessionUpdates) return;
    const thread = isString(params.rootSessionId) ? this.#threads.get(params.rootSessionId) : undefined;
    const turn = thread?.activeTurn ?? null;
    if (thread && turn) {
      turn.lastActivityAt = Date.now();
      this.#subagentThreads.set(turn.id, thread.id);
    }
    if (thread && thread.backgroundUntil > 0)
      thread.backgroundUntil = Math.max(thread.backgroundUntil, Date.now() + ACP_BACKGROUND_WATCH_MS);
    this.#emitSubagents(
      foldOpenCodeChildUpdate(
        this.#subagents,
        this.#openCodeLaunches,
        turn?.id ?? null,
        params,
        new Date().toISOString(),
      ),
    );
  }

  #emitSubagents(change: SubagentChange | null): void {
    if (!change) return;
    const threadId = this.#subagentThreads.get(change.turnId);
    if (!this.#subagents.turns.has(change.turnId)) this.#subagentThreads.delete(change.turnId);
    if (!threadId) return;
    this.emit("notification", {
      method: SUBAGENTS_UPDATED_METHOD,
      params: { threadId, turnId: change.turnId, subagents: change.subagents },
    });
  }

  #stopSubagents(): void {
    for (const change of stopSubagents(this.#subagents, new Date().toISOString())) this.#emitSubagents(change);
    this.#openCodeLaunches.clear();
  }

  #stopThreadSubagents(threadId: string): void {
    const turnIds = new Set<string>();
    for (const [turnId, owner] of this.#subagentThreads) if (owner === threadId) turnIds.add(turnId);
    if (turnIds.size === 0) return;
    for (const change of stopSubagents(this.#subagents, new Date().toISOString(), turnIds)) this.#emitSubagents(change);
    for (const turnId of turnIds) if (!this.#subagents.turns.has(turnId)) this.#subagentThreads.delete(turnId);
  }

  #confirmsPrompt(thread: AcpThread, update: SessionUpdate): boolean {
    if (Date.now() < thread.backgroundSkipUntil) return false;
    if (PROMPT_CONFIRMING_UPDATES.has(update.sessionUpdate)) return true;
    return this.#flavor.retryUpdate?.(update) != null || this.#flavor.modelRetryUpdate?.(update) === true;
  }

  #promptMayBeLost(thread: AcpThread, turn: AcpTurn, status: string, error: unknown): boolean {
    if (status === "completed") return false;
    if (!this.#flavor.keepsFailedPrompts) return status === "failed";
    if (turn.sessionLost || isSessionNotFound(error, thread.id, this.#flavor)) return true;
    return status === "failed" && !turn.promptConfirmed;
  }

  readonly #saveHistory = Effect.fn("AcpAgentClient.saveHistory")(function* (
    this: AcpAgentClient,
    thread: AcpThread,
    append: NonNullable<AcpHistoryPersistence["append"]>,
    fragment: ProviderHistoryFragment,
  ) {
    const unsaved: ProviderHistoryFragment[] = [];
    let failure: unknown = null;
    for (const pending of [...thread.unsavedHistory, fragment]) {
      const saved = yield* Effect.exit(append(thread.id, pending));
      if (Exit.isSuccess(saved)) continue;
      failure ??= saved.cause;
      unsaved.push(pending);
    }
    thread.unsavedHistory = unsaved.slice(-ACP_UNSAVED_HISTORY_LIMIT);
    if (failure === null) return;
    this.emit(
      "diagnostic",
      this.#redact(`ACP history persistence failed for ${unsaved.length} turn(s): ${String(failure)}`),
    );
    const dropped = unsaved.slice(0, -ACP_UNSAVED_HISTORY_LIMIT).map(({ turnId }) => turnId);
    if (dropped.length > 0)
      this.emit("diagnostic", this.#redact(`ACP history dropped unsaved turns: ${dropped.join(", ")}`));
  });

  readonly #completeTurn = Effect.fn("AcpAgentClient.completeTurn")(function* (
    this: AcpAgentClient,
    thread: AcpThread,
    turn: AcpTurn,
    status: string,
    error: unknown,
  ) {
    if (thread.activeTurn !== turn || turn.completing) return;
    const processWideRelease = this.#processWideTurnReleases.get(turn);
    if (processWideRelease) {
      this.#processWideTurnReleases.delete(turn);
      processWideRelease();
    }
    this.#releaseBeforeWakeEcho(thread, turn);
    this.#releaseHeldToolFailures(thread, turn);
    this.#forgetUnshownTools(turn);
    if (this.#flavor.leadingTaggedThoughts) this.#releaseLeadingThought(thread, turn);
    turn.completing = true;
    endAnswerWait(turn);
    if (this.#flavor.childSessionUpdates) yield* Effect.promise(() => new Promise<void>((next) => setImmediate(next)));
    if (this.#promptMayBeLost(thread, turn, status, error)) {
      thread.instructionsSent = null;
      this.#turnContext.resend(thread.id);
    }
    thread.promptUnconfirmed = status !== "completed" && !turn.unprompted && !turn.promptConfirmed;
    if (status !== "completed") thread.backgroundSkipUntil = Date.now() + ACP_STOPPED_OUTPUT_MS;
    if (status === "failed" && (turn.sessionLost || isSessionNotFound(error, thread.id, this.#flavor))) {
      this.#forgetMissingSession(thread.id);
    }
    this.#completeThought(thread, turn);
    const workRuns =
      this.#flavor.wakesAfterPromptEnds === true &&
      status === "completed" &&
      !turn.stopped &&
      [...turn.toolItems.values()].some((item) => item.status === "in_progress");
    const heldCommands = workRuns ? this.#backgroundCommandIds(turn) : [];
    if (turn.stopped) thread.workHold?.commands.clear();
    const commands = thread.wakesAfterCommands ? heldCommands.join("\n") : "";
    const commandWake = commands !== "" && !(turn.wake && commands === this.#selfWakes.get(thread)?.commands);
    const earlierCommands = (this.#selfWakes.get(thread)?.commands ?? "").split("\n").filter(Boolean);
    const endedTools = new Set(turn.messages.flatMap((item) => (item.type === "toolCall" ? [item.id] : [])));
    const stillRunning = earlierCommands
      .filter((id) => !endedTools.has(id) && (turn.toolItems.get(id)?.status ?? "in_progress") === "in_progress")
      .join("\n");
    const endedCommandWake = !turn.wake && earlierCommands.length > 0 && stillRunning === "" ? 1 : 0;
    for (const item of turn.toolItems.values()) {
      const interrupted = (this.#flavor.interruptToolsOnStop === true || turn.abandoned) && status !== "completed";
      const settled = interrupted ? { ...item, status: status === "failed" ? "failed" : "interrupted" } : item;
      turn.messages.push(settled);
      if (interrupted)
        this.emit("notification", {
          method: "item/completed",
          params: { threadId: thread.id, turnId: turn.id, item: settled },
        });
    }
    turn.toolItems.clear();
    turn.toolLocations.clear();
    const selfWakes =
      this.#flavor.wakesAfterPromptEnds === true && this.#steersByPrompt && status === "completed" && !turn.stopped
        ? this.#selfWakesStarted(turn) + (commandWake ? 1 : 0)
        : 0;
    this.#emitSubagents(endSubagentTurn(this.#subagents, turn.id, new Date().toISOString()));
    if (!this.#subagents.turns.has(turn.id)) this.#subagentThreads.delete(turn.id);
    this.#dropStreamedCopy(turn);
    if (turn.retriedAttemptItemId !== null && !turn.text) this.#showRetryNote(thread, turn);
    turn.retriedAttemptItemId = null;
    const answer = turn.text;
    const failureReport = status === "failed" && this.#flavor.failureReport?.test(answer) === true;
    this.#completeMessage(thread, turn, "final_answer", failureReport);
    this.#answerWithWaitText(thread, turn, status);
    if (status === "failed" && error) {
      const detail = this.#redact(failureText(error));
      const endpoint = this.options.customEndpoint?.(thread.currentModelId) ?? null;
      const verification =
        turn.accountVerification || this.#flavor.sdkHarness?.accountVerification?.test(detail) === true;
      if (verification) {
        turn.accountLink ??= this.#flavor.sdkHarness?.accountLink?.(detail, this.options.argv, thread.id) ?? null;
        turn.failureCause ??= "authentication";
      }
      const message =
        this.options.savedKeyLimitMessage?.(detail, error) ??
        this.#flavor.turnFailure?.(
          error,
          detail,
          (text) => this.#redact(text),
          (text) => this.emit("diagnostic", this.#redact(text)),
          thread.currentModelId,
          endpoint,
          this.options.savedKey?.(thread.currentModelId) ?? false,
          (provider) => this.options.providerKeyStored?.(provider) ?? false,
          this.#label,
          () => this.options.providerRefusalStatus?.(thread.id) ?? null,
          () => this.options.savedKeyShadowed?.() ?? false,
          answer,
        ) ??
        detail;
      const causeCode = turn.failureCause ?? acpFailureCause(error, this.#flavor, message, answer, endpoint);
      this.emit("notification", {
        method: "error",
        params: {
          threadId: thread.id,
          turnId: turn.id,
          message:
            message === detail && error instanceof AgentProcessExitError
              ? processStoppedTurnText(
                  error,
                  this.#label,
                  (text) => this.#redact(text),
                  this.options.hostedPlan === true,
                )
              : message,
          causeCode,
          ...(turn.stoppedByOpenBot ? { stoppedBy: "openbot" } : {}),
          ...(turn.accountLink ? { link: turn.accountLink } : {}),
          ...(turn.needsFreshSession ? { freshSession: true } : {}),
        },
      });
    }
    const unreadSteers = turn.stopped ? [] : [...turn.unreadSteers.keys()];
    const completedTurnFields = {
      ...(unreadSteers.length > 0 ? { unreadSteers } : {}),
      ...(turn.refusedTool ? { refusedTool: true } : {}),
      ...(turn.quietStop ? { quietStop: true } : {}),
    };
    const append = thread.keepsHistory ? this.options.history?.append : undefined;
    if (append)
      yield* this.#saveHistory(thread, append, {
        turnId: turn.id,
        status,
        startedAt: turn.startedAt,
        items: [...turn.messages],
        complete: true,
      });
    if (commandWake && this.#threads.get(thread.id) === thread) this.#showCommandWait(thread, true);
    this.emit("notification", {
      method: "turn/completed",
      params: { threadId: thread.id, turn: { id: turn.id, status, ...completedTurnFields } },
    });
    thread.activeTurn = null;
    if (this.#threads.get(thread.id) !== thread) return;
    const earlier = this.#selfWakes.get(thread);
    const kept = earlier && Date.now() < earlier.until ? earlier : null;
    const keptWakes = Math.max(0, (kept?.left ?? 0) - endedCommandWake);
    const left = status === "completed" && !turn.stopped ? keptWakes + selfWakes : 0;
    if (left > 0) {
      const wakeCommands = commandWake ? commands : kept ? stillRunning : "";
      const wakeWindowMs = wakeCommands ? ACP_WORK_HOLD_MAX_MS : ACP_BACKGROUND_WATCH_MS;
      const until = selfWakes > 0 ? Date.now() + wakeWindowMs : (kept?.until ?? 0);
      const wake = { left, until, commands: wakeCommands };
      this.#selfWakes.set(thread, wake);
      this.#showCommandWait(thread, wake.commands !== "");
      Effect.runFork(this.#watchSelfWake(thread, wake).pipe(Effect.forkIn(this.#scope)));
    } else this.#selfWakes.delete(thread);
    if (workRuns || selfWakes > 0) this.#holdForWork(thread, heldCommands);
    yield* this.#threads.markIdle(thread);
  }, Effect.uninterruptible);

  #holdForWork(thread: AcpThread, commands: readonly string[]): void {
    const watching = thread.workHold !== null;
    const now = Date.now();
    const running = new Map(thread.workHold?.commands);
    for (const id of commands) if (!running.has(id)) running.set(id, now);
    thread.workHold = { since: now, changedAt: now, commands: running };
    if (!watching) Effect.runFork(this.#watchHeldWork(thread).pipe(Effect.forkIn(this.#scope)));
  }

  readonly #watchHeldWork = Effect.fn("AcpAgentClient.watchHeldWork")(function* (
    this: AcpAgentClient,
    thread: AcpThread,
  ) {
    let before: string | null | undefined;
    for (;;) {
      yield* Effect.sleep(ACP_WORK_HOLD_POLL_MS);
      const hold = thread.workHold;
      if (hold === null || this.#threads.get(thread.id) !== thread) return;
      if (thread.activeTurn) before = undefined;
      else {
        const read = yield* Effect.result(this.#sessionUpdatedAt(thread));
        if (Result.isSuccess(read)) {
          if (before !== undefined && read.success !== before) hold.changedAt = Date.now();
          before = read.success;
        }
      }
      const now = Date.now();
      const working = now - hold.changedAt < ACP_BACKGROUND_WATCH_MS || this.#commandRuns(hold, now);
      if (working && now - hold.since < ACP_WORK_HOLD_MAX_MS) continue;
      thread.workHold = null;
      if (!thread.activeTurn) yield* this.#threads.markIdle(thread);
      return;
    }
  });

  #commandRuns(hold: NonNullable<AcpThread["workHold"]>, now: number): boolean {
    for (const startedAt of hold.commands.values()) if (now - startedAt < ACP_WORK_HOLD_MAX_MS) return true;
    return false;
  }

  #selfWakesStarted(turn: AcpTurn): number {
    const tools = this.#flavor.selfWakeTools;
    if (!tools) return 0;
    let count = 0;
    for (const item of turn.messages) {
      if (item.type !== "toolCall" || item.toolKind !== "other" || item.status === "failed") continue;
      if (!isString(item.name) || !tools.test(item.name)) continue;
      const list = isRecord(item.arguments) ? item.arguments.Subagents : undefined;
      count += Array.isArray(list) && list.length > 0 ? list.length : 1;
    }
    return count;
  }

  readonly #watchSelfWake = Effect.fn("AcpAgentClient.watchSelfWake")(function* (
    this: AcpAgentClient,
    thread: AcpThread,
    wake: { left: number; until: number; commands: string },
  ) {
    let before: string | undefined;
    let changedAt: number | null = null;
    while (Date.now() < wake.until) {
      yield* Effect.sleep(ACP_BACKGROUND_POLL_MS);
      if (this.#selfWakes.get(thread) !== wake) return;
      if (thread.activeTurn || this.#openingTurns.has(thread.id)) {
        before = undefined;
        changedAt = null;
        continue;
      }
      if (this.#threads.get(thread.id) !== thread || thread.needsResume) break;
      if (changedAt === null) {
        const read = yield* Effect.result(this.#sessionUpdatedAt(thread));
        if (Result.isFailure(read)) continue;
        if (read.success === null) break;
        if (before === undefined || read.success === before) {
          before = read.success;
          continue;
        }
        changedAt = Date.now();
      }
      if (wake.commands && Date.now() - changedAt < ACP_OWN_REPLY_WAIT_MS) continue;
      if (this.#selfWakes.get(thread) !== wake) return;
      if (thread.activeTurn || this.#openingTurns.has(thread.id)) {
        before = undefined;
        changedAt = null;
        continue;
      }
      if (this.#threads.get(thread.id) !== thread || thread.needsResume) break;
      wake.left -= 1;
      const turn = this.#beginTurn(thread, randomUUID(), { unprompted: false, answerOptional: true, wake: true });
      turn.task = yield* Effect.forkIn(
        this.#consumePrompt(
          thread,
          turn,
          [{ type: "text", text: wake.commands ? BACKGROUND_WAKE_NOTE : SELF_WAKE_NOTE }],
          {},
        ),
        this.#scope,
        { startImmediately: true },
      );
      yield* Effect.forkIn(this.#watchStall(thread, turn), this.#scope);
      return;
    }
    if (this.#selfWakes.get(thread) !== wake) return;
    this.#selfWakes.delete(thread);
    this.#showCommandWait(thread, false);
  });

  #catchOwnReply(thread: AcpThread, update: SessionUpdate): AcpTurn | null {
    const wake = this.#selfWakes.get(thread);
    if (!wake?.commands || this.#openingTurns.has(thread.id) || thread.needsResume) return null;
    if (this.#threads.get(thread.id) !== thread || ownReplyStep(update) === null) return null;
    wake.left -= 1;
    const turn = this.#beginTurn(thread, randomUUID(), { unprompted: false, answerOptional: true, wake: true });
    turn.beforeWakeEcho = null;
    turn.awaitingCommands = true;
    turn.task = Effect.runSync(
      Effect.forkIn(this.#followOwnReply(thread, turn), this.#scope, { startImmediately: true }),
    );
    Effect.runFork(this.#watchStall(thread, turn).pipe(Effect.forkIn(this.#scope)));
    return turn;
  }

  readonly #followOwnReply = Effect.fn("AcpAgentClient.followOwnReply")(function* (
    this: AcpAgentClient,
    thread: AcpThread,
    turn: AcpTurn,
  ) {
    const wake = yield* this.#awaitSessionChange(thread, turn);
    turn.awaitingCommands = false;
    if (thread.activeTurn !== turn || turn.completing || turn.stopped) return;
    if (wake === "changed")
      return yield* this.#consumePrompt(thread, turn, [{ type: "text", text: BACKGROUND_WAKE_NOTE }], {});
    for (let steer = turn.steerReplies.shift(); steer; steer = turn.steerReplies.shift()) yield* Deferred.await(steer);
    yield* this.#completeTurn(thread, turn, "completed", null);
  });

  #showCommandWait(thread: AcpThread, shown: boolean): void {
    if (thread.showsCommandWait === shown) return;
    thread.showsCommandWait = shown;
    this.emit("notification", { method: "openbot/background-work", params: { threadId: thread.id, running: shown } });
  }

  wakesAfterBackgroundWork(threadId: string): Effect.Effect<boolean, ProviderClientOperationError> {
    return Effect.succeed(this.#threads.get(threadId)?.showsCommandWait === true);
  }

  #isApprovedEditSweep(turn: AcpTurn, update: AcpToolCallUpdate, toolKind: string): boolean {
    const sweep = this.#flavor.approvedEditSweep;
    if (!sweep) return false;
    const id = update.toolCallId;
    if (
      update.sessionUpdate === "tool_call" &&
      toolKind === "edit" &&
      update.status !== "pending" &&
      !turn.approvedEditRuns.has(id) &&
      !turn.approvedEdits.some((edit) => edit.id === id)
    ) {
      const approved = claimApprovedEdit(turn.approvedEdits, toolCallPaths(update));
      if (approved) turn.approvedEditRuns.set(id, approved);
    }
    if (update.status === "completed") {
      const approved = turn.approvedEditRuns.get(id);
      if (approved) turn.approvedEditsRan.add(approved);
      turn.approvedEdits = turn.approvedEdits.filter((edit) => edit.id !== id);
    }
    return update.status === "failed" && turn.approvedEditsRan.has(id) && sweep.test(toolOutputText(update.rawOutput));
  }

  readonly #requestPermission = Effect.fn("AcpAgentClient.requestPermission")(function* (
    this: AcpAgentClient,
    params: RequestPermissionRequest,
  ): Effect.fn.Return<RequestPermissionResponse, ProviderClientOperationError> {
    if (this.options.profileGeneration) {
      const allow = params.options.find((candidate) => candidate.kind === "allow_once");
      if (this.options.mediaGeneration && allow && this.#flavor.mediaTools?.permitted(params.toolCall))
        return { outcome: { outcome: "selected", optionId: allow.optionId } };
      const turn = this.#threads.get(params.sessionId)?.activeTurn;
      if (turn) turn.refusedTool = true;
      return { outcome: { outcome: "cancelled" } };
    }
    if (this.#historyReplays.has(params.sessionId)) return { outcome: { outcome: "cancelled" } };
    const thread = this.#threads.get(params.sessionId);
    if (thread?.needsResume && !thread.activeTurn) return { outcome: { outcome: "cancelled" } };
    const turn = thread?.activeTurn;
    const turnId = turn?.id ?? randomUUID();
    const { toolCallId } = params.toolCall;
    const toolKind = params.toolCall.kind ?? turn?.toolKinds.get(toolCallId);
    const toolCall = {
      ...params.toolCall,
      locations: params.toolCall.locations ?? turn?.toolLocations.get(toolCallId) ?? null,
      rawInput: params.toolCall.rawInput ?? turn?.toolItems.get(toolCallId)?.arguments,
    };
    const kind =
      toolKind === "execute"
        ? "command"
        : ["edit", "delete", "move"].includes(toolKind ?? "")
          ? "file-change"
          : "permissions";
    const namedToolCall = { ...toolCall, title: toolCall.title ?? turn?.toolNames.get(toolCallId) ?? null };
    if (
      thread &&
      turn &&
      !turn.stopped &&
      !turn.completing &&
      (((this.options.confine || this.#flavor.bridgeToolsWithoutCard) &&
        callsBridgeTool(thread, namedToolCall, kind, this.#flavor)) ||
        (this.options.confine && runsConfinedCommand(toolCall, kind, this.#flavor.mcpCallInputNamesServer)) ||
        (this.options.confine &&
          this.#flavor.toolNameInTitle &&
          kind === "permissions" &&
          runsTitledTool(thread, namedToolCall.title)) ||
        (kind === "permissions" &&
          turn.quietNoUpdate &&
          callsNoUpdateTool(thread, namedToolCall.title, this.#flavor.serverToolTitle)))
    ) {
      const option = params.options.find((candidate) => candidate.kind === "allow_once");
      if (option) return { outcome: { outcome: "selected", optionId: option.optionId } };
    }
    const mcpCall = kind === "permissions" && thread ? this.#mcpPermissionCall(thread, namedToolCall) : null;
    const requestedPermissions = kind === "permissions" ? { [params.toolCall.kind ?? "file-system"]: true } : null;
    const filePaths = kind === "file-change" ? permissionFilePaths(toolCall, thread?.cwd) : [];
    if (turn && filePaths.length > 0 && !turn.toolLocations.has(toolCallId))
      turn.toolLocations.set(
        toolCallId,
        filePaths.map((path) => ({ path })),
      );
    const permissionCall = toolCallKey(params.sessionId, toolCallId);
    const stoppedWaiting = new AbortController();
    this.#openPermissionToolCalls.set(permissionCall, stoppedWaiting);
    if (this.#cancelledPermissionCalls.delete(permissionCall)) stoppedWaiting.abort(PROVIDER_STOPPED_WAITING);
    const answer = yield* this.#waitForUser(
      turn,
      this.#serverRequests
        .call(
          `item/${kind === "command" ? "commandExecution" : kind === "file-change" ? "fileChange" : "permissions"}/requestApproval`,
          {
            threadId: params.sessionId,
            turnId,
            command: toolKind === "execute" ? printableInput(toolCall.rawInput) : (mcpCall?.input ?? null),
            reason: mcpCall?.reason ?? toolCall.title ?? null,
            ...(mcpCall ? { appTool: mcpCall.appTool } : {}),
            permissions: requestedPermissions,
            grantRoot: filePaths.length === 1 ? filePaths[0] : null,
            ...(filePaths.length > 0 ? { filePaths } : {}),
            ...(this.options.confine && toolKind !== "move" ? { confinedWritePaths: filePaths } : {}),
          },
          turn ? AbortSignal.any([turn.stop.signal, stoppedWaiting.signal]) : stoppedWaiting.signal,
        )
        .pipe(
          toProviderClientOperationError,
          Effect.catchIf(
            () => turn?.stopped === true || stoppedWaiting.signal.aborted,
            () => Effect.succeed(null),
          ),
          Effect.map((result) => ({ result, turnEnded: turn?.stopped === true || turn?.completing === true })),
        ),
    ).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          if (this.#openPermissionToolCalls.get(permissionCall) === stoppedWaiting)
            this.#openPermissionToolCalls.delete(permissionCall);
        }),
      ),
    );
    const { result } = answer;
    if (answer.turnEnded || (result === null && stoppedWaiting.signal.aborted))
      return { outcome: { outcome: "cancelled" } };
    const accepted =
      isRecord(result) &&
      (result.decision === "accept" ||
        result.decision === "approved" ||
        (isRecord(result.permissions) && Object.keys(result.permissions).length > 0));
    const option = bestPermissionOption(params.options, accepted);
    if (turn && accepted && option && toolKind === "edit" && this.#flavor.approvedEditSweep) {
      turn.approvedEdits.push({
        id: toolCallId,
        paths: toolCallPaths(toolCall, turn.toolItems.get(toolCallId)?.arguments),
      });
    }
    return option
      ? { outcome: { outcome: "selected", optionId: option.optionId } }
      : { outcome: { outcome: "cancelled" } };
  });

  readonly #requestUserInput = Effect.fn("AcpAgentClient.requestUserInput")(function* (
    this: AcpAgentClient,
    method: string,
    params: DynamicRecord,
  ): Effect.fn.Return<DynamicRecord, ProviderClientOperationError> {
    const sessionId = getString(params, "sessionId") ?? [...this.#threads.ids()][0];
    const own = [this.#flavor.userQuestions, this.#flavor.planApproval].find(
      (request) => request?.method === method.replace(/^_/u, ""),
    );
    if (sessionId && this.#historyReplays.has(sessionId)) return own ? own.reply([], {}) : {};
    const thread = sessionId ? this.#threads.get(sessionId) : undefined;
    const asked = own
      ? (own.questions?.(params) ?? getArray(params, "questions").filter(isRecord)).map((question, index) => ({
          ...question,
          id: `question-${index}`,
          question: getString(question, "question") ?? "",
        }))
      : null;
    const toolCallId = own ? getString(params, "toolCallId") : null;
    const questionCall = sessionId && toolCallId ? toolCallKey(sessionId, toolCallId) : null;
    const stoppedWaiting = new AbortController();
    if (questionCall) this.#openQuestionToolCalls.set(questionCall, stoppedWaiting);
    const result = yield* this.#waitForUser(
      thread?.activeTurn,
      this.#serverRequests.call(
        "item/tool/requestUserInput",
        {
          ...params,
          ...(asked ? { questions: asked } : {}),
          threadId: sessionId,
          turnId: thread?.activeTurn?.id ?? randomUUID(),
          sourceMethod: method,
        },
        stoppedWaiting.signal,
      ),
    ).pipe(
      toProviderClientOperationError,
      Effect.catchIf(
        () => stoppedWaiting.signal.aborted,
        () => Effect.succeed({}),
      ),
      Effect.ensuring(
        Effect.sync(() => {
          if (questionCall && this.#openQuestionToolCalls.get(questionCall) === stoppedWaiting)
            this.#openQuestionToolCalls.delete(questionCall);
        }),
      ),
    );
    return yield* providerSync(() => {
      if (!(own && asked)) return isRecord(result) ? result : {};
      const answers = getRecord(result, "answers") ?? {};
      return own.reply(
        asked,
        Object.fromEntries(asked.map(({ id }) => [id, getArray(answers[id], "answers").filter(isString)])),
      );
    });
  });

  readonly #requestMcpElicitation = Effect.fn("AcpAgentClient.requestMcpElicitation")(function* (
    this: AcpAgentClient,
    params: DynamicRecord,
  ): Effect.fn.Return<DynamicRecord, ProviderClientOperationError> {
    const sessionId = getString(params, "sessionId") ?? [...this.#threads.ids()][0];
    if (sessionId && this.#historyReplays.has(sessionId)) return { outcome: "cancel" };
    const turn = sessionId ? this.#threads.get(sessionId)?.activeTurn : undefined;
    const serverName = getString(params, "serverName");
    const openServerCalls =
      sessionId && turn && serverName
        ? [...turn.toolItems]
            .filter(([, item]) => isString(item.name) && item.name.startsWith(`${serverName}__`))
            .map(([toolCallId]) => toolCallKey(sessionId, toolCallId))
        : [];
    const serverToolCalls = openServerCalls.length === 1 ? openServerCalls : [];
    const stoppedWaiting = new AbortController();
    const toolCallEnded = new AbortController();
    toolCallEnded.signal.addEventListener("abort", () => stoppedWaiting.abort(), { once: true });
    for (const call of serverToolCalls) this.#openQuestionToolCalls.set(call, toolCallEnded);
    const result = yield* this.#waitForUser(
      turn,
      this.#serverRequests.call(
        "mcpServer/elicitation/request",
        { ...params, threadId: sessionId, turnId: turn?.id ?? randomUUID() },
        turn ? AbortSignal.any([turn.stop.signal, stoppedWaiting.signal]) : stoppedWaiting.signal,
      ),
    ).pipe(
      toProviderClientOperationError,
      Effect.catchIf(
        () => turn?.stopped === true || stoppedWaiting.signal.aborted,
        () => Effect.succeed(null),
      ),
      Effect.ensuring(
        Effect.sync(() => {
          for (const call of serverToolCalls)
            if (this.#openQuestionToolCalls.get(call) === toolCallEnded) this.#openQuestionToolCalls.delete(call);
        }),
      ),
    );
    const action = getString(result, "action");
    const content = getRecord(result, "content");
    if (action === "accept") return content ? { outcome: action, content } : { outcome: action };
    return { outcome: action === "decline" ? action : "cancel" };
  });

  readonly #createElicitation = Effect.fn("AcpAgentClient.createElicitation")(function* (
    this: AcpAgentClient,
    params: CreateElicitationRequest,
  ): Effect.fn.Return<CreateElicitationResponse, ProviderClientOperationError> {
    const properties = getRecord(getRecord(params, "requestedSchema"), "properties") ?? {};
    const { questions, typedTextFields } = acpElicitationQuestions(
      params,
      this.#flavor.elicitationQuestionInTitle === true,
    );
    if (questions.length === 0) {
      questions.push({
        id: "response",
        header: "ACP",
        question: getString(params, "message") ?? "ACP needs confirmation.",
        isSecret: false,
        options: null,
      });
    }
    const result = yield* this.#requestUserInput("session/elicitation", { ...params, questions });
    const answers = isRecord(result.answers) ? result.answers : null;
    if (!answers) return { action: "decline" };
    const content: Record<string, ElicitationContentValue> = {};
    for (const [id, answerValue] of Object.entries(answers)) {
      const answer = isRecord(answerValue) ? getArray(answerValue, "answers").filter(isString) : [];
      if (answer.length === 0) continue;
      const property = isRecord(properties[id]) ? properties[id] : undefined;
      const typedTextField = property ? typedTextFields.get(id) : undefined;
      if (!property || !typedTextField) {
        content[id] = elicitationValue(property, answer);
        continue;
      }
      const picked = answer.filter((text) => isElicitationChoiceAnswer(property, text));
      const typed = answer.filter((text) => !isElicitationChoiceAnswer(property, text));
      if (picked.length > 0) content[id] = elicitationValue(property, picked);
      if (typed.length > 0) content[typedTextField] = typed.join("\n");
    }
    return yield* providerCall(() =>
      Object.keys(content).length > 0 ? { action: "accept", content } : { action: "decline" },
    );
  });

  readonly #callDynamicTool = Effect.fn("AcpAgentClient.callDynamicTool")(function* (
    this: AcpAgentClient,
    params: {
      threadId: string;
      turnId: string;
      callId: string;
      namespace: string;
      tool: string;
      arguments: unknown;
    },
    signal: AbortSignal,
    detachAfterMs: number | undefined,
    subagent: boolean,
  ): Effect.fn.Return<DynamicToolResult, ProviderClientOperationError> {
    if (this.#historyReplays.has(params.threadId)) {
      return { success: false, contentItems: [{ type: "inputText", text: "History replay cannot execute tools." }] };
    }
    const turn = this.#threads.get(params.threadId)?.activeTurn;
    if (turn) markAnswered(turn);
    const deadlines =
      turn?.id === params.turnId
        ? [
            this.#flavor.mcpToolCallLimitMs === undefined
              ? undefined
              : this.#flavor.mcpToolCallLimitMs - MCP_TOOL_CALL_ANSWER_MARGIN_MS,
            detachAfterMs,
          ].filter((ms) => ms !== undefined)
        : [];
    const ownTurn = turn?.id === params.turnId ? turn : null;
    if (ownTurn) ownTurn.openbotToolCalls += 1;
    const result = yield* this.#serverRequests
      .call(
        "item/tool/call",
        params,
        signal,
        detachAfterMs,
        deadlines.length > 0 ? Math.min(...deadlines) : undefined,
        subagent,
      )
      .pipe(
        toProviderClientOperationError,
        Effect.ensuring(
          Effect.sync(() => {
            if (!ownTurn) return;
            ownTurn.openbotToolCalls -= 1;
            ownTurn.lastActivityAt = Date.now();
          }),
        ),
      );
    if (!isDynamicToolResult(result))
      return yield* providerFailure(new Error("OpenBot returned an invalid dynamic tool result."));
    if (turn?.id === params.turnId && params.tool === ROUTINE_NO_UPDATE_TOOL) turn.quietNoUpdate = endsQuiet(result);
    return yield* providerSync(() => result);
  });

  #requireThread(id: string): AcpThread {
    const thread = this.#threads.get(id);
    if (!thread) throw new Error(`Unknown ACP session: ${id}`);
    return thread;
  }

  #requireConnection(): ClientSideConnection {
    return this.#transport.requireConnection();
  }
}

export function isDynamicToolNamespace(value: unknown): value is DynamicToolNamespace {
  return (
    isRecord(value) &&
    value.type === "namespace" &&
    isString(value.name) &&
    Array.isArray(value.tools) &&
    value.tools.every(
      (tool) => isRecord(tool) && tool.type === "function" && isString(tool.name) && isRecord(tool.inputSchema),
    )
  );
}

interface PromptMedia {
  acceptsAudio: boolean;
  acceptsImages: boolean;
  fitImage: ImageFitter | null | undefined;
  base64Bytes: number;
}

const promptBlocksEffect = Effect.fn("AcpAgentClient.promptBlocks")(function* (params: unknown, media: PromptMedia) {
  const blocks: ContentBlock[] = [];
  let audioBase64Bytes = 0;
  let mediaBase64Bytes = 0;
  let imagesFull = false;
  for (const item of getArray(params, "input")) {
    if (!isRecord(item)) continue;
    if (item.type === "text" && isString(item.text)) blocks.push({ type: "text", text: item.text });
    if (item.type === "mention" && isString(item.path)) {
      const path = item.path;
      blocks.push({ type: "text", text: `Attached local file: ${path}` });
      const mimeType = attachmentMimeTypeForName(path);
      if (!media.acceptsAudio || !mimeType.startsWith("audio/")) continue;
      const { size } = yield* providerCall(() => stat(path));
      const base64Bytes = Math.ceil(size / 3) * 4;
      if (audioBase64Bytes + base64Bytes > ACP_PROMPT_AUDIO_BASE64_BYTES) continue;
      if (mediaBase64Bytes + base64Bytes > media.base64Bytes) continue;
      const data = (yield* providerCall(() => readFile(path))).toString("base64");
      audioBase64Bytes += data.length;
      mediaBase64Bytes += data.length;
      blocks.push({ type: "audio", data, mimeType });
    }
    if (item.type === "localImage" && isString(item.path)) {
      const path = item.path;
      const image =
        imagesFull || !media.acceptsImages
          ? null
          : promptImage(yield* providerCall(() => readFile(path)), path, media.fitImage);
      if (!image || mediaBase64Bytes + image.data.length > media.base64Bytes) {
        imagesFull = true;
        blocks.push({ type: "text", text: `Attached local file: ${path}` });
        continue;
      }
      mediaBase64Bytes += image.data.length;
      blocks.push({ type: "image", data: image.data, mimeType: image.mimeType, uri: path });
    }
  }
  return blocks;
});

function promptImage(
  bytes: Buffer,
  path: string,
  fitImage: ImageFitter | null | undefined,
): { data: string; mimeType: string } {
  const fitted = fitImage && bytes.length > ACP_PROMPT_IMAGE_FIT_BYTES ? fitImage(bytes) : null;
  const dataUrl = fitted && typeof fitted === "object" ? /^data:([^;,]+);base64,(.*)$/su.exec(fitted.dataUrl) : null;
  if (dataUrl?.[1] && dataUrl[2]) return { mimeType: dataUrl[1], data: dataUrl[2] };
  return { data: bytes.toString("base64"), mimeType: imageMimeTypeOfBytes(bytes) ?? attachmentMimeTypeForName(path) };
}

function permissionFilePaths(toolCall: RequestPermissionRequest["toolCall"], cwd: string | undefined): string[] {
  const paths = [
    ...(toolCall.locations ?? []).map((location) => location.path),
    ...(toolCall.content ?? []).flatMap((item) => (item.type === "diff" ? [item.path] : [])),
  ];
  return [...new Set(paths.map((path) => (cwd ? resolve(cwd, path) : path)))];
}

function printableInput(value: unknown): string | null {
  if (isString(value)) return value;
  if (value === undefined || value === null) return null;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

type PermissionRequestCalls = Map<string | number, string>;

type AcpToolCallUpdate = Extract<SessionUpdate, { sessionUpdate: "tool_call" | "tool_call_update" }>;

function waitsOrPolls(step: ThreadItem): boolean {
  const name = isString(step.name) ? step.name : "";
  const command = isRecord(step.arguments) && isString(step.arguments.command) ? step.arguments.command : "";
  return (ACP_TOOL_IDENTIFIER.test(name) && ACP_WAITING_TOOL.test(name)) || ACP_WAITING_COMMAND.test(command);
}

function repeatsCycle(steps: readonly AcpStep[], period: number): boolean {
  return steps.every((step, index) => index < period || step.key === steps[index - period]?.key);
}

function repeatsSteps(steps: readonly AcpStep[]): RepeatedStepStop | null {
  for (let period = 1; period <= ACP_REPEATED_STEP_CYCLE; period += 1) {
    const failures = steps.slice(-period * ACP_REPEATED_TOOL_FAILURES);
    if (
      failures.length === period * ACP_REPEATED_TOOL_FAILURES &&
      failures.every((step) => step.failed) &&
      repeatsCycle(failures, period)
    )
      return "error.agent.toolLoopStopped";
    const repeated = steps.slice(-period * ACP_REPEATED_STEPS);
    if (repeated.length === period * ACP_REPEATED_STEPS && repeatsCycle(repeated, period))
      return "error.agent.repeatedStepStopped";
  }
  return null;
}

function toolCallKey(sessionId: string, toolCallId: string): string {
  return JSON.stringify([sessionId, toolCallId]);
}

function toolCallPaths(
  call: { readonly locations?: readonly { readonly path: string }[] | null; readonly rawInput?: unknown },
  earlierInput?: unknown,
): string[] {
  const paths = (call.locations ?? []).map((location) => location.path);
  for (const input of [call.rawInput, earlierInput]) {
    if (!isRecord(input)) continue;
    for (const key of ["TargetFile", "file_path", "path"]) {
      const value = input[key];
      if (isString(value)) paths.push(value);
    }
  }
  return [...new Set(paths.map((path) => path.replace(/\\/g, "/").toLowerCase()))];
}

function claimApprovedEdit(
  approvedEdits: { id: string; paths: readonly string[] }[],
  paths: readonly string[],
): string | undefined {
  let index = approvedEdits.findIndex((edit) => edit.paths.some((path) => paths.includes(path)));
  if (index < 0 && approvedEdits.length === 1 && (paths.length === 0 || approvedEdits[0]?.paths.length === 0)) {
    index = 0;
  }
  return index < 0 ? undefined : approvedEdits.splice(index, 1)[0]?.id;
}

function toolOutputText(rawOutput: unknown): string {
  if (isString(rawOutput)) return rawOutput;
  return isRecord(rawOutput) && isString(rawOutput.output) ? rawOutput.output : "";
}

const MCP_APPROVAL_INPUT_LIMIT = 1000;

function cutApprovalInput(text: string): string {
  if (text.length <= MCP_APPROVAL_INPUT_LIMIT) return text;
  const code = text.charCodeAt(MCP_APPROVAL_INPUT_LIMIT - 1);
  const end = code >= 0xd800 && code <= 0xdbff ? MCP_APPROVAL_INPUT_LIMIT - 1 : MCP_APPROVAL_INPUT_LIMIT;
  return `${text.slice(0, end)}…`;
}
const ACP_MCP_PERMISSION_TITLE = /^Run mcp_(.+?)\??$/u;

function mcpToolCallTarget(
  toolCall: RequestPermissionRequest["toolCall"],
  serverNames: readonly string[],
  serverToolTitle: true | undefined,
): { server: string; tool: string; input: unknown } | null {
  const input = isRecord(toolCall.rawInput) ? toolCall.rawInput : null;
  if (input && isString(input.ServerName) && isString(input.ToolName)) {
    const given = input.ServerName.toLowerCase();
    const server = serverNames.find((candidate) => candidate.toLowerCase() === given) ?? input.ServerName;
    return { server, tool: input.ToolName, input: input.Arguments };
  }
  const titled = serverToolTitle ? serverToolInTitle(toolCall.title?.trim() ?? "") : null;
  const titledServer =
    titled && serverNames.find((candidate) => candidate.toLowerCase() === titled.server.toLowerCase());
  if (titled && titledServer) {
    const callInput = input && input.toolName === titled.tool && Object.hasOwn(input, "args") ? input.args : input;
    return { server: titledServer, tool: titled.tool, input: callInput };
  }
  const named = ACP_MCP_PERMISSION_TITLE.exec(toolCall.title?.trim() ?? "")?.[1];
  if (!named) return null;
  const lowered = named.toLowerCase();
  const server = serverNames
    .filter((candidate) => lowered.startsWith(`${candidate.toLowerCase()}_`) && named.length > candidate.length + 1)
    .sort((a, b) => b.length - a.length)[0];
  return server ? { server, tool: named.slice(server.length + 1), input: toolCall.rawInput } : null;
}

function serverToolInTitle(title: string): { server: string; tool: string } | null {
  const split = title.lastIndexOf(": ");
  if (split < 0) return null;
  const tool = title.slice(split + 2);
  const name = title.slice(0, split);
  const server = name.slice(0, -(tool.length + 1));
  return tool && server && name === `${server}-${tool}` ? { server, tool } : null;
}

function readableToolName(tool: string, server: string): string {
  const words = tool.replace(/[-_]+/gu, " ").trim();
  const prefix = `${server.replace(/[-_]+/gu, " ").trim()} `;
  const shown = words.toLowerCase().startsWith(prefix.toLowerCase()) ? words.slice(prefix.length) : words;
  return shown || tool;
}

function bestPermissionOption(options: PermissionOption[], accepted: boolean): PermissionOption | null {
  const kinds = accepted ? ["allow_once", "allow_always"] : ["reject_once", "reject_always"];
  return kinds.flatMap((kind) => options.filter((option) => option.kind === kind))[0] ?? null;
}

function callsBridgeTool(
  thread: AcpThread,
  toolCall: RequestPermissionRequest["toolCall"],
  kind: "command" | "file-change" | "permissions",
  flavor: Pick<AcpFlavor, "mcpCallInputNamesServer" | "serverToolTitle">,
): boolean {
  const input = isRecord(toolCall.rawInput) ? toolCall.rawInput : null;
  if (kind === "file-change" || (input && Object.hasOwn(input, "CommandLine"))) return false;
  if (flavor.mcpCallInputNamesServer && input && Object.hasOwn(input, "ServerName"))
    return thread.dynamicTools.some(
      (namespace) =>
        namespace.name === input.ServerName && namespace.tools.some((tool) => tool.name === input.ToolName),
    );
  if (kind !== "permissions") return false;
  const title = toolCall.title?.trim().replace(/\?$/u, "");
  return thread.dynamicTools.some((namespace) =>
    namespace.tools.some(
      (tool) => title !== undefined && namesBridgeTool(title, namespace.name, tool.name, flavor.serverToolTitle),
    ),
  );
}

function namesBridgeTool(title: string, namespace: string, tool: string, serverToolTitle: true | undefined): boolean {
  return [
    `${namespace}__${tool}`,
    `Run mcp_${namespace}_${tool}`,
    `mcp__${namespace}__${tool}`,
    `mcp_${namespace}.${tool}`,
    ...(serverToolTitle ? [`${namespace}-${tool}: ${tool}`] : []),
  ].includes(title);
}

function runsConfinedCommand(
  toolCall: RequestPermissionRequest["toolCall"],
  kind: "command" | "file-change" | "permissions",
  inputNamesServer: true | undefined,
): boolean {
  if (kind !== "command") return false;
  const input = isRecord(toolCall.rawInput) ? toolCall.rawInput : null;
  return !(inputNamesServer && input && Object.hasOwn(input, "ServerName"));
}

function runsTitledTool(thread: AcpThread, title: string | null | undefined): boolean {
  const bridgeServers = new Set(thread.mcp.servers.map((server) => server.name));
  if (!title || thread.restore.mcpServers.some((server) => !bridgeServers.has(server.name))) return false;
  const [name] = title.split(": ", 1);
  return (
    name === "Shell" || thread.dynamicTools.some((namespace) => namespace.tools.some((tool) => tool.name === name))
  );
}

function callsNoUpdateTool(
  thread: AcpThread,
  title: string | null | undefined,
  serverToolTitle: true | undefined,
): boolean {
  return thread.dynamicTools.some(
    (namespace) =>
      namespace.tools.some((tool) => tool.name === ROUTINE_NO_UPDATE_TOOL) &&
      title != null &&
      namesBridgeTool(title, namespace.name, ROUTINE_NO_UPDATE_TOOL, serverToolTitle),
  );
}

function endsQuiet(result: DynamicToolResult): boolean {
  const [first] = result.contentItems;
  if (first?.type !== "inputText") return false;
  try {
    const value = JSON.parse(first.text);
    return isRecord(value) && value.status === "quiet";
  } catch {
    return false;
  }
}

function isDynamicToolResult(value: unknown): value is DynamicToolResult {
  return (
    isRecord(value) &&
    isBoolean(value.success) &&
    Array.isArray(value.contentItems) &&
    value.contentItems.every(
      (item) =>
        isRecord(item) &&
        ((item.type === "inputText" && isString(item.text)) || (item.type === "inputImage" && isString(item.imageUrl))),
    )
  );
}

class SessionModelsNotLoadedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SessionModelsNotLoadedError";
  }
}

class MissingAcpSessionError extends Error {
  constructor(message: string, cause: unknown) {
    super(message, { cause });
    this.name = "MissingAcpSessionError";
  }
}

function withLeadingThought(item: ThreadItem): ThreadItem[] {
  if (item.type !== "agentMessage" || item.phase !== "final_answer" || !item.text) return [item];
  const split = splitLeadingThought(item.text);
  if (!split) return [item];
  const thought: ThreadItem = {
    ...(item.id === undefined ? {} : { id: `${item.id}:thought` }),
    type: "agentMessage",
    phase: "commentary",
    text: split.thought,
  };
  return [...(split.thought ? [thought] : []), ...(split.answer ? [{ ...item, text: split.answer }] : [])];
}

function openReplyMessageId(turn: AcpTurn): string | null {
  if (turn.leadingThought.hidden) return turn.leadingThought.messageId;
  return turn.text ? turn.textMessageId : null;
}

function answersSteer(turn: AcpTurn): boolean {
  return turn.steeredReplyId === turn.textMessageId && turn.sdkFailureAt === null && turn.textToolCallAt === null;
}

function isEmptyToolInput(input: unknown): boolean {
  return input === undefined || input === null || (isRecord(input) && Object.keys(input).length === 0);
}

function contentMessageId(update: SessionNotification["update"]): string | null {
  if (!("messageId" in update) || typeof update.messageId !== "string" || update.messageId.length === 0) return null;
  return update.messageId;
}

function shownEntryId(update: SessionUpdate, toolCallKey?: (toolCallId: string) => string): string | null {
  if (update.sessionUpdate === "tool_call" || update.sessionUpdate === "tool_call_update")
    return toolCallKey ? toolCallKey(update.toolCallId) : update.toolCallId;
  if (update.sessionUpdate === "agent_message_chunk" || update.sessionUpdate === "agent_thought_chunk")
    return update.content.type === "text" && update.content.text ? contentMessageId(update) : null;
  return null;
}

function withShownText(tail: ShownTail, update: SessionUpdate): ShownTail {
  if (update.sessionUpdate === "agent_message_chunk" && update.content.type === "text")
    return { ...tail, text: tail.text + update.content.text };
  if (update.sessionUpdate === "agent_thought_chunk" && update.content.type === "text")
    return { ...tail, thought: tail.thought + update.content.text };
  return tail;
}

function withLoadedMessageIds(
  updates: readonly SessionUpdate[],
  toolCallKey: (toolCallId: string) => string,
): SessionUpdate[] {
  let afterTool: string | null = null;
  let chunks = 0;
  return updates.map((update) => {
    if (update.sessionUpdate === "tool_call" || update.sessionUpdate === "tool_call_update") {
      afterTool = toolCallKey(update.toolCallId);
      chunks = 0;
      return update;
    }
    if (
      afterTool === null ||
      (update.sessionUpdate !== "agent_message_chunk" && update.sessionUpdate !== "agent_thought_chunk") ||
      contentMessageId(update) !== null
    )
      return update;
    chunks += 1;
    return { ...update, messageId: `loaded:${afterTool}:${chunks}` };
  });
}

function afterShownTail(updates: readonly SessionUpdate[], start: number, tail: ShownTail): number {
  const shown = { text: compactText(tail.text), thought: compactText(tail.thought) };
  const matched = { text: "", thought: "" };
  for (const [offset, update] of updates.slice(start).entries()) {
    if (matched.text.length >= shown.text.length && matched.thought.length >= shown.thought.length)
      return start + offset;
    if (update.sessionUpdate === "tool_call" || update.sessionUpdate === "tool_call_update") return start + offset;
    const chunk =
      update.sessionUpdate === "agent_message_chunk" || update.sessionUpdate === "agent_thought_chunk" ? update : null;
    if (chunk?.content.type !== "text") continue;
    const kind = chunk.sessionUpdate === "agent_message_chunk" ? "text" : "thought";
    const next = matched[kind] + compactText(chunk.content.text);
    if (!shown[kind].startsWith(next)) return start + offset;
    matched[kind] = next;
  }
  return updates.length;
}

function thoughtPartText(before: string, opensPart: boolean, text: string): string {
  if (!opensPart || !text || !before.trim()) return text;
  const lineBreaks = (/\n*$/u.exec(before)?.[0].length ?? 0) + (/^\n*/u.exec(text)?.[0].length ?? 0);
  return `${"\n".repeat(Math.max(0, 2 - lineBreaks))}${text}`;
}

function compactText(text: string): string {
  return text.replace(/\s+/gu, "");
}

function replayedText(updates: readonly SessionUpdate[], messageId: string): string {
  return updates
    .map((update) =>
      update.sessionUpdate === "agent_message_chunk" &&
      update.content.type === "text" &&
      contentMessageId(update) === messageId
        ? update.content.text
        : "",
    )
    .join("");
}

function startsBackgroundTask(rawOutput: unknown, jobsWakeSession: boolean): boolean {
  const metadata = getRecord(rawOutput, "metadata");
  const jobId = metadata?.jobID;
  if (jobsWakeSession && isString(jobId) && jobId.length > 0) return true;
  return metadata?.status === "running" && (isString(metadata.sessionID) || isString(metadata.shellID));
}

function isSessionNotFound(error: unknown, sessionId: string, flavor: AcpFlavor): boolean {
  if (!(error instanceof RequestError)) return false;
  const flavored = flavor.sessionNotFound?.(error, sessionId) ?? null;
  if (flavored !== null) return flavored;
  if (error.code !== -32002) return false;
  const data = isRecord(error.data) ? error.data : undefined;
  return data?.sessionId === sessionId || data?.uri === sessionId || error.message.includes(sessionId);
}

const DAMAGED_SESSION_STORE =
  /\bdatabase disk image is malformed\b|\bfile is not a database\b|\bdatabase (?:is )?corrupt/iu;

const UNREADABLE_SESSION_STORE = /^Invalid Unified session store:/u;

function isUnloadableSession(error: unknown, method: "load" | "resume"): boolean {
  if (!(error instanceof RequestError)) return false;
  if (error.code === -32603) return DAMAGED_SESSION_STORE.test(failureText(error));
  return method === "load" && error.code === -31002 && UNREADABLE_SESSION_STORE.test(error.message);
}

function failureDetail(error: RequestError): string | null {
  const data = error.data;
  const detail =
    typeof data === "string"
      ? data
      : isRecord(data)
        ? (data.details ?? data.detail ?? data.message ?? data.error)
        : undefined;
  return typeof detail === "string" && detail ? detail : null;
}

function acpFailureCause(
  error: unknown,
  flavor: AcpFlavor,
  sentence: string,
  answer: string,
  endpoint: AcpCustomEndpoint | null,
): CauseCode {
  if (error instanceof RequestError) return acpRequestCause(error, flavor, sentence, answer, endpoint);
  const flavored = flavor.failureCause?.(error, answer, endpoint) ?? null;
  if (flavored) return flavored;
  if (error === "max_tokens" || error === "max_turn_requests") return "turn_limit";
  if (error === "refusal") return "content_blocked";
  const cause = textCause(classifyFailure(error), sentence);
  return cause === "unknown" && error instanceof AgentProcessExitError ? "provider_exited" : cause;
}

function acpRequestCause(
  error: RequestError,
  flavor: AcpFlavor,
  sentence: string,
  answer: string,
  endpoint: AcpCustomEndpoint | null,
): CauseCode {
  if (error.code === -32000) return "authentication";
  const status = dataHttpStatus(error.data);
  const structured =
    flavor.failureCause?.(error, answer, endpoint) ?? (status === null ? null : httpStatusCause(status));
  const cause = structuredCause(structured, textCause(classifyFailure(failureText(error)), sentence));
  if (cause !== "unknown") return cause;
  if (error.code === -32600 || error.code === -32601 || error.code === -32602) return "invalid_request";
  if (error.code === -32002) return "not_found";
  return error.code === -32603 ? "provider_internal_error" : "unknown";
}

function textCause(raw: CauseCode, sentence: string): CauseCode {
  return raw === "unknown" ? classifyFailure(sentence) : raw;
}

function dataHttpStatus(data: unknown): number | null {
  if (!isRecord(data)) return null;
  for (const key of ["http_status", "httpStatus", "statusCode", "status"]) {
    const value = data[key];
    if (typeof value === "number" && Number.isInteger(value)) return value;
    if (typeof value === "string" && /^\d{1,3}$/u.test(value)) return Number(value);
  }
  return null;
}

function failureText(error: unknown): string {
  if (!(error instanceof RequestError)) return String(error);
  const detail = failureDetail(error);
  return detail && !error.message.includes(detail) ? `${String(error)}: ${detail}` : String(error);
}

const HARNESS_ERROR_CHUNK = /^\s*API Error: [^\n]*The response above may be incomplete\.\s*$/u;

function isAuthenticationError(error: unknown): boolean {
  if (error instanceof RequestError && error.code === -32000) return true;
  const text = failureText(error);
  return classifyUserError(text) === "auth" || /\bAPI key not valid\b|\bAPI_KEY_INVALID\b/u.test(text);
}
