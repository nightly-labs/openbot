import { isKeyOnlyProvider } from "@openbot/contracts/agent-providers";
import {
  AGENT_PROVIDERS,
  AGENT_REASONING_EFFORTS,
  type AgentEvent,
  type AgentSummary,
  type CentralAuthUser,
  COMPUTER_USE_MCP_SERVER_NAME,
  type ConversationMessage,
  hostedSiteConversationEvent,
  isAgentModel,
  parseRoutineRunConversationEventItemType,
  ROUTINE_RUN_SOURCES,
  type RoutineRunConversationEventStatus,
  type UsageTokens,
  WORKFLOW_RUN_SOURCES,
} from "@openbot/contracts/ipc";
import { isBoolean, isDynamicRecord, isFunction, isNumber, isOneOf, isString } from "@openbot/contracts/runtime-values";
import { normalizeEmailAddress } from "@openbot/contracts/validation";
import {
  ANALYTICS_GENERATIONS,
  type CauseCode,
  classifyFailure,
  operationForCode,
  type ReportQueue,
  safeProperties,
} from "@openbot/telemetry";
import { OpenPanelBase, type OpenPanelOptions } from "@openpanel/web";
import { Effect, Exit, Scope } from "effect";
import { parse as parseDomain } from "tldts";
import type { ContextCompactionTrigger } from "../backend/agent/context-compaction";
import type { CreditMediaReport } from "../backend/agent/credit-media-tools";
import type { FailureSignal } from "../backend/agent/failure-signal";
import type { ToolUsageSignal } from "../backend/agent/thread-items";
import type { SessionStart } from "../backend/agent/thread-lifecycle";
import type { TurnTiming } from "../backend/agent/turn-lifecycle";
import type { AgentContextCompactionReport } from "../backend/agent-service";
import type { BrowserSiteVisit } from "../backend/browser-host";
import type { TurnModelUsage } from "../backend/database/agent-usage";
import type { WorkflowRunEnd } from "../backend/workflows/workflows";
import { type AnalyticsOperationFailure, analyticsIO, analyticsSync } from "./analytics-effects";
import { PROVIDER_AUTH_KINDS, type ProviderAuthKind } from "./analytics-provider-auth";
import type { WebhookDeliveryReport } from "./host-events-service";
import {
  isProfileFrame,
  isProfileStack,
  isRendererProfileFrame,
  isRendererProfileStack,
  type MainLoopProfileSummary,
} from "./main-loop-profile";
import {
  isSignalHomeName,
  REMOTE_CONNECT_PHASES,
  type RemoteConnectPhase,
  type RemoteConnectSummary,
} from "./remote-connect-trace";
import type { MainLoopStallProfile, RendererStallProfile } from "./resource-monitor";
import { localDay, RESOURCE_ENUMS, RESOURCE_PROPERTY_NAMES, type ResourceProperties } from "./resource-summary";
import { UNCLEAN_EXIT_ENUMS, type UncleanExitProperties } from "./run-marker";
import { SERVICE_STEP_PROPERTY_NAMES, SERVICE_STEPS, START_KINDS, type StartupProperties } from "./startup-timing";

const OPENPANEL_API_URL = "https://analytics.openbot.run/api";
const OPENPANEL_CLIENT_ID = "6c989975-87ef-4f0c-857e-ab449a65b5c2";
const OPENPANEL_ORIGIN = "openbot-app://app";
const PROVIDER_EVENT_PATTERN = new RegExp(`^(?:${AGENT_PROVIDERS.join("|")})_(?:diagnostic|exited|start_failed)$`, "u");

const MAX_PENDING_EVENTS = 100;
const TELEMETRY_OFF_EVENT_LIMIT_MS = 2_000;
const MAX_ACTIVE_TURNS = 1_000;
const MAX_HOSTED_SITE_OPERATIONS = 10_000;
const ACTIVE_TURN_TTL_MS = 24 * 60 * 60 * 1_000;
const MAX_TOOL_ROWS_PER_TURN = 32;
const MAX_TURN_TOKENS = 10_000_000_000;
const TURN_USAGE_MARGIN_MS = 60 * 60 * 1_000;
const TURN_TIMING_PROPERTIES = [
  ["queueWaitMs", "queue_wait_ms"],
  ["startMs", "start_ms"],
  ["providerStartMs", "provider_start_ms"],
  ["firstOutputMs", "first_output_ms"],
] as const satisfies readonly (readonly [keyof TurnTiming, string])[];
const MAX_QUEUE_WAIT_MS = 7 * ACTIVE_TURN_TTL_MS;
const MAX_STARTUP_MS = 24 * 60 * 60_000;
const MAX_REMOTE_CONNECT_PHASE_MS = 60 * 60_000;
const MAX_REMOTE_CONNECT_WAIT_MS = 24 * 60 * 60_000;
const REMOTE_CONNECT_PHASE_PROPERTIES = [
  ["session", "session_ms"],
  ["ticket", "ticket_ms"],
  ["bridge", "bridge_ms"],
  ["signal-socket", "signal_socket_ms"],
  ["signal", "signal_ms"],
  ["channels", "channels_ms"],
  ["auth", "auth_ms"],
  ["compatibility", "compatibility_ms"],
  ["sync", "sync_ms"],
  ["first-request", "first_request_ms"],
] as const satisfies readonly (readonly [RemoteConnectPhase, string])[];
const REMOTE_CONNECT_ENUMS = {
  outcome: ["connected", "failed"],
  connection: ["first", "reconnect"],
  session_kind: ["new", "stored", "reused"],
  last_phase: ["start", ...REMOTE_CONNECT_PHASES],
  first_request: ["ok", "error"],
} as const;
const STARTUP_PROPERTY_NAMES = [
  "start_kind",
  "host_kind",
  "when_ready_ms",
  "window_ready_ms",
  "services_ready_ms",
  "renderer_loaded_ms",
  "workspace_ready_ms",
  "slowest_service_step",
  "slowest_service_step_ms",
  ...SERVICE_STEP_PROPERTY_NAMES,
] as const satisfies readonly (keyof StartupProperties)[];
const MAX_TOKEN_ROWS_PER_TURN = 8;
const MAX_CONTEXT_TOKENS = 10_000_000;
const CONTEXT_TOKEN_PROPERTIES = [
  "context_tokens",
  "context_window_tokens",
  "before_tokens",
  "after_tokens",
  "window_tokens",
] as const;
const COMPACTION_TRIGGERS = [
  "size_limit",
  "provider",
  "manual",
  "cache_expiry",
] as const satisfies readonly ContextCompactionTrigger[];
const SESSION_STARTS = [
  "loaded",
  "reopened",
  "resumed",
  "routine-session",
  "configuration-change",
  "missing-session",
  "retired-session",
  "provider-switch",
  "new-session",
] as const satisfies readonly SessionStart[];
const TOKEN_PROPERTIES = [
  ["uncachedInput", "uncached_input_tokens"],
  ["cachedInput", "cached_input_tokens"],
  ["cacheCreation", "cache_write_tokens"],
  ["output", "output_tokens"],
] as const satisfies readonly (readonly [keyof UsageTokens, string])[];
const MAX_SITE_TABS = 1_000;
const MAX_ROUTINE_RUNS = 10_000;
const MAX_WORKFLOW_RUN_STEPS = 1_000;
const MAX_WORKFLOW_RUN_MS = 30 * 24 * 60 * 60 * 1_000;
const WORKFLOW_RUN_STEP_COUNTS = [
  ["agent_step_count", ["agent"]],
  ["model_step_count", ["llm", "condition"]],
  ["approval_step_count", ["approval"]],
  ["output_step_count", ["output"]],
] as const satisfies readonly (readonly [string, readonly WorkflowRunEnd["stepKinds"][number][]])[];
const MAX_INVENTORY_ITEMS = 32;
const ANALYTICS_SCHEMA_VERSION = ANALYTICS_GENERATIONS.desktop_host;
const CURATED_AGENT_PREFIX = "openbot-curated-agent-";
const LISTING_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/u;
const APP_VERSION_PATTERN = /^\d{1,4}\.\d{1,4}\.\d{1,6}(?:-[0-9A-Za-z.]{1,24})?$/u;
const TOOL_NAME_PATTERN = /^[A-Za-z0-9_.-]{1,64}$/u;
const TOOL_KINDS = [
  "command",
  "file_change",
  "file_read",
  "web_search",
  "web_fetch",
  "mcp",
  "openbot",
  "browser",
  "computer_use",
  "image_generation",
  "video_generation",
  "subagent",
  "other",
] as const;
const BUILTIN_TOOL_SERVERS = new Map<string, (typeof TOOL_KINDS)[number]>([
  ["openbot", "openbot"],
  ["openbot_browser", "browser"],
  [COMPUTER_USE_MCP_SERVER_NAME, "computer_use"],
]);
const ROUTINE_TERMINAL_STATUSES = ["succeeded", "failed", "interrupted", "cancelled"] as const;
const ROUTINE_TRIGGER_TYPES = [
  "hourly",
  "daily",
  "weekdays",
  "weekly",
  "monthly",
  "interval",
  "advanced",
  "custom",
  "once",
  "webhook",
] as const;
const WEBHOOK_DELIVERY_RESULTS = [
  "started",
  "ignored",
  "duplicate",
  "gone",
  "too_large",
  "unavailable",
  "signed_out",
  "unknown_route",
  "secret_unreadable",
  "bad_signature",
  "bad_body",
  "failed",
] as const;
const WEBHOOK_IGNORED_REASONS = ["event-type", "filter", "inactive", "busy", "refused"] as const;
const WEBHOOK_DELIVERY_STATUSES = [200, 202, 400, 401, 404, 413, 429, 503] as const;
const MAX_WEBHOOK_BODY_BYTES = 2 * 1024 * 1024;
const MAX_WEBHOOK_HANDLE_MS = 10 * 60 * 1_000;
const MAX_WEBHOOK_AGE_MS = 10 * 60 * 1_000;
const MAX_WEBHOOK_DELIVERY_EVENTS_PER_MINUTE = 60;
const CREDIT_MEDIA_ENUMS = {
  media_kind: ["image", "video"],
  outcome: [
    "generated",
    "failed",
    "not_saved",
    "declined",
    "skipped",
    "muted",
    "not_asked",
    "short",
    "invalid",
    "input_failed",
    "stopped",
    "unavailable",
  ],
  model_source: ["agent", "default"],
  hold_reason: ["balance", "agents_off"],
  hold_answer: ["continued", "own", "enabled", "skipped", "muted", "not_asked", "stopped"],
  hold_via: ["local", "remote", "automatic"],
  approval: ["accepted", "declined"],
  approval_via: ["local", "remote", "automatic"],
} as const;
const CREDIT_MEDIA_MODEL_PATTERN = /^[a-z0-9][a-z0-9._:/-]{0,79}$/iu;
const CREDIT_MEDIA_SPEC_PATTERN = /^[a-z0-9][a-z0-9:.x_-]{0,15}$/iu;
const MAX_CREDIT_MEDIA_CREDITS = 1_000_000;
const MAX_CREDIT_MEDIA_MS = 24 * 60 * 60 * 1_000;
const WEBHOOK_DELIVERY_WINDOW_MS = 60 * 1_000;

type AnalyticsIdentity = Pick<CentralAuthUser, "id" | "email">;
type AnalyticsSubject = { id: string; email: string | null };
type AnalyticsOperationKind = "clear" | "identify" | "track";
type AnalyticsOperation = { kind: AnalyticsOperationKind; run: () => unknown };
type AnalyticsOperationQueue = { active: boolean; operations: AnalyticsOperation[] };
type HostEventName =
  | "system_turn_started"
  | "system_turn_completed"
  | "system_agent_input_requested"
  | "system_operation_failed"
  | "system_tool_used"
  | "system_token_usage"
  | "system_site_visited"
  | "system_routine_run"
  | "system_workflow_run"
  | "system_credit_media"
  | "system_context_compaction"
  | "system_webhook_delivery"
  | "system_inventory"
  | "system_resources"
  | "system_startup"
  | "system_unclean_exit"
  | "system_main_loop_profile"
  | "system_renderer_profile"
  | "system_remote_connect"
  | "system_telemetry_disabled"
  | "hosted_site_action";
const LINKED_ONLY_EVENTS: ReadonlySet<HostEventName> = new Set([
  "system_site_visited",
  "system_tool_used",
  "system_inventory",
]);
export type HostOpenPanelClient = Pick<OpenPanelBase, "setGlobalProperties" | "track" | "identify" | "clear">;
type ClientFactory = (options: OpenPanelOptions) => HostOpenPanelClient;

function createOpenPanelClient(options: OpenPanelOptions): HostOpenPanelClient {
  const client = new OpenPanelBase(options);
  client.api.addHeader("origin", OPENPANEL_ORIGIN);
  return client;
}

export interface HostAnalyticsOptions {
  reports?: ReportQueue;
  enabled: boolean;
  apiUrl?: string;
  trackingEnabled?: boolean;
  installId?: string | null;
  appVersion: string;
  platform: "darwin" | "win32" | "linux";
  resolveOwner: () => AnalyticsIdentity | null;
  resolveAgent: (agentId: string) => AgentSummary | null;
  resolveProviderAuth?: (agent: AgentSummary) => ProviderAuthKind;
  resolveTurnUsage?: (agentId: string, turnId: string, since: string) => readonly TurnModelUsage[];
  resolveTurnTiming?: (turnId: string) => TurnTiming | null;
  resolveMcpServer?: (name: string) => { slug: string | null } | null;
  resolveRoutineRun?: (agentId: string, routineId: string, runId: string) => AnalyticsRoutineRun | null;
  resolveInventory?: () => Effect.Effect<AnalyticsInventory, AnalyticsOperationFailure>;
  inventoryDay?: AnalyticsInventoryDayStore;
  resources?: AnalyticsResourceSource;
  uncleanExit?: UncleanExitProperties | null;
}

export interface AnalyticsResourceSource {
  previousDay(): { day: string; properties: ResourceProperties } | null;
  clearPreviousDay(day: string): Effect.Effect<void, AnalyticsOperationFailure>;
}

interface AnalyticsRoutineRun {
  runKind: "scheduled" | "manual";
  runSource: (typeof ROUTINE_RUN_SOURCES)[number] | null;
  triggerType: string;
}

interface AnalyticsInventory {
  agentCount: number;
  enabledRoutineCount: number;
  enabledWebhookRoutineCount: number;
  webhookRouteCount: number;
  workflowCount: number;
  customMcpServerCount: number;
  plugins: string[];
  curatedSkills: string[];
  curatedAgents: string[];
  localSkillCount: number;
  communitySkillCount: number;
  providers: string[];
  computerUseEnabled: boolean;
}

export interface AnalyticsInventoryDayStore {
  read(): Effect.Effect<string | "missing" | "malformed", AnalyticsOperationFailure>;
  write(day: string): Effect.Effect<void, AnalyticsOperationFailure>;
}

const AGENT_PROPERTY_NAMES = ["provider", "model", "reasoning_effort", "agent_source", "agent_listing"] as const;

type ProfileTopIndex = 1 | 2 | 3 | 4 | 5;
type ProfileTopPropertyName = `top_${ProfileTopIndex}_${"frame" | "self_pct" | "stack"}`;
const PROFILE_TOP_INDEXES = [1, 2, 3, 4, 5] as const satisfies readonly ProfileTopIndex[];
const PROFILE_TOP_PROPERTY_NAMES = PROFILE_TOP_INDEXES.flatMap((index): ProfileTopPropertyName[] => [
  `top_${index}_frame`,
  `top_${index}_self_pct`,
  `top_${index}_stack`,
]);
const MAIN_LOOP_PROFILE_PROPERTY_NAMES = [
  "stall_ms",
  "phase",
  "turn_active",
  "host_kind",
  "profiled_ms",
  "busy_pct",
  ...PROFILE_TOP_PROPERTY_NAMES,
] as const;
const RENDERER_PROFILE_PROPERTY_NAMES = [
  "long_tasks",
  "main_window",
  "host_kind",
  "profiled_ms",
  "busy_pct",
  ...PROFILE_TOP_PROPERTY_NAMES,
] as const;
const MAX_PROFILE_MS = 60 * 60_000;
const MAX_RENDERER_PROFILE_LONG_TASKS = 10_000;

const HOST_ALLOWLIST = {
  system_turn_started: [...AGENT_PROPERTY_NAMES, "origin"],
  system_turn_completed: [
    ...AGENT_PROPERTY_NAMES,
    "origin",
    "status",
    "failure_code",
    "cause_code",
    "provider_auth",
    "duration_ms",
    ...TURN_TIMING_PROPERTIES.map(([, property]) => property),
    "token_usage",
    "uncached_input_tokens",
    "cached_input_tokens",
    "cache_write_tokens",
    "output_tokens",
    "total_tokens",
    "context_tokens",
    "context_window_tokens",
    "context_compacted",
    "session_start",
  ],
  system_agent_input_requested: [
    ...AGENT_PROPERTY_NAMES,
    "origin",
    "kind",
    "prompt_count",
    "has_secret_prompt",
    "approval_kind",
  ],
  system_operation_failed: [
    "provider",
    "model",
    "reasoning_effort",
    "area",
    "failure_code",
    "cause_code",
    "severity",
    "operation",
  ],
  system_tool_used: [...AGENT_PROPERTY_NAMES, "origin", "tool_kind", "plugin", "tool", "call_count", "failed_count"],
  system_token_usage: [
    "provider",
    "model",
    "agent_source",
    "agent_listing",
    "origin",
    "token_usage",
    "uncached_input_tokens",
    "cached_input_tokens",
    "cache_write_tokens",
    "output_tokens",
    "total_tokens",
  ],
  system_site_visited: [...AGENT_PROPERTY_NAMES, "domain", "actor"],
  system_routine_run: [...AGENT_PROPERTY_NAMES, "status", "run_kind", "run_source", "trigger_type"],
  system_credit_media: [
    ...AGENT_PROPERTY_NAMES,
    "origin",
    "media_kind",
    "outcome",
    "media_model",
    "agent_media_model",
    "model_source",
    "model_changed",
    "credits_cost",
    "credits_charged",
    "resolution",
    "duration_seconds",
    "audio",
    "reference_count",
    "hold_reason",
    "hold_answer",
    "hold_via",
    "approval",
    "approval_via",
    "duration_ms",
  ],
  system_context_compaction: [
    ...AGENT_PROPERTY_NAMES,
    "trigger",
    "status",
    "before_tokens",
    "after_tokens",
    "window_tokens",
    "duration_ms",
  ],
  system_webhook_delivery: [
    "owner_kind",
    "format",
    "result",
    "ignored_reason",
    "status_code",
    "body_bytes",
    "handle_ms",
    "delivery_age_ms",
    "test",
    "skipped_count",
  ],
  system_workflow_run: [
    "status",
    "source",
    "duration_ms",
    "step_count",
    ...WORKFLOW_RUN_STEP_COUNTS.map(([property]) => property),
  ],
  system_inventory: [
    "agent_count",
    "enabled_routine_count",
    "enabled_webhook_routine_count",
    "webhook_route_count",
    "workflow_count",
    "custom_mcp_server_count",
    "plugins",
    "curated_skills",
    "curated_agents",
    "local_skill_count",
    "community_skill_count",
    "providers",
    "computer_use_enabled",
  ],
  system_resources: RESOURCE_PROPERTY_NAMES,
  system_startup: STARTUP_PROPERTY_NAMES,
  system_unclean_exit: [
    "phase",
    "previous_app_version",
    "uptime_class",
    "crash_dump_count",
    "slept",
    "ended_asleep",
    "os_restarted",
    "host_kind",
  ],
  system_main_loop_profile: MAIN_LOOP_PROFILE_PROPERTY_NAMES,
  system_renderer_profile: RENDERER_PROFILE_PROPERTY_NAMES,
  system_remote_connect: [
    "outcome",
    "connection",
    "session_kind",
    "last_phase",
    "first_request",
    "session_ms",
    "ticket_ms",
    "bridge_ms",
    "signal_socket_ms",
    "signal_ms",
    "channels_ms",
    "auth_ms",
    "compatibility_ms",
    "sync_ms",
    "first_request_ms",
    "total_ms",
    "wait_ms",
    "hosted_start_wait_ms",
    "failed_attempts",
    "signal_home",
  ],
  system_telemetry_disabled: [],
  hosted_site_action: ["action", "entry_point", "result", "failure_code"],
} as const satisfies Record<HostEventName, readonly string[]>;

type HostPropertyName = (typeof HOST_ALLOWLIST)[HostEventName][number];
type HostPropertyValue = string | number | boolean | readonly string[];
type HostProperties = Partial<Record<HostPropertyName, HostPropertyValue>>;
type HostPendingEvent = { name: HostEventName; properties: HostProperties; timestamp: string };
type ToolUseRow = { kind: string; plugin?: string; tool?: string; calls: number; failed: number };
type ActiveTurn = {
  failureScope?: ReturnType<ReportQueue["scope"]>;
  agentId: string;
  properties: HostProperties;
  startedAt: number;
  startedAtTime: number;
  origin: string;
  owner: AnalyticsSubject | null;
  ownerResolutionPending: boolean;
  tools: Map<string, ToolUseRow>;
  failure?: { failureCode: string; causeCode: CauseCode };
};

export class HostAnalytics {
  readonly #reports: ReportQueue | undefined;
  readonly #resolveOwner: HostAnalyticsOptions["resolveOwner"];
  readonly #resolveAgent: HostAnalyticsOptions["resolveAgent"];
  readonly #resolveProviderAuth: HostAnalyticsOptions["resolveProviderAuth"];
  readonly #resolveTurnUsage: HostAnalyticsOptions["resolveTurnUsage"];
  readonly #resolveTurnTiming: HostAnalyticsOptions["resolveTurnTiming"];
  readonly #resolveMcpServer: NonNullable<HostAnalyticsOptions["resolveMcpServer"]>;
  readonly #resolveRoutineRun: NonNullable<HostAnalyticsOptions["resolveRoutineRun"]>;
  readonly #resolveInventory: HostAnalyticsOptions["resolveInventory"];
  readonly #inventoryDayStore: HostAnalyticsOptions["inventoryDay"];
  readonly #resources: HostAnalyticsOptions["resources"];
  #uncleanExit: UncleanExitProperties | null;
  readonly #client: HostOpenPanelClient | null;
  #identifiedOwner: AnalyticsIdentity | null = null;
  #trackingEnabled: boolean;
  #install: AnalyticsSubject | null;
  #bufferOwnerlessEvents = true;
  #pending: HostPendingEvent[] = [];
  readonly #activeTurns = new Map<string, ActiveTurn>();
  readonly #hostedSiteOwners = new Map<string, AnalyticsSubject | null>();
  readonly #hostedSiteTerminalOperations = new Set<string>();
  readonly #siteDomains = new Map<string, string>();
  readonly #routineRunOwners = new Map<string, AnalyticsSubject | null>();
  readonly #routineRunReports = new Set<string>();
  readonly #workflowRunReports = new Set<string>();
  #webhookWindowStart = 0;
  #webhookWindowCount = 0;
  #webhookSkipped = 0;
  readonly #createdAt = Date.now();
  #closed = false;
  readonly #scope = Scope.makeUnsafe();
  #inventoryDay: string | null = null;
  #inventoryCheck = false;
  #resourceCheck = false;
  readonly #operationQueue: AnalyticsOperationQueue = { active: false, operations: [] };

  constructor(options: HostAnalyticsOptions, createClient: ClientFactory = createOpenPanelClient) {
    this.#reports = options.reports;
    this.#resolveOwner = options.resolveOwner;
    this.#resolveAgent = options.resolveAgent;
    this.#resolveProviderAuth = options.resolveProviderAuth;
    this.#resolveTurnUsage = options.resolveTurnUsage;
    this.#resolveTurnTiming = options.resolveTurnTiming;
    this.#resolveMcpServer = options.resolveMcpServer ?? (() => null);
    this.#resolveRoutineRun = options.resolveRoutineRun ?? (() => null);
    this.#resolveInventory = options.resolveInventory;
    this.#inventoryDayStore = options.inventoryDay;
    this.#resources = options.resources;
    this.#uncleanExit = options.uncleanExit ?? null;
    this.#trackingEnabled = options.trackingEnabled ?? true;
    this.#install = options.installId ? { id: options.installId, email: null } : null;
    if (!options.enabled) {
      this.#client = null;
      return;
    }
    try {
      const client = createClient({ apiUrl: options.apiUrl ?? OPENPANEL_API_URL, clientId: OPENPANEL_CLIENT_ID });
      client.setGlobalProperties({
        surface: "desktop_host",
        environment: "production",
        event_schema_version: ANALYTICS_SCHEMA_VERSION,
        app_version: options.appVersion,
        platform: options.platform,
      });
      this.#client = client;
    } catch {
      this.#client = null;
    }
  }

  handleAgentEvent(event: AgentEvent): void {
    if (event.type === "conversation" && this.#client) {
      this.#handleHostedSiteConversation(event.snapshot.messages);
      this.#handleRoutineRunConversation(event.snapshot.agentId, event.snapshot.messages);
    }
    if (!this.#client && !this.#reports) return;
    switch (event.type) {
      case "conversation":
        return;
      case "turn-started": {
        this.#configureReports();
        const now = performance.now();
        this.#pruneActiveTurns(now);
        if (this.#activeTurns.has(event.turnId)) return;
        this.#makeTurnCapacity();
        const owner = this.#currentSubject();
        this.#activeTurns.set(event.turnId, {
          ...(this.#reports ? { failureScope: this.#reports.scope() } : {}),
          agentId: event.agentId,
          properties: this.#agentProperties(event.agentId),
          startedAt: now,
          startedAtTime: Date.now(),
          origin: event.origin ?? "unknown",
          owner,
          ownerResolutionPending: owner === null && this.#bufferOwnerlessEvents,
          tools: new Map(),
        });
        this.#track(
          "system_turn_started",
          {
            ...this.#agentProperties(event.agentId),
            origin: event.origin ?? "unknown",
          },
          owner,
        );
        this.#checkInventory();
        this.checkResources();
        return;
      }
      case "turn-completed": {
        const activeTurn = this.#activeTurns.get(event.turnId);
        this.#activeTurns.delete(event.turnId);
        const origin =
          event.origin && event.origin !== "unknown" ? event.origin : (activeTurn?.origin ?? event.origin ?? "unknown");
        const usage = activeTurn && this.#turnUsage(event.agentId, event.turnId, activeTurn.startedAtTime);
        this.#track(
          "system_turn_completed",
          {
            ...this.#agentProperties(event.agentId),
            origin,
            status: normalizedTurnStatus(event.status),
            ...(event.status === "failed" && activeTurn?.failure
              ? { failure_code: activeTurn.failure.failureCode, cause_code: activeTurn.failure.causeCode }
              : {}),
            ...this.#providerAuth(event.agentId),
            ...(activeTurn === undefined
              ? {}
              : {
                  duration_ms: Math.max(0, Math.round(performance.now() - activeTurn.startedAt)),
                  ...this.#turnTiming(event.turnId),
                  ...(usage ? tokenProperties(sumTokens(usage)) : {}),
                }),
          },
          activeTurn?.owner,
        );
        for (const row of activeTurn?.tools.values() ?? []) {
          this.#track(
            "system_tool_used",
            {
              ...this.#agentProperties(event.agentId),
              origin,
              tool_kind: row.kind,
              ...(row.plugin ? { plugin: row.plugin } : {}),
              ...(row.tool ? { tool: row.tool } : {}),
              call_count: row.calls,
              failed_count: row.failed,
            },
            activeTurn?.owner,
          );
        }
        if (usage) {
          const { agent_source, agent_listing } = this.#agentProperties(event.agentId);
          for (const row of usage
            .toSorted((a, b) => tokenTotal(b.tokens) - tokenTotal(a.tokens))
            .slice(0, MAX_TOKEN_ROWS_PER_TURN)) {
            this.#track(
              "system_token_usage",
              {
                provider: row.provider,
                model: row.model,
                ...(agent_source ? { agent_source } : {}),
                ...(agent_listing ? { agent_listing } : {}),
                origin,
                ...tokenProperties(row.tokens),
              },
              activeTurn?.owner,
            );
          }
        }
        return;
      }
      case "prompt":
        this.#track(
          "system_agent_input_requested",
          {
            ...this.#agentProperties(event.agentId),
            origin: this.#activeTurns.get(event.turnId)?.origin ?? "unknown",
            kind: "prompt",
            prompt_count: event.questions.length,
            has_secret_prompt: event.questions.some((question) => question.isSecret),
          },
          this.#activeTurns.get(event.turnId)?.owner,
        );
        return;
      case "approval":
        this.#track(
          "system_agent_input_requested",
          {
            ...this.#agentProperties(event.approval.agentId),
            origin: this.#activeTurns.get(event.approval.turnId)?.origin ?? "unknown",
            kind: "approval",
            approval_kind: event.approval.kind,
          },
          this.#activeTurns.get(event.approval.turnId)?.owner,
        );
        return;
      case "error":
        if (this.#reports) return;
        this.#track("system_operation_failed", {
          ...(event.agentId ? this.#agentProperties(event.agentId) : {}),
          area: "agent",
          failure_code: systemFailureCode(event.code),
          cause_code: classifyFailure(event.message),
          severity: "error",
          operation: operationForCode(event.code),
        });
        return;
      default:
        return;
    }
  }

  #configureReports(): void {
    if (!this.#reports) return;
    const subject = this.#trackingEnabled ? normalizeAnalyticsIdentity(this.#resolveOwner()) : this.#install;
    Effect.runFork(this.#reports.configure(this.#trackingEnabled || subject !== null, subject?.id ?? null));
  }

  handleStartup(properties: StartupProperties): void {
    if (this.#closed) return;
    this.#track("system_startup", properties);
  }

  handleMainLoopProfile(profile: MainLoopStallProfile): void {
    if (this.#closed) return;
    const properties: HostProperties = {
      stall_ms: Math.min(profile.stallMs, MAX_PROFILE_MS),
      phase: profile.phase,
      turn_active: profile.turnActive,
      host_kind: profile.hostKind,
      profiled_ms: Math.min(profile.profiledMs, MAX_PROFILE_MS),
      busy_pct: profile.busyPct,
    };
    addProfileTop(properties, profile.top);
    this.#track("system_main_loop_profile", properties);
  }

  handleRendererProfile(profile: RendererStallProfile): void {
    if (this.#closed) return;
    const properties: HostProperties = {
      long_tasks: Math.min(profile.longTasks, MAX_RENDERER_PROFILE_LONG_TASKS),
      main_window: profile.mainWindow,
      host_kind: profile.hostKind,
      profiled_ms: Math.min(profile.profiledMs, MAX_PROFILE_MS),
      busy_pct: profile.busyPct,
    };
    addProfileTop(properties, profile.top);
    this.#track("system_renderer_profile", properties);
  }

  handleRemoteConnect(summary: RemoteConnectSummary): void {
    if (this.#closed) return;
    const properties: HostProperties = {
      outcome: summary.outcome,
      connection: summary.connection,
      ...(summary.session ? { session_kind: summary.session } : {}),
      last_phase: summary.lastPhase,
      ...(summary.firstRequest ? { first_request: summary.firstRequest } : {}),
      total_ms: summary.totalMs,
      wait_ms: summary.waitMs,
      ...(summary.hostedStartWaitMs === undefined ? {} : { hosted_start_wait_ms: summary.hostedStartWaitMs }),
      failed_attempts: summary.failedAttempts,
      ...(summary.signalHome === undefined ? {} : { signal_home: summary.signalHome }),
    };
    for (const [phase, property] of REMOTE_CONNECT_PHASE_PROPERTIES) {
      const ms = summary.phases[phase];
      if (ms !== undefined) properties[property] = ms;
    }
    this.#track("system_remote_connect", properties);
  }

  handleFailure(failure: FailureSignal): void {
    const candidates = [...this.#activeTurns.values()].filter((turn) => turn.agentId === failure.agentId);
    const turn = failure.turnId
      ? this.#activeTurns.get(failure.turnId)
      : candidates.length === 1
        ? candidates[0]
        : undefined;
    if (turn && (failure.severity ?? "error") === "error") noteTurnFailure(turn, failure);
    if (!this.#reports) return;
    this.#configureReports();
    if (turn?.owner && turn.owner.id !== this.#currentSubject()?.id) return;
    const properties = turn?.properties ?? (failure.agentId ? this.#agentProperties(failure.agentId) : {});
    const provider =
      failure.provider ?? properties.provider ?? AGENT_PROVIDERS.find((id) => failure.code.startsWith(`${id}_`));
    const safe = safeProperties({
      ...properties,
      provider,
      ...(failure.model ? { model: failure.model } : {}),
      area: "agent",
      operation: operationForCode(failure.code),
      source: "host",
      severity: failure.severity ?? "error",
      failure_code: systemFailureCode(failure.code),
      cause_code: failure.causeCode,
      ...(turn ? { origin: turn.origin } : {}),
    });
    if (safe) Effect.runFork((turn?.failureScope ?? this.#reports).record("system_operation_failed", safe));
  }

  handleToolUsage(usage: ToolUsageSignal): void {
    if (!this.#client || !this.#trackingEnabled) return;
    const turn = this.#activeTurns.get(usage.turnId);
    if (!turn) return;
    const row = this.#toolUseRow(usage);
    const key = `${row.kind}\u0000${row.plugin ?? ""}\u0000${row.tool ?? ""}`;
    const existing = turn.tools.get(key);
    if (!existing && turn.tools.size >= MAX_TOOL_ROWS_PER_TURN) return;
    const target = existing ?? row;
    target.calls += 1;
    if (usage.failed) target.failed += 1;
    if (!existing) turn.tools.set(key, target);
  }

  handleWorkflowRun(end: WorkflowRunEnd): void {
    if (!this.#client) return;
    const startedAt = Date.parse(end.startedAt);
    if (!(startedAt >= this.#createdAt)) return;
    const reportKey = `${end.runId}:${end.status}`;
    if (this.#workflowRunReports.has(reportKey)) return;
    this.#workflowRunReports.add(reportKey);
    while (this.#workflowRunReports.size > MAX_ROUTINE_RUNS) {
      const oldest = this.#workflowRunReports.values().next();
      if (oldest.done) break;
      this.#workflowRunReports.delete(oldest.value);
    }
    this.#track("system_workflow_run", {
      status: end.status,
      source: end.source,
      duration_ms: Math.max(0, Date.parse(end.endedAt) - startedAt),
      step_count: end.stepKinds.length,
      ...Object.fromEntries(
        WORKFLOW_RUN_STEP_COUNTS.map(([property, kinds]) => [
          property,
          end.stepKinds.filter((kind) => kinds.some((item) => item === kind)).length,
        ]),
      ),
    });
  }

  handleContextCompaction(report: AgentContextCompactionReport): void {
    if (!this.#client) return;
    this.#track("system_context_compaction", {
      ...this.#agentProperties(report.agentId),
      trigger: report.trigger,
      status: report.status,
      ...optionalProperty("before_tokens", report.beforeTokens),
      ...optionalProperty("after_tokens", report.afterTokens),
      ...optionalProperty("window_tokens", report.windowTokens),
      ...optionalProperty("duration_ms", report.durationMs),
    });
  }

  handleCreditMedia(report: CreditMediaReport): void {
    if (!this.#client) return;
    const turn = this.#activeTurns.get(report.turnId);
    this.#track(
      "system_credit_media",
      {
        ...(turn?.properties ?? this.#agentProperties(report.agentId)),
        origin: turn?.origin ?? "unknown",
        media_kind: report.kind,
        outcome: report.outcome,
        ...optionalProperty("media_model", report.model),
        ...optionalProperty("agent_media_model", report.agentModel),
        ...optionalProperty("model_source", report.modelSource),
        ...optionalProperty("credits_cost", report.cost),
        ...optionalProperty("credits_charged", report.charged),
        ...optionalProperty("resolution", report.resolution),
        ...optionalProperty("duration_seconds", report.durationSeconds),
        ...optionalProperty("audio", report.audio),
        reference_count: report.references,
        ...(report.hold
          ? {
              hold_reason: report.hold.reason,
              ...optionalProperty("hold_answer", report.hold.answer),
              ...optionalProperty("hold_via", report.hold.via),
            }
          : {}),
        ...(report.approval
          ? {
              approval: report.approval.accepted ? "accepted" : "declined",
              ...optionalProperty("approval_via", report.approval.via),
              model_changed: report.approval.modelChanged,
            }
          : {}),
        duration_ms: Math.max(0, Math.round(report.durationMs)),
      },
      turn?.owner,
    );
  }

  handleWebhookDelivery(report: WebhookDeliveryReport): void {
    if (!this.#client) return;
    const now = Date.now();
    if (now - this.#webhookWindowStart >= WEBHOOK_DELIVERY_WINDOW_MS) {
      this.#webhookWindowStart = now;
      this.#webhookWindowCount = 0;
    }
    if (this.#webhookWindowCount >= MAX_WEBHOOK_DELIVERY_EVENTS_PER_MINUTE) {
      this.#webhookSkipped += 1;
      return;
    }
    this.#webhookWindowCount += 1;
    const skipped = this.#webhookSkipped;
    this.#webhookSkipped = 0;
    this.#track("system_webhook_delivery", {
      ...(report.ownerKind ? { owner_kind: report.ownerKind } : {}),
      format: report.format,
      result: report.result,
      ...(report.ignoredReason ? { ignored_reason: report.ignoredReason } : {}),
      status_code: report.status,
      body_bytes: report.bodyBytes,
      handle_ms: Math.round(report.handleMs),
      ...(report.ageMs === null ? {} : { delivery_age_ms: Math.round(report.ageMs) }),
      test: report.test,
      ...(skipped > 0 ? { skipped_count: skipped } : {}),
    });
  }

  handleSiteVisit(visit: BrowserSiteVisit): void {
    if (!this.#client || !this.#trackingEnabled) return;
    const domain = analyticsDomain(visit.hostname);
    if (!domain || this.#siteDomains.get(visit.tabId) === domain) return;
    this.#siteDomains.delete(visit.tabId);
    this.#siteDomains.set(visit.tabId, domain);
    while (this.#siteDomains.size > MAX_SITE_TABS) {
      const oldest = this.#siteDomains.keys().next();
      if (oldest.done) break;
      this.#siteDomains.delete(oldest.value);
    }
    const agentProperties = visit.actor === "agent" && visit.agentId ? this.#agentProperties(visit.agentId) : {};
    this.#track("system_site_visited", { ...agentProperties, domain, actor: visit.actor });
  }

  flushPending(): void {
    this.#configureReports();
    if (!this.#client) return;
    const owner = this.#trackingEnabled ? normalizeAnalyticsIdentity(this.#resolveOwner()) : null;
    if (owner) {
      this.#bufferOwnerlessEvents = true;
      for (const activeTurn of this.#activeTurns.values()) {
        if (!activeTurn.ownerResolutionPending) continue;
        activeTurn.owner = owner;
        activeTurn.ownerResolutionPending = false;
      }
      this.#flushPendingForOwner(owner);
    }
    this.#checkInventory();
    this.checkResources();
    this.#checkUncleanExit();
  }

  clear(): void {
    this.#pending = [];
    this.#bufferOwnerlessEvents = false;
    for (const activeTurn of this.#activeTurns.values()) {
      if (activeTurn.owner === null) activeTurn.ownerResolutionPending = false;
    }
    this.#identifiedOwner = null;
    if (this.#trackingEnabled) this.#enqueue("clear", () => this.#client?.clear());
    if (!this.#reports) return;
    const subject = this.#trackingEnabled ? null : this.#install;
    Effect.runFork(this.#reports.configure(this.#trackingEnabled || subject !== null, subject?.id ?? null));
  }

  setTrackingEnabled(enabled: boolean): void {
    if (this.#trackingEnabled === enabled) return;
    this.#trackingEnabled = enabled;
    this.#configureReports();
    if (!enabled) {
      this.#dropTracked();
      return;
    }
    this.flushPending();
  }

  setInstallId(installId: string | null): void {
    if (this.#install?.id === (installId ?? undefined)) return;
    this.#install = installId ? { id: installId, email: null } : null;
    if (!installId && !this.#trackingEnabled) {
      this.#uncleanExit = null;
      this.#dropTracked();
    }
    this.#configureReports();
  }

  #dropTracked(): void {
    this.#hostedSiteOwners.clear();
    this.#activeTurns.clear();
    this.#siteDomains.clear();
    this.#routineRunOwners.clear();
    this.#workflowRunReports.clear();
    this.clear();
    this.#operationQueue.operations = [];
    this.#enqueue("clear", () => this.#client?.clear());
  }

  #handleHostedSiteConversation(messages: readonly ConversationMessage[]): void {
    const events = messages.flatMap((message) => {
      const event = hostedSiteConversationEvent(message);
      return event ? [event] : [];
    });
    const terminalOperations = new Set(
      events.filter((event) => event.status !== "running").map((event) => event.operationId),
    );
    const observedRunningOperations = new Set(this.#hostedSiteOwners.keys());
    for (const event of events) {
      if (event.status === "running") {
        if (terminalOperations.has(event.operationId)) continue;
        const owner = this.#currentSubject();
        if (!this.#hostedSiteOwners.has(event.operationId)) this.#hostedSiteOwners.set(event.operationId, owner);
        continue;
      }
      if (!observedRunningOperations.has(event.operationId)) continue;
      if (this.#hostedSiteTerminalOperations.has(event.operationId)) continue;
      this.#hostedSiteTerminalOperations.add(event.operationId);
      const owner = this.#hostedSiteOwners.get(event.operationId) ?? null;
      this.#hostedSiteOwners.delete(event.operationId);
      if (!owner) continue;
      this.#trackForOwner(
        "hosted_site_action",
        {
          action: event.action,
          entry_point: "agent",
          result: event.status === "succeeded" ? "succeeded" : "failed",
          ...(event.status === "failed"
            ? { failure_code: "hosted_site_failed" }
            : event.status === "cancelled" || event.status === "interrupted"
              ? { failure_code: event.status }
              : {}),
        },
        owner,
        false,
      );
    }
    while (this.#hostedSiteOwners.size > MAX_HOSTED_SITE_OPERATIONS) {
      const oldest = this.#hostedSiteOwners.keys().next();
      if (oldest.done) break;
      this.#hostedSiteOwners.delete(oldest.value);
    }
    while (this.#hostedSiteTerminalOperations.size > MAX_HOSTED_SITE_OPERATIONS) {
      const oldest = this.#hostedSiteTerminalOperations.values().next();
      if (oldest.done) break;
      this.#hostedSiteTerminalOperations.delete(oldest.value);
    }
  }

  #handleRoutineRunConversation(agentId: string, messages: readonly ConversationMessage[]): void {
    const events = messages.flatMap((message) => {
      if (message.author !== "system" || message.source !== "system" || message.status !== "completed") return [];
      const event = parseRoutineRunConversationEventItemType(message.itemType);
      return event ? [event] : [];
    });
    const laterStatuses = new Set(events.filter((event) => event.status !== "running").map((event) => event.runId));
    const observedRunning = new Set(this.#routineRunOwners.keys());
    for (const event of events) {
      if (event.status === "running") {
        if (laterStatuses.has(event.runId) || this.#routineRunOwners.has(event.runId)) continue;
        this.#routineRunOwners.set(event.runId, this.#currentSubject());
        continue;
      }
      if (!observedRunning.has(event.runId)) continue;
      const reportKey = `${event.runId}:${event.status}`;
      if (this.#routineRunReports.has(reportKey)) continue;
      this.#routineRunReports.add(reportKey);
      const owner = this.#routineRunOwners.get(event.runId) ?? null;
      if (isRoutineRunFinished(event.status)) this.#routineRunOwners.delete(event.runId);
      if (!owner) continue;
      const run = safely(() => this.#resolveRoutineRun(agentId, event.routineId, event.runId));
      this.#trackForOwner(
        "system_routine_run",
        {
          ...this.#agentProperties(agentId),
          status: event.status,
          ...(run
            ? {
                run_kind: run.runKind,
                ...(run.runSource ? { run_source: run.runSource } : {}),
                trigger_type: run.triggerType,
              }
            : {}),
        },
        owner,
        false,
      );
    }
    while (this.#routineRunOwners.size > MAX_ROUTINE_RUNS) {
      const oldest = this.#routineRunOwners.keys().next();
      if (oldest.done) break;
      this.#routineRunOwners.delete(oldest.value);
    }
    while (this.#routineRunReports.size > MAX_ROUTINE_RUNS) {
      const oldest = this.#routineRunReports.values().next();
      if (oldest.done) break;
      this.#routineRunReports.delete(oldest.value);
    }
  }

  #toolUseRow(usage: ToolUsageSignal): ToolUseRow {
    const server = usage.server;
    if (usage.kind !== "mcp" || !server) return { kind: usage.kind, calls: 0, failed: 0 };
    let configured: { slug: string | null } | null;
    try {
      configured = this.#resolveMcpServer(server);
    } catch {
      configured = { slug: null };
    }
    const builtinKind = configured ? undefined : BUILTIN_TOOL_SERVERS.get(server);
    const plugin = builtinKind ? "builtin" : (configured?.slug ?? "custom");
    const tool = plugin !== "custom" && usage.tool && TOOL_NAME_PATTERN.test(usage.tool) ? usage.tool : undefined;
    return { kind: builtinKind ?? "mcp", plugin, ...(tool ? { tool } : {}), calls: 0, failed: 0 };
  }

  #checkInventory(): void {
    const today = localDay(new Date());
    if (this.#closed || this.#inventoryDay === today || this.#inventoryCheck) return;
    const resolveInventory = this.#resolveInventory;
    const store = this.#inventoryDayStore;
    if (!this.#client || !this.#trackingEnabled || !resolveInventory || !store) return;
    if (!this.#currentSubject()) return;
    this.#inventoryCheck = true;
    Effect.runFork(
      Effect.gen({ self: this }, function* () {
        const stored = yield* store.read();
        if (stored === "malformed") {
          yield* store.write(today);
          this.#inventoryDay = today;
          return;
        }
        if (stored === today) {
          this.#inventoryDay = today;
          return;
        }
        const inventory = yield* resolveInventory();
        if (this.#closed || !this.#trackingEnabled || !this.#currentSubject()) return;
        yield* store.write(today);
        this.#inventoryDay = today;
        const owner = this.#currentSubject();
        if (!owner) return;
        this.#trackForOwner(
          "system_inventory",
          {
            agent_count: inventory.agentCount,
            enabled_routine_count: inventory.enabledRoutineCount,
            enabled_webhook_routine_count: inventory.enabledWebhookRoutineCount,
            webhook_route_count: inventory.webhookRouteCount,
            workflow_count: inventory.workflowCount,
            custom_mcp_server_count: inventory.customMcpServerCount,
            plugins: inventory.plugins,
            curated_skills: inventory.curatedSkills,
            curated_agents: inventory.curatedAgents,
            local_skill_count: inventory.localSkillCount,
            community_skill_count: inventory.communitySkillCount,
            providers: inventory.providers,
            computer_use_enabled: inventory.computerUseEnabled,
          },
          owner,
        );
      }).pipe(
        Effect.ignore,
        Effect.ensuring(
          Effect.sync(() => {
            this.#inventoryCheck = false;
          }),
        ),
        Effect.uninterruptible,
        Effect.forkIn(this.#scope, { startImmediately: true }),
      ),
    );
  }

  checkResources(): void {
    const source = this.#resources;
    if (this.#closed || this.#resourceCheck || !source || !this.#client) return;
    const due = source.previousDay();
    if (!due) return;
    if (!this.#currentSubject() && this.#trackingEnabled) return;
    this.#resourceCheck = true;
    Effect.runFork(
      Effect.gen({ self: this }, function* () {
        yield* source.clearPreviousDay(due.day);
        const owner = this.#currentSubject();
        if (this.#closed || !owner) return;
        this.#trackForOwner("system_resources", due.properties, owner);
      }).pipe(
        Effect.ignore,
        Effect.ensuring(
          Effect.sync(() => {
            this.#resourceCheck = false;
          }),
        ),
        Effect.uninterruptible,
        Effect.forkIn(this.#scope, { startImmediately: true }),
      ),
    );
  }

  #checkUncleanExit(): void {
    const properties = this.#uncleanExit;
    if (this.#closed || !properties) return;
    const owner = this.#client ? this.#currentSubject() : null;
    if (!owner) {
      if (!this.#client || !this.#trackingEnabled) this.#uncleanExit = null;
      return;
    }
    this.#uncleanExit = null;
    this.#trackForOwner("system_unclean_exit", { ...properties }, owner);
  }

  #currentSubject(): AnalyticsSubject | null {
    if (!this.#trackingEnabled) return this.#install;
    return normalizeAnalyticsIdentity(this.#resolveOwner());
  }

  #trackForOwner(name: HostEventName, properties: HostProperties, owner: AnalyticsSubject, flushPending = true): void {
    if (!this.#trackingEnabled && LINKED_ONLY_EVENTS.has(name)) return;
    if (this.#trackingEnabled && owner.email === null) return;
    const subject = owner.email !== null && !this.#trackingEnabled ? this.#install : owner;
    if (!subject) return;
    const sanitized = sanitizeHostEvent(name, properties);
    if (flushPending) this.#flushPendingForOwner(subject);
    else this.#identify(subject);
    this.#send(name, sanitized, subject.id);
    const current = this.#currentSubject();
    if (current?.id !== subject.id || current.email !== subject.email) {
      this.#identifiedOwner = null;
      this.#enqueue("clear", () => this.#client?.clear());
    }
  }

  #flushPendingForOwner(owner: AnalyticsSubject): void {
    this.#identify(owner);
    if (owner.email === null) return;
    const pending = this.#pending;
    this.#pending = [];
    for (const event of pending) this.#send(event.name, event.properties, owner.id, event.timestamp);
  }

  #track(name: HostEventName, properties: HostProperties, ownerOverride?: AnalyticsSubject | null): void {
    const sanitized = sanitizeHostEvent(name, properties);
    const owner = ownerOverride === undefined ? this.#currentSubject() : ownerOverride;
    if (!owner) {
      if (!this.#trackingEnabled || !this.#bufferOwnerlessEvents) return;
      this.#pending.push({ name, properties: sanitized, timestamp: new Date().toISOString() });
      if (this.#pending.length > MAX_PENDING_EVENTS) this.#pending.shift();
      return;
    }
    this.#trackForOwner(name, sanitized, owner, ownerOverride === undefined);
  }

  #identify(owner: AnalyticsSubject): void {
    if (!this.#client) return;
    if (owner.email === null) {
      if (this.#identifiedOwner) this.#enqueue("clear", () => this.#client?.clear());
      this.#identifiedOwner = null;
      return;
    }
    const previous = this.#identifiedOwner;
    if (previous?.id === owner.id && previous.email === owner.email) return;
    if (previous && previous.id !== owner.id) this.#enqueue("clear", () => this.#client?.clear());
    const identity = { id: owner.id, email: owner.email };
    this.#identifiedOwner = identity;
    this.#enqueue("identify", () => this.#client?.identify({ profileId: identity.id, email: identity.email }));
  }

  #send(name: HostEventName, properties: HostProperties, profileId: string, timestamp?: string): void {
    this.#enqueue("track", () =>
      this.#client?.track(name, {
        ...properties,
        ...(timestamp ? { __timestamp: timestamp } : {}),
        profileId,
      }),
    );
  }

  #agentProperties(agentId: string): HostProperties {
    const agent = this.#resolveAgent(agentId);
    if (!agent) return {};
    const listingId = agent.marketplaceSource?.listingId;
    const listing = listingId?.startsWith(CURATED_AGENT_PREFIX) ? listingId.slice(CURATED_AGENT_PREFIX.length) : null;
    return {
      provider: agent.provider,
      model: agent.model,
      reasoning_effort: agent.reasoningEffort,
      agent_source: listing ? "curated" : listingId ? "community" : "custom",
      ...(listing ? { agent_listing: listing } : {}),
    };
  }

  #providerAuth(agentId: string): HostProperties {
    const agent = this.#resolveProviderAuth && this.#resolveAgent(agentId);
    if (!agent || !this.#resolveProviderAuth) return {};
    try {
      return { provider_auth: this.#resolveProviderAuth(agent) };
    } catch {
      return { provider_auth: "unknown" };
    }
  }

  #turnUsage(agentId: string, turnId: string, startedAtTime: number): readonly TurnModelUsage[] | null {
    const resolve = this.#resolveTurnUsage;
    if (!resolve) return null;
    try {
      return resolve(agentId, turnId, new Date(startedAtTime - TURN_USAGE_MARGIN_MS).toISOString());
    } catch {
      return null;
    }
  }

  #turnTiming(turnId: string): HostProperties {
    let timing: TurnTiming | null = null;
    try {
      timing = this.#resolveTurnTiming?.(turnId) ?? null;
    } catch {
      return {};
    }
    if (!timing) return {};
    const properties: HostProperties = {};
    for (const [key, property] of TURN_TIMING_PROPERTIES) {
      const value = timing[key];
      if (isNumber(value) && Number.isFinite(value)) properties[property] = Math.max(0, Math.round(value));
    }
    return {
      ...properties,
      ...optionalProperty("context_tokens", timing.contextTokens),
      ...optionalProperty("context_window_tokens", timing.contextWindowTokens),
      ...(timing.compacted ? { context_compacted: true } : {}),
      ...(timing.session ? { session_start: timing.session } : {}),
    };
  }

  #pruneActiveTurns(now: number): void {
    for (const [turnId, turn] of this.#activeTurns) {
      if (now - turn.startedAt <= ACTIVE_TURN_TTL_MS) continue;
      this.#activeTurns.delete(turnId);
    }
  }

  #makeTurnCapacity(): void {
    while (this.#activeTurns.size >= MAX_ACTIVE_TURNS) {
      const oldestTurn = this.#activeTurns.keys().next();
      if (oldestTurn.done) return;
      this.#activeTurns.delete(oldestTurn.value);
    }
  }

  #enqueue(kind: AnalyticsOperationKind, run: () => unknown): void {
    if (this.#closed) return;
    const hasPendingTrack = this.#operationQueue.operations.some((operation) => operation.kind === "track");
    if (kind === "clear" && !hasPendingTrack) {
      this.#operationQueue.operations = [];
    } else if (kind === "identify" && !hasPendingTrack) {
      this.#operationQueue.operations = this.#operationQueue.operations.filter(
        (operation) => operation.kind !== "identify",
      );
    } else if (
      this.#operationQueue.operations.filter((operation) => operation.kind === "track").length >= MAX_PENDING_EVENTS
    ) {
      const oldestTrack = this.#operationQueue.operations.findIndex((operation) => operation.kind === "track");
      if (oldestTrack >= 0) this.#operationQueue.operations.splice(oldestTrack, 1);
    }
    this.#operationQueue.operations.push({ kind, run });
    if (this.#operationQueue.active) return;
    this.#operationQueue.active = true;
    Effect.runFork(
      this.#drainQueue().pipe(Effect.uninterruptible, Effect.forkIn(this.#scope, { startImmediately: true })),
    );
  }

  #drainQueue = Effect.fn("Analytics.drainQueue")(function* (this: HostAnalytics) {
    while (this.#operationQueue.operations.length > 0) {
      const operation = this.#operationQueue.operations.shift();
      if (!operation) continue;
      yield* Effect.gen(function* () {
        const result = yield* analyticsSync(operation.run);
        if (isPromiseLike(result)) yield* analyticsIO(() => Promise.resolve(result));
      }).pipe(Effect.catch(() => Effect.void));
    }
    this.#operationQueue.active = false;
  });

  readonly recordTelemetryOff = Effect.fn("HostAnalytics.recordTelemetryOff")(function* (this: HostAnalytics) {
    if (this.#closed) return;
    this.#track("system_telemetry_disabled", {});
    if (!this.#operationQueue.active) return;
    yield* Effect.callback<void>((resume) => {
      this.#enqueue("track", () => resume(Effect.void));
    }).pipe(Effect.interruptible, Effect.timeoutOption(TELEMETRY_OFF_EVENT_LIMIT_MS));
  });

  readonly close = Effect.fn("HostAnalytics.close")(function* (this: HostAnalytics) {
    this.#closed = true;
    if (this.#reports) yield* this.#reports.close();
    yield* Scope.close(this.#scope, Exit.void);
  }, Effect.uninterruptible);
}

function safely<T>(resolve: () => T | null): T | null {
  try {
    return resolve();
  } catch {
    return null;
  }
}

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return isDynamicRecord(value) && isFunction(value.then);
}

function normalizeAnalyticsIdentity(user: AnalyticsIdentity | null): AnalyticsIdentity | null {
  if (!user) return null;
  const id = user.id.trim();
  const email = normalizeEmailAddress(user.email);
  return id && email ? { id, email } : null;
}

function sanitizeHostEvent(name: HostEventName, properties: HostProperties): HostProperties {
  const allowed = HOST_ALLOWLIST[name];
  return Object.fromEntries(
    Object.entries(properties).flatMap(([key, value]) => {
      if (value === undefined || !allowed.some((item) => item === key)) return [];
      const safeValue = sanitizeHostProperty(name, key, value);
      return safeValue === undefined ? [] : [[key, safeValue]];
    }),
  );
}

function sanitizeHostProperty(name: HostEventName, key: string, value: unknown): HostPropertyValue | undefined {
  if (name === "system_startup") {
    if (key === "start_kind") return isOneOf(START_KINDS, value) ? value : undefined;
    if (key === "host_kind") return isOneOf(["desktop", "server"] as const, value) ? value : undefined;
    if (key === "slowest_service_step") return isOneOf(SERVICE_STEPS, value) ? value : undefined;
    return boundedCount(value, MAX_STARTUP_MS);
  }
  if (name === "system_remote_connect") {
    if (
      key === "outcome" ||
      key === "connection" ||
      key === "session_kind" ||
      key === "last_phase" ||
      key === "first_request"
    ) {
      const allowed: readonly string[] = REMOTE_CONNECT_ENUMS[key];
      return isString(value) && allowed.includes(value) ? value : undefined;
    }
    if (key === "signal_home") return isSignalHomeName(value) ? value : undefined;
    if (key === "failed_attempts") return boundedCount(value, 100_000);
    if (key === "wait_ms" || key === "hosted_start_wait_ms") return boundedCount(value, MAX_REMOTE_CONNECT_WAIT_MS);
    return boundedCount(value, MAX_REMOTE_CONNECT_PHASE_MS);
  }
  if (name === "system_resources") {
    if (
      key === "ram_class" ||
      key === "cpu_class" ||
      key === "arch" ||
      key === "host_kind" ||
      key === "main_loop_delay_max_phase"
    ) {
      const allowed: readonly string[] = RESOURCE_ENUMS[key];
      return isString(value) && allowed.includes(value) ? value : undefined;
    }
    if (key === "provider_tree_supported" || key === "main_loop_delay_max_turn_active") {
      return isBoolean(value) ? value : undefined;
    }
    return boundedCount(value, 10_000_000);
  }
  if (name === "system_main_loop_profile") {
    if (key === "phase") return isOneOf(RESOURCE_ENUMS.main_loop_delay_max_phase, value) ? value : undefined;
    if (key === "host_kind") return isOneOf(RESOURCE_ENUMS.host_kind, value) ? value : undefined;
    if (key === "turn_active") return isBoolean(value) ? value : undefined;
    if (key === "stall_ms" || key === "profiled_ms") return boundedCount(value, MAX_PROFILE_MS);
    if (key.endsWith("_frame")) return isProfileFrame(value) ? value : undefined;
    if (key.endsWith("_stack")) return isProfileStack(value) ? value : undefined;
    return isNumber(value) && value >= 0 && value <= 100 ? value : undefined;
  }
  if (name === "system_renderer_profile") {
    if (key === "host_kind") return isOneOf(RESOURCE_ENUMS.host_kind, value) ? value : undefined;
    if (key === "main_window") return isBoolean(value) ? value : undefined;
    if (key === "long_tasks") return boundedCount(value, MAX_RENDERER_PROFILE_LONG_TASKS);
    if (key === "profiled_ms") return boundedCount(value, MAX_PROFILE_MS);
    if (key.endsWith("_frame")) return isRendererProfileFrame(value) ? value : undefined;
    if (key.endsWith("_stack")) return isRendererProfileStack(value) ? value : undefined;
    return isNumber(value) && value >= 0 && value <= 100 ? value : undefined;
  }
  if (name === "system_unclean_exit") {
    if (key === "phase" || key === "uptime_class" || key === "host_kind") {
      const allowed: readonly string[] = UNCLEAN_EXIT_ENUMS[key];
      return isString(value) && allowed.includes(value) ? value : undefined;
    }
    if (key === "previous_app_version") return isString(value) && APP_VERSION_PATTERN.test(value) ? value : undefined;
    if (key === "crash_dump_count") return boundedCount(value, 10);
    return isBoolean(value) ? value : undefined;
  }
  if (key === "cause_code" || key === "severity" || key === "operation") {
    const safe = safeProperties({
      source: "host",
      operation: "other",
      cause_code: "unknown",
      severity: "error",
      [key]: value,
    });
    return safe?.[key];
  }
  if (key === "failure_code") {
    return isString(value)
      ? name === "hosted_site_action"
        ? hostedSiteFailureCode(value)
        : systemFailureCode(value)
      : "unknown";
  }
  if (name === "system_credit_media") {
    if (
      key === "media_kind" ||
      key === "outcome" ||
      key === "model_source" ||
      key === "hold_reason" ||
      key === "hold_answer" ||
      key === "hold_via" ||
      key === "approval" ||
      key === "approval_via"
    )
      return isOneOf(CREDIT_MEDIA_ENUMS[key], value) ? value : undefined;
    if (key === "media_model" || key === "agent_media_model")
      return isString(value) && CREDIT_MEDIA_MODEL_PATTERN.test(value) ? value : undefined;
    if (key === "resolution") return isString(value) && CREDIT_MEDIA_SPEC_PATTERN.test(value) ? value : undefined;
    if (key === "model_changed" || key === "audio") return isBoolean(value) ? value : undefined;
    if (key === "credits_cost" || key === "credits_charged")
      return isNumber(value) && Number.isFinite(value) && value >= 0 && value <= MAX_CREDIT_MEDIA_CREDITS
        ? value
        : undefined;
    if (key === "duration_seconds") return boundedCount(value, 3_600);
    if (key === "reference_count") return boundedCount(value, 100);
    if (key === "duration_ms") return boundedCount(value, MAX_CREDIT_MEDIA_MS);
  }
  if (name === "hosted_site_action") {
    if (key === "action") return isOneOf(["publish", "replace", "delete"] as const, value) ? value : undefined;
    if (key === "entry_point") return value === "agent" ? value : undefined;
    if (key === "result") return isOneOf(["succeeded", "failed"] as const, value) ? value : undefined;
  }
  if (key === "provider") return isOneOf(AGENT_PROVIDERS, value) ? value : undefined;
  if (key === "reasoning_effort") {
    return isOneOf(AGENT_REASONING_EFFORTS, value) ? value : undefined;
  }
  if (key === "model") return isAgentModel(value) ? reportedModel(value) : undefined;
  if (key === "origin") {
    return isOneOf(["user", "routine", "agent", "unknown"] as const, value) ? value : undefined;
  }
  if (name === "system_routine_run") {
    if (key === "status") {
      return isOneOf([...ROUTINE_TERMINAL_STATUSES, "needs-attention"] as const, value) ? value : undefined;
    }
    if (key === "run_kind") return isOneOf(["scheduled", "manual"] as const, value) ? value : undefined;
    if (key === "run_source") return isOneOf(ROUTINE_RUN_SOURCES, value) ? value : undefined;
    if (key === "trigger_type") return isOneOf(ROUTINE_TRIGGER_TYPES, value) ? value : undefined;
  }
  if (name === "system_webhook_delivery") {
    if (key === "owner_kind") return isOneOf(["agent", "channel", "workflow"] as const, value) ? value : undefined;
    if (key === "format") return isOneOf(["openbot", "standard", "url-token"] as const, value) ? value : undefined;
    if (key === "result") return isOneOf(WEBHOOK_DELIVERY_RESULTS, value) ? value : undefined;
    if (key === "ignored_reason") return isOneOf(WEBHOOK_IGNORED_REASONS, value) ? value : undefined;
    if (key === "status_code") return isOneOf(WEBHOOK_DELIVERY_STATUSES, value) ? value : undefined;
    if (key === "body_bytes") return boundedCount(value, MAX_WEBHOOK_BODY_BYTES);
    if (key === "handle_ms") return boundedCount(value, MAX_WEBHOOK_HANDLE_MS);
    if (key === "delivery_age_ms") return boundedCount(value, MAX_WEBHOOK_AGE_MS);
    if (key === "skipped_count") return boundedCount(value, 1_000_000);
    if (key === "test") return isBoolean(value) ? value : undefined;
    return undefined;
  }
  if (name === "system_workflow_run") {
    if (key === "status") return isOneOf(["done", "failed", "stopped"] as const, value) ? value : undefined;
    if (key === "source") return isOneOf(WORKFLOW_RUN_SOURCES, value) ? value : undefined;
    if (key === "step_count" || WORKFLOW_RUN_STEP_COUNTS.some(([property]) => property === key))
      return boundedCount(value, MAX_WORKFLOW_RUN_STEPS);
    if (key === "duration_ms")
      return isNumber(value) && Number.isFinite(value) && value >= 0 && value <= MAX_WORKFLOW_RUN_MS
        ? value
        : undefined;
  }
  if (name === "system_tool_used") {
    if (key === "tool_kind") return isOneOf(TOOL_KINDS, value) ? value : undefined;
    if (key === "plugin") {
      return isString(value) && (value === "builtin" || value === "custom" || LISTING_SLUG_PATTERN.test(value))
        ? value
        : undefined;
    }
    if (key === "tool") return isString(value) && TOOL_NAME_PATTERN.test(value) ? value : undefined;
    if (key === "call_count" || key === "failed_count") return boundedCount(value, 100_000);
  }
  if (name === "system_site_visited") {
    if (key === "domain") return isString(value) ? analyticsDomain(value) : undefined;
    if (key === "actor") return isOneOf(["agent", "user"] as const, value) ? value : undefined;
  }
  if (name === "system_inventory") {
    if (key === "plugins" || key === "curated_skills" || key === "curated_agents") {
      return slugList(value, (item) => LISTING_SLUG_PATTERN.test(item));
    }
    if (key === "providers") return slugList(value, (item) => isOneOf(AGENT_PROVIDERS, item));
    if (key === "computer_use_enabled") return isBoolean(value) ? value : undefined;
    return boundedCount(value, 10_000);
  }
  if (name === "system_context_compaction") {
    if (key === "trigger") return isOneOf(COMPACTION_TRIGGERS, value) ? value : undefined;
    if (key === "status") return isOneOf(["completed", "failed"] as const, value) ? value : undefined;
  }
  if (key === "provider_auth") return isOneOf(PROVIDER_AUTH_KINDS, value) ? value : undefined;
  if (key === "agent_source") return isOneOf(["curated", "community", "custom"] as const, value) ? value : undefined;
  if (key === "agent_listing") return isString(value) && LISTING_SLUG_PATTERN.test(value) ? value : undefined;
  if (key === "status") return isString(value) ? normalizedTurnStatus(value) : undefined;
  if (key === "kind") return isOneOf(["prompt", "approval"] as const, value) ? value : undefined;
  if (key === "approval_kind") {
    return isOneOf(["command", "file-change", "permissions"] as const, value) ? value : undefined;
  }
  if (key === "area") return value === "agent" ? value : undefined;
  if (key === "prompt_count") {
    return isNumber(value) && Number.isInteger(value) && value >= 0 && value <= 100 ? value : undefined;
  }
  if (name === "system_turn_completed" || name === "system_token_usage") {
    if (key === "token_usage") return isOneOf(["reported", "partial", "unknown"] as const, value) ? value : undefined;
    if (key === "total_tokens" || TOKEN_PROPERTIES.some(([, property]) => property === key))
      return boundedCount(value, MAX_TURN_TOKENS);
  }
  if (isOneOf(CONTEXT_TOKEN_PROPERTIES, key)) return boundedCount(value, MAX_CONTEXT_TOKENS);
  if (key === "context_compacted") return value === true ? value : undefined;
  if (key === "session_start") return isOneOf(SESSION_STARTS, value) ? value : undefined;
  if (key === "duration_ms") {
    return isNumber(value) && Number.isFinite(value) && value >= 0 && value <= ACTIVE_TURN_TTL_MS ? value : undefined;
  }
  if (name === "system_turn_completed") {
    if (key === "queue_wait_ms") return boundedCount(value, MAX_QUEUE_WAIT_MS);
    if (TURN_TIMING_PROPERTIES.some(([, property]) => property === key)) return boundedCount(value, ACTIVE_TURN_TTL_MS);
  }
  if (key === "has_secret_prompt") return isBoolean(value) ? value : undefined;
  return undefined;
}

function analyticsDomain(hostname: string): string | undefined {
  const host = hostname.trim().toLowerCase().replace(/\.$/u, "");
  if (!host || host.length > 253) return undefined;
  const parsed = parseDomain(host, { allowPrivateDomains: false, extractHostname: false });
  if (parsed.isIp || !parsed.isIcann || !parsed.domain || isHomeNetwork(parsed.domain)) return undefined;
  return parsed.domain;
}

function isHomeNetwork(domain: string): boolean {
  return domain === "home.arpa" || domain.endsWith(".home.arpa");
}

function optionalProperty(property: HostPropertyName, value: HostPropertyValue | null): HostProperties {
  return value === null ? {} : { [property]: value };
}

function addProfileTop(properties: HostProperties, top: MainLoopProfileSummary["top"]): void {
  for (const index of PROFILE_TOP_INDEXES) {
    const entry = top[index - 1];
    if (!entry) break;
    properties[`top_${index}_frame`] = entry.frame;
    properties[`top_${index}_self_pct`] = entry.selfPct;
    properties[`top_${index}_stack`] = entry.stack;
  }
}

function boundedCount(value: unknown, max: number): number | undefined {
  return isNumber(value) && Number.isInteger(value) && value >= 0 && value <= max ? value : undefined;
}

function sumTokens(rows: readonly TurnModelUsage[]): UsageTokens | null {
  if (rows.length === 0) return null;
  const sum: UsageTokens = { uncachedInput: 0, cachedInput: 0, cacheCreation: 0, output: 0 };
  for (const row of rows) {
    for (const [key] of TOKEN_PROPERTIES) {
      const value = row.tokens[key];
      const total = sum[key];
      sum[key] = value === null || total === null ? null : total + value;
    }
  }
  return sum;
}

function tokenTotal(tokens: UsageTokens): number {
  return TOKEN_PROPERTIES.reduce((total, [key]) => total + (tokens[key] ?? 0), 0);
}

function tokenProperties(tokens: UsageTokens | null): HostProperties {
  if (!tokens) return { token_usage: "unknown" };
  const properties: HostProperties = {};
  let known = 0;
  for (const [key, name] of TOKEN_PROPERTIES) {
    const value = tokens[key];
    if (value === null) continue;
    properties[name] = value;
    known++;
  }
  if (known === 0) return { token_usage: "unknown" };
  return {
    ...properties,
    total_tokens: tokenTotal(tokens),
    token_usage: known === TOKEN_PROPERTIES.length ? "reported" : "partial",
  };
}

function slugList(value: unknown, allowed: (item: string) => boolean): readonly string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items = [...new Set(value.filter((item): item is string => isString(item) && allowed(item)))];
  return items.sort().slice(0, MAX_INVENTORY_ITEMS);
}

function isRoutineRunFinished(status: RoutineRunConversationEventStatus): boolean {
  return isOneOf(ROUTINE_TERMINAL_STATUSES, status);
}

function reportedModel(value: string): string {
  if (value.startsWith("custom:")) return "custom";
  const separator = value.indexOf("/");
  if (separator < 0) return value;
  const prefix = value.slice(0, separator);
  return isOneOf(AGENT_PROVIDERS, prefix) && !isKeyOnlyProvider(prefix) ? value : "custom";
}

function hostedSiteFailureCode(value: string): string {
  return value === "hosted_site_failed" || value === "cancelled" || value === "interrupted" ? value : "unknown";
}

function normalizedTurnStatus(value: string): string {
  return ["completed", "failed", "interrupted", "cancelled"].includes(value) ? value : "other";
}

function noteTurnFailure(turn: ActiveTurn, failure: FailureSignal): void {
  if (failure.causeCode === "unknown" && turn.failure && turn.failure.causeCode !== "unknown") return;
  turn.failure = { failureCode: systemFailureCode(failure.code), causeCode: failure.causeCode };
}

function systemFailureCode(value: string): string {
  switch (value) {
    case "context_compaction_failed":
    case "delivery_start_failed":
    case "delivery_turn_association_failed":
    case "interrupt_failed":
    case "memory_commit_failed":
    case "provider_history_backfill_pending":
    case "provider_metadata_refresh_failed":
    case "routine_delivery_failed":
    case "routine_delivery_recovery_failed":
    case "routine_scheduler_failed":
    case "server_request_failed":
      return value;
    default:
      if (PROVIDER_EVENT_PATTERN.test(value)) return value;
      if (value.startsWith("agent_")) return "agent_event_failed";
      return "unknown";
  }
}
