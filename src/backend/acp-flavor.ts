import { win32 } from "node:path";
import {
  type LoadSessionResponse,
  type NewSessionRequest,
  type PromptResponse,
  RequestError,
  type SessionUpdate,
} from "@agentclientprotocol/sdk";
import { agentProviderName } from "@openbot/contracts/agent-providers";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { type CauseCode, classifyFailure } from "@openbot/telemetry";
import { NETWORK_FAILURE_TEXT } from "./acp-sign-in";
import type { GeneratedMediaKind } from "./agent/image-generation";
import { PLAN_APPROVE, PLAN_STOP, PLAN_UNANSWERED, planApprovalQuestion } from "./agent/plan-approval";
import { isPlanLimitDiagnostic } from "./agent/provider-diagnostics";
import { enableCursorMcpServers } from "./cursor-mcp-disabled";
import { grokMediaItem, grokMediaKind, grokMediaToolKind } from "./grok-media";
import { grokMcpServerName } from "./mcp-provider-shapes";
import { isRecord, type ThreadItem } from "./protocol";

interface AcpRetryAttempts {
  readonly attempt: number;
  readonly maxAttempts: number;
}

export interface AcpRetryNotice {
  readonly sessionId: string;
  readonly attempts: AcpRetryAttempts | null;
  readonly unreachable: boolean;
}

export interface AcpCompactionNotice {
  readonly sessionId: string;
  readonly status: "running" | "completed" | "failed";
}

export type AcpRetryCause = "unreachable" | "outOfMemory" | "serverError" | "rateLimited";

export type AcpConnectionFailure = "notFound" | "refused" | "certificate" | "unknown";

interface AcpRetryUpdate {
  readonly attempt: number;
  readonly cause: AcpRetryCause;
  readonly connection?: AcpConnectionFailure;
}

export interface AcpReplyEvent {
  readonly sessionId: string;
  readonly reply: string;
  readonly failure: string | null;
}

export interface AcpCustomEndpoint {
  readonly name: string;
  readonly host?: string;
  readonly hasCredentials: boolean;
  readonly stallMs?: number;
  readonly contextWindow?: number;
}

export interface AcpMcpServerFailure {
  readonly sessionId: string;
  readonly name: string;
  readonly reason: string;
}

interface AcpTaskTurns {
  readonly startsTask: (toolCallId: string, input: unknown) => boolean;
  readonly toolCallKey: (toolCallId: string) => string;
}

export interface AcpFlavor {
  mediaTools?: {
    kind(update: {
      _meta?: unknown;
      title?: string | null;
      rawInput?: unknown;
      rawOutput?: unknown;
    }): GeneratedMediaKind | null;
    item(kind: GeneratedMediaKind, call: ThreadItem, content: unknown): ThreadItem;
    permitted(request: { _meta?: unknown; title?: string | null }): GeneratedMediaKind | null;
  };
  clientInfo?: { name: string; title: string; version: string };
  sessionNotFound?(error: RequestError, sessionId: string): boolean | null;
  authRequiredSignsOut?: boolean;
  turnFailure?(
    error: unknown,
    detail: string,
    redact: (text: string) => string,
    log: (text: string) => void,
    model: string | null,
    endpoint: AcpCustomEndpoint | null,
    savedKey: boolean,
    providerKeyStored: (provider: string) => boolean,
    label: string,
    refusalStatus: () => number | null,
    savedKeyShadowed: () => boolean,
    answer: string,
  ): string;
  failureCause?(error: unknown, answer: string, endpoint: AcpCustomEndpoint | null): CauseCode | null;
  failureReport?: RegExp;
  emptyAnswerFailure?(
    turn: { reasoned: boolean; answered: boolean; showedPlanOrCompaction: boolean },
    label: string,
  ): string | null;
  emptyAnswerError?: RegExp;
  textToolCallFailure?(answer: string): string | null;
  restoreFailure?(
    error: unknown,
    method: "load" | "resume",
  ): "wait-for-start" | "list-sessions" | "confirm-missing" | null;
  stillStarting?(error: unknown): boolean;
  lostTurns?: { refusal: RegExp; unsent: RegExp; discard(sessionId: string): readonly string[] };
  refusesUntilRestart?(error: unknown): boolean;
  lostServerUntilRestart?(error: unknown): boolean;
  serverLost?(error: unknown): boolean;
  sessionBusy?(error: unknown): boolean;
  sessionStillActive?(error: unknown): boolean;
  configConflict?(error: unknown): boolean;
  staleSession?(error: unknown, sessionId: string): boolean;
  keepModelsOnRefreshFailure?: true;
  partialModelsAtStart?: true;
  noModelsAfterRetry?(): string;
  processWideModel?: true;
  setsConfigOnlyOnChange?: true;
  modelSetUnsaved?(error: RequestError): boolean;
  modelNotOffered?(error: RequestError): boolean;
  listedModelRefused?(error: RequestError): boolean;
  modelConfigId?: string;
  configSetUnsaved?(error: RequestError): boolean;
  closeKeepsSession?: true;
  probeCloseDelayMs?: number;
  sessionFiles?(argv: readonly string[], sessionId: string): readonly string[];
  effortCategories?: readonly string[];
  promptMediaBase64Bytes?: number;
  sessionProcesses?: true;
  modelsLoadWithSession?: true;
  sessionProcessesBefore?: string;
  computerUseSessionProcesses?: true;
  sdkHarness?: {
    failedSession(stderrLine: string): string | undefined;
    answerIsFailure: RegExp;
    retryNotice?(text: string): number | null;
    emptyOutputFailure?: RegExp;
    textToolCall?: { starts: readonly string[]; whole: RegExp };
    turnFailure(text: string): string;
    fallbackCause?(text: string, reachedModel: boolean): CauseCode | null;
    accountLink?(text: string, argv: readonly string[], sessionId: string): string | null;
    accountVerification?: RegExp;
    quota(text: string): string | null;
    mcpLoadFailure(text: string): { name: string; reason: string } | null;
    refusedMcpTools?(text: string, argv: readonly string[], sessionId: string): string[];
    loggedFailure?(text: string, argv: readonly string[], sessionId: string): string | null;
    silentFailure?(argv: readonly string[], sessionId: string, since: number): string | null;
    sessionLost?: RegExp;
  };
  cancelLocallyThenResume?: true;
  steerByPromptSince?: string;
  steerByPromptCapability?: string;
  interruptToolsOnStop?: true;
  streamAnswerBeforePromptReturns?: true;
  thoughtsInsideAnswer?: true;
  leadingTaggedThoughts?: true;
  resumesAnswerAfterThought?: { report: RegExp };
  promptOpenForBackgroundTasks?: true;
  silentTurnLimitMs?: number;
  unsentBackgroundTurns?: true;
  backgroundJobTurns?: true;
  unsentTaskTurns?: AcpTaskTurns;
  wakesAfterPromptEnds?: true;
  holdsTurnWhileAsking?: true;
  restartNoticeOnReload?: true;
  selfWakeTools?: RegExp;
  messagePerId?: true;
  resendsAnswer?: true;
  childSessionUpdates?: true;
  planTool?: string;
  retryNotice?: (method: string, params: DynamicRecord) => AcpRetryNotice | null;
  compactionNotice?: (method: string, params: DynamicRecord) => AcpCompactionNotice | null;
  clientMeta?: DynamicRecord;
  replyEvent?: (method: string, params: DynamicRecord) => AcpReplyEvent | null;
  retryUpdate?: (update: SessionUpdate) => AcpRetryUpdate | null;
  modelRetryUpdate?: (update: SessionUpdate) => boolean;
  attemptRetry?: (update: SessionUpdate) => boolean;
  finishedCompaction?: (update: SessionUpdate) => string | null;
  turnStallMs?: number;
  openToolStallMs?: number;
  subagentTools?: readonly string[];
  mcpServersPerDirectory?: true;
  mcpServersLoadWithSession?: true;
  mcpConnectLimitMs?: number;
  mcpListLimit?: { ms: number; since: string };
  relayStdioMcpServers?: true | "unconfined";
  mcpServerFailure?(method: string, params: DynamicRecord): AcpMcpServerFailure | null;
  mcpServerName?(name: string): string;
  ownMcpServerNames?(cwd: string, argv: readonly string[]): readonly string[];
  mcpServerLimit?: number;
  enableMcpServers?(cwd: string, names: readonly string[]): void;
  mcpToolCallLimitMs?: number;
  mcpToolsFixedAtStart?: true;
  catalogAsMcpTools?: true;
  toolCallRunsHiddenMcpTools?: true;
  quietAnswerMarker?: true;
  openCodeExecute?: true;
  contextCompaction?: "handoff";
  compactsItself?: true;
  reopenKeepsPrompts?: true;
  keepsFailedPrompts?: true;
  noiseChunk?: RegExp;
  signInLostChunk?: RegExp;
  signInUnusable?(error: RequestError): string | null;
  startUnreachable?(error: RequestError): string | null;
  planUsedUpChunk?: RegExp;
  connectionLostChunk?: RegExp;
  emptyReplyChunk?: RegExp;
  approvedEditSweep?: RegExp;
  mcpCallInputNamesServer?: true;
  bridgeToolsWithoutCard?: true;
  toolNameInTitle?: true;
  sessionMeta?: NewSessionRequest["_meta"];
  workspaceAsAdditionalDirectory?: true;
  loadInsteadOfResume?: { missing(response: LoadSessionResponse): boolean };
  promptUsage?(response: PromptResponse): DynamicRecord | null;
  promptRun?(response: PromptResponse): string | undefined;
  userQuestions?: AcpUserRequest;
  planApproval?: AcpUserRequest;
  mcpElicitationMethod?: string;
  elicitationQuestionInTitle?: true;
}

interface AcpUserRequest {
  method: string;
  questions?(params: DynamicRecord): DynamicRecord[];
  reply(
    questions: readonly { id: string; question: string }[],
    answers: Readonly<Record<string, readonly string[]>>,
  ): DynamicRecord;
}

export const PARTIAL_LIST_RECHECK_MS = 5_000;

export const DEFAULT_ACP_FLAVOR: AcpFlavor = {};

const COPILOT_PLAN_USED_UP =
  /^\s*(?:Add a payment method to continue\.?|Error: You have exceeded your monthly quota\b[^\n]*)\s*$/u;
const COPILOT_PLAN_USED_UP_TEXT = /\bAdd a payment method to continue\b|\bexceeded your monthly quota\b/u;
const COPILOT_ACCOUNT_REFUSED =
  /\bnot authorized to use this Copilot feature\b|\brequires an enterprise or organization policy to be enabled\b/u;

export const CLINE_ACP_FLAVOR: AcpFlavor = {
  subagentTools: ["spawn_agent"],
  sessionNotFound: (error, sessionId) =>
    error.code === -32603 ? isRecord(error.data) && error.data.details === `session not found: ${sessionId}` : null,
};

const COPILOT_SESSION_EVENT = "github.com/copilot/sessionEvent";

export const COPILOT_ACP_FLAVOR: AcpFlavor = {
  relayStdioMcpServers: true,
  turnFailure: copilotTurnFailure,
  planUsedUpChunk: COPILOT_PLAN_USED_UP,
  failureCause: (error) => (COPILOT_PLAN_USED_UP_TEXT.test(errorText(error)) ? "usage_limit" : null),
  signInUnusable: (error) =>
    COPILOT_ACCOUNT_REFUSED.test(errorText(error)) ? sourceText("error.provider.copilotAccountRefused") : null,
  startUnreachable: (error) =>
    (isRecord(error.data) && error.data.category === "connection") || NETWORK_FAILURE_TEXT.test(error.message)
      ? sourceText("error.provider.serviceUnreachableTryAgain", { provider: agentProviderName("copilot") })
      : null,
  compactsItself: true,
  clientMeta: { "github.com/copilot": { events: ["session.error", "session.info"] } },
  replyEvent: copilotReplyEvent,
};

function copilotReplyEvent(method: string, params: DynamicRecord): AcpReplyEvent | null {
  const { sessionId, type, data, agentId } = params;
  if (method.replace(/^_/u, "") !== COPILOT_SESSION_EVENT || agentId !== undefined) return null;
  if (typeof sessionId !== "string" || !isRecord(data) || typeof data.message !== "string") return null;
  if (type === "session.error") return { sessionId, reply: `Error: ${data.message}`, failure: data.message };
  if (type === "session.info" && data.infoType === "model_retry")
    return { sessionId, reply: `Info: ${data.message}`, failure: null };
  return null;
}

function copilotTurnFailure(_error: unknown, detail: string): string {
  if (COPILOT_PLAN_USED_UP_TEXT.test(detail))
    return sourceText("error.provider.acpPlanUsedUp", { provider: agentProviderName("copilot") });
  if (/\bmissing_finish_reason\b/u.test(detail)) return sourceText("error.provider.copilotAnswerIncomplete");
  return /"thinking\.type\.enabled" is not supported for this model/u.test(detail)
    ? sourceText("error.provider.copilotThinkingRejected")
    : detail;
}

function errorText(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const data = isRecord(error) && "data" in error ? JSON.stringify(error.data) : undefined;
  return data ? `${error.message} ${data}` : error.message;
}

function noAnswerUnlessPlanOrCompaction(
  { showedPlanOrCompaction }: { showedPlanOrCompaction: boolean },
  label: string,
): string | null {
  return showedPlanOrCompaction ? null : sourceText("error.provider.acpNoAnswer", { provider: label });
}

function grokMcpServerFailure(method: string, params: DynamicRecord): AcpMcpServerFailure | null {
  if (method !== "x.ai/mcp/server_status" || params.status !== "unavailable" || params.reason !== "handshake_failed")
    return null;
  if (typeof params.sessionId !== "string" || typeof params.name !== "string") return null;
  const reason = typeof params.detail === "string" && params.detail.trim() ? params.detail.trim() : params.reason;
  return { sessionId: params.sessionId, name: params.name, reason };
}

export const GROK_ACP_FLAVOR: AcpFlavor = {
  reopenKeepsPrompts: true,
  mediaTools: { kind: grokMediaKind, item: grokMediaItem, permitted: grokMediaToolKind },
  promptUsage: (response) => (isRecord(response._meta) && isRecord(response._meta.usage) ? response._meta.usage : null),
  emptyAnswerError: /\bempty response from model\b/u,
  emptyAnswerFailure: noAnswerUnlessPlanOrCompaction,
  mcpServerFailure: grokMcpServerFailure,
  mcpServerName: grokMcpServerName,
  relayStdioMcpServers: "unconfined",
  restoreFailure: (error) =>
    error instanceof RequestError && error.code === -32603 && isRecord(error.data) && error.data.code === "FS_NOT_FOUND"
      ? "confirm-missing"
      : null,
  sessionNotFound: (error, sessionId) => (error.code === -32602 ? grokSessionNotLoaded(error, sessionId) : null),
  staleSession: grokSessionNotLoaded,
  userQuestions: {
    method: "x.ai/ask_user_question",
    reply: (questions, answers) => {
      const given = questions.flatMap((question): [string, string | readonly string[]][] => {
        const [first, ...more] = answers[question.id] ?? [];
        if (first === undefined) return [];
        return [[question.question, more.length > 0 ? [first, ...more] : first]];
      });
      return given.length > 0
        ? { outcome: "accepted", answers: Object.fromEntries(given), annotations: {} }
        : { outcome: "cancelled" };
    },
  },
  mcpElicitationMethod: "x.ai/mcp/elicit",
  planApproval: {
    method: "x.ai/exit_plan_mode",
    questions: (params) => [planApprovalQuestion(params.planContent)],
    reply: (questions, answers) => grokPlanReply(answers[questions[0]?.id ?? ""]?.[0]?.trim()),
  },
  retryNotice: grokRetryNotice,
  compactionNotice: grokCompactionNotice,
  holdsTurnWhileAsking: true,
  turnStallMs: 12 * 60_000,
  openToolStallMs: 30 * 60_000,
  turnFailure: grokTurnFailure,
  failureCause: (error) => (grokModelRefusal(error) ? "content_blocked" : null),
};

function grokSessionNotLoaded(error: unknown, sessionId: string): boolean {
  return (
    error instanceof RequestError &&
    error.code === -32602 &&
    typeof error.data === "string" &&
    error.data.startsWith(`unknown session id: session ${sessionId} is not loaded in this process;`)
  );
}

function grokPlanReply(answer: string | undefined): DynamicRecord {
  if (!answer) return { outcome: "abandoned", feedback: PLAN_UNANSWERED };
  if (answer === PLAN_APPROVE) return { outcome: "approved" };
  if (answer === PLAN_STOP) return { outcome: "abandoned" };
  return { outcome: "request_changes", feedback: answer };
}

const GROK_MODEL_REFUSAL =
  /\bstatus 403\b[^:\n]*:\s*permission-denied:\s*((?:I['’]m sorry|I (?:can(?:no|['’])t|won['’]t) (?:help|assist))[^\n]*)/iu;

function grokModelRefusal(error: unknown): string | null {
  if (!(error instanceof RequestError)) return null;
  const dataMessage = isRecord(error.data) && typeof error.data.message === "string" ? error.data.message : "";
  for (const text of [error.message, dataMessage]) {
    const refusal = GROK_MODEL_REFUSAL.exec(text)?.[1]?.trim();
    if (refusal) return refusal;
  }
  return null;
}

function grokTurnFailure(error: unknown, detail: string, redact: (text: string) => string): string {
  if (!(error instanceof RequestError)) return detail;
  const refusal = grokModelRefusal(error);
  if (refusal) return sourceText("error.provider.grokRefused", { detail: shownFailureDetail(redact(refusal)) });
  const cause = classifyFailure(detail);
  if (cause === "network") return sourceText("error.provider.grokConnectionFailed");
  if (cause === "provider_unavailable" || cause === "timeout") return sourceText("error.provider.grokServiceFailure");
  return detail;
}

const GROK_RETRY_TYPES: ReadonlyMap<string, boolean> = new Map([
  ["api", false],
  ["idle_timeout", false],
  ["empty_response", false],
  ["http", true],
]);

function grokRetryNotice(method: string, params: DynamicRecord): AcpRetryNotice | null {
  if (method.replace(/^_/u, "") !== "x.ai/session_notification") return null;
  const { sessionId, update } = params;
  if (!isRecord(update) || update.sessionUpdate !== "retry_state" || update.type !== "retrying") return null;
  const unreachable = typeof update.error_type === "string" ? GROK_RETRY_TYPES.get(update.error_type) : undefined;
  const { attempt, max_retries: maxAttempts } = update;
  if (unreachable === undefined || typeof sessionId !== "string") return null;
  if (typeof attempt !== "number" || typeof maxAttempts !== "number") return null;
  return { sessionId, attempts: { attempt, maxAttempts }, unreachable };
}

const GROK_COMPACTION_STATUS: ReadonlyMap<string, AcpCompactionNotice["status"]> = new Map([
  ["auto_compact_started", "running"],
  ["auto_compact_completed", "completed"],
  ["auto_compact_failed", "failed"],
  ["auto_compact_cancelled", "failed"],
]);

function grokCompactionNotice(method: string, params: DynamicRecord): AcpCompactionNotice | null {
  if (method.replace(/^_/u, "") !== "x.ai/session_notification") return null;
  const { sessionId, update } = params;
  if (typeof sessionId !== "string" || !isRecord(update) || typeof update.sessionUpdate !== "string") return null;
  const status = GROK_COMPACTION_STATUS.get(update.sessionUpdate);
  return status ? { sessionId, status } : null;
}

const HERMES_LOST_TURNS: NonNullable<AcpFlavor["lostTurns"]> = {
  refusal: /\bunknown_execution\b/u,
  unsent: /\(nothing was submitted\)/u,
  discard: (sessionId) => ["sessions", "discard", sessionId, "--yes"],
};

function hermesTurnFailure(error: unknown, detail: string, redact: (text: string) => string, answer: string): string {
  if (hermesAdmittedTurnFailed(error)) {
    const reason = hermesProviderReason(error, answer);
    return reason
      ? sourceText("error.provider.hermesProviderFailed", { detail: shownFailureDetail(redact(reason)) })
      : sourceText("error.provider.hermesTurnFailed");
  }
  if (hermesGatewayLost(error)) return sourceText("error.provider.hermesConnectionLost");
  if (error instanceof RequestError && hermesModelUnresolved(error))
    return sourceText("error.provider.hermesModelSwitchFailed");
  return hermesRefusal(error) ? sourceText("error.provider.hermesRefused") : detail;
}

const hermesFlavorTurnFailure: NonNullable<AcpFlavor["turnFailure"]> = (
  error,
  detail,
  redact,
  _log,
  _model,
  _endpoint,
  _savedKey,
  _providerKeyStored,
  _label,
  _refusalStatus,
  _savedKeyShadowed,
  answer,
) => hermesTurnFailure(error, detail, redact, answer);

function hermesGatewayLost(error: unknown): boolean {
  return (
    error instanceof RequestError &&
    error.code === -32603 &&
    isRecord(error.data) &&
    typeof error.data.details === "string" &&
    /^Gateway disconnected\b/u.test(error.data.details)
  );
}

function hermesRefusal(error: unknown): boolean {
  return (
    error instanceof RequestError &&
    error.code === -32603 &&
    isRecord(error.data) &&
    error.data.details === "invalid_params"
  );
}

function kimiStaleSession(error: unknown): boolean {
  return (
    error instanceof RequestError &&
    error.code === -32600 &&
    isRecord(error.data) &&
    error.data.code === "session.stale"
  );
}

function hermesSessionBusy(error: unknown): boolean {
  return (
    error instanceof RequestError &&
    error.code === -32603 &&
    isRecord(error.data) &&
    error.data.details === "session_busy"
  );
}

function hermesRevisionConflict(error: unknown): boolean {
  return (
    error instanceof RequestError &&
    error.code === -32603 &&
    isRecord(error.data) &&
    error.data.details === "revision_conflict"
  );
}

const HERMES_FAILURE_REASONS: Readonly<Partial<Record<string, CauseCode>>> = {
  auth: "authentication",
  auth_permanent: "authentication",
  billing: "billing",
  rate_limit: "rate_limit",
  upstream_rate_limit: "rate_limit",
  overloaded: "provider_unavailable",
  server_error: "provider_unavailable",
  timeout: "timeout",
};

const HERMES_FAILURE_SUMMARY = /^\s*[^\n]+\n\nProvider said: ([^\n]+)/u;

function hermesAdmittedTurnFailed(error: unknown): error is { data: DynamicRecord } {
  return isRecord(error) && isRecord(error.data) && error.data.details === "admitted_turn_failed";
}

const HERMES_PROVIDER_SAID = /(?:^|\n)Provider said: ([^\n]+)/gu;

function lastProviderSaid(text: string): string | null {
  const said = [...text.matchAll(HERMES_PROVIDER_SAID)].at(-1)?.[1]?.trim();
  return said || null;
}

function planLimitLastLine(answer: string): string | null {
  const line = answer.trimEnd().split("\n").at(-1)?.trim() ?? "";
  return isPlanLimitDiagnostic(line) ? line : null;
}

function hermesProviderReason(error: { data: DynamicRecord }, answer: string): string | null {
  const { message } = error.data;
  return (
    (typeof message === "string" ? lastProviderSaid(message) : null) ??
    lastProviderSaid(answer) ??
    planLimitLastLine(answer)
  );
}

function hermesFailureCause(error: unknown, answer: string): CauseCode | null {
  if (error instanceof RequestError && hermesModelUnresolved(error)) return "not_found";
  if (!hermesAdmittedTurnFailed(error)) return null;
  const reason = error.data.failure_reason;
  const named = typeof reason === "string" ? HERMES_FAILURE_REASONS[reason] : undefined;
  if (named) return named;
  const said = hermesProviderReason(error, answer);
  if (said && isPlanLimitDiagnostic(said)) return "usage_limit";
  const cause = said ? classifyFailure(said) : "unknown";
  return cause === "unknown" ? null : cause;
}

function hermesModelUnresolved(error: RequestError): boolean {
  return error.code === -32603 && isRecord(error.data) && error.data.details === "model_resolution_failed";
}

function hermesSessionNotFound(error: RequestError): boolean | null {
  return error.code === -32603 && isRecord(error.data) && error.data.details === "not_found" ? true : null;
}

const HERMES_EMPTY_REPLY_NOTICE = /^\s*⚠[^\n]*`continue`[^\n]*\/model[^\n]*\s*$/u;

const HERMES_MCP_SERVER_LIMIT = 16;

const HERMES_SESSION_MCP_SINCE = "0.22.3";

export const HERMES_ACP_FLAVOR: AcpFlavor = {
  loadInsteadOfResume: { missing: (response) => response.modes == null },
  reopenKeepsPrompts: true,
  sessionNotFound: hermesSessionNotFound,
  lostTurns: HERMES_LOST_TURNS,
  refusesUntilRestart: hermesRefusal,
  lostServerUntilRestart: hermesGatewayLost,
  sessionBusy: hermesSessionBusy,
  configConflict: hermesRevisionConflict,
  listedModelRefused: hermesModelUnresolved,
  mcpServerLimit: HERMES_MCP_SERVER_LIMIT,
  sessionProcessesBefore: HERMES_SESSION_MCP_SINCE,
  setsConfigOnlyOnChange: true,
  resendsAnswer: true,
  subagentTools: ["delegate_task"],
  turnFailure: hermesFlavorTurnFailure,
  failureCause: hermesFailureCause,
  failureReport: HERMES_FAILURE_SUMMARY,
  emptyReplyChunk: HERMES_EMPTY_REPLY_NOTICE,
  catalogAsMcpTools: true,
  quietAnswerMarker: true,
};

const CURSOR_STREAM_FAILURE = /\bRetriableError: \[(?:canceled|aborted|unavailable|deadline_exceeded)\] /u;

function cursorTurnFailure(error: unknown, detail: string): string {
  return CURSOR_STREAM_FAILURE.test(errorText(error))
    ? sourceText("error.provider.acpServerLost", { provider: agentProviderName("cursor") })
    : detail;
}

export const CURSOR_ACP_FLAVOR: AcpFlavor = {
  sessionNotFound: (error, sessionId) =>
    error.code === -32602 ? isRecord(error.data) && error.data.message === `Session "${sessionId}" not found` : null,
  noiseChunk: /^\s*Error: (?:[\w$]+: )?WritableIterable is closed\s*$/u,
  signInLostChunk:
    /^\n\n(?:Please sign in to continue|Error: \[unauthenticated\] Backend rejected authentication\.[^\n]*)$/u,
  signInUnusable: (error) =>
    error.code === -32603 && isRecord(error.data) && error.data.message === "Failed to initialize session services"
      ? sourceText("error.provider.cursorSignInUnusable")
      : null,
  noModelsAfterRetry: () => sourceText("error.provider.cursorNoModels"),
  planUsedUpChunk: /^(?:\n\nUpgrade your plan to continue|\s*Add a payment method to continue\.?\s*)$/u,
  connectionLostChunk: /^\s*Error: RetriableError: \[(?:canceled|aborted|unavailable|deadline_exceeded)\] [^\n]*\s*$/u,
  turnFailure: cursorTurnFailure,
  failureCause: (error) => (CURSOR_STREAM_FAILURE.test(errorText(error)) ? "network" : null),
  processWideModel: true,
  mcpServersLoadWithSession: true,
  enableMcpServers: enableCursorMcpServers,
};

const KIMI_CODE_TOOL_CALL_TURN = /^\d+:/u;

const KIMI_TASK_TURNS: AcpTaskTurns = {
  startsTask: (toolCallId, input) =>
    KIMI_CODE_TOOL_CALL_TURN.test(toolCallId) &&
    isRecord(input) &&
    (input.run_in_background === true || typeof input.task_id === "string"),
  toolCallKey: (toolCallId) => toolCallId.replace(KIMI_CODE_TOOL_CALL_TURN, ""),
};

function kimiUnknownSession(error: unknown): boolean {
  return (
    error instanceof RequestError &&
    error.code === -32602 &&
    isRecord(error.data) &&
    typeof error.data.sessionId === "string" &&
    error.message.includes("Unknown sessionId")
  );
}

export const KIMI_ACP_FLAVOR: AcpFlavor = {
  sessionNotFound: (error, sessionId) =>
    error.code === -32602
      ? isRecord(error.data) && (error.data.session_id === "Session not found" || error.data.sessionId === sessionId)
      : null,
  restoreFailure: (error) => (kimiUnknownSession(error) ? "confirm-missing" : null),
  modelSetUnsaved: (error) =>
    error.code === -32603 &&
    isRecord(error.data) &&
    typeof error.data.details === "string" &&
    error.data.details.includes("config.toml"),
  subagentTools: ["Agent"],
  authRequiredSignsOut: true,
  emptyAnswerFailure: noAnswerUnlessPlanOrCompaction,
  mcpToolsFixedAtStart: true,
  turnStallMs: 12 * 60_000,
  staleSession: kimiStaleSession,
  unsentBackgroundTurns: true,
  unsentTaskTurns: KIMI_TASK_TURNS,
  messagePerId: true,
};

export const KIMI_CLI_ACP_FLAVOR: AcpFlavor = { ...KIMI_ACP_FLAVOR, toolNameInTitle: true };

export const DEVIN_ACP_FLAVOR: AcpFlavor = {
  sessionNotFound: (error) =>
    error.code === -32016 ? isRecord(error.data) && error.data["cognition.ai/errorKind"] === "session_not_found" : null,
  steerByPromptCapability: "cognition.ai/midTurnPrompts",
  mcpToolCallLimitMs: 120_000,
  compactsItself: true,
  emptyAnswerError: /\bThe model ended its turn without a response\b/u,
  promptRun: (response) => {
    const run = isRecord(response._meta) ? response._meta["cognition.ai/userMessageId"] : undefined;
    return typeof run === "string" ? run : undefined;
  },
};

export const MISTRAL_ACP_FLAVOR: AcpFlavor = {
  sessionNotFound: (error, sessionId) =>
    error.code === -32602 ? isRecord(error.data) && error.data.session_id === sessionId : null,
  workspaceAsAdditionalDirectory: true,
  configSetUnsaved: (error) => error.code === -32602 && error.message.includes("cannot write config file"),
  effortCategories: ["thought_level", "thinking"],
  probeCloseDelayMs: 5_000,
  sessionProcesses: true,
  retryNotice: vibeRetryNotice,
  turnStallMs: 13 * 60_000,
  openToolStallMs: 30 * 60_000,
};

// The CLI's run-error payload always carries `kind:"usage_limit"` (with the window as a sibling field),
// so the data matcher does not need to read `window` on its own; doing that would classify an error
// that merely mentions a window.
const COMMAND_CODE_LIMIT_DATA = /"kind"\s*:\s*"usage_limit"|"code"\s*:\s*"RATE_LIMITED"/u;
const COMMAND_CODE_LIMIT_PHRASE =
  /\bYou've reached (?:your (?:5-?hour|weekly|daily) usage limit|today's limit on )|\bYou have hit a usage window limit\b/iu;
// A plain-status form of the same limit, for surfaces that print status text instead of the CLI's
// "You've reached ..." sentence. Keep it anchored to a completed limit: a bare mention of "usage
// limit" or "5-hour" also appears in recoverable text such as "usage limit not configured",
// "Usage window is unavailable", "The 5-hour window expired" or a failed read of the /alpha usage
// endpoint, and none of those mean the account is out of quota.
// The window noun must be a quota window. A bare "window limit reached" also describes a full
// context, as in "Context window limit reached" or "The model's context window limit has been
// reached", which the telemetry dictionary classifies as `context_too_long`, not `usage_limit`.
const COMMAND_CODE_WINDOW_LIMIT =
  /\b(?:5[-\s]?hour|weekly|daily|usage)\s+(?:usage\s+)?(?:limit|window)\b[^.\n]{0,24}(?:reached|exhausted|exceeded)\b|\bwindow_limit_?(?:reached|exceeded)\b/iu;

function commandCodeFailureCause(error: unknown): CauseCode | null {
  const text = errorText(error);
  return COMMAND_CODE_LIMIT_DATA.test(text) ||
    COMMAND_CODE_LIMIT_PHRASE.test(text) ||
    COMMAND_CODE_WINDOW_LIMIT.test(text)
    ? "usage_limit"
    : null;
}

export const COMMAND_CODE_ACP_FLAVOR: AcpFlavor = {
  effortCategories: ["thought_level"],
  authRequiredSignsOut: true,
  sessionProcesses: true,
  planUsedUpChunk: COMMAND_CODE_LIMIT_PHRASE,
  failureCause: commandCodeFailureCause,
};

function vibeRetryNotice(method: string, params: DynamicRecord): AcpRetryNotice | null {
  if (method.replace(/^_/u, "") !== "session/retrying") return null;
  const { sessionId, category } = params;
  if (typeof sessionId !== "string") return null;
  return { sessionId, attempts: null, unreachable: category === "connection" };
}
function ompSessionNotFound(error: RequestError, sessionId: string): boolean | null {
  if (error.code !== -32603) return null;
  const details = isRecord(error.data) ? error.data.details : undefined;
  return details === `Unsupported ACP session: ${sessionId}` || details === `ACP session not found: ${sessionId}`;
}

function geminiCliSessionNotFound(error: RequestError, sessionId: string): true | null {
  if (error.code === -32602 && error.message === `Session not found: ${sessionId}`) return true;
  const details = error.code === -32603 && isRecord(error.data) ? error.data.details : undefined;
  return typeof details === "string" && details.startsWith(`Invalid session identifier "${sessionId}"`) ? true : null;
}

function customSessionNotFound(error: RequestError, sessionId: string): boolean | null {
  return geminiCliSessionNotFound(error, sessionId) ?? ompSessionNotFound(error, sessionId);
}

const SESSION_REFUSED_CODE = -32901;

function sessionRefused(error: unknown, reason: "session_already_open" | "session_busy"): boolean {
  return (
    error instanceof RequestError &&
    error.code === SESSION_REFUSED_CODE &&
    isRecord(error.data) &&
    error.data.reason === reason
  );
}

function customSessionStillActive(error: unknown): boolean {
  return (
    (error instanceof RequestError &&
      error.code === -32602 &&
      /\bsession is already active\b/iu.test(errorText(error))) ||
    sessionRefused(error, "session_already_open")
  );
}

function customSessionBusy(error: unknown): boolean {
  return sessionRefused(error, "session_busy");
}

function customEmptyAnswerFailure({ answered }: { answered: boolean }, label: string): string | null {
  return answered ? null : sourceText("error.provider.acpNoAnswer", { provider: label });
}

function customRefusal(error: unknown, detail: string, label: string): string {
  return error === "refusal" ? sourceText("error.provider.acpRefusedNoReason", { provider: label }) : detail;
}

const customTurnFailure: NonNullable<AcpFlavor["turnFailure"]> = (
  error,
  detail,
  _redact,
  _log,
  _model,
  _endpoint,
  _savedKey,
  _providerKeyStored,
  label,
) => customRefusal(error, detail, label);

function customFailureCause(error: unknown): CauseCode | null {
  return error === "refusal" ? "unknown" : null;
}

const OMP_ACP_FLAVOR: AcpFlavor = {
  reopenKeepsPrompts: true,
  sessionNotFound: ompSessionNotFound,
  emptyAnswerFailure: customEmptyAnswerFailure,
  turnFailure: customTurnFailure,
  failureCause: customFailureCause,
};

const CUSTOM_ACP_FLAVOR: AcpFlavor = {
  sessionNotFound: customSessionNotFound,
  sessionStillActive: customSessionStillActive,
  sessionBusy: customSessionBusy,
  emptyAnswerFailure: customEmptyAnswerFailure,
  turnFailure: customTurnFailure,
  failureCause: customFailureCause,
};

function antigravityUsageWithCachedInput({ usage }: PromptResponse): DynamicRecord | null {
  if (!usage) return null;
  return {
    ...usage,
    inputTokens: usage.inputTokens + (usage.cachedReadTokens ?? 0) + (usage.cachedWriteTokens ?? 0),
  };
}

const CUSTOM_ANTIGRAVITY_FLAVOR: AcpFlavor = {
  ...CUSTOM_ACP_FLAVOR,
  toolCallRunsHiddenMcpTools: true,
  promptUsage: antigravityUsageWithCachedInput,
  elicitationQuestionInTitle: true,
};

const CUSTOM_AGENT_FLAVORS: Readonly<Partial<Record<string, AcpFlavor>>> = {
  omp: OMP_ACP_FLAVOR,
  agy: CUSTOM_ANTIGRAVITY_FLAVOR,
  antigravity: CUSTOM_ANTIGRAVITY_FLAVOR,
  "antigravity-acp": CUSTOM_ANTIGRAVITY_FLAVOR,
  "agy-acp-server": CUSTOM_ANTIGRAVITY_FLAVOR,
  hermes: {
    ...CUSTOM_ACP_FLAVOR,
    reopenKeepsPrompts: true,
    sessionNotFound: (error, sessionId) => hermesSessionNotFound(error) ?? ompSessionNotFound(error, sessionId),
    lostTurns: HERMES_LOST_TURNS,
    refusesUntilRestart: hermesRefusal,
    lostServerUntilRestart: hermesGatewayLost,
    sessionBusy: hermesSessionBusy,
    configConflict: hermesRevisionConflict,
    listedModelRefused: hermesModelUnresolved,
    mcpServerLimit: HERMES_MCP_SERVER_LIMIT,
    sessionProcessesBefore: HERMES_SESSION_MCP_SINCE,
    setsConfigOnlyOnChange: true,
    resendsAnswer: true,
    turnFailure: (
      error,
      detail,
      redact,
      _log,
      _model,
      _endpoint,
      _savedKey,
      _providerKeyStored,
      label,
      _refusalStatus,
      _savedKeyShadowed,
      answer,
    ) => customRefusal(error, hermesTurnFailure(error, detail, redact, answer), label),
    failureCause: (error, answer) => customFailureCause(error) ?? hermesFailureCause(error, answer),
    failureReport: HERMES_FAILURE_SUMMARY,
    emptyReplyChunk: HERMES_EMPTY_REPLY_NOTICE,
    catalogAsMcpTools: true,
    quietAnswerMarker: true,
  },
  kimi: {
    ...CUSTOM_ACP_FLAVOR,
    mcpToolsFixedAtStart: true,
    staleSession: kimiStaleSession,
    unsentBackgroundTurns: true,
    unsentTaskTurns: KIMI_TASK_TURNS,
    messagePerId: true,
  },
  devin: { ...CUSTOM_ACP_FLAVOR, compactsItself: true },
  "kiro-cli": { ...CUSTOM_ACP_FLAVOR, mcpToolCallLimitMs: 120_000, modelConfigId: "model" },
  opencode: { ...CUSTOM_ACP_FLAVOR, openCodeExecute: true },
};

export function customAgentFlavor(command: string): AcpFlavor {
  const name = win32
    .basename(command)
    .toLowerCase()
    .replace(/\.(?:exe|cmd|bat)$/u, "");
  return CUSTOM_AGENT_FLAVORS[name] ?? CUSTOM_ACP_FLAVOR;
}

const FAILURE_DETAIL_LIMIT = 200;

export function shownFailureDetail(text: string): string {
  const characters = Array.from(text);
  return characters.length > FAILURE_DETAIL_LIMIT
    ? `${characters.slice(0, FAILURE_DETAIL_LIMIT - 1).join("")}…`
    : characters.join("");
}
