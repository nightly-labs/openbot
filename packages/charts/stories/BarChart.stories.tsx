import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { BarChart } from "../src/BarChart";
import { ChartFrame } from "./ChartFrame";
import { createCyclingData, scaleRows } from "./live-data";
import { monthlyRuns, quarterlyMargin, toolCalls } from "./sample-data";
import { channelMessages, monthlyCredits, routineRuns } from "./trend-data";

const meta = {
  title: "Charts/Bar",
  component: BarChart,
  decorators: [(Story) => <ChartFrame>{<Story />}</ChartFrame>],
  argTypes: {
    data: { control: false },
    formatValue: { control: false },
    formatX: { control: false },
    orientation: { control: "inline-radio", options: ["vertical", "horizontal"] },
  },
  args: {
    title: "Runs per month",
    data: monthlyRuns,
    x: "month",
    xLabel: "Month",
    series: [
      { key: "routines", label: "Routines" },
      { key: "chats", label: "Chats" },
      { key: "channels", label: "Channels" },
    ],
  },
} satisfies Meta<typeof BarChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Grouped: Story = {};

export const Stacked: Story = { args: { stacked: true } };

export const SingleSeries: Story = {
  args: { series: [{ key: "chats", label: "Chats" }] },
};

export const Horizontal: Story = {
  args: {
    title: "Tool calls this week",
    data: toolCalls,
    x: "tool",
    xLabel: "Tool",
    orientation: "horizontal",
    series: [{ key: "calls", label: "Calls" }],
    height: 300,
  },
};

export const HorizontalStacked: Story = {
  args: { orientation: "horizontal", stacked: true, height: 420 },
};

export const NegativeValues: Story = {
  args: {
    title: "Operating margin per quarter",
    data: quarterlyMargin,
    x: "quarter",
    xLabel: "Quarter",
    series: [{ key: "margin", label: "Margin" }],
    formatValue: (value: number) => `${value}%`,
  },
};

export const ValueLabels: Story = {
  args: { series: [{ key: "chats", label: "Chats" }], valueLabels: true, valueAxis: false },
};

export const ValueLabelsStacked: Story = { args: { stacked: true, valueLabels: true } };

export const HorizontalValueLabels: Story = {
  args: {
    title: "Tool calls this week",
    data: toolCalls,
    x: "tool",
    xLabel: "Tool",
    orientation: "horizontal",
    series: [{ key: "calls", label: "Calls" }],
    valueLabels: true,
    valueAxis: false,
    height: 300,
  },
};

export const Loading: Story = { args: { loading: true } };

const runKeys = ["routines", "chats", "channels"];
const runVariants = [
  monthlyRuns,
  scaleRows(monthlyRuns, runKeys, (index) => 0.6 + ((index * 7) % 5) * 0.15),
  scaleRows(monthlyRuns, runKeys, (index) => 1.3 - index * 0.06),
];

export const LiveData: Story = {
  render: (args) => {
    const data = createCyclingData(runVariants, 2400);
    return <BarChart {...args} data={data()} valueLabels stacked />;
  },
};

export const Lollipop: Story = {
  args: { series: [{ key: "chats", label: "Chats" }], variant: "lollipop" },
};

export const LollipopGrouped: Story = { args: { variant: "lollipop" } };

export const LollipopHorizontal: Story = {
  args: {
    title: "Tool calls this week",
    data: toolCalls,
    x: "tool",
    xLabel: "Tool",
    orientation: "horizontal",
    series: [{ key: "calls", label: "Calls" }],
    variant: "lollipop",
    valueLabels: true,
    valueAxis: false,
    height: 300,
  },
};

export const BudgetLine: Story = {
  args: {
    title: "Credits spent per month",
    data: monthlyCredits,
    x: "month",
    xLabel: "Month",
    stacked: true,
    series: [
      { key: "models", label: "Models" },
      { key: "media", label: "Media" },
    ],
    referenceLines: [{ axis: "value", at: 5_500, label: "Monthly budget" }],
  },
};

export const ReferenceArea: Story = {
  args: {
    title: "Messages per channel this month",
    data: channelMessages,
    x: "channel",
    xLabel: "Channel",
    orientation: "horizontal",
    series: [{ key: "messages", label: "Messages" }],
    referenceAreas: [{ axis: "value", from: 800, to: 1_600, label: "Typical" }],
    referenceLines: [{ axis: "x", at: "#research", label: "New" }],
    height: 300,
  },
};

export const TrendLine: Story = {
  args: {
    title: "Routine runs per month",
    data: routineRuns,
    x: "month",
    xLabel: "Month",
    series: [{ key: "runs", label: "Runs" }],
    trendLine: true,
  },
};
