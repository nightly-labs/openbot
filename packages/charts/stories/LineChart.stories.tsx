import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { LineChart } from "../src/LineChart";
import { ChartFrame } from "./ChartFrame";
import { createCyclingData, scaleRows } from "./live-data";
import { dailyUsage, monthlyRuns, paletteRows, paletteSeries, sparseLatency, weeklyRevenue } from "./sample-data";
import {
  agentTokens,
  dailyCredits,
  forecastFrom,
  launchWeek,
  migrationDay,
  monthlyNet,
  releaseMarkers,
  tokenForecast,
} from "./trend-data";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

const meta = {
  title: "Charts/Line",
  component: LineChart,
  decorators: [(Story) => <ChartFrame>{<Story />}</ChartFrame>],
  argTypes: {
    data: { control: false },
    formatValue: { control: false },
    formatX: { control: false },
  },
  args: {
    title: "Tokens per day by provider",
    data: dailyUsage,
    x: "day",
    xLabel: "Day",
    series: [
      { key: "claude", label: "Claude" },
      { key: "codex", label: "Codex" },
      { key: "gemini", label: "Gemini" },
    ],
  },
} satisfies Meta<typeof LineChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const MultipleSeries: Story = {};

export const SharpEdges: Story = { args: { fadeEdges: false } };

export const SingleSeries: Story = {
  args: {
    title: "Weekly revenue",
    data: weeklyRevenue,
    x: "week",
    xLabel: "Week",
    series: [{ key: "revenue", label: "Revenue" }],
    formatValue: (value: number) => usd.format(value),
  },
};

export const Categories: Story = {
  args: {
    title: "Runs per month",
    data: monthlyRuns,
    x: "month",
    xLabel: "Month",
    curve: "linear",
    series: [
      { key: "routines", label: "Routines" },
      { key: "chats", label: "Chats" },
      { key: "channels", label: "Channels" },
    ],
  },
};

export const Gaps: Story = {
  args: {
    title: "Response latency in milliseconds",
    data: sparseLatency,
    x: "hour",
    xLabel: "Hour",
    series: [
      { key: "p50", label: "Median" },
      { key: "p95", label: "95th percentile" },
    ],
    formatValue: (value: number) => `${value} ms`,
  },
};

export const Step: Story = {
  args: {
    title: "Runs per month",
    data: monthlyRuns,
    x: "month",
    curve: "step",
    series: [{ key: "routines", label: "Routines" }],
  },
};

export const Palette: Story = {
  args: {
    title: "All series colors",
    data: paletteRows,
    x: "step",
    xLabel: "Step",
    series: paletteSeries,
  },
};

export const EndMarker: Story = {
  args: {
    endMarker: "value",
    series: [
      { key: "claude", label: "Claude" },
      { key: "codex", label: "Codex" },
    ],
  },
};

export const ValueAxisHidden: Story = {
  args: {
    title: "Weekly revenue",
    data: weeklyRevenue,
    x: "week",
    xLabel: "Week",
    series: [{ key: "revenue", label: "Revenue" }],
    formatValue: (value: number) => usd.format(value),
    valueAxis: false,
    endMarker: "value",
  },
};

export const Brush: Story = { args: { brush: true } };

export const Loading: Story = { args: { loading: true } };

const revenueVariants = [
  weeklyRevenue,
  scaleRows(weeklyRevenue, ["revenue"], (index) => 0.8 + Math.sin(index / 3) * 0.2),
  scaleRows(weeklyRevenue, ["revenue"], (index) => 1.15 - index * 0.012),
];

export const LiveData: Story = {
  render: (args) => {
    const data = createCyclingData(revenueVariants, 2400);
    return (
      <LineChart
        {...args}
        title="Weekly revenue"
        data={data()}
        x="week"
        series={[{ key: "revenue", label: "Revenue" }]}
        formatValue={(value) => usd.format(value)}
        endMarker="value"
      />
    );
  },
};

export const Synced: Story = {
  render: (args) => (
    <div class="openbot-chart-story-stack">
      <LineChart {...args} syncId="usage" />
      <LineChart
        title="Claude tokens per day"
        data={dailyUsage}
        x="day"
        series={[{ key: "claude", label: "Claude" }]}
        syncId="usage"
        height={180}
      />
    </div>
  ),
};

const credits = (value: number) => `${value.toLocaleString("en-US")} credits`;

export const ReferenceLines: Story = {
  args: {
    title: "Credits spent per day",
    data: dailyCredits,
    x: "day",
    xLabel: "Day",
    series: [{ key: "credits", label: "Credits" }],
    formatValue: credits,
    referenceLines: [
      { axis: "value", at: 1_200, label: "Daily budget" },
      { axis: "x", at: migrationDay, label: "Provider switch" },
    ],
  },
};

export const ReferenceAreas: Story = {
  args: {
    title: "Credits spent per day",
    data: dailyCredits,
    x: "day",
    xLabel: "Day",
    series: [{ key: "credits", label: "Credits" }],
    formatValue: credits,
    referenceAreas: [
      { axis: "value", from: 700, to: 1_000, label: "Normal range" },
      { axis: "x", from: launchWeek.from, to: launchWeek.to, label: "Launch week" },
    ],
  },
};

export const TrendLine: Story = {
  args: {
    title: "Tokens per day by agent",
    data: agentTokens,
    x: "day",
    xLabel: "Day",
    series: [
      { key: "research", label: "Research agent" },
      { key: "support", label: "Support agent" },
    ],
    trendLine: true,
  },
};

export const Forecast: Story = {
  args: {
    title: "Tokens per day with forecast",
    data: tokenForecast,
    x: "day",
    xLabel: "Day",
    series: [{ key: "tokens", label: "Tokens" }],
    forecast: { from: forecastFrom },
  },
};

export const Markers: Story = {
  args: {
    title: "Tokens per day by agent",
    data: agentTokens,
    x: "day",
    xLabel: "Day",
    series: [
      { key: "research", label: "Research agent" },
      { key: "support", label: "Support agent" },
    ],
    markers: releaseMarkers,
  },
};

export const ProfitLoss: Story = {
  args: {
    title: "Net credits per month",
    data: monthlyNet,
    x: "month",
    xLabel: "Month",
    curve: "linear",
    series: [{ key: "net", label: "Net credits" }],
    formatValue: credits,
    profitLoss: true,
  },
};
