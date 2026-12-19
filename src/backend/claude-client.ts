import { execFile, spawn } from "node:child_process";
import { createHash, randomUUID, type UUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { existsSync, readFileSync } from "node:fs";
import { appendFile, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve as resolvePath } from "node:path";
import { StringDecoder } from "node:string_decoder";
import { promisify } from "node:util";
import {
  type CanUseTool,
  createSdkMcpServer,
  type ElicitationResult,
  forkSession,
  type HookCallbackMatcher,
  type ModelInfo,
  type OnElicitation,
  type Options,
  type PermissionMode,
  type PermissionResult,
  query,
  type SDKUserMessage,
  type SdkPluginConfig,
  type SessionMessage,
  type SessionStore,
  type Settings,
  type SpawnedProcess,
  type SpawnOptions,
  tool,
} from "@anthropic-ai/claude-agent-sdk";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { attachmentMimeTypeForName } from "@openbot/contracts/attachment-files";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  type AgentContextCategoryUsage,
  agentProviderName,
  defaultProviderModel,
  isTurnRetryWait,
  type McpServerConfig,
  type TurnRetryWait,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord, isNumber, isOneOf, isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, redactText } from "@openbot/logging";
import { classifyFailure } from "@openbot/telemetry";
import { Deferred, Effect, Exit, Fiber, Option, Schema, Scope, Semaphore } from "effect";
import { z } from "zod";
import { advertisedZodShape } from "./agent/advertised-json-schema";
import { BASH_STEER_NOTE, isTurnContextBlock } from "./agent/developer-instructions";
import { fileChangeTarget } from "./agent/file-change-targets";
import { USER_LANGUAGE_LINE } from "./agent/openbot-personality";
import {
  PLAN_APPROVE,
  PLAN_MODE_OFF,
  PLAN_STOP,
  PLAN_STOPPED,
  PLAN_UNANSWERED,
  planApprovalQuestion,
} from "./agent/plan-approval";
import {
  type ClaudePlanState,
  foldClaudePlanCall,
  foldClaudePlanResult,
  newClaudePlanState,
  PLAN_UPDATED_METHOD,
  type PlanUpdateStep,
  startClaudePlanTurn,
  UNTRACKED_CLAUDE_PLAN,
} from "./agent/plan-updates";
import {
  isBalanceDiagnostic,
  isMcpSignInDiagnostic,
  isPlanLimitDiagnostic,
  isSpentBalanceDiagnostic,
} from "./agent/provider-diagnostics";
import { ROUTINE_NO_UPDATE_TOOL } from "./agent/routine-quiet-runs";
import {
  endSubagentTurn,
  foldClaudeSubagentCall,
  foldClaudeSubagentMessage,
  foldClaudeSubagentResult,
  foldClaudeTaskMessage,
  newSubagentState,
  SUBAGENTS_UPDATED_METHOD,
  type SubagentChange,
  type SubagentState,
  stopSubagents,
  subagentFor,
} from "./agent/subagent-updates";
import { claudeBridgedToolName, DIRECT_BROWSER_TOOL_DEFINITIONS, visibleToolDefinitions } from "./agent/tool-catalog";
import { TurnContext } from "./agent/turn-context";
import { USAGE_LIMIT_METHOD } from "./agent/usage-limit-gate";
import {
  type AgentProvider,
  type AppliedCompaction,
  CLAUDE_CONTEXT_COMPACTION,
  MissingClaudeSessionError,
  ProviderModelLimitedError,
  ProviderStoppedError,
  ProviderTurnActiveError,
  RequestTimeoutError,
  reportsMissingClaudeSession,
} from "./agent-client";
import { OPENBOT_BROWSER_NAMESPACE } from "./browser-tools";
import { CHANNEL_TOOL_DEFINITIONS } from "./channel-tools";
import { claudeContextCategories } from "./claude-context-categories";
import {
  CLAUDE_NO_RESPONSE_TEXT,
  type ClaudeHistoryOptions,
  claudeHistoryFromMessages,
  claudeHistoryReader,
  claudeTaskTurnId,
  claudeTranscriptFile,
  claudeTranscriptParent,
  claudeWakeTurnId,
  isClaudeNoResponsePlaceholder,
} from "./claude-history";
import {
  CLAUDE_COMPACTION_TITLE,
  claudeCompactionCutPoint,
  claudeCopyEntries,
  claudePreparedCompactionTail,
  isUnusedClaudeCompaction,
  parseClaudeTranscript,
} from "./claude-prepared-compaction";
import { readClaudeStoredSignIn } from "./claude-stored-sign-in";
import {
  CLAUDE_WORKSPACE_MANAGED_SETTINGS,
  claudeExcludedWriteMessage,
  claudeHomeSkillPlugin,
  claudeWorkspaceHooks,
  claudeWorkspaceSandbox,
  claudeWorkspaceSkillPlugin,
  claudeWriteInExcluded,
  claudeWriteOutsideRoots,
} from "./claude-workspace-sandbox";
import {
  type ClaudeCliInfo,
  claudeTakesPromptSnapshotFlag,
  cliLaunchPath,
  cliPathEnvironment,
  cliSpawnTarget,
} from "./cli";
import {
  isClaudeCompactionSummary,
  isClaudeInterruptMarker,
  isClaudeLocalCommand,
  isClaudeTaskNotification,
  LOST_BACKGROUND_WORK_TAG,
} from "./conversation-snapshots";
import { runCauseEffect } from "./effect-boundary";
import { encodedAfterProvider, listedModelValue } from "./encoded-model-id";
import { skillFolderNames } from "./home-skills";
import { IdleThreadPool } from "./idle-thread-pool";
import { MCP_STDIO_PROBE_TIMEOUT_MS } from "./mcp-probe";
import {
  agentMcpServers,
  type ClaudeMcpServer,
  claudeMcpServers,
  computerUseParam,
  type McpDropReporter,
  type McpEndpointSource,
  type McpServerSource,
  type McpToolRuntimeSource,
  mcpAgentParam,
  usableMcpServers,
} from "./mcp-provider-shapes";
import { type StdioMcpRelay, startStdioMcpRelay } from "./mcp-stdio-relay";
import { MAX_RUNS, untakenRunId } from "./message-run-ids";
import { PendingServerRequests } from "./pending-server-requests";
import type { ProcessLaunch } from "./process-launch";
import {
  type AccountRateLimitsReadResult,
  type AccountRateLimitWindowResult,
  type AccountReadResult,
  type AppServerNotification,
  type AppServerRequest,
  bindingWindow,
  CLAUDE_API_KEY_ACCOUNT_TYPE,
  CLAUDE_CLI_API_KEY_ACCOUNT_TYPE,
  getArray,
  getRecord,
  getString,
  isRecord,
  type RequestId,
  type ResponseDecoder,
  type RpcError,
  type ThreadItem,
  type ThreadResponse,
  type TurnResponse,
} from "./protocol";
import {
  type ProviderClientOperationError,
  providerCall,
  providerFailure,
  providerResult,
  providerSync,
  requiredString,
  toProviderClientOperationError,
} from "./provider-client-effects";
import type { ReadProviderHistory } from "./provider-history";
import { endProcessGroupOnExit, PROVIDER_PROCESS_GROUP } from "./provider-process-group";

const execFileAsync = promisify(execFile);
const CLAUDE_EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;
const CLAUDE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"] as const;
type ClaudeEffort = (typeof CLAUDE_EFFORTS)[number];
const CLAUDE_NATIVE_SCHEDULING = [
  "CronCreate",
  "CronDelete",
  "CronList",
  "ScheduleWakeup",
  "RemoteTrigger",
  "Skill(schedule)",
  "Skill(loop)",
];
const CLAUDE_DUPLICATE_TOOLS = ["ListAgents", "Workflow", "Skill(workflow-authoring)"];
export const CLAUDE_HOST_TOOLS = [
  "ReportFindings",
  "DesignSync",
  "PushNotification",
  "Agent(statusline-setup)",
  "Agent(claude-code-guide)",
  "Agent(claude)",
];

export const CLAUDE_UNFIT_SKILLS = [
  "deep-research",
  "design",
  "design-sync",
  "doctor",
  "fewer-permission-prompts",
  "keybindings-help",
  "loop",
  "plugin-authoring",
  "schedule",
  "send-to-project",
  "update-config",
  "workflow-authoring",
];
const CLAUDE_NAME_ONLY_SKILLS = [
  "batch",
  "claude-api",
  "code-review",
  "dataviz",
  "debug",
  "init",
  "run",
  "run-skill-generator",
  "security-review",
  "simplify",
  "verify",
];
const claudeFlagSettings = Effect.fn("claudeFlagSettings")(function* (
  userSettings: DynamicRecord,
  configDirectory: string,
  cwd: string,
  sources: NonNullable<Options["settingSources"]>,
  processEnvironment: NodeJS.ProcessEnv,
  excludedInstructionFiles: readonly string[],
) {
  const projectFiles = [
    ...(sources.includes("project") ? [join(cwd, ".claude", "settings.json")] : []),
    ...(sources.includes("local") ? [join(cwd, ".claude", "settings.local.json")] : []),
  ];
  const projectSettings = yield* Effect.forEach(projectFiles, readClaudeSettingsFile);
  const ownSettings = [...(sources.includes("user") ? [userSettings] : []), ...projectSettings];
  const envFiles = sources.includes("user") ? [userSettings, ...projectSettings] : [...projectSettings, userSettings];
  const environmentValue = (name: string) =>
    envFiles
      .map((file) => (isDynamicRecord(file.env) ? file.env[name] : undefined))
      .filter(isString)
      .at(-1) ?? processEnvironment[name];
  const firstPartyApi = CLAUDE_OTHER_API_VARIABLES.every((name) => !environmentValue(name));
  const ownSkills = new Set([
    ...(sources.includes("user") ? yield* skillFolderNames(join(configDirectory, "skills")) : []),
    ...(sources.includes("project") ? yield* skillFolderNames(join(cwd, ".claude", "skills")) : []),
  ]);
  const ownOverride = (skill: string) =>
    ownSettings.some((file) => isDynamicRecord(file.skillOverrides) && Object.hasOwn(file.skillOverrides, skill));
  const overrides: Array<[string, "off" | "name-only"]> = [
    ...CLAUDE_UNFIT_SKILLS.map((skill): [string, "off"] => [skill, "off"]),
    ...CLAUDE_NAME_ONLY_SKILLS.map((skill): [string, "name-only"] => [skill, "name-only"]),
  ];
  const ownAttribution = ownSettings.some((file) => "attribution" in file || "includeCoAuthoredBy" in file);
  const memoryExcludes = sources.includes("project")
    ? [
        ...(sources.includes("user") ? [] : claudeHomeMemoryFiles()),
        ...claudeWorkspaceInstructionExcludes(cwd, excludedInstructionFiles),
      ]
    : [];
  const settings: Settings = {
    ...(ownAttribution ? {} : { attribution: { commit: "", pr: "" } }),
    disableRemoteControl: true,
    switchModelsOnFlag: false,
    skillOverrides: Object.fromEntries(overrides.filter(([skill]) => !ownSkills.has(skill) && !ownOverride(skill))),
    ...(firstPartyApi && isClaudeAutoToolSearch(environmentValue("ENABLE_TOOL_SEARCH"))
      ? { env: { ENABLE_TOOL_SEARCH: "true" } }
      : {}),
    ...(memoryExcludes.length > 0 ? { claudeMdExcludes: memoryExcludes } : {}),
  };
  return { settings, firstPartyApi, customApiHost: customClaudeApiHost(environmentValue("ANTHROPIC_BASE_URL")) };
});

function customClaudeApiHost(baseUrl: string | undefined): string | null {
  const host = URL.parse(baseUrl?.trim() ?? "")?.hostname;
  return host && host !== "api.anthropic.com" ? host : null;
}

function claudeHomeMemoryFiles(): string[] {
  const userFolder = join(homedir(), ".claude");
  return [join(userFolder, "CLAUDE.md"), join(userFolder, "rules", "**")];
}

const CLAUDE_EXCLUDE_PATTERN_CHARACTERS = /[*?[\]{}()!]/g;

function claudeWorkspaceInstructionExcludes(cwd: string, fileNames: readonly string[]): string[] {
  return fileNames.map((fileName) => join(cwd, fileName).replace(CLAUDE_EXCLUDE_PATTERN_CHARACTERS, "?"));
}

const CLAUDE_OTHER_API_VARIABLES = [
  "ANTHROPIC_BASE_URL",
  "CLAUDE_CODE_USE_BEDROCK",
  "CLAUDE_CODE_USE_VERTEX",
  "CLAUDE_CODE_USE_FOUNDRY",
  "CLAUDE_CODE_USE_GATEWAY",
  "CLAUDE_CODE_USE_ANTHROPIC_AWS",
  "CLAUDE_CODE_USE_ANTHROPIC_GOOGLE_CLOUD",
  "CLAUDE_CODE_USE_MANTLE",
];

function isClaudeAutoToolSearch(value: string | undefined): boolean {
  if (value === "auto") return true;
  if (!value?.startsWith("auto:")) return false;
  const percent = Number.parseInt(value.slice("auto:".length), 10);
  return Number.isNaN(percent) || (percent > 0 && percent < 100);
}

const TOOL_DESCRIPTION_LIMIT = 120;
const LABELLED_TOOLS: ReadonlySet<string> = new Set(["Bash", "Task", "Agent"]);

const OPENBOT_CLAUDE_CLIENT = {
  CLAUDE_AGENT_SDK_CLIENT_APP: "openbot/0.1.0",
  CLAUDE_CODE_ARTIFACT: "0",
  CLAUDE_CODE_ENTRYPOINT: "openbot",
  CLAUDE_CODE_SILENT_TURN_REMINDER: "0",
  CLAUDE_CODE_TODO_REMINDER_MODE: "off",
};
const CLAUDE_TERMINAL_CHANNEL_TOOLS: readonly string[] = [
  "mcp__openbot__channel_result",
  "mcp__openbot__channel_reply",
];
const CLAUDE_TERMINAL_NO_UPDATE_TOOL = `mcp__openbot__${ROUTINE_NO_UPDATE_TOOL}`;

function claudeTerminalTools(channelTools: boolean): readonly string[] {
  return channelTools
    ? [CLAUDE_TERMINAL_NO_UPDATE_TOOL, ...CLAUDE_TERMINAL_CHANNEL_TOOLS]
    : [CLAUDE_TERMINAL_NO_UPDATE_TOOL];
}

function terminalToolRefusal(namespace: string, name: string, content: CallToolResult["content"]): boolean {
  if (namespace !== "openbot" || !claudeTerminalTools(true).includes(`mcp__openbot__${name}`)) return false;
  const [first] = content;
  if (first?.type !== "text") return false;
  try {
    const value = JSON.parse(first.text);
    if (!isRecord(value)) return false;
    return name === ROUTINE_NO_UPDATE_TOOL ? value.status !== "quiet" : value.accepted === false;
  } catch {
    return false;
  }
}
function withClaudeClientLabels(environment: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return {
    ...environment,
    ...OPENBOT_CLAUDE_CLIENT,
    ...(environment.ANTHROPIC_API_KEY ? { CLAUDE_CODE_ENTRYPOINT: "sdk-ts" } : {}),
  };
}
const CLAUDE_MCP_USER_AGENT = "claude-code-mcp-client";
const CLAUDE_SESSION_TITLE = "OpenBot";

interface ClientEvents {
  notification: [notification: AppServerNotification];
  request: [request: AppServerRequest];
  exit: [error: Error];
  diagnostic: [message: string];
}

interface ThreadConfig {
  cwd: string;
  model?: string | undefined;
  effort?: string | undefined;
  developerInstructions: string;
  additionalDirectories: string[];
  persistSession: boolean;
  shortPromptCache: boolean;
  profileGeneration: boolean;
  outputSchema: DynamicRecord | null;
  computerUse: boolean;
  channelTools: boolean;
  workspaceOnly: boolean;
  excludedFolders: string[];
  writeAreas: string[];
  excludedInstructionFiles: string[];
  agentId: string | null;
}

interface ActiveTurn {
  id: string;
  itemId: string;
  reasoningItemId: string;
  text: string;
  seenText: string;
  publishedText: string;
  lastNarration: { id: string; text: string } | null;
  narrationCount: number;
  thinkingBoundary: boolean;
  continuesCutReply: boolean;
  modelStep: "idle" | "working" | "reply";
  heldSteers: SDKUserMessage[];
  stopHookBlocked: boolean;
  thinking: string;
  thinkingStarted: boolean;
  thinkingBlocks: Map<string, string>;
  thinkingTail: string | null;
  thinkingSnapshotCounts: Map<string, number>;
  thinkingSnapshots: Set<string>;
  assistantMessages: Map<string, string>;
  requestUsage: Map<string, { model: string; usage: unknown }>;
  toolCalls: Map<
    string,
    {
      name: string;
      input: Record<string, string>;
      bash?: "moveOnStart" | "foreground" | "background";
    }
  >;
  usageLimit: { resetsAt: number | null; text: string | null } | null;
  ranTools: boolean;
  authenticationFailed: boolean;
  accessDenied: boolean;
  balanceSpent: boolean;
  billingFailed: boolean;
  modelNotFound: boolean;
  retrying: boolean;
  retryStartedAt: number;
  retryAttempts: number;
  sandboxBlockedWarned: boolean;
  unprompted: boolean;
  prompt: { requestedId: string | null; message: SDKUserMessage; retries: number } | null;
  messageIds: Set<string>;
  untakenSteerIds: Set<string>;
  hostToolCalls: Set<AbortController>;
  promptStarted: boolean;
  lastActivityAt: number;
  stalled: boolean;
  hostCallsStoppedAt: number | null;
  hostRequests: number;
  personRequests: number;
  stopRequested: boolean;
  refusedPrompt: string | null;
  clearedConversation: boolean;
}

interface ClaudeTurnEndUsage {
  contextRequest: number;
  tokens: number;
  growth: number;
  threshold: number | null;
}

interface ClaudePreparedCompaction {
  sourceId: string;
  model: string | undefined;
  effort: string | undefined;
  sourceTokens: number;
  limitTokens: number;
  cut: string | null;
  copyId: string | null;
  copyFile: string | null;
  copiedCut: string | null;
  copyTokens: number;
  copyBytes: number;
  ready: boolean;
  fiber: Fiber.Fiber<boolean, ProviderClientOperationError> | null;
}

const ClaudeTurnDrop = Schema.Struct({ resumeSessionAt: Schema.String, resumeDropsTurn: Schema.String });
type ClaudeTurnDrop = typeof ClaudeTurnDrop.Type;
const decodeTurnDrop = Schema.decodeUnknownOption(Schema.fromJsonString(ClaudeTurnDrop));

interface ThreadRuntime {
  id: string;
  firstPartyApi: boolean;
  customApiHost: string | null;
  usageCounterId: string;
  usageCost: number;
  resumedUsage: boolean;
  contextRequest: number;
  contextBaseline: ClaudeContextBaseline | null;
  liveContext: { messageId: string; usedTokens: number } | null;
  compacting: boolean;
  config: ThreadConfig;
  queryOptions: Options;
  appliedEffort: string | undefined;
  appliedFastMode: boolean | undefined;
  appliedPromptSuggestions: boolean | undefined;
  fastModeDisabledReason: string | null;
  input: AsyncMessageQueue;
  query: ClaudeQuery;
  cancelsQueuedOnStop: boolean;
  activeTurn: ActiveTurn | null;
  consume: Fiber.Fiber<void, ProviderClientOperationError> | null;
  idleRelease: ReturnType<typeof setTimeout> | null;
  idleSince: number;
  plan: ClaudePlanState;
  subagents: SubagentState;
  backgroundTasks: number;
  backgroundRoster: ClaudeBackgroundTask[];
  unreportedTasks: ClaudeBackgroundTask[];
  awaitsResultTurn: boolean;
  taskTurns: Map<string, string | typeof SUBAGENT_OWNED_TASK>;
  endedTaskTurns: (string | null)[];
  endedTaskReports: { origin: string; text: string }[];
  subagentLimit: { resetsAt: number | null; text: string } | null;
  lastOutputAt: number;
  answered: boolean;
  promptIds: Set<string>;
  nextTurnId: string | null;
  unreadSteers: Map<string, { deliveryId: string; turnId: string }>;
  steers: Semaphore.Semaphore;
  streamMessage: { id: string | null; thinkingBlocks: Map<number, string> };
  mcpConfigFile: string | null;
  settingsFile: string | null;
  closeMcpRelays: Effect.Effect<void>;
  stderr: ClaudeStderrTail;
  refusedTurn: { turnId: string; promptUuid: string } | null;
  lastCompletedTurnId: string | null;
  verifyingDrop: boolean;
  mcpRecovery: ClaudeMcpRecovery | null;
}

interface ClaudeMcpRecovery {
  servers: ReadonlySet<string>;
  backoffKeys: ReadonlyMap<string, string>;
  retries: Map<string, { at: number; delay: number }>;
  running: boolean;
  primed: boolean;
}

const CLAUDE_FAST_SERVICE_TIER = "fast";

const AUTH_STATUS_TIMEOUT_MS = 20_000;

const CLAUDE_THREAD_IDLE_RELEASE_MS = 5 * 60_000;

const CLAUDE_IDLE_THREAD_LIMIT = 1;

const CLAUDE_BACKGROUND_QUIET_RELEASE_MS = 30 * 60_000;

const CLAUDE_STOP_CONFIRM_MS = 10_000;

const CLAUDE_STEER_CANCEL_MS = 2_000;

const CLAUDE_MCP_START_WAIT_MS = 30_000;

const CLAUDE_MCP_STATUS_TIMEOUT_MS = 2_000;

const CLAUDE_STEER_BACKGROUND_WAIT_MS = 5_000;

const CLAUDE_MCP_STATUS_POLL_MS = 500;

const CLAUDE_MCP_RECONNECT_TIMEOUT_MS = 10_000;

const CLAUDE_MCP_FIRST_RECONNECT_DELAY_MS = 1_000;

const CLAUDE_MCP_LAST_RECONNECT_DELAY_MS = 4_000;

const CLAUDE_MCP_START_BACKOFF_MS = { first: 30_000, max: 10 * 60_000 } as const;

const CLAUDE_MCP_START_BACKOFF_LIMIT = 200;

const CLAUDE_COMPACT_COMMAND = "/compact";

const CLAUDE_COPY_COMPACTION_TIMEOUT = "20 minutes";

const CLAUDE_COPY_EXIT_WAIT = "10 seconds";

const CLAUDE_CACHE_TTL_MS = { short: 5 * 60_000, long: 60 * 60_000 } as const;

const CLAUDE_TURN_STALL_MS = 15 * 60_000;

const CLAUDE_TOOL_STALL_MS = 60 * 60_000;

const CLAUDE_STALL_CHECK_MS = 60_000;

const CLAUDE_STOPPED_HOST_CALL_GRACE_MS = 2 * 60_000;

const STALLED_HOST_CALL = "stalled-host-call";

const STALLED_HOST_CALL_RESULT: CallToolResult = {
  content: [
    {
      type: "text",
      text: `OpenBot stopped this tool call because it sent no answer for ${CLAUDE_TOOL_STALL_MS / 60_000} minutes. Its action can be incomplete. Check the result before you call the tool again.`,
    },
  ],
  isError: true,
};

const CLAUDE_TURN_DROP_TIMEOUT = "10 seconds";

const CLAUDE_TURN_DROP_YIELDS = 100;

const CLAUDE_MCP_RECOVERY_WAIT = "2 seconds";

const CLAUDE_MCP_RECOVERY_DEADLINE = "30 seconds";

const CLAUDE_MCP_RETRY_MS = { first: 60_000, max: 30 * 60_000 } as const;

const TAKEN_PROMPT_LIMIT = 1_000;

const SKIPPED_PROMPT_RETRIES = MAX_RUNS + 1;

const CLAUDE_STOP_HOOK_FEEDBACK = "Stop hook feedback:\n";

const SUBAGENT_OWNED_TASK = Symbol("subagent-owned task");

interface ClaudeBackgroundTask {
  id: string;
  type: string;
  description: string;
}

interface LostBackgroundWork {
  tasks: ClaudeBackgroundTask[];
  origins: (string | null)[];
}

const LOST_TASK_LABEL_LENGTH = 160;

function claudeBackgroundTask(task: unknown): ClaudeBackgroundTask[] {
  if (!isRecord(task) || !isString(task.task_id)) return [];
  const description = isString(task.description) ? task.description.replaceAll(/\s+/g, " ").trim() : "";
  return [
    {
      id: task.task_id,
      type: isString(task.task_type) ? task.task_type : "",
      description: Array.from(description).slice(0, LOST_TASK_LABEL_LENGTH).join(""),
    },
  ];
}

function lostBackgroundWork(runtime: ThreadRuntime): LostBackgroundWork | null {
  const { config } = runtime;
  if (runtime.activeTurn || !config.persistSession || config.profileGeneration) return null;
  const tasks = [
    ...runtime.backgroundRoster,
    ...runtime.unreportedTasks.filter((task) => !runtime.backgroundRoster.some(({ id }) => id === task.id)),
  ];
  if (tasks.length === 0) return null;
  const origins = [
    ...runtime.endedTaskTurns,
    ...tasks.flatMap((task) => {
      const origin = runtime.taskTurns.get(task.id);
      return isString(origin) ? [origin] : [];
    }),
  ];
  return { tasks, origins };
}

function lostBackgroundTaskLine(task: ClaudeBackgroundTask): string {
  const label = task.description || task.id;
  if (task.type === "local_agent") return `- Subagent "${label}": resume it with SendMessage to '${task.id}'.`;
  if (task.type === "local_bash") return `- Background command "${label}" (task ${task.id}).`;
  return `- Background task "${label}" (task ${task.id}).`;
}

function lostBackgroundWorkNote(tasks: readonly ClaudeBackgroundTask[]): string {
  return [
    `<${LOST_BACKGROUND_WORK_TAG}>`,
    "OpenBot note, not a message from the user. Your Claude Code process exited unexpectedly while this chat was idle. This background work stopped, or it ended but its result did not reach you, and it does not report back on its own:",
    ...tasks.map(lostBackgroundTaskLine),
    "Tell the user in one short line what stopped. Then resume or restart only the work that the user's request still needs, and wait for its result. A step possibly finished before the stop: check its result before you do it again. This note does not approve a risky action.",
    USER_LANGUAGE_LINE,
    `</${LOST_BACKGROUND_WORK_TAG}>`,
  ].join("\n");
}

function endedBackgroundTaskReport(
  subagents: SubagentState,
  message: ClaudeStreamMessage,
  taskId: string,
): string | null {
  if (subagentFor(subagents, message.tool_use_id ?? subagents.aliases.get(taskId))) return null;
  const status = isString(message.status) ? message.status : "ended";
  const summary = isString(message.summary) ? message.summary.trim() : "";
  const output = isString(message.output_file) ? ` Its output is saved in ${message.output_file}.` : "";
  return `Background task ${status}${summary ? `: ${summary}` : "."}${output}`;
}

function startedTaskOrigin(
  taskTurns: ReadonlyMap<string, string | typeof SUBAGENT_OWNED_TASK>,
  message: ClaudeStreamMessage,
  turn: ActiveTurn | null,
): string | typeof SUBAGENT_OWNED_TASK | undefined {
  if (message.owned_by_subagent === true) return SUBAGENT_OWNED_TASK;
  const parentOrigin = isString(message.parent_task_id) ? taskTurns.get(message.parent_task_id) : undefined;
  return parentOrigin ?? turn?.id;
}

interface ClaudeStreamMessage {
  type: string;
  capabilities?: unknown;
  parent_tool_use_id?: string | null;
  event?: unknown;
  message?: unknown;
  uuid?: string;
  session_id?: string;
  subtype?: string;
  result?: string;
  errors?: string[];
  terminal_reason?: string;
  modelUsage?: unknown;
  status?: unknown;
  compact_result?: unknown;
  compact_metadata?: unknown;
  context_usage?: unknown;
  total_cost_usd?: number;
  tool_use_result?: unknown;
  structured_output?: unknown;
  is_error?: boolean;
  api_error_status?: number | null;
  error?: string;
  api_error?: string;
  api_error_params?: unknown;
  rate_limit_info?: unknown;
  tasks?: unknown;
  task_id?: unknown;
  is_backgrounded?: boolean;
  tool_use_id?: unknown;
  summary?: unknown;
  output_file?: unknown;
  parent_task_id?: unknown;
  owned_by_subagent?: unknown;
  run_id?: unknown;
  command_uuid?: unknown;
  state?: unknown;
  user_message_uuid?: string;
  user_message_uuids?: unknown;
  origin?: unknown;
  num_turns?: unknown;
  resume_reason?: string;
  attempt?: unknown;
  max_retries?: unknown;
  retry_delay_ms?: unknown;
  error_status?: unknown;
  no_response?: unknown;
  fast_mode_disabled_reason?: unknown;
  mcp_servers?: unknown;
  refused_user_message_uuid?: unknown;
  trigger?: unknown;
  local_command?: unknown;
  suggestion?: unknown;
}

interface ClaudeQuery extends AsyncIterable<ClaudeStreamMessage> {
  interrupt(options?: { cancelQueued?: boolean }): Promise<unknown>;
  cancelAsyncMessage?(messageUuid: string): Promise<unknown>;
  supportedModels(): Promise<ModelInfo[]>;
  getContextUsage?(options: { detail: "summary" }): Promise<unknown>;
  initializationResult?(): Promise<unknown>;
  mcpServerStatus?(): Promise<unknown>;
  backgroundTasks?(toolUseId?: string): Promise<boolean>;
  reconnectMcpServer?(serverName: string): Promise<void>;
  setModel(model?: string): Promise<void>;
  setPermissionMode(mode: PermissionMode): Promise<void>;
  applyFlagSettings(settings: {
    effortLevel?: ClaudeEffort | null;
    fastMode?: boolean;
    promptSuggestionEnabled?: false | null;
  }): Promise<void>;
  usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET?(options?: { skipBehaviors?: boolean }): Promise<unknown>;
  close(): void;
}

type QueryFactory = (params: Parameters<typeof query>[0]) => ClaudeQuery;
type SessionHistoryReader = (sessionId: string, options?: { dir?: string }) => Promise<SessionMessage[]>;
type ClaudeEffortCapability = { supported: ClaudeEffort[]; defaultEffort: ClaudeEffort } | null;

const queryLogger = createOpenBotLogger("claude-query");
const lastAuthStatuses = new Map<string, DynamicRecord>();

interface McpStartBackoff {
  at: number;
  delay: number;
  retrying: boolean;
}

const mcpStartBackoffs = new Map<string, McpStartBackoff>();

function claudeSettingSources(
  config: Pick<ThreadConfig, "profileGeneration" | "workspaceOnly">,
  userSetup: boolean,
): NonNullable<Options["settingSources"]> {
  if (config.profileGeneration) return [];
  const user: NonNullable<Options["settingSources"]> = userSetup ? ["user"] : [];
  return config.workspaceOnly ? user : [...user, "project", "local"];
}

const readClaudeSettingsFile = Effect.fn("readClaudeSettingsFile")(function* (path: string) {
  const text = yield* Effect.tryPromise(() => readFile(path, "utf8")).pipe(Effect.option);
  if (Option.isNone(text)) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.value);
  } catch {
    queryLogger.warn("OpenBot reads no values from a Claude settings file: the file is not valid JSON.", { path });
    return {};
  }
  const record: DynamicRecord = isDynamicRecord(parsed) ? parsed : {};
  return record;
});

interface ClaudeHomeSetup {
  readonly hooks: DynamicRecord | null;
  readonly plugins: SdkPluginConfig[];
}

function claudeUserPluginPath(record: unknown): string | null {
  if (!isDynamicRecord(record) || !isString(record.installPath)) return null;
  return record.scope === undefined || record.scope === "user" ? record.installPath : null;
}

const readClaudeHomeSetup = Effect.fn("readClaudeHomeSetup")(function* (directory: string) {
  const settings = yield* readClaudeSettingsFile(join(directory, "settings.json"));
  const enabled = isDynamicRecord(settings.enabledPlugins)
    ? Object.entries(settings.enabledPlugins).flatMap(([id, on]) => (on === true ? [id] : []))
    : [];
  const installed =
    enabled.length > 0 ? yield* readClaudeSettingsFile(join(directory, "plugins", "installed_plugins.json")) : {};
  const records = isDynamicRecord(installed.plugins) ? installed.plugins : {};
  const paths = enabled.flatMap((id) => {
    const record = records[id];
    const path = (Array.isArray(record) ? record : [record]).map(claudeUserPluginPath).find(isString);
    return path ? [path] : [];
  });
  const present = yield* Effect.forEach(paths, (path) =>
    Effect.tryPromise(() => stat(path)).pipe(Effect.option, Effect.map(Option.isSome)),
  );
  const setup: ClaudeHomeSetup = {
    hooks:
      settings.disableAllHooks !== true && isDynamicRecord(settings.hooks) && Object.keys(settings.hooks).length > 0
        ? settings.hooks
        : null,
    plugins: paths.filter((_, index) => present[index]).map((path) => ({ type: "local", path })),
  };
  return setup;
});

function withoutReplacedGateway(
  settings: Settings,
  environment: Readonly<Record<string, string>> | undefined,
): Settings {
  if (!environment?.ANTHROPIC_BASE_URL || !settings.env) return settings;
  const replaced = new Set<string>([...CLAUDE_OTHER_API_VARIABLES, "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_API_KEY"]);
  const env = Object.fromEntries(Object.entries(settings.env).filter(([name]) => !replaced.has(name)));
  const { env: _copied, ...rest } = settings;
  return Object.keys(env).length > 0 ? { ...rest, env } : rest;
}

function claudeSignInSettings(parsed: DynamicRecord): Settings {
  const stringSetting = (key: string): string | null => {
    const value = parsed[key];
    return isString(value) ? value : null;
  };
  const apiKeyHelper = stringSetting("apiKeyHelper");
  const proxyAuthHelper = stringSetting("proxyAuthHelper");
  const awsCredentialExport = stringSetting("awsCredentialExport");
  const awsAuthRefresh = stringSetting("awsAuthRefresh");
  const gcpAuthRefresh = stringSetting("gcpAuthRefresh");
  const forceLoginMethod = parsed.forceLoginMethod;
  const forceLoginOrgUUID = parsed.forceLoginOrgUUID;
  const env = isDynamicRecord(parsed.env)
    ? Object.fromEntries(Object.entries(parsed.env).filter((entry): entry is [string, string] => isString(entry[1])))
    : {};
  const settings: Settings = {
    ...(apiKeyHelper ? { apiKeyHelper } : {}),
    ...(proxyAuthHelper ? { proxyAuthHelper } : {}),
    ...(awsCredentialExport ? { awsCredentialExport } : {}),
    ...(awsAuthRefresh ? { awsAuthRefresh } : {}),
    ...(gcpAuthRefresh ? { gcpAuthRefresh } : {}),
    ...(isOneOf(["claudeai", "console", "gateway"] as const, forceLoginMethod) ? { forceLoginMethod } : {}),
    ...(isString(forceLoginOrgUUID) || (Array.isArray(forceLoginOrgUUID) && forceLoginOrgUUID.every(isString))
      ? { forceLoginOrgUUID }
      : {}),
    ...(Object.keys(env).length > 0 ? { env } : {}),
  };
  return settings;
}

const CLAUDE_LISTED_MODELS = new Set<string>();

export class ClaudeAgentClient extends EventEmitter<ClientEvents> {
  readonly contextCompaction = CLAUDE_CONTEXT_COMPACTION;
  readonly compactsOnDemand = true;
  readonly #cacheTtls = new Map<string, number>();
  readonly turnContext = true;
  readonly userInputNote = true;
  readonly imageInput = (): boolean => true;
  readonly structuredOutput = true;
  #queryRestarts = 0;
  readonly provider: AgentProvider = "claude";
  readonly #cli: ClaudeCliInfo;
  readonly #sdkLaunch: ClaudeSdkLaunch;
  readonly #createQuery: QueryFactory;
  readonly #readSessionMessages: SessionHistoryReader | undefined;
  readonly #requestTimeoutMs: number;
  readonly #mcpServers: McpServerSource;
  readonly #reportMcpDrops: McpDropReporter | undefined;
  readonly #mcpToolRuntimes: McpToolRuntimeSource | undefined;
  readonly #mcpEndpoint: McpEndpointSource | undefined;
  readonly #stateDirectory: string | undefined;
  readonly #historyOptions: ClaudeHistoryOptions;
  readonly #turnDrops = new Map<string, ClaudeTurnDrop>();
  readonly #agentEnvironment: ((inherited?: NodeJS.ProcessEnv) => Readonly<Record<string, string>>) | undefined;
  readonly #fallbackApiKey: (() => string | null) | undefined;
  readonly #userSetup: () => boolean;
  readonly #userSetupDirectory: (() => string | null) | undefined;
  readonly #launchProcess: ProcessLaunch | undefined;
  readonly #waitsForPerson: (threadId: string, turnId: string) => boolean;
  readonly #promptSuggestions: () => boolean;
  #onApiKey = false;
  #cliApiKey = false;
  #accountRead = false;
  readonly readHistory: ReadProviderHistory;
  readonly threadOpen = (externalThreadId: string): boolean => this.#threads.has(externalThreadId);
  readonly #threads = new IdleThreadPool<ThreadRuntime, ThreadConfig>({
    scope: () => this.#scope,
    releaseAfterMs: CLAUDE_THREAD_IDLE_RELEASE_MS,
    idleLimit: CLAUDE_IDLE_THREAD_LIMIT,
    canRelease: (runtime) => runtime.config.persistSession && runtime.backgroundTasks === 0,
    snapshot: (runtime) => runtime.config,
    dispose: (runtime) => this.#closeRuntime(runtime),
    reopen: (threadId, config) => this.#reopenThread(threadId, config),
  });
  readonly #takenPrompts = new Map<string, Set<string>>();
  readonly #serverRequests = new PendingServerRequests((request) => this.emit("request", request));
  readonly #modelEffortCapabilities = new Map<string, ClaudeEffortCapability>();
  readonly #modelSdkValues = new Map<string, string>();
  readonly #turnContext = new TurnContext();
  readonly #threadResumes = new Map<string, Deferred.Deferred<void, ProviderClientOperationError>>();
  readonly #lostWork = new Map<string, { runtime: ThreadRuntime; work: LostBackgroundWork }>();
  readonly #missingSessions = new Set<string>();
  readonly #sandboxlessThreads = new Set<string>();
  readonly #turnEndUsage = new Map<string, ClaudeTurnEndUsage>();
  readonly #prepared = new Map<string, ClaudePreparedCompaction>();
  readonly #adoptedCopies = new Set<string>();
  #running = false;
  #scope = Scope.makeUnsafe();

  constructor(
    cli: ClaudeCliInfo,
    createQuery: QueryFactory = query,
    readSessionMessages?: SessionHistoryReader,
    requestTimeoutMs = 30_000,
    mcpServers: McpServerSource = () => [],
    reportMcpDrops?: McpDropReporter,
    mcpToolRuntimes?: McpToolRuntimeSource,
    mcpEndpoint?: McpEndpointSource,
    stateDirectory?: string,
    agentEnvironment?: (inherited?: NodeJS.ProcessEnv) => Readonly<Record<string, string>>,
    historyIndexDirectory?: string,
    fallbackApiKey?: () => string | null,
    userSetup: () => boolean = () => false,
    launchProcess?: ProcessLaunch,
    waitsForPerson: (threadId: string, turnId: string) => boolean = () => false,
    userSetupDirectory?: () => string | null,
    promptSuggestions: () => boolean = () => false,
  ) {
    super();
    this.#cli = cli;
    this.#sdkLaunch = claudeSdkLaunch(cli.executable);
    this.#createQuery = createQuery;
    this.#readSessionMessages = readSessionMessages;
    this.#requestTimeoutMs = requestTimeoutMs;
    this.#mcpServers = mcpServers;
    this.#reportMcpDrops = reportMcpDrops;
    this.#mcpToolRuntimes = mcpToolRuntimes;
    this.#mcpEndpoint = mcpEndpoint;
    this.#stateDirectory = stateDirectory;
    this.#agentEnvironment = agentEnvironment;
    this.#fallbackApiKey = fallbackApiKey;
    this.#userSetup = userSetup;
    this.#userSetupDirectory = userSetupDirectory;
    this.#launchProcess = launchProcess;
    this.#waitsForPerson = waitsForPerson;
    this.#promptSuggestions = promptSuggestions;
    const historyEnvironment = agentEnvironment?.();
    const resolvedHistoryIndexDirectory = historyIndexDirectory ?? stateDirectory;
    const historyOptions: ClaudeHistoryOptions = {
      ...(historyEnvironment?.CLAUDE_CONFIG_DIR === undefined
        ? {}
        : { configDirectory: historyEnvironment.CLAUDE_CONFIG_DIR }),
      ...(historyEnvironment?.CLAUDE_CODE_PROJECT_DIR_NAME === undefined
        ? {}
        : { projectDirectoryName: historyEnvironment.CLAUDE_CODE_PROJECT_DIR_NAME }),
      ...(resolvedHistoryIndexDirectory === undefined ? {} : { indexDirectory: resolvedHistoryIndexDirectory }),
    };
    this.readHistory = readSessionMessages
      ? claudeHistoryFromMessages(readSessionMessages)
      : claudeHistoryReader(historyOptions);
    this.#historyOptions = historyOptions;
  }

  get running(): boolean {
    return this.#running;
  }

  #contextAfterCompaction(threadId: string): HookCallbackMatcher {
    return {
      matcher: "compact",
      hooks: [
        async (input) => {
          if (input.hook_event_name !== "SessionStart" || input.source !== "compact" || input.agent_id) return {};
          const additionalContext = this.#turnContext.restoreAfterCompaction(threadId);
          return { hookSpecificOutput: { hookEventName: "SessionStart", additionalContext } };
        },
      ],
    };
  }

  #queryHooks(config: ThreadConfig, threadId: string): Pick<Options, "hooks"> {
    const hooks: NonNullable<Options["hooks"]> = {
      ...(config.workspaceOnly
        ? claudeWorkspaceHooks(
            config.cwd,
            config.additionalDirectories,
            config.excludedFolders,
            () => config.writeAreas,
          )
        : {}),
      ...(config.profileGeneration ? {} : { SessionStart: [this.#contextAfterCompaction(threadId)] }),
    };
    return Object.keys(hooks).length > 0 ? { hooks } : {};
  }

  #claudeProcessSpawner(stderr: ClaudeStderrTail): Pick<ClaudeSdkLaunch, "spawnClaudeCodeProcess"> {
    if (this.#sdkLaunch.spawnClaudeCodeProcess) return {};
    if (PROVIDER_PROCESS_GROUP)
      return { spawnClaudeCodeProcess: (options: SpawnOptions) => spawnClaudeProcessGroup(options, stderr) };
    const launchProcess = this.#launchProcess;
    if (!launchProcess) return {};
    return {
      spawnClaudeCodeProcess: (options: SpawnOptions) => spawnClaudeThroughLauncher(options, stderr, launchProcess),
    };
  }

  #probeProcessSpawner(): Pick<ClaudeSdkLaunch, "spawnClaudeCodeProcess"> {
    const launchProcess = this.#launchProcess;
    if (this.#sdkLaunch.spawnClaudeCodeProcess || !launchProcess) return {};
    return {
      spawnClaudeCodeProcess: (options: SpawnOptions) =>
        spawnClaudeThroughLauncher(options, new ClaudeStderrTail(), launchProcess),
    };
  }

  start(): void {
    if (this.#running) return;
    if (this.#scope.state._tag === "Closed") this.#scope = Scope.makeUnsafe();
    this.#running = true;
  }

  readonly stop = Effect.fn("ClaudeAgentClient.stop")(function* (
    this: ClaudeAgentClient,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    this.#running = false;
    this.#lostWork.clear();
    this.#sandboxlessThreads.clear();
    const prepared = [...this.#prepared.values()];
    this.#prepared.clear();
    const runtimes = this.#threads.clear();
    for (const runtime of runtimes) {
      runtime.input.close();
      runtime.query.close();
    }
    yield* Effect.forEach(
      runtimes,
      (runtime) =>
        Effect.all([
          removeClaudeQueryFile(runtime.mcpConfigFile),
          removeClaudeQueryFile(runtime.settingsFile),
          runtime.closeMcpRelays,
        ]),
      { concurrency: "unbounded", discard: true },
    );
    yield* Effect.forEach(
      runtimes,
      (runtime) => (runtime.consume ? Fiber.join(runtime.consume).pipe(Effect.ignore) : Effect.void),
      { concurrency: "unbounded", discard: true },
    );
    yield* Scope.close(this.#scope, Exit.void);
    yield* Effect.forEach(prepared, (preparation) => this.#deleteCopy(preparation), { discard: true });
    this.#serverRequests.rejectAll("Claude session stopped.");
  });

  releaseIdleThreads(): Effect.Effect<void, ProviderClientOperationError> {
    return this.#threads.releaseIdle();
  }

  readonly releaseQuietBackgroundThreads = Effect.fn("ClaudeAgentClient.releaseQuietBackgroundThreads")(function* (
    this: ClaudeAgentClient,
    quietForMs = CLAUDE_BACKGROUND_QUIET_RELEASE_MS,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    const now = Date.now();
    const closed = yield* this.#threads.releaseWhere(
      (runtime) =>
        runtime.config.persistSession && runtime.backgroundTasks > 0 && now - runtime.lastOutputAt >= quietForMs,
    );
    for (const runtime of closed)
      queryLogger.warn("Closed a Claude thread with quiet background work, because memory is low.", {
        threadId: runtime.id,
        backgroundTasks: runtime.backgroundTasks,
        quietForMinutes: Math.floor((now - runtime.lastOutputAt) / 60_000),
      });
  });

  canReleaseProcess(): boolean {
    return !this.runsBackgroundWork();
  }

  runsBackgroundWork(): boolean {
    return [...this.#threads.ids()].some((id) => Boolean(this.#threads.get(id)?.backgroundTasks));
  }

  holdsBackgroundWork(threadId: string): Effect.Effect<boolean, ProviderClientOperationError> {
    return Effect.sync(() => {
      const thread = this.#threads.get(threadId);
      return thread !== undefined && (thread.backgroundTasks > 0 || thread.awaitsResultTurn);
    });
  }

  readonly #reportFailedMcpServers = Effect.fnUntraced(function* (
    this: ClaudeAgentClient,
    runtime: ThreadRuntime,
    message: ClaudeStreamMessage,
  ) {
    const failed = failedClaudeMcpServers(message.mcp_servers);
    if (failed.length === 0) return;
    const query = runtime.query;
    yield* Effect.forkIn(
      providerCall(() => query.mcpServerStatus?.() ?? null).pipe(
        Effect.timeout(CLAUDE_MCP_STATUS_TIMEOUT_MS),
        Effect.orElseSucceed(() => null),
        Effect.flatMap((rows) =>
          Effect.sync(() => {
            for (const name of failed) {
              const row = Array.isArray(rows) ? rows.find((item) => getString(item, "name") === name) : undefined;
              this.emit("notification", {
                method: "mcpServer/startupStatus/updated",
                params: { name, status: "failed", error: getString(row, "error") ?? "" },
              });
            }
          }),
        ),
      ),
      this.#scope,
    );
  });

  #emitBackgroundWork(runtime: ThreadRuntime, closed = false): void {
    this.emit("notification", {
      method: "openbot/background-work",
      params: {
        threadId: runtime.id,
        running: runtime.backgroundTasks > 0,
        ...(closed ? { closed } : {}),
        ...(closed && this.#claimsLostWork(runtime) ? { lost: true } : {}),
      },
    });
  }

  #claimsLostWork(runtime: ThreadRuntime): boolean {
    const lost = this.#lostWork.get(runtime.id);
    if (lost && lost.runtime !== runtime) this.#lostWork.delete(runtime.id);
    return lost?.runtime === runtime;
  }

  wakesAfterBackgroundWork(threadId: string): Effect.Effect<boolean, ProviderClientOperationError> {
    return this.holdsBackgroundWork(threadId);
  }

  readonly wakeAfterLostWork = Effect.fn("ClaudeAgentClient.wakeAfterLostWork")(function* (
    this: ClaudeAgentClient,
    threadId: string,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    const lost = this.#lostWork.get(threadId);
    this.#lostWork.delete(threadId);
    if (!lost || !this.#running || !this.#threads.isReleased(threadId)) return;
    yield* this.#threads
      .startTurn(threadId, () => this.#openLostWorkTurn(threadId, lost.work))
      .pipe(toProviderClientOperationError);
  });

  readonly #openLostWorkTurn = Effect.fn("ClaudeAgentClient.openLostWorkTurn")(function* (
    this: ClaudeAgentClient,
    threadId: string,
    lost: LostBackgroundWork,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    yield* this.#threads.wake(threadId).pipe(toProviderClientOperationError);
    const runtime = this.#threads.get(threadId);
    if (!runtime || runtime.activeTurn) return;
    runtime.endedTaskTurns = [...runtime.endedTaskTurns, ...lost.origins];
    const turnId = randomUUID();
    const turn = this.#beginTurn(runtime, turnId, true);
    takePrompt(runtime, turnId);
    const message: SDKUserMessage = {
      type: "user",
      message: { role: "user", content: lostBackgroundWorkNote(lost.tasks) },
      parent_tool_use_id: null,
      uuid: turnId,
      session_id: threadId,
    };
    turn.prompt = { requestedId: null, message, retries: 0 };
    turn.messageIds.add(turnId);
    runtime.input.push(message);
    yield* this.#forgetTurnDrop(threadId);
  });

  readonly releaseThread = Effect.fn("ClaudeAgentClient.releaseThread")(function* (
    this: ClaudeAgentClient,
    threadId: string,
    resumes = false,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    this.#threads.forget(threadId);
    this.#lostWork.delete(threadId);
    this.#sandboxlessThreads.delete(threadId);
    if (!resumes) {
      this.#turnContext.forget(threadId);
      this.#takenPrompts.delete(threadId);
      this.#turnEndUsage.delete(threadId);
    }
    const runtime = this.#threads.get(threadId);
    if (!runtime) return;
    yield* this.#threads.close(runtime).pipe(toProviderClientOperationError);
  });

  readonly #closeRuntime = Effect.fn("ClaudeAgentClient.closeRuntime")(function* (
    this: ClaudeAgentClient,
    runtime: ThreadRuntime,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    const turn = runtime.activeTurn;
    runtime.input.close();
    runtime.query.close();
    yield* removeClaudeQueryFile(runtime.mcpConfigFile);
    yield* removeClaudeQueryFile(runtime.settingsFile);
    yield* runtime.closeMcpRelays;
    for (const change of stopSubagents(runtime.subagents, new Date().toISOString()))
      this.#emitSubagents(runtime, change);
    if (runtime.backgroundTasks > 0 || runtime.awaitsResultTurn) {
      runtime.backgroundTasks = 0;
      runtime.awaitsResultTurn = false;
      this.#emitBackgroundWork(runtime, true);
    }
    if (runtime.consume) yield* Fiber.await(runtime.consume);
    if (turn && runtime.activeTurn === turn) {
      for (const [toolCallId, { name }] of turn.toolCalls) this.#emitToolCall(runtime, toolCallId, name, true);
      turn.toolCalls.clear();
      if (turn.stalled)
        yield* this.#completeTurn(
          runtime,
          "failed",
          sourceText("error.agent.turnStalled", { provider: agentProviderName("claude") }),
          true,
        );
      else yield* this.#completeTurn(runtime, "interrupted", null, true);
    }
    this.#requeueUnreadSteers(runtime, turn?.stopRequested === true);
  });

  #unreadSteersOf(runtime: ThreadRuntime, turn: ActiveTurn, processEnds: boolean): { unreadSteers?: string[] } {
    if (!processEnds || turn.stopRequested) return {};
    const unreadSteers: string[] = [];
    for (const [messageId, steer] of runtime.unreadSteers)
      if (steer.turnId === turn.id) {
        unreadSteers.push(steer.deliveryId);
        runtime.unreadSteers.delete(messageId);
      }
    return unreadSteers.length > 0 ? { unreadSteers } : {};
  }

  #requeueUnreadSteers(runtime: ThreadRuntime, stopped: boolean): void {
    const unread = [...runtime.unreadSteers.values()];
    runtime.unreadSteers.clear();
    if (stopped) return;
    for (const turnId of new Set(unread.map((steer) => steer.turnId)))
      this.emit("notification", {
        method: "openbot/unread-steers",
        params: {
          threadId: runtime.id,
          turnId,
          unreadSteers: unread.filter((steer) => steer.turnId === turnId).map((steer) => steer.deliveryId),
        },
      });
  }

  readonly #watchStall = Effect.fn("ClaudeAgentClient.watchStall")(function* (
    this: ClaudeAgentClient,
    runtime: ThreadRuntime,
  ) {
    while (this.#threads.get(runtime.id) === runtime) {
      const before = Date.now();
      yield* Effect.sleep(CLAUDE_STALL_CHECK_MS);
      const turn = runtime.activeTurn;
      if (!turn) continue;
      const asleep = Date.now() - before - CLAUDE_STALL_CHECK_MS;
      if (asleep > CLAUDE_STALL_CHECK_MS) turn.lastActivityAt = Math.min(Date.now(), turn.lastActivityAt + asleep);
      if (turn.personRequests > 0 || this.#waitsForPerson(runtime.id, turn.id)) {
        turn.lastActivityAt = Date.now();
        continue;
      }
      const silentFor = Date.now() - turn.lastActivityAt;
      const limit = turn.toolCalls.size > 0 || runtime.compacting ? CLAUDE_TOOL_STALL_MS : CLAUDE_TURN_STALL_MS;
      if (turn.stopRequested || this.#threads.get(runtime.id) !== runtime) continue;
      if (turn.hostCallsStoppedAt === null) {
        if (silentFor < limit) continue;
        if (turn.hostToolCalls.size > 0) {
          queryLogger.warn("Stopped OpenBot tool calls that sent nothing past the stall limit.", {
            threadId: runtime.id,
            silentForMinutes: Math.floor(silentFor / 60_000),
            openHostRequests: turn.hostRequests,
          });
          turn.hostCallsStoppedAt = Date.now();
          for (const hostToolCall of turn.hostToolCalls) hostToolCall.abort(STALLED_HOST_CALL);
          turn.hostToolCalls.clear();
          continue;
        }
      } else if (Date.now() - turn.hostCallsStoppedAt < CLAUDE_STOPPED_HOST_CALL_GRACE_MS) continue;
      queryLogger.warn("Closed a Claude query that sent nothing past the stall limit.", {
        threadId: runtime.id,
        silentForMinutes: Math.floor(silentFor / 60_000),
        openToolCalls: turn.toolCalls.size,
        openHostRequests: turn.hostRequests,
        stoppedHostCalls: turn.hostCallsStoppedAt !== null,
      });
      turn.stalled = true;
      for (const hostToolCall of turn.hostToolCalls) hostToolCall.abort();
      turn.hostToolCalls.clear();
      yield* (runtime.config.persistSession ? this.#threads.releaseNow(runtime) : this.#threads.close(runtime)).pipe(
        Effect.ignore,
      );
      return;
    }
  });

  #awaitHost<A, E, R>(threadId: string, request: Effect.Effect<A, E, R>): Effect.Effect<A, E, R> {
    return Effect.acquireUseRelease(
      Effect.sync(() => {
        const turn = this.#threads.get(threadId)?.activeTurn ?? null;
        if (turn) turn.hostRequests += 1;
        return turn;
      }),
      () => request,
      (turn) =>
        Effect.sync(() => {
          if (!turn) return;
          turn.hostRequests -= 1;
          turn.lastActivityAt = Date.now();
        }),
    );
  }

  #awaitPerson<A, E, R>(threadId: string, request: Effect.Effect<A, E, R>): Effect.Effect<A, E, R> {
    return Effect.acquireUseRelease(
      Effect.sync(() => {
        const turn = this.#threads.get(threadId)?.activeTurn ?? null;
        if (turn) turn.personRequests += 1;
        return turn;
      }),
      () => this.#awaitHost(threadId, request),
      (turn) =>
        Effect.sync(() => {
          if (turn) turn.personRequests -= 1;
        }),
    );
  }

  #cancelQueuedSteers(runtime: ThreadRuntime, turn: ActiveTurn): Effect.Effect<void> {
    const query = runtime.query;
    const steerIds = [...runtime.unreadSteers].flatMap(([messageId, steer]) =>
      steer.turnId === turn.id ? [messageId] : [],
    );
    if (!query.cancelAsyncMessage || steerIds.length === 0) return Effect.void;
    return Effect.forEach(
      steerIds,
      (messageId) =>
        providerCall(() => query.cancelAsyncMessage?.(messageId) ?? Promise.resolve(false)).pipe(
          Effect.timeoutOption(CLAUDE_STEER_CANCEL_MS),
          Effect.ignore,
        ),
      { concurrency: "unbounded", discard: true },
    );
  }

  readonly #closeIfStopIgnored = Effect.fn("ClaudeAgentClient.closeIfStopIgnored")(function* (
    this: ClaudeAgentClient,
    runtime: ThreadRuntime,
    turn: ActiveTurn,
  ) {
    yield* Effect.forkIn(
      Effect.sleep(CLAUDE_STOP_CONFIRM_MS).pipe(
        Effect.andThen(
          Effect.suspend(() => {
            if (runtime.activeTurn !== turn || this.#threads.get(runtime.id) !== runtime) return Effect.void;
            queryLogger.warn("Closed a Claude query that did not end its turn after a stop.", {
              threadId: runtime.id,
              waitedMs: CLAUDE_STOP_CONFIRM_MS,
            });
            return runtime.config.persistSession ? this.#threads.releaseNow(runtime) : this.#threads.close(runtime);
          }),
        ),
        Effect.ignore,
      ),
      this.#scope,
    );
  });

  readonly request = Effect.fn("ClaudeAgentClient.request")(function* <T>(
    this: ClaudeAgentClient,
    method: string,
    params: unknown,
    decoder: ResponseDecoder<T>,
    timeoutMs?: number,
  ): Effect.fn.Return<T, ProviderClientOperationError> {
    if (!this.#running) return yield* providerFailure(new Error("Claude Agent SDK is not running."));

    switch (method) {
      case "initialize":
        return yield* providerSync(() => decoder({}));
      case "account/read": {
        const response = yield* this.#readAccountEffect(timeoutMs);
        return yield* providerSync(() => decoder(response));
      }
      case "account/rateLimits/read": {
        const response = yield* this.#readUsageEffect(getString(params, "model"), timeoutMs ?? this.#requestTimeoutMs);
        return yield* providerSync(() => decoder(response));
      }
      case "model/list": {
        const response = { data: yield* this.#listModelsEffect(timeoutMs) };
        return yield* providerSync(() => decoder(response));
      }
      case "plugin/list":
        return yield* providerSync(() => decoder({ marketplaces: [] }));
      case "thread/start": {
        const threadId = randomUUID();
        yield* this.#startThread(threadId, readThreadConfig(params), false);
        this.#turnContext.set(threadId, params, false);
        return yield* providerSync(() => decoder({ thread: { id: threadId } }));
      }
      case "thread/resume": {
        const threadId = yield* providerSync(() => requiredString(params, "threadId"));
        if (!isUuid(threadId) || this.#missingSessions.has(threadId))
          return yield* providerFailure(new MissingClaudeSessionError(threadId));
        const config = readThreadConfig(params);
        this.#turnContext.set(threadId, params, true);
        if (this.#adoptedCopies.delete(threadId)) this.#turnContext.noteCompaction(threadId);
        const previous = this.#threadResumes.get(threadId);
        const completion = Deferred.makeUnsafe<void, ProviderClientOperationError>();
        this.#threadResumes.set(threadId, completion);
        yield* Effect.gen({ self: this }, function* () {
          if (previous) yield* Deferred.await(previous).pipe(Effect.ignore);
          const exit = yield* Effect.exit(this.#resumeThread(threadId, config));
          yield* Deferred.done(completion, exit);
          if (this.#threadResumes.get(threadId) === completion) this.#threadResumes.delete(threadId);
          yield* exit;
        }).pipe(Effect.uninterruptible);
        return yield* providerSync(() => decoder({ thread: { id: threadId } }));
      }
      case "thread/read": {
        const response = yield* this.#readThreadEffect(requiredString(params, "threadId"));
        return yield* providerSync(() => decoder(response));
      }
      case "turn/start": {
        const response = yield* this.#startTurnEffect(params);
        return yield* providerSync(() => decoder(response));
      }
      case "turn/steer": {
        const response = yield* this.#steerTurnEffect(params);
        return yield* providerSync(() => decoder(response));
      }
      case "turn/interrupt": {
        const threadId = yield* providerSync(() => requiredString(params, "threadId"));
        const turnId = getString(params, "turnId");
        const notRunning = turnId === null ? {} : { turnActive: false };
        if (this.#threads.isReleased(threadId)) return yield* providerSync(() => decoder(notRunning));
        const runtime = yield* providerSync(() => this.#requireThread(threadId));
        const turn = runtime.activeTurn;
        const stopped = turn && turn.id === turnId ? turn : null;
        const dropsQueued = stopped !== null && isRecord(params) && params.cancelQueued === true;
        if (stopped) {
          stopped.stopRequested = true;
          yield* this.#closeIfStopIgnored(runtime, stopped);
          if (dropsQueued && !(runtime.cancelsQueuedOnStop && stopped.promptStarted))
            yield* this.#cancelQueuedSteers(runtime, stopped);
        }
        const cancelQueued = dropsQueued && runtime.cancelsQueuedOnStop && stopped?.promptStarted === true;
        const stoppedTurnEnded = () =>
          stopped !== null && (this.#threads.get(runtime.id) !== runtime || runtime.activeTurn !== stopped);
        yield* providerCall(() => {
          if (stoppedTurnEnded()) return;
          return runtime.query.interrupt(cancelQueued ? { cancelQueued } : undefined);
        }).pipe(
          Effect.catch((failure) =>
            stoppedTurnEnded() || (!stopped && turnId !== null) ? Effect.void : Effect.fail(failure),
          ),
        );
        return yield* providerSync(() => decoder(stopped ? {} : notRunning));
      }
      case "thread/revert": {
        const threadId = yield* providerSync(() => requiredString(params, "threadId"));
        const turnId = yield* providerSync(() => requiredString(params, "beforeTurnId"));
        yield* this.#dropRefusedTurn(threadId, turnId);
        return yield* providerSync(() => decoder({}));
      }
      case "thread/compact/start": {
        const threadId = yield* providerSync(() => requiredString(params, "threadId"));
        yield* this.#threads
          .startTurn(threadId, () => this.#openCompaction(threadId))
          .pipe(toProviderClientOperationError);
        return yield* providerSync(() => decoder({}));
      }
      default:
        return yield* providerFailure(new Error(`Claude adapter does not implement ${method}.`));
    }
  });

  promptCacheTtlMs(externalThreadId: string): number | null {
    return this.#cacheTtls.get(externalThreadId) ?? null;
  }

  notify(): void {}

  respond(id: RequestId, result: unknown): void {
    this.#serverRequests.resolve(id, result);
  }

  respondError(id: RequestId, error: RpcError): void {
    this.#serverRequests.reject(id, error);
  }

  #configDirectory(): string {
    return this.#agentEnvironment?.().CLAUDE_CONFIG_DIR ?? process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude");
  }

  readonly #homeSetupEffect = Effect.fn("ClaudeAgentClient.homeSetup")(function* (this: ClaudeAgentClient) {
    const directory = this.#userSetupDirectory?.();
    if (!directory || resolvePath(directory) === resolvePath(this.#configDirectory())) return null;
    return yield* readClaudeHomeSetup(directory);
  });

  readonly #probeOptionsEffect = Effect.fn("ClaudeAgentClient.probeOptions")(function* (this: ClaudeAgentClient) {
    const userSetup = this.#userSetup();
    const signInSettings: Settings = userSetup
      ? {}
      : withoutReplacedGateway(
          claudeSignInSettings(yield* readClaudeSettingsFile(join(this.#configDirectory(), "settings.json"))),
          this.#agentEnvironment?.(),
        );
    const stateDirectory = this.#stateDirectory;
    const settingsFile =
      Object.keys(signInSettings).length > 0 && stateDirectory
        ? yield* Effect.acquireRelease(
            writeClaudeFlagSettings(stateDirectory, "probe", signInSettings).pipe(
              Effect.catch((error) =>
                Effect.sync(() => {
                  queryLogger.warn("Claude checks its models and usage without the sign-in settings.", {
                    error: error.cause,
                  });
                  return null;
                }),
              ),
            ),
            removeClaudeQueryFile,
          )
        : null;
    const options: Options = {
      cwd: process.cwd(),
      ...this.#sdkLaunch,
      ...this.#probeProcessSpawner(),
      settingSources: userSetup ? ["user", "project", "local"] : [],
      ...(settingsFile ? { settings: settingsFile } : {}),
      mcpServers: {},
      strictMcpConfig: true,
      persistSession: false,
      env: withClaudeClientLabels({ ...claudeEnvironment(this.#cli), ...this.#environment(this.#onApiKey) }),
    };
    return options;
  });

  readonly #listModelsEffect = Effect.fn("ClaudeAgentClient.listModels")(function* (
    this: ClaudeAgentClient,
    timeoutMs: number | undefined,
  ): Effect.fn.Return<unknown[], ProviderClientOperationError, Scope.Scope> {
    const options = yield* this.#probeOptionsEffect();
    const input = new AsyncMessageQueue();
    const claudeQuery = yield* providerSync(() =>
      this.#createQuery({
        prompt: input,
        options,
      }),
    );
    return yield* Effect.gen({ self: this }, function* () {
      const discovery = providerCall(() => claudeQuery.supportedModels());
      const discovered = yield* timeoutMs === undefined
        ? discovery
        : discovery.pipe(
            Effect.timeoutOrElse({
              duration: timeoutMs,
              orElse: () => Effect.fail(providerFailure(new RequestTimeoutError("Claude", "model/list"))),
            }),
          );
      const models = new Map<string, (typeof discovered)[number]>();
      for (const model of discovered) {
        const id = model.resolvedModel?.trim() || model.value.trim();
        const listed = id && encodedAfterProvider(id);
        if (!listed || models.has(listed)) continue;
        models.set(listed, model);
      }
      const effortCapabilities = new Map<string, ClaudeEffortCapability>();
      const sdkValues = new Map<string, string>();
      const result = [...models.entries()].map(([id, model]) => {
        const discoveredReasoningEfforts = [
          ...new Set((model.supportedEffortLevels ?? []).filter((effort) => isOneOf(CLAUDE_EFFORTS, effort))),
        ];
        const supportedReasoningEfforts =
          discoveredReasoningEfforts.length > 0 ? discoveredReasoningEfforts : ["medium" as const];
        const defaultReasoningEffort = supportedReasoningEfforts.includes("high")
          ? "high"
          : (supportedReasoningEfforts[0] ?? "medium");
        effortCapabilities.set(
          id,
          model.supportsEffort === false
            ? null
            : { supported: supportedReasoningEfforts, defaultEffort: defaultReasoningEffort },
        );
        const value = model.value.trim();
        const providerId = listedModelValue(id);
        sdkValues.set(id, value === "default" ? providerId : value || providerId);
        return {
          model: id,
          displayName: id === providerId || model.displayName?.trim() ? model.displayName : providerId,
          defaultReasoningEffort,
          supportedReasoningEfforts: supportedReasoningEfforts.map((reasoningEffort) => ({ reasoningEffort })),
          ...(model.supportsFastMode ? { serviceTiers: [{ id: CLAUDE_FAST_SERVICE_TIER, name: "Fast" }] } : {}),
        };
      });
      this.#modelEffortCapabilities.clear();
      this.#modelSdkValues.clear();
      for (const [id, capability] of effortCapabilities) this.#modelEffortCapabilities.set(id, capability);
      for (const [id, value] of sdkValues) this.#modelSdkValues.set(id, value);
      for (const id of sdkValues.keys()) CLAUDE_LISTED_MODELS.add(id);
      return yield* providerSync(() => result);
    }).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          input.close();
          claudeQuery.close();
        }),
      ),
    );
  }, Effect.scoped);

  readonly #readUsageEffect = Effect.fn("ClaudeAgentClient.readUsage")(function* (
    this: ClaudeAgentClient,
    model: string | null,
    timeoutMs: number,
  ): Effect.fn.Return<AccountRateLimitsReadResult, ProviderClientOperationError, Scope.Scope> {
    const options = yield* this.#probeOptionsEffect();
    const input = new AsyncMessageQueue();
    const claudeQuery = yield* providerSync(() =>
      this.#createQuery({
        prompt: input,
        options,
      }),
    );
    return yield* Effect.gen({ self: this }, function* () {
      const readUsage = claudeQuery.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET;
      if (!readUsage) return { rateLimits: null, rateLimitsByLimitId: null };
      const usage = yield* providerCall(() => readUsage.call(claudeQuery, { skipBehaviors: true })).pipe(
        Effect.timeoutOrElse({
          duration: timeoutMs,
          orElse: () => Effect.fail(providerFailure(new RequestTimeoutError("Claude", "account/rateLimits/read"))),
        }),
      );
      if (isDynamicRecord(usage) && usage.rate_limits_available === true && !isDynamicRecord(usage.rate_limits))
        return yield* providerFailure(new Error("Claude could not read the plan usage."));
      const rateLimits = yield* providerSync(() => claudeRateLimits(usage, model));
      const signedInEmail = yield* providerCall(() => claudeQuery.initializationResult?.()).pipe(
        Effect.map(claudeSignedInEmail),
        Effect.orElseSucceed(() => undefined),
      );
      return signedInEmail ? { ...rateLimits, signedInEmail } : rateLimits;
    }).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          input.close();
          claudeQuery.close();
        }),
      ),
    );
  }, Effect.scoped);

  readonly #readAccountEffect = Effect.fn("ClaudeAgentClient.readAccount")(function* (
    this: ClaudeAgentClient,
    requestTimeoutMs = 0,
  ): Effect.fn.Return<AccountReadResult, ProviderClientOperationError> {
    const timeoutMs = Math.max(requestTimeoutMs, AUTH_STATUS_TIMEOUT_MS);
    let status = yield* this.#readAuthStatusEffect(false, timeoutMs);
    const onApiKey = status.loggedIn !== true && Boolean(this.#fallbackApiKey?.());
    if (onApiKey) status = yield* this.#readAuthStatusEffect(true, timeoutMs);
    this.#onApiKey = onApiKey && status.loggedIn === true;
    this.#accountRead = true;
    this.#cliApiKey = status.loggedIn === true && !this.#onApiKey && (yield* this.#billsOwnApiKey(status));
    if (status.loggedIn !== true) return { account: null, requiresOpenaiAuth: false };
    return {
      account: {
        type: this.#onApiKey
          ? CLAUDE_API_KEY_ACCOUNT_TYPE
          : this.#cliApiKey
            ? CLAUDE_CLI_API_KEY_ACCOUNT_TYPE
            : "claude",
        email: isString(status.email) ? status.email : null,
        planType: isString(status.subscriptionType) ? status.subscriptionType : null,
        organization: isString(status.orgId) ? status.orgId : null,
      },
      requiresOpenaiAuth: false,
    };
  });

  readonly #billsOwnApiKey = Effect.fn("ClaudeAgentClient.billsOwnApiKey")(function* (
    this: ClaudeAgentClient,
    status: DynamicRecord,
  ) {
    if (status.apiKeySource !== "ANTHROPIC_API_KEY" && status.apiKeySource !== "apiKeyHelper") return false;
    if (status.apiProvider !== undefined && status.apiProvider !== "firstParty") return false;
    if (status.authMethod !== "api_key" && status.authMethod !== "api_key_helper") return false;
    const environment = { ...claudeEnvironment(this.#cli), ...this.#environment(false) };
    if (this.#environment(false).ANTHROPIC_API_KEY || environment.ANTHROPIC_BASE_URL) return false;
    const settings = yield* readClaudeSettingsFile(
      join(environment.CLAUDE_CONFIG_DIR || join(homedir(), ".claude"), "settings.json"),
    );
    return !(isDynamicRecord(settings.env) && settings.env.ANTHROPIC_BASE_URL);
  });

  #decideApiKey(): void {
    if (this.#accountRead || !this.#fallbackApiKey?.()) return;
    const last = lastAuthStatuses.get(this.#environment(false).CLAUDE_CONFIG_DIR ?? "");
    if (last) this.#onApiKey = last.loggedIn !== true;
  }

  readonly #readAuthStatusEffect = Effect.fn("ClaudeAgentClient.readAuthStatus")(function* (
    this: ClaudeAgentClient,
    withApiKey: boolean,
    timeoutMs: number,
  ): Effect.fn.Return<DynamicRecord, ProviderClientOperationError> {
    if (!withApiKey) {
      const stored = yield* readClaudeStoredSignIn({ ...claudeEnvironment(this.#cli), ...this.#environment(false) });
      if (Option.isSome(stored)) {
        lastAuthStatuses.set(this.#environment(false).CLAUDE_CONFIG_DIR ?? "", stored.value);
        return stored.value;
      }
    }
    let stdout: unknown;
    let failure: unknown = null;
    const target = cliSpawnTarget(this.#cli.executable, ["auth", "status", "--json"]);
    try {
      ({ stdout } = providerResult(
        yield* Effect.result(
          providerCall(() =>
            execFileAsync(target.command, target.args, {
              timeout: timeoutMs,
              maxBuffer: 64 * 1024,
              windowsVerbatimArguments: target.windowsVerbatimArguments,
              env: { ...claudeEnvironment(this.#cli), ...this.#environment(withApiKey) },
            }),
          ),
        ),
      ));
    } catch (error) {
      failure = error;
      stdout = isRecord(error) ? error.stdout : undefined;
    }
    const status = parseAuthStatus(stdout);
    if (status && (failure === null || status.loggedIn === false)) {
      if (!withApiKey) lastAuthStatuses.set(this.#environment(false).CLAUDE_CONFIG_DIR ?? "", status);
      return yield* providerSync(() => status);
    }
    if (isDynamicRecord(failure) && failure.killed === true)
      return yield* providerFailure(new RequestTimeoutError("Claude", "account/read"));
    if (failure !== null) return yield* providerFailure(failure);
    queryLogger.warn("Claude exited signed in with an unreadable sign-in status.", {
      outputLength: isString(stdout) ? stdout.length : null,
    });
    const last = withApiKey ? null : lastAuthStatuses.get(this.#environment(false).CLAUDE_CONFIG_DIR ?? "");
    return yield* providerSync(() => (last?.loggedIn === true ? last : { loggedIn: true }));
  });

  #usesApiKey(): boolean {
    return (
      this.#cliApiKey ||
      Boolean({ ...claudeEnvironment(this.#cli), ...this.#environment(this.#onApiKey) }.ANTHROPIC_API_KEY)
    );
  }

  #onClaudeAccount(): boolean {
    const last = lastAuthStatuses.get(this.#environment(false).CLAUDE_CONFIG_DIR ?? "");
    return last?.loggedIn === true && last.authMethod === "claude.ai";
  }

  #environment(withApiKey: boolean): Readonly<Record<string, string>> {
    const key = withApiKey ? this.#fallbackApiKey?.() : null;
    return { ...this.#agentEnvironment?.(), ...(key ? { ANTHROPIC_API_KEY: key } : {}) };
  }

  readonly #resumeThread = Effect.fn("ClaudeAgentClient.resumeThread")(function* (
    this: ClaudeAgentClient,
    threadId: string,
    config: ThreadConfig,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    for (;;) {
      yield* this.#threads.opened(threadId);
      const current = this.#threads.get(threadId);
      if (current && threadConfigKey(current.config, true) === threadConfigKey(config, true)) {
        current.config.writeAreas = config.writeAreas;
        return;
      }
      if (current) {
        if (current.activeTurn) return yield* providerFailure(new Error(sourceText("error.provider.claudeTurnActive")));
        if (threadConfigKey(current.config, false) === threadConfigKey(config, false)) {
          current.config.writeAreas = config.writeAreas;
          return;
        }
        queryLogger.info("Restarting a Claude query.", {
          reason: "configuration-change",
          count: ++this.#queryRestarts,
        });
        yield* this.#threads.close(current).pipe(toProviderClientOperationError);
        continue;
      }
      if (
        yield* this.#threads
          .opening(threadId, () => this.#reopenThread(threadId, config))
          .pipe(toProviderClientOperationError)
      )
        return;
    }
  });

  readonly #reopenThread = Effect.fn("ClaudeAgentClient.reopenThread")(function* (
    this: ClaudeAgentClient,
    threadId: string,
    config: ThreadConfig,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    const drop = yield* this.#readTurnDrop(threadId);
    if (drop && (yield* this.#startDroppingThread(threadId, config, drop))) return;
    if (drop) yield* this.#forgetTurnDrop(threadId);
    yield* this.#startThread(threadId, config, true);
  });

  readonly #startDroppingThread = Effect.fn("ClaudeAgentClient.startDroppingThread")(function* (
    this: ClaudeAgentClient,
    threadId: string,
    config: ThreadConfig,
    drop: ClaudeTurnDrop,
  ): Effect.fn.Return<boolean, ProviderClientOperationError> {
    yield* this.#startThread(threadId, config, true, drop);
    const runtime = this.#threads.get(threadId);
    if (!runtime) return false;
    const accepted = yield* providerCall(() => runtime.query.initializationResult?.() ?? Promise.resolve()).pipe(
      Effect.timeout(CLAUDE_TURN_DROP_TIMEOUT),
      Effect.as(true),
      Effect.catch((error) => {
        queryLogger.warn("Claude kept a refused message in its session.", {
          threadId,
          error: redactText(String(error.cause ?? error)),
        });
        return Effect.succeed(false);
      }),
    );
    if (accepted) {
      runtime.verifyingDrop = false;
      return true;
    }
    yield* this.#threads.close(runtime).pipe(toProviderClientOperationError);
    return false;
  });

  readonly #dropRefusedTurn = Effect.fn("ClaudeAgentClient.dropRefusedTurn")(function* (
    this: ClaudeAgentClient,
    threadId: string,
    turnId: string,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    const runtime = yield* providerSync(() => this.#requireThread(threadId));
    for (let wait = 0; runtime.activeTurn?.id === turnId && wait < CLAUDE_TURN_DROP_YIELDS; wait += 1)
      yield* Effect.yieldNow;
    const refused = runtime.refusedTurn;
    if (refused?.turnId !== turnId || runtime.activeTurn || !runtime.config.persistSession)
      return yield* providerFailure(new Error("Claude has no refused message to drop."));
    if (runtime.backgroundTasks > 0 || runtime.awaitsResultTurn)
      return yield* providerFailure(new Error("Claude keeps the refused message while background work runs."));
    yield* this.#threads.releaseNow(runtime);
    if (runtime.consume) yield* Fiber.await(runtime.consume);
    const anchor = yield* claudeTranscriptParent(
      threadId,
      runtime.config.cwd,
      refused.promptUuid,
      this.#historyOptions,
    ).pipe(Effect.catch(() => Effect.succeed(null)));
    if (anchor !== null)
      yield* this.#saveTurnDrop(threadId, { resumeSessionAt: anchor, resumeDropsTurn: refused.promptUuid });
    yield* this.#threads.wake(threadId).pipe(toProviderClientOperationError);
    if (!this.#turnDrops.has(threadId))
      return yield* providerFailure(
        new Error(
          anchor === null
            ? "Claude has no earlier entry for the refused message."
            : "Claude did not accept the drop of the refused message.",
        ),
      );
    this.#turnContext.resend(threadId);
  });

  #turnDropFile(threadId: string): string | null {
    return this.#stateDirectory ? join(this.#stateDirectory, "claude-turn-drops", `${threadId}.json`) : null;
  }

  readonly #saveTurnDrop = Effect.fn("ClaudeAgentClient.saveTurnDrop")(function* (
    this: ClaudeAgentClient,
    threadId: string,
    drop: ClaudeTurnDrop,
  ) {
    this.#turnDrops.set(threadId, drop);
    const file = this.#turnDropFile(threadId);
    if (!file) return;
    yield* providerCall(async () => {
      await mkdir(dirname(file), { recursive: true, mode: 0o700 });
      await writeFile(file, JSON.stringify(drop), { mode: 0o600 });
    }).pipe(
      Effect.catch((error) =>
        Effect.sync(() =>
          queryLogger.warn("OpenBot could not save the drop of a refused Claude message.", {
            error: redactText(String(error)),
          }),
        ),
      ),
    );
  });

  readonly #readTurnDrop = Effect.fn("ClaudeAgentClient.readTurnDrop")(function* (
    this: ClaudeAgentClient,
    threadId: string,
  ) {
    const known = this.#turnDrops.get(threadId);
    const file = this.#turnDropFile(threadId);
    if (known || !file) return known ?? null;
    const drop = yield* providerCall(async () => Option.getOrNull(decodeTurnDrop(await readFile(file, "utf8")))).pipe(
      Effect.catch(() => Effect.succeed(null)),
    );
    if (drop) this.#turnDrops.set(threadId, drop);
    return drop;
  });

  readonly #forgetTurnDrop = Effect.fn("ClaudeAgentClient.forgetTurnDrop")(function* (
    this: ClaudeAgentClient,
    threadId: string,
  ) {
    if (!this.#turnDrops.delete(threadId)) return;
    const file = this.#turnDropFile(threadId);
    if (file) yield* providerCall(() => rm(file, { force: true })).pipe(Effect.ignore);
  });

  readonly #startThread = Effect.fn("ClaudeAgentClient.startThread")(function* (
    this: ClaudeAgentClient,
    threadId: string,
    config: ThreadConfig,
    resume: boolean,
    drop: ClaudeTurnDrop | null = null,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    if (resume && this.#missingSessions.has(threadId))
      return yield* providerFailure(new MissingClaudeSessionError(threadId));
    this.#decideApiKey();
    const input = new AsyncMessageQueue();
    const appliedEffort = this.#resolveEffort(config.model, config.effort);
    const canUseTool: CanUseTool = (toolName, toolInput, options) =>
      runCauseEffect(
        Effect.gen({ self: this }, function* () {
          if (config.profileGeneration) return { behavior: "deny", message: "Profile generation has no tools." };
          if (config.workspaceOnly) {
            const excluded = yield* claudeWriteInExcluded(toolName, toolInput, config.cwd, config.excludedFolders);
            if (excluded) return { behavior: "deny", message: claudeExcludedWriteMessage(excluded) };
            const outside = yield* claudeWriteOutsideRoots(
              toolName,
              toolInput,
              config.cwd,
              config.additionalDirectories,
              config.writeAreas,
            );
            if (outside)
              return yield* this.#requestWriteApprovalEffect(
                threadId,
                outside,
                toolInput,
                options.toolUseID ?? randomUUID(),
              );
          }
          if (toolName === "ExitPlanMode")
            return yield* this.#requestPlanApprovalEffect(
              threadId,
              toolInput,
              options.toolUseID ?? randomUUID(),
              options.signal,
            );
          if (toolName !== "AskUserQuestion") {
            return yield* providerCall(
              () => ({ behavior: "allow", updatedInput: toolInput }) satisfies PermissionResult,
            );
          }
          return yield* this.#requestUserInputEffect(threadId, toolInput, options.toolUseID ?? randomUUID());
        }),
      );
    const onElicitation: OnElicitation = (request, { signal }) =>
      runCauseEffect(this.#requestElicitationEffect(threadId, request, signal));
    const usable = config.profileGeneration
      ? null
      : yield* usableMcpServers(
          agentMcpServers(this.#mcpServers(config.agentId), config.computerUse),
          this.#mcpToolRuntimes?.(),
          this.#mcpEndpoint,
          config.agentId,
        ).pipe(toProviderClientOperationError);
    const handoff = usable ? claudeMcpServers(usable, CLAUDE_MCP_USER_AGENT) : null;
    const stateDirectory = this.#stateDirectory;
    const userSetup = !config.profileGeneration && this.#userSetup();
    const skillPlugin =
      config.workspaceOnly && stateDirectory
        ? yield* claudeWorkspaceSkillPlugin(stateDirectory, config.cwd).pipe(
            Effect.catch((error) =>
              Effect.sync(() => {
                queryLogger.warn("Claude starts without the skills in the workspace .claude/skills.", {
                  error: error.cause,
                });
                return null;
              }),
            ),
          )
        : null;
    const configDirectory = this.#configDirectory();
    yield* clearClaudeNeedsAuthMarks(
      configDirectory,
      usable?.flatMap((server) =>
        server.url || (server.workingDirectory && !config.workspaceOnly) ? [server.config.name] : [],
      ) ?? [],
    );
    const userSettingsFile = yield* readClaudeSettingsFile(join(configDirectory, "settings.json"));
    const signInSettings: Settings = userSetup
      ? {}
      : withoutReplacedGateway(claudeSignInSettings(userSettingsFile), this.#agentEnvironment?.());
    const homeSkillPlugin =
      stateDirectory && userSetup
        ? yield* claudeHomeSkillPlugin(stateDirectory, configDirectory, config.cwd).pipe(
            Effect.catch((error) =>
              Effect.sync(() => {
                queryLogger.warn("Claude starts without the skills in ~/.agents/skills.", { error: error.cause });
                return null;
              }),
            ),
          )
        : null;
    const homeSetup = userSetup ? yield* this.#homeSetupEffect() : null;
    const plugins = [skillPlugin, homeSkillPlugin, ...(homeSetup?.plugins ?? [])].filter((plugin) => plugin !== null);
    const launchPath = yield* cliLaunchPath(this.#cli.executable, this.#cli.source);
    const openBotServers = handoff ? this.#createOpenBotServers(threadId, config.channelTools) : {};
    const nodeOptions = this.#agentEnvironment?.().NODE_OPTIONS;
    const nodeOptionsSettings: Settings = nodeOptions ? { env: { NODE_OPTIONS: nodeOptions } } : {};
    const settingSources = claudeSettingSources(config, userSetup);
    const cliEnvironment: NodeJS.ProcessEnv = {
      ...claudeEnvironment(this.#cli),
      ...(launchPath ? { PATH: launchPath } : {}),
      ...this.#environment(this.#onApiKey),
    };
    const {
      settings: openBotSettings,
      firstPartyApi,
      customApiHost,
    } = config.profileGeneration
      ? {
          settings: {},
          firstPartyApi: CLAUDE_OTHER_API_VARIABLES.every(
            (name) => !(signInSettings.env?.[name] ?? cliEnvironment[name]),
          ),
          customApiHost: customClaudeApiHost(
            signInSettings.env?.ANTHROPIC_BASE_URL ?? cliEnvironment.ANTHROPIC_BASE_URL,
          ),
        }
      : yield* claudeFlagSettings(
          userSetup ? userSettingsFile : { ...userSettingsFile, env: signInSettings.env ?? {} },
          configDirectory,
          config.cwd,
          settingSources,
          cliEnvironment,
          config.excludedInstructionFiles,
        );
    const flagSettings: Settings = {
      ...openBotSettings,
      ...nodeOptionsSettings,
      ...(openBotSettings.env || nodeOptionsSettings.env
        ? { env: { ...openBotSettings.env, ...nodeOptionsSettings.env } }
        : {}),
    };
    const sandbox = config.workspaceOnly
      ? yield* claudeWorkspaceSandbox(config.additionalDirectories, config.excludedFolders, config.writeAreas)
      : null;
    const homeHooks = homeSetup?.hooks ?? null;
    const settingsFile =
      Object.keys(signInSettings).length > 0 || homeHooks
        ? stateDirectory
          ? yield* writeClaudeFlagSettings(
              stateDirectory,
              threadId,
              {
                ...signInSettings,
                ...openBotSettings,
                env: { ...signInSettings.env, ...openBotSettings.env, ...nodeOptionsSettings.env },
                ...(sandbox ? { sandbox } : {}),
              },
              homeHooks,
            ).pipe(
              Effect.catch((error) =>
                Effect.sync(() => {
                  queryLogger.warn("Claude starts without the sign-in settings and hooks of its settings file.", {
                    error: error.cause,
                  });
                  return null;
                }),
              ),
            )
          : null
        : null;
    const mcpRelays: StdioMcpRelay[] = [];
    const closeMcpRelays = closeClaudeMcpRelays(mcpRelays);
    const claudeServers =
      handoff && !config.workspaceOnly
        ? yield* relayClaudeStdioMcpServers(
            handoff.servers,
            {
              ...claudeEnvironment(this.#cli),
              ...(launchPath ? { PATH: launchPath } : {}),
              ...this.#environment(false),
            },
            this.#launchProcess,
            mcpRelays,
          ).pipe(Effect.onError(() => closeMcpRelays))
        : handoff?.servers;
    const mcpConfigFile =
      claudeServers && stateDirectory && Object.keys(claudeServers).length > 0
        ? yield* writeClaudeMcpConfig(stateDirectory, threadId, claudeServers).pipe(
            Effect.catch((error) =>
              Effect.sync(() => {
                queryLogger.warn("Claude gets its MCP servers on the command line.", { error: error.cause });
                return null;
              }),
            ),
          )
        : null;
    const removeQueryFiles = Effect.all([
      removeClaudeQueryFile(mcpConfigFile),
      removeClaudeQueryFile(settingsFile),
      closeMcpRelays,
    ]);
    if (!this.#running) {
      yield* removeQueryFiles;
      return yield* providerFailure(new Error("Claude Agent SDK is not running."));
    }
    if (handoff) this.#reportMcpDrops?.(this.provider, handoff.dropped);
    const mcpServers = claudeServers ? { ...(mcpConfigFile ? {} : claudeServers), ...openBotServers } : {};
    const extraArgs: Record<string, string | null> = {
      ...(claudeTakesPromptSnapshotFlag(this.#cli.version) ? { "system-prompt-snapshot": "off" } : {}),
      ...(mcpConfigFile ? { "mcp-config": mcpConfigFile } : {}),
    };
    const stderr = new ClaudeStderrTail();
    const queryOptions: Options = {
      cwd: config.cwd,
      ...this.#sdkLaunch,
      ...this.#claudeProcessSpawner(stderr),
      ...(config.model ? { model: this.#sdkModel(config.model) } : {}),
      ...(appliedEffort ? { effort: appliedEffort } : {}),
      ...(resume ? { resume: threadId, ...drop } : { sessionId: threadId, title: CLAUDE_SESSION_TITLE }),
      systemPrompt: config.profileGeneration
        ? config.developerInstructions
        : { type: "preset", preset: "claude_code", append: config.developerInstructions },
      ...(Object.keys(extraArgs).length ? { extraArgs } : {}),
      ...(config.outputSchema ? { outputFormat: { type: "json_schema", schema: config.outputSchema } } : {}),
      ...(suggestsPrompts(config) ? { promptSuggestions: true } : {}),
      ...(config.profileGeneration
        ? { tools: [] }
        : { disallowedTools: [...CLAUDE_NATIVE_SCHEDULING, ...CLAUDE_DUPLICATE_TOOLS, ...CLAUDE_HOST_TOOLS] }),
      settingSources,
      strictMcpConfig: true,
      permissionMode: "default",
      includePartialMessages: true,
      persistSession: config.persistSession,
      additionalDirectories: config.additionalDirectories,
      canUseTool,
      onElicitation,
      ...(settingsFile
        ? { settings: settingsFile }
        : Object.keys(flagSettings).length > 0
          ? { settings: flagSettings }
          : {}),
      ...(sandbox && !settingsFile ? { sandbox } : {}),
      ...this.#queryHooks(config, threadId),
      ...(config.workspaceOnly ? { managedSettings: CLAUDE_WORKSPACE_MANAGED_SETTINGS } : {}),
      ...(plugins.length ? { plugins } : {}),
      mcpServers,
      env: {
        ...withClaudeClientLabels(cliEnvironment),
        ...(handoff ? claudeMcpStartupEnvironment(cliEnvironment) : {}),
        ...(resume && cliEnvironment.MCP_CONNECTION_NONBLOCKING === undefined
          ? { MCP_CONNECTION_NONBLOCKING: "0" }
          : {}),
        ...(config.shortPromptCache ? shortPromptCacheEnvironment(cliEnvironment) : {}),
        CLAUDE_CODE_ENABLE_TODO_TOOLS: "1",
        CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1",
        ...(handoff ? { CLAUDE_CODE_TERMINAL_MCP_TOOLS: claudeTerminalTools(config.channelTools).join(",") } : {}),
      },
    };
    const claudeQuery = yield* providerSync(() => this.#createQuery({ prompt: input, options: queryOptions })).pipe(
      Effect.onError(() => removeQueryFiles),
    );
    const runtime: ThreadRuntime = {
      id: threadId,
      firstPartyApi,
      customApiHost,
      usageCounterId: randomUUID(),
      usageCost: 0,
      resumedUsage: resume,
      contextRequest: 0,
      contextBaseline: null,
      liveContext: null,
      compacting: false,
      config,
      queryOptions,
      appliedEffort,
      appliedFastMode: undefined,
      appliedPromptSuggestions: undefined,
      fastModeDisabledReason: null,
      input,
      query: claudeQuery,
      cancelsQueuedOnStop: false,
      activeTurn: null,
      consume: null,
      idleRelease: null,
      idleSince: 0,
      plan: newClaudePlanState(),
      subagents: newSubagentState(),
      backgroundTasks: 0,
      backgroundRoster: [],
      unreportedTasks: [],
      awaitsResultTurn: false,
      taskTurns: new Map(),
      endedTaskTurns: [],
      endedTaskReports: [],
      subagentLimit: null,
      lastOutputAt: Date.now(),
      answered: false,
      promptIds: (resume && this.#takenPrompts.get(threadId)) || new Set<string>(),
      nextTurnId: null,
      unreadSteers: new Map(),
      steers: Semaphore.makeUnsafe(1),
      streamMessage: { id: null, thinkingBlocks: new Map<number, string>() },
      mcpConfigFile,
      settingsFile,
      closeMcpRelays,
      stderr,
      refusedTurn: null,
      lastCompletedTurnId: null,
      verifyingDrop: drop !== null,
      mcpRecovery:
        handoff && Object.keys(handoff.servers).length > 0
          ? {
              servers: new Set(Object.keys(handoff.servers)),
              backoffKeys: mcpStartBackoffKeys(
                config.agentId,
                (usable ?? []).filter(({ config: server }) => server.name in handoff.servers),
              ),
              retries: new Map(),
              running: false,
              primed: false,
            }
          : null,
    };
    runtime.consume = yield* Effect.forkIn(this.#consume(runtime), this.#scope, { startImmediately: true });
    const initialization = mcpConfigFile ? claudeQuery.initializationResult?.() : undefined;
    if (initialization)
      yield* Effect.forkIn(
        providerCall(() => initialization).pipe(Effect.ignore, Effect.andThen(removeClaudeQueryFile(mcpConfigFile))),
        this.#scope,
      );
    this.#threads.add(runtime);
    if (config.persistSession) this.#takenPrompts.set(threadId, runtime.promptIds);
    yield* Effect.forkIn(this.#watchStall(runtime), this.#scope);
    if (handoff && !resume && !config.persistSession && runtime.mcpRecovery)
      yield* this.#settleMcpStartup(runtime, runtime.mcpRecovery.backoffKeys);
  });

  readonly #settleMcpStartup = Effect.fnUntraced(function* (
    this: ClaudeAgentClient,
    runtime: ThreadRuntime,
    keys: ReadonlyMap<string, string>,
  ) {
    const now = Date.now();
    const names = new Set([...keys].filter(([, key]) => claimMcpStartWait(key, now)).map(([name]) => name));
    if (names.size < keys.size)
      queryLogger.warn("An unattended Claude run does not wait for MCP servers that stayed down before.", {
        servers: keys.size - names.size,
      });
    yield* this.#waitForMcpStartup(runtime, names, keys).pipe(
      Effect.ensuring(Effect.sync(() => releaseMcpStartWaits(names, keys))),
    );
  });

  readonly #waitForMcpStartup = Effect.fnUntraced(function* (
    this: ClaudeAgentClient,
    runtime: ThreadRuntime,
    names: ReadonlySet<string>,
    keys: ReadonlyMap<string, string>,
  ) {
    const query = runtime.query;
    if (names.size === 0 || !query.mcpServerStatus || !query.reconnectMcpServer) return;
    const waitStartedAt = Date.now();
    const deadline = waitStartedAt + CLAUDE_MCP_START_WAIT_MS;
    let delay = CLAUDE_MCP_FIRST_RECONNECT_DELAY_MS;
    let nextReconnectAt = 0;
    let reconnected = false;
    let lastStartup: ReturnType<typeof claudeMcpStartup> = null;
    while (this.#threads.get(runtime.id) === runtime) {
      const read = yield* providerCall(() => query.mcpServerStatus?.() ?? null).pipe(
        Effect.timeoutOption(CLAUDE_MCP_STATUS_TIMEOUT_MS),
        Effect.orElseSucceed(() => null),
      );
      if (read === null || (Option.isSome(read) && !Array.isArray(read.value))) return;
      const startup = Option.isSome(read) ? claudeMcpStartup(read.value, names) : null;
      lastStartup = startup ?? lastStartup;
      for (const name of startup?.connected ?? []) mcpStartBackoffs.delete(keys.get(name) ?? "");
      if (startup && startup.pending.length === 0 && startup.failed.length === 0) {
        if (reconnected) queryLogger.info("Claude connected its MCP servers again before an unattended run.");
        return;
      }
      if (Date.now() >= deadline) {
        for (const name of [...(lastStartup?.failed ?? []), ...(lastStartup?.pending ?? [])])
          delayMcpStartWait(keys.get(name), waitStartedAt, Date.now());
        queryLogger.warn("An unattended Claude run starts without some MCP servers.", {
          failed: lastStartup?.failed.length ?? null,
          pending: lastStartup?.pending.length ?? null,
        });
        return;
      }
      if (startup && startup.failed.length > 0 && Date.now() >= nextReconnectAt) {
        reconnected = true;
        yield* Effect.forEach(
          startup.failed,
          (name) =>
            providerCall(() => query.reconnectMcpServer?.(name) ?? Promise.resolve()).pipe(
              Effect.timeout(Math.max(0, Math.min(CLAUDE_MCP_RECONNECT_TIMEOUT_MS, deadline - Date.now()))),
              Effect.ignore,
            ),
          { concurrency: "unbounded", discard: true },
        );
        nextReconnectAt = Date.now() + delay;
        delay = Math.min(delay * 2, CLAUDE_MCP_LAST_RECONNECT_DELAY_MS);
      }
      yield* Effect.sleep(Math.max(0, Math.min(CLAUDE_MCP_STATUS_POLL_MS, deadline - Date.now())));
    }
  });

  readonly #startTurnEffect = Effect.fn("ClaudeAgentClient.startTurn")(function* (
    this: ClaudeAgentClient,
    params: unknown,
  ): Effect.fn.Return<TurnResponse, ProviderClientOperationError> {
    const threadId = yield* providerSync(() => requiredString(params, "threadId"));
    return yield* this.#threads
      .startTurn(threadId, () => this.#openTurn(threadId, params))
      .pipe(
        toProviderClientOperationError,
        Effect.mapError((failure) => this.#missingSessionFailure(threadId, failure)),
      );
  });

  #missingSessionFailure(threadId: string, failure: ProviderClientOperationError): ProviderClientOperationError {
    if (!reportsMissingClaudeSession(failure.cause)) return failure;
    this.#missingSessions.add(threadId);
    return providerFailure(new MissingClaudeSessionError(threadId));
  }

  readonly #applyFastMode = Effect.fn("ClaudeAgentClient.applyFastMode")(function* (
    runtime: ThreadRuntime,
    params: unknown,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    if (!isRecord(params) || !("serviceTier" in params)) return;
    const fastMode = params.serviceTier === CLAUDE_FAST_SERVICE_TIER;
    if (fastMode === runtime.appliedFastMode) return;
    yield* providerCall(() => runtime.query.applyFlagSettings({ fastMode }));
    runtime.appliedFastMode = fastMode;
  });

  readonly #applyPromptSuggestions = Effect.fn("ClaudeAgentClient.applyPromptSuggestions")(function* (
    this: ClaudeAgentClient,
    runtime: ThreadRuntime,
    params: unknown,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    if (!suggestsPrompts(runtime.config)) return;
    const enabled = this.#promptSuggestions() && isRecord(params) && params.promptSuggestions === true;
    if (enabled === (runtime.appliedPromptSuggestions ?? true)) return;
    const applied = yield* providerCall(() =>
      runtime.query.applyFlagSettings({ promptSuggestionEnabled: enabled ? null : false }),
    ).pipe(
      Effect.as(true),
      Effect.catch(() => Effect.succeed(false)),
    );
    if (applied) runtime.appliedPromptSuggestions = enabled;
  });

  readonly #reconnectDroppedMcpServers = Effect.fn("ClaudeAgentClient.reconnectDroppedMcpServers")(function* (
    this: ClaudeAgentClient,
    runtime: ThreadRuntime,
  ) {
    const recovery = runtime.mcpRecovery;
    const query = runtime.query;
    if (!recovery || recovery.running || !query.mcpServerStatus || !query.reconnectMcpServer) return;
    if (!recovery.primed) {
      recovery.primed = true;
      return;
    }
    recovery.running = true;
    const reconnect = (name: string) =>
      providerCall(() => query.reconnectMcpServer?.(name)).pipe(
        Effect.tap(() => Effect.sync(() => recovery.retries.delete(name))),
        Effect.catch((failure) =>
          Effect.sync(() =>
            queryLogger.warn("Claude could not connect again to an MCP server that it lost.", {
              threadId: runtime.id,
              server: name,
              error: redactText(String(failure.cause)),
            }),
          ),
        ),
      );
    const attempt = providerCall(() => query.mcpServerStatus?.() ?? null).pipe(
      Effect.map((rows) => droppedClaudeMcpServers(rows, recovery, Date.now())),
      Effect.tap((names) =>
        names.length > 0
          ? Effect.sync(() =>
              queryLogger.info("Claude connects again to MCP servers that it lost.", {
                threadId: runtime.id,
                servers: names,
              }),
            )
          : Effect.void,
      ),
      Effect.flatMap((names) => Effect.forEach(names, reconnect, { concurrency: "unbounded", discard: true })),
      Effect.ignore,
      Effect.timeoutOrElse({ duration: CLAUDE_MCP_RECOVERY_DEADLINE, orElse: () => Effect.void }),
      Effect.ensuring(
        Effect.sync(() => {
          recovery.running = false;
        }),
      ),
    );
    const fiber = yield* Effect.forkIn(attempt, this.#scope, { startImmediately: true });
    yield* Fiber.await(fiber).pipe(
      Effect.timeoutOrElse({ duration: CLAUDE_MCP_RECOVERY_WAIT, orElse: () => Effect.void }),
      Effect.asVoid,
    );
  });

  readonly #openTurn = Effect.fn("ClaudeAgentClient.openTurn")(function* (
    this: ClaudeAgentClient,
    threadId: string,
    params: unknown,
  ): Effect.fn.Return<TurnResponse, ProviderClientOperationError> {
    this.#lostWork.delete(threadId);
    yield* this.#threads.wake(threadId).pipe(toProviderClientOperationError);
    const runtime = yield* providerSync(() => this.#requireThread(threadId));
    if (runtime.activeTurn) return yield* providerFailure(this.#turnActiveError(runtime.activeTurn));
    runtime.contextRequest += 1;
    const writeAreas = readWriteAreas(params);
    if (writeAreas) runtime.config.writeAreas = writeAreas;

    const requestedModel = getString(params, "model");
    const modelChanged = Boolean(requestedModel && requestedModel !== runtime.config.model);
    if (requestedModel && modelChanged) {
      yield* providerCall(() => runtime.query.setModel(this.#sdkModel(requestedModel))).pipe(
        Effect.mapError((failure) => {
          const refusal = limitRefusal(failure.cause);
          return refusal === null ? failure : providerFailure(new ProviderModelLimitedError(refusal));
        }),
      );
      runtime.config.model = requestedModel;
    }
    const requestedEffort = getString(params, "effort");
    const selectedEffort = requestedEffort ?? runtime.config.effort;
    const appliedEffort = this.#resolveEffort(runtime.config.model, selectedEffort);
    if (!appliedEffort) {
      if (runtime.appliedEffort !== undefined)
        yield* providerCall(() => runtime.query.applyFlagSettings({ effortLevel: null }));
      runtime.appliedEffort = undefined;
    } else if (modelChanged || appliedEffort !== runtime.appliedEffort) {
      yield* providerCall(() => runtime.query.applyFlagSettings({ effortLevel: appliedEffort }));
      runtime.appliedEffort = appliedEffort;
    }
    if (requestedEffort) runtime.config.effort = requestedEffort;
    yield* this.#applyFastMode(runtime, params);
    yield* this.#applyPromptSuggestions(runtime, params);
    yield* this.#reconnectDroppedMcpServers(runtime);

    const clientId = getString(params, "clientUserMessageId");
    const requestedTurnId = getString(params, "clientTurnId") ?? clientId;
    const turnId = promptUuid(runtime, requestedTurnId);
    const text = readInputText(params);
    const images = runtime.config.profileGeneration ? yield* readInputImages(params) : [];
    if (runtime.activeTurn) return yield* providerFailure(this.#turnActiveError(runtime.activeTurn));
    if (this.#threads.get(threadId) !== runtime)
      return yield* providerFailure(
        new ProviderStoppedError("Claude", sourceText("error.provider.stoppedBeforeStart", { provider: "Claude" })),
      );
    const turn = this.#beginTurn(runtime, turnId, false);
    const context = this.#turnContext.take(threadId, params, text.startsWith("/"));
    takePrompt(runtime, turnId);
    const message: SDKUserMessage = {
      type: "user",
      message: {
        role: "user",
        content:
          context.length > 0 || images.length > 0
            ? [...context.map((block) => ({ type: "text" as const, text: block })), { type: "text", text }, ...images]
            : text,
      },
      parent_tool_use_id: null,
      uuid: turnId,
      session_id: threadId,
    };
    turn.prompt = { requestedId: requestedTurnId ?? null, message, retries: 0 };
    turn.messageIds.add(turnId);
    runtime.input.push(message);
    yield* this.#forgetTurnDrop(threadId);
    return { turn: { id: turnId, status: "inProgress" } };
  });

  readonly #openCompaction = Effect.fn("ClaudeAgentClient.openCompaction")(function* (
    this: ClaudeAgentClient,
    threadId: string,
  ): Effect.fn.Return<TurnResponse, ProviderClientOperationError> {
    yield* this.#threads.wake(threadId).pipe(toProviderClientOperationError);
    const runtime = yield* providerSync(() => this.#requireThread(threadId));
    if (runtime.activeTurn) return yield* providerFailure(this.#turnActiveError(runtime.activeTurn));
    runtime.contextRequest += 1;
    const turnId = randomUUID();
    const turn = this.#beginTurn(runtime, turnId, false);
    takePrompt(runtime, turnId);
    turn.messageIds.add(turnId);
    runtime.input.push({
      type: "user",
      message: { role: "user", content: CLAUDE_COMPACT_COMMAND },
      parent_tool_use_id: null,
      uuid: turnId,
      session_id: threadId,
    });
    yield* this.#forgetTurnDrop(threadId);
    return { turn: { id: turnId, status: "inProgress" } };
  });

  #noteTurnEndUsage(threadId: string, contextRequest: number, usage: DynamicRecord): void {
    const tokens = usage.totalTokens;
    if (typeof tokens !== "number" || !Number.isFinite(tokens) || tokens < 0) return;
    const threshold = usage.autoCompactThreshold;
    const before = this.#turnEndUsage.get(threadId);
    this.#turnEndUsage.set(threadId, {
      contextRequest,
      tokens,
      growth: before ? tokens - before.tokens : 0,
      threshold: typeof threshold === "number" && Number.isFinite(threshold) && threshold > 0 ? threshold : null,
    });
  }

  readonly prepareCompaction = Effect.fn("ClaudeAgentClient.prepareCompaction")(function* (
    this: ClaudeAgentClient,
    threadId: string,
    limitTokens: number,
  ): Effect.fn.Return<boolean | null, ProviderClientOperationError> {
    const runtime = this.#threads.get(threadId);
    if (!runtime || this.#prepared.has(threadId)) return false;
    const config = runtime.config;
    if (!config.persistSession || config.profileGeneration || config.outputSchema) return false;
    const usage = this.#turnEndUsage.get(threadId);
    if (claudeThreadBusy(runtime) || usage?.contextRequest !== runtime.contextRequest) return null;
    const preparation: ClaudePreparedCompaction = {
      sourceId: threadId,
      model: config.model,
      effort: runtime.appliedEffort,
      sourceTokens: usage.tokens,
      limitTokens,
      cut: null,
      copyId: null,
      copyFile: null,
      copiedCut: null,
      copyTokens: 0,
      copyBytes: 0,
      ready: false,
      fiber: null,
    };
    this.#prepared.set(threadId, preparation);
    const fiber = yield* Effect.forkIn(
      this.#prepareCopy(runtime, preparation).pipe(
        Effect.onExit((exit) => (Exit.isSuccess(exit) && exit.value ? Effect.void : this.#deleteCopy(preparation))),
      ),
      this.#scope,
    );
    preparation.fiber = fiber;
    const exit = yield* Fiber.await(fiber).pipe(Effect.onInterrupt(() => Fiber.interrupt(fiber)));
    preparation.fiber = null;
    const current = this.#prepared.get(threadId) === preparation;
    if (current && Exit.isSuccess(exit) && exit.value) {
      preparation.ready = true;
      return true;
    }
    if (current) this.#prepared.delete(threadId);
    return yield* exit.pipe(Effect.as(false));
  });

  holdsPreparedCompaction(threadId: string): boolean {
    return this.#prepared.get(threadId)?.ready === true;
  }

  readonly discardPreparedCompaction = Effect.fn("ClaudeAgentClient.discardPreparedCompaction")(function* (
    this: ClaudeAgentClient,
    threadId: string,
  ) {
    const preparation = this.#prepared.get(threadId);
    if (!preparation) return;
    this.#prepared.delete(threadId);
    if (preparation.fiber) yield* Fiber.interrupt(preparation.fiber);
    yield* this.#deleteCopy(preparation);
  });

  readonly applyPreparedCompaction = Effect.fn("ClaudeAgentClient.applyPreparedCompaction")(function* (
    this: ClaudeAgentClient,
    threadId: string,
    requested: boolean,
  ): Effect.fn.Return<AppliedCompaction | null, ProviderClientOperationError> {
    const preparation = this.#prepared.get(threadId);
    const { copyId, copyFile, copiedCut, cut } = preparation ?? {};
    if (!preparation?.ready || !copyId || !copyFile || !copiedCut || !cut) return null;
    const runtime = this.#threads.get(threadId);
    const config = runtime?.config ?? this.#threads.released(threadId);
    if (!config || this.#lostWork.has(threadId) || (runtime && claudeThreadBusy(runtime))) return null;
    const effort = runtime ? runtime.appliedEffort : this.#resolveEffort(config.model, config.effort);
    if (config.model !== preparation.model || effort !== preparation.effort) {
      yield* this.discardPreparedCompaction(threadId);
      return null;
    }
    const usage = this.#turnEndUsage.get(threadId);
    const nextTurnCompacts =
      usage !== undefined && usage.threshold !== null && usage.tokens + Math.max(0, usage.growth) >= usage.threshold;
    if (!requested && !nextTurnCompacts) return null;
    const contextTokens = preparation.copyTokens + Math.max(0, (usage?.tokens ?? 0) - preparation.sourceTokens);
    const copySize = yield* providerCall(() => stat(copyFile)).pipe(
      Effect.map((copy) => copy.size),
      Effect.orElseSucceed(() => -1),
    );
    if (contextTokens >= preparation.limitTokens || copySize !== preparation.copyBytes) {
      yield* this.discardPreparedCompaction(threadId);
      return null;
    }
    this.#prepared.delete(threadId);
    if (runtime) {
      yield* this.#threads.releaseNow(runtime);
      if (runtime.consume) yield* Fiber.await(runtime.consume);
    }
    const sourceFile = yield* claudeTranscriptFile(threadId, config.cwd, this.#historyOptions);
    const files = sourceFile
      ? yield* providerCall(() => Promise.all([readFile(sourceFile, "utf8"), readFile(copyFile, "utf8")]))
      : null;
    const lines = files
      ? claudePreparedCompactionTail({
          source: files[0],
          copy: files[1],
          sourceSessionId: threadId,
          copySessionId: copyId,
          cutPoint: cut,
          copiedCut,
          newUuid: randomUUID,
        })
      : null;
    if (!files || !lines || Buffer.byteLength(files[1]) !== preparation.copyBytes) {
      queryLogger.info("Claude keeps its session, because the compacted copy no longer matches it.", { threadId });
      yield* this.#deleteCopy(preparation);
      return null;
    }
    const title = JSON.stringify({
      type: "custom-title",
      sessionId: copyId,
      customTitle: CLAUDE_SESSION_TITLE,
      uuid: randomUUID(),
      timestamp: new Date().toISOString(),
    });
    yield* providerCall(() =>
      appendFile(copyFile, `${files[1].endsWith("\n") ? "" : "\n"}${[...lines, title].join("\n")}\n`, {
        mode: 0o600,
      }),
    );
    const taken = this.#takenPrompts.get(threadId);
    if (taken) this.#takenPrompts.set(copyId, new Set(taken));
    const cacheTtl = this.#cacheTtls.get(threadId);
    if (cacheTtl !== undefined) this.#cacheTtls.set(copyId, cacheTtl);
    this.#adoptedCopies.add(copyId);
    return { externalThreadId: copyId, contextTokens };
  });

  readonly #prepareCopy = Effect.fn("ClaudeAgentClient.prepareCopy")(function* (
    this: ClaudeAgentClient,
    runtime: ThreadRuntime,
    preparation: ClaudePreparedCompaction,
  ): Effect.fn.Return<boolean, ProviderClientOperationError> {
    const file = yield* claudeTranscriptFile(preparation.sourceId, runtime.config.cwd, this.#historyOptions);
    if (!file) return false;
    const sourceText = yield* providerCall(() => readFile(file, "utf8"));
    const sourceEntries = parseClaudeTranscript(sourceText, true);
    const cut = claudeCompactionCutPoint(sourceText);
    if (!sourceEntries || !cut) return false;
    preparation.cut = cut;
    const directory = dirname(file);
    const store: SessionStore = {
      load: async () => sourceEntries.map((entry) => ({ ...entry, type: String(entry.type) })),
      append: async (key, entries) => {
        const copy = claudeCopyEntries(entries, sourceEntries, cut);
        const copyFile = join(directory, `${key.sessionId}.jsonl`);
        preparation.copyId = key.sessionId;
        preparation.copiedCut = copy.copiedCut;
        await writeFile(copyFile, `${copy.entries.map((entry) => JSON.stringify(entry)).join("\n")}\n`, {
          flag: "wx",
          mode: 0o600,
        });
        preparation.copyFile = copyFile;
      },
    };
    const forked = yield* providerCall(() =>
      forkSession(preparation.sourceId, { upToMessageId: cut, title: CLAUDE_COMPACTION_TITLE, sessionStore: store }),
    );
    const { copyFile, copiedCut } = preparation;
    if (forked.sessionId !== preparation.copyId || !copyFile || !copiedCut) return false;
    const copyTokens = yield* this.#compactCopy(runtime.queryOptions, forked.sessionId);
    if (copyTokens === null) return false;
    const copyText = yield* providerCall(() => readFile(copyFile, "utf8"));
    const matches = claudePreparedCompactionTail({
      source: sourceText,
      copy: copyText,
      sourceSessionId: preparation.sourceId,
      copySessionId: forked.sessionId,
      cutPoint: cut,
      copiedCut,
      newUuid: randomUUID,
    });
    if (!matches) return false;
    preparation.copyTokens = copyTokens;
    preparation.copyBytes = Buffer.byteLength(copyText);
    return true;
  });

  readonly #compactCopy = Effect.fn("ClaudeAgentClient.compactCopy")(
    function* (this: ClaudeAgentClient, live: Options, copyId: string) {
      const {
        sessionId: _sessionId,
        title: _title,
        resumeSessionAt: _resumeSessionAt,
        resumeDropsTurn: _resumeDropsTurn,
        canUseTool: _canUseTool,
        onElicitation: _onElicitation,
        hooks: _hooks,
        mcpServers: _mcpServers,
        promptSuggestions: _promptSuggestions,
        includePartialMessages: _includePartialMessages,
        extraArgs,
        ...options
      } = live;
      const { "mcp-config": _mcpConfig, ...args } = extraArgs ?? {};
      const input = new AsyncMessageQueue();
      const claudeQuery = yield* Effect.acquireRelease(
        providerSync(() =>
          this.#createQuery({
            prompt: input,
            options: {
              ...options,
              ...(Object.keys(args).length > 0 ? { extraArgs: args } : {}),
              resume: copyId,
              persistSession: true,
              mcpServers: {},
            },
          }),
        ),
        (opened) =>
          Effect.sync(() => {
            input.close();
            opened.close();
          }),
      );
      input.push({
        type: "user",
        message: { role: "user", content: CLAUDE_COMPACT_COMMAND },
        parent_tool_use_id: null,
        uuid: randomUUID(),
        session_id: copyId,
      });
      const iterator = claudeQuery[Symbol.asyncIterator]();
      let postTokens: number | null = null;
      let compacted = false;
      let failed = false;
      for (;;) {
        const next = yield* providerCall(() => iterator.next());
        if (next.done) break;
        const message = next.value;
        if (message.type === "system" && message.subtype === "compact_boundary") {
          compacted = true;
          postTokens = numberValue(getRecord(message, "compact_metadata")?.post_tokens);
        }
        if (message.type === "system" && message.subtype === "status" && message.compact_result === "failed")
          failed = true;
        if (message.type === "result") break;
      }
      if (!compacted || failed) return null;
      const usage = claudeQuery.getContextUsage
        ? yield* providerCall(() => claudeQuery.getContextUsage?.({ detail: "summary" })).pipe(
            Effect.timeoutOrElse({ duration: CLAUDE_COPY_EXIT_WAIT, orElse: () => Effect.succeed(null) }),
            Effect.orElseSucceed(() => null),
          )
        : null;
      input.close();
      yield* providerCall(async () => {
        for (;;) if ((await iterator.next()).done) return;
      }).pipe(Effect.timeoutOrElse({ duration: CLAUDE_COPY_EXIT_WAIT, orElse: () => Effect.void }), Effect.ignore);
      return (isRecord(usage) ? numberValue(usage.totalTokens) : null) ?? postTokens;
    },
    Effect.scoped,
    Effect.timeoutOrElse({ duration: CLAUDE_COPY_COMPACTION_TIMEOUT, orElse: () => Effect.succeed(null) }),
  );

  readonly #deleteCopy = Effect.fn("ClaudeAgentClient.deleteCopy")(
    function* (preparation: ClaudePreparedCompaction) {
      const file = preparation.copyFile;
      if (!file) return;
      const text = yield* providerCall(() => readFile(file, "utf8"));
      if (!isUnusedClaudeCompaction(text)) return;
      yield* providerCall(() => rm(file, { force: true }));
      yield* providerCall(() => rm(file.slice(0, -".jsonl".length), { recursive: true, force: true }));
    },
    (effect) => Effect.ignore(effect),
  );

  #turnActiveError(turn: ActiveTurn): Error {
    return turn.unprompted
      ? new ProviderTurnActiveError("Claude")
      : new Error("The Claude thread already has an active turn.");
  }

  #beginTurn(runtime: ThreadRuntime, turnId: string, unprompted: boolean): ActiveTurn {
    const turn: ActiveTurn = {
      id: turnId,
      itemId: `${turnId}:assistant`,
      reasoningItemId: `${turnId}:reasoning`,
      text: "",
      seenText: "",
      publishedText: "",
      lastNarration: null,
      narrationCount: 0,
      thinkingBoundary: false,
      continuesCutReply: false,
      modelStep: "idle",
      heldSteers: [],
      stopHookBlocked: false,
      thinking: "",
      thinkingStarted: false,
      thinkingBlocks: new Map<string, string>(),
      thinkingTail: null,
      thinkingSnapshotCounts: new Map<string, number>(),
      thinkingSnapshots: new Set<string>(),
      assistantMessages: new Map<string, string>(),
      requestUsage: new Map(),
      toolCalls: new Map(),
      usageLimit: null,
      ranTools: false,
      authenticationFailed: false,
      accessDenied: false,
      balanceSpent: false,
      billingFailed: false,
      modelNotFound: false,
      retrying: false,
      retryStartedAt: 0,
      retryAttempts: 0,
      sandboxBlockedWarned: false,
      unprompted,
      prompt: null,
      messageIds: new Set<string>(),
      untakenSteerIds: new Set<string>(),
      hostToolCalls: new Set<AbortController>(),
      promptStarted: false,
      lastActivityAt: Date.now(),
      stalled: false,
      hostCallsStoppedAt: null,
      hostRequests: 0,
      personRequests: 0,
      stopRequested: false,
      refusedPrompt: null,
      clearedConversation: false,
    };
    const continues =
      unprompted && !runtime.endedTaskTurns.includes(null) ? runtime.endedTaskTurns.filter(isString) : [];
    const taskReports = continues.length > 0 ? runtime.endedTaskReports : [];
    runtime.endedTaskTurns = [];
    runtime.endedTaskReports = [];
    if (!unprompted) runtime.subagentLimit = null;
    runtime.activeTurn = turn;
    runtime.nextTurnId = null;
    runtime.awaitsResultTurn = false;
    runtime.unreportedTasks = [];
    startClaudePlanTurn(runtime.plan);
    this.#threads.holdForTurn(runtime);
    this.emit("notification", {
      method: "turn/started",
      params: {
        threadId: runtime.id,
        turn: { id: turnId, status: "inProgress" },
        ...(unprompted ? { unprompted } : {}),
        ...(continues.length > 0 ? { continues } : {}),
        ...(taskReports.length > 0 ? { taskReports } : {}),
      },
    });
    return turn;
  }

  #noteEndedTask(runtime: ThreadRuntime, message: ClaudeStreamMessage, taskId: string, origin: string | null): void {
    const turn = runtime.activeTurn;
    const report = endedBackgroundTaskReport(runtime.subagents, message, taskId);
    if (!turn) {
      runtime.endedTaskTurns.push(origin);
      if (origin !== null && report !== null) runtime.endedTaskReports.push({ origin, text: report });
      if (isString(message.run_id))
        runtime.nextTurnId = claudeTaskTurnId(
          isString(message.session_id) ? message.session_id : runtime.id,
          taskId,
          message.run_id,
        );
    } else if (turn.unprompted && origin !== turn.id)
      this.emit("notification", {
        method: "openbot/turn-continues",
        params: { threadId: runtime.id, turnId: turn.id, continues: origin, ...(report ? { report } : {}) },
      });
  }

  #holdSubagentLimit(runtime: ThreadRuntime, message: ClaudeStreamMessage): void {
    const text = messageText(message.message);
    const refusal = claudeUsageLimitRefusal(message);
    if (isSpentBalanceDiagnostic(text) || (!refusal && !isPlanLimitDiagnostic(text))) return;
    if (runtime.activeTurn && !runtime.activeTurn.unprompted) return;
    runtime.subagentLimit = {
      resetsAt: refusal?.resetsAt ?? null,
      text: text || sourceText("error.provider.usageLimitReached"),
    };
  }

  #outputTurn(runtime: ThreadRuntime): ActiveTurn {
    return runtime.activeTurn ?? this.#beginTurn(runtime, runtime.nextTurnId ?? randomUUID(), true);
  }

  readonly #steerTurnEffect = Effect.fn("ClaudeAgentClient.steerTurn")(function* (
    this: ClaudeAgentClient,
    params: unknown,
  ): Effect.fn.Return<{ turnId: string }, ProviderClientOperationError> {
    const threadId = yield* providerSync(() => requiredString(params, "threadId"));
    const expectedTurnId = yield* providerSync(() => requiredString(params, "expectedTurnId"));
    const runtime = this.#threads.get(threadId);
    if (!runtime?.activeTurn || runtime.activeTurn.id !== expectedTurnId) {
      return yield* providerFailure(new Error(sourceText("error.backend.steerTurnChanged")));
    }
    return yield* runtime.steers.withPermit(this.#takeSteer(runtime, threadId, expectedTurnId, params));
  });

  readonly #takeSteer = Effect.fn("ClaudeAgentClient.takeSteer")(function* (
    this: ClaudeAgentClient,
    runtime: ThreadRuntime,
    threadId: string,
    expectedTurnId: string,
    params: unknown,
  ): Effect.fn.Return<{ turnId: string }, ProviderClientOperationError> {
    const expectedTurn = Effect.suspend(() =>
      runtime.activeTurn?.id === expectedTurnId
        ? Effect.succeed(runtime.activeTurn)
        : providerFailure(new Error(sourceText("error.backend.steerTurnChanged"))),
    );
    const waitsForRunningTools = isRecord(params) && params.waitsForRunningTools === true;
    const movingTurn = yield* expectedTurn;
    const tasks =
      !waitsForRunningTools && movingTurn.personRequests === 0 && runtime.query.backgroundTasks
        ? this.#tasksToBackground(runtime, movingTurn)
        : null;
    if (tasks) yield* this.#backgroundTasks(runtime, tasks.toolUseIds);
    const turn = yield* expectedTurn;
    const clientId = getString(params, "clientUserMessageId");
    const messageId = promptUuid(runtime, clientId);
    takePrompt(runtime, messageId);
    turn.messageIds.add(messageId);
    if (clientId) runtime.unreadSteers.set(messageId, { deliveryId: clientId, turnId: turn.id });
    const text = readInputText(params);
    const steer: SDKUserMessage = {
      type: "user",
      message: {
        role: "user",
        content:
          tasks?.bash && !text.startsWith("/")
            ? [
                { type: "text", text: BASH_STEER_NOTE },
                { type: "text", text },
              ]
            : text,
      },
      parent_tool_use_id: null,
      uuid: messageId,
      session_id: threadId,
    };
    const interrupts = !waitsForRunningTools && turn.personRequests === 0 && turn.toolCalls.size === 0;
    if (interrupts && turn.modelStep === "reply") turn.heldSteers.push(steer);
    else this.#pushSteer(runtime, steer, interrupts && turn.modelStep === "working" && !runtime.compacting);
    return { turnId: turn.id };
  });

  #tasksToBackground(runtime: ThreadRuntime, turn: ActiveTurn) {
    const toolUseIds: string[] = [];
    let bash = false;
    for (const [toolUseId, call] of turn.toolCalls) {
      if (call.name === "Bash") {
        bash = true;
        if (call.bash === "foreground") toolUseIds.push(toolUseId);
        else call.bash ??= "moveOnStart";
        continue;
      }
      const subagent = subagentFor(runtime.subagents, toolUseId);
      if (subagent?.status === "running" && subagent.background !== true) toolUseIds.push(toolUseId);
    }
    return { toolUseIds, bash };
  }

  readonly #backgroundTasks = Effect.fn("ClaudeAgentClient.backgroundTasks")(function* (
    this: ClaudeAgentClient,
    runtime: ThreadRuntime,
    toolUseIds: string[],
  ) {
    const query = runtime.query;
    if (toolUseIds.length === 0 || !query.backgroundTasks) return;
    const moves = yield* Effect.promise(() =>
      Promise.allSettled(toolUseIds.map((toolUseId) => query.backgroundTasks?.(toolUseId))),
    ).pipe(Effect.timeoutOption(CLAUDE_STEER_BACKGROUND_WAIT_MS));
    if (Option.isNone(moves)) {
      queryLogger.warn("Claude did not move its tasks to the background in time for a steer.", {
        threadId: runtime.id,
      });
      return;
    }
    if (moves.value.some((move) => move.status === "rejected" || move.value === false))
      queryLogger.warn("Claude could not move a task to the background for a steer.", { threadId: runtime.id });
  });

  #pushSteer(runtime: ThreadRuntime, steer: SDKUserMessage, now: boolean): void {
    if (now && steer.uuid) runtime.activeTurn?.untakenSteerIds.add(steer.uuid);
    runtime.input.push(now ? { ...steer, priority: "now" } : steer);
  }

  #releaseHeldSteers(runtime: ThreadRuntime, now: boolean): void {
    const turn = runtime.activeTurn;
    if (!turn) return;
    const held = turn.heldSteers.splice(0);
    if (turn.stopRequested) return;
    const interrupts = now && turn.personRequests === 0 && turn.toolCalls.size === 0 && !runtime.compacting;
    try {
      for (const steer of held) this.#pushSteer(runtime, steer, interrupts);
    } catch {}
  }

  #startModelStep(runtime: ThreadRuntime, step: "working" | "reply", keepsCutReply = true): void {
    const turn = runtime.activeTurn;
    if (!turn || (keepsCutReply && turn.continuesCutReply)) return;
    turn.modelStep = step;
    if (step === "working") this.#releaseHeldSteers(runtime, true);
  }

  readonly #promptLifecycle = Effect.fn("ClaudeAgentClient.promptLifecycle")(function* (
    this: ClaudeAgentClient,
    runtime: ThreadRuntime,
    uuid: unknown,
    state: unknown,
  ) {
    const turn = runtime.activeTurn;
    const prompt = turn?.prompt;
    if (!turn || !prompt || uuid !== prompt.message.uuid) return;
    if (state === "started") turn.promptStarted = true;
    if (state !== "completed" || turn.promptStarted) return;
    if (prompt.retries >= SKIPPED_PROMPT_RETRIES) {
      queryLogger.warn("Claude skipped a message with each new id.", { threadId: runtime.id, retries: prompt.retries });
      yield* this.#completeTurn(runtime, "failed", sourceText("error.provider.acpNoAnswer", { provider: "Claude" }));
      return;
    }
    const retryId = promptUuid(runtime, prompt.requestedId ?? turn.id);
    takePrompt(runtime, retryId);
    prompt.message = { ...prompt.message, uuid: retryId };
    turn.messageIds.add(retryId);
    prompt.retries += 1;
    queryLogger.warn("Claude skipped a message that its session holds, so it goes again with a new id.", {
      threadId: runtime.id,
      retries: prompt.retries,
    });
    try {
      runtime.input.push(prompt.message);
    } catch {}
  });

  readonly #consume = Effect.fn("ClaudeAgentClient.consume")(function* (
    this: ClaudeAgentClient,
    runtime: ThreadRuntime,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    try {
      let complete = false;
      providerResult(
        yield* Effect.result(
          Effect.acquireUseRelease(
            providerSync(() => runtime.query[Symbol.asyncIterator]()),
            (iterator) =>
              Effect.gen({ self: this }, function* () {
                for (;;) {
                  const next = yield* providerCall(() => iterator.next());
                  if (next.done) {
                    complete = true;
                    break;
                  }
                  yield* this.#handleMessage(runtime, next.value);
                }
              }),
            (iterator) => (complete ? Effect.void : providerCall(() => iterator.return?.()).pipe(Effect.asVoid)),
          ),
        ),
      );
      if (this.#running && this.#threads.get(runtime.id) === runtime && !runtime.verifyingDrop) {
        this.#fail(new Error("Claude session stream ended unexpectedly."));
      }
    } catch (caught) {
      if (!this.#running || this.#threads.get(runtime.id) !== runtime || runtime.verifyingDrop) return;
      yield* this.#endFailedQuery(runtime, runtime.stderr.addTo(caught));
    }
  });

  readonly #endFailedQuery = Effect.fn("ClaudeAgentClient.endFailedQuery")(function* (
    this: ClaudeAgentClient,
    runtime: ThreadRuntime,
    error: unknown,
  ) {
    if (reportsMissingClaudeSession(error)) this.#missingSessions.add(runtime.id);
    const noSandbox = CLAUDE_SANDBOX_UNAVAILABLE.test(String(error));
    if (!noSandbox && !runtime.answered) {
      if (runtime.activeTurn) yield* this.#completeTurn(runtime, "failed", error);
      this.#fail(error instanceof Error ? error : new Error(String(error)));
      return;
    }
    queryLogger.warn(
      noSandbox ? "Claude cannot start its sandbox for a Workspace only thread." : "A Claude query failed.",
      { threadId: runtime.id, error: redactText(String(error)) },
    );
    const lost = lostBackgroundWork(runtime);
    if (lost) this.#lostWork.set(runtime.id, { runtime, work: lost });
    if (noSandbox && !runtime.config.persistSession && !runtime.activeTurn) this.#sandboxlessThreads.add(runtime.id);
    yield* runtime.config.persistSession
      ? this.#threads.releaseNow(runtime)
      : Effect.forkIn(this.#threads.close(runtime), this.#scope, { startImmediately: true });
    const turn = runtime.activeTurn;
    if (!turn) return;
    for (const [toolCallId, { name }] of turn.toolCalls) this.#emitToolCall(runtime, toolCallId, name, true);
    turn.toolCalls.clear();
    yield* this.#completeTurn(runtime, "failed", error, true);
  });

  #emitTurnProgress(runtime: ThreadRuntime, turn: ActiveTurn, detail: string, retry?: TurnRetryWait): void {
    this.emit("notification", {
      method: "openbot/turn-progress",
      params: { threadId: runtime.id, turnId: turn.id, detail, ...(retry ? { retry } : {}) },
    });
  }

  #fail(error: Error): void {
    if (!this.#running) return;
    this.#running = false;
    this.emit("exit", error);
  }

  readonly #handleMessage = Effect.fn("ClaudeAgentClient.handleMessage")(function* (
    this: ClaudeAgentClient,
    runtime: ThreadRuntime,
    message: ClaudeStreamMessage,
  ) {
    if (message.type === "prompt_suggestion") {
      this.#suggestNextPrompt(runtime, message.suggestion);
      return;
    }
    runtime.lastOutputAt = Date.now();
    if (runtime.activeTurn && !isToolHeartbeat(message)) {
      runtime.activeTurn.lastActivityAt = runtime.lastOutputAt;
      runtime.activeTurn.hostCallsStoppedAt = null;
    }
    runtime.answered = true;
    if (!message.parent_tool_use_id) for (const uuid of takenMessageIds(message)) runtime.unreadSteers.delete(uuid);
    if (message.type === "command_lifecycle") {
      if (message.state === "started" && isString(message.command_uuid))
        runtime.unreadSteers.delete(message.command_uuid);
      yield* this.#promptLifecycle(runtime, message.command_uuid, message.state);
      return;
    }
    if (
      runtime.activeTurn &&
      message.parent_tool_use_id === null &&
      (message.type === "stream_event" || message.type === "assistant")
    )
      runtime.activeTurn.promptStarted = true;
    if (message.type === "assistant") {
      if (runtime.activeTurn && (message.parent_tool_use_id !== null || !message.uuid))
        recordClaudeRequest(runtime.activeTurn, message.message);
      const cacheTtl = message.parent_tool_use_id ? null : claudeCacheWriteTtlMs(message.message);
      if (cacheTtl !== null) this.#cacheTtls.set(runtime.id, cacheTtl);
      if (!message.parent_tool_use_id && runtime.activeTurn && !runtime.compacting)
        this.#emitLiveContextUsage(runtime, message.message);
    }
    if (message.type === "system" && message.subtype === "init") {
      if (Array.isArray(message.capabilities))
        runtime.cancelsQueuedOnStop = message.capabilities.includes("interrupt_cancel_queued_v1");
      yield* this.#reportFailedMcpServers(runtime, message);
    }
    if (message.type === "system" && message.subtype === "status") {
      const status =
        message.status === "compacting"
          ? "running"
          : message.compact_result === "success"
            ? "completed"
            : message.compact_result === "failed"
              ? "failed"
              : null;
      if (status) runtime.compacting = status === "running";
      if (status)
        this.emit("notification", { method: "openbot/context-compaction", params: { threadId: runtime.id, status } });
      return;
    }
    if (message.type === "system" && message.subtype === "model_refusal_no_fallback") {
      if (runtime.activeTurn && isString(message.refused_user_message_uuid))
        runtime.activeTurn.refusedPrompt = message.refused_user_message_uuid;
      return;
    }
    if (message.type === "system" && message.subtype === "api_retry") {
      const turn = runtime.activeTurn;
      if (!turn || typeof message.attempt !== "number" || typeof message.max_retries !== "number") return;
      const now = Date.now();
      if (!turn.retrying) turn.retryStartedAt = now;
      turn.retrying = true;
      turn.retryAttempts = message.attempt;
      const wait: TurnRetryWait = {
        attempt: message.attempt,
        maxAttempts: message.max_retries,
        nextAttemptAt:
          now + (typeof message.retry_delay_ms === "number" ? Math.max(0, Math.round(message.retry_delay_ms)) : 0),
        startedAt: turn.retryStartedAt,
      };
      this.#emitTurnProgress(
        runtime,
        turn,
        sourceText(
          message.error_status === null && !message.no_response
            ? "status.provider.retryUnreachable"
            : "status.provider.retryServerError",
          {
            provider: "Claude",
            attempt: message.attempt,
            maxAttempts: message.max_retries,
          },
        ),
        isTurnRetryWait(wait) ? wait : undefined,
      );
      return;
    }
    if (
      (message.type === "stream_event" || message.type === "assistant") &&
      !message.error &&
      runtime.activeTurn?.retrying
    ) {
      runtime.activeTurn.retrying = false;
      this.#emitTurnProgress(
        runtime,
        runtime.activeTurn,
        sourceText("status.provider.retryRecovered", { provider: "Claude" }),
      );
    }
    if (message.type === "system" && message.subtype === "background_tasks_changed") {
      const before = runtime.backgroundTasks;
      const tasks = Array.isArray(message.tasks)
        ? message.tasks.filter((task) => !(isRecord(task) && task.ambient === true))
        : [];
      runtime.backgroundTasks = tasks.length;
      const roster = tasks.flatMap(claudeBackgroundTask);
      if (!runtime.activeTurn)
        runtime.unreportedTasks.push(
          ...runtime.backgroundRoster.filter((task) => !roster.some(({ id }) => id === task.id)),
        );
      runtime.backgroundRoster = roster;
      if (before > 0 !== runtime.backgroundTasks > 0 || runtime.backgroundTasks > before)
        this.#emitBackgroundWork(runtime);
      if (!runtime.activeTurn) {
        if (before === 0 && runtime.backgroundTasks > 0) this.#threads.holdForTurn(runtime);
        else if (before > 0 && runtime.backgroundTasks === 0) {
          runtime.awaitsResultTurn = true;
          this.#threads.awaitOwnTurn(runtime);
        }
      }
      return;
    }
    if (message.type === "system" && message.subtype?.startsWith("task_") && isString(message.task_id)) {
      const turn = runtime.activeTurn;
      if (message.subtype === "task_started") {
        if (turn && isString(message.tool_use_id)) {
          const call = turn.toolCalls.get(message.tool_use_id);
          if (call?.name === "Bash") {
            const moveOnStart = call.bash === "moveOnStart";
            call.bash = message.is_backgrounded ? "background" : "foreground";
            if (moveOnStart && call.bash === "foreground" && !turn.stopRequested && turn.personRequests === 0)
              yield* Effect.forkIn(this.#backgroundTasks(runtime, [message.tool_use_id]), this.#scope, {
                startImmediately: true,
              });
          }
        }
        const origin = startedTaskOrigin(runtime.taskTurns, message, turn);
        if (origin !== undefined) runtime.taskTurns.set(message.task_id, origin);
      } else if (message.subtype === "task_notification") {
        const owner = runtime.taskTurns.get(message.task_id);
        runtime.taskTurns.delete(message.task_id);
        if (owner !== SUBAGENT_OWNED_TASK) this.#noteEndedTask(runtime, message, message.task_id, owner ?? null);
      }
    }
    if (message.type === "system" && message.subtype?.startsWith("task_")) {
      this.#emitSubagents(runtime, foldClaudeTaskMessage(runtime.subagents, message, new Date().toISOString()));
      return;
    }
    if (message.type === "conversation_reset") {
      this.#turnContext.resend(runtime.id);
      const turn = runtime.activeTurn;
      if (turn && message.trigger === "clear" && clearsOwnPrompt(turn, message)) turn.clearedConversation = true;
      return;
    }
    if (message.type === "system" && message.subtype === "compact_boundary") {
      runtime.compacting = false;
      this.#turnContext.noteCompaction(runtime.id);
      this.emit("notification", {
        method: "openbot/context-compaction",
        params: {
          threadId: runtime.id,
          status: "completed",
        },
      });
      return;
    }
    if (message.context_usage && !message.parent_tool_use_id && isRecord(message.context_usage)) {
      this.#emitContextUsage(runtime, message.context_usage.total_tokens, message.context_usage.raw_max_tokens);
    }
    if (message.type === "rate_limit_event") {
      const info = message.rate_limit_info;
      if (!isDynamicRecord(info)) return;
      const turn = runtime.activeTurn;
      if (turn && info.status === "rejected") {
        turn.usageLimit = { resetsAt: claudeResetSeconds(info.resetsAt), text: turn.usageLimit?.text ?? null };
      }
      const windows = claudePushedWindows(info);
      if (windows)
        this.emit("notification", {
          method: "account/rateLimits/updated",
          params: { rateLimits: { limitId: "claude", ...windows } },
        });
      return;
    }

    if (
      (message.type === "stream_event" || message.type === "assistant") &&
      !runtime.activeTurn &&
      message.parent_tool_use_id === null &&
      message.user_message_uuid &&
      isUuid(message.user_message_uuid) &&
      !message.resume_reason
    )
      runtime.nextTurnId = message.user_message_uuid;
    else if (
      !runtime.activeTurn &&
      runtime.nextTurnId === null &&
      message.parent_tool_use_id === null &&
      !message.resume_reason &&
      isString(message.session_id)
    ) {
      const apiMessageId = claudeReplyMessageId(message);
      if (apiMessageId) runtime.nextTurnId = claudeWakeTurnId(message.session_id, apiMessageId);
    }
    if (message.type === "stream_event" && message.parent_tool_use_id === null) {
      const event = message.event;
      const delta = isRecord(event) ? event.delta : null;
      const block = isRecord(event) ? event.content_block : null;
      if (isRecord(event) && event.type === "message_start") {
        this.#closeBlockedReply(runtime);
        runtime.streamMessage = { id: getString(event.message, "id"), thinkingBlocks: new Map<number, string>() };
        this.#startModelStep(runtime, "working");
      } else if (isRecord(event) && event.type === "message_delta") {
        const request = runtime.streamMessage.id
          ? runtime.activeTurn?.requestUsage.get(runtime.streamMessage.id)
          : undefined;
        if (request) request.usage = mergedRequestUsage(request.usage, event.usage);
        const stopReason = isRecord(delta) ? delta.stop_reason : null;
        if (runtime.activeTurn && isString(stopReason)) {
          runtime.activeTurn.continuesCutReply = stopReason === "max_tokens";
          if (stopReason !== "max_tokens") {
            runtime.activeTurn.modelStep = "idle";
            this.#releaseHeldSteers(runtime, false);
          }
        }
      } else if (isRecord(event) && event.type === "content_block_start" && isRecord(block) && block.type === "text") {
        this.#startModelStep(runtime, "reply");
      } else if (
        isRecord(event) &&
        event.type === "content_block_start" &&
        isRecord(block) &&
        block.type === "thinking"
      ) {
        this.#startModelStep(runtime, "working");
        this.#streamThinkingBlock(runtime, event.index, true);
        this.#markThinkingBoundary(runtime);
      } else if (
        isRecord(event) &&
        event.type === "content_block_start" &&
        isRecord(block) &&
        block.type === "redacted_thinking"
      ) {
        this.#startModelStep(runtime, "working");
        this.#markThinkingBoundary(runtime);
      } else if (
        isRecord(event) &&
        event.type === "content_block_start" &&
        isRecord(block) &&
        (block.type === "tool_use" || block.type === "server_tool_use" || block.type === "mcp_tool_use")
      ) {
        this.#flushNarration(runtime);
        this.#startModelStep(runtime, "working", false);
      } else if (event && isRecord(event) && event.type === "content_block_delta" && isRecord(delta)) {
        if (delta.type === "text_delta" && isString(delta.text)) {
          const turn = this.#outputTurn(runtime);
          turn.continuesCutReply = false;
          if (turn.modelStep === "idle") turn.modelStep = "reply";
          this.#closeThinkingBoundary(runtime);
          this.#bufferText(runtime, delta.text);
        } else if (delta.type === "thinking_delta" && isString(delta.thinking)) {
          const turn = this.#outputTurn(runtime);
          if (turn.modelStep === "idle") turn.modelStep = "working";
          this.#appendThinking(runtime, this.#streamThinkingBlock(runtime, event.index, false), delta.thinking);
        }
      }
      return;
    }

    if (message.type === "assistant" && message.parent_tool_use_id && message.uuid) {
      if (message.error === "rate_limit") this.#holdSubagentLimit(runtime, message);
      this.#emitSubagents(
        runtime,
        foldClaudeSubagentMessage(runtime.subagents, message.parent_tool_use_id, message.uuid, message.message),
      );
      return;
    }
    if (message.type === "assistant") {
      if (message.parent_tool_use_id !== null || !message.uuid || isClaudeNoResponsePlaceholder(message.message))
        return;
      const turn = this.#outputTurn(runtime);
      recordClaudeRequest(turn, message.message);
      const text = messageText(message.message);
      if (message.error === "rate_limit") {
        const refusal = claudeUsageLimitRefusal(message);
        if (isSpentBalanceDiagnostic(text)) {
          turn.usageLimit = null;
          turn.balanceSpent = true;
        } else if (turn.usageLimit || refusal || isPlanLimitDiagnostic(text)) {
          turn.usageLimit = { resetsAt: refusal?.resetsAt ?? turn.usageLimit?.resetsAt ?? null, text: text || null };
          return;
        }
      }
      if (message.error === "authentication_failed") {
        turn.authenticationFailed = true;
        if (CLAUDE_ACCESS_DENIED.test(text)) turn.accessDenied = true;
        queryLogger.warn("Claude refused the sign-in of a turn.", { error: redactText(text) });
      }
      if (message.error === "billing_error") turn.billingFailed = true;
      if (message.error === "model_not_found") turn.modelNotFound = true;
      if (message.error && message.error !== "max_output_tokens") return;
      this.#closeBlockedReply(runtime);
      const thinking = messageThinking(message.message);
      if (thinking) {
        const before = textBeforeThinking(message.message);
        if (before) {
          turn.assistantMessages.set(message.uuid, before);
          const upToBoundary = [...turn.assistantMessages.values()].join("");
          this.#reconcileText(runtime, upToBoundary);
          this.#flushNarration(runtime);
        }
      }
      if (!turn.thinkingSnapshots.has(message.uuid)) {
        turn.thinkingSnapshots.add(message.uuid);
        const messageId = getString(message.message, "id") ?? message.uuid;
        for (const blockText of messageThinkingBlocks(message.message)) {
          const ordinal = turn.thinkingSnapshotCounts.get(messageId) ?? 0;
          turn.thinkingSnapshotCounts.set(messageId, ordinal + 1);
          if (blockText) this.#setThinkingBlock(runtime, `${messageId}:thinking:${ordinal}`, blockText, false);
        }
      }
      if (text) {
        turn.assistantMessages.set(message.uuid, text);
        this.#reconcileText(runtime, [...turn.assistantMessages.values()].join(""));
      }
      const toolCalls = messageToolCalls(message.message);
      if (toolCalls.length > 0) {
        turn.ranTools = true;
        this.#flushNarration(runtime);
      }
      for (const toolCall of toolCalls) {
        if (turn.toolCalls.has(toolCall.id)) continue;
        const name = claudeBridgedToolName(toolCall.name, toolCall.input);
        turn.toolCalls.set(toolCall.id, { name, input: completedToolInput(toolCall.input) });
        this.#emitToolCall(runtime, toolCall.id, name, false, toolCall.input);
        const plan = foldClaudePlanCall(runtime.plan, toolCall);
        if (plan === UNTRACKED_CLAUDE_PLAN) this.#emitUntrackedPlan(runtime);
        else if (plan) this.#emitPlan(runtime, plan);
        this.#emitSubagents(
          runtime,
          foldClaudeSubagentCall(runtime.subagents, turn.id, toolCall, new Date().toISOString()),
        );
      }
      return;
    }

    if (message.type === "user") {
      const turn = runtime.activeTurn;
      if (!turn) return;
      if (!message.parent_tool_use_id && messageText(message.message).startsWith(CLAUDE_STOP_HOOK_FEEDBACK))
        turn.stopHookBlocked = true;
      for (const { id: toolCallId, text, isError } of messageToolResults(message.message)) {
        if (!message.parent_tool_use_id) {
          foldClaudePlanResult(runtime.plan, toolCallId, message.tool_use_result, text);
          this.#emitSubagents(
            runtime,
            foldClaudeSubagentResult(
              runtime.subagents,
              toolCallId,
              message.tool_use_result,
              isError,
              text,
              new Date().toISOString(),
            ),
          );
        }
        const call = turn.toolCalls.get(toolCallId);
        if (!call) continue;
        turn.toolCalls.delete(toolCallId);
        if (turn.toolCalls.size === 0) turn.modelStep = "working";
        this.#emitToolCall(
          runtime,
          toolCallId,
          call.name,
          true,
          call.input,
          isError ? text : null,
          isError ? null : text,
        );
        if (
          isError &&
          call.name === "Bash" &&
          runtime.config.workspaceOnly &&
          !turn.sandboxBlockedWarned &&
          CLAUDE_SANDBOX_BLOCKED.test(text)
        ) {
          turn.sandboxBlockedWarned = true;
          queryLogger.warn("The Claude sandbox cannot start the agent's commands.");
          this.emit("notification", {
            method: "warning",
            params: { threadId: runtime.id, turnId: turn.id, message: sourceText("error.agent.claudeSandboxBlocked") },
          });
        }
      }
      return;
    }

    if (message.type !== "result") return;
    runtime.nextTurnId = null;
    if (!runtime.activeTurn) runtime.lastCompletedTurnId = null;
    if (runtime.activeTurn) {
      runtime.activeTurn.modelStep = "idle";
      this.#releaseHeldSteers(runtime, false);
    }
    const fastModeDisabledReason =
      runtime.appliedFastMode && isString(message.fast_mode_disabled_reason) ? message.fast_mode_disabled_reason : null;
    if (fastModeDisabledReason && fastModeDisabledReason !== runtime.fastModeDisabledReason) {
      queryLogger.warn("Claude ran a fast mode turn at the standard speed.", { reason: fastModeDisabledReason });
      const warning = claudeFastModeWarning(fastModeDisabledReason);
      if (warning && runtime.activeTurn) {
        this.emit("notification", {
          method: "warning",
          params: { threadId: runtime.id, turnId: runtime.activeTurn.id, message: warning },
        });
        runtime.fastModeDisabledReason = fastModeDisabledReason;
      }
    } else runtime.fastModeDisabledReason = fastModeDisabledReason;
    if (
      message.subtype === "success" &&
      message.total_cost_usd !== undefined &&
      message.total_cost_usd < runtime.usageCost
    )
      runtime.usageCounterId = randomUUID();
    if (message.subtype === "success" || (message.total_cost_usd ?? 0) > runtime.usageCost)
      runtime.usageCost = message.total_cost_usd ?? runtime.usageCost;
    if (runtime.activeTurn && message.modelUsage) {
      this.emit("notification", {
        method: "openbot/usage",
        params: {
          threadId: runtime.id,
          turnId: runtime.activeTurn.id,
          counterId: runtime.usageCounterId,
          modelRequests: runtime.activeTurn.requestUsage.size,
          modelUsage: message.modelUsage,
          ...(runtime.resumedUsage
            ? { turnModelUsage: claudeTurnModelUsage(runtime.activeTurn.requestUsage.values()) }
            : {}),
        },
      });
      runtime.resumedUsage = false;
    }
    runtime.activeTurn?.requestUsage.clear();
    const fallback = message.subtype === "success" ? message.result : "";
    const errors = message.errors ?? [];
    const interrupted =
      message.terminal_reason === "aborted_streaming" ||
      message.terminal_reason === "aborted_tools" ||
      errors.some((error) => /interrupt|abort/i.test(error));
    const turn = runtime.activeTurn;
    if (turn?.prompt && !interrupted && isOtherTurnResult(message, turn.messageIds)) {
      queryLogger.info("Claude ended a turn of its own before the message's turn.", { threadId: runtime.id });
      return;
    }
    if (turn && message.subtype === "success" && message.local_command === "clear" && clearsOwnPrompt(turn, message))
      turn.clearedConversation = true;
    if (turn) for (const uuid of takenMessageIds(message)) turn.untakenSteerIds.delete(uuid);
    if (turn && interrupted && !turn.stopRequested && turn.untakenSteerIds.size > 0) {
      for (const [toolCallId, { name }] of turn.toolCalls) {
        this.#emitToolCall(runtime, toolCallId, name, true);
      }
      turn.toolCalls.clear();
      for (const hostToolCall of turn.hostToolCalls) hostToolCall.abort();
      turn.hostToolCalls.clear();
      this.#flushNarration(runtime);
      queryLogger.info("Claude stopped a model step to take a steered message.", { threadId: runtime.id });
      return;
    }
    if (turn?.stopRequested || (!turn?.unprompted && takenMessageIds(message).length === 0))
      runtime.unreadSteers.clear();
    const apiError = message.subtype === "success" && message.is_error === true;
    if (turn) {
      for (const [toolCallId, { name }] of turn.toolCalls) {
        this.#emitToolCall(runtime, toolCallId, name, true);
      }
      turn.toolCalls.clear();
      const limitError = apiError && (message.api_error_status == null || message.api_error_status === 429);
      const held = turn.unprompted ? runtime.subagentLimit : null;
      if (turn.unprompted) runtime.subagentLimit = null;
      const subagentLimit =
        held &&
        (held.resetsAt ?? Number.POSITIVE_INFINITY) * 1_000 > Date.now() &&
        turn.usageLimit?.text == null &&
        !turn.seenText &&
        !fallback &&
        !turn.ranTools &&
        !turn.balanceSpent &&
        !turn.billingFailed &&
        !turn.authenticationFailed &&
        message.subtype === "success" &&
        (!apiError || limitError)
          ? held
          : null;
      const limit = subagentLimit
        ? { resetsAt: subagentLimit.resetsAt ?? turn.usageLimit?.resetsAt ?? null, text: subagentLimit.text }
        : turn.usageLimit;
      if (
        limit &&
        !interrupted &&
        (limit.text !== null || limitError) &&
        !isSpentBalanceDiagnostic(limit.text ?? `${errors.join("\n")}\n${fallback}`)
      ) {
        this.emit("notification", {
          method: USAGE_LIMIT_METHOD,
          params: { threadId: runtime.id, turnId: turn.id, resetsAt: limit.resetsAt },
        });
        this.#reconcileText(runtime, [...turn.assistantMessages.values()].join(""));
        yield* this.#completeTurn(
          runtime,
          "failed",
          limit.text ?? (errors.join("\n") || fallback || sourceText("error.provider.usageLimitReached")),
        );
        return;
      }
      this.#reconcileText(runtime, [...turn.assistantMessages.values()].join(""));
      const structured =
        runtime.config.outputSchema && message.subtype === "success" && message.structured_output !== undefined
          ? JSON.stringify(message.structured_output)
          : null;
      if (structured !== null && !apiError) this.#bufferText(runtime, structured);
      else if (!turn.seenText && fallback && fallback !== CLAUDE_NO_RESPONSE_TEXT && !apiError)
        this.#bufferText(runtime, fallback);
    }
    const endedOnAdvisor = !interrupted && endedOnAdvisorResult(message);
    if (endedOnAdvisor) queryLogger.info("Claude ended a turn on an advisor result.", { threadId: runtime.id });
    const status = interrupted
      ? "interrupted"
      : (message.subtype === "success" && !apiError) || endedOnAdvisor
        ? "completed"
        : "failed";
    yield* this.#completeTurn(
      runtime,
      status,
      endedOnAdvisor ? null : errors.length > 0 ? errors.join("\n") : apiError ? fallback : null,
    );
    const contextRequest = ++runtime.contextRequest;
    if (runtime.query.getContextUsage)
      yield* Effect.forkIn(
        providerCall(() => runtime.query.getContextUsage?.({ detail: "summary" })).pipe(
          Effect.timeout("2 seconds"),
          Effect.tap((usage) =>
            Effect.sync(() => {
              if (
                this.#threads.get(runtime.id) !== runtime ||
                runtime.contextRequest !== contextRequest ||
                runtime.activeTurn ||
                !isRecord(usage)
              )
                return;
              this.#noteTurnEndUsage(runtime.id, contextRequest, usage);
              this.#emitContextUsage(runtime, usage.totalTokens, usage.rawMaxTokens, claudeContextCategories(usage));
            }),
          ),
          Effect.ignore,
        ),
        this.#scope,
      );
  });

  #emitContextUsage(
    runtime: ThreadRuntime,
    used: unknown,
    window: unknown,
    categories?: AgentContextCategoryUsage[],
  ): void {
    if (
      typeof used !== "number" ||
      !Number.isFinite(used) ||
      used < 0 ||
      typeof window !== "number" ||
      !Number.isFinite(window) ||
      window <= 0
    )
      return;
    runtime.contextBaseline = { usedTokens: used, windowTokens: window, categories };
    this.#sendContextUsage(runtime, used, window, categories);
  }

  #emitLiveContextUsage(runtime: ThreadRuntime, reply: unknown): void {
    const baseline = runtime.contextBaseline;
    const messageId = getString(reply, "id");
    if (!baseline || !messageId || getString(reply, "model") === "<synthetic>" || !isRecord(reply)) return;
    const used = claudeRequestContextTokens(reply.usage);
    if (used === null) return;
    const live = runtime.liveContext;
    if (live?.messageId === messageId && used <= live.usedTokens) return;
    runtime.liveContext = { messageId, usedTokens: used };
    runtime.contextRequest += 1;
    this.#sendContextUsage(runtime, used, baseline.windowTokens, liveContextCategories(baseline, used));
  }

  #sendContextUsage(
    runtime: ThreadRuntime,
    used: number,
    window: number,
    categories: AgentContextCategoryUsage[] | undefined,
  ): void {
    this.emit("notification", {
      method: "thread/tokenUsage/updated",
      params: {
        threadId: runtime.id,
        tokenUsage: {
          last: { totalTokens: used },
          modelContextWindow: window,
          estimated: true,
          ...(categories ? { categories } : {}),
        },
      },
    });
  }

  #emitToolCall(
    runtime: ThreadRuntime,
    id: string,
    name: string,
    completed: boolean,
    input?: unknown,
    failure: string | null = null,
    output: string | null = null,
  ): void {
    const turn = runtime.activeTurn;
    if (!turn) return;
    const bridged = name === "mcp__openbot__tool_call" && isRecord(input) && input.name === "openbot.send_message";
    const message = name === "mcp__openbot__send_message" ? input : bridged ? input.arguments : undefined;
    const recipients =
      isRecord(message) && Array.isArray(message.recipientAgentIds)
        ? { recipientAgentIds: message.recipientAgentIds }
        : null;
    this.emit("notification", {
      method: completed ? "item/completed" : "item/started",
      params: {
        threadId: runtime.id,
        turnId: turn.id,
        filePaths:
          ["Read", "Write", "Edit", "MultiEdit"].includes(name) &&
          isRecord(input) &&
          typeof input.file_path === "string"
            ? [input.file_path]
            : undefined,
        folderPaths:
          completed && failure === null && ["Glob", "Grep", "LS"].includes(name) && isRecord(input)
            ? [input.path].filter((path) => typeof path === "string")
            : undefined,
        item: {
          id,
          type: "toolCall",
          name,
          status: completed ? (failure === null ? "completed" : "failed") : "in_progress",
          ...(completed && failure ? { error: textEnds(failure) } : {}),
          ...(completed && !failure && output ? { output: textEnds(output) } : {}),
          ...(name === "Skill" && isRecord(input) && typeof input.skill === "string"
            ? { skill: input.skill.slice(0, INPUT_LIMITS.identifier) }
            : {}),
          ...(!completed && LABELLED_TOOLS.has(name) && isRecord(input) && typeof input.description === "string"
            ? { description: input.description.slice(0, TOOL_DESCRIPTION_LIMIT) }
            : {}),
          ...(completed ? {} : claudeStepTarget(name, input)),
          ...(name === "Bash" && isRecord(input) && typeof input.command === "string"
            ? { command: input.command.slice(0, INPUT_LIMITS.messageText) }
            : {}),
          ...(recipients === null
            ? {}
            : { arguments: bridged ? { name: "openbot.send_message", arguments: recipients } : recipients }),
        },
      },
    });
  }

  #emitSubagents(runtime: ThreadRuntime, change: SubagentChange | null): void {
    if (!change) return;
    this.emit("notification", {
      method: SUBAGENTS_UPDATED_METHOD,
      params: { threadId: runtime.id, turnId: change.turnId, subagents: change.subagents },
    });
  }

  #emitPlan(runtime: ThreadRuntime, plan: PlanUpdateStep[]): void {
    const turn = runtime.activeTurn;
    if (!turn) return;
    this.emit("notification", {
      method: PLAN_UPDATED_METHOD,
      params: { threadId: runtime.id, turnId: turn.id, explanation: null, plan },
    });
  }

  #emitUntrackedPlan(runtime: ThreadRuntime): void {
    const turn = runtime.activeTurn;
    if (!turn) return;
    this.emit("notification", {
      method: PLAN_UPDATED_METHOD,
      params: { threadId: runtime.id, turnId: turn.id, untracked: true },
    });
  }

  #streamThinkingBlock(runtime: ThreadRuntime, index: unknown, starts: boolean): string {
    const stream = runtime.streamMessage;
    const position = typeof index === "number" ? index : -1;
    const known = stream.thinkingBlocks.get(position);
    if (known && !starts) return known;
    stream.id ??= randomUUID();
    const key = `${stream.id}:thinking:${stream.thinkingBlocks.size}`;
    stream.thinkingBlocks.set(position, key);
    return key;
  }

  #appendThinking(runtime: ThreadRuntime, key: string, delta: string): void {
    const turn = runtime.activeTurn;
    if (!turn || !delta) return;
    const previous = turn.thinkingBlocks.get(key);
    if (previous && key === turn.thinkingTail) {
      turn.thinkingBlocks.set(key, `${previous}${delta}`);
      this.#emitThinking(runtime, delta);
      return;
    }
    this.#setThinkingBlock(runtime, key, `${previous ?? ""}${delta}`, true);
  }

  #setThinkingBlock(runtime: ThreadRuntime, key: string, text: string, streamed: boolean): void {
    const turn = runtime.activeTurn;
    if (!turn || !text || turn.thinkingBlocks.get(key) === text) return;
    const begins = !turn.thinkingBlocks.has(key);
    if (streamed && begins && !turn.continuesCutReply) this.#flushNarration(runtime);
    turn.thinkingBlocks.set(key, text);
    if (begins) turn.thinkingTail = key;
    const thinking = [...turn.thinkingBlocks.values()].join("\n");
    if (thinking.startsWith(turn.thinking)) {
      this.#emitThinking(runtime, thinking.slice(turn.thinking.length));
      return;
    }
    turn.thinking = thinking;
  }

  #emitThinking(runtime: ThreadRuntime, delta: string): void {
    const turn = runtime.activeTurn;
    if (!turn || !delta) return;
    if (!turn.thinkingStarted) {
      turn.thinkingStarted = true;
      this.emit("notification", {
        method: "item/started",
        params: {
          threadId: runtime.id,
          turnId: turn.id,
          item: { id: turn.reasoningItemId, type: "agentMessage", phase: "commentary" },
        },
      });
    }
    turn.thinking += delta;
    this.emit("notification", {
      method: "item/agentMessage/delta",
      params: {
        threadId: runtime.id,
        turnId: turn.id,
        itemId: turn.reasoningItemId,
        delta,
      },
    });
  }

  #bufferText(runtime: ThreadRuntime, delta: string): void {
    const turn = runtime.activeTurn;
    if (!turn || !delta) return;
    turn.text += delta;
    turn.seenText += delta;
  }

  #reconcileText(runtime: ThreadRuntime, completeText: string): void {
    const turn = runtime.activeTurn;
    if (!turn) return;
    if (completeText.startsWith(turn.seenText)) {
      this.#bufferText(runtime, completeText.slice(turn.seenText.length));
      return;
    }
    if (completeText.length === 0) return;
    if (completeText.startsWith(turn.publishedText)) {
      turn.text = completeText.slice(turn.publishedText.length);
      turn.seenText = completeText;
      return;
    }
    this.#correctNarration(runtime, completeText);
  }

  #correctNarration(runtime: ThreadRuntime, completeText: string): void {
    const turn = runtime.activeTurn;
    const last = turn?.lastNarration;
    if (!turn || !last) return;
    const prefix = turn.publishedText.slice(0, turn.publishedText.length - last.text.length);
    if (!completeText.startsWith(prefix)) return;
    const heldBack = turn.text.length > 0 && completeText.endsWith(turn.text) ? turn.text.length : 0;
    const corrected = completeText.slice(prefix.length, completeText.length - heldBack);
    if (!corrected || corrected === last.text) return;
    last.text = corrected;
    turn.publishedText = `${prefix}${corrected}`;
    turn.text = completeText.slice(prefix.length + corrected.length);
    turn.seenText = completeText;
    this.emit("notification", {
      method: "item/completed",
      params: {
        threadId: runtime.id,
        turnId: turn.id,
        item: { id: last.id, type: "agentMessage", phase: "commentary", text: corrected },
      },
    });
  }

  #closeBlockedReply(runtime: ThreadRuntime): void {
    const turn = runtime.activeTurn;
    if (!turn?.stopHookBlocked) return;
    turn.stopHookBlocked = false;
    this.#reconcileText(runtime, [...turn.assistantMessages.values()].join(""));
    this.#flushNarration(runtime);
  }

  #markThinkingBoundary(runtime: ThreadRuntime): void {
    if (runtime.activeTurn && !runtime.activeTurn.continuesCutReply) runtime.activeTurn.thinkingBoundary = true;
  }

  #closeThinkingBoundary(runtime: ThreadRuntime): void {
    const turn = runtime.activeTurn;
    if (!turn?.thinkingBoundary) return;
    turn.thinkingBoundary = false;
    this.#flushNarration(runtime, ":aside");
  }

  #flushNarration(runtime: ThreadRuntime, idSuffix = ""): void {
    const turn = runtime.activeTurn;
    if (!turn?.text) return;
    const text = turn.text;
    const id = `${turn.id}:narration:${turn.narrationCount}${idSuffix}`;
    this.emit("notification", {
      method: "item/completed",
      params: {
        threadId: runtime.id,
        turnId: turn.id,
        item: { id, type: "agentMessage", phase: "commentary", text },
      },
    });
    turn.lastNarration = { id, text };
    turn.narrationCount += 1;
    turn.publishedText += text;
    turn.text = turn.text.slice(text.length);
  }

  #suggestNextPrompt(runtime: ThreadRuntime, suggestion: unknown): void {
    const turnId = runtime.lastCompletedTurnId;
    if (runtime.activeTurn || !turnId || !isString(suggestion)) return;
    runtime.lastCompletedTurnId = null;
    this.emit("notification", {
      method: "openbot/prompt-suggestion",
      params: { threadId: runtime.id, turnId, text: suggestion },
    });
  }

  readonly #completeTurn = Effect.fn("ClaudeAgentClient.completeTurn")(function* (
    this: ClaudeAgentClient,
    runtime: ThreadRuntime,
    status: string,
    error: unknown,
    processEnds = false,
  ) {
    const turn = runtime.activeTurn;
    if (!turn) return;
    if (processEnds) turn.heldSteers.length = 0;
    else this.#releaseHeldSteers(runtime, false);
    if (runtime.compacting && status !== "completed") {
      runtime.compacting = false;
      this.emit("notification", {
        method: "openbot/context-compaction",
        params: { threadId: runtime.id, status: "failed" },
      });
    }
    if (turn.thinkingStarted) {
      this.emit("notification", {
        method: "item/completed",
        params: {
          threadId: runtime.id,
          turnId: turn.id,
          item: { id: turn.reasoningItemId, type: "agentMessage", phase: "commentary", text: turn.thinking },
        },
      });
    }
    this.emit("notification", {
      method: "item/completed",
      params: {
        threadId: runtime.id,
        turnId: turn.id,
        item: { id: turn.itemId, type: "agentMessage", text: turn.text },
      },
    });
    runtime.refusedTurn =
      status === "failed" && turn.refusedPrompt && !turn.ranTools
        ? { turnId: turn.id, promptUuid: turn.refusedPrompt }
        : null;
    if (status === "failed" && error) {
      const blocked = CLAUDE_CLOUDFLARE_BLOCK.test(String(error));
      if (blocked) queryLogger.warn("Cloudflare blocked a Claude request.", { error: redactText(String(error)) });
      const signInFailed = !blocked && (turn.authenticationFailed || CLAUDE_NOT_LOGGED_IN.test(String(error)));
      const billing = turn.billingFailed || (turn.balanceSpent && isBalanceDiagnostic(String(error)));
      const apiKey = this.#usesApiKey();
      const message =
        runtime.customApiHost && (billing || CLAUDE_PAYMENT_REQUIRED.test(String(error)))
          ? sourceText("error.provider.claudeCustomEndpointBilling", {
              host: runtime.customApiHost,
              detail: String(error),
            })
          : claudeTurnError(
              error,
              apiKey,
              !apiKey && runtime.firstPartyApi && this.#onClaudeAccount(),
              Boolean(this.#environment(this.#onApiKey).ANTHROPIC_API_KEY),
              turn.authenticationFailed && !turn.accessDenied,
            );
      const crashed = message === String(error) && claudeProcessExited(error) && classifyFailure(message) === "unknown";
      this.emit("notification", {
        method: "error",
        params: {
          threadId: runtime.id,
          turnId: turn.id,
          message,
          ...(blocked
            ? { causeCode: "provider_unavailable" }
            : signInFailed
              ? { causeCode: "authentication" }
              : billing
                ? { causeCode: "billing" }
                : turn.modelNotFound
                  ? { causeCode: "model_not_found" }
                  : turn.stalled
                    ? { causeCode: "stalled" }
                    : crashed
                      ? { causeCode: "provider_exited" }
                      : {}),
          ...(turn.refusedPrompt ? { contentBlocked: true } : {}),
          ...(turn.retrying && turn.retryAttempts > 0 ? { retryAttempts: turn.retryAttempts } : {}),
        },
      });
    }
    if (status === "failed" || processEnds) this.#turnContext.resend(runtime.id);
    this.#emitSubagents(runtime, endSubagentTurn(runtime.subagents, turn.id, new Date().toISOString()));
    this.emit("notification", {
      method: "turn/completed",
      params: {
        threadId: runtime.id,
        turn: {
          id: turn.id,
          status,
          ...(status === "completed" && turn.clearedConversation ? { handledCommand: true } : {}),
          ...this.#unreadSteersOf(runtime, turn, processEnds),
        },
      },
    });
    runtime.activeTurn = null;
    runtime.lastCompletedTurnId = status === "completed" ? turn.id : null;
    if (runtime.unreadSteers.size > 0) this.#threads.awaitOwnTurn(runtime);
    else yield* this.#threads.markIdle(runtime);
  });

  readonly #readThreadEffect = Effect.fn("ClaudeAgentClient.readThread")(function* (
    this: ClaudeAgentClient,
    threadId: string,
  ): Effect.fn.Return<ThreadResponse, ProviderClientOperationError> {
    const cwd = this.#threads.get(threadId)?.config.cwd ?? this.#threads.released(threadId)?.cwd;
    if (!this.#readSessionMessages) {
      const turns: NonNullable<ThreadResponse["thread"]["turns"]> = [];
      let currentTurn: (typeof turns)[number] | null = null;
      yield* this.readHistory({ threadId, ...(cwd === undefined ? {} : { cwd }), items: "full" }, (fragment) =>
        Effect.sync(() => {
          if (currentTurn?.id === fragment.turnId) {
            currentTurn.items = [...(currentTurn.items ?? []), ...fragment.items];
            return true;
          }
          currentTurn = {
            id: fragment.turnId,
            status: fragment.status ?? "completed",
            ...(fragment.startedAt === undefined ? {} : { startedAt: fragment.startedAt }),
            items: fragment.items,
          };
          turns.unshift(currentTurn);
          return true;
        }),
      );
      return { thread: { id: threadId, turns } };
    }
    const readSessionMessages = this.#readSessionMessages;
    if (!readSessionMessages) return { thread: { id: threadId, turns: [] } };
    const messages = yield* providerCall(() => readSessionMessages(threadId, cwd ? { dir: cwd } : undefined));
    const turns: NonNullable<ThreadResponse["thread"]["turns"]> = [];
    let current: (typeof turns)[number] | null = null;
    let currentThinking: ThreadItem | null = null;
    let currentAnswer: ThreadItem | null = null;
    let skippingCompaction = false;
    for (const message of messages) {
      if (message.parent_tool_use_id) continue;
      const text = messageText(message.message);
      if (message.type === "user") {
        if (!text || isClaudeInterruptMarker(text)) continue;
        if (isClaudeCompactionSummary(text)) {
          skippingCompaction = true;
          current = null;
          continue;
        }
        skippingCompaction = false;
        current = {
          id: message.uuid,
          status: "completed",
          items:
            isClaudeTaskNotification(text) || isClaudeLocalCommand(text)
              ? []
              : [
                  {
                    id: message.uuid,
                    type: "userMessage",
                    clientId: message.uuid,
                    content: [{ type: "text", text }],
                  },
                ],
        };
        turns.push(current);
        currentThinking = null;
        currentAnswer = null;
      } else if (message.type === "assistant") {
        if (skippingCompaction || isClaudeNoResponsePlaceholder(message.message)) continue;
        const thinking = messageThinking(message.message);
        const endsStep = messageToolCalls(message.message).length > 0;
        if (!thinking && !text && !endsStep) continue;
        if (!current && (thinking || text)) {
          current = { id: message.uuid, status: "completed", items: [] };
          turns.push(current);
          currentThinking = null;
          currentAnswer = null;
        }
        if (!current) continue;
        const beforeThinking = thinking ? textBeforeThinking(message.message) : "";
        if (thinking) {
          if (currentAnswer) {
            currentAnswer.phase = "commentary";
            currentAnswer = null;
          }
          if (beforeThinking) {
            current.items?.push({
              id: `${message.uuid}:narration`,
              type: "agentMessage",
              phase: "commentary",
              text: beforeThinking,
            });
          }
          if (currentThinking) {
            currentThinking.text = `${currentThinking.text ?? ""}\n${thinking}`;
          } else {
            currentThinking = {
              id: `${current.id}:reasoning`,
              type: "agentMessage",
              phase: "commentary",
              text: thinking,
            };
            current.items?.push(currentThinking);
          }
        }
        const answerText = text.slice(beforeThinking.length);
        if (answerText) {
          if (currentAnswer) currentAnswer.phase = "commentary";
          currentAnswer = { id: message.uuid, type: "agentMessage", text: answerText };
          current.items?.push(currentAnswer);
        }
        if (endsStep && currentAnswer) {
          currentAnswer.phase = "commentary";
          currentAnswer = null;
        }
      }
    }
    return { thread: { id: threadId, turns } };
  });

  #createOpenBotServers(threadId: string, channelTools: boolean) {
    const call = (namespace: string, name: string, args: unknown) =>
      runCauseEffect(this.#callDynamicTool(threadId, namespace, name, args));
    return {
      openbot: createSdkMcpServer({
        name: "openbot",
        version: "0.1.0",
        tools: claudeOpenBotTools((name, args) => call("openbot", name, args), channelTools),
      }),
      [OPENBOT_BROWSER_NAMESPACE]: createSdkMcpServer({
        name: OPENBOT_BROWSER_NAMESPACE,
        version: "0.1.0",
        alwaysLoad: true,
        tools: claudeBrowserTools((name, args) => call(OPENBOT_BROWSER_NAMESPACE, name, args)),
      }),
    };
  }

  readonly #callDynamicTool = Effect.fn("ClaudeAgentClient.callDynamicTool")(function* (
    this: ClaudeAgentClient,
    threadId: string,
    namespace: string,
    name: string,
    args: unknown,
  ): Effect.fn.Return<CallToolResult, ProviderClientOperationError> {
    const runtime = yield* providerSync(() => this.#requireThread(threadId));
    const turn = runtime.activeTurn;
    const hostToolCall = new AbortController();
    turn?.hostToolCalls.add(hostToolCall);
    const call = this.#serverRequests.call(
      "item/tool/call",
      {
        threadId,
        turnId: turn?.id ?? randomUUID(),
        callId: randomUUID(),
        namespace,
        tool: name,
        arguments: args,
      },
      hostToolCall.signal,
    );
    const result = yield* (
      waitsForBrowserPerson(namespace, name, args) ? this.#awaitPerson(threadId, call) : this.#awaitHost(threadId, call)
    ).pipe(
      Effect.ensuring(Effect.sync(() => turn?.hostToolCalls.delete(hostToolCall))),
      toProviderClientOperationError,
      Effect.catch((error) =>
        hostToolCall.signal.reason === STALLED_HOST_CALL ? Effect.succeed(STALLED_HOST_CALL) : Effect.fail(error),
      ),
    );
    if (result === STALLED_HOST_CALL) return STALLED_HOST_CALL_RESULT;
    if (!isRecord(result)) return { content: [{ type: "text" as const, text: String(result) }] };
    const content: CallToolResult["content"] = [];
    if (Array.isArray(result.contentItems)) {
      for (const item of result.contentItems) content.push(...dynamicContent(item));
    }
    return { content, isError: result.success === false || terminalToolRefusal(namespace, name, content) };
  });

  readonly #requestUserInputEffect = Effect.fn("ClaudeAgentClient.requestUserInput")(function* (
    this: ClaudeAgentClient,
    threadId: string,
    input: DynamicRecord,
    toolUseId: string,
  ): Effect.fn.Return<PermissionResult, ProviderClientOperationError> {
    const runtime = yield* providerSync(() => this.#requireThread(threadId));
    const rawQuestions = Array.isArray(input.questions) ? input.questions.filter(isRecord) : [];
    const questions = rawQuestions.map((question, index) => ({
      id: `question-${index}`,
      header: isString(question.header) ? question.header : "Question",
      question: isString(question.question) ? question.question : "Claude needs more information.",
      options: Array.isArray(question.options) ? question.options : undefined,
      ...(question.multiSelect === true ? { multiSelect: true } : {}),
    }));
    const result = yield* this.#awaitPerson(
      threadId,
      this.#serverRequests.call("item/tool/requestUserInput", {
        threadId,
        turnId: runtime.activeTurn?.id ?? randomUUID(),
        itemId: toolUseId,
        questions,
      }),
    ).pipe(toProviderClientOperationError);
    const responseAnswers = isRecord(result) && isRecord(result.answers) ? result.answers : {};
    const note = isRecord(result) && isString(result.note) ? result.note : "";
    const answers = Object.fromEntries(
      questions.map((question) => {
        const entry = responseAnswers[question.id];
        const values = isRecord(entry) && Array.isArray(entry.answers) ? entry.answers : [];
        return [question.question, values.filter((value): value is string => isString(value)).join(", ") || note];
      }),
    );
    return { behavior: "allow", updatedInput: { questions: input.questions, answers } };
  });

  readonly #requestPlanApprovalEffect = Effect.fn("ClaudeAgentClient.requestPlanApproval")(function* (
    this: ClaudeAgentClient,
    threadId: string,
    input: DynamicRecord,
    toolUseId: string,
    signal: AbortSignal,
  ): Effect.fn.Return<PermissionResult, ProviderClientOperationError> {
    const runtime = yield* providerSync(() => this.#requireThread(threadId));
    const question = { ...planApprovalQuestion(input.plan), id: "question-0" };
    const result = yield* this.#awaitPerson(
      threadId,
      this.#serverRequests.call(
        "item/tool/requestUserInput",
        {
          threadId,
          turnId: runtime.activeTurn?.id ?? randomUUID(),
          itemId: toolUseId,
          questions: [question],
        },
        signal,
      ),
    ).pipe(Effect.orElseSucceed(() => null));
    const entry = isRecord(result) && isRecord(result.answers) ? result.answers[question.id] : undefined;
    const chosen = isRecord(entry) && Array.isArray(entry.answers) ? entry.answers.find(isString) : undefined;
    const answer = chosen?.trim() ?? "";
    const note = isRecord(result) && isString(result.note) ? result.note : "";
    if (answer === PLAN_APPROVE) return { behavior: "allow", updatedInput: input };
    if (answer && answer !== PLAN_STOP)
      return { behavior: "deny", message: `The user wants changes to the plan: ${answer}` };
    yield* providerCall(() => runtime.query.setPermissionMode("default")).pipe(
      Effect.catch((error) =>
        Effect.sync(() =>
          queryLogger.warn("Claude stays in plan mode after the plan approval.", { error: error.cause }),
        ),
      ),
    );
    return {
      behavior: "deny",
      message: answer ? PLAN_STOPPED : note ? `${PLAN_MODE_OFF} ${note}` : PLAN_UNANSWERED,
    };
  });

  readonly #requestElicitationEffect = Effect.fn("ClaudeAgentClient.requestElicitation")(function* (
    this: ClaudeAgentClient,
    threadId: string,
    request: Parameters<OnElicitation>[0],
    signal: AbortSignal,
  ): Effect.fn.Return<ElicitationResult> {
    const result = yield* this.#awaitPerson(
      threadId,
      this.#serverRequests.call(
        "mcpServer/elicitation/request",
        {
          threadId,
          turnId: this.#threads.get(threadId)?.activeTurn?.id ?? randomUUID(),
          serverName: request.serverName,
          mode: request.mode ?? "form",
          message: request.message,
          requestedSchema: request.requestedSchema ?? null,
          url: request.url ?? null,
          elicitationId: request.elicitationId ?? null,
        },
        signal,
      ),
    ).pipe(Effect.orElseSucceed(() => ({ action: "cancel" })));
    const action = getString(result, "action");
    if (action !== "accept") return { action: action === "decline" ? "decline" : "cancel" };
    const content: NonNullable<ElicitationResult["content"]> = {};
    const answers = isRecord(result) && isRecord(result.content) ? result.content : {};
    for (const [id, value] of Object.entries(answers)) {
      if (isString(value) || isNumber(value) || typeof value === "boolean") content[id] = value;
      else if (Array.isArray(value) && value.every(isString)) content[id] = value;
    }
    return { action, content };
  });

  readonly #requestWriteApprovalEffect = Effect.fn("ClaudeAgentClient.requestWriteApproval")(function* (
    this: ClaudeAgentClient,
    threadId: string,
    path: string,
    toolInput: DynamicRecord,
    toolUseId: string,
  ): Effect.fn.Return<PermissionResult, ProviderClientOperationError> {
    const result = yield* this.#awaitPerson(
      threadId,
      this.#serverRequests.call("item/fileChange/requestApproval", {
        threadId,
        turnId: this.#threads.get(threadId)?.activeTurn?.id ?? randomUUID(),
        itemId: toolUseId,
        reason: sourceText("status.agent.claudeWriteOutside", { path }),
        grantRoot: fileChangeTarget([path]),
      }),
    ).pipe(toProviderClientOperationError);
    if (isRecord(result) && result.decision === "accept") return { behavior: "allow", updatedInput: toolInput };
    return { behavior: "deny", message: "The user did not allow this write outside the workspace." };
  });

  #requireThread(threadId: string): ThreadRuntime {
    const runtime = this.#threads.get(threadId);
    if (runtime) return runtime;
    if (this.#sandboxlessThreads.has(threadId)) throw new Error(sourceText("error.agent.claudeNoSandbox"));
    throw new Error(`Unknown Claude thread: ${threadId}`);
  }

  #resolveEffort(model: string | undefined, effort: string | undefined): ClaudeEffort | undefined {
    if (!effort) return undefined;
    const normalized = normalizeClaudeEffort(effort);
    if (!model) return normalized;
    const capability = this.#modelEffortCapabilities.get(model);
    if (capability === null) return undefined;
    if (!capability || capability.supported.includes(normalized)) return normalized;
    return capability.defaultEffort;
  }

  #sdkModel(model: string): string {
    const providerModel = listedModelValue(model);
    return (
      this.#modelSdkValues.get(model) ??
      (CLAUDE_LISTED_MODELS.has(model) || providerModel !== model ? providerModel : normalizeClaudeModel(model))
    );
  }
}

type ClaudeSdkLaunch = Pick<Options, "pathToClaudeCodeExecutable" | "spawnClaudeCodeProcess">;

const BROWSER_PERSON_TOOLS: ReadonlySet<string> = new Set(
  ["request_takeover", "submit_secret"].map((tool) => `mcp__${OPENBOT_BROWSER_NAMESPACE}__${tool}`),
);

function suggestsPrompts(config: ThreadConfig): boolean {
  return !config.profileGeneration && !config.outputSchema;
}

function isToolHeartbeat(message: ClaudeStreamMessage): boolean {
  return message.type === "tool_progress" && "heartbeat" in message && message.heartbeat === true;
}

function waitsForBrowserPerson(namespace: string, name: string, args: unknown): boolean {
  return BROWSER_PERSON_TOOLS.has(claudeBridgedToolName(`mcp__${namespace}__${name}`, args));
}

const writeClaudeMcpConfig = Effect.fn("ClaudeAgentClient.writeMcpConfig")(function* (
  stateDirectory: string,
  threadId: string,
  servers: Record<string, ClaudeMcpServer>,
) {
  const directory = join(stateDirectory, "claude-mcp");
  const file = join(directory, `${threadId}-${randomUUID()}.json`);
  yield* providerCall(() => mkdir(directory, { recursive: true, mode: 0o700 }));
  yield* providerCall(() => writeFile(file, JSON.stringify({ mcpServers: servers }), { mode: 0o600 }));
  return file;
});

const relayClaudeStdioMcpServers = Effect.fn("ClaudeAgentClient.relayStdioMcpServers")(function* (
  servers: Record<string, ClaudeMcpServer>,
  environment: NodeJS.ProcessEnv,
  launchProcess: ProcessLaunch | undefined,
  relays: StdioMcpRelay[],
) {
  const inherited = Object.fromEntries(
    Object.entries(environment).filter((entry): entry is [string, string] => entry[1] !== undefined),
  );
  const relayed: Record<string, ClaudeMcpServer> = {};
  for (const [name, server] of Object.entries(servers)) {
    relayed[name] = server;
    if (server.type !== "stdio" || !server.cwd) continue;
    const relay = yield* startStdioMcpRelay({
      command: server.command,
      args: server.args,
      env: { ...inherited, ...server.env },
      cwd: server.cwd,
      launchProcess,
    }).pipe(
      Effect.uninterruptible,
      Effect.catch((error) =>
        Effect.sync(() => {
          queryLogger.warn("Claude starts an MCP server without its working directory.", { error: error.cause });
          return null;
        }),
      ),
    );
    if (!relay) continue;
    relays.push(relay);
    relayed[name] = { type: "http", url: relay.url, headers: { Authorization: `Bearer ${relay.token}` } };
  }
  return relayed;
});

function closeClaudeMcpRelays(relays: StdioMcpRelay[]): Effect.Effect<void> {
  return Effect.suspend(() =>
    Effect.forEach(relays.splice(0), (relay) => relay.close().pipe(Effect.ignore), {
      concurrency: "unbounded",
      discard: true,
    }),
  );
}

const writeClaudeFlagSettings = Effect.fn("ClaudeAgentClient.writeFlagSettings")(function* (
  stateDirectory: string,
  threadId: string,
  settings: Settings,
  hooks: DynamicRecord | null = null,
) {
  const directory = join(stateDirectory, "claude-settings");
  const file = join(directory, `${threadId}-${randomUUID()}.json`);
  yield* providerCall(() => mkdir(directory, { recursive: true, mode: 0o700 }));
  yield* providerCall(() =>
    writeFile(file, JSON.stringify(hooks ? { ...settings, hooks } : settings), { mode: 0o600 }),
  );
  return file;
});

const CLAUDE_ALWAYS_LOADED_OPENBOT_TOOLS: ReadonlySet<string> = new Set([
  ROUTINE_NO_UPDATE_TOOL,
  "start_task",
  "message_task",
]);

export function claudeOpenBotTools(
  call: (name: string, args: unknown) => Promise<CallToolResult>,
  channelTools = false,
) {
  const channel = channelTools
    ? CHANNEL_TOOL_DEFINITIONS.filter((definition) =>
        CLAUDE_TERMINAL_CHANNEL_TOOLS.includes(`mcp__openbot__${definition.name}`),
      )
    : [];
  const claudeTool = (definition: (typeof channel)[number], extras?: { alwaysLoad: true }) => {
    const shape = advertisedZodShape(z.strictObject(definition.shape));
    const registered = tool(
      definition.name,
      definition.description,
      shape,
      (args) => call(definition.name, args),
      extras,
    );
    return definition.name === "tool_call" ? { ...registered, inputSchema: z.looseObject(shape) } : registered;
  };
  return [
    ...visibleToolDefinitions("claude")
      .filter((definition) => definition.name !== "ask_user")
      .map((definition) =>
        claudeTool(
          definition,
          CLAUDE_ALWAYS_LOADED_OPENBOT_TOOLS.has(definition.name) ? { alwaysLoad: true } : undefined,
        ),
      ),
    ...channel.map((definition) => claudeTool(definition, { alwaysLoad: true })),
  ];
}

export function claudeBrowserTools(call: (name: string, args: unknown) => Promise<CallToolResult>) {
  return DIRECT_BROWSER_TOOL_DEFINITIONS.map((definition) =>
    tool(definition.name, definition.description, advertisedZodShape(definition.schema), (args) =>
      call(definition.name, args),
    ),
  );
}

const clearClaudeNeedsAuthMarks = Effect.fn("ClaudeAgentClient.clearNeedsAuthMarks")(
  function* (configDirectory: string, names: readonly string[]) {
    if (names.length === 0) return;
    const file = join(configDirectory, "mcp-needs-auth-cache.json");
    const marks = yield* providerCall(async (): Promise<unknown> => JSON.parse(await readFile(file, "utf8")));
    if (!isRecord(marks)) return;
    const isMark = (name: string) => {
      const mark = marks[name];
      return isRecord(mark) && typeof mark.timestamp === "number";
    };
    if (!names.some(isMark)) return;
    const kept = Object.fromEntries(Object.entries(marks).filter(([name]) => !(names.includes(name) && isMark(name))));
    yield* providerCall(() => writeFile(file, JSON.stringify(kept)));
  },
  (effect) => Effect.ignore(effect),
);

function removeClaudeQueryFile(file: string | null): Effect.Effect<void> {
  return file ? providerCall(() => rm(file, { force: true })).pipe(Effect.ignore) : Effect.void;
}

const CLAUDE_SANDBOX_UNAVAILABLE = /Sandbox required but unavailable: (.+?)\.? Set sandbox\.failIfUnavailable=false/s;

const CLAUDE_SANDBOX_BLOCKED =
  /^(?:apply-seccomp: (?:unshare\(|write \/proc\/self\/(?:setgroups|uid_map|gid_map)\b)|bwrap: (?:Failed to make \/ slave|setting up uid map|No permissions to creat(?:e a new|ing new) namespace|Creating new namespace failed|pivot_root\b|loopback: Failed RTM_NEW(?:ADDR|LINK)|Can't mount proc on (?:\/newroot)?\/proc: (?:Operation not permitted|Permission denied|Invalid argument)))/mu;

const CLAUDE_API_CREDIT_EMPTY = /\bcredit balance (?:is )?too low\b/iu;
const CLAUDE_PAYMENT_REQUIRED = /\bAPI Error: 402\b/u;

const CLAUDE_NOT_LOGGED_IN = /\bnot logged in\b\s*·\s*please run \/login\b/iu;
const CLAUDE_ACCESS_DENIED = /\bAPI Error: 403\b/u;
const CLAUDE_EXTERNAL_KEY_REFUSED = /\binvalid api key\b\s*·\s*fix external api key\b/iu;

const CLAUDE_CLOUDFLARE_BLOCK =
  /\b403\b[\s\S]*(?:attention required!? \| cloudflare|sorry, you have been blocked|cf-browser-verification|__cf_chl|cdn-cgi\/challenge-platform)/iu;

function claudeFastModeWarning(reason: string): string | null {
  switch (reason) {
    case "extra_usage_disabled":
      return sourceText("status.provider.claudeFastModeNeedsUsageCredits");
    case "free":
      return sourceText("status.provider.claudeFastModeNotOnPlan");
    case "not_first_party":
      return sourceText("status.provider.claudeFastModeNotFirstParty");
    case "model_not_allowed":
      return sourceText("status.provider.claudeFastModeModelNotAllowed");
    case "disabled_by_env":
    case "preference":
      return sourceText("status.provider.claudeFastModeTurnedOff");
    case "pending":
    case "sdk_opt_in_required":
      return null;
    default:
      return sourceText("status.provider.claudeFastModeUnavailable");
  }
}

function claudeTurnError(
  error: unknown,
  apiKey: boolean,
  claudeAccount: boolean,
  openBotKey: boolean,
  signInRefused: boolean,
): string {
  const text = String(error);
  if (!openBotKey && CLAUDE_EXTERNAL_KEY_REFUSED.test(text))
    return sourceText("error.provider.claudeExternalApiKeyRefused");
  if (apiKey && CLAUDE_API_CREDIT_EMPTY.test(text)) return sourceText("error.provider.claudeApiKeyNoCredit");
  if (claudeAccount && CLAUDE_API_CREDIT_EMPTY.test(text)) return sourceText("error.provider.claudeAccountNoCredit");
  if (CLAUDE_CLOUDFLARE_BLOCK.test(text)) return sourceText("error.provider.claudeServiceBlocked");
  if (!apiKey && (CLAUDE_NOT_LOGGED_IN.test(text) || (claudeAccount && signInRefused)))
    return sourceText("error.provider.signInExpired", { provider: agentProviderName("claude") });
  return CLAUDE_SANDBOX_UNAVAILABLE.test(text) ? sourceText("error.agent.claudeNoSandbox") : text;
}

function limitRefusal(cause: unknown): string | null {
  const text = cause instanceof Error ? cause.message : String(cause);
  const reason = classifyFailure(text);
  return (reason === "rate_limit" || reason === "usage_limit") && !isPlanLimitDiagnostic(text) ? text : null;
}

function claudeProcessExited(error: unknown): boolean {
  for (let cause = error, depth = 0; cause instanceof Error && depth < 3; cause = cause.cause, depth += 1) {
    if (
      "errorClass" in cause &&
      (cause.errorClass === "process_exited_nonzero" || cause.errorClass === "process_killed_by_signal")
    )
      return true;
  }
  return false;
}

const NPM_WRAPPER_TARGET = /"%dp0%\\([^"%]+\.(?:exe|js))"\s+%\*/i;

function claudeSdkLaunch(executable: string): ClaudeSdkLaunch {
  if (!cliSpawnTarget(executable, []).windowsVerbatimArguments) return { pathToClaudeCodeExecutable: executable };
  const target = NPM_WRAPPER_TARGET.exec(readWrapper(executable))?.[1];
  const program = target ? join(dirname(executable), target) : null;
  if (program && existsSync(program)) return { pathToClaudeCodeExecutable: program };
  return { pathToClaudeCodeExecutable: executable, spawnClaudeCodeProcess: spawnClaudeWrapper };
}

function readWrapper(executable: string): string {
  try {
    return readFileSync(executable, "utf8");
  } catch {
    return "";
  }
}

function spawnClaudeWrapper({ command, args, cwd, env, signal }: SpawnOptions): SpawnedProcess {
  const target = cliSpawnTarget(command, args);
  const child = spawn(target.command, target.args, {
    cwd,
    env,
    stdio: ["pipe", "pipe", "ignore"],
    windowsHide: true,
    windowsVerbatimArguments: target.windowsVerbatimArguments,
  });
  const killWrapper = child.kill.bind(child);
  const running = () => child.pid !== undefined && child.exitCode === null && child.signalCode === null;
  let stopping = false;
  child.kill = (killSignal) => {
    if (!running()) return false;
    if (stopping) return true;
    stopping = true;
    execFile("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true }, () => {
      if (running()) killWrapper(killSignal);
    });
    return true;
  };
  const abort = () => child.kill();
  const release = () => signal.removeEventListener("abort", abort);
  signal.addEventListener("abort", abort, { once: true });
  child.once("exit", release);
  child.once("error", release);
  if (signal.aborted) abort();
  return child;
}

const CLAUDE_STDERR_TAIL_CHARS = 2_048;

const CLAUDE_PROCESS_EXIT = /^Claude Code process (?:exited with code|terminated by signal) [^.]*$/;

class ClaudeStderrTail {
  #text = "";
  readonly #decoder = new StringDecoder("utf8");

  push(chunk: Buffer): void {
    this.#text += this.#decoder.write(chunk);
    if (this.#text.length > 2 * CLAUDE_STDERR_TAIL_CHARS) this.#text = this.#text.slice(-CLAUDE_STDERR_TAIL_CHARS);
  }

  addTo(error: unknown): unknown {
    if (!(error instanceof Error) || !CLAUDE_PROCESS_EXIT.test(error.message)) return error;
    const text = redactText(this.#text).slice(-CLAUDE_STDERR_TAIL_CHARS).trim();
    return text ? new Error(`${error.message}. stderr: ${text}`, { cause: error }) : error;
  }
}

function spawnClaudeProcessGroup(
  { command, args, cwd, env, signal }: SpawnOptions,
  stderr: ClaudeStderrTail,
): SpawnedProcess {
  const child = spawn(command, args, { cwd, env, stdio: ["pipe", "pipe", "pipe"], detached: true });
  endProcessGroupOnExit(child);
  child.stderr.on("data", (chunk: Buffer) => stderr.push(chunk));
  child.stderr.on("error", () => {});
  const abort = () => child.kill();
  const release = () => signal.removeEventListener("abort", abort);
  signal.addEventListener("abort", abort, { once: true });
  child.once("exit", release);
  child.once("error", release);
  if (signal.aborted) abort();
  return child;
}

function spawnClaudeThroughLauncher(
  { command, args, cwd, env, signal }: SpawnOptions,
  stderr: ClaudeStderrTail,
  launchProcess: ProcessLaunch,
): SpawnedProcess {
  const child = launchProcess({ command, args, cwd, env });
  child.stderr.on("data", (chunk: Buffer) => stderr.push(chunk));
  const abort = () => child.kill();
  const release = () => signal.removeEventListener("abort", abort);
  signal.addEventListener("abort", abort, { once: true });
  child.once("exit", release);
  child.once("error", release);
  if (signal.aborted) abort();
  return child;
}

function claudeMcpStartupEnvironment(env: NodeJS.ProcessEnv): Record<string, string> {
  if (env.MCP_TIMEOUT?.trim()) return {};
  return { MCP_TIMEOUT: String(MCP_STDIO_PROBE_TIMEOUT_MS) };
}

function claudeEnvironment(cli: ClaudeCliInfo): NodeJS.ProcessEnv {
  return {
    ...process.env,
    ...cliPathEnvironment(cli),
    ...(cli.source === "managed" ? { DISABLE_AUTOUPDATER: "1" } : {}),
  };
}

function claudeSignedInEmail(initialization: unknown): string | undefined {
  if (!isDynamicRecord(initialization) || !isDynamicRecord(initialization.account)) return undefined;
  const { email } = initialization.account;
  return isString(email) && email.length > 0 ? email : undefined;
}

function claudeRateLimits(value: unknown, model: string | null): AccountRateLimitsReadResult {
  if (!isDynamicRecord(value) || value.rate_limits_available !== true || !isDynamicRecord(value.rate_limits)) {
    return { rateLimits: null, rateLimitsByLimitId: null };
  }
  const rateLimits = value.rate_limits;
  const modelScoped = rateLimits.model_scoped;
  rememberClaudeModelScopedNames(modelScoped);
  const primary = claudeUsageWindow(rateLimits.five_hour, 300);
  const secondary = claudeBlockingWindow([
    ...claudeWeeklyKeys(model).map((key) => claudeUsageWindow(rateLimits[key], CLAUDE_WEEK_MINS)),
    ...claudeModelScopedWindows(modelScoped, model),
  ]);
  if (!primary && !secondary) return { rateLimits: null, rateLimitsByLimitId: null };
  return {
    rateLimits: { limitId: "claude", primary, secondary },
    rateLimitsByLimitId: null,
    ...(modelScoped === undefined && claudeHasOwnWeeklyLimit(model) ? { modelWindowUnknown: true } : {}),
  };
}

const CLAUDE_WEEK_MINS = 10_080;

const CLAUDE_BUCKET_FILLER_WORDS = new Set(["only", "model", "models"]);

const claudeModelScopedNames = new Set<string>();

function claudeWeeklyKeys(model: string | null): string[] {
  const name = model?.toLowerCase() ?? "";
  return name.includes("sonnet") ? ["seven_day_sonnet", "seven_day"] : ["seven_day"];
}

function rememberClaudeModelScopedNames(value: unknown): void {
  if (!Array.isArray(value)) return;
  for (const bucket of value)
    if (isDynamicRecord(bucket) && isString(bucket.display_name)) claudeModelScopedNames.add(bucket.display_name);
}

export function claudeHasOwnWeeklyLimit(model: string | null): boolean {
  const modelWords = claudeNameWords(model ?? "");
  return [...claudeModelScopedNames].some((name) => claudeBucketCoversModel(name, modelWords));
}

function claudeBucketCoversModel(displayName: string, modelWords: readonly string[]): boolean {
  const bucketWords = claudeNameWords(displayName).filter((word) => !CLAUDE_BUCKET_FILLER_WORDS.has(word));
  return bucketWords.some((word) => !/^\d+$/.test(word)) && bucketWords.every((word) => modelWords.includes(word));
}

function claudeModelScopedWindows(value: unknown, model: string | null): ClaudeUsageWindow[] {
  const modelWords = claudeNameWords(model ?? "");
  if (!Array.isArray(value) || modelWords.length === 0) return [];
  return value.flatMap((bucket) => {
    if (!isDynamicRecord(bucket) || !isString(bucket.display_name)) return [];
    if (!claudeBucketCoversModel(bucket.display_name, modelWords)) return [];
    const window = claudeUsageWindow(bucket, CLAUDE_WEEK_MINS);
    return window ? [window] : [];
  });
}

function claudeNameWords(name: string): string[] {
  return name
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 0 && word !== "claude");
}

type ClaudeUsageWindow = AccountRateLimitWindowResult & { usedPercent: number; resetsAt: number | null };

function claudeBlockingWindow(candidates: readonly (ClaudeUsageWindow | null | undefined)[]): ClaudeUsageWindow | null {
  const now = Date.now() / 1_000;
  const present = candidates.filter((window): window is ClaudeUsageWindow => Boolean(window));
  const running = present.filter((window) => window.resetsAt !== null && window.resetsAt > now);
  let chosen: ClaudeUsageWindow | null = null;
  for (const window of running.length > 0 ? running : present) chosen = chosen ? bindingWindow(chosen, window) : window;
  return chosen;
}

function claudePushedWindows(
  info: DynamicRecord,
): { primary?: AccountRateLimitWindowResult; secondary?: AccountRateLimitWindowResult } | null {
  const windows = isDynamicRecord(info.unifiedWindows)
    ? info.unifiedWindows
    : isString(info.rateLimitType)
      ? { [info.rateLimitType]: info }
      : {};
  const primary = claudePushedWindow(windows.five_hour, 300);
  const secondary = claudePushedWindow(windows.seven_day, CLAUDE_WEEK_MINS);
  if (!primary && !secondary) return null;
  return { ...(primary && { primary }), ...(secondary && { secondary }) };
}

function claudePushedWindow(value: unknown, windowDurationMins: number): ClaudeUsageWindow | null {
  if (!isDynamicRecord(value)) return null;
  const utilization = numberValue(value.utilization);
  if (utilization === null || utilization < 0) return null;
  return { usedPercent: utilization * 100, windowDurationMins, resetsAt: claudeResetSeconds(value.resetsAt) };
}

function claudeUsageWindow(value: unknown, windowDurationMins: number): ClaudeUsageWindow | null {
  if (!isDynamicRecord(value)) return null;
  const usedPercent = numberValue(value.utilization) ?? numberValue(value.percent);
  if (usedPercent === null) return null;
  const reset = stringValue(value.resets_at) ?? stringValue(value.resetsAt);
  const resetMilliseconds = reset ? Date.parse(reset) : Number.NaN;
  return {
    usedPercent,
    windowDurationMins,
    resetsAt: Number.isFinite(resetMilliseconds) ? resetMilliseconds / 1_000 : null,
  };
}

function claudeUsageLimitRefusal(message: ClaudeStreamMessage): { resetsAt: number | null } | null {
  const params = isDynamicRecord(message.api_error_params) ? message.api_error_params : null;
  const info = params && isDynamicRecord(params.rate_limit_info) ? params.rate_limit_info : null;
  if (message.api_error !== "usage_limit_reached" && info?.status !== "rejected") return null;
  return { resetsAt: claudeResetSeconds(info?.resetsAt) };
}

function claudeResetSeconds(value: unknown): number | null {
  if (!isNumber(value) || !Number.isFinite(value) || value <= 0) return null;
  return value > 100_000_000_000 ? value / 1_000 : value;
}

function stringValue(value: unknown): string | null {
  return isString(value) && value.trim() ? value.trim() : null;
}

function claudeThreadBusy(runtime: ThreadRuntime): boolean {
  return (
    runtime.activeTurn !== null ||
    runtime.backgroundTasks > 0 ||
    runtime.awaitsResultTurn ||
    runtime.compacting ||
    runtime.unreadSteers.size > 0 ||
    runtime.nextTurnId !== null ||
    runtime.endedTaskTurns.length > 0
  );
}

function numberValue(value: unknown): number | null {
  return isNumber(value) && Number.isFinite(value) ? value : null;
}

class AsyncMessageQueue implements AsyncIterable<SDKUserMessage> {
  readonly #values: SDKUserMessage[] = [];
  readonly #waiters: Array<(result: IteratorResult<SDKUserMessage>) => void> = [];
  #closed = false;

  push(value: SDKUserMessage): void {
    if (this.#closed) throw new Error("Claude input queue is closed.");
    const waiter = this.#waiters.shift();
    if (waiter) waiter({ done: false, value });
    else this.#values.push(value);
  }

  close(): void {
    this.#closed = true;
    for (const waiter of this.#waiters.splice(0)) waiter({ done: true, value: undefined });
  }

  [Symbol.asyncIterator](): AsyncIterator<SDKUserMessage> {
    return {
      next: () => {
        const value = this.#values.shift();
        if (value) return Promise.resolve({ done: false, value });
        if (this.#closed) return Promise.resolve({ done: true, value: undefined });
        return new Promise((resolve) => this.#waiters.push(resolve));
      },
    };
  }
}

const PROMPT_CACHE_CHOICE_VARIABLES = [
  "ENABLE_PROMPT_CACHING_1H",
  "FORCE_PROMPT_CACHING_5M",
  "CLAUDE_CODE_PROMPT_CACHE_TTL",
  "CLAUDE_CODE_SUBAGENT_PROMPT_CACHE_TTL",
] as const;

function shortPromptCacheEnvironment(environment: NodeJS.ProcessEnv): Record<string, string> {
  if (PROMPT_CACHE_CHOICE_VARIABLES.some((name) => environment[name] !== undefined)) return {};
  return { CLAUDE_CODE_PROMPT_CACHE_TTL: "5m", CLAUDE_CODE_SUBAGENT_PROMPT_CACHE_TTL: "5m" };
}

function readThreadConfig(params: unknown): ThreadConfig {
  const roots =
    isRecord(params) && Array.isArray(params.runtimeWorkspaceRoots)
      ? params.runtimeWorkspaceRoots.filter((value): value is string => isString(value))
      : [];
  const cwd = requiredString(params, "cwd");
  const model = getString(params, "model");
  const effort = getString(params, "effort");
  return {
    cwd,
    ...(model === null ? {} : { model }),
    ...(effort === null ? {} : { effort }),
    developerInstructions: getString(params, "developerInstructions") ?? "",
    additionalDirectories: [...new Set([cwd, ...roots])],
    persistSession: !isRecord(params) || params.persistSession !== false,
    shortPromptCache: isRecord(params) && params.shortPromptCache === true,
    profileGeneration: isRecord(params) && params.profileGeneration === true,
    outputSchema:
      isRecord(params) && params.profileGeneration === true && isDynamicRecord(params.outputSchema)
        ? params.outputSchema
        : null,
    computerUse: computerUseParam(params),
    channelTools: isRecord(params) && params.channelTools === true,
    workspaceOnly: isRecord(params) && params.workspaceOnly === true,
    excludedFolders:
      isRecord(params) && Array.isArray(params.excludedFolders)
        ? params.excludedFolders.filter((value): value is string => isString(value))
        : [],
    writeAreas: readWriteAreas(params) ?? [],
    excludedInstructionFiles:
      isRecord(params) && Array.isArray(params.excludedInstructionFiles)
        ? params.excludedInstructionFiles.filter((value): value is string => isString(value))
        : [],
    agentId: mcpAgentParam(params),
  };
}

function readWriteAreas(params: unknown): string[] | null {
  return isRecord(params) && Array.isArray(params.writeAreas)
    ? params.writeAreas.filter((value): value is string => isString(value))
    : null;
}

function threadConfigKey({ writeAreas: _, ...config }: ThreadConfig, withModel: boolean): string {
  const fields = {
    ...config,
    model: withModel ? (config.model ?? null) : null,
    effort: withModel ? (config.effort ?? null) : null,
  };
  return JSON.stringify(Object.entries(fields).sort(([a], [b]) => (a < b ? -1 : 1)));
}

function textEnds(text: string): string {
  const half = Math.floor(INPUT_LIMITS.messageText / 2);
  return text.length <= INPUT_LIMITS.messageText ? text : `${text.slice(0, half)}\n…\n${text.slice(-half)}`;
}

function parseAuthStatus(stdout: unknown): DynamicRecord | null {
  if (!isString(stdout)) return null;
  try {
    const status = JSON.parse(stdout);
    return isRecord(status) && typeof status.loggedIn === "boolean" ? status : null;
  } catch {
    return null;
  }
}

function readInputText(params: unknown): string {
  if (!isRecord(params) || !Array.isArray(params.input)) return "";
  return params.input
    .filter(isRecord)
    .filter((item) => item.type === "text" && isString(item.text))
    .map((item) => item.text)
    .join("\n");
}

const readInputImages = Effect.fnUntraced(function* (params: unknown) {
  const paths = getArray(params, "input").flatMap((item) =>
    isRecord(item) && item.type === "localImage" && isString(item.path) ? [item.path] : [],
  );
  return yield* Effect.forEach(paths, (path) =>
    Effect.gen(function* () {
      const mediaType = attachmentMimeTypeForName(path);
      if (!isOneOf(CLAUDE_IMAGE_TYPES, mediaType))
        return yield* providerFailure(new Error(sourceText("error.workflow.modelImageType")));
      const data = yield* providerCall(() => readFile(path));
      return {
        type: "image",
        source: { type: "base64", media_type: mediaType, data: data.toString("base64") },
      } as const;
    }),
  );
});

function messageText(message: unknown): string {
  if (!isRecord(message)) return "";
  if (isString(message.content)) return message.content;
  if (!Array.isArray(message.content)) return "";
  return message.content
    .filter(isRecord)
    .filter(
      (block) =>
        block.type === "text" && isString(block.text) && !(message.role === "user" && isTurnContextBlock(block.text)),
    )
    .map((block) => block.text)
    .join("\n");
}

function textBeforeThinking(message: unknown): string {
  if (!isRecord(message) || !Array.isArray(message.content)) return "";
  const blocks = message.content.filter(isRecord);
  const boundary = blocks.findIndex((block) => block.type === "thinking");
  if (boundary < 0) return "";
  const before = blocks
    .slice(0, boundary)
    .filter((block) => block.type === "text" && isString(block.text))
    .map((block) => String(block.text));
  if (before.length === 0) return "";
  const follows = blocks.slice(boundary + 1).some((block) => block.type === "text" && isString(block.text));
  return `${before.join("\n")}${follows ? "\n" : ""}`;
}

function messageThinkingBlocks(message: unknown): string[] {
  if (!isRecord(message) || !Array.isArray(message.content)) return [];
  return message.content
    .filter(isRecord)
    .filter((block) => block.type === "thinking")
    .map((block) => getString(block, "thinking") ?? "");
}

function messageThinking(message: unknown): string {
  return messageThinkingBlocks(message).filter(Boolean).join("\n");
}

function messageToolCalls(message: unknown): Array<{ id: string; name: string; input: unknown }> {
  if (!isRecord(message) || !Array.isArray(message.content)) return [];
  return message.content.filter(isRecord).flatMap((block) => {
    const id = getString(block, "id");
    const name = getString(block, "name");
    return block.type === "tool_use" && id && name ? [{ id, name, input: block.input }] : [];
  });
}

function messageToolResults(message: unknown): Array<{ id: string; text: string; isError: boolean }> {
  if (!isRecord(message) || !Array.isArray(message.content)) return [];
  return message.content.filter(isRecord).flatMap((block) => {
    const id = getString(block, "tool_use_id");
    if (block.type !== "tool_result" || !id) return [];
    const content = block.content;
    const text = isString(content)
      ? content
      : Array.isArray(content)
        ? content
            .filter(isRecord)
            .map((part) => getString(part, "text") ?? "")
            .join("\n")
        : "";
    return [{ id, text, isError: block.is_error === true }];
  });
}

function dynamicContent(value: unknown): CallToolResult["content"] {
  if (!isRecord(value)) return [];
  if (value.type === "inputText" && isString(value.text)) {
    return [{ type: "text" as const, text: value.text }];
  }
  if (value.type === "inputImage" && isString(value.imageUrl)) {
    const [, mimeType, data] = value.imageUrl.match(/^data:([^;]+);base64,(.+)$/s) ?? [];
    if (mimeType !== undefined && data !== undefined) return [{ type: "image" as const, mimeType, data }];
  }
  return [];
}

function normalizeClaudeModel(model: string): string {
  return model.startsWith("claude-") ? model : defaultProviderModel("claude");
}

function normalizeClaudeEffort(effort: string): ClaudeEffort {
  return isOneOf(CLAUDE_EFFORTS, effort) ? effort : "high";
}

function promptUuid(runtime: ThreadRuntime, requested: string | null | undefined): UUID {
  const run = requested && isUuid(requested) ? untakenRunId(requested, runtime.promptIds) : null;
  return run && isUuid(run) ? run : randomUUID();
}

function claudeCacheWriteTtlMs(message: unknown): number | null {
  const written = getRecord(getRecord(message, "usage"), "cache_creation");
  const tokens = (key: string) => {
    const value = written?.[key];
    return typeof value === "number" && Number.isFinite(value) ? value : 0;
  };
  if (tokens("ephemeral_5m_input_tokens") > 0) return CLAUDE_CACHE_TTL_MS.short;
  if (tokens("ephemeral_1h_input_tokens") > 0) return CLAUDE_CACHE_TTL_MS.long;
  return null;
}

function takePrompt(runtime: ThreadRuntime, uuid: string): void {
  runtime.promptIds.add(uuid);
  for (const old of runtime.promptIds) {
    if (runtime.promptIds.size <= TAKEN_PROMPT_LIMIT) break;
    runtime.promptIds.delete(old);
  }
}

function claudeReplyMessageId(message: ClaudeStreamMessage): string | null {
  if (message.type === "assistant")
    return isClaudeNoResponsePlaceholder(message.message) ? null : getString(message.message, "id");
  if (message.type === "stream_event" && isRecord(message.event) && message.event.type === "message_start")
    return getString(message.event.message, "id");
  return null;
}

const CLAUDE_ADVISOR_END_DIAGNOSTIC =
  "[ede_diagnostic] result_type=assistant last_content_type=advisor_tool_result stop_reason=end_turn";

function endedOnAdvisorResult(message: ClaudeStreamMessage): boolean {
  const errors = message.errors ?? [];
  return (
    message.subtype !== "success" &&
    errors.length > 0 &&
    errors.every((error) => error.trim() === CLAUDE_ADVISOR_END_DIAGNOSTIC)
  );
}

function takenMessageIds(message: ClaudeStreamMessage): string[] {
  const listed = Array.isArray(message.user_message_uuids) ? message.user_message_uuids.filter(isString) : [];
  return listed.length > 0 ? listed : message.user_message_uuid ? [message.user_message_uuid] : [];
}

function clearsOwnPrompt(turn: ActiveTurn, message: ClaudeStreamMessage): boolean {
  return turn.prompt !== null && message.user_message_uuid === turn.prompt.message.uuid;
}

function isOtherTurnResult(message: ClaudeStreamMessage, messageIds: ReadonlySet<string>): boolean {
  const taken = takenMessageIds(message);
  if (taken.length > 0) return !taken.some((uuid) => messageIds.has(uuid));
  return (
    isRecord(message.origin) &&
    message.origin.kind === "task-notification" &&
    message.num_turns === 0 &&
    message.subtype === "success" &&
    message.is_error !== true &&
    !message.result
  );
}

function claudeMcpStartup(
  rows: unknown,
  names: ReadonlySet<string>,
): { pending: string[]; failed: string[]; connected: string[] } | null {
  if (!Array.isArray(rows)) return null;
  const pending: string[] = [];
  const failed: string[] = [];
  const connected: string[] = [];
  for (const row of rows) {
    const name = getString(row, "name");
    if (!name) continue;
    const status = getString(row, "status");
    if (status === "connected") connected.push(name);
    if (!names.has(name)) continue;
    if (status === "pending") pending.push(name);
    if (status === "failed" && !isMcpSignInDiagnostic(getString(row, "error") ?? "")) failed.push(name);
  }
  return { pending, failed, connected };
}

function mcpStartBackoffKeys(
  agentId: string | null,
  servers: readonly { config: McpServerConfig }[],
): Map<string, string> {
  return new Map(
    servers.map(({ config }) => [
      config.name,
      createHash("sha256")
        .update(JSON.stringify([agentId, config]))
        .digest("hex"),
    ]),
  );
}

function claimMcpStartWait(key: string, now: number): boolean {
  const backoff = mcpStartBackoffs.get(key);
  if (!backoff) return true;
  if (backoff.retrying || now < backoff.at) return false;
  backoff.retrying = true;
  return true;
}

function releaseMcpStartWaits(names: ReadonlySet<string>, keys: ReadonlyMap<string, string>): void {
  for (const name of names) {
    const backoff = mcpStartBackoffs.get(keys.get(name) ?? "");
    if (backoff) backoff.retrying = false;
  }
}

function delayMcpStartWait(key: string | undefined, waitStartedAt: number, now: number): void {
  if (!key) return;
  const previous = mcpStartBackoffs.get(key);
  if (previous && previous.at - previous.delay >= waitStartedAt) return;
  const delay = previous
    ? Math.min(previous.delay * 2, CLAUDE_MCP_START_BACKOFF_MS.max)
    : CLAUDE_MCP_START_BACKOFF_MS.first;
  mcpStartBackoffs.delete(key);
  mcpStartBackoffs.set(key, { at: now + delay, delay, retrying: false });
  for (const oldest of mcpStartBackoffs.keys()) {
    if (mcpStartBackoffs.size <= CLAUDE_MCP_START_BACKOFF_LIMIT) break;
    mcpStartBackoffs.delete(oldest);
  }
}

function failedClaudeMcpServers(servers: unknown): string[] {
  if (!Array.isArray(servers)) return [];
  return servers.flatMap((server) => {
    const name = getString(server, "name");
    return name && getString(server, "status") === "failed" ? [name] : [];
  });
}

function droppedClaudeMcpServers(rows: unknown, recovery: ClaudeMcpRecovery, now: number): string[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) => {
    const name = getString(row, "name");
    if (!name || !recovery.servers.has(name)) return [];
    const status = getString(row, "status");
    if (status === "connected") {
      recovery.retries.delete(name);
      mcpStartBackoffs.delete(recovery.backoffKeys.get(name) ?? "");
    }
    if (status !== "failed" && status !== "needs-auth") return [];
    const retry = recovery.retries.get(name);
    if (retry && now < retry.at) return [];
    const delay = retry ? Math.min(retry.delay * 2, CLAUDE_MCP_RETRY_MS.max) : CLAUDE_MCP_RETRY_MS.first;
    recovery.retries.set(name, { at: now + delay, delay });
    return [name];
  });
}

function isUuid(value: string): value is UUID {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

interface ClaudeContextBaseline {
  usedTokens: number;
  windowTokens: number;
  categories: AgentContextCategoryUsage[] | undefined;
}

function claudeRequestContextTokens(usage: unknown): number | null {
  if (!isDynamicRecord(usage)) return null;
  const iterations = Array.isArray(usage.iterations) ? usage.iterations : [];
  const request = iterations.findLast((item) => isDynamicRecord(item) && item.type === "message") ?? usage;
  if (!isDynamicRecord(request)) return null;
  const count = (key: string) => {
    const value = request[key];
    return isNumber(value) && Number.isFinite(value) && value > 0 ? value : 0;
  };
  const input = count("input_tokens") + count("cache_creation_input_tokens") + count("cache_read_input_tokens");
  return input > 0 ? input + count("output_tokens") : null;
}

function liveContextCategories(
  baseline: ClaudeContextBaseline,
  usedTokens: number,
): AgentContextCategoryUsage[] | undefined {
  if (!baseline.categories) return undefined;
  const growth = usedTokens - baseline.usedTokens;
  const messages = (baseline.categories.find((row) => row.category === "messages")?.tokens ?? 0) + growth;
  if (messages < 0) return undefined;
  return [
    ...baseline.categories.filter((row) => row.category !== "messages"),
    { category: "messages", tokens: messages },
  ];
}

const CLAUDE_REQUEST_INPUT_FIELDS = ["input_tokens", "cache_read_input_tokens", "cache_creation_input_tokens"] as const;

function recordClaudeRequest(turn: ActiveTurn, reply: unknown): void {
  const id = getString(reply, "id");
  const model = getString(reply, "model");
  if (!id || !model || model === "<synthetic>" || !isRecord(reply)) return;
  turn.requestUsage.set(id, { model, usage: mergedRequestUsage(reply.usage, turn.requestUsage.get(id)?.usage) });
}

function mergedRequestUsage(usage: unknown, later: unknown): DynamicRecord | null {
  if (!isDynamicRecord(usage)) return null;
  if (!isDynamicRecord(later)) return usage;
  const counts = CLAUDE_REQUEST_INPUT_FIELDS.filter((field) => isNumber(later[field]) && later[field] > 0).map(
    (field) => [field, later[field]],
  );
  const output =
    isNumber(later.output_tokens) && !(isNumber(usage.output_tokens) && usage.output_tokens >= later.output_tokens)
      ? { output_tokens: later.output_tokens }
      : {};
  return { ...usage, ...Object.fromEntries(counts), ...output };
}

const CLAUDE_TOKEN_FIELDS = [
  ["inputTokens", "input_tokens"],
  ["cacheReadInputTokens", "cache_read_input_tokens"],
  ["cacheCreationInputTokens", "cache_creation_input_tokens"],
  ["outputTokens", "output_tokens"],
] as const;
type ClaudeTokenCounts = Record<(typeof CLAUDE_TOKEN_FIELDS)[number][0], number | null>;

function claudeTurnModelUsage(
  requests: Iterable<{ model: string; usage: unknown }>,
): Record<string, ClaudeTokenCounts & { requests: ClaudeTokenCounts[] }> {
  const models: Record<string, ClaudeTokenCounts & { requests: ClaudeTokenCounts[] }> = {};
  for (const { model, usage } of requests) {
    if (!isDynamicRecord(usage)) continue;
    const total = models[model] ?? {
      inputTokens: 0,
      cacheReadInputTokens: 0,
      cacheCreationInputTokens: 0,
      outputTokens: 0,
      requests: [],
    };
    models[model] = total;
    const request: ClaudeTokenCounts = {
      inputTokens: null,
      cacheReadInputTokens: null,
      cacheCreationInputTokens: null,
      outputTokens: null,
    };
    for (const [key, field] of CLAUDE_TOKEN_FIELDS) {
      const value = usage[field] ?? 0;
      const sum = total[key];
      request[key] = isNumber(value) ? value : null;
      total[key] = isNumber(value) && isNumber(sum) ? sum + value : null;
    }
    total.requests.push(request);
  }
  return models;
}

function claudeStepTarget(name: string, input: unknown): Record<string, string> {
  if (!isRecord(input)) return {};
  const text = (key: string) => (typeof input[key] === "string" ? input[key].slice(0, INPUT_LIMITS.identifier) : null);
  const path = name === "Read" ? text("file_path") : null;
  const pattern = name === "Grep" || name === "Glob" ? text("pattern") : null;
  const query = name === "WebSearch" ? text("query") : null;
  const url = name === "WebFetch" ? text("url") : null;
  return {
    ...(path ? { path } : {}),
    ...(pattern ? { pattern } : {}),
    ...(query ? { query } : {}),
    ...(url ? { url } : {}),
  };
}

function completedToolInput(input: unknown): Record<string, string> {
  const kept: Record<string, string> = {};
  if (!isRecord(input)) return kept;
  for (const key of ["skill", "command", "file_path", "path"])
    if (typeof input[key] === "string") kept[key] = input[key];
  return kept;
}
