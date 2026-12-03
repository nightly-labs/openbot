import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { CandlestickChart } from "../src/CandlestickChart";
import { ChartFrame } from "./ChartFrame";
import { nearPrice, nearPriceMonth } from "./compact-data";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 3,
});

const meta = {
  title: "Charts/Candlestick",
  component: CandlestickChart,
  decorators: [(Story) => <ChartFrame>{<Story />}</ChartFrame>],
  argTypes: {
    data: { control: false },
    formatValue: { control: false },
    formatVolume: { control: false },
    formatX: { control: false },
  },
  args: {
    title: "NEAR price in the agent wallet, last 90 days",
    data: nearPrice,
    x: "day",
    xLabel: "Day",
    formatValue: (value: number) => usd.format(value),
  },
} satisfies Meta<typeof CandlestickChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Volume: Story = { args: { volume: "volume" } };

export const Legend: Story = { args: { legend: true, volume: "volume" } };

export const ThirtyDays: Story = {
  args: { title: "NEAR price in the agent wallet, last 30 days", data: nearPriceMonth },
};

export const NoValueAxis: Story = { args: { valueAxis: false, height: 220 } };

export const Loading: Story = { args: { loading: true } };
