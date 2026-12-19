import { createHash } from "node:crypto";
import { RequestError } from "@agentclientprotocol/sdk";
import { isKeyOnlyProvider } from "@openbot/contracts/agent-providers";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  type AgentStepActivity,
  agentProviderName,
  COMPUTER_USE_MCP_SERVER_NAME,
  CONVERSATION_TRACE_TEXT_LIMIT,
  DEFAULT_PROVIDER_ACCOUNT_ID,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { redactText } from "@openbot/logging";
import { classifyFailure } from "@openbot/telemetry";
import {
  type AgentProvider,
  MissingClaudeSessionError,
  MissingPiSessionError,
  RequestTimeoutError,
  reportsMissingClaudeSession,
} from "../agent-client";
import { AppServerError } from "../app-server-client";
import { OPENBOT_BROWSER_NAMESPACE } from "../browser-tools";
import {
  bridgedToolName,
  type DynamicToolCallParams,
  getArray,
  getRecord,
  getString,
  isRecord,
  qualifiedToolName,
  reasoningText,
  type ThreadItem,
} from "../protocol";
import {
  GEMINI_INVALID_ARGUMENT,
  GEMINI_UNREADABLE_HISTORY,
  isImageCountDiagnostic,
  isImageTooLargeDiagnostic,
  isImageTooSmallDiagnostic,
  isImageUnreadableDiagnostic,
  isRequestBodyLimitDiagnostic,
  isUnreadableContentDiagnostic,
} from "./provider-diagnostics";
import { stepLabel } from "./step-labels";
import { BUILTIN_TOOL_CATALOG } from "./tool-catalog";

export function isNonActionableCodexWarning(message: string): boolean {
  return (
    message.startsWith("Skill descriptions were shortened to fit") ||
    message.startsWith("Exceeded skills context budget") ||
    message.startsWith("Combined user instructions use ") ||
    message.startsWith("Falling back from WebSockets to HTTPS transport.") ||
    message.startsWith("Under-development features enabled:") ||
    message.startsWith("Configured service tier ") ||
    message.startsWith("Codex could not update marketplace") ||
    message.startsWith("This session was recorded with model ") ||
    message.startsWith("`[features].multi_agent` is deprecated.")
  );
}

export function isCodexLiveSearchFallback(message: string): boolean {
  return message.startsWith(
    "Configured value for `web_search_mode` is disallowed by requirements; falling back to required value Live.",
  );
}

export function isArchivedThreadError(error: unknown): boolean {
  return error instanceof AppServerError && /\bis archived\b/i.test(error.message);
}

const CODEX_MISSING_SOURCE_ROLLOUT = /^invalid paginated history lineage for \S+: missing source rollout$/;

export function isCodexMissingRollout(error: unknown): boolean {
  if (!(error instanceof AppServerError)) return false;
  if (CODEX_MISSING_SOURCE_ROLLOUT.test(error.message)) return true;
  return error.code === -32600 && error.message.startsWith("thread not loaded:");
}

export function isCodexRolloutPending(error: unknown): boolean {
  if (!(error instanceof AppServerError)) return false;
  if (error.code === -32600) return error.message.includes(" is not materialized yet");
  return (
    error.code === -32601 &&
    (error.message === "list_turns is not supported yet" || error.message === "paginated_threads is not supported yet")
  );
}

export function isCodexTurnNotRunning(error: unknown): boolean {
  return (
    error instanceof AppServerError &&
    (/^thread not found:/i.test(error.message) || error.message === "no active turn to interrupt")
  );
}

function isCodexMissingThreadError(error: unknown): boolean {
  return (
    error instanceof AppServerError &&
    (/thread not found:/i.test(error.message) ||
      /\bno rollout found\b/i.test(error.message) ||
      CODEX_MISSING_SOURCE_ROLLOUT.test(error.message) ||
      isCodexUnconfiguredThreadProvider(error))
  );
}

function isCodexUnconfiguredThreadProvider(error: AppServerError): boolean {
  return (
    getString(error.data, "type") === "modelProviderNotConfigured" ||
    /^This chat uses model provider .+, which is no longer configured\./.test(error.message)
  );
}

export function isCodexCompactionRefusal(error: unknown): boolean {
  return (
    error instanceof AppServerError &&
    error.code === -32603 &&
    error.message.startsWith("failed to submit turn input: ActiveTurnNotSteerable { turn_kind: Compact")
  );
}

export function isCodexThreadInUse(error: unknown): boolean {
  return (
    error instanceof AppServerError && error.code === -32600 && error.message.includes("already has an active writer")
  );
}

function isForeignReasoningError(message: string): boolean {
  return (
    /\bencrypted_content\b.*\bnot issued to this caller\b/i.test(message) ||
    /\binvalid_encrypted_content\b/.test(message) ||
    /\bencrypted[ _]content\b.*\bcould not be (?:verified|decrypted)\b/i.test(message) ||
    /\bcould not decrypt the provided encrypted_content\b/i.test(message)
  );
}

function isBlankHistoryText(message: string): boolean {
  return /\btext content blocks must (?:contain non-whitespace text|be non-empty)\b/i.test(message);
}

function isCodexUnstoredItem(provider: AgentProvider, message: string): boolean {
  return provider === "codex" && /\bItems are not persisted when `?store`? is set to false\b/i.test(message);
}

function isCodexBareBadRequest(provider: AgentProvider, message: string): boolean {
  return (
    provider === "codex" &&
    /^(?:[^{]*\b400 Bad Request:\s*)?\{\s*"detail"\s*:\s*"Bad Request"\s*\}(?:,\s*url:.*)?$/.test(message.trim())
  );
}

function isCodexRefusedAudio(provider: AgentProvider, message: string): boolean {
  return provider === "codex" && /\bAudio input is not (?:available|supported)\b/i.test(message);
}

function isCodexUnreadableAudio(provider: AgentProvider, message: string): boolean {
  return (
    provider === "codex" &&
    /\b(?:couldn['’]?t|could not|can(?:not|['’]?t)|unable to) (?:read|process|decode) (?:the |this )?audio input\b/i.test(
      message,
    )
  );
}

function isRejectedOpenCodeRequest(provider: AgentProvider, message: string): boolean {
  return (
    provider === "opencode" &&
    /\bthe request contains invalid parameters\b|\bInternal error: Invalid request parameters\b|\bUpstream request failed: \[invalid_request\] the request is invalid\b|\bUpstream request failed: \[invalid_request_error\] messages\.\d+\.output_config\b|\bmessages\.\d+\.(?:tool|user)\.content\.str\b|\bUpstream request failed: \[?invalid_request_error\]? Input should be a valid string\b/i.test(
      message,
    )
  );
}

function isRefusedOpenCodeInput(provider: AgentProvider, message: string): boolean {
  return provider === "opencode" && /\bInternal error: Invalid input\s*$/.test(message);
}

function isRejectedAntigravityRequest(provider: AgentProvider, message: string): boolean {
  return provider === "antigravity" && GEMINI_INVALID_ARGUMENT.test(message);
}

function isClearedAntigravityHistory(provider: AgentProvider, message: string): boolean {
  return (
    provider === "antigravity" && /\bno renderable messages\b|\ball steps in trajectory are cleared\b/i.test(message)
  );
}

function isUnreadableAntigravityHistory(provider: AgentProvider, message: string): boolean {
  return provider === "antigravity" && GEMINI_UNREADABLE_HISTORY.test(message);
}

function isUnsignedAntigravityThinking(provider: AgentProvider, message: string): boolean {
  return (
    provider === "antigravity" &&
    /\bmessages\.\d+\.content\.\d+(?:\.thinking\.signature: Field required|: Invalid `signature` in `thinking` block|: [^\n]*\bthinking\b[^\n]*\bcannot be modified\b)/u.test(
      message,
    )
  );
}

function isStuckAcpTurn(provider: AgentProvider, message: string): boolean {
  return (provider === "mistral" || provider === "acp") && /\bA turn is already running\b/.test(message);
}

function isFailedOpenCodeCompaction(provider: AgentProvider, message: string): boolean {
  return (
    provider === "opencode" &&
    /\bCompaction summary did not match the required template\b|\bCompaction produced no summary\b|\bCompaction summary reached the output token limit\b/i.test(
      message,
    )
  );
}

function isUnsendableOpenCodeMedia(provider: AgentProvider, message: string): boolean {
  return (
    provider === "opencode" &&
    /\bMedia strings must be base64\b|\bLocal file references must be read with Media\.file\b|\bImage could not be decoded\b/i.test(
      message,
    )
  );
}

function isMuseMcpStartupFault(provider: AgentProvider, message: string): boolean {
  return provider === "muse" && /\bMCP startup audit failed\b/i.test(message);
}

function isMissingClaudeSession(provider: AgentProvider, message: string): boolean {
  return provider === "claude" && reportsMissingClaudeSession(message);
}

function isRefusedClaudeMcpHistory(provider: AgentProvider, message: string): boolean {
  return (
    provider === "claude" &&
    /\bmessages\.\d+\.content\.\d+:\s*unsupported content type '?mcp_tool_(?:use|result)\b/u.test(message)
  );
}

function isMissingOpenCodeSession(provider: AgentProvider, message: string): boolean {
  return provider === "opencode" && /\bInvalid params: session not found: \S/.test(message);
}

function reachedSessionTurnLimit(message: string): boolean {
  return /\bsession_turn_limit_exceeded\b|\bhas reached \d+ model turns\b/iu.test(message);
}

function isClaudeContextOverflow(provider: AgentProvider, message: string): boolean {
  return (
    provider === "claude" && (/^Prompt is too long\b/.test(message) || classifyFailure(message) === "context_too_long")
  );
}

export function isCodexContextOverflow(provider: AgentProvider, message: string, errorInfo: string | null): boolean {
  return (
    provider === "codex" &&
    (errorInfo === "contextWindowExceeded" || /\bran out of room in the model's context window\b/iu.test(message))
  );
}

function isPiContextOverflow(provider: AgentProvider, message: string): boolean {
  return (
    (provider === "pi" || isKeyOnlyProvider(provider)) &&
    (classifyFailure(message) === "context_too_long" || isUnreadRequestBody(message))
  );
}

function isUnreadRequestBody(message: string): boolean {
  return /\bfailed to read request body\b/iu.test(message) && /\b400\b/u.test(message);
}

const SMALL_CONTEXT_WINDOW = 64_000;

interface ModelWindow {
  readonly contextWindow: number | null;
  readonly localServer: boolean;
}

const UNKNOWN_MODEL_WINDOW: ModelWindow = { contextWindow: null, localServer: false };

function mayNotFitWindow({ contextWindow, localServer }: ModelWindow): boolean {
  return contextWindow === null ? localServer : contextWindow < SMALL_CONTEXT_WINDOW;
}

function openCodeCompactionFailure(modelWindow: ModelWindow): string {
  return mayNotFitWindow(modelWindow)
    ? sourceText("error.provider.opencodeContextTooSmall")
    : sourceText("error.provider.opencodeCompactionFailed");
}

export function refusedSessionFailure(
  provider: AgentProvider,
  message: string,
  modelWindow: ModelWindow = UNKNOWN_MODEL_WINDOW,
  imageLimitRepeated = false,
): string | null {
  if (isForeignReasoningError(message))
    return sourceText("error.provider.foreignReasoning", { provider: providerLabel(provider) });
  if (isBlankHistoryText(message))
    return sourceText("error.provider.blankHistoryText", { provider: providerLabel(provider) });
  if (isCodexUnstoredItem(provider, message)) return sourceText("error.provider.codexHistoryItemMissing");
  if (isCodexBareBadRequest(provider, message))
    return sourceText("error.provider.codexRequestRefused", { provider: providerLabel(provider) });
  if (isCodexRefusedAudio(provider, message)) return sourceText("error.provider.codexAudioRefused");
  if (isCodexUnreadableAudio(provider, message)) return sourceText("error.provider.codexAudioUnreadable");
  if (isImageTooSmallDiagnostic(message))
    return sourceText("error.provider.imageTooSmall", { provider: providerLabel(provider) });
  if (isImageTooLargeDiagnostic(message))
    return sourceText("error.provider.imageTooLarge", { provider: providerLabel(provider) });
  if (isImageCountDiagnostic(message))
    return imageLimitRepeated
      ? sourceText("error.provider.imageCountLimitRepeated")
      : sourceText("error.provider.imageCountLimit", { provider: providerLabel(provider) });
  if (isImageUnreadableDiagnostic(message) || isUnsendableOpenCodeMedia(provider, message))
    return sourceText("error.provider.imageUnreadable", { provider: providerLabel(provider) });
  if (isRequestBodyLimitDiagnostic(message))
    return sourceText("error.provider.requestTooLarge", { provider: providerLabel(provider) });
  if (provider === "opencode" && isUnreadableContentDiagnostic(message))
    return sourceText("error.provider.opencodeUnreadableContent");
  if (reachedSessionTurnLimit(message))
    return sourceText("error.provider.sessionTurnLimit", { provider: providerLabel(provider) });
  if (isRejectedOpenCodeRequest(provider, message)) return sourceText("error.provider.opencodeSessionRejected");
  if (isRefusedOpenCodeInput(provider, message)) return sourceText("error.provider.opencodeInputRefused");
  if (isRejectedAntigravityRequest(provider, message)) return sourceText("error.provider.antigravitySessionRejected");
  if (
    isClearedAntigravityHistory(provider, message) ||
    isUnreadableAntigravityHistory(provider, message) ||
    isUnsignedAntigravityThinking(provider, message)
  )
    return sourceText("error.provider.antigravityHistoryUnreadable");
  if (isStuckAcpTurn(provider, message))
    return sourceText("error.provider.acpTurnStuck", { provider: providerLabel(provider) });
  if (isFailedOpenCodeCompaction(provider, message)) return openCodeCompactionFailure(modelWindow);
  if (isMuseMcpStartupFault(provider, message)) return sourceText("error.provider.museMcpStartupFault");
  if (isMissingClaudeSession(provider, message)) return sourceText("error.provider.claudeSessionMissing");
  if (isRefusedClaudeMcpHistory(provider, message)) return sourceText("error.provider.claudeMcpHistoryRefused");
  if (isMissingOpenCodeSession(provider, message)) return sourceText("error.provider.opencodeSessionMissing");
  if (isClaudeContextOverflow(provider, message)) return sourceText("error.provider.claudeContextFull");
  if (isPiContextOverflow(provider, message))
    return sourceText("error.provider.requestTooLarge", { provider: providerLabel(provider) });
  return null;
}

export function isMissingProviderSessionError(error: unknown, provider: AgentProvider): boolean {
  if (error instanceof RequestError) return false;
  if (provider === "claude") return error instanceof MissingClaudeSessionError;
  if (error instanceof MissingPiSessionError) return true;
  if (provider === "codex") return isCodexMissingThreadError(error);
  if (
    (provider !== "grok" &&
      provider !== "opencode" &&
      provider !== "antigravity" &&
      provider !== "cursor" &&
      provider !== "cline" &&
      provider !== "kimi" &&
      provider !== "devin" &&
      provider !== "copilot" &&
      provider !== "mistral" &&
      provider !== "hermes" &&
      provider !== "acp") ||
    !(error instanceof Error)
  ) {
    return false;
  }
  return (
    /\bunknown grok session\b/i.test(error.message) ||
    /\bsession\b.*\b(?:not found|does not exist|unknown)\b/i.test(error.message) ||
    /\b(?:not found|unknown)\b.*\bsession\b/i.test(error.message)
  );
}

export function isRequestTimeout(error: unknown, method: string): error is RequestTimeoutError {
  return error instanceof RequestTimeoutError && error.method === method;
}

export function isDynamicToolCall(value: unknown): value is DynamicToolCallParams {
  return (
    isRecord(value) &&
    isString(value.threadId) &&
    isString(value.turnId) &&
    isString(value.callId) &&
    (isString(value.namespace) || value.namespace === null) &&
    isString(value.tool) &&
    "arguments" in value
  );
}

export function toThreadItem(value: DynamicRecord): ThreadItem | null {
  const type = getString(value, "type");
  if (type === "reasoning") {
    const id = getString(value, "id");
    return {
      type: "agentMessage",
      ...(id === null ? {} : { id }),
      phase: "commentary",
      text: reasoningText(value),
    };
  }
  return type ? { ...value, type } : null;
}

type ToolUsageKind =
  | "command"
  | "file_change"
  | "file_read"
  | "web_search"
  | "web_fetch"
  | "mcp"
  | "image_generation"
  | "video_generation"
  | "subagent"
  | "other";

export interface ToolUsage {
  kind: ToolUsageKind;
  server?: string;
  tool?: string;
  failed: boolean;
}

export interface ToolUsageSignal extends ToolUsage {
  agentId: string;
  turnId: string;
}

const CODEX_ITEM_KINDS = new Map<string, ToolUsageKind>([
  ["commandExecution", "command"],
  ["fileChange", "file_change"],
  ["imageView", "file_read"],
  ["webSearch", "web_search"],
  ["imageGeneration", "image_generation"],
  ["image_generation_call", "image_generation"],
  ["videoGeneration", "video_generation"],
  ["collabAgentToolCall", "subagent"],
]);

const CLAUDE_TOOL_KINDS = new Map<string, ToolUsageKind>([
  ["Bash", "command"],
  ["BashOutput", "command"],
  ["KillShell", "command"],
  ["Read", "file_read"],
  ["Glob", "file_read"],
  ["Grep", "file_read"],
  ["LS", "file_read"],
  ["NotebookRead", "file_read"],
  ["Edit", "file_change"],
  ["MultiEdit", "file_change"],
  ["Write", "file_change"],
  ["NotebookEdit", "file_change"],
  ["WebSearch", "web_search"],
  ["WebFetch", "web_fetch"],
  ["Task", "subagent"],
  ["Agent", "subagent"],
]);

const ACP_TOOL_KINDS = new Map<string, ToolUsageKind>([
  ["execute", "command"],
  ["read", "file_read"],
  ["search", "file_read"],
  ["edit", "file_change"],
  ["delete", "file_change"],
  ["move", "file_change"],
  ["fetch", "web_fetch"],
]);

export function toolUsage(item: ThreadItem): ToolUsage | null {
  const status = getString(item, "status");
  const failed = status === "failed" || status === "declined";
  const bridged = bridgedTool(item);
  if (bridged) return { kind: "mcp", server: bridged.namespace, tool: bridged.tool, failed };
  const codexKind = CODEX_ITEM_KINDS.get(item.type);
  if (codexKind) return { kind: codexKind, failed };
  if (item.type === "mcpToolCall") {
    const server = getString(item, "server");
    const tool = getString(item, "tool");
    return { kind: "mcp", ...(server ? { server } : {}), ...(tool ? { tool } : {}), failed };
  }
  if (item.type === "dynamicToolCall") {
    const namespace = getString(item, "namespace");
    const tool = getString(item, "tool");
    if (!namespace && (tool === "bash" || tool === "powershell")) return { kind: "command", failed };
    return namespace
      ? { kind: "mcp", server: namespace, ...(tool ? { tool } : {}), failed }
      : { kind: "other", failed };
  }
  if (item.type !== "toolCall") return null;
  const acpKind = getString(item, "toolKind");
  if (acpKind !== null) return { kind: ACP_TOOL_KINDS.get(acpKind) ?? "other", failed };
  const name = getString(item, "name") ?? "";
  const claudeKind = CLAUDE_TOOL_KINDS.get(name);
  if (claudeKind) return { kind: claudeKind, failed };
  const mcp = /^mcp__(.+?)__(.+)$/u.exec(name);
  if (!mcp?.[1] || !mcp[2]) return { kind: "other", failed };
  if (mcp[2].includes("__")) return { kind: "mcp", failed };
  return { kind: "mcp", server: mcp[1], tool: mcp[2], failed };
}

const ACP_MCP_TITLE = /^Run mcp_(.+?)\??$/u;

function acpBridgedTool(item: ThreadItem) {
  if (item.type !== "toolCall" || getString(item, "toolKind") === null) return undefined;
  const args = getRecord(item, "arguments");
  const server = getString(args, "ServerName");
  const tool = getString(args, "ToolName");
  const title = ACP_MCP_TITLE.exec(getString(item, "name") ?? "")?.[1];
  const named = server && tool ? `${server}_${tool}` : title;
  if (!named) return undefined;
  if (named === "openbot_tool_call") {
    const input = server && tool ? getRecord(args, "Arguments") : args;
    const called = getString(input, "name") ?? getString(input, "tool");
    return called ? BUILTIN_TOOL_CATALOG.find((entry) => entry.name === qualifiedToolName(called)) : undefined;
  }
  return server && tool
    ? BUILTIN_TOOL_CATALOG.find((entry) => entry.namespace === server && entry.tool === tool)
    : BUILTIN_TOOL_CATALOG.find((entry) => `${entry.namespace}_${entry.tool}` === named);
}

function bridgedTool(item: ThreadItem) {
  const name = bridgedToolName(item);
  return name ? BUILTIN_TOOL_CATALOG.find((entry) => entry.name === name) : acpBridgedTool(item);
}

function isAcpMcpCall(item: ThreadItem): boolean {
  return (
    getString(getRecord(item, "arguments"), "ServerName") !== null || ACP_MCP_TITLE.test(getString(item, "name") ?? "")
  );
}

function acpProviderToolKind(item: ThreadItem): ToolUsageKind | null {
  if (item.type !== "toolCall" || bridgedTool(item) || isAcpMcpCall(item)) return null;
  return ACP_TOOL_KINDS.get(getString(item, "toolKind") ?? "") ?? null;
}

const TOOL_RESULT_PROGRESS = sourceText("status.agent.toolResultReviewing");

export function openBotTool(item: ThreadItem): string | null {
  const bridged = bridgedToolName(item);
  if (bridged) return bridged.startsWith("openbot.") ? bridged.slice("openbot.".length) : null;
  const acp = acpBridgedTool(item);
  if (acp) return acp.namespace === "openbot" ? acp.tool : null;
  if (item.type === "toolCall") return /^mcp__openbot__(.+)$/u.exec(getString(item, "name") ?? "")?.[1] ?? null;
  if (item.type === "mcpToolCall" && getString(item, "server") !== "openbot") return null;
  return item.type === "dynamicToolCall" || item.type === "mcpToolCall" ? getString(item, "tool") : null;
}

const TOOL_LOADING_NAMES: ReadonlySet<string> = new Set(["toolsearch", "tool_search", "tool_describe"]);

function isToolLoading(item: ThreadItem, openBot: string | null): boolean {
  const name = (getString(item, "name") ?? getString(item, "tool") ?? "").toLowerCase();
  return TOOL_LOADING_NAMES.has(name) || (openBot !== null && TOOL_LOADING_NAMES.has(openBot));
}

function browserTool(item: ThreadItem): string | null {
  const bridged = bridgedTool(item);
  if (bridged) return bridged.namespace === OPENBOT_BROWSER_NAMESPACE ? bridged.tool : null;
  if (item.type === "toolCall") {
    return /^mcp__openbot_browser__(.+)$/u.exec(getString(item, "name") ?? "")?.[1] ?? null;
  }
  if (item.type !== "dynamicToolCall" || getString(item, "namespace") !== OPENBOT_BROWSER_NAMESPACE) return null;
  return getString(item, "tool");
}

function browserProgressText(tool: string): string {
  switch (tool) {
    case "open":
    case "navigate":
      return sourceText("status.agent.browserOpening");
    case "snapshot":
    case "screenshot":
    case "status":
    case "list_tabs":
    case "wait_for":
      return sourceText("status.agent.browserReading");
    case "click":
      return sourceText("status.agent.browserClicking");
    case "type":
    case "fill_fields":
    case "press":
      return sourceText("status.agent.browserTyping");
    case "request_near_payment":
      return sourceText("status.agent.browserPaying");
    default:
      return sourceText("status.agent.browserActing");
  }
}

function messageRecipients(item: ThreadItem): string[] {
  let value = bridgedToolName(item) ? getRecord(item, "arguments")?.arguments : item.arguments;
  if (isString(value)) {
    try {
      value = JSON.parse(value);
    } catch {
      return [];
    }
  }
  return getArray(value, "recipientAgentIds")
    .filter(isString)
    .filter((id) => id.length > 0 && id.length <= INPUT_LIMITS.identifier)
    .slice(0, INPUT_LIMITS.messageRecipients);
}

export function toolTraceDetail(item: ThreadItem): { command: string | null; recipientAgentIds: string[] | null } {
  const command = getString(item, "command");
  const recipients = openBotTool(item) === "send_message" ? messageRecipients(item) : [];
  return { command, recipientAgentIds: recipients.length > 0 ? recipients : null };
}

export function toolFailed(item: ThreadItem): boolean {
  const status = getString(item, "status");
  const exitCode = item.exitCode;
  return status === "failed" || status === "declined" || (typeof exitCode === "number" && exitCode !== 0);
}

const RESULT_TEXT_KEYS = [
  "error",
  "aggregatedOutput",
  "stderr",
  "message",
  "output",
  "text",
  "content",
  "contentItems",
  "result",
] as const;

function resultParts(value: unknown, depth = 0): string[] {
  if (depth > 4) return [];
  if (isString(value)) {
    const text = value.trim();
    return text ? [text] : [];
  }
  if (Array.isArray(value)) return value.flatMap((entry) => resultParts(entry, depth + 1));
  if (!isRecord(value)) return [];
  for (const key of RESULT_TEXT_KEYS) {
    const parts = resultParts(value[key], depth + 1);
    if (parts.length > 0) return parts;
  }
  return [];
}

function reportedError(part: string): string {
  if (part.length <= CONVERSATION_TRACE_TEXT_LIMIT || !part.startsWith("{")) return part;
  try {
    return getString(JSON.parse(part), "error")?.trim() || part;
  } catch {
    return part;
  }
}

const FAILURE_WINDOW = CONVERSATION_TRACE_TEXT_LIMIT * 16;

function isShellCommand(item: ThreadItem): boolean {
  return toolUsage(item)?.kind === "command";
}

export function toolFailureText(item: ThreadItem, redact: (text: string) => string): string | null {
  if (getString(item, "status") !== "failed") return null;
  const parts = resultParts(item);
  return boundedResultText(item, isShellCommand(item) ? parts : parts.map(reportedError), redact);
}

const TOOL_CALL_KEYS = ["command", "cwd", "arguments", "changes", "query"] as const;

export function toolEvidence(item: ThreadItem): string | null {
  const call = TOOL_CALL_KEYS.flatMap((key) =>
    item[key] === undefined || item[key] === null ? [] : [[key, item[key]]],
  );
  if (call.length === 0) return null;
  return createHash("sha256")
    .update(
      JSON.stringify([
        item.type,
        toolCallName(item),
        call,
        RESULT_TEXT_KEYS.map((key) => item[key] ?? null),
        toolFailed(item),
      ]),
    )
    .digest("base64url");
}

export function toolResultText(
  item: ThreadItem,
  redact: (text: string) => string,
  summary: (text: string) => string | null = () => null,
): string | null {
  if (toolFailed(item)) return null;
  const parts = resultParts(item);
  const summarized = summary(parts.join("\n"));
  return boundedResultText(item, summarized === null ? parts : [summarized], redact);
}

export function toolCallName(item: ThreadItem): string | null {
  const bridged = bridgedToolName(item);
  if (bridged) return bridged;
  const usage = toolUsage(item);
  if (usage?.server && usage.tool) return `${usage.server}.${usage.tool}`;
  return getString(item, "tool") ?? getString(item, "name");
}

function boundedResultText(
  item: ThreadItem,
  parts: readonly string[],
  redact: (text: string) => string,
): string | null {
  const raw = parts.join("\n");
  if (!raw) return null;
  const tail = isShellCommand(item);
  const window = raw.length <= FAILURE_WINDOW ? raw : tail ? raw.slice(-FAILURE_WINDOW) : raw.slice(0, FAILURE_WINDOW);
  const text = redact(window).trim();
  const limit = CONVERSATION_TRACE_TEXT_LIMIT;
  if (text.length <= limit) return text || null;
  return tail
    ? `…${text.slice(1 - limit).replace(/^[\uDC00-\uDFFF]/u, "")}`
    : `${text.slice(0, limit - 1).replace(/[\uD800-\uDBFF]$/u, "")}…`;
}

export function isToolItem(item: ThreadItem): boolean {
  return /(tool.*call|commandexecution|filechange|websearch|computeraction)/u.test(item.type.toLowerCase());
}

export function toolProgressText(item: ThreadItem, completed: boolean): string | null {
  if (!isToolItem(item)) return null;
  if (completed && getString(item, "status") === "failed") {
    return sourceText("status.agent.toolStepFailed");
  }

  const descriptor = [
    item.type,
    getString(item, "name"),
    getString(item, "title"),
    getString(item, "tool"),
    bridgedTool(item)?.name,
  ]
    .filter(isString)
    .join(" ")
    .toLowerCase();
  if (getString(item, "server") === COMPUTER_USE_MCP_SERVER_NAME || descriptor.includes(COMPUTER_USE_MCP_SERVER_NAME)) {
    return sourceText(completed ? "status.computerUse.progressDeciding" : "status.computerUse.progressActing");
  }
  const openBot = openBotTool(item);
  if (openBot === "wait_for_command") return completed ? null : sourceText("status.agent.commandRunningUnnamed");
  if (openBot === "search_memories" || openBot === "list_memories") {
    return completed ? null : sourceText("status.agent.memoriesSearching");
  }
  if (openBot === "history_search" || openBot === "history_read") {
    return completed ? null : sourceText("status.agent.chatsSearching");
  }
  if (openBot === "remember" || openBot === "forget_memory" || openBot === "set_memory_inclusion") {
    return completed ? TOOL_RESULT_PROGRESS : sourceText("status.agent.memoriesUpdating");
  }
  if (openBot === "dashboard" || openBot === "dashboard_page")
    return completed ? TOOL_RESULT_PROGRESS : sourceText("status.agent.dashboardUpdating");
  if (openBot === "set_backdrop") return completed ? TOOL_RESULT_PROGRESS : sourceText("status.agent.backdropSetting");
  if (openBot === "home_screen_widget")
    return completed ? TOOL_RESULT_PROGRESS : sourceText("status.agent.widgetUpdating");
  if (openBot === "read_local_skill") return completed ? TOOL_RESULT_PROGRESS : sourceText("status.agent.skillReading");
  if (openBot === "send_feedback")
    return completed ? TOOL_RESULT_PROGRESS : sourceText("status.agent.feedbackPreparing");
  if (openBot === "withdraw_feedback")
    return completed ? TOOL_RESULT_PROGRESS : sourceText("status.agent.feedbackWithdrawing");
  const skill = getString(item, "name") === "Skill" ? getString(item, "skill") : null;
  if (skill) return completed ? TOOL_RESULT_PROGRESS : sourceText("status.agent.skillUsing", { name: skill });
  if (descriptor.includes("capture_screen")) {
    return sourceText(completed ? "status.agent.screenCaptureReviewing" : "status.agent.screenCaptureProgress");
  }
  const browser = browserTool(item);
  if (browser !== null) {
    return completed ? sourceText("status.agent.browserReviewing") : browserProgressText(browser);
  }
  const description = completed ? null : getString(item, "description")?.trim();
  if (description) return redactText(description);
  const label = completed ? null : stepLabel(item);
  if (label) return label;
  if (isToolLoading(item, openBot)) {
    return completed ? TOOL_RESULT_PROGRESS : sourceText("status.agent.toolStepWorking");
  }
  const acpKind = openBot === null ? acpProviderToolKind(item) : null;
  if (acpKind === "file_read") {
    return completed
      ? sourceText("status.agent.informationReviewing")
      : sourceText("status.agent.informationGathering");
  }
  if (acpKind === "file_change") {
    return completed ? sourceText("status.agent.changesReviewing") : sourceText("status.agent.changesMaking");
  }
  if (acpKind === "web_fetch") {
    return completed ? sourceText("status.agent.sourcesReviewing") : sourceText("status.agent.sourcesSearching");
  }
  if (acpKind === "command") {
    return completed ? TOOL_RESULT_PROGRESS : sourceText("status.agent.commandRunningUnnamed");
  }
  if (/(search|browser|fetch|navigate|open_url|web)/u.test(descriptor)) {
    return completed ? sourceText("status.agent.sourcesReviewing") : sourceText("status.agent.sourcesSearching");
  }
  if (/(read|find|list|get|inspect|snapshot)/u.test(descriptor)) {
    return completed
      ? sourceText("status.agent.informationReviewing")
      : sourceText("status.agent.informationGathering");
  }
  if (/(test|check|lint|build|verify)/u.test(descriptor)) {
    return completed ? sourceText("status.agent.workReviewing") : sourceText("status.agent.workChecking");
  }
  if (/(write|edit|patch|create|update|delete|move|filechange)/u.test(descriptor)) {
    return completed ? sourceText("status.agent.changesReviewing") : sourceText("status.agent.changesMaking");
  }
  if (/(agent|delegate|message|send)/u.test(descriptor)) {
    return completed ? sourceText("status.agent.agentResponseReviewing") : sourceText("status.agent.agentCoordinating");
  }
  if (!completed && isShellCommand(item)) {
    return sourceText("status.agent.commandRunningUnnamed");
  }
  return completed ? TOOL_RESULT_PROGRESS : sourceText("status.agent.toolStepWorking");
}

const TOOL_USAGE_ACTIVITIES: Readonly<Record<ToolUsageKind, AgentStepActivity>> = {
  command: "running",
  file_change: "editing",
  file_read: "reading",
  web_search: "searching",
  web_fetch: "browsing",
  mcp: "working",
  image_generation: "editing",
  video_generation: "editing",
  subagent: "delegating",
  other: "working",
};

const READING_OPENBOT_TOOLS = new Set([
  "search_memories",
  "list_memories",
  "read_local_skill",
  "history_search",
  "history_read",
]);

export function toolActivity(item: ThreadItem, completed: boolean): AgentStepActivity | null {
  if (!isToolItem(item)) return null;
  if (completed) return "reviewing";
  if (browserTool(item) !== null) return "browsing";
  const openBot = openBotTool(item);
  if (openBot === "send_message") return "delegating";
  if (openBot === "web_search") return "searching";
  if (READING_OPENBOT_TOOLS.has(openBot ?? "")) return "reading";
  return TOOL_USAGE_ACTIVITIES[toolUsage(item)?.kind ?? "other"];
}

export function agentProviderAccount(agent: { providerAccountId?: string | undefined }): string | null {
  const accountId = agent.providerAccountId;
  return accountId && accountId !== DEFAULT_PROVIDER_ACCOUNT_ID ? accountId : null;
}

export function providerForAgent(agent: { provider: AgentProvider }): AgentProvider {
  return agent.provider;
}

export function providerLabel(provider: AgentProvider): string {
  return agentProviderName(provider);
}
