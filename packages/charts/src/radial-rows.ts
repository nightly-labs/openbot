import { formatX, numericCell } from "./chart-format";
import { seriesColor } from "./chart-parts";
import type { ChartCell } from "./chart-types";

export type ChartColorMap = Readonly<Record<string, string>>;

export function cellLabel(cell: ChartCell): string {
  return cell === null || cell === undefined ? "" : formatX(cell);
}

export function cellAmount(cell: ChartCell): number {
  return Math.max(0, numericCell(cell) ?? 0);
}

export function entityColor(label: string, index: number, colors: ChartColorMap | undefined): string {
  return colors?.[label] ?? seriesColor({ key: label, label }, index);
}
