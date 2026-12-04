import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { RingChart } from "../src/RingChart";
import { ChartFrame } from "./ChartFrame";
import { creditBudgets, routineCompletion } from "./radial-data";

const meta = {
  title: "Charts/Ring",
  component: RingChart,
  decorators: [(Story) => <ChartFrame>{<Story />}</ChartFrame>],
  argTypes: {
    data: { control: false },
    colors: { control: false },
    formatValue: { control: false },
  },
  args: {
    title: "Credits used against each agent budget",
    data: creditBudgets,
    label: "agent",
    value: "used",
    max: "budget",
    labelHeader: "Agent",
    valueLabel: "Credits used",
    maxLabel: "Budget",
    centerLabel: "Credits used",
  },
} satisfies Meta<typeof RingChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Budgets: Story = {};

export const SharedLimit: Story = {
  args: {
    title: "Routine runs this month",
    data: routineCompletion,
    label: "routine",
    value: "runs",
    max: undefined,
    maxValue: 30,
    labelHeader: "Routine",
    valueLabel: "Runs",
    maxLabel: "Days",
    centerLabel: "Runs",
  },
};

export const ThickRings: Story = { args: { strokeWidth: 20, ringGap: 4 } };

export const HalfTurn: Story = { args: { startAngle: -90, endAngle: 90 } };

export const WithoutLegend: Story = { args: { legend: false } };

export const Loading: Story = { args: { loading: true } };
