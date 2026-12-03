import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { RadialBarChart } from "../src/RadialBarChart";
import { ChartFrame } from "./ChartFrame";
import { runsByHour, runsByWeekday, tokensByAgentType } from "./radial-data";

const meta = {
  title: "Charts/Radial bar",
  component: RadialBarChart,
  decorators: [(Story) => <ChartFrame>{<Story />}</ChartFrame>],
  argTypes: {
    data: { control: false },
    formatValue: { control: false },
    formatX: { control: false },
    variant: { control: "inline-radio", options: ["bars", "rings"] },
  },
  args: {
    title: "Runs per hour of day",
    data: runsByHour,
    x: "hour",
    xLabel: "Hour",
    series: [
      { key: "succeeded", label: "Succeeded" },
      { key: "failed", label: "Failed" },
    ],
    centerLabel: "Runs",
  },
} satisfies Meta<typeof RadialBarChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const HourlyBars: Story = {};

export const WeekdayBars: Story = {
  args: {
    title: "Runs per weekday",
    data: runsByWeekday,
    x: "day",
    xLabel: "Day",
    series: [
      { key: "chats", label: "Chats" },
      { key: "routines", label: "Routines" },
      { key: "channels", label: "Channels" },
    ],
  },
};

export const Rings: Story = {
  args: {
    variant: "rings",
    title: "Tokens per agent this week",
    data: tokensByAgentType,
    x: "agent",
    xLabel: "Agent",
    series: [
      { key: "input", label: "Input" },
      { key: "output", label: "Output" },
      { key: "cached", label: "Cached" },
    ],
    centerLabel: "Tokens",
  },
};

export const RoundRings: Story = {
  args: { ...Rings.args, cornerRadius: "round", ringGap: 0.45 },
};

export const Loading: Story = { args: { loading: true } };
