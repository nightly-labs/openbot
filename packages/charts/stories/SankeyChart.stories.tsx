import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { SankeyChart } from "../src/SankeyChart";
import { ChartFrame } from "./ChartFrame";
import { channelFlow, tokenFlow } from "./flow-data";

const compactTokens = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

const meta = {
  title: "Charts/Sankey",
  component: SankeyChart,
  decorators: [(Story) => <ChartFrame>{<Story />}</ChartFrame>],
  argTypes: {
    data: { control: false },
    formatValue: { control: false },
    align: { control: "inline-radio", options: ["center", "justify", "left", "right"] },
  },
  args: {
    title: "Tokens from providers to agents to tools",
    data: tokenFlow,
    valueLabel: "Tokens",
    formatValue: (value: number) => compactTokens.format(value),
  },
} satisfies Meta<typeof SankeyChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Tokens: Story = {};

export const Channels: Story = {
  args: {
    title: "Channel messages by outcome",
    data: channelFlow,
    valueLabel: "Messages",
    height: 360,
  },
};

export const NoValueLabels: Story = {
  args: { valueLabels: false },
};

export const Loading: Story = {
  args: { loading: true },
};
