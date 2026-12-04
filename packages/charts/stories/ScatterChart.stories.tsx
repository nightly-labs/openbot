import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { ScatterChart } from "../src/ScatterChart";
import { ChartFrame } from "./ChartFrame";
import { agentRuns, agentSeries, toolRetries } from "./matrix-data";

const seconds = (value: number) => `${value} s`;
const thousands = (value: number) => `${Math.round(value / 1000)}k`;

const meta = {
  title: "Charts/Scatter",
  component: ScatterChart,
  decorators: [(Story) => <ChartFrame>{<Story />}</ChartFrame>],
  argTypes: {
    data: { control: false },
    formatValue: { control: false },
    formatX: { control: false },
    formatSize: { control: false },
    inactive: { control: "inline-radio", options: ["opacity", "blur"] },
  },
  args: {
    title: "Run duration and tokens per agent",
    data: agentRuns,
    x: "duration",
    y: "tokens",
    group: "agent",
    label: "run",
    labelTitle: "Run",
    xLabel: "Duration",
    yLabel: "Tokens",
    series: agentSeries,
    formatX: seconds,
    formatValue: thousands,
  },
} satisfies Meta<typeof ScatterChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const SizedByCredits: Story = { args: { size: "credits", sizeLabel: "Credits" } };

export const BlurInactive: Story = { args: { inactive: "blur" } };

export const Jitter: Story = {
  args: {
    title: "Tool retries and run time",
    data: toolRetries,
    x: "retries",
    y: "minutes",
    xLabel: "Retries",
    yLabel: "Minutes",
    jitter: true,
    formatX: undefined,
    formatValue: undefined,
  },
};

export const SingleSeries: Story = {
  args: { series: [{ key: "coder", label: "Coder" }], legend: false },
};

export const Loading: Story = { args: { loading: true } };
