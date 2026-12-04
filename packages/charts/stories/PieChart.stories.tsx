import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { PieChart } from "../src/PieChart";
import { ChartFrame } from "./ChartFrame";
import { providerColors, tokensByAgent, tokensByProvider, toolCallsByTool } from "./radial-data";

const meta = {
  title: "Charts/Pie",
  component: PieChart,
  decorators: [(Story) => <ChartFrame>{<Story />}</ChartFrame>],
  argTypes: {
    data: { control: false },
    colors: { control: false },
    formatValue: { control: false },
    hoverEffect: { control: "inline-radio", options: ["translate", "grow", "none"] },
    centerValue: { control: "inline-radio", options: ["value", "percent"] },
  },
  args: {
    title: "Tokens per agent this week",
    data: tokensByAgent,
    label: "agent",
    value: "tokens",
    labelHeader: "Agent",
    valueLabel: "Tokens",
  },
} satisfies Meta<typeof PieChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Pie: Story = {};

export const Donut: Story = {
  args: { innerRadius: 0.62, centerLabel: "Tokens this week" },
};

export const DonutPercent: Story = {
  args: {
    title: "Tokens per provider this week",
    data: tokensByProvider,
    label: "provider",
    labelHeader: "Provider",
    colors: providerColors,
    innerRadius: 0.62,
    centerValue: "percent",
    hoverEffect: "grow",
  },
};

export const RoundedSegments: Story = {
  args: {
    title: "Tool calls this week",
    data: toolCallsByTool,
    label: "tool",
    value: "calls",
    labelHeader: "Tool",
    valueLabel: "Calls",
    innerRadius: 0.7,
    padAngle: 2,
    cornerRadius: 6,
    centerLabel: "Tool calls",
  },
};

export const WithoutLegend: Story = {
  args: { legend: false, innerRadius: 0.55, hoverEffect: "none" },
};

export const Loading: Story = { args: { loading: true } };
