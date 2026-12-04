import type { ClientAgentModelOption } from "@openbot/contracts/ipc";
import {
  type AgentJevonianConfig,
  type ClearJevonianLogsInput,
  type ClearJevonianLogsResult,
  JEVONIAN_DECISION_PRESETS,
  type JevonianBackupBehavior,
  type JevonianBrainChannel,
  type JevonianComponentToggles,
  type JevonianConfig,
  type JevonianDecisionProvider,
  type JevonianFallbackTrigger,
  type JevonianLogEntry,
  type JevonianLogsResponse,
  type JevonianNavigationRequest,
  type JevonianProjectSummary,
  type JevonianScheduleWindow,
  type JevonianStateSnapshot,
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
import {
  ArrowLeft,
  Button,
  Plus,
  RefreshCw,
  Switch,
  Trash2,
  toast,
  Waypoints,
} from "@openbot/ui";
import { createEffect, createSignal, For, Show } from "solid-js";
import { RouterBackupModelList, RouterModelPicker } from "./RouterModelPicker";
import "./jevonian.css";

export interface JevonianCalls {
  getState(): Promise<JevonianStateSnapshot>;
  updateConfig(input: UpdateJevonianConfigInput): Promise<JevonianStateSnapshot>;
  updateAgentConfig(input: UpdateAgentJevonianConfigInput): Promise<JevonianStateSnapshot>;
  getLogs(input: QueryJevonianLogsInput): Promise<JevonianLogsResponse>;
  clearLogs(input: ClearJevonianLogsInput): Promise<ClearJevonianLogsResult>;
  simulate(input: SimulateJevonianInput): Promise<SimulateJevonianResult>;
  testDecision(input: TestJevonianDecisionInput): Promise<TestJevonianDecisionResult>;
}

export interface JevonianAgentItem {
  id: string;
  name: string;
  provider?: string;
  model?: string;
  reasoningEffort?: string | null;
}

export interface JevonianPanelProps {
  api: JevonianCalls;
  modelOptions: readonly ClientAgentModelOption[];
  agents: readonly JevonianAgentItem[];
  agentId?: string | null;
  hostName?: string | undefined;
  navigationRequest?: JevonianNavigationRequest | undefined;
  onBack?: (() => void) | undefined;
}

type GlobalTab = "schedule" | "components" | "decision" | "backup" | "agents" | "projects" | "test" | "logs";

const TASK_TYPES: readonly { id: JevonianTaskType; label: string; hint: string }[] = [
  { id: "chat", label: "Chat tasks", hint: "Conversational Q&A, brainstorming, explanations" },
  { id: "utility", label: "Utility tasks", hint: "Formatting, translation, classification, summaries" },
  { id: "plan", label: "Plan tasks", hint: "Architecture, specs, multi-step planning" },
  { id: "execute", label: "Execute tasks", hint: "Coding, file edits, build & command execution" },
  { id: "review", label: "Review tasks", hint: "Code review, audit diff, security inspection" },
  { id: "debug", label: "Debug tasks", hint: "Root-cause investigation, stack traces, failing tests" },
];

const WORKLOAD_CATEGORIES: readonly { id: JevonianWorkloadCategory; label: string; hint: string }[] = [
  { id: "lightweight", label: "Lightweight tasks", hint: "Short / fast prompts below character cap" },
  { id: "heavy", label: "Heavy tasks", hint: "Complex coding, deep analysis, or long context" },
];

const FALLBACK_TRIGGERS: readonly { id: JevonianFallbackTrigger; label: string }[] = [
  { id: "rate_limit", label: "Rate limit" },
  { id: "error", label: "Provider error" },
  { id: "timeout", label: "Timeout" },
  { id: "quota_exhausted", label: "Quota exhausted" },
  { id: "low_confidence", label: "Low confidence" },
];

// EFFORT_OPTIONS moved into RouterModelPicker (RouterEffortPicker)

const DECISION_PROVIDERS: readonly JevonianDecisionProvider[] = ["jev", "openrouter", "maya", "other"];

const BRAIN_CHANNELS: readonly { id: JevonianBrainChannel; label: string }[] = [
  { id: "typesafe", label: "TypeSafe (JEV)" },
  { id: "openrouter", label: "OpenRouter" },
  { id: "maya", label: "Maya" },
  { id: "opencode-zen", label: "OpenCode Zen" },
  { id: "cloudflare", label: "Cloudflare" },
  { id: "openai-decisions", label: "OpenAI Decisions" },
  { id: "custom", label: "Custom Endpoint" },
  { id: "local-heuristic", label: "Local Heuristic" },
];

const WEEKDAYS: readonly { id: number; short: string }[] = [
  { id: 1, short: "Mon" },
  { id: 2, short: "Tue" },
  { id: 3, short: "Wed" },
  { id: 4, short: "Thu" },
  { id: 5, short: "Fri" },
  { id: 6, short: "Sat" },
  { id: 0, short: "Sun" },
];

function isoForClockInZone(hhmm: string, timezone: string): string | null {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const targetH = Number(m[1]);
  const targetM = Number(m[2]);
  const now = new Date();
  const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), targetH, targetM, 0));
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone || undefined,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(base);
    const curH = Number(parts.find((p) => p.type === "hour")?.value ?? targetH) % 24;
    const curM = Number(parts.find((p) => p.type === "minute")?.value ?? targetM);
    let diffMinutes = targetH * 60 + targetM - (curH * 60 + curM);
    if (diffMinutes > 720) diffMinutes -= 1440;
    if (diffMinutes < -720) diffMinutes += 1440;
    return new Date(base.getTime() + diffMinutes * 60_000).toISOString();
  } catch {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), targetH, targetM, 0).toISOString();
  }
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function emptyAgentConfig(agentId: string): AgentJevonianConfig {
  return {
    agentId,
    mode: "inherit",
    defaultTarget: null,
    decisionProviderOverride: "inherit",
    decisionChannelOverride: null,
    decisionModelOverride: null,
    decisionBaseUrlOverride: null,
    decisionProtocolOverride: null,
    hasDecisionApiKeyOverride: false,
    decisionApiKeyPreview: null,
    scheduleWindows: [],
    taskRoutes: {},
    workloadRoutes: {},
    backupBehaviorOverride: null,
  };
}

// ModelTargetSelector replaced by two-step Provider -> Searchable Model RouterModelPicker

export function JevonianPanel(props: JevonianPanelProps) {
  const isAgentScoped = () => Boolean(props.agentId);
  const [tab, setTab] = createSignal<GlobalTab>("schedule");
  const [loading, setLoading] = createSignal(true);
  const [saving, setSaving] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [snapshot, setSnapshot] = createSignal<JevonianStateSnapshot | null>(null);

  // Global config draft
  const [configDraft, setConfigDraft] = createSignal<JevonianConfig | null>(null);
  const [apiKeyInput, setApiKeyInput] = createSignal("");
  const [clearApiKey, setClearApiKey] = createSignal(false);
  const [zcodeKeyInput, setZcodeKeyInput] = createSignal("");
  const [clearZcodeKey, setClearZcodeKey] = createSignal(false);

  // Agent config draft
  const [selectedAgentId, setSelectedAgentId] = createSignal<string>(props.agentId ?? props.agents[0]?.id ?? "");
  const [agentDraft, setAgentDraft] = createSignal<AgentJevonianConfig | null>(null);
  const [agentKeyInput, setAgentKeyInput] = createSignal("");
  const [clearAgentKey, setClearAgentKey] = createSignal(false);
  const [agentSubTab, setAgentSubTab] = createSignal<"rules" | "logs">("rules");

  // Decision tester state
  const [decisionTestBusy, setDecisionTestBusy] = createSignal(false);
  const [decisionTestResult, setDecisionTestResult] = createSignal<TestJevonianDecisionResult | null>(null);

  // Prompt simulation state
  const [simPrompt, setSimPrompt] = createSignal("Refactor the authentication router and add unit tests.");
  const [simClock, setSimClock] = createSignal("");
  const [simFailPrimary, setSimFailPrimary] = createSignal(false);
  const [simBusy, setSimBusy] = createSignal(false);
  const [simResult, setSimResult] = createSignal<SimulateJevonianResult | null>(null);
  const [expandedWindowId, setExpandedWindowId] = createSignal<string | null>(null);
  const [scheduleAgentFilter, setScheduleAgentFilter] = createSignal<string>("");

  // Logs state
  const [logs, setLogs] = createSignal<JevonianLogEntry[]>([]);
  const [logsTotal, setLogsTotal] = createSignal(0);
  const [projects, setProjects] = createSignal<JevonianProjectSummary[]>([]);
  const [logsBusy, setLogsBusy] = createSignal(false);
  const [logAgentFilter, setLogAgentFilter] = createSignal<string>(props.agentId ?? "");
  const [logProjectFilter, setLogProjectFilter] = createSignal<string>("");
  const [logTaskFilter, setLogTaskFilter] = createSignal<string>("");
  const [logWorkloadFilter, setLogWorkloadFilter] = createSignal<string>("");
  const [logDecisionFilter, setLogDecisionFilter] = createSignal<string>("");

  function defaultTargetChoice(): { provider: string; model: string; reasoningEffort: string | null } {
    const preferred =
      props.modelOptions.find((m) => m.id === "opencode/big-pickle") ??
      props.modelOptions.find((m) => m.provider === "opencode") ??
      props.modelOptions[0];
    return preferred
      ? {
          provider: preferred.provider,
          model: preferred.id,
          reasoningEffort: preferred.defaultReasoningEffort ?? null,
        }
      : { provider: "opencode", model: "opencode/big-pickle", reasoningEffort: "medium" };
  }

  function hydrateAgentDraft(nextSnap: JevonianStateSnapshot, targetAgentId: string) {
    if (!targetAgentId) {
      setAgentDraft(null);
      return;
    }
    const existing = nextSnap.agentConfigs[targetAgentId];
    setAgentDraft(existing ? clone(existing) : emptyAgentConfig(targetAgentId));
    setAgentKeyInput("");
    setClearAgentKey(false);
  }

  createEffect(
    () => props.navigationRequest,
    (req) => {
      if (!req) return;
      if (req.tab) {
        setTab(req.tab === "tester" ? "test" : req.tab);
      }
      if (req.agentId) {
        setSelectedAgentId(req.agentId);
        const snap = snapshot();
        if (snap) hydrateAgentDraft(snap, req.agentId);
        if (req.tab === "logs" || req.tab === "projects") {
          setLogAgentFilter(req.agentId);
          void refreshLogs(req.agentId);
        }
      }
    },
  );

  async function refreshState() {
    setLoading(true);
    setError(null);
    try {
      const next = await props.api.getState();
      setSnapshot(next);
      setConfigDraft(clone(next.config));
      const targetAgent = props.agentId || selectedAgentId() || props.agents[0]?.id || "";
      if (targetAgent && targetAgent !== selectedAgentId()) setSelectedAgentId(targetAgent);
      hydrateAgentDraft(next, targetAgent);
      await refreshLogs(props.agentId ?? logAgentFilter());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  async function refreshLogs(overrideAgent?: string) {
    setLogsBusy(true);
    try {
      const targetAgent =
        props.agentId !== undefined && props.agentId !== null ? props.agentId : (overrideAgent ?? logAgentFilter());
      const res = await props.api.getLogs({
        agentId: targetAgent || null,
        projectName: logProjectFilter() || null,
        taskType: (logTaskFilter() || null) as JevonianTaskType | null,
        workloadCategory: (logWorkloadFilter() || null) as JevonianWorkloadCategory | null,
        decisionProvider: (logDecisionFilter() || null) as JevonianDecisionProvider | null,
        limit: 120,
      });
      setLogs(res.logs);
      setLogsTotal(res.total);
      if (res.projects) setProjects(res.projects);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLogsBusy(false);
    }
  }

  createEffect(
    () => props.agentId,
    (id) => {
      if (id) {
        setSelectedAgentId(id);
        setLogAgentFilter(id);
      }
      void refreshState();
    },
  );

  async function saveGlobalConfig() {
    const cfg = configDraft();
    if (!cfg) return;
    setSaving(true);
    setError(null);
    try {
      const next = await props.api.updateConfig({
        config: cfg,
        ...(apiKeyInput().trim() ? { decisionApiKey: apiKeyInput().trim() } : {}),
        ...(clearApiKey() ? { clearDecisionApiKey: true } : {}),
        ...(zcodeKeyInput().trim() ? { zcodeApiKey: zcodeKeyInput().trim() } : {}),
        ...(clearZcodeKey() ? { clearZcodeApiKey: true } : {}),
      });
      setSnapshot(next);
      setConfigDraft(clone(next.config));
      if (next.projects) setProjects(next.projects);
      setApiKeyInput("");
      setClearApiKey(false);
      setZcodeKeyInput("");
      setClearZcodeKey(false);
      toast.success("Model Router configuration saved.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  async function saveAgentConfig() {
    const draft = agentDraft();
    const targetId = props.agentId ?? selectedAgentId();
    if (!draft || !targetId) return;
    setSaving(true);
    setError(null);
    try {
      const next = await props.api.updateAgentConfig({
        agentId: targetId,
        config: { ...draft, agentId: targetId },
        ...(agentKeyInput().trim() ? { decisionApiKeyOverride: agentKeyInput().trim() } : {}),
        ...(clearAgentKey() ? { clearDecisionApiKeyOverride: true } : {}),
      });
      setSnapshot(next);
      hydrateAgentDraft(next, targetId);
      toast.success("Agent model routing settings saved.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  async function runDecisionTest() {
    const cfg = configDraft();
    if (!cfg) return;
    setDecisionTestBusy(true);
    setDecisionTestResult(null);
    try {
      const res = await props.api.testDecision({
        provider: cfg.decision.provider,
        channel: cfg.decision.channel,
        model: cfg.decision.model,
        baseUrl: cfg.decision.baseUrl,
        accountId: cfg.decision.accountId,
        protocol: cfg.decision.protocol,
        ...(apiKeyInput().trim() ? { apiKey: apiKeyInput().trim(), useStoredKey: false } : { useStoredKey: true }),
      });
      setDecisionTestResult(res);
    } catch (err) {
      setDecisionTestResult({
        ok: false,
        latencyMs: 0,
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setDecisionTestBusy(false);
    }
  }

  async function runSimulation() {
    const prompt = simPrompt().trim();
    if (!prompt) return;
    setSimBusy(true);
    try {
      const tz = configDraft()?.timezone || "Asia/Bangkok";
      const nowIso = simClock().trim() ? isoForClockInZone(simClock(), tz) : null;
      const res = await props.api.simulate({
        prompt,
        agentId: props.agentId || selectedAgentId() || null,
        ...(nowIso ? { nowIso } : {}),
        simulatePrimaryFailure: simFailPrimary(),
        recordLog: true,
      });
      setSimResult(res);
      await refreshLogs(props.agentId ?? logAgentFilter());
      toast.success(`Routed to ${res.effectiveTarget.provider}/${res.effectiveTarget.model}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      toast.error(msg);
    } finally {
      setSimBusy(false);
    }
  }

  async function handleClearLogs() {
    try {
      const res = await props.api.clearLogs({
        agentId: isAgentScoped() ? props.agentId! : logAgentFilter() || null,
      });
      toast.success(`Cleared ${res.deleted} Model Router log entries.`);
      await refreshLogs(props.agentId ?? logAgentFilter());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  function addWindowToList(
    windows: JevonianScheduleWindow[],
    label: string,
    start: string,
    end: string,
    targetAgentIds?: string[] | null,
  ): JevonianScheduleWindow[] {
    const target = defaultTargetChoice();
    return [
      ...windows,
      {
        id: `win-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label,
        start,
        end,
        enabled: true,
        provider: target.provider,
        model: target.model,
        reasoningEffort: target.reasoningEffort,
        ...(targetAgentIds && targetAgentIds.length > 0 ? { targetAgentIds } : {}),
      },
    ];
  }

  function renderBackupBehaviorEditor(
    behavior: JevonianBackupBehavior,
    onChange: (next: JevonianBackupBehavior) => void,
  ) {
    const toggleTrigger = (trigger: JevonianFallbackTrigger) => {
      const exists = behavior.triggerOn.includes(trigger);
      onChange({
        ...behavior,
        triggerOn: exists ? behavior.triggerOn.filter((t) => t !== trigger) : [...behavior.triggerOn, trigger],
      });
    };
    return (
      <div class="jevonian-card">
        <div class="jevonian-card-header">
          <div>
            <h3 class="jevonian-card-title">Fallback &amp; Backup Model Behavior</h3>
            <p class="jevonian-card-desc">
              Configure automatic failover triggers, cooldown, retry depth, and backup model priority order.
            </p>
          </div>
          <Switch
            size="sm"
            aria-label="Enable Model Router backup failover"
            checked={behavior.enabled}
            onChange={(enabled) => onChange({ ...behavior, enabled })}
          />
        </div>
        <div class="jevonian-grid">
          <div class="jevonian-field">
            <label>Max retries per turn</label>
            <input
              type="number"
              min="0"
              max="5"
              class="jevonian-input"
              value={behavior.maxRetries}
              onChange={(e) =>
                onChange({ ...behavior, maxRetries: Math.max(0, Math.min(5, Number(e.currentTarget.value) || 0)) })
              }
            />
          </div>
          <div class="jevonian-field">
            <label>Cooldown seconds after failure</label>
            <input
              type="number"
              min="5"
              max="3600"
              class="jevonian-input"
              value={behavior.cooldownSeconds}
              onChange={(e) =>
                onChange({ ...behavior, cooldownSeconds: Math.max(5, Number(e.currentTarget.value) || 60) })
              }
            />
          </div>
          <div class="jevonian-field">
            <label>Auto-return to primary</label>
            <div class="jevonian-inline" style={{ height: "32px" }}>
              <Switch
                size="sm"
                checked={behavior.autoReturnToPrimary}
                onChange={(autoReturnToPrimary) => onChange({ ...behavior, autoReturnToPrimary })}
              />
              <span class="jevonian-log-meta">Return to scheduled/primary model once cooldown expires</span>
            </div>
          </div>
          <div class="jevonian-field">
            <label>Prefer same workload tier first</label>
            <div class="jevonian-inline" style={{ height: "32px" }}>
              <Switch
                size="sm"
                checked={behavior.preferSameTierFirst}
                onChange={(preferSameTierFirst) => onChange({ ...behavior, preferSameTierFirst })}
              />
              <span class="jevonian-log-meta">Keep lightweight/heavy preference during failover</span>
            </div>
          </div>
        </div>
        <div class="jevonian-field">
          <label>Trigger failover on</label>
          <div class="jevonian-triggers">
            <For each={FALLBACK_TRIGGERS}>
              {(item) => (
                <label class="jevonian-check">
                  <input
                    type="checkbox"
                    checked={behavior.triggerOn.includes(item.id)}
                    onChange={() => toggleTrigger(item.id)}
                  />
                  <span>{item.label}</span>
                </label>
              )}
            </For>
          </div>
        </div>
        <RouterBackupModelList
          modelOptions={props.modelOptions}
          backups={behavior.order}
          onChange={(order) => onChange({ ...behavior, order })}
          title="Ordered Global Backup Chain (Step-by-Step Failover Priority)"
          emptyHint="No global backup models configured yet. Click “+ Add backup model” to pick a Provider and Model."
          maxItems={12}
        />
      </div>
    );
  }

  function renderLogsSection(scopedAgentId?: string | null) {
    return (
      <div class="jevonian-card">
        <div class="jevonian-card-header">
          <div>
            <h3 class="jevonian-card-title">
              {scopedAgentId ? "Agent Model Routing Logs" : "Model Routing & Decision Logs"} ({logsTotal()})
            </h3>
            <p class="jevonian-card-desc">
              {scopedAgentId
                ? "Model selections, time windows, task/workload classifications, decision confidence, and failovers for this agent."
                : "Filter routing logs across all agents by agent, task type, workload category, or decision provider."}
            </p>
          </div>
          <div class="jevonian-inline">
            <Button variant="outline" type="button" onClick={() => void refreshLogs(scopedAgentId ?? logAgentFilter())}>
              <RefreshCw size={14} /> Refresh
            </Button>
            <Button variant="destructive" type="button" onClick={() => void handleClearLogs()}>
              <Trash2 size={14} /> Clear logs
            </Button>
          </div>
        </div>
        <div class="jevonian-grid">
          <Show when={!scopedAgentId}>
            <div class="jevonian-field">
              <label>Agent</label>
              <select
                class="jevonian-select"
                value={logAgentFilter()}
                onChange={(e) => {
                  setLogAgentFilter(e.currentTarget.value);
                  void refreshLogs(e.currentTarget.value);
                }}
              >
                <option value="">All agents</option>
                <For each={props.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
              </select>
            </div>
          </Show>
          <Show when={!scopedAgentId && projects().length > 0}>
            <div class="jevonian-field">
              <label>Project</label>
              <select
                class="jevonian-select"
                value={logProjectFilter()}
                onChange={(e) => {
                  setLogProjectFilter(e.currentTarget.value);
                  void refreshLogs(scopedAgentId ?? logAgentFilter());
                }}
              >
                <option value="">All projects</option>
                <For each={projects()}>{(p) => <option value={p.projectName}>{p.projectName}</option>}</For>
              </select>
            </div>
          </Show>
          <div class="jevonian-field">
            <label>Task type</label>
            <select
              class="jevonian-select"
              value={logTaskFilter()}
              onChange={(e) => {
                setLogTaskFilter(e.currentTarget.value);
                void refreshLogs(scopedAgentId ?? logAgentFilter());
              }}
            >
              <option value="">All tasks</option>
              <For each={TASK_TYPES}>{(t) => <option value={t.id}>{t.label}</option>}</For>
            </select>
          </div>
          <div class="jevonian-field">
            <label>Workload category</label>
            <select
              class="jevonian-select"
              value={logWorkloadFilter()}
              onChange={(e) => {
                setLogWorkloadFilter(e.currentTarget.value);
                void refreshLogs(scopedAgentId ?? logAgentFilter());
              }}
            >
              <option value="">All workloads</option>
              <option value="lightweight">Lightweight</option>
              <option value="heavy">Heavy</option>
            </select>
          </div>
          <div class="jevonian-field">
            <label>Decision model provider</label>
            <select
              class="jevonian-select"
              value={logDecisionFilter()}
              onChange={(e) => {
                setLogDecisionFilter(e.currentTarget.value);
                void refreshLogs(scopedAgentId ?? logAgentFilter());
              }}
            >
              <option value="">All providers</option>
              <For each={DECISION_PROVIDERS}>
                {(p) => <option value={p}>{JEVONIAN_DECISION_PRESETS[p].label}</option>}
              </For>
            </select>
          </div>
        </div>
        <Show when={logsBusy()}>
          <p class="jevonian-log-meta">Loading logs...</p>
        </Show>
        <div class="jevonian-row-list">
          <Show
            when={logs().length > 0}
            fallback={
              <p class="jevonian-log-meta">
                No routing logs recorded yet. Send a prompt or run a simulation to see entries here.
              </p>
            }
          >
            <For each={logs()}>
              {(entry) => (
                <div class="jevonian-log-item">
                  <div class="jevonian-log-top">
                    <div class="jevonian-log-badges">
                      <strong>{entry.agentName}</strong>
                      <Show when={entry.projectName}>
                        {(pn) => <span class="jevonian-badge">Project: {pn()}</span>}
                      </Show>
                      <span class="jevonian-badge is-route">
                        {entry.selectedProvider}/{entry.selectedModel}
                        {entry.selectedEffort ? ` (${entry.selectedEffort})` : ""}
                      </span>
                      <Show when={entry.selectedSpeed}>
                        {(spd) => <span class="jevonian-badge">Speed: {spd()}</span>}
                      </Show>
                      <span class="jevonian-badge">{entry.taskType}</span>
                      <span
                        class={`jevonian-badge ${entry.workloadCategory === "heavy" ? "is-heavy" : "is-lightweight"}`}
                      >
                        {entry.workloadCategory}
                      </span>
                      <Show when={entry.jevUsed !== undefined}>
                        <span class="jevonian-badge">{entry.jevUsed ? "JEV" : "Local"}</span>
                      </Show>
                      <Show when={entry.zcodeUsed}>
                        <span class="jevonian-badge is-route">ZCode</span>
                      </Show>
                      <Show when={typeof entry.estimatedSavingsPct === "number" && entry.estimatedSavingsPct > 0}>
                        <span class="jevonian-badge is-ok">-{entry.estimatedSavingsPct}% est. cost</span>
                      </Show>
                      <Show when={entry.scheduleWindowLabel}>
                        {(label) => <span class="jevonian-badge">Window: {label()}</span>}
                      </Show>
                      <Show when={entry.fallbackUsed}>
                        <span class="jevonian-badge is-fallback">Fallback: {entry.backupModelTried ?? "yes"}</span>
                      </Show>
                    </div>
                    <span class="jevonian-log-meta">
                      {new Date(entry.createdAt).toLocaleString()} · {entry.status} · {entry.decisionMs}ms
                    </span>
                  </div>
                  <div style={{ "font-size": "12px" }}>{entry.promptPreview}</div>
                  <div class="jevonian-log-meta">
                    Decision: {entry.decisionProvider} ({entry.decisionChannel}/{entry.decisionModel}) via{" "}
                    {entry.decisionSource}
                    {entry.confidence !== null ? ` · confidence ${(entry.confidence * 100).toFixed(0)}%` : ""} ·{" "}
                    {entry.reason}
                  </div>
                  <Show when={entry.error}>{(errText) => <div class="jevonian-error-banner">{errText()}</div>}</Show>
                </div>
              )}
            </For>
          </Show>
        </div>
      </div>
    );
  }

  function resolveAgentLabel(agentId: string): string {
    return props.agents.find((a) => a.id === agentId)?.name ?? agentId;
  }

  function renderScheduleWindowsEditor(
    windows: JevonianScheduleWindow[],
    onUpdateWindows: (next: JevonianScheduleWindow[]) => void,
    emptyText: string,
    options?: { allowTargetAgents?: boolean; filterAgent?: string },
  ) {
    const updateWindowById = (windowId: string, updated: JevonianScheduleWindow) => {
      onUpdateWindows(windows.map((w) => (w.id === windowId ? updated : w)));
    };
    const removeWindowById = (windowId: string) => {
      onUpdateWindows(windows.filter((w) => w.id !== windowId));
    };
    const visibleWindows = () => {
      const f = options?.filterAgent ?? "";
      if (!f) return windows;
      if (f === "__global__") {
        return windows.filter((w) => !w.targetAgentIds || w.targetAgentIds.length === 0);
      }
      return windows.filter((w) => !w.targetAgentIds || w.targetAgentIds.length === 0 || w.targetAgentIds.includes(f));
    };
    return (
      <div class="jevonian-row-list">
        <Show when={visibleWindows().length > 0} fallback={<p class="jevonian-log-meta">{emptyText}</p>}>
          <For each={visibleWindows()}>
            {(win) => {
              const isExpanded = () => expandedWindowId() === win.id;
              const activeDays = () => win.daysOfWeek ?? [];
              const targetAgents = () => win.targetAgentIds ?? [];
              const toggleDay = (day: number) => {
                const current = activeDays();
                const nextDays = current.includes(day) ? current.filter((d) => d !== day) : [...current, day];
                updateWindowById(win.id, {
                  ...win,
                  daysOfWeek: nextDays.length > 0 && nextDays.length < 7 ? nextDays : null,
                });
              };
              const toggleTargetAgent = (agentId: string) => {
                const current = targetAgents();
                const nextTargets = current.includes(agentId)
                  ? current.filter((id) => id !== agentId)
                  : [...current, agentId];
                updateWindowById(win.id, {
                  ...win,
                  targetAgentIds: nextTargets.length > 0 ? nextTargets : null,
                });
              };
              const updateWindowTask = (task: JevonianTaskType, rule: JevonianTaskRule | null) => {
                updateWindowById(win.id, {
                  ...win,
                  taskOverrides: { ...(win.taskOverrides ?? {}), [task]: rule },
                });
              };
              const targetSelectValue = () => {
                const ids = targetAgents();
                if (ids.length === 0) return "";
                if (ids.length === 1) return ids[0]!;
                return "__multi__";
              };
              const enabledTaskCount = () =>
                Object.values(win.taskOverrides ?? {}).filter((r) => r?.enabled).length;
              return (
                <div class={`jevonian-window-card ${!win.enabled ? "is-disabled" : ""}`}>
                  {/* Step A: Shift Scope, Name & Hours */}
                  <div class="jevonian-window-top">
                    <div class="jevonian-window-identity">
                      <Switch
                        size="sm"
                        aria-label={`Enable shift ${win.label}`}
                        checked={win.enabled}
                        onChange={(enabled) => updateWindowById(win.id, { ...win, enabled })}
                      />
                      <Show when={options?.allowTargetAgents}>
                        <select
                          class="jevonian-select"
                          style={{ width: "225px" }}
                          aria-label="Target Agent"
                          value={targetSelectValue()}
                          onChange={(e) => {
                            const val = e.currentTarget.value;
                            if (val === "__multi__") return;
                            updateWindowById(win.id, {
                              ...win,
                              targetAgentIds: val ? [val] : null,
                            });
                          }}
                        >
                          <option value="">Scope: All Agents (Default)</option>
                          <For each={props.agents}>{(a) => <option value={a.id}>Agent: {a.name}</option>}</For>
                          <Show when={targetAgents().length > 1}>
                            <option value="__multi__">{targetAgents().length} agents selected</option>
                          </Show>
                        </select>
                      </Show>
                      <input
                        class="jevonian-input"
                        style={{ width: "175px" }}
                        value={win.label}
                        placeholder="Shift name (e.g. Morning Focus)"
                        onInput={(e) => updateWindowById(win.id, { ...win, label: e.currentTarget.value })}
                      />
                      <div class="jevonian-time-range" title="Scheduled time period (start – end)">
                        <input
                          type="time"
                          class="jevonian-time-input"
                          aria-label="Shift start time"
                          value={win.start}
                          onChange={(e) => updateWindowById(win.id, { ...win, start: e.currentTarget.value })}
                        />
                        <span style={{ opacity: 0.6 }}>–</span>
                        <input
                          type="time"
                          class="jevonian-time-input"
                          aria-label="Shift end time"
                          value={win.end}
                          onChange={(e) => updateWindowById(win.id, { ...win, end: e.currentTarget.value })}
                        />
                      </div>
                    </div>
                    <div class="jevonian-inline">
                      <Button
                        variant="outline"
                        type="button"
                        onClick={() => setExpandedWindowId(isExpanded() ? null : win.id)}
                      >
                        {isExpanded()
                          ? "Hide per-task & shift options"
                          : `Task & shift options${enabledTaskCount() > 0 ? ` (${enabledTaskCount()})` : ""}`}
                      </Button>
                      <Button
                        variant="ghost"
                        type="button"
                        onClick={() => removeWindowById(win.id)}
                        aria-label="Remove window"
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>

                  {/* Step B (Section 2): Shift Primary Provider -> Model & Effort */}
                  <div class="jevonian-window-model-box">
                    <div class="jevonian-substep-label">
                      <span>Primary Model &amp; Effort during "{win.label || `${win.start}-${win.end}`}"</span>
                      <span style={{ opacity: 0.65, "font-weight": 400 }}>
                        — Click to choose Provider first, then search &amp; select Model and Effort
                      </span>
                    </div>
                    <div class="jevonian-window-model-row">
                      <RouterModelPicker
                        modelOptions={props.modelOptions}
                        provider={win.provider}
                        model={win.model}
                        effort={win.reasoningEffort ?? null}
                        ariaLabel={`Shift model for ${win.label || win.start}`}
                        onChange={(provider, model, reasoningEffort) =>
                          updateWindowById(win.id, { ...win, provider, model, reasoningEffort })
                        }
                      />
                    </div>
                  </div>

                  <Show
                    when={
                      targetAgents().length > 0 ||
                      win.speed ||
                      win.decisionProviderOverride ||
                      (win.daysOfWeek && win.daysOfWeek.length > 0) ||
                      enabledTaskCount() > 0
                    }
                  >
                    <div class="jevonian-log-badges">
                      <Show when={targetAgents().length > 0}>
                        <span class="jevonian-badge is-route">
                          Agent{targetAgents().length > 1 ? "s" : ""}:{" "}
                          {targetAgents().map(resolveAgentLabel).join(", ")}
                        </span>
                      </Show>
                      <Show when={win.daysOfWeek && win.daysOfWeek.length > 0}>
                        <span class="jevonian-badge">
                          Days: {win.daysOfWeek!.map((d) => WEEKDAYS.find((w) => w.id === d)?.short).join(", ")}
                        </span>
                      </Show>
                      <Show when={win.speed}>{(spd) => <span class="jevonian-badge">Speed: {spd()}</span>}</Show>
                      <Show when={win.decisionProviderOverride}>
                        {(dp) => <span class="jevonian-badge">Brain: {dp()}</span>}
                      </Show>
                      <Show when={enabledTaskCount() > 0}>
                        <span class="jevonian-badge">{enabledTaskCount()} task override(s)</span>
                      </Show>
                    </div>
                  </Show>

                  {/* Step C (Section 1): Expanded Shift Days, Speed & Per-Task Overrides + Backup Models */}
                  <Show when={isExpanded()}>
                    <div class="jevonian-window-drawer">
                      <Show when={options?.allowTargetAgents && props.agents.length > 0}>
                        <div class="jevonian-field">
                          <label>
                            Step 1 · Target Agents for this shift (leave unchecked for All Agents default; agent shifts
                            take priority)
                          </label>
                          <div class="jevonian-triggers">
                            <For each={props.agents}>
                              {(agent) => (
                                <label class="jevonian-check">
                                  <input
                                    type="checkbox"
                                    checked={targetAgents().includes(agent.id)}
                                    onChange={() => toggleTargetAgent(agent.id)}
                                  />
                                  <span>{agent.name}</span>
                                </label>
                              )}
                            </For>
                          </div>
                        </div>
                      </Show>

                      <div class="jevonian-grid">
                        <div class="jevonian-field">
                          <label>Step 2 · Active days (leave unchecked for Every day)</label>
                          <div class="jevonian-triggers">
                            <For each={WEEKDAYS}>
                              {(day) => (
                                <label class="jevonian-check">
                                  <input
                                    type="checkbox"
                                    checked={activeDays().includes(day.id)}
                                    onChange={() => toggleDay(day.id)}
                                  />
                                  <span>{day.short}</span>
                                </label>
                              )}
                            </For>
                          </div>
                        </div>
                        <div class="jevonian-field">
                          <label>Speed / Fast mode during this shift</label>
                          <select
                            class="jevonian-select"
                            value={win.speed ?? ""}
                            onChange={(e) =>
                              updateWindowById(win.id, {
                                ...win,
                                speed: (e.currentTarget.value || null) as JevonianWindowSpeed | null,
                              })
                            }
                          >
                            <option value="">Keep agent default speed</option>
                            <option value="standard">Standard</option>
                            <option value="fast">Fast mode</option>
                            <option value="ultrafast">Ultrafast mode</option>
                          </select>
                        </div>
                        <div class="jevonian-field">
                          <label>Decision brain override during this shift</label>
                          <select
                            class="jevonian-select"
                            value={win.decisionProviderOverride ?? ""}
                            onChange={(e) =>
                              updateWindowById(win.id, {
                                ...win,
                                decisionProviderOverride: (e.currentTarget.value ||
                                  null) as JevonianDecisionProvider | null,
                              })
                            }
                          >
                            <option value="">Inherit global decision brain</option>
                            <For each={DECISION_PROVIDERS}>
                              {(p) => <option value={p}>{JEVONIAN_DECISION_PRESETS[p].label}</option>}
                            </For>
                          </select>
                        </div>
                      </div>

                      <div class="jevonian-field">
                        <label>
                          Step 3 · Per-task Model, Effort &amp; Backup Models inside "{win.label || `${win.start}-${win.end}`}"
                        </label>
                        <div class="jevonian-row-list">
                          <For each={TASK_TYPES}>
                            {(task) =>
                              renderTaskRuleRow(
                                task,
                                win.taskOverrides?.[task.id] ?? null,
                                (nextRule) => updateWindowTask(task.id, nextRule),
                                `Uses shift model (${win.provider}/${win.model})`,
                                { provider: win.provider, model: win.model, reasoningEffort: win.reasoningEffort ?? null },
                              )
                            }
                          </For>
                        </div>
                      </div>
                    </div>
                  </Show>
                </div>
              );
            }}
          </For>
        </Show>
      </div>
    );
  }

  function renderTaskRuleRow(
    task: { id: JevonianTaskType; label: string; hint: string },
    rule: JevonianTaskRule | null | undefined,
    onUpdateRule: (next: JevonianTaskRule | null) => void,
    fallbackHint: string,
    seedDefault?: { provider: string; model: string; reasoningEffort: string | null },
  ) {
    const fallbacks = () => rule?.fallbackModels ?? [];
    return (
      <div class={`jevonian-task-card ${rule?.enabled ? "is-enabled" : ""}`}>
        <div class="jevonian-task-header">
          <div class="jevonian-task-title-group">
            <Switch
              size="sm"
              aria-label={`Enable custom routing for ${task.label}`}
              checked={Boolean(rule?.enabled)}
              onChange={(enabled) => {
                if (!enabled) {
                  onUpdateRule(null);
                } else {
                  const target = seedDefault ?? defaultTargetChoice();
                  onUpdateRule({
                    enabled: true,
                    provider: rule?.provider ?? target.provider,
                    model: rule?.model ?? target.model,
                    reasoningEffort: rule?.reasoningEffort ?? target.reasoningEffort,
                    fallbackModels: rule?.fallbackModels ?? [],
                  });
                }
              }}
            />
            <div>
              <strong style={{ "font-size": "12.5px" }}>{task.label}</strong>
              <div class="jevonian-log-meta">{task.hint}</div>
            </div>
          </div>

          <Show when={rule} fallback={<span class="jevonian-log-meta">{fallbackHint}</span>}>
            {(activeRule) => (
              <div class="jevonian-task-controls">
                <RouterModelPicker
                  modelOptions={props.modelOptions}
                  provider={activeRule().provider}
                  model={activeRule().model}
                  effort={activeRule().reasoningEffort ?? null}
                  ariaLabel={`Primary model for ${task.label}`}
                  onChange={(provider, model, reasoningEffort) =>
                    onUpdateRule({ ...activeRule(), provider, model, reasoningEffort })
                  }
                />
                <label class="jevonian-check" title="Prefer ZCode Executor when enabled">
                  <input
                    type="checkbox"
                    checked={Boolean(activeRule().useZcodeExecutor)}
                    onChange={(e) => onUpdateRule({ ...activeRule(), useZcodeExecutor: e.currentTarget.checked })}
                  />
                  <span>Prefer ZCode</span>
                </label>
              </div>
            )}
          </Show>
        </div>

        <Show when={rule}>
          {(activeRule) => (
            <RouterBackupModelList
              modelOptions={props.modelOptions}
              primary={{ provider: activeRule().provider, model: activeRule().model }}
              backups={fallbacks()}
              title={`Backup Models for ${task.label}`}
              emptyHint={`No task-specific backups for ${task.label}. Falls back to global backup chain if primary fails.`}
              onChange={(nextBackups) => onUpdateRule({ ...activeRule(), fallbackModels: nextBackups })}
            />
          )}
        </Show>
      </div>
    );
  }

  function renderAgentEditor(targetAgentId: string, compactAgentMode: boolean) {
    const draft = agentDraft();
    if (!draft) return <p class="jevonian-log-meta">Select an agent to configure per-agent routing and logs.</p>;

    const updateTaskRule = (task: JevonianTaskType, rule: JevonianTaskRule | null) => {
      setAgentDraft({
        ...draft,
        taskRoutes: { ...draft.taskRoutes, [task]: rule },
      });
    };

    const updateWorkloadRule = (wl: JevonianWorkloadCategory, rule: JevonianWorkloadRule | null) => {
      setAgentDraft({
        ...draft,
        workloadRoutes: { ...draft.workloadRoutes, [wl]: rule },
      });
    };

    return (
      <div class="jevonian-row-list">
        <Show when={!compactAgentMode}>
          <div class="jevonian-card">
            <div class="jevonian-card-header">
              <div class="jevonian-field" style={{ flex: "1 1 240px" }}>
                <label>Editing Agent</label>
                <select
                  class="jevonian-select"
                  value={targetAgentId}
                  onChange={(e) => {
                    const id = e.currentTarget.value;
                    setSelectedAgentId(id);
                    const snap = snapshot();
                    if (snap) hydrateAgentDraft(snap, id);
                  }}
                >
                  <For each={props.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
                </select>
              </div>
              <Button variant="default" type="button" disabled={saving()} onClick={() => void saveAgentConfig()}>
                {saving() ? "Saving..." : "Save Agent Routing"}
              </Button>
            </div>
          </div>
        </Show>

        <Show when={compactAgentMode}>
          <div class="jevonian-inline" style={{ "justify-content": "space-between" }}>
            <div class="jevonian-tabs">
              <button
                type="button"
                class={`jevonian-tab ${agentSubTab() === "rules" ? "is-active" : ""}`}
                onClick={() => setAgentSubTab("rules")}
              >
                Routing &amp; Schedule
              </button>
              <button
                type="button"
                class={`jevonian-tab ${agentSubTab() === "logs" ? "is-active" : ""}`}
                onClick={() => {
                  setAgentSubTab("logs");
                  void refreshLogs(targetAgentId);
                }}
              >
                Agent Logs ({logsTotal()})
              </button>
            </div>
            <Show when={agentSubTab() === "rules"}>
              <Button variant="default" type="button" disabled={saving()} onClick={() => void saveAgentConfig()}>
                {saving() ? "Saving..." : "Save"}
              </Button>
            </Show>
          </div>
        </Show>

        <Show when={!compactAgentMode || agentSubTab() === "rules"}>
          <div class="jevonian-card">
            <div class="jevonian-grid">
              <div class="jevonian-field">
                <label>Agent routing mode</label>
                <select
                  class="jevonian-select"
                  value={draft.mode}
                  onChange={(e) =>
                    setAgentDraft({
                      ...draft,
                      mode: e.currentTarget.value as AgentJevonianConfig["mode"],
                    })
                  }
                >
                  <option value="inherit">Inherit centralized Model Router schedule &amp; rules</option>
                  <option value="custom">Custom per-agent overrides + centralized fallback</option>
                  <option value="disabled">Disabled for this agent</option>
                </select>
              </div>
              <div class="jevonian-field">
                <label>Agent decision provider override</label>
                <select
                  class="jevonian-select"
                  value={draft.decisionProviderOverride}
                  onChange={(e) => {
                    const provider = e.currentTarget.value as AgentJevonianConfig["decisionProviderOverride"];
                    if (provider === "inherit") {
                      setAgentDraft({ ...draft, decisionProviderOverride: "inherit" });
                    } else {
                      const preset = JEVONIAN_DECISION_PRESETS[provider];
                      setAgentDraft({
                        ...draft,
                        decisionProviderOverride: provider,
                        decisionChannelOverride: preset.defaultChannel,
                        decisionModelOverride: preset.defaultModel,
                        decisionBaseUrlOverride: preset.defaultBaseUrl,
                        decisionProtocolOverride: preset.defaultProtocol,
                      });
                    }
                  }}
                >
                  <option value="inherit">Inherit global decision model</option>
                  <For each={DECISION_PROVIDERS}>
                    {(p) => <option value={p}>{JEVONIAN_DECISION_PRESETS[p].label}</option>}
                  </For>
                </select>
              </div>
            </div>

            <Show when={draft.decisionProviderOverride !== "inherit"}>
              <div class="jevonian-grid">
                <div class="jevonian-field">
                  <label>Override Decision Model</label>
                  <input
                    class="jevonian-input"
                    value={draft.decisionModelOverride ?? ""}
                    onInput={(e) => setAgentDraft({ ...draft, decisionModelOverride: e.currentTarget.value })}
                  />
                </div>
                <div class="jevonian-field">
                  <label>Override Base URL</label>
                  <input
                    class="jevonian-input"
                    value={draft.decisionBaseUrlOverride ?? ""}
                    onInput={(e) => setAgentDraft({ ...draft, decisionBaseUrlOverride: e.currentTarget.value })}
                  />
                </div>
                <div class="jevonian-field">
                  <label>Decision Credentials</label>
                  <span style={{ "font-size": "12px", opacity: 0.78 }}>
                    Uses centralized API key configured in the Decision Model tab (masked).
                  </span>
                </div>
              </div>
            </Show>
          </div>

          <Show when={configDraft()}>
            {(centralCfg) => {
              const matchingCentral = () =>
                centralCfg().scheduleWindows.filter(
                  (w) => !w.targetAgentIds || w.targetAgentIds.length === 0 || w.targetAgentIds.includes(targetAgentId),
                );
              return (
                <div class="jevonian-card">
                  <div class="jevonian-card-header">
                    <div>
                      <h3 class="jevonian-card-title">Centralized Schedules Applying to This Agent</h3>
                      <p class="jevonian-card-desc">
                        Managed from Model Router &gt; Time-Period Model Scheduling. Agent-targeted shifts automatically
                        override All-Agents default shifts.
                      </p>
                    </div>
                  </div>
                  <div class="jevonian-row-list">
                    <Show
                      when={matchingCentral().length > 0}
                      fallback={<p class="jevonian-log-meta">No centralized schedule windows active for this agent.</p>}
                    >
                      <For each={matchingCentral()}>
                        {(win) => {
                          const isTargeted = () => Boolean(win.targetAgentIds?.includes(targetAgentId));
                          return (
                            <div class="jevonian-row">
                              <span class={`jevonian-badge ${isTargeted() ? "is-route" : ""}`}>
                                {isTargeted() ? "Agent-targeted" : "All Agents default"}
                              </span>
                              <strong style={{ "font-size": "12px" }}>
                                {win.label} ({win.start}-{win.end})
                              </strong>
                              <span class="jevonian-badge">
                                {win.provider}/{win.model}
                                {win.reasoningEffort ? ` (${win.reasoningEffort})` : ""}
                              </span>
                              <Show when={win.speed}>
                                {(spd) => <span class="jevonian-badge">Speed: {spd()}</span>}
                              </Show>
                              <Show when={!win.enabled}>
                                <span class="jevonian-badge">Paused</span>
                              </Show>
                            </div>
                          );
                        }}
                      </For>
                    </Show>
                  </div>
                </div>
              );
            }}
          </Show>

          <div class="jevonian-card">
            <div class="jevonian-card-header">
              <div>
                <h3 class="jevonian-card-title">Agent-Local Time-Period Overrides</h3>
                <p class="jevonian-card-desc">
                  Optional extra per-agent time ranges stored directly on this agent (evaluated before centralized rules
                  when mode is Custom).
                </p>
              </div>
              <Button
                variant="outline"
                type="button"
                onClick={() =>
                  setAgentDraft({
                    ...draft,
                    mode: draft.mode === "inherit" ? "custom" : draft.mode,
                    scheduleWindows: addWindowToList(draft.scheduleWindows, "Work Shift", "06:00", "12:00"),
                  })
                }
              >
                <Plus size={14} /> Add time range
              </Button>
            </div>
            {renderScheduleWindowsEditor(
              draft.scheduleWindows,
              (nextWindows) => setAgentDraft({ ...draft, scheduleWindows: nextWindows }),
              "No agent-specific time windows; global windows apply when mode is Inherit/Custom.",
            )}
          </div>

          <div class="jevonian-card">
            <h3 class="jevonian-card-title">Agent Task-Specific Model, Effort &amp; Fallbacks</h3>
            <p class="jevonian-card-desc">
              Configure each task&apos;s primary model, reasoning effort, ZCode execution option, and per-task fallback
              models.
            </p>
            <div class="jevonian-row-list">
              <For each={TASK_TYPES}>
                {(task) =>
                  renderTaskRuleRow(
                    task,
                    draft.taskRoutes[task.id],
                    (next) => updateTaskRule(task.id, next),
                    "Inherits global/default model",
                  )
                }
              </For>
            </div>
          </div>

          <div class="jevonian-card">
            <h3 class="jevonian-card-title">Agent Workload Categories</h3>
            <div class="jevonian-row-list">
              <For each={WORKLOAD_CATEGORIES}>
                {(wl) => {
                  const rule = () => draft.workloadRoutes[wl.id] ?? null;
                  return (
                    <div class="jevonian-row">
                      <Switch
                        size="sm"
                        checked={Boolean(rule()?.enabled)}
                        onChange={(enabled) => {
                          if (!enabled) {
                            updateWorkloadRule(wl.id, null);
                          } else {
                            const target = defaultTargetChoice();
                            updateWorkloadRule(wl.id, {
                              enabled: true,
                              provider: target.provider,
                              model: target.model,
                              reasoningEffort: target.reasoningEffort,
                              maxPromptChars: wl.id === "lightweight" ? 280 : null,
                            });
                          }
                        }}
                      />
                      <div style={{ width: "155px" }}>
                        <strong style={{ "font-size": "12px" }}>{wl.label}</strong>
                        <div class="jevonian-log-meta">{wl.hint}</div>
                      </div>
                      <Show
                        when={rule()}
                        fallback={<span class="jevonian-log-meta">Inherits global workload routing</span>}
                      >
                        {(activeRule) => (
                          <RouterModelPicker
                            modelOptions={props.modelOptions}
                            provider={activeRule().provider}
                            model={activeRule().model}
                            effort={activeRule().reasoningEffort ?? null}
                            ariaLabel={`Agent workload model for ${wl.label}`}
                            onChange={(provider, model, reasoningEffort) =>
                              updateWorkloadRule(wl.id, {
                                ...activeRule(),
                                provider,
                                model,
                                reasoningEffort,
                              })
                            }
                          />
                        )}
                      </Show>
                    </div>
                  );
                }}
              </For>
            </div>
          </div>

          <div class="jevonian-card">
            <div class="jevonian-card-header">
              <div>
                <h3 class="jevonian-card-title">Agent Backup Model Override</h3>
                <p class="jevonian-card-desc">Optionally override global failover behavior for this specific agent.</p>
              </div>
              <Switch
                size="sm"
                checked={draft.backupBehaviorOverride !== null}
                onChange={(custom) => {
                  const globalBackup = configDraft()?.backupBehavior;
                  setAgentDraft({
                    ...draft,
                    backupBehaviorOverride: custom && globalBackup ? clone(globalBackup) : null,
                  });
                }}
              />
            </div>
            <Show when={draft.backupBehaviorOverride}>
              {(overrideBehavior) =>
                renderBackupBehaviorEditor(overrideBehavior(), (nextBehavior) =>
                  setAgentDraft({ ...draft, backupBehaviorOverride: nextBehavior }),
                )
              }
            </Show>
          </div>

          <Show when={!compactAgentMode}>{renderLogsSection(targetAgentId)}</Show>
        </Show>

        <Show when={compactAgentMode && agentSubTab() === "logs"}>{renderLogsSection(targetAgentId)}</Show>
      </div>
    );
  }

  return (
    <div class={`jevonian-root ${isAgentScoped() ? "is-compact" : ""}`}>
      <Show when={!isAgentScoped()}>
        <div class="jevonian-header">
          <div class="jevonian-title-wrap">
            <Show when={props.onBack}>
              <Button variant="ghost" type="button" onClick={props.onBack} aria-label="Back">
                <ArrowLeft size={16} />
              </Button>
            </Show>
            <Waypoints size={20} />
            <div>
              <h2 class="jevonian-title">Model Router {props.hostName ? `· ${props.hostName}` : ""}</h2>
              <p class="jevonian-subtitle">
                Centralized &amp; per-agent time-period scheduling, workload/task routing, backup failover,
                multi-provider decision brain &amp; routing logs
              </p>
            </div>
          </div>
          <div class="jevonian-header-actions">
            <Show when={snapshot()}>
              {(snap) => (
                <>
                  <span class={`jevonian-pill ${snap().routerStatus.healthy ? "is-ok" : "is-warn"}`}>
                    Router: {snap().routerStatus.healthy ? "Connected" : "Local Fallback Active"}
                  </span>
                  <Show when={snap().activeScheduleWindow}>
                    {(win) => <span class="jevonian-pill is-ok">Active: {win().label}</span>}
                  </Show>
                </>
              )}
            </Show>
            <Show when={configDraft()}>
              {(cfg) => (
                <div class="jevonian-inline">
                  <Switch
                    size="sm"
                    aria-label="Enable Model Router"
                    checked={cfg().enabled}
                    onChange={(enabled) => setConfigDraft({ ...cfg(), enabled })}
                  />
                  <Button variant="default" type="button" disabled={saving()} onClick={() => void saveGlobalConfig()}>
                    {saving() ? "Saving..." : "Save Configuration"}
                  </Button>
                </div>
              )}
            </Show>
          </div>
        </div>

        <div class="jevonian-tabs">
          <button
            type="button"
            class={`jevonian-tab ${tab() === "schedule" ? "is-active" : ""}`}
            onClick={() => setTab("schedule")}
          >
            Schedule &amp; Task Routing
          </button>
          <button
            type="button"
            class={`jevonian-tab ${tab() === "components" ? "is-active" : ""}`}
            onClick={() => setTab("components")}
          >
            Components &amp; Toggles
          </button>
          <button
            type="button"
            class={`jevonian-tab ${tab() === "decision" ? "is-active" : ""}`}
            onClick={() => setTab("decision")}
          >
            Decision Model
          </button>
          <button
            type="button"
            class={`jevonian-tab ${tab() === "backup" ? "is-active" : ""}`}
            onClick={() => setTab("backup")}
          >
            Backup &amp; Failover
          </button>
          <button
            type="button"
            class={`jevonian-tab ${tab() === "agents" ? "is-active" : ""}`}
            onClick={() => setTab("agents")}
          >
            Per-Agent Config
          </button>
          <button
            type="button"
            class={`jevonian-tab ${tab() === "projects" ? "is-active" : ""}`}
            onClick={() => {
              setTab("projects");
              void refreshLogs();
            }}
          >
            Project Logs ({projects().length})
          </button>
          <button
            type="button"
            class={`jevonian-tab ${tab() === "test" ? "is-active" : ""}`}
            onClick={() => setTab("test")}
          >
            Prompt Tester
          </button>
          <button
            type="button"
            class={`jevonian-tab ${tab() === "logs" ? "is-active" : ""}`}
            onClick={() => {
              setTab("logs");
              void refreshLogs();
            }}
          >
            Logs ({logsTotal()})
          </button>
        </div>
      </Show>

      <Show when={error()}>{(errMsg) => <div class="jevonian-error-banner">{errMsg()}</div>}</Show>
      <Show when={loading()}>
        <p class="jevonian-log-meta">Loading Model Router configuration...</p>
      </Show>

      <Show when={!loading() && isAgentScoped()}>{renderAgentEditor(props.agentId!, true)}</Show>

      <Show when={!loading() && !isAgentScoped() && configDraft()}>
        {(cfg) => (
          <>
            <Show when={tab() === "schedule"}>
              {/* Guided Step-by-Step Resolution Pipeline */}
              <div class="jevonian-pipeline-banner">
                <div class="jevonian-pipeline-steps">
                  <span class="jevonian-pipeline-chip">
                    <span class="jevonian-pipeline-num">1</span>
                    {cfg().precedence === "schedule_first" ? "Time-Period Shift" : "Task-Type Rule"}
                  </span>
                  <span class="jevonian-pipeline-arrow">→</span>
                  <span class="jevonian-pipeline-chip">
                    <span class="jevonian-pipeline-num">2</span>
                    {cfg().precedence === "schedule_first" ? "Task & Shift Overrides" : "Workload Category"}
                  </span>
                  <span class="jevonian-pipeline-arrow">→</span>
                  <span class="jevonian-pipeline-chip">
                    <span class="jevonian-pipeline-num">3</span>
                    {cfg().precedence === "schedule_first" ? "Workload Category" : "Time-Period Shift"}
                  </span>
                  <span class="jevonian-pipeline-arrow">→</span>
                  <span class="jevonian-pipeline-chip">
                    <span class="jevonian-pipeline-num">4</span>
                    Task Backups → Global Backup
                  </span>
                </div>
                <span style={{ "font-size": "11.5px", color: "#cbd5e1" }}>
                  Configure each step below, then click <strong>Save Configuration</strong>.
                </span>
              </div>

              <div class="jevonian-card">
                <div class="jevonian-card-header">
                  <div>
                    <h3 class="jevonian-card-title">
                      <span class="jevonian-step-badge">Base Settings</span>
                      Clock Timezone, Routing Order &amp; Gateway
                    </h3>
                    <p class="jevonian-card-desc">
                      Choose your local schedule timezone and whether time shifts or task rules evaluate first.
                    </p>
                  </div>
                </div>
                <div class="jevonian-grid">
                  <div class="jevonian-field">
                    <label>Timezone</label>
                    <input
                      class="jevonian-input"
                      value={cfg().timezone}
                      onInput={(e) => setConfigDraft({ ...cfg(), timezone: e.currentTarget.value })}
                    />
                  </div>
                  <div class="jevonian-field">
                    <label>Routing precedence</label>
                    <select
                      class="jevonian-select"
                      value={cfg().precedence}
                      onChange={(e) =>
                        setConfigDraft({
                          ...cfg(),
                          precedence: e.currentTarget.value as JevonianConfig["precedence"],
                        })
                      }
                    >
                      <option value="schedule_first">Time schedule first, then task/workload</option>
                      <option value="task_first">Task &amp; workload first, then time schedule</option>
                    </select>
                  </div>
                  <div class="jevonian-field">
                    <label>Model Router Gateway URL</label>
                    <input
                      class="jevonian-input"
                      value={cfg().routerBaseUrl}
                      onInput={(e) => setConfigDraft({ ...cfg(), routerBaseUrl: e.currentTarget.value })}
                    />
                  </div>
                </div>
              </div>

              <div class="jevonian-card">
                <div class="jevonian-card-header">
                  <div>
                    <h3 class="jevonian-card-title">
                      <span class="jevonian-step-badge">Step 1</span>
                      Time-Period Model Scheduling
                    </h3>
                    <p class="jevonian-card-desc">
                      Assign All Agents or specific Agents to a Provider, Model, Effort, and optional per-task overrides
                      &amp; backups during scheduled hours.
                    </p>
                  </div>
                  <div class="jevonian-inline">
                    <select
                      class="jevonian-select"
                      style={{ width: "215px" }}
                      aria-label="Filter schedules by agent"
                      value={scheduleAgentFilter()}
                      onChange={(e) => setScheduleAgentFilter(e.currentTarget.value)}
                    >
                      <option value="">Show: All schedules</option>
                      <option value="__global__">Show: All-Agents defaults</option>
                      <For each={props.agents}>{(a) => <option value={a.id}>Show: {a.name}</option>}</For>
                    </select>
                    <Button
                      variant="outline"
                      type="button"
                      onClick={() => {
                        const filterVal = scheduleAgentFilter();
                        const targetAgentIds = filterVal && filterVal !== "__global__" ? [filterVal] : null;
                        const labelPrefix =
                          targetAgentIds && targetAgentIds[0]
                            ? `${resolveAgentLabel(targetAgentIds[0])} Shift`
                            : "06:00-12:00";
                        setConfigDraft({
                          ...cfg(),
                          scheduleWindows: addWindowToList(
                            cfg().scheduleWindows,
                            labelPrefix,
                            "06:00",
                            "12:00",
                            targetAgentIds,
                          ),
                        });
                      }}
                    >
                      <Plus size={14} /> Add window
                    </Button>
                  </div>
                </div>
                {renderScheduleWindowsEditor(
                  cfg().scheduleWindows,
                  (nextWindows) => setConfigDraft({ ...cfg(), scheduleWindows: nextWindows }),
                  "No time windows match the current filter.",
                  { allowTargetAgents: true, filterAgent: scheduleAgentFilter() },
                )}
              </div>

              <div class="jevonian-card">
                <div class="jevonian-card-header">
                  <div>
                    <h3 class="jevonian-card-title">
                      <span class="jevonian-step-badge">Step 2</span>
                      Task-Type Routing &amp; Per-Task Backup Models
                    </h3>
                    <p class="jevonian-card-desc">
                      Enable task-specific models, effort levels, ZCode option, and ordered backup models for each task
                      type.
                    </p>
                  </div>
                </div>
                <div class="jevonian-row-list">
                  <For each={TASK_TYPES}>
                    {(task) =>
                      renderTaskRuleRow(
                        task,
                        cfg().taskRoutes[task.id],
                        (next) =>
                          setConfigDraft({
                            ...cfg(),
                            taskRoutes: { ...cfg().taskRoutes, [task.id]: next },
                          }),
                        "Uses time schedule / agent default",
                      )
                    }
                  </For>
                </div>
              </div>

              <div class="jevonian-card">
                <div class="jevonian-card-header">
                  <div>
                    <h3 class="jevonian-card-title">
                      <span class="jevonian-step-badge">Step 3</span>
                      Workload Category Routing (Lightweight vs Heavy)
                    </h3>
                    <p class="jevonian-card-desc">
                      Optionally route prompts based on Lightweight vs Heavy complexity when no task-specific rule
                      overrides it.
                    </p>
                  </div>
                </div>
                <div class="jevonian-row-list">
                  <For each={WORKLOAD_CATEGORIES}>
                    {(wl) => {
                      const rule = () => cfg().workloadRoutes[wl.id];
                      return (
                        <div class={`jevonian-task-card ${rule()?.enabled ? "is-enabled" : ""}`}>
                          <div class="jevonian-task-header">
                            <div class="jevonian-task-title-group">
                              <Switch
                                size="sm"
                                checked={Boolean(rule()?.enabled)}
                                onChange={(enabled) => {
                                  const target = defaultTargetChoice();
                                  setConfigDraft({
                                    ...cfg(),
                                    workloadRoutes: {
                                      ...cfg().workloadRoutes,
                                      [wl.id]: enabled
                                        ? {
                                            enabled: true,
                                            provider: rule()?.provider ?? target.provider,
                                            model: rule()?.model ?? target.model,
                                            reasoningEffort: rule()?.reasoningEffort ?? target.reasoningEffort,
                                            maxPromptChars:
                                              wl.id === "lightweight" ? (rule()?.maxPromptChars ?? 280) : null,
                                          }
                                        : null,
                                    },
                                  });
                                }}
                              />
                              <div>
                                <strong style={{ "font-size": "12.5px" }}>{wl.label}</strong>
                                <div class="jevonian-log-meta">{wl.hint}</div>
                              </div>
                            </div>
                            <Show
                              when={rule()}
                              fallback={<span class="jevonian-log-meta">Uses schedule / task rule</span>}
                            >
                              {(activeRule) => (
                                <div class="jevonian-task-controls">
                                  <RouterModelPicker
                                    modelOptions={props.modelOptions}
                                    provider={activeRule().provider}
                                    model={activeRule().model}
                                    effort={activeRule().reasoningEffort ?? null}
                                    ariaLabel={`Workload model for ${wl.label}`}
                                    onChange={(provider, model, reasoningEffort) =>
                                      setConfigDraft({
                                        ...cfg(),
                                        workloadRoutes: {
                                          ...cfg().workloadRoutes,
                                          [wl.id]: { ...activeRule(), provider, model, reasoningEffort },
                                        },
                                      })
                                    }
                                  />
                                  <Show when={wl.id === "lightweight"}>
                                    <label class="jevonian-inline" style={{ "font-size": "11.5px" }}>
                                      <span style={{ opacity: 0.78 }}>Max chars:</span>
                                      <input
                                        type="number"
                                        class="jevonian-input"
                                        style={{ width: "90px" }}
                                        title="Max prompt characters for lightweight workload"
                                        value={activeRule().maxPromptChars ?? 280}
                                        onChange={(e) =>
                                          setConfigDraft({
                                            ...cfg(),
                                            workloadRoutes: {
                                              ...cfg().workloadRoutes,
                                              lightweight: {
                                                ...activeRule(),
                                                maxPromptChars: Number(e.currentTarget.value) || 280,
                                              },
                                            },
                                          })
                                        }
                                      />
                                    </label>
                                  </Show>
                                </div>
                              )}
                            </Show>
                          </div>
                        </div>
                      );
                    }}
                  </For>
                </div>
              </div>
            </Show>

            <Show when={tab() === "components"}>
              {(() => {
                const comps = (): JevonianComponentToggles =>
                  cfg().components ?? {
                    jevEnabled: true,
                    timeScheduleEnabled: true,
                    taskRoutingEnabled: true,
                    workloadRoutingEnabled: true,
                    perTaskFallbackEnabled: true,
                    globalFallbackEnabled: true,
                    switchyardSignalsEnabled: true,
                    zcodeExecutorEnabled: true,
                    projectLogsEnabled: true,
                    agyFastEnabled: true,
                    agyContextModeEnabled: true,
                  };
                const setComp = (key: keyof JevonianComponentToggles, value: boolean) =>
                  setConfigDraft({ ...cfg(), components: { ...comps(), [key]: value } });
                const TOGGLE_ITEMS: Array<{ key: keyof JevonianComponentToggles; title: string; desc: string }> = [
                  {
                    key: "jevEnabled",
                    title: "JEV Decision Engine (Optional)",
                    desc: "When ON, queries TypeSafe SystemOne / JEV for probabilistic classification. When OFF, uses local Switchyard heuristics with 0 external JEV calls.",
                  },
                  {
                    key: "zcodeExecutorEnabled",
                    title: "ZCode Executor (Z.AI GLM)",
                    desc: "Enable dispatching coding/heavy tasks or @zcode turns via ZCode Executor & Z.AI GLM Coding Plan. Syncs with AGY CLI plugin.",
                  },
                  {
                    key: "agyFastEnabled",
                    title: "AGY-Fast (Google Antigravity CLI Accelerator)",
                    desc: "Enable/disable batch_search, quick_outline, apply_edits, and SessionStart snapshots in ~/.gemini/config/config.json.",
                  },
                  {
                    key: "agyContextModeEnabled",
                    title: "AGY Context-Mode Plugin",
                    desc: "Enable/disable SQLite FTS5 BM25+Trigram context protection (ctx_search, ctx_execute) in ~/.gemini/config/config.json.",
                  },
                  {
                    key: "timeScheduleEnabled",
                    title: "Time-Period Model Scheduling",
                    desc: "Enable centralized & per-agent hour/weekday model schedules.",
                  },
                  {
                    key: "taskRoutingEnabled",
                    title: "Per-Task Model & Effort Switching",
                    desc: "Switch models and reasoning effort based on Chat, Utility, Plan, Execute, Review, or Debug intent.",
                  },
                  {
                    key: "perTaskFallbackEnabled",
                    title: "Per-Task Fallback Models",
                    desc: "Try task-specific ordered fallback models before global backup failover.",
                  },
                  {
                    key: "switchyardSignalsEnabled",
                    title: "Switchyard Signals & Effort Escalation",
                    desc: "Track consecutive tool failures (escalate after 3 failures) and session leases.",
                  },
                  {
                    key: "projectLogsEnabled",
                    title: "Per-Project Activity Logs",
                    desc: "Record project-grouped telemetry in SQLite and <project>/.openbot/model-router-logs.jsonl.",
                  },
                ];
                return (
                  <div class="jevonian-row-list">
                    <div class="jevonian-card">
                      <h3 class="jevonian-card-title">Modular Component Toggles (OpenBot + AGY CLI + ZCode + JEV)</h3>
                      <p class="jevonian-card-desc">
                        Enable or disable each subsystem independently. Click Save Configuration in the header to
                        persist and sync with AGY CLI.
                      </p>
                      <div class="jevonian-row-list">
                        <For each={TOGGLE_ITEMS}>
                          {(item) => (
                            <div class="jevonian-row" style={{ "justify-content": "space-between" }}>
                              <div>
                                <strong style={{ "font-size": "13px" }}>{item.title}</strong>
                                <div class="jevonian-log-meta">{item.desc}</div>
                              </div>
                              <Switch
                                size="sm"
                                aria-label={item.title}
                                checked={comps()[item.key]}
                                onChange={(val) => setComp(item.key, val)}
                              />
                            </div>
                          )}
                        </For>
                      </div>
                    </div>
                    <div class="jevonian-card">
                      <h3 class="jevonian-card-title">ZCode Executor &amp; Z.AI GLM Configuration</h3>
                      <p class="jevonian-card-desc">
                        Z.AI API Key Status:{" "}
                        <strong>
                          {cfg().zcodeConfig?.hasApiKey
                            ? `Configured (${cfg().zcodeConfig?.apiKeyPreview ?? "********"})`
                            : "Not configured"}
                        </strong>
                      </p>
                      <div class="jevonian-grid">
                        <div class="jevonian-field">
                          <label>Replace Z.AI API Key (stored key is masked and never exposed)</label>
                          <input
                            type="password"
                            autocomplete="new-password"
                            class="jevonian-input"
                            placeholder={
                              cfg().zcodeConfig?.hasApiKey
                                ? `Configured (${cfg().zcodeConfig?.apiKeyPreview ?? "********"}) — enter new key to replace`
                                : "Enter Z.AI API key"
                            }
                            value={zcodeKeyInput()}
                            onInput={(e) => {
                              setZcodeKeyInput(e.currentTarget.value);
                              setClearZcodeKey(false);
                            }}
                          />
                        </div>
                        <div class="jevonian-field">
                          <label>ZCode Strong Model</label>
                          <input
                            class="jevonian-input"
                            value={cfg().zcodeConfig?.preferredModel ?? "glm-4.7"}
                            onInput={(e) =>
                              setConfigDraft({
                                ...cfg(),
                                zcodeConfig: {
                                  hasApiKey: cfg().zcodeConfig?.hasApiKey ?? false,
                                  apiKeyPreview: cfg().zcodeConfig?.apiKeyPreview ?? null,
                                  preferredModel: e.currentTarget.value,
                                  fastModel: cfg().zcodeConfig?.fastModel ?? "glm-4.5-air",
                                  routeHeavyExecute: cfg().zcodeConfig?.routeHeavyExecute ?? false,
                                },
                              })
                            }
                          />
                        </div>
                        <div class="jevonian-field">
                          <label>Auto-dispatch Heavy Execute to ZCode</label>
                          <div class="jevonian-inline" style={{ height: "32px" }}>
                            <Switch
                              size="sm"
                              checked={Boolean(cfg().zcodeConfig?.routeHeavyExecute)}
                              onChange={(routeHeavyExecute) =>
                                setConfigDraft({
                                  ...cfg(),
                                  zcodeConfig: {
                                    hasApiKey: cfg().zcodeConfig?.hasApiKey ?? false,
                                    apiKeyPreview: cfg().zcodeConfig?.apiKeyPreview ?? null,
                                    preferredModel: cfg().zcodeConfig?.preferredModel ?? "glm-4.7",
                                    fastModel: cfg().zcodeConfig?.fastModel ?? "glm-4.5-air",
                                    routeHeavyExecute,
                                  },
                                })
                              }
                            />
                            <span class="jevonian-log-meta">Tag heavy coding turns for ZCode Executor</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </Show>

            <Show when={tab() === "decision"}>
              <div class="jevonian-card">
                <div class="jevonian-card-header">
                  <div>
                    <h3 class="jevonian-card-title">Decision Model Provider</h3>
                    <p class="jevonian-card-desc">
                      Select which decision model evaluates prompt complexity, task type, and routing choices.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    type="button"
                    disabled={decisionTestBusy()}
                    onClick={() => void runDecisionTest()}
                  >
                    {decisionTestBusy() ? "Testing..." : "Test Decision Model"}
                  </Button>
                </div>
                <div class="jevonian-provider-grid">
                  <For each={DECISION_PROVIDERS}>
                    {(providerId) => {
                      const preset = JEVONIAN_DECISION_PRESETS[providerId];
                      return (
                        <button
                          type="button"
                          class={`jevonian-provider-btn ${cfg().decision.provider === providerId ? "is-selected" : ""}`}
                          onClick={() =>
                            setConfigDraft({
                              ...cfg(),
                              decision: {
                                ...cfg().decision,
                                provider: providerId,
                                channel: preset.defaultChannel,
                                model: preset.defaultModel,
                                baseUrl: preset.defaultBaseUrl,
                                protocol: preset.defaultProtocol,
                              },
                            })
                          }
                        >
                          <strong>{preset.label}</strong>
                          <span>{preset.hint}</span>
                        </button>
                      );
                    }}
                  </For>
                </div>
                <div class="jevonian-grid">
                  <div class="jevonian-field">
                    <label>Brain channel</label>
                    <select
                      class="jevonian-select"
                      value={cfg().decision.channel}
                      onChange={(e) =>
                        setConfigDraft({
                          ...cfg(),
                          decision: {
                            ...cfg().decision,
                            channel: e.currentTarget.value as JevonianBrainChannel,
                          },
                        })
                      }
                    >
                      <For each={BRAIN_CHANNELS}>{(ch) => <option value={ch.id}>{ch.label}</option>}</For>
                    </select>
                  </div>
                  <div class="jevonian-field">
                    <label>Protocol</label>
                    <select
                      class="jevonian-select"
                      value={cfg().decision.protocol}
                      onChange={(e) =>
                        setConfigDraft({
                          ...cfg(),
                          decision: {
                            ...cfg().decision,
                            protocol: e.currentTarget.value as "systemone" | "openai-chat",
                          },
                        })
                      }
                    >
                      <option value="systemone">TypeSafe / SystemOne Decisions</option>
                      <option value="openai-chat">OpenAI-Compatible Chat Completions</option>
                    </select>
                  </div>
                  <div class="jevonian-field">
                    <label>Decision Model ID</label>
                    <input
                      class="jevonian-input"
                      value={cfg().decision.model}
                      onInput={(e) =>
                        setConfigDraft({ ...cfg(), decision: { ...cfg().decision, model: e.currentTarget.value } })
                      }
                    />
                  </div>
                  <div class="jevonian-field">
                    <label>Endpoint Base URL</label>
                    <input
                      class="jevonian-input"
                      value={cfg().decision.baseUrl}
                      onInput={(e) =>
                        setConfigDraft({ ...cfg(), decision: { ...cfg().decision, baseUrl: e.currentTarget.value } })
                      }
                    />
                  </div>
                  <div class="jevonian-field">
                    <label>
                      API Key{" "}
                      <strong>
                        {cfg().decision.hasApiKey
                          ? `(Configured: ${cfg().decision.apiKeyPreview ?? "********"})`
                          : "(Not configured)"}
                      </strong>
                    </label>
                    <input
                      type="password"
                      autocomplete="new-password"
                      class="jevonian-input"
                      placeholder={
                        cfg().decision.hasApiKey
                          ? `Configured (${cfg().decision.apiKeyPreview ?? "********"}) — enter new key only to replace`
                          : "Enter API key"
                      }
                      value={apiKeyInput()}
                      onInput={(e) => {
                        setApiKeyInput(e.currentTarget.value);
                        setClearApiKey(false);
                      }}
                    />
                  </div>
                  <div class="jevonian-field">
                    <label>Confidence threshold (0 - 1) &amp; timeout (ms)</label>
                    <div class="jevonian-inline">
                      <input
                        type="number"
                        step="0.05"
                        min="0"
                        max="1"
                        class="jevonian-input"
                        value={cfg().decision.minConfidence}
                        onChange={(e) =>
                          setConfigDraft({
                            ...cfg(),
                            decision: { ...cfg().decision, minConfidence: Number(e.currentTarget.value) || 0.55 },
                          })
                        }
                      />
                      <input
                        type="number"
                        step="250"
                        min="500"
                        max="15000"
                        class="jevonian-input"
                        value={cfg().decision.timeoutMs}
                        onChange={(e) =>
                          setConfigDraft({
                            ...cfg(),
                            decision: { ...cfg().decision, timeoutMs: Number(e.currentTarget.value) || 2500 },
                          })
                        }
                      />
                    </div>
                  </div>
                </div>
                <Show when={decisionTestResult()}>
                  {(res) => (
                    <div
                      class={`jevonian-pill ${res().ok ? "is-ok" : "is-warn"}`}
                      style={{ "border-radius": "8px", padding: "8px 12px" }}
                    >
                      {res().ok ? "PASS" : "FALLBACK / WARN"} ({res().latencyMs}ms): {res().message}
                    </div>
                  )}
                </Show>
              </div>
            </Show>

            <Show when={tab() === "backup"}>
              {renderBackupBehaviorEditor(cfg().backupBehavior, (backupBehavior) =>
                setConfigDraft({ ...cfg(), backupBehavior }),
              )}
            </Show>

            <Show when={tab() === "agents"}>{renderAgentEditor(selectedAgentId(), false)}</Show>

            <Show when={tab() === "projects"}>
              <div class="jevonian-row-list">
                <div class="jevonian-card">
                  <div class="jevonian-card-header">
                    <div>
                      <h3 class="jevonian-card-title">
                        Per-Project Activity &amp; Routing Telemetry ({projects().length})
                      </h3>
                      <p class="jevonian-card-desc">
                        Click a project card to filter the activity logs below, or inspect
                        &lt;project&gt;/.openbot/model-router-logs.jsonl directly on disk.
                      </p>
                    </div>
                    <Button variant="outline" type="button" onClick={() => void refreshLogs()}>
                      <RefreshCw size={14} /> Refresh
                    </Button>
                  </div>
                  <div class="jevonian-provider-grid">
                    <Show
                      when={projects().length > 0}
                      fallback={<p class="jevonian-log-meta">No project activity recorded yet.</p>}
                    >
                      <For each={projects()}>
                        {(proj) => (
                          <button
                            type="button"
                            class={`jevonian-provider-btn ${logProjectFilter() === proj.projectName ? "is-selected" : ""}`}
                            onClick={() => {
                              setLogProjectFilter(logProjectFilter() === proj.projectName ? "" : proj.projectName);
                              void refreshLogs();
                            }}
                          >
                            <strong>{proj.projectName}</strong>
                            <span>
                              {proj.totalTurns} turns ({proj.heavyTurns} heavy · {proj.fallbackCount} fallback ·{" "}
                              {proj.jevCalls} JEV · {proj.zcodeCalls} ZCode)
                            </span>
                            <span class="jevonian-log-meta">
                              Last: {proj.lastTaskType} -&gt; {proj.lastModel}
                            </span>
                          </button>
                        )}
                      </For>
                    </Show>
                  </div>
                </div>
                {renderLogsSection(null)}
              </div>
            </Show>

            <Show when={tab() === "test"}>
              <div class="jevonian-card">
                <h3 class="jevonian-card-title">Live Routing Simulator</h3>
                <p class="jevonian-card-desc">
                  Test how Model Router classifies a prompt (task type, workload, agent-targeted or default time window,
                  agent overrides, backup chain) and inspect the recorded log.
                </p>
                <div class="jevonian-grid">
                  <div class="jevonian-field">
                    <label>Agent</label>
                    <select
                      class="jevonian-select"
                      value={selectedAgentId()}
                      onChange={(e) => setSelectedAgentId(e.currentTarget.value)}
                    >
                      <For each={props.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
                    </select>
                  </div>
                  <div class="jevonian-field">
                    <label>Simulate at time (optional, {cfg().timezone})</label>
                    <div class="jevonian-inline">
                      <input
                        type="time"
                        class="jevonian-input"
                        style={{ width: "115px" }}
                        value={simClock()}
                        onChange={(e) => setSimClock(e.currentTarget.value)}
                      />
                      <Button variant="outline" type="button" onClick={() => setSimClock("")}>
                        Now
                      </Button>
                      <Button variant="outline" type="button" onClick={() => setSimClock("09:00")}>
                        09:00
                      </Button>
                      <Button variant="outline" type="button" onClick={() => setSimClock("14:00")}>
                        14:00
                      </Button>
                      <Button variant="outline" type="button" onClick={() => setSimClock("22:30")}>
                        22:30
                      </Button>
                    </div>
                  </div>
                  <div class="jevonian-field">
                    <label>Simulate primary failure (test backup chain)</label>
                    <div class="jevonian-inline" style={{ height: "32px" }}>
                      <Switch size="sm" checked={simFailPrimary()} onChange={setSimFailPrimary} />
                      <span class="jevonian-log-meta">Trigger failover to first backup model</span>
                    </div>
                  </div>
                </div>
                <div class="jevonian-field">
                  <label>Prompt to test</label>
                  <textarea
                    class="jevonian-textarea"
                    value={simPrompt()}
                    onInput={(e) => setSimPrompt(e.currentTarget.value)}
                  />
                </div>
                <div class="jevonian-inline">
                  <Button variant="default" type="button" disabled={simBusy()} onClick={() => void runSimulation()}>
                    {simBusy() ? "Routing..." : "Test Route Prompt"}
                  </Button>
                </div>
                <Show when={simResult()}>
                  {(res) => (
                    <div class="jevonian-log-item">
                      <div class="jevonian-log-badges">
                        <span class="jevonian-badge is-route">
                          Selected: {res().effectiveTarget.provider}/{res().effectiveTarget.model}
                          {res().effectiveTarget.reasoningEffort ? ` (${res().effectiveTarget.reasoningEffort})` : ""}
                        </span>
                        <span class="jevonian-badge">Task: {res().entry.taskType}</span>
                        <span
                          class={`jevonian-badge ${res().entry.workloadCategory === "heavy" ? "is-heavy" : "is-lightweight"}`}
                        >
                          Workload: {res().entry.workloadCategory}
                        </span>
                        <Show when={res().entry.scheduleWindowLabel}>
                          {(label) => <span class="jevonian-badge">Window: {label()}</span>}
                        </Show>
                        <Show when={res().entry.selectedSpeed}>
                          {(spd) => <span class="jevonian-badge">Speed: {spd()}</span>}
                        </Show>
                        <Show when={res().entry.fallbackUsed}>
                          <span class="jevonian-badge is-fallback">Backup used: {res().entry.backupModelTried}</span>
                        </Show>
                      </div>
                      <div class="jevonian-log-meta">{res().entry.reason}</div>
                    </div>
                  )}
                </Show>
              </div>
            </Show>

            <Show when={tab() === "logs"}>{renderLogsSection(null)}</Show>
          </>
        )}
      </Show>
    </div>
  );
}
