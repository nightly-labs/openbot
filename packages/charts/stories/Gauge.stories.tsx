import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { Gauge } from "../src/Gauge";
import { ChartFrame } from "./ChartFrame";

const meta = {
  title: "Charts/Gauge",
  component: Gauge,
  decorators: [(Story) => <ChartFrame>{<Story />}</ChartFrame>],
  argTypes: {
    thresholds: { control: false },
    formatValue: { control: false },
    arcStyle: { control: "inline-radio", options: ["notches", "solid"] },
    thresholdDisplay: { control: "inline-radio", options: ["band", "fill", "both"] },
  },
  args: {
    title: "Credits used this month",
    label: "of 2,000 credits",
    value: 1_460,
    min: 0,
    max: 2_000,
    thresholds: [
      { value: 0, tone: "success", label: "Normal" },
      { value: 1_200, tone: "warning", label: "Warning" },
      { value: 1_700, tone: "danger", label: "Limit" },
    ],
  },
} satisfies Meta<typeof Gauge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const CreditsUsed: Story = {};

export const ThresholdFill: Story = { args: { thresholdDisplay: "fill", value: 1_820 } };

export const ContextWindow: Story = {
  args: {
    title: "Context window used",
    label: "of 200K tokens",
    value: 74_000,
    max: 200_000,
    thresholds: undefined,
    arcStyle: "solid",
  },
};

export const HalfCircle: Story = {
  args: { startAngle: -90, endAngle: 90, notches: 24, thresholdDisplay: "both" },
};

export const Loading: Story = { args: { loading: true } };
