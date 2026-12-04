import type { ClientAgentModelOption } from "@openbot/contracts/ipc";
import type {
  JevonianEffectiveAgentSummary,
  JevonianNavigationRequest,
  JevonianStateSnapshot,
  JevonianTaskType,
} from "@openbot/contracts/jevonian";
import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import type { JevonianCalls } from "./JevonianPanel";
import "./jevonian.css";

export interface AgentModelRouterSummaryProps {
  api: JevonianCalls;
  agentId: string;
  agentName: string;
  modelOptions: readonly ClientAgentModelOption[];
  fallbackProvider: string;
  fallbackModel: string;
  fallbackEffort?: string | null;
  onOpenModelRouter?: ((trigger: HTMLButtonElement | null, request?: JevonianNavigationRequest) => void) | undefined;
}

const TASK_LABELS: readonly { id: JevonianTaskType; label: string }[] = [
  { id: "chat", label: "Chat" },
  { id: "utility", label: "Utility" },
  { id: "plan", label: "Plan" },
  { id: "execute", label: "Execute" },
  { id: "review", label: "Review" },
  { id: "debug", label: "Debug" },
];

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function strictDisplayMask(preview: string | null | undefined): string {
  if (!preview) return "********";
  if (preview.includes("********")) return preview;
  const trimmed = preview.trim();
  if (trimmed.length <= 8) return "********";
  return `${trimmed.slice(0, 4)}********${trimmed.slice(-4)}`;
}

export function AgentModelRouterSummary(props: AgentModelRouterSummaryProps) {
  const [snapshot, setSnapshot] = createSignal<JevonianStateSnapshot | null>(null);
  const [loading, setLoading] = createSignal(true);
  const [error, setError] = createSignal<string | null>(null);

  function modelDisplayLabel(provider: string, model: string): string {
    const found = props.modelOptions.find((opt) => opt.provider === provider && opt.id === model);
    if (found) return `${found.name} (${provider}/${model})`;
    return `${provider}/${model}`;
  }

  async function refresh() {
    try {
      const next = await props.api.getState();
      setSnapshot(next);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  createEffect(
    () => props.agentId,
    () => {
      setLoading(true);
      void refresh();
    },
  );

  const timer = setInterval(() => {
    void refresh();
  }, 15_000);
  onCleanup(() => clearInterval(timer));

  const effective = (): JevonianEffectiveAgentSummary | null => {
    const snap = snapshot();
    if (!snap) return null;
    return snap.effectiveAgents?.[props.agentId] ?? null;
  };

  function jumpTo(trigger: HTMLButtonElement, request: JevonianNavigationRequest) {
    props.onOpenModelRouter?.(trigger, {
      ...request,
      agentId: props.agentId,
      nonce: Date.now(),
    });
  }

  const rowStyle = {
    display: "flex",
    "justify-content": "space-between",
    "align-items": "flex-start",
    gap: "12px",
    padding: "7px 0",
    "border-bottom": "1px solid var(--border-subtle, rgba(128,128,128,0.16))",
    "font-size": "12.5px",
  } as const;

  const sectionCardStyle = {
    border: "1px solid var(--border-subtle, rgba(128,128,128,0.22))",
    "border-radius": "10px",
    padding: "12px 14px",
    background: "var(--surface-raised, rgba(128,128,128,0.04))",
    display: "flex",
    "flex-direction": "column",
    gap: "6px",
  } as const;

  const badgeStyle = (active: boolean) =>
    ({
      display: "inline-flex",
      "align-items": "center",
      padding: "2px 8px",
      "border-radius": "999px",
      "font-size": "11px",
      "font-weight": "600",
      background: active ? "rgba(34, 197, 94, 0.14)" : "rgba(148, 163, 184, 0.16)",
      color: active ? "var(--text-success, #16a34a)" : "var(--text-muted, #64748b)",
    }) as const;

  const linkBtnStyle = {
    display: "inline-flex",
    "align-items": "center",
    gap: "4px",
    padding: "4px 10px",
    "border-radius": "6px",
    border: "1px solid var(--border-subtle, rgba(128,128,128,0.28))",
    background: "transparent",
    color: "var(--text-primary, inherit)",
    "font-size": "11.5px",
    "font-weight": "500",
    cursor: "pointer",
  } as const;

  return (
    <div
      class="agent-model-router-readonly"
      data-testid="agent-model-router-readonly"
      style={{ display: "flex", "flex-direction": "column", gap: "10px", margin: "4px 0 12px 0" }}
    >
      <div
        style={{
          ...sectionCardStyle,
          background: "rgba(59, 130, 246, 0.06)",
          "border-color": "rgba(59, 130, 246, 0.28)",
        }}
      >
        <div style={{ display: "flex", "justify-content": "space-between", "align-items": "center", gap: "8px" }}>
          <div style={{ display: "flex", "flex-direction": "column", gap: "2px" }}>
            <strong style={{ "font-size": "13px" }}>Managed Centrally by Model Router (Read-Only)</strong>
            <span style={{ "font-size": "11.5px", opacity: 0.78 }}>
              Model, effort, schedule, fallbacks, ZCode Executor, plugins, and API keys are inherited from Model Router
              and cannot be edited inside Agent Settings.
            </span>
          </div>
          <Show when={props.onOpenModelRouter}>
            <button
              type="button"
              class="jevonian-btn jevonian-btn-primary"
              style={{ "white-space": "nowrap", "flex-shrink": "0" }}
              onClick={(e) => jumpTo(e.currentTarget, { tab: "schedule" })}
            >
              Manage in Model Router →
            </button>
          </Show>
        </div>
      </div>

      <Show when={loading() && !snapshot()}>
        <div style={sectionCardStyle}>
          <span style={{ "font-size": "12px", opacity: 0.75 }}>Loading inherited Model Router configuration…</span>
        </div>
      </Show>

      <Show when={error()}>
        {(msg) => (
          <div style={sectionCardStyle}>
            <span style={{ "font-size": "12px", color: "var(--text-danger, #dc2626)" }}>
              Could not load Model Router summary: {msg()}
            </span>
          </div>
        )}
      </Show>

      <Show when={effective()}>
        {(summary) => (
          <>
            {/* 1. Effective Model & Effort */}
            <div style={sectionCardStyle}>
              <div style={{ display: "flex", "justify-content": "space-between", "align-items": "center" }}>
                <strong style={{ "font-size": "12.5px" }}>Effective Model &amp; Effort</strong>
                <span style={badgeStyle(summary().routerEnabled)}>
                  {summary().routerEnabled ? "Router Active" : "Router Disabled"}
                </span>
              </div>
              <div style={rowStyle}>
                <span style={{ opacity: 0.75 }}>Active Model</span>
                <strong style={{ "text-align": "right" }}>
                  {modelDisplayLabel(summary().primaryTarget.provider, summary().primaryTarget.model)}
                </strong>
              </div>
              <div style={rowStyle}>
                <span style={{ opacity: 0.75 }}>Effort Level</span>
                <strong>{summary().primaryTarget.reasoningEffort || "default"}</strong>
              </div>
              <div style={rowStyle}>
                <span style={{ opacity: 0.75 }}>Speed Tier</span>
                <span>{summary().primaryTarget.speed || "standard"}</span>
              </div>
              <div style={{ ...rowStyle, "border-bottom": "none" }}>
                <span style={{ opacity: 0.75 }}>Inherited From</span>
                <span style={{ "text-align": "right" }}>{summary().primaryTarget.sourceLabel}</span>
              </div>
            </div>

            {/* 2. Time-Period Schedule */}
            <div style={sectionCardStyle}>
              <div style={{ display: "flex", "justify-content": "space-between", "align-items": "center", gap: "8px" }}>
                <strong style={{ "font-size": "12.5px" }}>
                  Time-Period Schedule ({summary().timezone})
                </strong>
                <Show when={props.onOpenModelRouter}>
                  <button
                    type="button"
                    style={linkBtnStyle}
                    onClick={(e) => jumpTo(e.currentTarget, { tab: "schedule" })}
                  >
                    Edit Schedule →
                  </button>
                </Show>
              </div>
              <div style={rowStyle}>
                <span style={{ opacity: 0.75 }}>Active Shift Right Now</span>
                <strong style={{ "text-align": "right" }}>
                  {summary().activeWindow
                    ? `${summary().activeWindow!.label} (${summary().activeWindow!.start}–${summary().activeWindow!.end})`
                    : "None active"}
                </strong>
              </div>
              <div style={rowStyle}>
                <span style={{ opacity: 0.75 }}>Routing Precedence</span>
                <span>
                  {summary().precedence === "schedule_first"
                    ? "Time schedule → Task / Workload"
                    : "Task / Workload → Time schedule"}
                </span>
              </div>
              <Show
                when={summary().applicableWindows.length > 0}
                fallback={
                  <div style={{ "font-size": "12px", opacity: 0.7, padding: "4px 0" }}>
                    No time-period windows configured for this agent.
                  </div>
                }
              >
                <div style={{ display: "flex", "flex-direction": "column", gap: "4px", "margin-top": "4px" }}>
                  <For each={summary().applicableWindows}>
                    {(win) => {
                      const isActive = () => summary().activeWindow?.id === win.id;
                      const isAgentTargeted = () =>
                        Array.isArray(win.targetAgentIds) && win.targetAgentIds.includes(props.agentId);
                      const daysText = () =>
                        Array.isArray(win.daysOfWeek) && win.daysOfWeek.length > 0
                          ? win.daysOfWeek.map((d) => DAY_NAMES[d] ?? String(d)).join(", ")
                          : "Every day";
                      return (
                        <div
                          style={{
                            padding: "6px 8px",
                            "border-radius": "6px",
                            background: isActive() ? "rgba(34, 197, 94, 0.1)" : "rgba(128, 128, 128, 0.06)",
                            border: isActive()
                              ? "1px solid rgba(34, 197, 94, 0.35)"
                              : "1px solid rgba(128, 128, 128, 0.14)",
                            "font-size": "11.5px",
                            display: "flex",
                            "flex-direction": "column",
                            gap: "2px",
                          }}
                        >
                          <div style={{ display: "flex", "justify-content": "space-between", gap: "6px" }}>
                            <strong>
                              {win.label} ({win.start}–{win.end})
                            </strong>
                            <span>
                              {isAgentTargeted() ? "Agent Shift" : "All Agents"}
                              {isActive() ? " · ACTIVE" : !win.enabled ? " · OFF" : ""}
                            </span>
                          </div>
                          <div style={{ opacity: 0.82 }}>
                            {win.provider}/{win.model} · Effort: {win.reasoningEffort || "default"}
                            {win.speed ? ` · Speed: ${win.speed}` : ""} · {daysText()}
                          </div>
                        </div>
                      );
                    }}
                  </For>
                </div>
              </Show>
            </div>

            {/* 3. Task Routing & Fallback Models */}
            <div style={sectionCardStyle}>
              <div style={{ display: "flex", "justify-content": "space-between", "align-items": "center", gap: "8px" }}>
                <strong style={{ "font-size": "12.5px" }}>Task Routing &amp; Fallback Models</strong>
                <Show when={props.onOpenModelRouter}>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <button
                      type="button"
                      style={linkBtnStyle}
                      onClick={(e) => jumpTo(e.currentTarget, { tab: "schedule" })}
                    >
                      Tasks →
                    </button>
                    <button
                      type="button"
                      style={linkBtnStyle}
                      onClick={(e) => jumpTo(e.currentTarget, { tab: "backup" })}
                    >
                      Backup →
                    </button>
                  </div>
                </Show>
              </div>
              <For each={TASK_LABELS}>
                {(task) => {
                  const rule = () => summary().effectiveTaskRoutes[task.id];
                  const fallbacks = () => rule()?.fallbackModels ?? [];
                  return (
                    <div style={rowStyle}>
                      <span style={{ opacity: 0.78 }}>{task.label}</span>
                      <div style={{ "text-align": "right", display: "flex", "flex-direction": "column", gap: "2px" }}>
                        <Show
                          when={rule()?.enabled}
                          fallback={<span style={{ opacity: 0.6 }}>Inherits schedule / default</span>}
                        >
                          <span>
                            <strong>
                              {rule()!.provider}/{rule()!.model}
                            </strong>{" "}
                            ({rule()!.reasoningEffort || "default"})
                            {rule()!.useZcodeExecutor ? " · [ZCode]" : ""}
                          </span>
                          <Show when={fallbacks().length > 0}>
                            <span style={{ "font-size": "11px", opacity: 0.75 }}>
                              Task fallback: {fallbacks().map((f) => `${f.provider}/${f.model}`).join(" → ")}
                            </span>
                          </Show>
                        </Show>
                      </div>
                    </div>
                  );
                }}
              </For>
              <div style={{ ...rowStyle, "border-bottom": "none", "padding-top": "8px" }}>
                <span style={{ opacity: 0.78 }}>Global Backup Failover</span>
                <div style={{ "text-align": "right", display: "flex", "flex-direction": "column", gap: "2px" }}>
                  <Show
                    when={summary().effectiveBackup.enabled && summary().effectiveBackup.order.length > 0}
                    fallback={<span style={{ opacity: 0.65 }}>Disabled / No backup chain</span>}
                  >
                    <strong>
                      {summary()
                        .effectiveBackup.order.map((b) => `${b.provider}/${b.model}`)
                        .join(" → ")}
                    </strong>
                    <span style={{ "font-size": "11px", opacity: 0.75 }}>
                      Triggers: {summary().effectiveBackup.triggerOn.join(", ")} · Cooldown:{" "}
                      {summary().effectiveBackup.cooldownSeconds}s
                    </span>
                  </Show>
                </div>
              </div>
            </div>

            {/* 4. ZCode Executor & Plugins */}
            <div style={sectionCardStyle}>
              <div style={{ display: "flex", "justify-content": "space-between", "align-items": "center", gap: "8px" }}>
                <strong style={{ "font-size": "12.5px" }}>ZCode Executor &amp; AGY CLI Plugins</strong>
                <Show when={props.onOpenModelRouter}>
                  <button
                    type="button"
                    style={linkBtnStyle}
                    onClick={(e) => jumpTo(e.currentTarget, { tab: "components" })}
                  >
                    Edit ZCode &amp; Plugins →
                  </button>
                </Show>
              </div>
              <div style={rowStyle}>
                <span style={{ opacity: 0.75 }}>ZCode Executor (Z.AI GLM)</span>
                <span style={badgeStyle(summary().zcode.enabled)}>
                  {summary().zcode.enabled ? `Enabled (${summary().zcode.preferredModel})` : "Disabled"}
                </span>
              </div>
              <div style={rowStyle}>
                <span style={{ opacity: 0.75 }}>Auto-Dispatch Heavy Execute to ZCode</span>
                <span>{summary().zcode.routeHeavyExecute ? "Enabled" : "Off"}</span>
              </div>
              <div style={rowStyle}>
                <span style={{ opacity: 0.75 }}>Z.AI API Key</span>
                <strong data-testid="masked-zai-key">
                  {summary().zcode.hasApiKey
                    ? `Configured (${strictDisplayMask(summary().zcode.apiKeyPreview)})`
                    : "Not configured"}
                </strong>
              </div>
              <div style={rowStyle}>
                <span style={{ opacity: 0.75 }}>Plugin · AGY-Fast</span>
                <span style={badgeStyle(summary().plugins.agyFastEnabled)}>
                  {summary().plugins.agyFastEnabled ? "Enabled" : "Disabled"}
                </span>
              </div>
              <div style={{ ...rowStyle, "border-bottom": "none" }}>
                <span style={{ opacity: 0.75 }}>Plugin · AGY Context-Mode</span>
                <span style={badgeStyle(summary().plugins.agyContextModeEnabled)}>
                  {summary().plugins.agyContextModeEnabled ? "Enabled" : "Disabled"}
                </span>
              </div>
            </div>

            {/* 5. Decision Brain, Optional JEV & Other Router Settings */}
            <div style={sectionCardStyle}>
              <div style={{ display: "flex", "justify-content": "space-between", "align-items": "center", gap: "8px" }}>
                <strong style={{ "font-size": "12.5px" }}>Decision Brain, JEV &amp; Router Options</strong>
                <Show when={props.onOpenModelRouter}>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <button
                      type="button"
                      style={linkBtnStyle}
                      onClick={(e) => jumpTo(e.currentTarget, { tab: "decision" })}
                    >
                      Brain &amp; Keys →
                    </button>
                    <button
                      type="button"
                      style={linkBtnStyle}
                      onClick={(e) => jumpTo(e.currentTarget, { tab: "logs" })}
                    >
                      Logs →
                    </button>
                  </div>
                </Show>
              </div>
              <div style={rowStyle}>
                <span style={{ opacity: 0.75 }}>Optional JEV Decision Engine</span>
                <span style={badgeStyle(summary().decision.jevEnabled)}>
                  {summary().decision.jevEnabled ? "Enabled (JEV SystemOne)" : "Disabled (Local Switchyard)"}
                </span>
              </div>
              <div style={rowStyle}>
                <span style={{ opacity: 0.75 }}>Decision Provider &amp; Model</span>
                <span>
                  {summary().decision.provider} · {summary().decision.model} ({summary().decision.channel})
                </span>
              </div>
              <div style={rowStyle}>
                <span style={{ opacity: 0.75 }}>JEV / Decision API Key</span>
                <strong data-testid="masked-jev-key">
                  {summary().decision.hasApiKey
                    ? `Configured (${strictDisplayMask(summary().decision.apiKeyPreview)})`
                    : "Not configured"}
                </strong>
              </div>
              <div style={rowStyle}>
                <span style={{ opacity: 0.75 }}>Switchyard Signals &amp; Escalation</span>
                <span>{summary().components.switchyardSignalsEnabled ? "Enabled" : "Disabled"}</span>
              </div>
              <div style={rowStyle}>
                <span style={{ opacity: 0.75 }}>Per-Project Activity Logs</span>
                <span>{summary().components.projectLogsEnabled ? "Enabled" : "Disabled"}</span>
              </div>
              <div style={{ ...rowStyle, "border-bottom": "none" }}>
                <span style={{ opacity: 0.75 }}>Agent Override Mode (in Model Router)</span>
                <span style={{ display: "inline-flex", "align-items": "center", gap: "8px" }}>
                  <strong>{summary().agentMode}</strong>
                  <Show when={props.onOpenModelRouter}>
                    <button
                      type="button"
                      style={linkBtnStyle}
                      onClick={(e) => jumpTo(e.currentTarget, { tab: "agents" })}
                    >
                      Agent Overrides →
                    </button>
                  </Show>
                </span>
              </div>
            </div>
          </>
        )}
      </Show>
    </div>
  );
}
