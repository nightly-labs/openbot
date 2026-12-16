import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { RadarChart } from "../src/RadarChart";
import { ChartFrame } from "./ChartFrame";
import { agentScores, scoreSeries, weeklyTokens } from "./matrix-data";

const meta = {
  title: "Charts/Radar",
  component: RadarChart,
  decorators: [(Story) => <ChartFrame>{<Story />}</ChartFrame>],
  argTypes: {
    data: { control: false },
    formatValue: { control: false },
    formatX: { control: false },
  },
  args: {
    title: "Agent scores",
    data: agentScores,
    x: "metric",
    xLabel: "Metric",
    series: scoreSeries,
  },
} satisfies Meta<typeof RadarChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const SingleSeries: Story = { args: { series: [{ key: "coder", label: "Coder" }] } };

export const NoPointsOrValueAxis: Story = { args: { points: false, valueAxis: false } };

export const CustomScale: Story = {
  args: {
    title: "Tokens per weekday",
    data: weeklyTokens,
    xLabel: "Day",
    series: [{ key: "tokens", label: "Tokens (thousands)" }],
    levels: 4,
  },
};

export const Loading: Story = { args: { loading: true } };
