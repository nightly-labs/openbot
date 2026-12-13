import type { ChartCell, ChartX } from "./chart-types";

const COMPACT_FROM = 10_000;
const DAY_MS = 86_400_000;

const fullNumber = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const compactNumber = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });
const dayAndMonth = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const monthOnly = new Intl.DateTimeFormat(undefined, { month: "short" });
const monthAndYear = new Intl.DateTimeFormat(undefined, { month: "short", year: "numeric" });
const yearOnly = new Intl.DateTimeFormat(undefined, { year: "numeric" });
const hourAndMinute = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const dateAndTime = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
const fullDate = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });

export function formatValue(value: number): string {
  return fullNumber.format(value);
}

export function axisValueFormat(ticks: readonly number[]): (value: number) => string {
  const largest = Math.max(0, ...ticks.map((tick) => Math.abs(tick)));
  return largest >= COMPACT_FROM ? (value) => compactNumber.format(value) : formatValue;
}

export function formatX(value: ChartX): string {
  if (value instanceof Date) return fullDate.format(value);
  if (typeof value === "number") return formatValue(value);
  return value;
}

export function timeTickFormat(spanMs: number): (value: Date) => string {
  if (spanMs <= 2 * DAY_MS) return (value) => (isMidnight(value) ? dayAndMonth : hourAndMinute).format(value);
  if (spanMs <= 120 * DAY_MS) return (value) => dayAndMonth.format(value);
  if (spanMs <= 730 * DAY_MS) return (value) => monthTickFormat(value).format(value);
  return (value) => yearOnly.format(value);
}

function monthTickFormat(value: Date): Intl.DateTimeFormat {
  if (value.getDate() !== 1) return dayAndMonth;
  return value.getMonth() === 0 ? monthAndYear : monthOnly;
}

export function numericCell(cell: ChartCell): number | null {
  return typeof cell === "number" && Number.isFinite(cell) ? cell : null;
}

export function titleFormat(values: readonly ChartX[]): (value: ChartX) => string {
  const times = values.flatMap((value) => (value instanceof Date ? [value.getTime()] : []));
  if (times.length !== values.length || times.length === 0) return formatX;
  const span = Math.max(...times) - Math.min(...times);
  if (span > 2 * DAY_MS) return formatX;
  return (value) => (value instanceof Date ? dateAndTime.format(value) : formatX(value));
}

export function isMidnight(value: Date): boolean {
  return value.getHours() === 0 && value.getMinutes() === 0;
}
