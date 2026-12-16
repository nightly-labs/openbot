import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { SunburstChart } from "../src/SunburstChart";
import { ChartFrame } from "./ChartFrame";
import { workspaceDisk } from "./flow-data";

const megabytes = new Intl.NumberFormat("en", { style: "unit", unit: "megabyte", maximumFractionDigits: 0 });

const meta = {
  title: "Charts/Sunburst",
  component: SunburstChart,
  decorators: [(Story) => <ChartFrame>{<Story />}</ChartFrame>],
  argTypes: {
    data: { control: false },
    formatValue: { control: false },
  },
  args: {
    title: "Workspace disk use by folder",
    data: workspaceDisk,
    valueLabel: "Size",
    formatValue: (value: number) => megabytes.format(value),
  },
} satisfies Meta<typeof SunburstChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WorkspaceDisk: Story = {};

export const NoLabels: Story = {
  args: { labels: false },
};

export const Compact: Story = {
  args: { size: 360, breadcrumb: false },
};

export const Loading: Story = {
  args: { loading: true },
};
