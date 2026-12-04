import { numericCell } from "./chart-format";
import { lerp } from "./chart-motion";
import type { ShownSeries } from "./chart-series";
import type { ChartRow } from "./chart-types";

const BAR_RADIUS = 8;

type Corners = Readonly<{ topLeft: number; topRight: number; bottomRight: number; bottomLeft: number }>;

export type Segment = Readonly<{
  band: number;
  slot: number;
  series: ShownSeries;
  from: number;
  to: number;
  outer: boolean;
  inner: boolean;
}>;

export type BarGeometry = Readonly<{
  id: string;
  band: number;
  key: string;
  color: string;
  crossStart: number;
  thickness: number;
  from: number;
  to: number;
  outer: boolean;
}>;

export type BarShape = Readonly<{ bars: readonly BarGeometry[] }>;

export function bandTotal(row: ChartRow | undefined, series: readonly ShownSeries[]): number | null {
  let total = 0;
  let found = false;
  for (const entry of series) {
    const value = numericCell(row?.[entry.key]);
    if (value === null) continue;
    total += value;
    found = true;
  }
  return found ? total : null;
}

export function stackTotals(rows: readonly ChartRow[], series: readonly ShownSeries[]): number[] {
  return rows.flatMap((row) => {
    let positive = 0;
    let negative = 0;
    for (const entry of series) {
      const value = numericCell(row[entry.key]) ?? 0;
      if (value >= 0) positive += value;
      else negative += value;
    }
    return [positive, negative];
  });
}

export function groupSegments(rows: readonly ChartRow[], series: readonly ShownSeries[]): Segment[] {
  return rows.flatMap((row, band) =>
    series.flatMap((entry, slot) => {
      const value = numericCell(row[entry.key]);
      if (value === null || value === 0) return [];
      return [{ band, slot, series: entry, from: 0, to: value, outer: true, inner: false }];
    }),
  );
}

export function stackSegments(rows: readonly ChartRow[], series: readonly ShownSeries[]): Segment[] {
  return rows.flatMap((row, band) => {
    const cells = series.map((entry, slot) => ({ entry, slot, value: numericCell(row[entry.key]) ?? 0 }));
    const lastPositive = cells.findLast((cell) => cell.value > 0)?.slot;
    const lastNegative = cells.findLast((cell) => cell.value < 0)?.slot;
    let positive = 0;
    let negative = 0;
    return cells.flatMap((cell) => {
      if (cell.value === 0) return [];
      const isPositive = cell.value > 0;
      const from = isPositive ? positive : negative;
      const to = from + cell.value;
      if (isPositive) positive = to;
      else negative = to;
      const outer = cell.slot === (isPositive ? lastPositive : lastNegative);
      return [{ band, slot: cell.slot, series: cell.entry, from, to, outer, inner: from !== 0 }];
    });
  });
}

export function mixBars(from: BarShape, to: BarShape, progress: number): BarShape {
  return {
    bars: to.bars.map((target) => {
      const source = from.bars.find((bar) => bar.id === target.id);
      const start = source ?? { ...target, to: target.from };
      return {
        ...target,
        crossStart: lerp(start.crossStart, target.crossStart, progress),
        thickness: lerp(start.thickness, target.thickness, progress),
        from: lerp(start.from, target.from, progress),
        to: lerp(start.to, target.to, progress),
      };
    }),
  };
}

export function barPath(
  horizontal: boolean,
  crossStart: number,
  thickness: number,
  from: number,
  to: number,
  round: boolean,
) {
  const length = Math.abs(to - from);
  const radius = round ? Math.min(BAR_RADIUS, thickness / 2, length) : 0;
  const start = Math.min(from, to);
  if (horizontal) {
    const towardEnd = to > from;
    return roundedRect(start, crossStart, length, thickness, {
      topLeft: towardEnd ? 0 : radius,
      bottomLeft: towardEnd ? 0 : radius,
      topRight: towardEnd ? radius : 0,
      bottomRight: towardEnd ? radius : 0,
    });
  }
  const upward = to < from;
  return roundedRect(crossStart, start, thickness, length, {
    topLeft: upward ? radius : 0,
    topRight: upward ? radius : 0,
    bottomLeft: upward ? 0 : radius,
    bottomRight: upward ? 0 : radius,
  });
}

function roundedRect(x: number, y: number, width: number, height: number, corners: Corners): string {
  const { topLeft, topRight, bottomRight, bottomLeft } = corners;
  return [
    `M${x + topLeft},${y}`,
    `H${x + width - topRight}`,
    `A${topRight},${topRight} 0 0 1 ${x + width},${y + topRight}`,
    `V${y + height - bottomRight}`,
    `A${bottomRight},${bottomRight} 0 0 1 ${x + width - bottomRight},${y + height}`,
    `H${x + bottomLeft}`,
    `A${bottomLeft},${bottomLeft} 0 0 1 ${x},${y + height - bottomLeft}`,
    `V${y + topLeft}`,
    `A${topLeft},${topLeft} 0 0 1 ${x + topLeft},${y}`,
    "Z",
  ].join("");
}
