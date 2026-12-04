import { TrendChart, type TrendChartProps } from "./TrendChart";

export type AreaChartProps = TrendChartProps;

export function AreaChart(props: AreaChartProps) {
  return <TrendChart {...props} variant="area" />;
}
