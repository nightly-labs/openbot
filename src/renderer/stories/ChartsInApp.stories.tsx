import { BarChart } from "@openbot/charts/bar-chart";
import { LineChart } from "@openbot/charts/line-chart";
import type { ChartRow } from "@openbot/charts/types";
import type { ConversationMessage, ConversationSnapshot } from "@openbot/contracts/ipc";
import type { JSX } from "@solidjs/web";
import { render } from "@solidjs/web";
import { onCleanup } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { App } from "../src/App";
import { LEFT_PANEL_COLLAPSED_STORAGE_KEY } from "../src/layout-constants";
import { OpenBotPlayground } from "../src/preview/OpenBotPlayground";
import { STORY_SNAPSHOTS } from "./fixtures";
import "./charts-in-app-story.css";

const RUNS_REPLY =
  "Runs went up by 41% in 12 weeks. Research did most of the new work, and Sales Outbound stayed flat.";
const TOKENS_REPLY = "Claude used the most tokens this month. Codex is second, and the other providers are small.";
const WEEK_MS = 7 * 86_400_000;
const FIRST_WEEK = Date.UTC(2026, 8, 7);

const tokens = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });

function weeklyValue(seed: number, index: number, base: number, trend: number): number {
  return Math.round(base + trend * index + Math.sin(index * 1.3 + seed) * base * 0.08);
}

const weeklyRuns: ChartRow[] = Array.from({ length: 12 }, (_, index) => ({
  week: new Date(FIRST_WEEK + index * WEEK_MS),
  chief: weeklyValue(1, index, 64, 3),
  research: weeklyValue(2, index, 38, 6),
  sales: weeklyValue(3, index, 30, 0.2),
}));

const providerTokens: ChartRow[] = [
  { provider: "Claude", tokens: 4_820_000 },
  { provider: "Codex", tokens: 3_140_000 },
  { provider: "Gemini", tokens: 960_000 },
  { provider: "Pi", tokens: 410_000 },
];

function message(id: string, author: "user" | "assistant", text: string, minute: number): ConversationMessage {
  return {
    id,
    author,
    source: author,
    text,
    createdAt: new Date(Date.UTC(2026, 10, 30, 9, minute)).toISOString(),
    status: "completed",
  };
}

function chartSnapshots(): Record<string, ConversationSnapshot> {
  const chief = STORY_SNAPSHOTS.chief;
  if (!chief) throw new Error("Story snapshots need the Chief agent.");
  return {
    ...STORY_SNAPSHOTS,
    chief: {
      ...chief,
      messages: [
        message("chart-question-runs", "user", "How much did our agents work over the last 12 weeks?", 10),
        message("chart-reply-runs", "assistant", RUNS_REPLY, 11),
        message("chart-question-tokens", "user", "Which providers used the most tokens this month?", 14),
        message("chart-reply-tokens", "assistant", TOKENS_REPLY, 15),
      ],
    },
  };
}

function runsChart(): JSX.Element {
  return (
    <LineChart
      title="Weekly runs by agent"
      data={weeklyRuns}
      x="week"
      xLabel="Week"
      height={220}
      endMarker="value"
      series={[
        { key: "chief", label: "Chief" },
        { key: "research", label: "Research" },
        { key: "sales", label: "Sales Outbound" },
      ]}
    />
  );
}

function tokensChart(): JSX.Element {
  return (
    <BarChart
      title="Tokens this month by provider"
      data={providerTokens}
      x="provider"
      xLabel="Provider"
      orientation="horizontal"
      height={180}
      valueLabels
      valueAxis={false}
      series={[{ key: "tokens", label: "Tokens" }]}
      formatValue={(value) => tokens.format(value)}
    />
  );
}

function replyContent(text: string): HTMLElement | undefined {
  const bubbles = document.querySelectorAll<HTMLElement>('.ui-bubble[data-author="assistant"] .ui-bubble-content');
  return [...bubbles].find((bubble) => bubble.textContent?.includes(text));
}

type MountedChart = Readonly<{ host: HTMLElement; dispose: () => void }>;

function mountChart(content: HTMLElement, chart: () => JSX.Element): MountedChart {
  const host = document.createElement("div");
  host.className = "charts-in-app-figure";
  host.style.setProperty("--chart-surface", getComputedStyle(content).backgroundColor);
  content.append(host);
  return { host, dispose: render(chart, host) };
}

function unmountChart(mounted: MountedChart): void {
  mounted.dispose();
  mounted.host.remove();
}

function useChartsInReplies(): void {
  const charts = new Map<string, () => JSX.Element>([
    [RUNS_REPLY, runsChart],
    [TOKENS_REPLY, tokensChart],
  ]);
  const mounted = new Map<string, MountedChart>();
  const mountReady = () => {
    for (const [text, chart] of charts) {
      const current = mounted.get(text);
      if (current?.host.isConnected) continue;
      if (current) unmountChart(current);
      mounted.delete(text);
      const content = replyContent(text);
      if (content) mounted.set(text, mountChart(content, chart));
    }
  };
  const observer = new MutationObserver(mountReady);
  observer.observe(document.body, { childList: true, subtree: true });
  mountReady();
  onCleanup(() => {
    observer.disconnect();
    for (const chart of mounted.values()) unmountChart(chart);
  });
}

function ChartsInAppPlayground() {
  const previous = window.localStorage.getItem(LEFT_PANEL_COLLAPSED_STORAGE_KEY);
  window.localStorage.setItem(LEFT_PANEL_COLLAPSED_STORAGE_KEY, "false");
  onCleanup(() => {
    if (previous === null) window.localStorage.removeItem(LEFT_PANEL_COLLAPSED_STORAGE_KEY);
    else window.localStorage.setItem(LEFT_PANEL_COLLAPSED_STORAGE_KEY, previous);
  });
  useChartsInReplies();
  return <OpenBotPlayground options={{ snapshots: chartSnapshots() }} />;
}

const meta = {
  title: "Charts/In the app",
  component: App,
  parameters: {
    layout: "fullscreen",
  },
} satisfies Meta<typeof App>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AgentReply: Story = {
  render: () => <ChartsInAppPlayground />,
};
