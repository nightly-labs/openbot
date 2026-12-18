import {
  type AnalyticsModel,
  emptyAnalyticsTotals,
  type HostAnalytics,
  type MachineMetrics,
} from "@openbot/contracts/ipc";
import { UsageMachineMeter } from "@openbot/ui/features/usage/UsageMachineMeter";
import { onCleanup } from "solid-js";
import { fn } from "storybook/test";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { AgentUsagePanel } from "../src/features/usage/AgentUsagePanel";
import { forgetUsageReports } from "../src/features/usage/usage-report-cache";
import { PlatformProvider } from "../src/platform";
import { mockHostAnalytics } from "../src/preview/mock-agent-analytics";
import { createMockOpenBot } from "./mock-openbot";

type UsageStoryState =
  | "ready"
  | "empty"
  | "loading"
  | "error"
  | "unsupported"
  | "large"
  | "small"
  | "long"
  | "cache"
  | "savings"
  | "savingsOne"
  | "savingsMany";

type StoryAgent = Parameters<typeof mockHostAnalytics>[1][number];

const COST_FACTORS: Partial<Record<UsageStoryState, number>> = {
  large: 100_000,
  small: 0.0001,
  savings: 40,
  savingsOne: 40,
  savingsMany: 40,
};

const DEFAULT_AGENTS: StoryAgent[] = [
  { id: "chief", provider: "codex", model: "gpt-6-astra" },
  { id: "research", provider: "claude", model: "claude-sonnet-5" },
  { id: "sales-outbound", provider: "grok", model: "grok-4.6" },
];

const STORY_AGENTS: Partial<Record<UsageStoryState, StoryAgent[]>> = {
  savingsOne: [{ id: "research", provider: "claude", model: "claude-sonnet-5" }],
  savingsMany: [
    ...DEFAULT_AGENTS,
    { id: "designer", provider: "antigravity", model: "gemini-3.5-pro" },
    { id: "support", provider: "openrouter", model: "openrouter/auto" },
    { id: "ops", provider: "pi", model: "pi-default" },
    { id: "translator", provider: "deepseek", model: "deepseek-v4" },
  ],
};

function UsageStory(props: {
  state: UsageStoryState;
  narrow?: boolean;
  agentId?: string;
  machine?: "normal" | "high";
}) {
  forgetUsageReports("local");
  const previous = window.openbot;
  const mock = createMockOpenBot();
  window.openbot = mock.api;
  mock.api.agent.getHostAnalytics = async (input) => {
    if (props.state === "error") throw new Error("Host is offline.");
    if (props.state === "unsupported") return null;
    if (props.state === "loading") return new Promise<HostAnalytics>(() => {});
    const data = mockHostAnalytics(input, STORY_AGENTS[props.state] ?? DEFAULT_AGENTS);
    const factor = COST_FACTORS[props.state] ?? 1;
    data.totals.estimatedCostUsd = (data.totals.estimatedCostUsd ?? 0) * factor;
    data.daily = data.daily.map((day) => ({
      ...day,
      estimatedCostUsd: day.estimatedCostUsd === null ? null : day.estimatedCostUsd * factor,
    }));
    data.models = data.models.map((model) => ({
      ...model,
      model: props.state === "long" ? `${model.model}-long-context-experimental-model-name` : model.model,
      estimatedCostUsd: model.estimatedCostUsd === null ? null : model.estimatedCostUsd * factor,
    }));
    data.agents = data.agents.map((agent) => ({
      ...agent,
      estimatedCostUsd: agent.estimatedCostUsd === null ? null : agent.estimatedCostUsd * factor,
    }));
    data.providerDaily = data.providerDaily.map((cell) => ({
      ...cell,
      estimatedCostUsd: cell.estimatedCostUsd === null ? null : cell.estimatedCostUsd * factor,
    }));
    if (props.state === "cache") data.models = data.models.map(cacheMix);
    if (props.state === "empty")
      return { ...data, totals: emptyAnalyticsTotals(), models: [], daily: [], agents: [], providerDaily: [] };
    return data;
  };
  onCleanup(() => {
    forgetUsageReports("local");
    mock.dispose();
    if (window.openbot === mock.api) window.openbot = previous;
  });
  const machine = () => {
    const load = props.machine;
    return load && <UsageMachineMeter metrics={machineMetrics(load)} onOpenStorage={fn()} />;
  };
  return (
    <PlatformProvider>
      <main
        style={{
          width: props.narrow ? "390px" : "100%",
          height: "900px",
          overflow: "hidden",
          background: "var(--openbot-bg-canvas)",
        }}
      >
        <AgentUsagePanel
          hostName="Local host"
          serverId="local"
          agentId={props.agentId}
          onBack={fn()}
          machine={machine()}
        />
      </main>
    </PlatformProvider>
  );
}
function cacheMix<Row extends AnalyticsModel>(row: Row, index: number): Row {
  const input = (row.uncachedInput ?? 0) + (row.cachedInput ?? 0);
  if (index === 0)
    return { ...row, cachedInput: input * 0.9, uncachedInput: input * 0.05, cacheCreation: input * 0.05 };
  if (index === 1) return { ...row, cachedInput: input * 0.2, uncachedInput: input * 0.8, cacheCreation: 0 };
  return { ...row, cachedInput: null, incompleteRecords: 1 };
}
const GB = 1024 ** 3;

function machineMetrics(load: "normal" | "high"): MachineMetrics {
  return {
    diskUsedBytes: 31 * GB,
    diskFreeBytes: 45 * GB,
    diskTotalBytes: 76 * GB,
    memoryAvailableBytes: Math.round((load === "high" ? 0.3 : 2.5) * GB),
    memoryTotalBytes: Math.round(7.6 * GB),
    cpuPercent: load === "high" ? 94 : 37,
    cpuMillicores: 4000,
    checkedAt: "2026-11-04T12:00:00.000Z",
  };
}

const meta = {
  title: "Agents/Usage",
  component: UsageStory,
  args: { state: "ready" },
} satisfies Meta<typeof UsageStory>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Usage: Story = {};
export const Empty: Story = { args: { state: "empty" } };
export const Loading: Story = { args: { state: "loading" } };
export const ErrorState: Story = { args: { state: "error" } };
export const Unsupported: Story = { args: { state: "unsupported" } };

export const Savings: Story = { args: { state: "savings" } };
export const SavingsOneProvider: Story = { args: { state: "savingsOne" } };
export const SavingsManyProviders: Story = { args: { state: "savingsMany" } };

export const Narrow: Story = { args: { narrow: true } };
export const LargeNumbers: Story = { args: { state: "large" } };
export const SmallCosts: Story = { args: { state: "small" } };
export const CacheHitRates: Story = { args: { state: "cache" } };
export const LongModelNames: Story = { args: { state: "long", narrow: true } };

export const SingleAgent: Story = { args: { agentId: "chief" } };

export const Machine: Story = { args: { machine: "normal" } };
export const MachineHigh: Story = { args: { machine: "high" } };
export const MachineNarrow: Story = { args: { machine: "normal", narrow: true } };
