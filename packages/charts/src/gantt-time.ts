import type { ChartX } from "./chart-types";

export type GanttScale = "day" | "week" | "month";

export type GanttTier = "month" | "week" | "day";

export type GanttView = Readonly<{ t0: number; t1: number; reveal: number }>;

export type GanttRange = Readonly<{ start: number; end: number }>;

export const GANTT_SCALES: readonly GanttScale[] = ["day", "week", "month"];

export const GANTT_TIERS: readonly GanttTier[] = ["month", "week", "day"];

const SPAN_DAYS: Readonly<Record<GanttScale, number>> = { day: 7, week: 14, month: 28 };

const REVEAL_DAYS: Readonly<Record<Exclude<GanttScale, "month">, number>> = { day: 3, week: 7 };

const TIER_DAYS: Readonly<Record<GanttTier, number>> = { day: 1, week: 7, month: 30 };

const TIER_LABEL_MIN_PX: Readonly<Record<GanttTier, number>> = { day: 40, week: 56, month: 40 };

const TIER_FADE = 1.25;

const DAY_MS = 86_400_000;

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

export const GANTT_SPAN = "(var(--gantt-t1) - var(--gantt-t0))";

export function ganttScaleSpan(scale: GanttScale): number {
  return SPAN_DAYS[scale];
}

export function ganttHorizonBuffer(scales: readonly GanttScale[]): number {
  return Math.max(...scales.map(ganttScaleSpan)) + 31;
}

export function ganttStartOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function ganttAddDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function ganttDayOffset(from: Date, to: Date): number {
  const start = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const end = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((end - start) / DAY_MS);
}

export function ganttDayValue(today: Date, date: Date): number {
  const seconds = date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds();
  return ganttDayOffset(today, date) + seconds / 86_400;
}

export function ganttDayDate(today: Date, day: number): Date {
  return ganttAddDays(today, Math.floor(day));
}

export function ganttIsDateOnly(value: ChartX): boolean {
  return typeof value === "string" && DATE_ONLY.test(value.trim());
}

export function ganttDate(value: ChartX | undefined): Date | null {
  if (value === undefined) return null;
  if (typeof value === "string") {
    const match = DATE_ONLY.exec(value.trim());
    if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function revealStart(scale: GanttScale, today: Date): Date {
  if (scale === "month") return new Date(today.getFullYear(), today.getMonth() - 1, 1);
  return ganttAddDays(today, -REVEAL_DAYS[scale]);
}

export function ganttView(scale: GanttScale, today: Date, revealed: boolean): GanttView {
  const start = revealed ? revealStart(scale, today) : today;
  return { t0: ganttDayOffset(today, start), t1: SPAN_DAYS[scale], reveal: revealed ? 1 : 0 };
}

export function ganttX(day: number): string {
  return `calc((${day} - var(--gantt-t0)) / ${GANTT_SPAN} * 100%)`;
}

export function ganttWidth(days: number, adjustPx = 0): string {
  return `calc(${days} / ${GANTT_SPAN} * 100% + ${adjustPx}px)`;
}

export function ganttTierOpacityCss(tier: GanttTier, min = TIER_LABEL_MIN_PX[tier]): string {
  const unitPx = `var(--gantt-w) * ${TIER_DAYS[tier]} / ${GANTT_SPAN}`;
  if (min <= 0) return "1";
  return `clamp(0, calc((${unitPx} - ${min}) / ${min * (TIER_FADE - 1)}), 1)`;
}

export function ganttTierTicks(tier: GanttTier, start: Date, end: Date, weekStartsOn = 1): Date[] {
  const ticks: Date[] = [];
  const last = ganttStartOfDay(end).getTime();
  let day = ganttStartOfDay(start);
  if (tier === "month") {
    if (day.getDate() !== 1) day = new Date(day.getFullYear(), day.getMonth() + 1, 1);
    while (day.getTime() <= last) {
      ticks.push(day);
      day = new Date(day.getFullYear(), day.getMonth() + 1, 1);
    }
    return ticks;
  }
  if (tier === "week") day = ganttAddDays(day, (weekStartsOn - day.getDay() + 7) % 7);
  const step = tier === "week" ? 7 : 1;
  while (day.getTime() <= last) {
    ticks.push(day);
    day = ganttAddDays(day, step);
  }
  return ticks;
}

export function ganttHorizon(t0: number, t1: number, buffer: number, chunk = 14): GanttRange {
  return {
    start: Math.floor((t0 - buffer) / chunk) * chunk,
    end: Math.ceil((t1 + buffer) / chunk) * chunk,
  };
}

export function ganttPanBounds(extent: GanttRange | null, b0: number, b1: number, pad: number): GanttRange {
  if (!extent) return { start: 0, end: 0 };
  return { start: Math.min(0, extent.start - pad - b0), end: Math.max(0, extent.end + pad - b1) };
}

export function ganttIsWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}
