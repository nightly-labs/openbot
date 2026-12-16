import { TrendChart, type TrendChartProps } from "./TrendChart";

export type LineChartProps = TrendChartProps;

export function LineChart(props: LineChartProps) {
  return <TrendChart {...props} variant="line" />;
}
