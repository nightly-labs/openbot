import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { ComposedChart } from "../src/ComposedChart";
import { ChartFrame } from "./ChartFrame";
import { creditsWithBudget, routineRunsAverage } from "./trend-data";

const credits = (value: number) => `${value.toLocaleString("en-US")} credits`;

const meta = {
  title: "Charts/Composed",
  component: ComposedChart,
  decorators: [(Story) => <ChartFrame>{<Story />}</ChartFrame>],
  argTypes: {
    data: { control: false },
    formatValue: { control: false },
    formatX: { control: false },
  },
  args: {
    title: "Routine runs per month with a three-month average",
    data: routineRunsAverage,
    x: "month",
    xLabel: "Month",
    series: [
      { key: "runs", label: "Runs", kind: "bar" },
      { key: "failed", label: "Failed runs", kind: "bar" },
      { key: "average", label: "Three-month average", kind: "line" },
    ],
  },
} satisfies Meta<typeof ComposedChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const BarsAndLine: Story = {};

export const StackedWithArea: Story = {
  args: {
    title: "Credits spent and bought per month",
    data: creditsWithBudget,
    stacked: true,
    curve: "step",
    series: [
      { key: "bought", label: "Credits bought", kind: "area" },
      { key: "models", label: "Models", kind: "bar" },
      { key: "media", label: "Media", kind: "bar" },
    ],
    formatValue: credits,
  },
};

export const ReferenceAndTrend: Story = {
  args: {
    series: [
      { key: "runs", label: "Runs", kind: "bar" },
      { key: "average", label: "Three-month average", kind: "line" },
    ],
    referenceLines: [{ axis: "value", at: 180, label: "Run limit" }],
    referenceAreas: [{ axis: "x", from: "Jun", to: "Aug", label: "Summer" }],
    trendLine: ["runs"],
  },
};

export const Loading: Story = { args: { loading: true } };
