import { extent } from "d3-array";
import { type ScaleLinear, type ScaleTime, scaleLinear, scaleTime } from "d3-scale";
import { formatX as defaultFormatX, isMidnight, numericCell, timeTickFormat } from "./chart-format";
import type {
  ChartReferenceArea,
  ChartReferenceLine,
  ChartRow,
  ChartSeries,
  ChartX,
  ChartXFormat,
  RowWindow,
} from "./chart-types";

const LABEL_CHARACTER_WIDTH = 7;
const WIDE_CHARACTER_WIDTH = 12;
const WIDE_CHARACTER =
  /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6\u{1f300}-\u{1faff}\u{20000}-\u{3fffd}]/u;
const X_TICK_SPACING = 96;
const Y_TICK_SPACING = 56;
const MIN_TIME_TICKS = 4;
const X_LABEL_SPACING = 24;

type ChartTick = Readonly<{ position: number; label: string }>;

export type CategoryAxis = Readonly<{
  positions: readonly number[];
  ticks: readonly ChartTick[];
}>;

export type ValueAxis = Readonly<{
  scale: ScaleLinear<number, number>;
  ticks: readonly number[];
}>;

export type FitPoint = Readonly<{ x: number; y: number }>;

export type LinearFit = Readonly<{ slope: number; intercept: number }>;

export function xCell(row: ChartRow | undefined, key: string): ChartX | null {
  const cell = row?.[key];
  return cell === null || cell === undefined ? null : cell;
}

export function buildXAxis(
  rows: readonly ChartRow[],
  key: string,
  width: number,
  format?: ChartXFormat,
  window?: RowWindow,
): CategoryAxis {
  const values = rows.map((row) => xCell(row, key));
  const tickCount = Math.max(2, Math.floor(width / X_TICK_SPACING));
  if (rows.length === 1) {
    return { positions: [width / 2], ticks: [{ position: width / 2, label: labelFor(values[0] ?? "", format) }] };
  }
  const first = Math.max(0, window?.start ?? 0);
  const last = Math.min(rows.length - 1, window?.end ?? rows.length - 1);
  const visible = values.slice(first, last + 1);
  const dates = values.filter((value): value is Date => value instanceof Date);
  if (dates.length === values.length) {
    const [low, high] = extent(dates.slice(first, last + 1));
    if (low && high && low.getTime() !== high.getTime()) {
      const scale = scaleTime().domain([low, high]).range([0, width]);
      const tickLabel = format ?? timeTickFormat(high.getTime() - low.getTime());
      const daily = dates.every(isMidnight) ? dates.slice(first, last + 1) : null;
      return {
        positions: dates.map((date) => scale(date)),
        ticks: timeTicks(scale, tickCount, tickLabel, width, daily),
      };
    }
  }
  const numbers = values.filter((value): value is number => typeof value === "number");
  if (numbers.length === values.length) {
    const [low, high] = extent(numbers.slice(first, last + 1));
    if (low !== undefined && high !== undefined && low !== high) {
      const scale = scaleLinear().domain([low, high]).range([0, width]);
      return {
        positions: numbers.map((value) => scale(value)),
        ticks: scale.ticks(tickCount).map((value) => ({ position: scale(value), label: labelFor(value, format) })),
      };
    }
  }
  const span = Math.max(1, last - first);
  const position = (index: number) => ((index - first) / span) * width;
  const labels = visible.map((value) => labelFor(value ?? "", format));
  const labelRoom = estimateLabelWidth(labels) + X_LABEL_SPACING;
  const categoryTickCount = Math.max(tickCount, Math.floor(width / labelRoom));
  return {
    positions: values.map((_, index) => position(index)),
    ticks: evenIndexes(visible.length, categoryTickCount).map((offset) => ({
      position: position(first + offset),
      label: labels[offset] ?? "",
    })),
  };
}

export function buildValueAxis(
  values: readonly number[],
  range: readonly [number, number],
  includeZero: boolean,
): ValueAxis {
  const tickCount = Math.min(6, Math.max(2, Math.floor(Math.abs(range[0] - range[1]) / Y_TICK_SPACING)));
  const [low = 0, high = 1] = extent(values);
  const domainLow = includeZero ? Math.min(0, low) : low;
  const domainHigh = includeZero ? Math.max(0, high) : high;
  const scale = scaleLinear()
    .domain(domainLow === domainHigh ? [domainLow - 1, domainHigh + 1] : [domainLow, domainHigh])
    .nice(tickCount)
    .range([range[0], range[1]]);
  return { scale, ticks: scale.ticks(tickCount) };
}

export function seriesValues(rows: readonly ChartRow[], series: readonly ChartSeries[]): number[] {
  return rows.flatMap((row) =>
    series.flatMap((entry) => {
      const value = numericCell(row[entry.key]);
      return value === null ? [] : [value];
    }),
  );
}

export function nearestIndex(positions: readonly number[], target: number): number | null {
  let best: number | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  positions.forEach((position, index) => {
    const distance = Math.abs(position - target);
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  });
  return best;
}

export function labelWidth(label: string): number {
  let width = 0;
  for (const character of label) width += WIDE_CHARACTER.test(character) ? WIDE_CHARACTER_WIDTH : LABEL_CHARACTER_WIDTH;
  return width;
}

export function estimateLabelWidth(labels: readonly string[]): number {
  return Math.max(0, ...labels.map(labelWidth));
}

export function xPosition(
  values: readonly (ChartX | null)[],
  positions: readonly number[],
  target: ChartX,
): number | null {
  const exact = values.findIndex((value) => sameX(value, target));
  if (exact >= 0) return positions[exact] ?? null;
  const numbers = values.map((value) => xNumber(value, values));
  const wanted = xNumber(target, values);
  if (wanted === null || numbers.some((value) => value === null)) return null;
  const known = numbers.flatMap((value, index) => (value === null ? [] : [{ value, position: positions[index] ?? 0 }]));
  const first = known[0];
  const last = known.at(-1);
  if (!first || !last || first.value === last.value) return null;
  const after = known.findIndex((point) => point.value >= wanted);
  const right = after <= 0 ? (after === 0 ? known[1] : last) : known[after];
  const left = after <= 0 ? (after === 0 ? first : known.at(-2)) : known[after - 1];
  if (!left || !right || left.value === right.value) return null;
  return left.position + ((wanted - left.value) / (right.value - left.value)) * (right.position - left.position);
}

export function nearestRow(values: readonly (ChartX | null)[], target: ChartX): number | null {
  const exact = values.findIndex((value) => sameX(value, target));
  if (exact >= 0) return exact;
  const wanted = xNumber(target, values);
  if (wanted === null) return null;
  return nearestIndex(
    values.map((value) => xNumber(value, values) ?? Number.NaN),
    wanted,
  );
}

export function linearFit(points: readonly FitPoint[]): LinearFit | null {
  if (points.length < 2) return null;
  const meanX = points.reduce((sum, point) => sum + point.x, 0) / points.length;
  const meanY = points.reduce((sum, point) => sum + point.y, 0) / points.length;
  let covariance = 0;
  let variance = 0;
  for (const point of points) {
    covariance += (point.x - meanX) * (point.y - meanY);
    variance += (point.x - meanX) ** 2;
  }
  if (variance === 0) return null;
  const slope = covariance / variance;
  return { slope, intercept: meanY - slope * meanX };
}

export function referenceValues(
  lines: readonly ChartReferenceLine[] | undefined,
  areas: readonly ChartReferenceArea[] | undefined,
): number[] {
  return [
    ...(lines ?? []).flatMap((line) => (line.axis === "value" ? [line.at] : [])),
    ...(areas ?? []).flatMap((area) => (area.axis === "value" ? [area.from, area.to] : [])),
  ];
}

function sameX(value: ChartX | null, target: ChartX): boolean {
  if (value === null) return false;
  if (value instanceof Date) {
    const time = target instanceof Date ? target.getTime() : new Date(target).getTime();
    return value.getTime() === time;
  }
  return value === target;
}

function xNumber(value: ChartX | null, values: readonly (ChartX | null)[]): number | null {
  if (value === null) return null;
  const dates = values.some((entry) => entry instanceof Date);
  if (dates) {
    const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
    return Number.isFinite(time) ? time : null;
  }
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function evenIndexes(count: number, wanted: number): number[] {
  if (count <= wanted || wanted < 2)
    return Array.from({ length: Math.min(count, Math.max(wanted, 0)) }, (_, index) => index);
  const step = Math.ceil((count - 1) / (wanted - 1));
  return Array.from({ length: Math.floor((count - 1) / step) + 1 }, (_, index) => index * step);
}

function timeTicks(
  scale: ScaleTime<number, number>,
  tickCount: number,
  label: (value: Date) => string,
  width: number,
  daily: readonly Date[] | null,
): ChartTick[] {
  const sparse = scale.ticks(tickCount);
  const candidates = sparse.length >= MIN_TIME_TICKS ? sparse : scale.ticks(tickCount * 2);
  const dates = daily === null ? candidates : dayTicks(candidates, daily);
  const ticks = dates.map((date) => ({ position: scale(date), label: label(date) }));
  const room = estimateLabelWidth(ticks.map((tick) => tick.label)) + X_LABEL_SPACING;
  const stride = Math.max(1, Math.ceil(ticks.length / Math.max(2, Math.floor(width / room))));
  return ticks.filter((_, index) => index % stride === 0);
}

function dayTicks(candidates: readonly Date[], days: readonly Date[]): readonly Date[] {
  const midnights = candidates.filter(isMidnight);
  return midnights.length >= 2 ? midnights : days;
}

function labelFor(value: ChartX, format: ChartXFormat | undefined): string {
  return (format ?? defaultFormatX)(value);
}
