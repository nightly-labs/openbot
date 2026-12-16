import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { HeatmapChart } from "../src/HeatmapChart";
import { ChartFrame } from "./ChartFrame";
import { dailyRuns, recentRuns } from "./matrix-data";

const meta = {
  title: "Charts/Heatmap",
  component: HeatmapChart,
  decorators: [(Story) => <ChartFrame>{<Story />}</ChartFrame>],
  argTypes: {
    data: { control: false },
    formatValue: { control: false },
    legend: { control: "inline-radio", options: ["swatches", "gradient", "none"] },
    weekdays: { control: "inline-radio", options: ["alternate", "all", "none"] },
  },
  args: {
    title: "Agent runs per day",
    data: dailyRuns,
    x: "day",
    xLabel: "Day",
    value: "runs",
    valueLabel: "Runs",
  },
} satisfies Meta<typeof HeatmapChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const GradientLegend: Story = { args: { legend: "gradient" } };

export const MondayStart: Story = { args: { weekStart: 1, weekdays: "all" } };

export const CustomColor: Story = { args: { color: "var(--chart-3)" } };

export const LastQuarter: Story = {
  args: { title: "Agent runs in the last 13 weeks", data: recentRuns, weekdays: "all" },
};

export const FixedThresholds: Story = { args: { thresholds: [5, 10, 20] } };

export const Loading: Story = { args: { loading: true } };
