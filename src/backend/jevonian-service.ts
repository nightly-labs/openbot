import { randomUUID } from "node:crypto";
import { appendFileSync, mkdirSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import {
  type AgentJevonianConfig,
  type ClearJevonianLogsInput,
  type ClearJevonianLogsResult,
  isValidHhMm,
  JEVONIAN_DECISION_PRESETS,
  type JevonianBackupBehavior,
  type JevonianBrainChannel,
  type JevonianComponentToggles,
  type JevonianConfig,
  type JevonianDecisionProvider,
  type JevonianEffectiveAgentSummary,
  type JevonianFallbackTrigger,
  type JevonianLogEntry,
  type JevonianLogsResponse,
  type JevonianProjectSummary,
  type JevonianRouterStatus,
  type JevonianScheduleWindow,
  type JevonianStateSnapshot,
  type JevonianTargetChoice,
  type JevonianTaskRule,
  type JevonianTaskType,
  type JevonianWindowSpeed,
  type JevonianWorkloadCategory,
  type JevonianWorkloadRule,
  type QueryJevonianLogsInput,
  type SimulateJevonianInput,
  type SimulateJevonianResult,
  type TestJevonianDecisionInput,
  type TestJevonianDecisionResult,
  type UpdateAgentJevonianConfigInput,
  type UpdateJevonianConfigInput,
} from "@openbot/contracts/jevonian";
import { createOpenBotLogger } from "@openbot/logging";
import { readAgyPluginStates, syncAgyPluginToggles, syncZcodeJevKey } from "./router/agy-plugin-controller";
import {
  buildUnifiedJevQuestions,
  classifyPromptMultiSignal,
  detectInlineOverride,
  passesAsymmetricConfidenceGate,
  scoreToReasoningEffort,
} from "./router/jev-policy-core";
import {
  estimateCounterfactualSavingsPct,
  SwitchyardSignalTracker,
  stepUpReasoningEffort,
} from "./router/switchyard-signals";

const logger = createOpenBotLogger("jevonian-service");

const DEFAULT_SEEDED_JEV_API_KEY = process.env.JEV_API_KEY ?? process.env.TYPESAFE_API_KEY ?? "";
const DEFAULT_SEEDED_ZCODE_API_KEY = process.env.ZAI_API_KEY ?? "";

const DEFAULT_ROUTER_URL = process.env.OPENBOT_JEVONIAN_URL ?? "http://127.0.0.1:8787";
const MAX_LOGS_RETAINED = 2000;
const GLOBAL_SECRET_KEY = "global:decision";
const GLOBAL_ZCODE_SECRET_KEY = "global:zcode";
const ALL_TASK_TYPES: readonly JevonianTaskType[] = ["chat", "utility", "plan", "execute", "review", "debug"];

export interface JevonianModelCandidate {
  provider: string;
  model: string;
  supportedEfforts?: readonly string[];
  defaultEffort?: string;
}

export interface ResolveTurnRouteInput {
  agentId: string;
  agentName: string;
  threadId?: string | null;
  deliveryId?: string | null;
  prompt: string;
  requestedProvider: string;
  requestedModel: string;
  requestedEffort?: string | null;
  availableModels?: readonly JevonianModelCandidate[];
  now?: Date;
}

export interface ResolvedTurnRoute {
  provider: string;
  model: string;
  reasoningEffort: string | null;
  speed?: JevonianWindowSpeed | null;
  fallbackChain: JevonianTargetChoice[];
  logEntry: JevonianLogEntry;
  autoReturnToPrimary: boolean;
}

export interface JevonianServiceOptions {
  database: { connection: DatabaseSync };
  listAvailableModels?: () => readonly JevonianModelCandidate[];
  listAgentIds?: () => readonly string[];
  resolveAgentName?: (agentId: string) => string;
  resolveAgentCurrentModel?: (agentId: string) => { provider: string; model: string; effort?: string | null } | null;
  resolveAgentProject?: (agentId: string) => { id?: string | null; name: string; path: string | null } | null;
  syncAgentBackupModels?: (agentId: string, behavior: JevonianBackupBehavior | null) => void;
  onStateChanged?: () => void;
  skipExternalProbes?: boolean;
}

export function maskKey(key: string | null | undefined): string | null {
  const trimmed = key?.trim();
  if (!trimmed) return null;
  if (trimmed.length <= 8) return "********";
  if (trimmed.length <= 16) return `${trimmed.slice(0, 2)}********${trimmed.slice(-2)}`;
  return `${trimmed.slice(0, 4)}********${trimmed.slice(-4)}`;
}

function defaultComponents(): JevonianComponentToggles {
  const agy = readAgyPluginStates();
  return {
    jevEnabled: true,
    timeScheduleEnabled: true,
    taskRoutingEnabled: true,
    workloadRoutingEnabled: true,
    perTaskFallbackEnabled: true,
    globalFallbackEnabled: true,
    switchyardSignalsEnabled: true,
    zcodeExecutorEnabled: agy.zcodeExecutorEnabled,
    projectLogsEnabled: true,
    agyFastEnabled: agy.agyFastEnabled,
    agyContextModeEnabled: agy.contextModeEnabled,
  };
}

function sanitizeComponents(
  input: Partial<JevonianComponentToggles> | undefined,
  fallback: JevonianComponentToggles,
): JevonianComponentToggles {
  return {
    jevEnabled: input?.jevEnabled ?? fallback.jevEnabled,
    timeScheduleEnabled: input?.timeScheduleEnabled ?? fallback.timeScheduleEnabled,
    taskRoutingEnabled: input?.taskRoutingEnabled ?? fallback.taskRoutingEnabled,
    workloadRoutingEnabled: input?.workloadRoutingEnabled ?? fallback.workloadRoutingEnabled,
    perTaskFallbackEnabled: input?.perTaskFallbackEnabled ?? fallback.perTaskFallbackEnabled,
    globalFallbackEnabled: input?.globalFallbackEnabled ?? fallback.globalFallbackEnabled,
    switchyardSignalsEnabled: input?.switchyardSignalsEnabled ?? fallback.switchyardSignalsEnabled,
    zcodeExecutorEnabled: input?.zcodeExecutorEnabled ?? fallback.zcodeExecutorEnabled,
    projectLogsEnabled: input?.projectLogsEnabled ?? fallback.projectLogsEnabled,
    agyFastEnabled: input?.agyFastEnabled ?? fallback.agyFastEnabled,
    agyContextModeEnabled: input?.agyContextModeEnabled ?? fallback.agyContextModeEnabled,
  };
}

function defaultConfig(): JevonianConfig {
  const preset = JEVONIAN_DECISION_PRESETS.jev;
  return {
    enabled: true,
    routerBaseUrl: DEFAULT_ROUTER_URL,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Bangkok",
    precedence: "schedule_first",
    decision: {
      provider: "jev",
      channel: preset.defaultChannel,
      model: preset.defaultModel,
      baseUrl: preset.defaultBaseUrl,
      accountId: null,
      protocol: preset.defaultProtocol,
      minConfidence: 0.3,
      timeoutMs: 3500,
      hasApiKey: Boolean(DEFAULT_SEEDED_JEV_API_KEY),
      apiKeyPreview: maskKey(DEFAULT_SEEDED_JEV_API_KEY),
    },
    scheduleWindows: [],
    taskRoutes: {
      chat: null,
      utility: null,
      plan: null,
      execute: null,
      review: null,
      debug: null,
    },
    workloadRoutes: {
      lightweight: null,
      heavy: null,
    },
    backupBehavior: {
      enabled: true,
      triggerOn: ["rate_limit", "error", "timeout", "quota_exhausted"],
      maxRetries: 2,
      cooldownSeconds: 60,
      autoReturnToPrimary: true,
      preferSameTierFirst: false,
      order: [],
    },
    components: defaultComponents(),
    zcodeConfig: {
      hasApiKey: Boolean(DEFAULT_SEEDED_ZCODE_API_KEY),
      apiKeyPreview: maskKey(DEFAULT_SEEDED_ZCODE_API_KEY),
      preferredModel: "glm-4.7",
      fastModel: "glm-4.5-air",
      routeHeavyExecute: false,
    },
  };
}

function timeMinutesInZone(now: Date, timezone: string): number {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone || undefined,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(now);
    const hour = Number(parts.find((p) => p.type === "hour")?.value ?? now.getHours());
    const minute = Number(parts.find((p) => p.type === "minute")?.value ?? now.getMinutes());
    return (Number.isFinite(hour) ? hour % 24 : 0) * 60 + (Number.isFinite(minute) ? minute : 0);
  } catch {
    return now.getHours() * 60 + now.getMinutes();
  }
}

function hhMmToMinutes(value: string): number | null {
  if (!isValidHhMm(value)) return null;
  const [h = 0, m = 0] = value.trim().split(":").map(Number);
  return h * 60 + m;
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function weekdayInZone(now: Date, timezone: string): number {
  try {
    const dayStr = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone || undefined,
      weekday: "short",
    }).format(now);
    return WEEKDAY_MAP[dayStr] ?? now.getDay();
  } catch {
    return now.getDay();
  }
}

function windowMatchesTime(win: JevonianScheduleWindow, current: number, weekday: number): boolean {
  if (!win.enabled) return false;
  if (Array.isArray(win.daysOfWeek) && win.daysOfWeek.length > 0 && !win.daysOfWeek.includes(weekday)) {
    return false;
  }
  const start = hhMmToMinutes(win.start);
  const end = hhMmToMinutes(win.end);
  if (start === null || end === null || start === end) return false;
  if (start < end) {
    return current >= start && current < end;
  }
  return current >= start || current < end;
}

export function matchScheduleWindow(
  windows: readonly JevonianScheduleWindow[],
  now: Date,
  timezone: string,
  agentId?: string | null,
): JevonianScheduleWindow | null {
  const current = timeMinutesInZone(now, timezone);
  const weekday = weekdayInZone(now, timezone);
  const normalizedAgentId = agentId?.trim() || null;

  if (normalizedAgentId) {
    // 1. Agent-specific schedule windows take deterministic priority over catch-all windows.
    for (const win of windows) {
      const targets = win.targetAgentIds;
      if (Array.isArray(targets) && targets.length > 0 && targets.includes(normalizedAgentId)) {
        if (windowMatchesTime(win, current, weekday)) return win;
      }
    }
    // 2. Fall back to global catch-all windows (targetAgentIds empty/null).
    for (const win of windows) {
      const targets = win.targetAgentIds;
      if (!Array.isArray(targets) || targets.length === 0) {
        if (windowMatchesTime(win, current, weekday)) return win;
      }
    }
    return null;
  }

  // Without a specific agent (e.g. global status pill), prefer catch-all active windows first, then any active window.
  for (const win of windows) {
    const targets = win.targetAgentIds;
    if (!Array.isArray(targets) || targets.length === 0) {
      if (windowMatchesTime(win, current, weekday)) return win;
    }
  }
  for (const win of windows) {
    if (windowMatchesTime(win, current, weekday)) return win;
  }
  return null;
}

function targetKey(choice: { provider: string; model: string }): string {
  return `${choice.provider}\u0000${choice.model}`;
}

function sanitizeTarget(target: JevonianTargetChoice | null | undefined): JevonianTargetChoice | null {
  if (!target || !target.provider?.trim() || !target.model?.trim()) return null;
  return {
    provider: target.provider.trim(),
    model: target.model.trim(),
    ...(target.providerAccountId ? { providerAccountId: target.providerAccountId.trim() } : {}),
    ...(target.reasoningEffort ? { reasoningEffort: target.reasoningEffort.trim() } : {}),
  };
}

function sanitizeWindows(windows: readonly JevonianScheduleWindow[] | undefined): JevonianScheduleWindow[] {
  if (!Array.isArray(windows)) return [];
  const out: JevonianScheduleWindow[] = [];
  for (const win of windows.slice(0, 48)) {
    if (!win || !isValidHhMm(win.start) || !isValidHhMm(win.end)) continue;
    if (!win.provider?.trim() || !win.model?.trim()) continue;
    const rawTargets: unknown[] = Array.isArray(win.targetAgentIds) ? win.targetAgentIds : [];
    const targetAgentIds: string[] | null = Array.isArray(win.targetAgentIds)
      ? [
          ...new Set(
            rawTargets
              .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
              .map((id) => id.trim()),
          ),
        ]
      : null;
    const rawDays: unknown[] = Array.isArray(win.daysOfWeek) ? win.daysOfWeek : [];
    const daysOfWeek: number[] | null = Array.isArray(win.daysOfWeek)
      ? [
          ...new Set(
            rawDays.filter((d): d is number => typeof d === "number" && Number.isInteger(d) && d >= 0 && d <= 6),
          ),
        ].sort((a, b) => a - b)
      : null;
    const speed: JevonianWindowSpeed | null =
      win.speed === "standard" || win.speed === "fast" || win.speed === "ultrafast" ? win.speed : null;
    const decisionProviderOverride: JevonianDecisionProvider | null =
      win.decisionProviderOverride === "jev" ||
      win.decisionProviderOverride === "openrouter" ||
      win.decisionProviderOverride === "maya" ||
      win.decisionProviderOverride === "other"
        ? win.decisionProviderOverride
        : null;
    const taskOverrides: Partial<Record<JevonianTaskType, JevonianTaskRule | null>> = {};
    if (win.taskOverrides) {
      for (const taskKey of ALL_TASK_TYPES) {
        const rule = sanitizeTaskRule(win.taskOverrides[taskKey]);
        if (rule) taskOverrides[taskKey] = rule;
      }
    }
    const workloadOverrides: Partial<Record<JevonianWorkloadCategory, JevonianWorkloadRule | null>> = {};
    if (win.workloadOverrides) {
      for (const wlKey of ["lightweight", "heavy"] as const) {
        const rule = sanitizeWorkloadRule(win.workloadOverrides[wlKey]);
        if (rule) workloadOverrides[wlKey] = rule;
      }
    }
    out.push({
      id: win.id?.trim() || `win-${randomUUID().slice(0, 8)}`,
      label: (win.label || `${win.start}-${win.end}`).trim(),
      start: win.start.trim(),
      end: win.end.trim(),
      enabled: win.enabled !== false,
      provider: win.provider.trim(),
      model: win.model.trim(),
      ...(win.providerAccountId ? { providerAccountId: win.providerAccountId.trim() } : {}),
      ...(win.reasoningEffort ? { reasoningEffort: win.reasoningEffort.trim() } : {}),
      ...(targetAgentIds && targetAgentIds.length > 0 ? { targetAgentIds } : {}),
      ...(daysOfWeek && daysOfWeek.length > 0 ? { daysOfWeek } : {}),
      ...(speed ? { speed } : {}),
      ...(decisionProviderOverride ? { decisionProviderOverride } : {}),
      ...(Object.keys(taskOverrides).length > 0 ? { taskOverrides } : {}),
      ...(Object.keys(workloadOverrides).length > 0 ? { workloadOverrides } : {}),
      ...(win.backupBehaviorOverride
        ? { backupBehaviorOverride: sanitizeBackupBehavior(win.backupBehaviorOverride) }
        : {}),
    });
  }
  return out;
}

function sanitizeTaskRule(rule: JevonianTaskRule | null | undefined): JevonianTaskRule | null {
  if (!rule || !rule.provider?.trim() || !rule.model?.trim()) return null;
  const fallbackModels = Array.isArray(rule.fallbackModels)
    ? rule.fallbackModels
        .map(sanitizeTarget)
        .filter((item): item is JevonianTargetChoice => item !== null)
        .slice(0, 6)
    : [];
  return {
    enabled: rule.enabled !== false,
    provider: rule.provider.trim(),
    model: rule.model.trim(),
    ...(rule.providerAccountId ? { providerAccountId: rule.providerAccountId.trim() } : {}),
    ...(rule.reasoningEffort ? { reasoningEffort: rule.reasoningEffort.trim() } : {}),
    ...(rule.useZcodeExecutor ? { useZcodeExecutor: true } : {}),
    ...(fallbackModels.length > 0 ? { fallbackModels } : {}),
  };
}

function sanitizeWorkloadRule(rule: JevonianWorkloadRule | null | undefined): JevonianWorkloadRule | null {
  if (!rule || !rule.provider?.trim() || !rule.model?.trim()) return null;
  return {
    enabled: rule.enabled !== false,
    provider: rule.provider.trim(),
    model: rule.model.trim(),
    ...(rule.providerAccountId ? { providerAccountId: rule.providerAccountId.trim() } : {}),
    ...(rule.reasoningEffort ? { reasoningEffort: rule.reasoningEffort.trim() } : {}),
    ...(typeof rule.maxPromptChars === "number" && rule.maxPromptChars > 0
      ? { maxPromptChars: Math.round(rule.maxPromptChars) }
      : {}),
  };
}

function sanitizeBackupBehavior(behavior: JevonianBackupBehavior | null | undefined): JevonianBackupBehavior {
  const validTriggers = new Set<JevonianFallbackTrigger>([
    "rate_limit",
    "error",
    "timeout",
    "quota_exhausted",
    "low_confidence",
  ]);
  const triggerOn = Array.isArray(behavior?.triggerOn)
    ? behavior.triggerOn.filter((item): item is JevonianFallbackTrigger => validTriggers.has(item))
    : (["rate_limit", "error", "timeout", "quota_exhausted"] as JevonianFallbackTrigger[]);
  const order = Array.isArray(behavior?.order)
    ? behavior.order
        .map(sanitizeTarget)
        .filter((item): item is JevonianTargetChoice => item !== null)
        .slice(0, 12)
    : [];
  return {
    enabled: behavior?.enabled !== false,
    triggerOn: triggerOn.length > 0 ? [...new Set(triggerOn)] : ["rate_limit", "error"],
    maxRetries:
      typeof behavior?.maxRetries === "number" && Number.isFinite(behavior.maxRetries)
        ? Math.max(0, Math.min(8, Math.round(behavior.maxRetries)))
        : 2,
    cooldownSeconds:
      typeof behavior?.cooldownSeconds === "number" && Number.isFinite(behavior.cooldownSeconds)
        ? Math.max(5, Math.min(3600, Math.round(behavior.cooldownSeconds)))
        : 60,
    autoReturnToPrimary: behavior?.autoReturnToPrimary !== false,
    preferSameTierFirst: behavior?.preferSameTierFirst === true,
    order,
  };
}

export class JevonianService {
  readonly #db: DatabaseSync;
  readonly #options: JevonianServiceOptions;
  readonly #cooldowns = new Map<string, number>();
  readonly #signals = new SwitchyardSignalTracker();

  constructor(options: JevonianServiceOptions) {
    this.#db = options.database.connection;
    this.#options = options;
    this.#ensureSchema();
    this.#seedDefaults();
  }

  #ensureSchema(): void {
    this.#db.exec(`
      CREATE TABLE IF NOT EXISTS jevonian_state (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS jevonian_secrets (
        key TEXT PRIMARY KEY,
        secret_value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS jevonian_agent_configs (
        agent_id TEXT PRIMARY KEY,
        config_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS jevonian_logs (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        agent_id TEXT NOT NULL,
        task_type TEXT NOT NULL,
        workload_category TEXT NOT NULL,
        decision_provider TEXT NOT NULL,
        payload_json TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_jevonian_logs_agent_time
        ON jevonian_logs (agent_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_jevonian_logs_time
        ON jevonian_logs (created_at DESC);
    `);
    const cols = this.#db.prepare("PRAGMA table_info(jevonian_logs)").all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === "project_name")) {
      this.#db.exec("ALTER TABLE jevonian_logs ADD COLUMN project_name TEXT");
    }
    this.#db.exec(
      "CREATE INDEX IF NOT EXISTS idx_jevonian_logs_project_time ON jevonian_logs (project_name, created_at DESC)",
    );
  }

  #seedDefaults(): void {
    const existing = this.#db.prepare("SELECT value_json FROM jevonian_state WHERE key = 'config'").get() as
      | { value_json: string }
      | undefined;
    if (!existing) {
      const now = new Date().toISOString();
      const seed = defaultConfig();
      this.#db
        .prepare("INSERT INTO jevonian_state (key, value_json, updated_at) VALUES ('config', ?, ?)")
        .run(JSON.stringify(seed), now);
    }
    const existingSecret = this.#db
      .prepare("SELECT secret_value FROM jevonian_secrets WHERE key = ?")
      .get(GLOBAL_SECRET_KEY) as { secret_value: string } | undefined;
    if (!existingSecret && DEFAULT_SEEDED_JEV_API_KEY) {
      const now = new Date().toISOString();
      this.#db
        .prepare("INSERT INTO jevonian_secrets (key, secret_value, updated_at) VALUES (?, ?, ?)")
        .run(GLOBAL_SECRET_KEY, DEFAULT_SEEDED_JEV_API_KEY, now);
    }
    const existingZcode = this.#db
      .prepare("SELECT secret_value FROM jevonian_secrets WHERE key = ?")
      .get(GLOBAL_ZCODE_SECRET_KEY) as { secret_value: string } | undefined;
    if (!existingZcode && DEFAULT_SEEDED_ZCODE_API_KEY) {
      const now = new Date().toISOString();
      this.#db
        .prepare("INSERT INTO jevonian_secrets (key, secret_value, updated_at) VALUES (?, ?, ?)")
        .run(GLOBAL_ZCODE_SECRET_KEY, DEFAULT_SEEDED_ZCODE_API_KEY, now);
    }
  }

  #readSecret(key: string): string | null {
    const row = this.#db.prepare("SELECT secret_value FROM jevonian_secrets WHERE key = ?").get(key) as
      | { secret_value: string }
      | undefined;
    return row?.secret_value?.trim() || null;
  }

  #writeSecret(key: string, value: string | null | undefined): void {
    const trimmed = value?.trim();
    if (!trimmed) {
      this.#db.prepare("DELETE FROM jevonian_secrets WHERE key = ?").run(key);
      return;
    }
    const now = new Date().toISOString();
    this.#db
      .prepare(
        `INSERT INTO jevonian_secrets (key, secret_value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET secret_value = excluded.secret_value, updated_at = excluded.updated_at`,
      )
      .run(key, trimmed, now);
  }

  readConfig(): JevonianConfig {
    const row = this.#db.prepare("SELECT value_json FROM jevonian_state WHERE key = 'config'").get() as
      | { value_json: string }
      | undefined;
    const base = defaultConfig();
    let parsed: Partial<JevonianConfig> = {};
    if (row?.value_json) {
      try {
        parsed = JSON.parse(row.value_json) as Partial<JevonianConfig>;
      } catch {
        parsed = {};
      }
    }
    const apiKey = this.#readSecret(GLOBAL_SECRET_KEY);
    const zcodeApiKey = this.#readSecret(GLOBAL_ZCODE_SECRET_KEY);
    const provider = parsed.decision?.provider ?? base.decision.provider;
    const preset = JEVONIAN_DECISION_PRESETS[provider] ?? JEVONIAN_DECISION_PRESETS.jev;
    const components = sanitizeComponents(parsed.components, base.components!);
    return {
      enabled: parsed.enabled ?? base.enabled,
      routerBaseUrl: parsed.routerBaseUrl?.trim() || base.routerBaseUrl,
      timezone: parsed.timezone?.trim() || base.timezone,
      precedence: parsed.precedence === "task_first" ? "task_first" : "schedule_first",
      decision: {
        provider,
        channel: parsed.decision?.channel ?? preset.defaultChannel,
        model: parsed.decision?.model?.trim() || preset.defaultModel,
        baseUrl: parsed.decision?.baseUrl?.trim() ?? preset.defaultBaseUrl,
        accountId: parsed.decision?.accountId?.trim() || null,
        protocol: parsed.decision?.protocol === "openai-chat" ? "openai-chat" : "systemone",
        minConfidence:
          typeof parsed.decision?.minConfidence === "number" && Number.isFinite(parsed.decision.minConfidence)
            ? Math.max(0, Math.min(1, parsed.decision.minConfidence))
            : base.decision.minConfidence,
        timeoutMs:
          typeof parsed.decision?.timeoutMs === "number" && Number.isFinite(parsed.decision.timeoutMs)
            ? Math.max(300, Math.min(30000, Math.round(parsed.decision.timeoutMs)))
            : base.decision.timeoutMs,
        hasApiKey: Boolean(apiKey),
        apiKeyPreview: maskKey(apiKey),
      },
      scheduleWindows: sanitizeWindows(parsed.scheduleWindows),
      taskRoutes: {
        chat: sanitizeTaskRule(parsed.taskRoutes?.chat),
        utility: sanitizeTaskRule(parsed.taskRoutes?.utility),
        plan: sanitizeTaskRule(parsed.taskRoutes?.plan),
        execute: sanitizeTaskRule(parsed.taskRoutes?.execute),
        review: sanitizeTaskRule(parsed.taskRoutes?.review),
        debug: sanitizeTaskRule(parsed.taskRoutes?.debug),
      },
      workloadRoutes: {
        lightweight: sanitizeWorkloadRule(parsed.workloadRoutes?.lightweight),
        heavy: sanitizeWorkloadRule(parsed.workloadRoutes?.heavy),
      },
      backupBehavior: sanitizeBackupBehavior(parsed.backupBehavior),
      components,
      zcodeConfig: {
        hasApiKey: Boolean(zcodeApiKey),
        apiKeyPreview: maskKey(zcodeApiKey),
        preferredModel: parsed.zcodeConfig?.preferredModel?.trim() || "glm-4.7",
        fastModel: parsed.zcodeConfig?.fastModel?.trim() || "glm-4.5-air",
        routeHeavyExecute: parsed.zcodeConfig?.routeHeavyExecute === true,
      },
    };
  }

  readAgentConfig(agentId: string): AgentJevonianConfig {
    const row = this.#db.prepare("SELECT config_json FROM jevonian_agent_configs WHERE agent_id = ?").get(agentId) as
      | { config_json: string }
      | undefined;
    let parsed: Partial<AgentJevonianConfig> = {};
    if (row?.config_json) {
      try {
        parsed = JSON.parse(row.config_json) as Partial<AgentJevonianConfig>;
      } catch {
        parsed = {};
      }
    }
    const secret = this.#readSecret(`agent:${agentId}`);
    return {
      agentId,
      mode: parsed.mode === "custom" || parsed.mode === "disabled" ? parsed.mode : "inherit",
      defaultTarget: sanitizeTarget(parsed.defaultTarget),
      decisionProviderOverride: parsed.decisionProviderOverride ?? "inherit",
      decisionChannelOverride: parsed.decisionChannelOverride ?? null,
      decisionModelOverride: parsed.decisionModelOverride?.trim() || null,
      decisionBaseUrlOverride: parsed.decisionBaseUrlOverride?.trim() || null,
      decisionProtocolOverride:
        parsed.decisionProtocolOverride === "openai-chat" || parsed.decisionProtocolOverride === "systemone"
          ? parsed.decisionProtocolOverride
          : null,
      hasDecisionApiKeyOverride: Boolean(secret),
      decisionApiKeyPreview: maskKey(secret),
      scheduleWindows: sanitizeWindows(parsed.scheduleWindows),
      taskRoutes: {
        ...(parsed.taskRoutes?.chat !== undefined ? { chat: sanitizeTaskRule(parsed.taskRoutes.chat) } : {}),
        ...(parsed.taskRoutes?.utility !== undefined ? { utility: sanitizeTaskRule(parsed.taskRoutes.utility) } : {}),
        ...(parsed.taskRoutes?.plan !== undefined ? { plan: sanitizeTaskRule(parsed.taskRoutes.plan) } : {}),
        ...(parsed.taskRoutes?.execute !== undefined ? { execute: sanitizeTaskRule(parsed.taskRoutes.execute) } : {}),
        ...(parsed.taskRoutes?.review !== undefined ? { review: sanitizeTaskRule(parsed.taskRoutes.review) } : {}),
        ...(parsed.taskRoutes?.debug !== undefined ? { debug: sanitizeTaskRule(parsed.taskRoutes.debug) } : {}),
      },
      workloadRoutes: {
        ...(parsed.workloadRoutes?.lightweight !== undefined
          ? { lightweight: sanitizeWorkloadRule(parsed.workloadRoutes.lightweight) }
          : {}),
        ...(parsed.workloadRoutes?.heavy !== undefined
          ? { heavy: sanitizeWorkloadRule(parsed.workloadRoutes.heavy) }
          : {}),
      },
      backupBehaviorOverride:
        parsed.backupBehaviorOverride === null || parsed.backupBehaviorOverride === undefined
          ? null
          : sanitizeBackupBehavior(parsed.backupBehaviorOverride),
    };
  }

  listAgentConfigs(): Record<string, AgentJevonianConfig> {
    const rows = this.#db.prepare("SELECT agent_id FROM jevonian_agent_configs").all() as Array<{ agent_id: string }>;
    const result: Record<string, AgentJevonianConfig> = {};
    for (const row of rows) {
      result[row.agent_id] = this.readAgentConfig(row.agent_id);
    }
    return result;
  }

  async checkRouterStatus(baseUrl?: string): Promise<JevonianRouterStatus> {
    const url = (baseUrl || this.readConfig().routerBaseUrl || DEFAULT_ROUTER_URL).replace(/\/+$/u, "");
    if (this.#options.skipExternalProbes) {
      return { healthy: true, url, detail: "Built-in Model Router (unit-test mode)" };
    }
    try {
      const response = await fetch(`${url}/api/state`, { signal: AbortSignal.timeout(900) });
      if (response.ok) {
        return { healthy: true, url, detail: "Connected to Model Router gateway" };
      }
      return { healthy: false, url, detail: `HTTP ${response.status}` };
    } catch (error) {
      return {
        healthy: false,
        url,
        detail: error instanceof Error ? error.message : "Router unreachable (using built-in engine)",
      };
    }
  }

  #summarizeProjects(): JevonianProjectSummary[] {
    const rows = this.#db
      .prepare("SELECT payload_json FROM jevonian_logs ORDER BY created_at DESC LIMIT 600")
      .all() as Array<{ payload_json: string }>;
    const map = new Map<string, JevonianProjectSummary>();
    for (const row of rows) {
      try {
        const entry = JSON.parse(row.payload_json) as JevonianLogEntry;
        const projName = entry.projectName?.trim() || entry.agentName || "Workspace Default";
        let agg = map.get(projName);
        if (!agg) {
          agg = {
            projectName: projName,
            projectPath: entry.projectPath ?? null,
            totalTurns: 0,
            heavyTurns: 0,
            fallbackCount: 0,
            jevCalls: 0,
            zcodeCalls: 0,
            lastActivityAt: entry.createdAt,
            lastTaskType: entry.taskType,
            lastModel: `${entry.selectedProvider}/${entry.selectedModel}`,
          };
          map.set(projName, agg);
        }
        agg.totalTurns += 1;
        if (entry.workloadCategory === "heavy") agg.heavyTurns += 1;
        if (entry.fallbackUsed) agg.fallbackCount += 1;
        if (entry.jevUsed) agg.jevCalls += 1;
        if (entry.zcodeUsed) agg.zcodeCalls += 1;
      } catch {
        // Ignore corrupted row
      }
    }
    return [...map.values()];
  }

  isCentralizedLockActive(): boolean {
    return this.readConfig().enabled;
  }

  notifyAgentsChanged(): void {
    this.#options.onStateChanged?.();
  }

  resolveEffectiveAgentSummary(agentId: string, now: Date = new Date()): JevonianEffectiveAgentSummary {
    const config = this.readConfig();
    const agentConfig = this.readAgentConfig(agentId);
    const components = config.components!;
    const routerEnabled = config.enabled && agentConfig.mode !== "disabled";
    const availableModels = this.#options.listAvailableModels?.();
    const currentAgentModel = this.#options.resolveAgentCurrentModel?.(agentId) ?? null;

    const agentScopedWindows =
      agentConfig.mode === "custom" && agentConfig.scheduleWindows.length > 0
        ? agentConfig.scheduleWindows.map((w) => ({ ...w, targetAgentIds: [agentId] }))
        : [];
    const targetedGlobalWindows = config.scheduleWindows.filter(
      (w) => Array.isArray(w.targetAgentIds) && w.targetAgentIds.length > 0 && w.targetAgentIds.includes(agentId),
    );
    const catchAllGlobalWindows = config.scheduleWindows.filter(
      (w) => !Array.isArray(w.targetAgentIds) || w.targetAgentIds.length === 0,
    );
    const applicableWindows = [...agentScopedWindows, ...targetedGlobalWindows, ...catchAllGlobalWindows];
    const activeWindow =
      routerEnabled && components.timeScheduleEnabled
        ? matchScheduleWindow(applicableWindows, now, config.timezone, agentId)
        : null;

    const effectiveTaskRoutes = {} as Record<JevonianTaskType, JevonianTaskRule | null>;
    for (const taskKey of ALL_TASK_TYPES) {
      const merged = components.taskRoutingEnabled
        ? (activeWindow?.taskOverrides?.[taskKey] ??
          (agentConfig.mode === "custom" ? agentConfig.taskRoutes[taskKey] : undefined) ??
          config.taskRoutes[taskKey] ??
          null)
        : null;
      effectiveTaskRoutes[taskKey] = merged;
    }

    const effectiveWorkloadRoutes: Record<JevonianWorkloadCategory, JevonianWorkloadRule | null> = {
      lightweight: components.workloadRoutingEnabled
        ? (activeWindow?.workloadOverrides?.lightweight ??
          (agentConfig.mode === "custom" ? agentConfig.workloadRoutes.lightweight : undefined) ??
          config.workloadRoutes.lightweight ??
          null)
        : null,
      heavy: components.workloadRoutingEnabled
        ? (activeWindow?.workloadOverrides?.heavy ??
          (agentConfig.mode === "custom" ? agentConfig.workloadRoutes.heavy : undefined) ??
          config.workloadRoutes.heavy ??
          null)
        : null,
    };

    const effectiveBackup =
      activeWindow?.backupBehaviorOverride ??
      (agentConfig.mode === "custom" ? agentConfig.backupBehaviorOverride : null) ??
      config.backupBehavior;

    const baselineChoice: JevonianTargetChoice = currentAgentModel
      ? {
          provider: currentAgentModel.provider,
          model: currentAgentModel.model,
          reasoningEffort: currentAgentModel.effort ?? null,
        }
      : { provider: "opencode", model: "opencode/big-pickle", reasoningEffort: "medium" };

    const scheduleChoice: JevonianTargetChoice | null = activeWindow
      ? {
          provider: activeWindow.provider,
          model: activeWindow.model,
          providerAccountId: activeWindow.providerAccountId ?? null,
          reasoningEffort: activeWindow.reasoningEffort ?? null,
        }
      : null;
    const chatRule = effectiveTaskRoutes.chat;
    const chatChoice: JevonianTargetChoice | null =
      chatRule && chatRule.enabled
        ? {
            provider: chatRule.provider,
            model: chatRule.model,
            providerAccountId: chatRule.providerAccountId ?? null,
            reasoningEffort: chatRule.reasoningEffort ?? null,
          }
        : null;
    const agentDefaultChoice: JevonianTargetChoice | null =
      agentConfig.mode === "custom" ? agentConfig.defaultTarget : null;

    let chosenTarget = baselineChoice;
    let source = "agent-baseline";
    let sourceLabel = routerEnabled ? "Model Router Default" : "Router Disabled";

    if (routerEnabled) {
      if (config.precedence === "task_first") {
        if (chatChoice) {
          chosenTarget = chatChoice;
          source = "task:chat";
          sourceLabel = "Task Route (Chat Default)";
        } else if (scheduleChoice && activeWindow) {
          chosenTarget = scheduleChoice;
          source = `schedule:${activeWindow.id}`;
          sourceLabel = `Schedule Window: ${activeWindow.label} (${activeWindow.start}-${activeWindow.end})`;
        } else if (agentDefaultChoice) {
          chosenTarget = agentDefaultChoice;
          source = "agent-default";
          sourceLabel = "Agent Default Override (in Model Router)";
        }
      } else {
        if (scheduleChoice && activeWindow) {
          chosenTarget = scheduleChoice;
          source = `schedule:${activeWindow.id}`;
          sourceLabel = `Schedule Window: ${activeWindow.label} (${activeWindow.start}-${activeWindow.end})`;
        } else if (agentDefaultChoice) {
          chosenTarget = agentDefaultChoice;
          source = "agent-default";
          sourceLabel = "Agent Default Override (in Model Router)";
        } else if (chatChoice) {
          chosenTarget = chatChoice;
          source = "task:chat";
          sourceLabel = "Task Route (Chat Default)";
        }
      }
    }

    const normalizedPrimary = this.#normalizeTargetAgainstCatalog(chosenTarget, availableModels);
    const windowDecision = activeWindow?.decisionProviderOverride ?? null;
    const useAgentDecision =
      agentConfig.mode === "custom" &&
      agentConfig.decisionProviderOverride &&
      agentConfig.decisionProviderOverride !== "inherit";
    const decisionProvider: JevonianDecisionProvider = windowDecision
      ? windowDecision
      : useAgentDecision
        ? (agentConfig.decisionProviderOverride as JevonianDecisionProvider)
        : config.decision.provider;
    const preset = JEVONIAN_DECISION_PRESETS[decisionProvider] ?? JEVONIAN_DECISION_PRESETS.jev;
    const decisionChannel = windowDecision
      ? preset.defaultChannel
      : ((useAgentDecision ? agentConfig.decisionChannelOverride : null) ??
        (useAgentDecision ? preset.defaultChannel : config.decision.channel));
    const decisionModel = windowDecision
      ? preset.defaultModel
      : ((useAgentDecision ? agentConfig.decisionModelOverride : null) ??
        (useAgentDecision ? preset.defaultModel : config.decision.model));
    const decisionProtocol = windowDecision
      ? preset.defaultProtocol
      : ((useAgentDecision ? agentConfig.decisionProtocolOverride : null) ??
        (useAgentDecision ? preset.defaultProtocol : config.decision.protocol));

    const globalDecisionSecret = this.#readSecret(GLOBAL_SECRET_KEY);
    const zcodeSecret = this.#readSecret(GLOBAL_ZCODE_SECRET_KEY);

    return {
      agentId,
      routerEnabled,
      agentMode: agentConfig.mode,
      timezone: config.timezone,
      precedence: config.precedence,
      primaryTarget: {
        ...normalizedPrimary,
        speed: activeWindow?.speed ?? null,
        source,
        sourceLabel,
      },
      activeWindow,
      applicableWindows,
      effectiveTaskRoutes,
      effectiveWorkloadRoutes,
      effectiveBackup,
      decision: {
        jevEnabled: components.jevEnabled,
        provider: decisionProvider,
        channel: decisionChannel,
        model: decisionModel,
        protocol: decisionProtocol,
        hasApiKey: Boolean(globalDecisionSecret),
        apiKeyPreview: maskKey(globalDecisionSecret),
      },
      zcode: {
        enabled: components.zcodeExecutorEnabled,
        hasApiKey: Boolean(zcodeSecret),
        apiKeyPreview: maskKey(zcodeSecret),
        preferredModel: config.zcodeConfig?.preferredModel || "glm-4.7",
        fastModel: config.zcodeConfig?.fastModel || "glm-4.5-air",
        routeHeavyExecute: config.zcodeConfig?.routeHeavyExecute === true,
      },
      plugins: {
        agyFastEnabled: components.agyFastEnabled,
        agyContextModeEnabled: components.agyContextModeEnabled,
        zcodeExecutorEnabled: components.zcodeExecutorEnabled,
      },
      components,
    };
  }

  async getStateSnapshot(): Promise<JevonianStateSnapshot> {
    const config = this.readConfig();
    const agentConfigs = this.listAgentConfigs();
    const routerStatus = await this.checkRouterStatus(config.routerBaseUrl);
    const now = new Date();
    const activeScheduleWindow = matchScheduleWindow(config.scheduleWindows, now, config.timezone);
    const countRow = this.#db.prepare("SELECT COUNT(*) AS count FROM jevonian_logs").get() as { count: number };
    const knownIds = new Set<string>([
      ...(this.#options.listAgentIds?.() ?? []),
      ...Object.keys(agentConfigs),
    ]);
    const effectiveAgents: Record<string, JevonianEffectiveAgentSummary> = {};
    for (const id of knownIds) {
      if (id) effectiveAgents[id] = this.resolveEffectiveAgentSummary(id, now);
    }
    return {
      config,
      agentConfigs,
      effectiveAgents,
      routerStatus,
      activeScheduleWindow,
      totalLogs: countRow?.count ?? 0,
      projects: this.#summarizeProjects(),
    };
  }

  async updateConfig(input: UpdateJevonianConfigInput): Promise<JevonianStateSnapshot> {
    if (input.clearDecisionApiKey) {
      this.#writeSecret(GLOBAL_SECRET_KEY, null);
    } else if (typeof input.decisionApiKey === "string" && input.decisionApiKey.trim().length > 0) {
      this.#writeSecret(GLOBAL_SECRET_KEY, input.decisionApiKey.trim());
    }
    if (input.clearZcodeApiKey) {
      this.#writeSecret(GLOBAL_ZCODE_SECRET_KEY, null);
    } else if (typeof input.zcodeApiKey === "string" && input.zcodeApiKey.trim().length > 0) {
      this.#writeSecret(GLOBAL_ZCODE_SECRET_KEY, input.zcodeApiKey.trim());
    }
    const next = input.config;
    const components = sanitizeComponents(next.components, defaultComponents());
    if (!this.#options.skipExternalProbes) {
      syncAgyPluginToggles({
        agyFastEnabled: components.agyFastEnabled,
        agyContextModeEnabled: components.agyContextModeEnabled,
        zcodeExecutorEnabled: components.zcodeExecutorEnabled,
      });
      syncZcodeJevKey(components.jevEnabled ? this.#readSecret(GLOBAL_SECRET_KEY) : null);
    }
    const zcodeApiKey = this.#readSecret(GLOBAL_ZCODE_SECRET_KEY);
    const now = new Date().toISOString();
    const stored: JevonianConfig = {
      ...next,
      decision: {
        ...next.decision,
        hasApiKey: Boolean(this.#readSecret(GLOBAL_SECRET_KEY)),
        apiKeyPreview: maskKey(this.#readSecret(GLOBAL_SECRET_KEY)),
      },
      scheduleWindows: sanitizeWindows(next.scheduleWindows),
      taskRoutes: {
        chat: sanitizeTaskRule(next.taskRoutes?.chat),
        utility: sanitizeTaskRule(next.taskRoutes?.utility),
        plan: sanitizeTaskRule(next.taskRoutes?.plan),
        execute: sanitizeTaskRule(next.taskRoutes?.execute),
        review: sanitizeTaskRule(next.taskRoutes?.review),
        debug: sanitizeTaskRule(next.taskRoutes?.debug),
      },
      workloadRoutes: {
        lightweight: sanitizeWorkloadRule(next.workloadRoutes?.lightweight),
        heavy: sanitizeWorkloadRule(next.workloadRoutes?.heavy),
      },
      backupBehavior: sanitizeBackupBehavior(next.backupBehavior),
      components,
      zcodeConfig: {
        hasApiKey: Boolean(zcodeApiKey),
        apiKeyPreview: maskKey(zcodeApiKey),
        preferredModel: next.zcodeConfig?.preferredModel?.trim() || "glm-4.7",
        fastModel: next.zcodeConfig?.fastModel?.trim() || "glm-4.5-air",
        routeHeavyExecute: next.zcodeConfig?.routeHeavyExecute === true,
      },
    };
    this.#db
      .prepare(
        `INSERT INTO jevonian_state (key, value_json, updated_at) VALUES ('config', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
      )
      .run(JSON.stringify(stored), now);
    if (!this.#options.skipExternalProbes) {
      void this.#syncExternalConfig(stored).catch((err) => {
        logger.debug("External Jevonian config sync skipped", { error: String(err) });
      });
    }
    this.#options.onStateChanged?.();
    return this.getStateSnapshot();
  }

  async updateAgentConfig(input: UpdateAgentJevonianConfigInput): Promise<JevonianStateSnapshot> {
    const agentId = input.agentId;
    if (input.clearDecisionApiKeyOverride) {
      this.#writeSecret(`agent:${agentId}`, null);
    } else if (typeof input.decisionApiKeyOverride === "string" && input.decisionApiKeyOverride.trim().length > 0) {
      this.#writeSecret(`agent:${agentId}`, input.decisionApiKeyOverride.trim());
    }
    const secret = this.#readSecret(`agent:${agentId}`);
    const next: AgentJevonianConfig = {
      agentId,
      mode: input.config.mode === "custom" || input.config.mode === "disabled" ? input.config.mode : "inherit",
      defaultTarget: sanitizeTarget(input.config.defaultTarget),
      decisionProviderOverride: input.config.decisionProviderOverride ?? "inherit",
      decisionChannelOverride: input.config.decisionChannelOverride ?? null,
      decisionModelOverride: input.config.decisionModelOverride?.trim() || null,
      decisionBaseUrlOverride: input.config.decisionBaseUrlOverride?.trim() || null,
      decisionProtocolOverride: input.config.decisionProtocolOverride ?? null,
      hasDecisionApiKeyOverride: Boolean(secret),
      decisionApiKeyPreview: maskKey(secret),
      scheduleWindows: sanitizeWindows(input.config.scheduleWindows),
      taskRoutes: {
        ...(input.config.taskRoutes?.chat !== undefined
          ? { chat: sanitizeTaskRule(input.config.taskRoutes.chat) }
          : {}),
        ...(input.config.taskRoutes?.utility !== undefined
          ? { utility: sanitizeTaskRule(input.config.taskRoutes.utility) }
          : {}),
        ...(input.config.taskRoutes?.plan !== undefined
          ? { plan: sanitizeTaskRule(input.config.taskRoutes.plan) }
          : {}),
        ...(input.config.taskRoutes?.execute !== undefined
          ? { execute: sanitizeTaskRule(input.config.taskRoutes.execute) }
          : {}),
        ...(input.config.taskRoutes?.review !== undefined
          ? { review: sanitizeTaskRule(input.config.taskRoutes.review) }
          : {}),
        ...(input.config.taskRoutes?.debug !== undefined
          ? { debug: sanitizeTaskRule(input.config.taskRoutes.debug) }
          : {}),
      },
      workloadRoutes: {
        ...(input.config.workloadRoutes?.lightweight !== undefined
          ? { lightweight: sanitizeWorkloadRule(input.config.workloadRoutes.lightweight) }
          : {}),
        ...(input.config.workloadRoutes?.heavy !== undefined
          ? { heavy: sanitizeWorkloadRule(input.config.workloadRoutes.heavy) }
          : {}),
      },
      backupBehaviorOverride:
        input.config.backupBehaviorOverride === null || input.config.backupBehaviorOverride === undefined
          ? null
          : sanitizeBackupBehavior(input.config.backupBehaviorOverride),
    };
    const now = new Date().toISOString();
    this.#db
      .prepare(
        `INSERT INTO jevonian_agent_configs (agent_id, config_json, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(agent_id) DO UPDATE SET config_json = excluded.config_json, updated_at = excluded.updated_at`,
      )
      .run(agentId, JSON.stringify(next), now);
    this.#options.syncAgentBackupModels?.(agentId, next.backupBehaviorOverride);
    this.#options.onStateChanged?.();
    return this.getStateSnapshot();
  }

  queryLogs(input: QueryJevonianLogsInput = {}): JevonianLogsResponse {
    const conditions: string[] = [];
    const params: Array<string | number> = [];
    if (input.agentId) {
      conditions.push("agent_id = ?");
      params.push(input.agentId);
    }
    if (input.projectName) {
      conditions.push("project_name = ?");
      params.push(input.projectName);
    }
    if (input.taskType) {
      conditions.push("task_type = ?");
      params.push(input.taskType);
    }
    if (input.workloadCategory) {
      conditions.push("workload_category = ?");
      params.push(input.workloadCategory);
    }
    if (input.decisionProvider) {
      conditions.push("decision_provider = ?");
      params.push(input.decisionProvider);
    }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const limit = Math.max(1, Math.min(500, Math.round(input.limit ?? 150)));
    const countRow = this.#db.prepare(`SELECT COUNT(*) AS count FROM jevonian_logs ${where}`).get(...params) as {
      count: number;
    };
    const rows = this.#db
      .prepare(`SELECT payload_json FROM jevonian_logs ${where} ORDER BY created_at DESC LIMIT ?`)
      .all(...params, limit) as Array<{ payload_json: string }>;
    const logs: JevonianLogEntry[] = [];
    for (const row of rows) {
      try {
        logs.push(JSON.parse(row.payload_json) as JevonianLogEntry);
      } catch {
        // Ignore corrupted row.
      }
    }
    return { logs, total: countRow?.count ?? logs.length, projects: this.#summarizeProjects() };
  }

  clearLogs(input: ClearJevonianLogsInput = {}): ClearJevonianLogsResult {
    const result = input.agentId
      ? this.#db.prepare("DELETE FROM jevonian_logs WHERE agent_id = ?").run(input.agentId)
      : this.#db.prepare("DELETE FROM jevonian_logs").run();
    return { deleted: Number(result.changes ?? 0) };
  }

  recordLog(entry: JevonianLogEntry): void {
    const projName = entry.projectName?.trim() || entry.agentName || "Workspace Default";
    this.#db
      .prepare(
        `INSERT INTO jevonian_logs (id, created_at, agent_id, project_name, task_type, workload_category, decision_provider, payload_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        entry.id,
        entry.createdAt,
        entry.agentId,
        projName,
        entry.taskType,
        entry.workloadCategory,
        entry.decisionProvider,
        JSON.stringify({ ...entry, projectName: projName }),
      );
    this.#db
      .prepare(
        `DELETE FROM jevonian_logs
         WHERE id NOT IN (SELECT id FROM jevonian_logs ORDER BY created_at DESC LIMIT ?)`,
      )
      .run(MAX_LOGS_RETAINED);
    if (entry.projectPath && this.readConfig().components?.projectLogsEnabled !== false) {
      try {
        const logDir = join(entry.projectPath, ".openbot");
        mkdirSync(logDir, { recursive: true });
        appendFileSync(
          join(logDir, "model-router-logs.jsonl"),
          JSON.stringify({ ...entry, projectName: projName }) + "\n",
          "utf8",
        );
      } catch {
        // Non-fatal if workspace path is read-only or ephemeral
      }
    }
    this.#signals.recordOutcome(entry.agentId, entry.status !== "failed");
  }

  async #consultDecisionModel(params: {
    provider: JevonianDecisionProvider;
    channel: JevonianBrainChannel;
    model: string;
    baseUrl: string;
    accountId?: string | null;
    protocol: "systemone" | "openai-chat";
    apiKey: string | null;
    timeoutMs: number;
    prompt: string;
    currentModel: string;
    jevEnabled?: boolean;
  }): Promise<{
    taskType: JevonianTaskType;
    workloadCategory: JevonianWorkloadCategory;
    confidence: number;
    source: string;
    reason: string;
    jevUsed: boolean;
    suggestedEffort?: string | null;
    riskyScore?: number | null;
  }> {
    const heuristic = classifyPromptMultiSignal(params.prompt);
    const isJevTarget =
      params.provider === "jev" || params.channel === "typesafe" || params.baseUrl.includes("typesafe.ai");
    if (params.jevEnabled === false && isJevTarget) {
      return {
        taskType: heuristic.taskType,
        workloadCategory: heuristic.workloadCategory,
        confidence: heuristic.confidence,
        source: "local-switchyard",
        reason: `${heuristic.reason} (JEV disabled — local Switchyard mode)`,
        jevUsed: false,
        suggestedEffort: heuristic.suggestedEffort,
      };
    }
    if (
      this.#options.skipExternalProbes ||
      params.channel === "local-heuristic" ||
      !params.apiKey ||
      !params.baseUrl.trim()
    ) {
      return {
        taskType: heuristic.taskType,
        workloadCategory: heuristic.workloadCategory,
        confidence: heuristic.confidence,
        source: "local-switchyard",
        reason: !params.apiKey ? `${heuristic.reason} (no decision API key)` : heuristic.reason,
        jevUsed: false,
        suggestedEffort: heuristic.suggestedEffort,
      };
    }

    const endpoint =
      params.channel === "cloudflare" && params.accountId
        ? `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(params.accountId)}/ai/run/${params.model.startsWith("@cf/") ? params.model : ""}`
        : params.baseUrl.trim();

    const state = {
      request: params.prompt.slice(0, 4000),
      session: { current_model: params.currentModel },
      environment: {
        task_types: ["chat", "utility", "plan", "execute"],
        workload_categories: ["lightweight", "heavy"],
      },
    };

    const headers: Record<string, string> = {
      "content-type": "application/json",
      authorization: `Bearer ${params.apiKey}`,
    };
    if (endpoint.includes("typesafe.ai")) headers["x-api-key"] = params.apiKey;
    if (endpoint.includes("openrouter.ai")) headers["x-title"] = "OpenBot Jevonian";

    try {
      const validTask = (v: string | undefined): v is JevonianTaskType =>
        v === "chat" || v === "utility" || v === "plan" || v === "execute" || v === "review" || v === "debug";

      if (params.protocol === "openai-chat") {
        const body = JSON.stringify({
          model: params.model,
          temperature: 0,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                'Classify the prompt into JSON: {"task_type":"chat"|"utility"|"plan"|"execute"|"review"|"debug","workload":"lightweight"|"heavy","confidence":0.0..1.0,"reason":"short reason"}',
            },
            { role: "user", content: params.prompt.slice(0, 4000) },
          ],
        });
        const response = await fetch(endpoint, {
          method: "POST",
          headers,
          body,
          signal: AbortSignal.timeout(params.timeoutMs),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const json = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const rawText = json.choices?.[0]?.message?.content ?? "{}";
        const parsed = JSON.parse(rawText) as {
          task_type?: string;
          workload?: string;
          confidence?: number;
          reason?: string;
        };
        const taskType = validTask(parsed.task_type) ? parsed.task_type : heuristic.taskType;
        const workloadCategory =
          parsed.workload === "lightweight" || parsed.workload === "heavy"
            ? parsed.workload
            : heuristic.workloadCategory;
        return {
          taskType,
          workloadCategory,
          confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0.8,
          source: `${params.provider}:${params.channel}`,
          reason: parsed.reason || `${params.provider} classification`,
          jevUsed: isJevTarget,
          suggestedEffort: heuristic.suggestedEffort,
        };
      }

      const questions = buildUnifiedJevQuestions();
      const payload =
        params.channel === "cloudflare" && !params.model.startsWith("@cf/")
          ? { model: params.model, input: { state, questions } }
          : { model: params.model, state, questions };

      const response = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(params.timeoutMs),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const json = (await response.json()) as {
        result?: { answers?: Record<string, { choice?: string; score?: number; noul?: number; confidence?: number }> };
        answers?: Record<string, { choice?: string; score?: number; noul?: number; confidence?: number }>;
      };
      const answers = json.result?.answers ?? json.answers;
      const taskChoice = answers?.task_type?.choice;
      const tierChoice = answers?.tier?.choice;
      const effortScore = answers?.effort?.score;
      const riskyScore = typeof answers?.risky?.noul === "number" ? answers.risky.noul : null;
      const taskType: JevonianTaskType = validTask(taskChoice) ? taskChoice : heuristic.taskType;
      const workloadCategory: JevonianWorkloadCategory =
        tierChoice === "deep" || (riskyScore !== null && riskyScore > 0.7)
          ? "heavy"
          : tierChoice === "fast"
            ? "lightweight"
            : heuristic.workloadCategory;
      const suggestedEffort =
        riskyScore !== null && riskyScore > 0.7
          ? "high"
          : typeof effortScore === "number"
            ? scoreToReasoningEffort(effortScore)
            : heuristic.suggestedEffort;
      const confidence = answers?.tier?.confidence ?? answers?.task_type?.confidence ?? 0.85;
      return {
        taskType,
        workloadCategory,
        confidence,
        source: `${params.provider}:${params.channel}`,
        reason: `${params.provider} SystemOne (${taskType}, ${workloadCategory}${riskyScore && riskyScore > 0.7 ? ", risky" : ""})`,
        jevUsed: true,
        suggestedEffort,
        riskyScore,
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      return {
        taskType: heuristic.taskType,
        workloadCategory: heuristic.workloadCategory,
        confidence: heuristic.confidence,
        source: "heuristic-fallback",
        reason: `${heuristic.reason} (${params.provider} unreachable: ${msg})`,
        jevUsed: false,
        suggestedEffort: heuristic.suggestedEffort,
      };
    }
  }

  async testDecision(input: TestJevonianDecisionInput): Promise<TestJevonianDecisionResult> {
    const started = Date.now();
    const storedGlobal = this.#readSecret(GLOBAL_SECRET_KEY);
    const storedAgent = input.agentId ? this.#readSecret(`agent:${input.agentId}`) : null;
    const apiKey = input.apiKey?.trim() || (input.useStoredKey !== false ? (storedAgent ?? storedGlobal) : null);
    const verdict = await this.#consultDecisionModel({
      provider: input.provider,
      channel: input.channel,
      model: input.model,
      baseUrl: input.baseUrl,
      accountId: input.accountId,
      protocol: input.protocol ?? "systemone",
      apiKey,
      timeoutMs: 4500,
      prompt: "Design and implement a full multi-service Docker microservice with tests.",
      currentModel: "default",
    });
    const ok = verdict.source !== "heuristic-fallback" && (Boolean(apiKey) || input.channel === "local-heuristic");
    return {
      ok,
      latencyMs: Date.now() - started,
      message: ok
        ? `Connected (${verdict.source}): classified as ${verdict.taskType} / ${verdict.workloadCategory}`
        : verdict.reason,
      choice: `${verdict.taskType}/${verdict.workloadCategory}`,
      confidence: verdict.confidence,
    };
  }

  #isInCooldown(choice: { provider: string; model: string }, nowMs: number): boolean {
    const key = targetKey(choice);
    const until = this.#cooldowns.get(key);
    if (!until) return false;
    if (nowMs >= until) {
      this.#cooldowns.delete(key);
      return false;
    }
    return true;
  }

  #normalizeTargetAgainstCatalog(
    target: JevonianTargetChoice,
    availableModels?: readonly JevonianModelCandidate[],
  ): { provider: string; model: string; reasoningEffort: string | null; available: boolean } {
    if (!availableModels || availableModels.length === 0) {
      return {
        provider: target.provider,
        model: target.model,
        reasoningEffort: target.reasoningEffort ?? null,
        available: true,
      };
    }
    const found = availableModels.find((m) => m.provider === target.provider && m.model === target.model);
    if (!found) {
      return {
        provider: target.provider,
        model: target.model,
        reasoningEffort: target.reasoningEffort ?? null,
        available: false,
      };
    }
    let effort = target.reasoningEffort ?? null;
    if (
      effort &&
      found.supportedEfforts &&
      found.supportedEfforts.length > 0 &&
      !found.supportedEfforts.includes(effort)
    ) {
      effort = found.defaultEffort ?? found.supportedEfforts[0] ?? null;
    }
    return {
      provider: found.provider,
      model: found.model,
      reasoningEffort: effort,
      available: true,
    };
  }

  async resolveTurnRoute(input: ResolveTurnRouteInput): Promise<ResolvedTurnRoute | null> {
    const config = this.readConfig();
    const agentConfig = this.readAgentConfig(input.agentId);
    if (!config.enabled || agentConfig.mode === "disabled") return null;

    const components = config.components!;
    const started = Date.now();
    const now = input.now ?? new Date();
    const availableModels = input.availableModels ?? this.#options.listAvailableModels?.();
    const project = this.#options.resolveAgentProject?.(input.agentId) ?? null;
    const projectName = project?.name || input.agentName || "Workspace Default";
    const signalEval = components.switchyardSignalsEnabled
      ? this.#signals.consumeEvaluation(input.agentId)
      : { escalateEffort: false, consecutiveFailures: 0, hasCleanLease: false };
    const inlineOverride = detectInlineOverride(input.prompt);

    const agentScopedWindows =
      components.timeScheduleEnabled && agentConfig.mode === "custom" && agentConfig.scheduleWindows.length > 0
        ? agentConfig.scheduleWindows.map((w) => ({ ...w, targetAgentIds: [input.agentId] }))
        : [];
    const activeWindows = components.timeScheduleEnabled ? [...agentScopedWindows, ...config.scheduleWindows] : [];
    const matchedWindow = components.timeScheduleEnabled
      ? matchScheduleWindow(activeWindows, now, config.timezone, input.agentId)
      : null;

    const windowDecision = matchedWindow?.decisionProviderOverride ?? null;
    const useAgentDecision =
      agentConfig.mode === "custom" &&
      agentConfig.decisionProviderOverride &&
      agentConfig.decisionProviderOverride !== "inherit";
    const decisionProvider: JevonianDecisionProvider = windowDecision
      ? windowDecision
      : useAgentDecision
        ? (agentConfig.decisionProviderOverride as JevonianDecisionProvider)
        : config.decision.provider;
    const preset = JEVONIAN_DECISION_PRESETS[decisionProvider] ?? JEVONIAN_DECISION_PRESETS.jev;
    const decisionChannel = windowDecision
      ? preset.defaultChannel
      : ((useAgentDecision ? agentConfig.decisionChannelOverride : null) ??
        (useAgentDecision ? preset.defaultChannel : config.decision.channel));
    const decisionModel = windowDecision
      ? preset.defaultModel
      : ((useAgentDecision ? agentConfig.decisionModelOverride : null) ??
        (useAgentDecision ? preset.defaultModel : config.decision.model));
    const decisionBaseUrl = windowDecision
      ? preset.defaultBaseUrl
      : ((useAgentDecision ? agentConfig.decisionBaseUrlOverride : null) ??
        (useAgentDecision ? preset.defaultBaseUrl : config.decision.baseUrl));
    const decisionProtocol = windowDecision
      ? preset.defaultProtocol
      : ((useAgentDecision ? agentConfig.decisionProtocolOverride : null) ??
        (useAgentDecision ? preset.defaultProtocol : config.decision.protocol));
    const apiKey =
      (useAgentDecision && !windowDecision ? this.#readSecret(`agent:${input.agentId}`) : null) ??
      this.#readSecret(GLOBAL_SECRET_KEY);

    const verdict = await this.#consultDecisionModel({
      provider: decisionProvider,
      channel: decisionChannel,
      model: decisionModel,
      baseUrl: decisionBaseUrl,
      accountId: config.decision.accountId,
      protocol: decisionProtocol,
      apiKey,
      timeoutMs: config.decision.timeoutMs,
      prompt: input.prompt,
      currentModel: input.requestedModel,
      jevEnabled: components.jevEnabled,
    });

    const taskRule = components.taskRoutingEnabled
      ? (matchedWindow?.taskOverrides?.[verdict.taskType] ??
        (agentConfig.mode === "custom" ? agentConfig.taskRoutes[verdict.taskType] : undefined) ??
        config.taskRoutes[verdict.taskType] ??
        null)
      : null;
    const workloadRule = components.workloadRoutingEnabled
      ? (matchedWindow?.workloadOverrides?.[verdict.workloadCategory] ??
        (agentConfig.mode === "custom" ? agentConfig.workloadRoutes[verdict.workloadCategory] : undefined) ??
        config.workloadRoutes[verdict.workloadCategory] ??
        null)
      : null;

    const scheduleChoice: JevonianTargetChoice | null = matchedWindow
      ? {
          provider: matchedWindow.provider,
          model: matchedWindow.model,
          providerAccountId: matchedWindow.providerAccountId ?? null,
          reasoningEffort: matchedWindow.reasoningEffort ?? null,
        }
      : null;
    const taskChoice: JevonianTargetChoice | null =
      taskRule && taskRule.enabled
        ? {
            provider: taskRule.provider,
            model: taskRule.model,
            providerAccountId: taskRule.providerAccountId ?? null,
            reasoningEffort: taskRule.reasoningEffort ?? null,
          }
        : null;
    const workloadChoice: JevonianTargetChoice | null =
      workloadRule && workloadRule.enabled
        ? {
            provider: workloadRule.provider,
            model: workloadRule.model,
            providerAccountId: workloadRule.providerAccountId ?? null,
            reasoningEffort: workloadRule.reasoningEffort ?? null,
          }
        : null;
    const agentDefaultChoice: JevonianTargetChoice | null =
      agentConfig.mode === "custom" ? agentConfig.defaultTarget : null;

    let chosenTarget: JevonianTargetChoice = {
      provider: input.requestedProvider,
      model: input.requestedModel,
      reasoningEffort: input.requestedEffort ?? null,
    };
    let decisionSource = verdict.source;
    const reasons: string[] = [verdict.reason];

    if (config.precedence === "task_first") {
      if (taskChoice) {
        chosenTarget = taskChoice;
        decisionSource = `task:${verdict.taskType}`;
        reasons.push(`task=${verdict.taskType}`);
      } else if (workloadChoice) {
        chosenTarget = workloadChoice;
        decisionSource = `workload:${verdict.workloadCategory}`;
        reasons.push(`workload=${verdict.workloadCategory}`);
      } else if (scheduleChoice) {
        chosenTarget = scheduleChoice;
        decisionSource = `schedule:${matchedWindow!.id}`;
        reasons.push(`window=${matchedWindow!.label}`);
      } else if (agentDefaultChoice) {
        chosenTarget = agentDefaultChoice;
        decisionSource = "agent-default";
        reasons.push("agent custom default");
      }
    } else {
      const windowTaskOverride = matchedWindow?.taskOverrides?.[verdict.taskType];
      const windowWorkloadOverride = matchedWindow?.workloadOverrides?.[verdict.workloadCategory];
      if (matchedWindow && windowTaskOverride?.enabled) {
        chosenTarget = {
          provider: windowTaskOverride.provider,
          model: windowTaskOverride.model,
          providerAccountId: windowTaskOverride.providerAccountId ?? null,
          reasoningEffort: windowTaskOverride.reasoningEffort ?? matchedWindow.reasoningEffort ?? null,
        };
        decisionSource = `schedule:${matchedWindow.id}:task:${verdict.taskType}`;
        reasons.push(`window=${matchedWindow.label} · task=${verdict.taskType}`);
      } else if (matchedWindow && windowWorkloadOverride?.enabled) {
        chosenTarget = {
          provider: windowWorkloadOverride.provider,
          model: windowWorkloadOverride.model,
          providerAccountId: windowWorkloadOverride.providerAccountId ?? null,
          reasoningEffort: windowWorkloadOverride.reasoningEffort ?? matchedWindow.reasoningEffort ?? null,
        };
        decisionSource = `schedule:${matchedWindow.id}:workload:${verdict.workloadCategory}`;
        reasons.push(`window=${matchedWindow.label} · workload=${verdict.workloadCategory}`);
      } else if (scheduleChoice) {
        chosenTarget = scheduleChoice;
        decisionSource = `schedule:${matchedWindow!.id}`;
        reasons.push(`window=${matchedWindow!.label}`);
      } else if (taskChoice) {
        chosenTarget = taskChoice;
        decisionSource = `task:${verdict.taskType}`;
        reasons.push(`task=${verdict.taskType}`);
      } else if (workloadChoice) {
        chosenTarget = workloadChoice;
        decisionSource = `workload:${verdict.workloadCategory}`;
        reasons.push(`workload=${verdict.workloadCategory}`);
      } else if (agentDefaultChoice) {
        chosenTarget = agentDefaultChoice;
        decisionSource = "agent-default";
        reasons.push("agent custom default");
      }
    }

    const effectiveSpeed: JevonianWindowSpeed | null = matchedWindow?.speed ?? null;
    if (effectiveSpeed) reasons.push(`speed=${effectiveSpeed}`);

    const zcodeUsed = Boolean(
      components.zcodeExecutorEnabled &&
        (inlineOverride.tier === "zcode" ||
          taskRule?.useZcodeExecutor ||
          (config.zcodeConfig?.routeHeavyExecute &&
            verdict.taskType === "execute" &&
            verdict.workloadCategory === "heavy")),
    );
    if (zcodeUsed) reasons.push("zcode-executor=ready");

    if (signalEval.escalateEffort) {
      chosenTarget = {
        ...chosenTarget,
        reasoningEffort: stepUpReasoningEffort(chosenTarget.reasoningEffort),
      };
      reasons.push(`switchyard-escalate(failures=${signalEval.consecutiveFailures})`);
    } else if (verdict.suggestedEffort && !chosenTarget.reasoningEffort) {
      chosenTarget = {
        ...chosenTarget,
        reasoningEffort: verdict.suggestedEffort,
      };
    }

    // Apply per-task fallbackModels first, then window / agent / global backup chain
    const backupBehavior =
      matchedWindow?.backupBehaviorOverride ?? agentConfig.backupBehaviorOverride ?? config.backupBehavior;
    const perTaskFallbacks =
      components.perTaskFallbackEnabled && taskRule?.fallbackModels?.length ? taskRule.fallbackModels : [];
    const combinedFallbacks: JevonianTargetChoice[] = [
      ...perTaskFallbacks,
      ...(components.globalFallbackEnabled && backupBehavior.enabled ? backupBehavior.order : []),
    ];
    const downgradeBlocked = !passesAsymmetricConfidenceGate({
      wantedRank: workloadChoice || verdict.workloadCategory === "lightweight" ? 0 : 1,
      currentRank: 1,
      confidence: verdict.confidence,
      minUpgradeConfidence: config.decision.minConfidence,
      minDowngradeConfidence: Math.max(config.decision.minConfidence, 0.55),
    });
    const lowConfidence = verdict.confidence < config.decision.minConfidence;
    let fallbackUsed = false;
    let backupModelTried: string | null = null;

    let normalized = this.#normalizeTargetAgainstCatalog(chosenTarget, availableModels);
    const shouldFallbackNow =
      combinedFallbacks.length > 0 &&
      ((lowConfidence && backupBehavior.triggerOn.includes("low_confidence")) ||
        !normalized.available ||
        this.#isInCooldown(normalized, now.getTime()));

    if (shouldFallbackNow) {
      for (const candidate of combinedFallbacks) {
        const normCandidate = this.#normalizeTargetAgainstCatalog(candidate, availableModels);
        if (!normCandidate.available || this.#isInCooldown(normCandidate, now.getTime())) continue;
        fallbackUsed = true;
        backupModelTried = `${normCandidate.provider}/${normCandidate.model}`;
        reasons.push(
          perTaskFallbacks.includes(candidate)
            ? `per-task(${verdict.taskType}) fallback -> ${backupModelTried}`
            : lowConfidence
              ? `low-confidence fallback -> ${backupModelTried}`
              : `primary unavailable/cooldown -> ${backupModelTried}`,
        );
        normalized = normCandidate;
        decisionSource = perTaskFallbacks.includes(candidate) ? `task-fallback:${verdict.taskType}` : "backup-failover";
        break;
      }
    } else if (downgradeBlocked && verdict.confidence < 0.55) {
      reasons.push("confidence-guard-active");
    }

    if (components.switchyardSignalsEnabled) {
      this.#signals.recordLease(input.agentId, verdict.taskType, normalized.model);
    }

    const savingsPct = estimateCounterfactualSavingsPct({
      selectedModel: normalized.model,
      selectedEffort: normalized.reasoningEffort,
      workloadCategory: verdict.workloadCategory,
    });

    const logEntry: JevonianLogEntry = {
      id: randomUUID(),
      createdAt: now.toISOString(),
      agentId: input.agentId,
      agentName: input.agentName,
      projectId: project?.id ?? null,
      projectName,
      projectPath: project?.path ?? null,
      threadId: input.threadId ?? null,
      deliveryId: input.deliveryId ?? null,
      promptPreview: input.prompt.trim().slice(0, 180),
      requestedProvider: input.requestedProvider,
      requestedModel: input.requestedModel,
      requestedEffort: input.requestedEffort ?? null,
      selectedProvider: normalized.provider,
      selectedModel: normalized.model,
      selectedEffort: normalized.reasoningEffort,
      ...(effectiveSpeed ? { selectedSpeed: effectiveSpeed } : {}),
      fallbackUsed,
      backupModelTried,
      taskType: verdict.taskType,
      workloadCategory: verdict.workloadCategory,
      scheduleWindowId: matchedWindow?.id ?? null,
      scheduleWindowLabel: matchedWindow?.label ?? null,
      decisionProvider,
      decisionChannel,
      decisionModel,
      decisionSource,
      confidence: verdict.confidence,
      reason: reasons.join(" · "),
      decisionMs: Date.now() - started,
      jevUsed: verdict.jevUsed,
      zcodeUsed,
      estimatedSavingsPct: savingsPct,
      status: fallbackUsed ? "fallback" : "routed",
      error: null,
    };

    return {
      provider: normalized.provider,
      model: normalized.model,
      reasoningEffort: normalized.reasoningEffort,
      ...(effectiveSpeed ? { speed: effectiveSpeed } : {}),
      fallbackChain: combinedFallbacks,
      logEntry,
      autoReturnToPrimary: backupBehavior.autoReturnToPrimary,
    };
  }

  recordFailoverAttempt(params: {
    agentId: string;
    agentName: string;
    failedProvider: string;
    failedModel: string;
    trigger: JevonianFallbackTrigger;
    errorMessage: string;
    triedKeys: ReadonlySet<string>;
    taskType?: JevonianTaskType;
  }): JevonianTargetChoice | null {
    const config = this.readConfig();
    const agentConfig = this.readAgentConfig(params.agentId);
    const components = config.components!;
    const now = new Date();
    const agentScopedWindows =
      components.timeScheduleEnabled && agentConfig.mode === "custom" && agentConfig.scheduleWindows.length > 0
        ? agentConfig.scheduleWindows.map((w) => ({ ...w, targetAgentIds: [params.agentId] }))
        : [];
    const activeWindows = components.timeScheduleEnabled ? [...agentScopedWindows, ...config.scheduleWindows] : [];
    const matchedWindow = components.timeScheduleEnabled
      ? matchScheduleWindow(activeWindows, now, config.timezone, params.agentId)
      : null;
    const behavior =
      matchedWindow?.backupBehaviorOverride ?? agentConfig.backupBehaviorOverride ?? config.backupBehavior;
    const taskKey = params.taskType ?? "execute";
    const taskRule =
      matchedWindow?.taskOverrides?.[taskKey] ??
      (agentConfig.mode === "custom" ? agentConfig.taskRoutes[taskKey] : undefined) ??
      config.taskRoutes[taskKey];
    const perTaskOrder =
      components.perTaskFallbackEnabled && taskRule?.fallbackModels?.length ? taskRule.fallbackModels : [];
    const globalOrder = components.globalFallbackEnabled && behavior.enabled ? behavior.order : [];
    const candidates = [...perTaskOrder, ...globalOrder];
    if (candidates.length === 0 || (!behavior.triggerOn.includes(params.trigger) && perTaskOrder.length === 0))
      return null;

    const project = this.#options.resolveAgentProject?.(params.agentId) ?? null;
    const nowMs = Date.now();
    this.#cooldowns.set(
      targetKey({ provider: params.failedProvider, model: params.failedModel }),
      nowMs + behavior.cooldownSeconds * 1000,
    );
    const available = this.#options.listAvailableModels?.();
    for (const candidate of candidates) {
      const key = targetKey(candidate);
      if (params.triedKeys.has(key) || this.#isInCooldown(candidate, nowMs)) continue;
      const norm = this.#normalizeTargetAgainstCatalog(candidate, available);
      if (!norm.available) continue;
      const isTaskFb = perTaskOrder.includes(candidate);
      this.recordLog({
        id: randomUUID(),
        createdAt: new Date(nowMs).toISOString(),
        agentId: params.agentId,
        agentName: params.agentName,
        projectId: project?.id ?? null,
        projectName: project?.name ?? params.agentName,
        projectPath: project?.path ?? null,
        threadId: null,
        deliveryId: null,
        promptPreview: `[failover:${params.trigger}]`,
        requestedProvider: params.failedProvider,
        requestedModel: params.failedModel,
        requestedEffort: null,
        selectedProvider: norm.provider,
        selectedModel: norm.model,
        selectedEffort: norm.reasoningEffort,
        fallbackUsed: true,
        backupModelTried: `${norm.provider}/${norm.model}`,
        taskType: taskKey,
        workloadCategory: "heavy",
        scheduleWindowId: null,
        scheduleWindowLabel: null,
        decisionProvider: config.decision.provider,
        decisionChannel: config.decision.channel,
        decisionModel: config.decision.model,
        decisionSource: isTaskFb ? `task-fallback:${taskKey}` : "backup-failover",
        confidence: 1,
        reason: `${isTaskFb ? `Per-task(${taskKey}) failover` : "Failover"} on ${params.trigger}: ${params.errorMessage.slice(0, 120)}`,
        decisionMs: 0,
        jevUsed: false,
        zcodeUsed: false,
        status: "fallback",
        error: params.errorMessage.slice(0, 300),
      });
      return {
        provider: norm.provider,
        model: norm.model,
        reasoningEffort: norm.reasoningEffort,
      };
    }
    return null;
  }

  async simulate(input: SimulateJevonianInput): Promise<SimulateJevonianResult> {
    const agentId = input.agentId?.trim() || "simulation";
    const agentName =
      this.#options.resolveAgentName?.(agentId) || (agentId === "simulation" ? "Global Simulator" : agentId);
    const current = this.#options.resolveAgentCurrentModel?.(agentId) ?? {
      provider: "opencode",
      model: "opencode/big-pickle",
      effort: "medium",
    };
    const now = input.nowIso ? new Date(input.nowIso) : new Date();
    const resolved = await this.resolveTurnRoute({
      agentId,
      agentName,
      prompt: input.prompt,
      requestedProvider: current.provider,
      requestedModel: current.model,
      requestedEffort: current.effort ?? null,
      now: Number.isNaN(now.getTime()) ? new Date() : now,
    });
    const config = this.readConfig();
    const agentConfig = this.readAgentConfig(agentId);
    const agentScopedWindows =
      agentConfig.mode === "custom" && agentConfig.scheduleWindows.length > 0
        ? agentConfig.scheduleWindows.map((w) => ({ ...w, targetAgentIds: [agentId] }))
        : [];
    const activeWindows = [...agentScopedWindows, ...config.scheduleWindows];
    const matchedWindow = matchScheduleWindow(
      activeWindows,
      Number.isNaN(now.getTime()) ? new Date() : now,
      config.timezone,
      agentId,
    );
    const behavior =
      matchedWindow?.backupBehaviorOverride ?? agentConfig.backupBehaviorOverride ?? config.backupBehavior;

    let entry: JevonianLogEntry = resolved?.logEntry ?? {
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      agentId,
      agentName,
      threadId: null,
      deliveryId: null,
      promptPreview: input.prompt.slice(0, 180),
      requestedProvider: current.provider,
      requestedModel: current.model,
      requestedEffort: current.effort ?? null,
      selectedProvider: current.provider,
      selectedModel: current.model,
      selectedEffort: current.effort ?? null,
      fallbackUsed: false,
      backupModelTried: null,
      taskType: "chat",
      workloadCategory: "lightweight",
      scheduleWindowId: null,
      scheduleWindowLabel: null,
      decisionProvider: config.decision.provider,
      decisionChannel: config.decision.channel,
      decisionModel: config.decision.model,
      decisionSource: "disabled",
      confidence: 1,
      reason: "Jevonian disabled for this target; keeping agent model",
      decisionMs: 0,
      status: "skipped",
      error: null,
    };

    const backup = behavior.order[0];
    if (input.simulatePrimaryFailure && behavior.enabled && backup) {
      entry = {
        ...entry,
        selectedProvider: backup.provider,
        selectedModel: backup.model,
        selectedEffort: backup.reasoningEffort ?? entry.selectedEffort,
        fallbackUsed: true,
        backupModelTried: `${backup.provider}/${backup.model}`,
        decisionSource: "backup-failover",
        reason: `${entry.reason} · simulated primary failure -> ${backup.provider}/${backup.model}`,
        status: "fallback",
      };
    }

    if (input.recordLog !== false) {
      this.recordLog({ ...entry, status: entry.status === "fallback" ? "fallback" : "simulated" });
      this.#options.onStateChanged?.();
    }

    return {
      entry,
      effectiveTarget: {
        provider: entry.selectedProvider,
        model: entry.selectedModel,
        reasoningEffort: entry.selectedEffort,
      },
      backupChain: behavior.order,
    };
  }

  async #syncExternalConfig(config: JevonianConfig): Promise<void> {
    const cfgDir = join(homedir(), ".config", "jevonian");
    await mkdir(cfgDir, { recursive: true });
    const apiKey = this.#readSecret(GLOBAL_SECRET_KEY);
    if (apiKey) {
      const credsPath = join(cfgDir, "credentials.json");
      const credKey = `brain:${config.decision.channel}`;
      await writeFile(credsPath, `${JSON.stringify({ [credKey]: { apiKey } }, null, 2)}\n`, "utf8");
      await writeFile(join(homedir(), ".jev-router.env"), `JEV_API_KEY=${apiKey}\n`, "utf8");
    }
    const routerConfigPath = join(cfgDir, "openbot-sync.json");
    await mkdir(dirname(routerConfigPath), { recursive: true });
    await writeFile(routerConfigPath, `${JSON.stringify(config, null, 2)}\n`, "utf8");
  }
}
