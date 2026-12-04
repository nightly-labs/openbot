import type { AgentProviderId } from "./agent-providers";
import type { AgentReasoningEffort } from "./ipc-agent-identity";
import { isDynamicRecord, isString } from "./runtime-values";
import type { TeamProtocolV2Json } from "./team-protocol/webrtc-framing";

export type JevonianDecisionProvider = "jev" | "openrouter" | "maya" | "other";

export type JevonianBrainChannel =
  | "typesafe"
  | "openrouter"
  | "maya"
  | "opencode-zen"
  | "cloudflare"
  | "openai-decisions"
  | "custom"
  | "local-heuristic";

export type JevonianTaskType = "chat" | "utility" | "plan" | "execute" | "review" | "debug";

export type JevonianWorkloadCategory = "lightweight" | "heavy";

export type JevonianFallbackTrigger = "rate_limit" | "error" | "timeout" | "quota_exhausted" | "low_confidence";

export interface JevonianTargetChoice {
  provider: AgentProviderId | string;
  model: string;
  providerAccountId?: string | null;
  reasoningEffort?: AgentReasoningEffort | string | null;
}

export type JevonianWindowSpeed = "standard" | "fast" | "ultrafast";

export interface JevonianScheduleWindow {
  id: string;
  label: string;
  start: string;
  end: string;
  enabled: boolean;
  provider: AgentProviderId | string;
  model: string;
  providerAccountId?: string | null;
  reasoningEffort?: AgentReasoningEffort | string | null;
  targetAgentIds?: string[] | null;
  daysOfWeek?: number[] | null;
  speed?: JevonianWindowSpeed | null;
  decisionProviderOverride?: JevonianDecisionProvider | null;
  taskOverrides?: Partial<Record<JevonianTaskType, JevonianTaskRule | null>> | null;
  workloadOverrides?: Partial<Record<JevonianWorkloadCategory, JevonianWorkloadRule | null>> | null;
  backupBehaviorOverride?: JevonianBackupBehavior | null;
}

export interface JevonianTaskRule {
  enabled: boolean;
  provider: AgentProviderId | string;
  model: string;
  providerAccountId?: string | null;
  reasoningEffort?: AgentReasoningEffort | string | null;
  useZcodeExecutor?: boolean;
  fallbackModels?: JevonianTargetChoice[] | null;
}

export interface JevonianComponentToggles {
  jevEnabled: boolean;
  timeScheduleEnabled: boolean;
  taskRoutingEnabled: boolean;
  workloadRoutingEnabled: boolean;
  perTaskFallbackEnabled: boolean;
  globalFallbackEnabled: boolean;
  switchyardSignalsEnabled: boolean;
  zcodeExecutorEnabled: boolean;
  projectLogsEnabled: boolean;
  agyFastEnabled: boolean;
  agyContextModeEnabled: boolean;
}

export interface JevonianZcodeConfig {
  hasApiKey: boolean;
  apiKeyPreview: string | null;
  preferredModel: string;
  fastModel: string;
  routeHeavyExecute: boolean;
}

export interface JevonianProjectSummary {
  projectName: string;
  projectPath: string | null;
  totalTurns: number;
  heavyTurns: number;
  fallbackCount: number;
  jevCalls: number;
  zcodeCalls: number;
  lastActivityAt: string;
  lastTaskType: JevonianTaskType;
  lastModel: string;
}

export interface JevonianWorkloadRule {
  enabled: boolean;
  provider: AgentProviderId | string;
  model: string;
  providerAccountId?: string | null;
  reasoningEffort?: AgentReasoningEffort | string | null;
  maxPromptChars?: number | null;
}

export interface JevonianBackupBehavior {
  enabled: boolean;
  triggerOn: JevonianFallbackTrigger[];
  maxRetries: number;
  cooldownSeconds: number;
  autoReturnToPrimary: boolean;
  preferSameTierFirst: boolean;
  order: JevonianTargetChoice[];
}

export interface JevonianDecisionConfig {
  provider: JevonianDecisionProvider;
  channel: JevonianBrainChannel;
  model: string;
  baseUrl: string;
  accountId: string | null;
  protocol: "systemone" | "openai-chat";
  minConfidence: number;
  timeoutMs: number;
  hasApiKey: boolean;
  apiKeyPreview: string | null;
}

export interface JevonianConfig {
  enabled: boolean;
  routerBaseUrl: string;
  timezone: string;
  precedence: "schedule_first" | "task_first";
  decision: JevonianDecisionConfig;
  scheduleWindows: JevonianScheduleWindow[];
  taskRoutes: Record<JevonianTaskType, JevonianTaskRule | null>;
  workloadRoutes: Record<JevonianWorkloadCategory, JevonianWorkloadRule | null>;
  backupBehavior: JevonianBackupBehavior;
  components?: JevonianComponentToggles;
  zcodeConfig?: JevonianZcodeConfig;
}

export interface AgentJevonianConfig {
  agentId: string;
  mode: "inherit" | "custom" | "disabled";
  defaultTarget: JevonianTargetChoice | null;
  decisionProviderOverride: JevonianDecisionProvider | "inherit";
  decisionChannelOverride: JevonianBrainChannel | null;
  decisionModelOverride: string | null;
  decisionBaseUrlOverride: string | null;
  decisionProtocolOverride: "systemone" | "openai-chat" | null;
  hasDecisionApiKeyOverride: boolean;
  decisionApiKeyPreview: string | null;
  scheduleWindows: JevonianScheduleWindow[];
  taskRoutes: Partial<Record<JevonianTaskType, JevonianTaskRule | null>>;
  workloadRoutes: Partial<Record<JevonianWorkloadCategory, JevonianWorkloadRule | null>>;
  backupBehaviorOverride: JevonianBackupBehavior | null;
}

export interface JevonianLogEntry {
  id: string;
  createdAt: string;
  agentId: string;
  agentName: string;
  projectId?: string | null;
  projectName?: string | null;
  projectPath?: string | null;
  threadId: string | null;
  deliveryId: string | null;
  promptPreview: string;
  requestedProvider: string;
  requestedModel: string;
  requestedEffort: string | null;
  selectedProvider: string;
  selectedModel: string;
  selectedEffort: string | null;
  selectedSpeed?: JevonianWindowSpeed | null;
  fallbackUsed: boolean;
  backupModelTried: string | null;
  taskType: JevonianTaskType;
  workloadCategory: JevonianWorkloadCategory;
  scheduleWindowId: string | null;
  scheduleWindowLabel: string | null;
  decisionProvider: JevonianDecisionProvider;
  decisionChannel: JevonianBrainChannel;
  decisionModel: string;
  decisionSource: string;
  confidence: number | null;
  reason: string;
  decisionMs: number;
  jevUsed?: boolean;
  zcodeUsed?: boolean;
  estimatedSavingsPct?: number | null;
  status: "routed" | "fallback" | "failed" | "skipped" | "simulated";
  error: string | null;
}

export interface JevonianRouterStatus {
  healthy: boolean;
  url: string;
  detail: string | null;
}

export type JevonianNavTab =
  | "schedule"
  | "components"
  | "decision"
  | "backup"
  | "agents"
  | "projects"
  | "tester"
  | "logs";

export interface JevonianNavigationRequest {
  tab?: JevonianNavTab;
  agentId?: string;
  nonce?: number;
}

export interface JevonianEffectiveAgentSummary {
  agentId: string;
  routerEnabled: boolean;
  agentMode: "inherit" | "custom" | "disabled";
  timezone: string;
  precedence: "schedule_first" | "task_first";
  primaryTarget: JevonianTargetChoice & {
    speed: JevonianWindowSpeed | null;
    source: string;
    sourceLabel: string;
  };
  activeWindow: JevonianScheduleWindow | null;
  applicableWindows: JevonianScheduleWindow[];
  effectiveTaskRoutes: Record<JevonianTaskType, JevonianTaskRule | null>;
  effectiveWorkloadRoutes: Record<JevonianWorkloadCategory, JevonianWorkloadRule | null>;
  effectiveBackup: JevonianBackupBehavior;
  decision: {
    jevEnabled: boolean;
    provider: JevonianDecisionProvider;
    channel: JevonianBrainChannel;
    model: string;
    protocol: "systemone" | "openai-chat";
    hasApiKey: boolean;
    apiKeyPreview: string | null;
  };
  zcode: {
    enabled: boolean;
    hasApiKey: boolean;
    apiKeyPreview: string | null;
    preferredModel: string;
    fastModel: string;
    routeHeavyExecute: boolean;
  };
  plugins: {
    agyFastEnabled: boolean;
    agyContextModeEnabled: boolean;
    zcodeExecutorEnabled: boolean;
  };
  components: JevonianComponentToggles;
}

export interface JevonianStateSnapshot {
  config: JevonianConfig;
  agentConfigs: Record<string, AgentJevonianConfig>;
  effectiveAgents?: Record<string, JevonianEffectiveAgentSummary>;
  routerStatus: JevonianRouterStatus;
  activeScheduleWindow: JevonianScheduleWindow | null;
  totalLogs: number;
  projects?: JevonianProjectSummary[];
}

export interface UpdateJevonianConfigInput {
  config: JevonianConfig;
  decisionApiKey?: string | null;
  clearDecisionApiKey?: boolean;
  zcodeApiKey?: string | null;
  clearZcodeApiKey?: boolean;
}

export interface UpdateAgentJevonianConfigInput {
  agentId: string;
  config: AgentJevonianConfig;
  decisionApiKeyOverride?: string | null;
  clearDecisionApiKeyOverride?: boolean;
}

export interface QueryJevonianLogsInput {
  agentId?: string | null;
  projectName?: string | null;
  taskType?: JevonianTaskType | null;
  workloadCategory?: JevonianWorkloadCategory | null;
  decisionProvider?: JevonianDecisionProvider | null;
  limit?: number;
}

export interface JevonianLogsResponse {
  logs: JevonianLogEntry[];
  total: number;
  projects?: JevonianProjectSummary[];
}

export interface SimulateJevonianInput {
  prompt: string;
  agentId?: string | null;
  nowIso?: string | null;
  simulatePrimaryFailure?: boolean;
  recordLog?: boolean;
}

export interface SimulateJevonianResult {
  entry: JevonianLogEntry;
  effectiveTarget: JevonianTargetChoice;
  backupChain: JevonianTargetChoice[];
}

export interface TestJevonianDecisionInput {
  provider: JevonianDecisionProvider;
  channel: JevonianBrainChannel;
  model: string;
  baseUrl: string;
  accountId?: string | null;
  protocol?: "systemone" | "openai-chat";
  apiKey?: string | null;
  useStoredKey?: boolean;
  agentId?: string | null;
}

export interface TestJevonianDecisionResult {
  ok: boolean;
  latencyMs: number;
  message: string;
  choice?: string | null;
  confidence?: number | null;
}

export interface ClearJevonianLogsInput {
  agentId?: string | null;
}

export interface ClearJevonianLogsResult {
  deleted: number;
}

export const JEVONIAN_DECISION_PRESETS: Record<
  JevonianDecisionProvider,
  {
    label: string;
    defaultChannel: JevonianBrainChannel;
    defaultModel: string;
    defaultBaseUrl: string;
    defaultProtocol: "systemone" | "openai-chat";
    hint: string;
  }
> = {
  jev: {
    label: "JEV (TypeSafe System One)",
    defaultChannel: "typesafe",
    defaultModel: "jev-latest",
    defaultBaseUrl: "https://api.typesafe.ai/v1/systemone",
    defaultProtocol: "systemone",
    hint: "TypeSafe System One decision model using JEV API credentials.",
  },
  openrouter: {
    label: "OpenRouter",
    defaultChannel: "openrouter",
    defaultModel: "typesafe/jev-1.13",
    defaultBaseUrl: "https://openrouter.ai/api/alpha/decisions",
    defaultProtocol: "systemone",
    hint: "OpenRouter Decisions endpoint (or OpenRouter chat models via Base URL override).",
  },
  maya: {
    label: "Maya",
    defaultChannel: "maya",
    defaultModel: "maya-decision",
    defaultBaseUrl: "https://api.maya.ai/v1/systemone",
    defaultProtocol: "systemone",
    hint: "Maya decision model endpoint (supports SystemOne or OpenAI-compatible protocol).",
  },
  other: {
    label: "Other Providers",
    defaultChannel: "opencode-zen",
    defaultModel: "jev-1.13",
    defaultBaseUrl: "https://opencode.ai/zen/v1/systemone",
    defaultProtocol: "systemone",
    hint: "OpenCode Zen, Cloudflare Clef/Jev, OpenAI Decisions, Custom URL, or Local Heuristic.",
  },
};

export function decodeJevonianJson<T>(value: unknown): T {
  if (!isDynamicRecord(value)) throw new Error("Invalid Jevonian payload.");
  return value as T;
}

export function encodeJevonianJson(value: unknown): TeamProtocolV2Json {
  return value as TeamProtocolV2Json;
}

export function isValidHhMm(value: unknown): value is string {
  return isString(value) && /^([01]\d|2[0-3]):[0-5]\d$/u.test(value.trim());
}
