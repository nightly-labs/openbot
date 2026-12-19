import { area, type CurveFactory, curveLinear, curveMonotoneX, curveStepAfter, line } from "d3-shape";
import { numericCell } from "./chart-format";
import { lerp } from "./chart-motion";
import type { ChartCurve, ChartRow } from "./chart-types";

export type SparklineKind = "point" | "band";

export type SparklinePadding = Readonly<{ top: number; right: number; bottom: number; left: number }>;

export type SparklinePoint = Readonly<{ x: number; y: number | null; value: number | null }>;

export type SparklineLayout = Readonly<{
  points: readonly SparklinePoint[];
  baselineY: number;
  band: number;
}>;

export type SparklineDomainOptions = Readonly<{
  min?: number | undefined;
  max?: number | undefined;
  includeZero: boolean;
}>;

const CURVES: Record<ChartCurve, CurveFactory> = {
  monotone: curveMonotoneX,
  linear: curveLinear,
  step: curveStepAfter,
};

export function sparklinePadding(padding: number): SparklinePadding {
  return { top: padding, right: padding, bottom: padding, left: padding };
}

export function sparklineValues(rows: readonly ChartRow[], key: string): (number | null)[] {
  return rows.map((row) => numericCell(row[key]));
}

export function sparklineDomain(
  values: readonly (number | null)[],
  options: SparklineDomainOptions,
): readonly [number, number] {
  const finite = values.filter((value): value is number => value !== null);
  let low = finite.length === 0 ? 0 : Math.min(...finite);
  let high = finite.length === 0 ? 0 : Math.max(...finite);
  if (options.includeZero) {
    low = Math.min(low, 0);
    high = Math.max(high, 0);
  }
  low = options.min ?? low;
  high = options.max ?? high;
  return low === high ? [low - 1, high + 1] : [low, high];
}

export function sparklineLayout(
  values: readonly (number | null)[],
  frame: Readonly<{
    width: number;
    height: number;
    padding: SparklinePadding;
    domain: readonly [number, number];
    kind: SparklineKind;
  }>,
): SparklineLayout {
  const { width, height, padding, kind } = frame;
  const [low, high] = frame.domain;
  const innerWidth = Math.max(0, width - padding.left - padding.right);
  const innerHeight = Math.max(0, height - padding.top - padding.bottom);
  const yOf = (value: number) => padding.top + innerHeight - ((value - low) / (high - low)) * innerHeight;
  const count = values.length;
  const band = kind === "band" && count > 0 ? innerWidth / count : 0;
  const step = count > 1 ? innerWidth / (count - 1) : 0;
  const points = values.map((value, index) => ({
    x:
      kind === "band"
        ? padding.left + band * (index + 0.5)
        : padding.left + (count > 1 ? step * index : innerWidth / 2),
    y: value === null ? null : yOf(value),
    value,
  }));
  return { points, baselineY: yOf(Math.min(Math.max(0, low), high)), band };
}

export function sparklineLinePath(points: readonly SparklinePoint[], curve: ChartCurve): string {
  return (
    line<SparklinePoint>()
      .defined((point) => point.y !== null)
      .x((point) => point.x)
      .y((point) => point.y ?? 0)
      .curve(CURVES[curve])(points) ?? ""
  );
}

export function sparklineAreaPath(points: readonly SparklinePoint[], curve: ChartCurve, baselineY: number): string {
  return (
    area<SparklinePoint>()
      .defined((point) => point.y !== null)
      .x((point) => point.x)
      .y0(baselineY)
      .y1((point) => point.y ?? baselineY)
      .curve(CURVES[curve])(points) ?? ""
  );
}

export function sparklineBarWidth(band: number, gap: number): number {
  return Math.max(1, band - gap);
}

export function sparklineBarSegment(
  center: number,
  barWidth: number,
  y: number,
  baselineY: number,
  radius: number,
): string {
  const height = Math.abs(baselineY - y);
  if (barWidth <= 0) return "";
  const left = round(center - barWidth / 2);
  const right = round(center + barWidth / 2);
  if (height === 0) return `M${left},${round(baselineY - 0.5)}H${right}v1H${left}Z`;
  const corner = Math.min(radius, barWidth / 2, height);
  const tip = round(y);
  const base = round(baselineY);
  if (corner <= 0) return `M${left},${base}V${tip}H${right}V${base}Z`;
  const direction = y < baselineY ? 1 : -1;
  const sweep = y < baselineY ? 1 : 0;
  const rounded = round(corner);
  const shoulder = round(tip + direction * corner);
  return [
    `M${left},${base}V${shoulder}`,
    `A${rounded},${rounded} 0 0 ${sweep} ${round(left + corner)},${tip}`,
    `H${round(right - corner)}`,
    `A${rounded},${rounded} 0 0 ${sweep} ${right},${shoulder}`,
    `V${base}Z`,
  ].join("");
}

export function sparklineBarsPath(layout: SparklineLayout, gap: number, radius: number): string {
  const barWidth = sparklineBarWidth(layout.band, gap);
  return layout.points
    .map((point) => (point.y === null ? "" : sparklineBarSegment(point.x, barWidth, point.y, layout.baselineY, radius)))
    .join("");
}

export function sparklineIndexAtX(
  x: number,
  frame: Readonly<{ count: number; width: number; padding: SparklinePadding; kind: SparklineKind }>,
): number | null {
  const { count, width, padding, kind } = frame;
  if (count === 0) return null;
  const innerWidth = width - padding.left - padding.right;
  if (innerWidth <= 0) return 0;
  const share = (x - padding.left) / innerWidth;
  const raw = kind === "band" ? Math.floor(share * count) : Math.round(share * (count - 1));
  return Math.min(count - 1, Math.max(0, raw));
}

export function lastDefinedPoint(points: readonly SparklinePoint[]): SparklinePoint | undefined {
  return points.findLast((point) => point.y !== null);
}

export function mixSparklineLayout(from: SparklineLayout, to: SparklineLayout, progress: number): SparklineLayout {
  const sourceCount = from.points.length;
  const targetCount = to.points.length;
  const sourceY = (index: number): number | null => {
    if (sourceCount === 0) return null;
    if (sourceCount === targetCount) return from.points[index]?.y ?? null;
    const position = targetCount > 1 ? (index / (targetCount - 1)) * (sourceCount - 1) : 0;
    const lower = Math.floor(position);
    const first = from.points[lower]?.y ?? null;
    const second = from.points[Math.min(sourceCount - 1, lower + 1)]?.y ?? null;
    if (first === null || second === null) return null;
    return lerp(first, second, position - lower);
  };
  return {
    ...to,
    baselineY: lerp(from.baselineY, to.baselineY, progress),
    points: to.points.map((point, index) => {
      const start = sourceY(index);
      if (start === null || point.y === null) return point;
      return { ...point, y: lerp(start, point.y, progress) };
    }),
  };
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
