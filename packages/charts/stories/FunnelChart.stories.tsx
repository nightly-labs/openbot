import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { FunnelChart } from "../src/FunnelChart";
import { ChartFrame } from "./ChartFrame";
import { invitationFunnel, onboardingFunnel } from "./flow-data";

const meta = {
  title: "Charts/Funnel",
  component: FunnelChart,
  decorators: [(Story) => <ChartFrame>{<Story />}</ChartFrame>],
  argTypes: {
    data: { control: false },
    formatValue: { control: false },
    orientation: { control: "inline-radio", options: ["horizontal", "vertical"] },
    edges: { control: "inline-radio", options: ["curved", "straight"] },
    labelLayout: { control: "inline-radio", options: ["spread", "grouped"] },
    conversion: { control: "inline-radio", options: ["first", "previous"] },
  },
  args: {
    title: "New user onboarding",
    data: onboardingFunnel,
    valueLabel: "Users",
  },
} satisfies Meta<typeof FunnelChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Horizontal: Story = {};

export const Vertical: Story = {
  args: { orientation: "vertical", height: 460 },
};

export const StraightEdges: Story = {
  args: { edges: "straight" },
};

export const GroupedLabels: Story = {
  args: { labelLayout: "grouped" },
};

export const PreviousStep: Story = {
  args: {
    title: "Server invitations",
    data: invitationFunnel,
    valueLabel: "Members",
    conversion: "previous",
  },
};

export const Grid: Story = {
  args: { grid: true, layers: 1 },
};

export const Loading: Story = {
  args: { loading: true },
};
