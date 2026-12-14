import { RequestError, type SessionUpdate } from "@agentclientprotocol/sdk";
import { isFreeOpencodeModel } from "@openbot/contracts/ipc";
import { type SourceMessages, sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import type { CauseCode } from "@openbot/telemetry";
import {
  type AcpConnectionFailure,
  type AcpCustomEndpoint,
  type AcpFlavor,
  type AcpRetryCause,
  shownFailureDetail,
} from "./acp-flavor";
import {
  isContextTooSmallFailure,
  isImageCountDiagnostic,
  isImageTooLargeDiagnostic,
  isImageTooSmallDiagnostic,
  isRequestBodyLimitDiagnostic,
  isUnreadableContentDiagnostic,
  isUsageLimitDiagnostic,
  requestOverTokensPerMinute,
} from "./agent/provider-diagnostics";
import { isRecord } from "./protocol";

const logger = createOpenBotLogger("acp-client");

function isOpenCodeTimeoutRetry(update: SessionUpdate): boolean {
  if (update.sessionUpdate !== "session_info_update" || !isRecord(update._meta)) return false;
  if (!("opencode/retry" in update._meta)) return false;
  const retry = update._meta["opencode/retry"];
  if (retry === null) return true;
  return isRecord(retry) && isRecord(retry.error) && /\btimed out\b/iu.test(String(retry.error.message ?? ""));
}

function openCodeFinishedCompaction(update: SessionUpdate): string | null {
  if (update.sessionUpdate !== "session_info_update" || !isRecord(update._meta)) return null;
  const compaction = update._meta["opencode/compaction"];
  if (!isRecord(compaction) || compaction.status !== "completed") return null;
  return typeof compaction.messageId === "string" && compaction.messageId ? compaction.messageId : null;
}

function isOpenCodeAttemptRetry(update: SessionUpdate): boolean {
  if (update.sessionUpdate !== "session_info_update" || !isRecord(update._meta)) return false;
  const retry = update._meta["opencode/retry"];
  return isRecord(retry) && typeof retry.attempt === "number";
}

const OPENCODE_RETRY_CAUSES: ReadonlyMap<string, AcpRetryCause> = new Map([
  ["provider.internal", "serverError"],
  ["provider.timeout", "serverError"],
  ["provider.transport", "unreachable"],
  ["provider.rate-limit", "rateLimited"],
]);

const TEXT_TOOL_CALL_TAG = String.raw`(?:[\w.-]+:|[|｜]DSML[|｜])?(?:function_calls?|tool_calls?|invoke|execute)`;
const TEXT_TOOL_CALL_ENDING = new RegExp(
  String.raw`(?:^|\n)[ \t]*(?:<${TEXT_TOOL_CALL_TAG}\b[^>]*>[\s\S]*</${TEXT_TOOL_CALL_TAG}>|<｜tool▁calls▁begin｜>[\s\S]*<｜tool▁calls▁end｜>|\[Assistant tool call\]:[ \t]*[\w.-]+\([\s\S]*\))\s*$`,
  "u",
);

const OPENCODE_OUT_OF_MEMORY = /\bout of memory\b|\binsufficient memory\b|\bmemory limit exceeded\b/iu;

const CONNECTION_FAILURES = [
  ["certificate", /\bcertificate\b|_CERT\b|\bCERT_|SELF_SIGNED|UNABLE_TO_VERIFY_LEAF_SIGNATURE/iu],
  ["notFound", /\bENOTFOUND\b/u],
  ["refused", /\bECONNREFUSED\b|\bConnectionRefused\b|\bECONNRESET\b|\bsocket hang up\b/u],
] as const satisfies readonly (readonly [AcpConnectionFailure, RegExp])[];

function connectionFailure(message: string): AcpConnectionFailure {
  return CONNECTION_FAILURES.find(([, pattern]) => pattern.test(message))?.[0] ?? "unknown";
}

const ENDPOINT_CONNECTION_FAILURE = {
  notFound: "error.provider.customEndpointNotFound",
  refused: "error.provider.customEndpointRefused",
  certificate: "error.provider.customEndpointCertificate",
  unknown: "error.provider.customEndpointUnreachable",
} as const satisfies Record<AcpConnectionFailure, keyof SourceMessages>;

function openCodeRetryUpdate(
  update: SessionUpdate,
): { attempt: number; cause: AcpRetryCause; connection?: AcpConnectionFailure } | null {
  if (update.sessionUpdate !== "session_info_update" || !isRecord(update._meta)) return null;
  const retry = update._meta["opencode/retry"];
  if (!isRecord(retry) || !isRecord(retry.error) || typeof retry.attempt !== "number") return null;
  const type = retry.error.type;
  const cause = typeof type === "string" ? OPENCODE_RETRY_CAUSES.get(type) : undefined;
  if (cause === undefined) return null;
  const message = String(retry.error.message ?? "");
  const attempt = Math.max(1, retry.attempt - 1);
  if (cause === "unreachable") return { attempt, cause, connection: connectionFailure(message) };
  return { attempt, cause: cause === "serverError" && OPENCODE_OUT_OF_MEMORY.test(message) ? "outOfMemory" : cause };
}

export function isOpenCodeStarting(error: unknown): boolean {
  return (
    error instanceof RequestError &&
    error.code === -32603 &&
    isRecord(error.data) &&
    error.data.errorName === "ServiceUnavailableError"
  );
}

function isOpenCodeServiceFailure(error: unknown): boolean {
  return error instanceof RequestError && error.code === -32603 && /\bOpenCode service failure\b/.test(error.message);
}

const OPENCODE_PROMPT_MEDIA_BASE64_BYTES = 8 * 1024 * 1024;

export const OPENCODE_INTERNAL_FAILURE = "Internal error: Internal service failure";

export function isOpenCodeInternalFailure(error: unknown): boolean {
  return error instanceof RequestError && error.code === -32603 && error.message === OPENCODE_INTERNAL_FAILURE;
}

const OPENCODE_STORAGE_FAILURE = /\bFailed to execute statement\b|\bdatabase is locked\b/u;

function isOpenCodeStorageFailure(error: unknown): boolean {
  if (!(error instanceof RequestError) || error.code !== -32603) return false;
  const data = isRecord(error.data) ? error.data : {};
  if (data.errorName !== undefined && data.errorName !== "unknown") return false;
  if (OPENCODE_STORAGE_FAILURE.test(error.message)) return true;
  return typeof data.details === "string" && OPENCODE_STORAGE_FAILURE.test(data.details);
}

function isOpenCodeEventTooLarge(error: unknown): boolean {
  return (
    error instanceof RequestError &&
    error.code === -32603 &&
    isRecord(error.data) &&
    error.data.errorName === "SseError"
  );
}

function isOpenCodeServerLost(error: unknown): boolean {
  return (
    error instanceof RequestError &&
    error.code === -32603 &&
    isRecord(error.data) &&
    error.data.errorName === "ServerUnavailable"
  );
}

function isKeylessEndpointRefusal(error: unknown, endpoint: AcpCustomEndpoint | null): boolean {
  if (!endpoint || endpoint.hasCredentials) return false;
  if (!(error instanceof RequestError) || error.code !== -32603 || !isRecord(error.data)) return false;
  const { errorName, status } = error.data;
  return errorName === "provider.auth" || (errorName === "provider.quota" && status === 402);
}

function openCodeAuthRequired(
  error: unknown,
  model: string | null,
  endpoint: AcpCustomEndpoint | null,
  savedKey: boolean,
  providerKeyStored: (provider: string) => boolean,
  refusalStatus: () => number | null,
  savedKeyShadowed: () => boolean,
): string | null {
  if (!(error instanceof RequestError)) return null;
  if (error.code !== -32000 && !isKeylessEndpointRefusal(error, endpoint)) return null;
  if (endpoint)
    return sourceText(
      endpoint.hasCredentials
        ? "error.provider.customEndpointAccessRefused"
        : "error.provider.customEndpointKeyMissing",
      { provider: endpoint.name },
    );
  if (model?.toLowerCase().startsWith("opencode/") && isFreeOpencodeModel(model, model))
    return sourceText("error.provider.opencodeFreeModelRefused");
  if (savedKey) {
    if (refusalStatus() === 403) return sourceText("error.provider.opencodeGoRequestRefused");
    return sourceText(
      savedKeyShadowed() ? "error.provider.opencodeOwnGoKeyRefused" : "error.provider.opencodeKeyRefused",
    );
  }
  const provider = model?.includes("/") ? model.slice(0, model.indexOf("/")) : "";
  if (!provider) return sourceText("error.provider.opencodeAuthRequiredUnknown");
  if (provider.toLowerCase() === "opencode-go" || !providerKeyStored(provider))
    return sourceText("error.provider.opencodeAuthRequired", { provider });
  if (refusalStatus() === 401) return sourceText("error.provider.opencodeProviderKeyRefused", { provider });
  return sourceText("error.provider.opencodeProviderRefused", { provider });
}

const NVIDIA_MODEL_NOT_SERVED = /\bFunction '[^']*': Not found for account\b/u;
const NVIDIA_MODEL_DEGRADED = /\bDEGRADED function cannot be invoked\b/iu;
const NVIDIA_SAFETY_SCREENING = /\binput rejected by content safety screening\b/iu;

function isOpenCodeSafetyRefusal(error: unknown): boolean {
  return (
    error === "refusal" ||
    (error instanceof RequestError && error.code === -32603 && NVIDIA_SAFETY_SCREENING.test(error.message))
  );
}

function isReasoningEffortRefusal(error: unknown): boolean {
  if (!(error instanceof RequestError) || error.code !== -32603) return false;
  return (
    /\breasoning[_ .]?effort\b/iu.test(error.message) &&
    /\b(?:does not support|doesn't support|not supported|unsupported|unrecognized|unknown|unexpected|invalid|not allowed|not permitted|must be|should be|expected)\b/iu.test(
      error.message,
    )
  );
}

const OPENCODE_REQUEST_FAILURES = [
  [
    "error.provider.opencodeBilling",
    /\bno payment method\b|\binsufficient (?:account )?(?:funds|balance)\b|\bpayment required\b/iu,
  ],
  ["error.provider.opencodeRateLimited", /\brate[ _-]?limit|\btoo many requests\b/iu],
  ["error.provider.opencodeInvalidUpload", /\binvalid upload request\b/iu],
  ["error.provider.opencodeModelUnavailable", /\bmodel[_ ]not[_ ]found\b|\bmodel_not_supported\b|不支持模型/iu],
  [
    "error.provider.opencodeProviderFailed",
    /\binternal server error\b|\bservice unavailable\b|\bendpoint is unavailable\b|\bbad gateway\b|\bgateway time-?out\b|\boverloaded\b|\bupstream request failed\b/iu,
  ],
  [
    "error.provider.opencodeNetwork",
    /\b(?:cannot|unable to|could not) connect\b|\bfetch failed\b|\bfailed to fetch\b|\bgetaddrinfo\b|\b(?:ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT)\b|\bsocket hang up\b/iu,
  ],
] as const satisfies readonly (readonly [keyof SourceMessages, RegExp])[];

function openCodeRequestFailure(
  error: unknown,
  detail: string,
  redact: (text: string) => string,
  log: (text: string) => void,
  endpoint: AcpCustomEndpoint | null,
): string {
  if (isOpenCodeSafetyRefusal(error)) {
    logger.warn("A model provider's safety rules refused an OpenCode turn.", { detail });
    return sourceText("error.provider.opencodeSafetyBlocked");
  }
  if (!(error instanceof RequestError) || error.code !== -32603) return detail;
  const reason = error.message.replace(/^Internal error:\s*/u, "");
  if (isRecord(error.data) && error.data.errorName === "provider.free-limit")
    return sourceText("error.provider.opencodeFreeLimit");
  if (/\bapi key has expired\b[\s\S]*\bopencode console\b/iu.test(detail))
    return sourceText("error.provider.opencodeKeyExpired");
  if (isUsageLimitDiagnostic(reason)) return redact(reason);
  if (isImageTooSmallDiagnostic(reason) || isImageTooLargeDiagnostic(reason) || isImageCountDiagnostic(reason))
    return redact(reason);
  if (isUnreadableContentDiagnostic(reason)) {
    log(`OpenCode model refused the chat content: ${reason}`);
    return redact(reason);
  }
  if (isRecord(error.data) && error.data.errorName === "provider.invalid-output")
    return sourceText("error.provider.opencodeIncompleteReply", { detail: shownFailureDetail(redact(reason)) });
  if (isRecord(error.data) && error.data.errorName === "output-limit")
    return sourceText(endpoint ? "error.provider.opencodeOutputLimitEndpoint" : "error.provider.opencodeOutputLimit");
  if (/\breasoning start before end\b/u.test(reason)) {
    log(`OpenCode could not read the model's reasoning stream: ${reason}`);
    return sourceText("error.provider.opencodeReasoningOverlap");
  }
  if (OPENCODE_OUT_OF_MEMORY.test(reason)) {
    logger.warn("A model server ran out of memory for an OpenCode request.", { reason: redact(reason) });
    return sourceText("error.provider.opencodeOutOfMemory");
  }
  if (isContextTooSmallFailure(reason)) {
    log(`OpenCode request does not fit the model's context window: ${reason}`);
    return sourceText("error.provider.opencodeContextTooSmall");
  }
  const tokensPerMinute = requestOverTokensPerMinute(reason);
  if (tokensPerMinute) {
    logger.warn("One OpenCode request is larger than the provider's tokens-per-minute limit.", {
      reason: redact(reason),
    });
    return sourceText("error.provider.opencodeTokensPerMinuteTooSmall", tokensPerMinute);
  }
  if (isRequestBodyLimitDiagnostic(reason)) return redact(reason);
  if (NVIDIA_MODEL_NOT_SERVED.test(reason)) {
    log(`The model provider does not serve this model to the account: ${reason}`);
    return sourceText("error.provider.opencodeModelNotServed");
  }
  if (NVIDIA_MODEL_DEGRADED.test(reason))
    return sourceText("error.provider.opencodeProviderFailed", { detail: shownFailureDetail(redact(reason)) });
  const errorName = isRecord(error.data) ? error.data.errorName : undefined;
  const matched = OPENCODE_REQUEST_FAILURES.find(([, pattern]) => pattern.test(reason))?.[0];
  const connection = connectionFailure(reason);
  if (
    endpoint?.host &&
    (matched === "error.provider.opencodeNetwork" || (errorName === "provider.transport" && connection !== "unknown"))
  )
    return sourceText(ENDPOINT_CONNECTION_FAILURE[connection], {
      provider: endpoint.name,
      host: endpoint.host,
      detail: shownFailureDetail(redact(reason)),
    });
  const key =
    matched ??
    (errorName === "provider.internal" || errorName === "provider.unknown"
      ? "error.provider.opencodeProviderFailed"
      : errorName === "provider.no-route"
        ? "error.provider.opencodeModelUnavailable"
        : undefined);
  if (!key) return detail;
  return sourceText(key, { detail: shownFailureDetail(redact(reason)) });
}

const OPENCODE_ERROR_CAUSES: Readonly<Record<string, CauseCode>> = {
  "provider.auth": "authentication",
  "provider.rate-limit": "rate_limit",
  "provider.free-limit": "usage_limit",
  "provider.go-limit": "usage_limit",
  "provider.chatgpt-limit": "usage_limit",
  "provider.quota": "usage_limit",
  "provider.budget-limit": "usage_limit",
  "provider.model-budget-limit": "usage_limit",
  "provider.transport": "network",
  "provider.timeout": "timeout",
  "provider.internal": "provider_unavailable",
  "provider.invalid-output": "provider_internal_error",
  "output-limit": "provider_internal_error",
  "provider.invalid-request": "invalid_request",
  "provider.unsupported-operation": "invalid_request",
  "provider.no-route": "model_not_found",
  "permission.rejected": "permission",
  ServiceUnavailableError: "provider_unavailable",
  SseError: "provider_internal_error",
};

const OPENCODE_RESETTING_LIMITS: ReadonlySet<string> = new Set([
  "provider.free-limit",
  "provider.go-limit",
  "provider.chatgpt-limit",
]);
const OPENCODE_LONGEST_LIMIT_RESET_MS = 7 * 86_400_000;

function openCodeResettingLimit(error: unknown): { resetDelayMs: number | null } | null {
  if (!(error instanceof RequestError) || !isRecord(error.data)) return null;
  const { errorName, retryAfterMs } = error.data;
  if (typeof errorName !== "string" || !OPENCODE_RESETTING_LIMITS.has(errorName)) return null;
  const knownDelay =
    typeof retryAfterMs === "number" &&
    Number.isFinite(retryAfterMs) &&
    retryAfterMs > 0 &&
    retryAfterMs <= OPENCODE_LONGEST_LIMIT_RESET_MS;
  return { resetDelayMs: knownDelay ? retryAfterMs : null };
}

function openCodeFailureCause(error: unknown, endpoint: AcpCustomEndpoint | null): CauseCode | null {
  if (!(error instanceof RequestError)) return null;
  if (isKeylessEndpointRefusal(error, endpoint)) return "authentication";
  if (isOpenCodeSafetyRefusal(error)) return "content_blocked";
  if (NVIDIA_MODEL_NOT_SERVED.test(error.message)) return "model_not_found";
  if (NVIDIA_MODEL_DEGRADED.test(error.message)) return "provider_unavailable";
  if (!isRecord(error.data)) return null;
  const name = error.data.errorName;
  return typeof name === "string" && Object.hasOwn(OPENCODE_ERROR_CAUSES, name)
    ? (OPENCODE_ERROR_CAUSES[name] ?? null)
    : null;
}

export const OPENCODE_ACP_FLAVOR: AcpFlavor = {
  planTool: "todowrite",
  sessionNotFound: (error, sessionId) =>
    error.code === -32602
      ? isRecord(error.data) &&
        error.data.sessionId === sessionId &&
        (error.message === `Invalid params: session not found: ${sessionId}` ||
          (typeof error.data.cwd === "string" &&
            error.message === `Invalid params: session ${sessionId} does not belong to cwd: ${error.data.cwd}`))
      : null,
  turnFailure: (
    error,
    detail,
    redact,
    log,
    model,
    endpoint,
    savedKey,
    providerKeyStored,
    _label,
    refusalStatus,
    savedKeyShadowed,
  ) => {
    const authRequired = openCodeAuthRequired(
      error,
      model,
      endpoint,
      savedKey,
      providerKeyStored,
      refusalStatus,
      savedKeyShadowed,
    );
    if (authRequired) return authRequired;
    if (/invalid api key|api key not valid|unauthori[sz]ed|token refresh failed|authentication failed/i.test(detail))
      return sourceText("error.provider.opencodeCredentialsRejected", {
        detail: shownFailureDetail(detail.replace(/^RequestError:\s*Internal error:\s*/u, "")),
      });
    if (isOpenCodeEventTooLarge(error)) return sourceText("error.provider.opencodeEventTooLarge");
    if (isOpenCodeServiceFailure(error) || isOpenCodeInternalFailure(error) || isOpenCodeServerLost(error))
      return sourceText("error.provider.opencodeServiceFailure");
    if (isOpenCodeStorageFailure(error)) {
      logger.warn("OpenCode could not write its session storage.", { detail: redact(detail) });
      return sourceText("error.provider.opencodeStorageFailure");
    }
    if (endpoint && isReasoningEffortRefusal(error)) {
      logger.warn("A custom endpoint refused the reasoning effort.", { detail });
      return sourceText("error.provider.customEndpointEffortRefused", { provider: endpoint.name });
    }
    return openCodeRequestFailure(error, detail, redact, log, endpoint);
  },
  failureCause: (error, _answer, endpoint) => openCodeFailureCause(error, endpoint),
  resettingLimit: openCodeResettingLimit,
  serverLost: isOpenCodeServerLost,
  emptyAnswerFailure: ({ reasoned }) =>
    sourceText(reasoned ? "error.provider.opencodeReasoningWithoutAnswer" : "error.provider.opencodeNoAnswer"),
  textToolCallFailure: (answer) =>
    TEXT_TOOL_CALL_ENDING.test(answer) ? sourceText("error.provider.opencodeToolCallsAsText") : null,
  stillStarting: isOpenCodeStarting,
  restoreFailure: (error, method) => {
    if (method === "resume" && isOpenCodeStarting(error)) return "wait-for-start";
    return isOpenCodeServiceFailure(error) ? "list-sessions" : null;
  },
  keepModelsOnRefreshFailure: true,
  partialModelsAtStart: true,
  modelNotOffered: (error) => error.code === -32602 && isRecord(error.data) && typeof error.data.modelId === "string",
  streamAnswerBeforePromptReturns: true,
  thoughtsInsideAnswer: true,
  thoughtPartIds: /:reasoning:\d+$/u,
  leadingTaggedThoughts: true,
  unsentBackgroundTurns: true,
  backgroundJobTurns: true,
  contextCompaction: "handoff",
  reopenKeepsPrompts: true,
  keepsFailedPrompts: true,
  modelRetryUpdate: isOpenCodeTimeoutRetry,
  retryUpdate: openCodeRetryUpdate,
  attemptRetry: isOpenCodeAttemptRetry,
  finishedCompaction: openCodeFinishedCompaction,
  messagePerId: true,
  mcpServersPerDirectory: true,
  mcpConnectLimitMs: 30_000,
  openToolStallMs: 30 * 60_000,
  relayStdioMcpServers: true,
  computerUseSessionProcesses: true,
  childSessionUpdates: true,
  promptMediaBase64Bytes: OPENCODE_PROMPT_MEDIA_BASE64_BYTES,
};
