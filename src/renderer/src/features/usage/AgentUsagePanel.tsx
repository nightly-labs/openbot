import {
  type ClientAgentSummary,
  type HostAnalytics,
  type HostAnalyticsInput,
  WORKFLOWS_USAGE_ID,
} from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import {
  Button,
  ErrorReference,
  IconButton,
  RefreshCw,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@openbot/ui";
import { AgentUsageReport } from "@openbot/ui/features/usage/AgentUsageReport";
import { UsageSavingsBand } from "@openbot/ui/features/usage/UsageSavingsBand";
import {
  type UsageAgentLabel,
  type UsageMetric,
  type UsagePeriod,
  usageMetricLabels,
  usageMetrics,
  usagePeriodDays,
  usagePeriodLabels,
  usagePeriods,
} from "@openbot/ui/features/usage/usage-format";
import { type UsageSavingsProvider, usageSavings } from "@openbot/ui/features/usage/usage-savings";
import { PageHeader } from "@openbot/ui/features/window/PageHeader";
import { useText } from "@openbot/ui/text";
import { errorReference } from "@openbot/user-errors";
import type { JSX } from "@solidjs/web";
import { createEffect, createMemo, createStore, onSettled, Show, snapshot } from "solid-js";
import { desktopAnalytics } from "../../analytics";
import { createPageHeaderFrame } from "../window/page-header-frame";
import { createBackgroundRefresh } from "./background-refresh";
import {
  readUsagePlans,
  readUsageSavingsCollapsed,
  type UsagePlansByServer,
  writeUsagePlans,
  writeUsageSavingsCollapsed,
} from "./usage-plans-storage";
import { type UsagePort, usagePort } from "./usage-port";
import {
  cachedUsageReport,
  fetchUsageReport,
  prefetchUsageReport,
  type UsageReport,
  usageRange,
} from "./usage-report-cache";

interface AgentUsagePanelProps {
  agentId?: string | undefined;
  agentName?: string;
  serverId: string;
  hostName: string;
  onBack: () => void;
  port?: UsagePort;
  machine?: JSX.Element;
}
interface UsageState {
  range: HostAnalyticsInput;
  result: HostAnalytics | null;
  phase: "loading" | "ready" | "unsupported" | "error";
  errorReference: string | null;
  agents: ClientAgentSummary[];
  metric: UsageMetric;
  period: UsagePeriod;
  serverId: string;
  plans: UsagePlansByServer;
  savingsCollapsed: boolean;
}

function reportPhase(report: UsageReport | undefined): UsageState["phase"] {
  if (!report) return "loading";
  return report.result ? "ready" : "unsupported";
}

export function AgentUsagePanel(props: AgentUsagePanelProps) {
  const { t } = useText();
  const port = () => props.port ?? usagePort();
  const initialRange = usageRange(usagePeriodDays["30d"], props.agentId);
  const initialReport = cachedUsageReport(props.serverId, initialRange);
  const [state, setState] = createStore<UsageState>({
    range: initialRange,
    agents: initialReport?.agents ?? [],
    result: initialReport?.result ?? null,
    phase: reportPhase(initialReport),
    errorReference: null,
    metric: "cost",
    period: "30d",
    serverId: props.serverId,
    plans: readUsagePlans(),
    savingsCollapsed: readUsageSavingsCollapsed(),
  });
  let generation = 0;
  async function load(range = state.range, mode: "open" | "refresh" | "background" = "refresh"): Promise<void> {
    const request = ++generation;
    const serverId = props.serverId;
    const agentId = range.agentId;
    const current = () => request === generation && props.serverId === serverId && state.range.agentId === agentId;
    const show = ({ result, agents }: UsageReport) =>
      setState((draft) => {
        draft.agents = agents;
        draft.serverId = serverId;
        draft.result = result;
        draft.phase = result ? "ready" : "unsupported";
      });
    const background = mode === "background";
    const cached = mode === "open" ? cachedUsageReport(serverId, range) : undefined;
    if (cached) show(cached);
    else if (!background)
      setState((draft) => {
        draft.phase = "loading";
        if (draft.serverId !== serverId) draft.result = null;
      });
    try {
      const report = await fetchUsageReport(port(), serverId, range, mode !== "open");
      if (current()) show(report);
    } catch (error) {
      if ((background || cached) && state.result && state.phase !== "loading") return;
      if (current())
        setState((draft) => {
          draft.result = null;
          draft.phase = "error";
          draft.errorReference = errorReference(error);
        });
    }
  }
  createEffect(
    () => [props.agentId, props.serverId],
    () => {
      setState((draft) => {
        if (props.agentId === undefined) delete draft.range.agentId;
        else draft.range.agentId = props.agentId;
        draft.agents = [];
      });
    },
  );
  createEffect(
    () => [state.range.agentId, props.serverId, state.period] as const,
    ([agentId, , range]) => {
      desktopAnalytics.track("usage_viewed", {
        scope: agentId ? "agent" : "server",
        range,
        filtered: agentId !== props.agentId,
      });
    },
  );
  createEffect(
    () => [state.range.agentId, props.serverId, state.range.startDate, state.range.endDate],
    () => {
      void load(state.range, "open");
    },
  );
  onSettled(() => {
    const refresh = createBackgroundRefresh(() => load(state.range, "background"));
    const unsubscribe = port().agent.onScopedEvent(({ serverId, event }) => {
      if (
        serverId === props.serverId &&
        event.type === "turn-completed" &&
        (!state.range.agentId || event.agentId === state.range.agentId)
      )
        refresh.request();
    });
    const reconnect = port().servers.onEvent((servers) => {
      if (servers.some((server) => server.id === props.serverId && server.state === "online"))
        void load(state.range, "background");
    });
    return () => {
      generation++;
      refresh.dispose();
      unsubscribe();
      reconnect();
    };
  });
  const agentLabel = (id: string): UsageAgentLabel => {
    if (id === WORKFLOWS_USAGE_ID) return { name: t("usage.panel.workflows"), provider: "" };
    const agent = state.agents.find((candidate) => candidate.id === id);
    return {
      name: agent?.name ?? (id === props.agentId ? props.agentName : undefined) ?? id,
      provider: agent?.provider ?? "",
    };
  };
  const savings = createMemo(() =>
    state.result && !state.result.agentId && !state.range.agentId
      ? usageSavings(state.result, state.plans[props.serverId] ?? {})
      : null,
  );
  function prefetchPeriods() {
    const serverId = props.serverId;
    const agentId = state.range.agentId;
    for (const period of usagePeriods)
      if (period !== state.period) prefetchUsageReport(port(), serverId, usageRange(usagePeriodDays[period], agentId));
  }
  function choosePlan(provider: UsageSavingsProvider, planId: string) {
    const serverId = props.serverId;
    setState((draft) => {
      draft.plans[serverId] = { ...draft.plans[serverId], [provider]: planId };
    });
    writeUsagePlans(snapshot(state.plans));
  }
  function setSavingsCollapsed(collapsed: boolean) {
    setState((draft) => {
      draft.savingsCollapsed = collapsed;
    });
    writeUsageSavingsCollapsed(collapsed);
  }
  let reportBody: HTMLDivElement | undefined;
  const headerFrame = createPageHeaderFrame();
  return (
    <section class="agent-usage" aria-label={t("usage.panel.label")}>
      <PageHeader
        class="agent-usage-header"
        title={t("usage.panel.title")}
        hostName={props.hostName}
        onBack={props.onBack}
        frame={headerFrame()}
      >
        <div class="agent-usage-controls">
          {props.machine}
          <Select
            options={[
              "all",
              ...[
                ...new Set([
                  ...state.agents.map((agent) => agent.id),
                  ...(state.result?.agents.some((agent) => agent.agentId === WORKFLOWS_USAGE_ID)
                    ? [WORKFLOWS_USAGE_ID]
                    : []),
                  ...(state.range.agentId ? [state.range.agentId] : []),
                ]),
              ].map((id) => `agent:${id}`),
            ]}
            value={state.range.agentId ? `agent:${state.range.agentId}` : "all"}
            onChange={(value) => {
              if (value)
                setState((draft) => {
                  if (value === "all") delete draft.range.agentId;
                  else draft.range.agentId = value.slice(6);
                });
            }}
            itemComponent={(itemProps) => (
              <SelectItem item={itemProps.item}>
                {itemProps.item.rawValue === "all"
                  ? t("usage.panel.allAgents")
                  : agentLabel(itemProps.item.rawValue.slice(6)).name}
              </SelectItem>
            )}
          >
            <SelectTrigger aria-label={t("usage.panel.agents")} size="sm">
              <SelectValue<string>>
                {(selection) =>
                  selection.selectedOption() === "all"
                    ? t("usage.panel.allAgents")
                    : agentLabel(selection.selectedOption().slice(6)).name
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent />
          </Select>
          <UsageSelect
            label={t("usage.panel.metric")}
            options={usageMetrics}
            optionLabels={usageMetricLabels}
            value={state.metric}
            onChange={(value) => {
              setState((draft) => {
                draft.metric = value;
              });
            }}
          />
          <UsageSelect
            label={t("usage.panel.period")}
            options={usagePeriods}
            optionLabels={usagePeriodLabels}
            value={state.period}
            onOpen={prefetchPeriods}
            onChange={(value) => {
              setState((draft) => {
                draft.period = value;
                draft.range = usageRange(usagePeriodDays[value], draft.range.agentId);
              });
            }}
          />
          <IconButton
            variant="outline"
            label={t("usage.panel.refresh")}
            disabled={state.phase === "loading"}
            onClick={() => void load()}
          >
            <RefreshCw />
          </IconButton>
        </div>
      </PageHeader>
      <div ref={reportBody} class="agent-usage-body" aria-busy={state.phase === "loading" ? "true" : "false"}>
        <Show when={state.phase === "loading" && !state.result}>
          <div class="agent-usage-loading" role="status">
            <span>{t("usage.panel.loading")}</span>
            <div class="agent-usage-placeholder" />
          </div>
        </Show>
        <Show when={state.phase === "unsupported"}>
          <p class="agent-usage-notice" role="status">
            {t("usage.panel.unsupported")}
          </p>
        </Show>
        <Show when={state.phase === "error"}>
          <div class="agent-usage-notice">
            <p role="alert">
              {t("usage.panel.loadFailed")}
              <ErrorReference reference={state.errorReference} />
            </p>
            <Button variant="secondary" onClick={() => void load()}>
              {t("common.retry")}
            </Button>
          </div>
        </Show>
        <Show when={state.serverId === props.serverId && state.result}>
          {(result) => (
            <div
              class="agent-usage-report"
              data-stale={state.phase === "loading" ? "" : undefined}
              inert={state.phase === "loading"}
            >
              <Show when={savings()?.rows.length ? savings() : null}>
                {(current) => (
                  <UsageSavingsBand
                    savings={current()}
                    plans={state.plans[props.serverId] ?? {}}
                    onPlan={choosePlan}
                    collapsed={state.savingsCollapsed}
                    onCollapsedChange={setSavingsCollapsed}
                  />
                )}
              </Show>
              <AgentUsageReport
                result={result()}
                metric={state.metric}
                agentLabel={agentLabel}
                onReady={() => {
                  if (reportBody) reportBody.scrollTop = 0;
                }}
              />
            </div>
          )}
        </Show>
      </div>
    </section>
  );
}

function UsageSelect<Value extends string>(props: {
  label: string;
  options: readonly Value[];
  optionLabels: Record<Value, AppTextKey>;
  value: Value;
  onChange: (value: Value) => void;
  onOpen?: () => void;
}) {
  const { t } = useText();
  const optionLabel = (value: Value): AppTextKey => props.optionLabels[value];
  return (
    <Select<Value>
      options={[...props.options]}
      value={props.value}
      onOpenChange={(open) => {
        if (open) props.onOpen?.();
      }}
      onChange={(value) => {
        if (value) props.onChange(value);
      }}
      itemComponent={(itemProps) => (
        <SelectItem item={itemProps.item}>{t(optionLabel(itemProps.item.rawValue))}</SelectItem>
      )}
    >
      <SelectTrigger size="sm" aria-label={props.label}>
        <SelectValue<Value>>{(selection) => t(optionLabel(selection.selectedOption()))}</SelectValue>
      </SelectTrigger>
      <SelectContent />
    </Select>
  );
}
