import {
  LOCAL_SERVER_ID,
  type RoutineCalendar,
  type RoutineCalendarInput,
  type RoutineCalendarWorkflow,
} from "@openbot/contracts/ipc";
import {
  addCalendarDays,
  addCalendarMonths,
  type CalendarDay,
  calendarDayOf,
  calendarMonthStart,
  calendarWeekStart,
} from "@openbot/team-client/routine-calendar-dates";
import type { ScheduleSource } from "./schedule-port";

const DAY = 86_400_000;
export const SMALLEST_LOADED_SPAN = 28 * DAY;
const KEPT_RANGES = 6;

export interface LoadedSchedule {
  range: RoutineCalendarInput;
  calendar: RoutineCalendar;
  workflows: RoutineCalendarWorkflow[];
}

const loadedSchedules = new Map<string, LoadedSchedule[]>();
const prefetching = new Set<string>();
let cacheAccount: string | null = null;
let forgets = 0;

export function keepLoadedSchedules(accountId: string | null, keepServerIds: readonly string[] = []): void {
  forgets += 1;
  if (accountId === null || accountId !== cacheAccount) {
    loadedSchedules.clear();
    cacheAccount = accountId;
    return;
  }
  const kept = new Set([LOCAL_SERVER_ID, ...keepServerIds]);
  for (const serverId of loadedSchedules.keys()) if (!kept.has(serverId)) loadedSchedules.delete(serverId);
}

export function forgetLoadedSchedules(serverId: string): void {
  forgets += 1;
  loadedSchedules.delete(serverId);
}

export function rangeAround(first: number, last: number, smallestSpan = 0): RoutineCalendarInput {
  const pad = Math.max(0, (smallestSpan - (last - first)) / 2);
  return { from: new Date(first - DAY - pad).toISOString(), to: new Date(last + 2 * DAY + pad).toISOString() };
}

const MONDAY = 1;

function today(): CalendarDay {
  return calendarDayOf(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
}

function dayRange(first: CalendarDay, last: CalendarDay): RoutineCalendarInput {
  return rangeAround(Date.parse(first), Date.parse(last));
}

export function firstScheduleRange(): RoutineCalendarInput {
  const now = today();
  const first = calendarWeekStart(calendarMonthStart(now), MONDAY);
  const nextMonth = addCalendarMonths(now, 1);
  let last = addCalendarDays(first, 6);
  while (addCalendarDays(last, 1) < nextMonth) last = addCalendarDays(last, 7);
  return dayRange(first, last);
}

export function firstVisibleRange(): RoutineCalendarInput {
  const first = calendarWeekStart(today(), MONDAY);
  return dayRange(first, addCalendarDays(first, 6));
}

function covers(outer: RoutineCalendarInput, inner: RoutineCalendarInput): boolean {
  return Date.parse(outer.from) <= Date.parse(inner.from) && Date.parse(outer.to) >= Date.parse(inner.to);
}

export function loadedSchedule(serverId: string, needed: RoutineCalendarInput): LoadedSchedule | undefined {
  return loadedSchedules.get(serverId)?.find((loaded) => covers(loaded.range, needed));
}

export function loadedScheduleOf(serverId: string, range: RoutineCalendarInput): LoadedSchedule | undefined {
  return loadedSchedules.get(serverId)?.find((loaded) => loaded.range === range);
}

export function rememberSchedule(serverId: string, loaded: LoadedSchedule): void {
  const others = (loadedSchedules.get(serverId) ?? []).filter(
    (kept) => kept.range.from !== loaded.range.from || kept.range.to !== loaded.range.to,
  );
  loadedSchedules.set(serverId, [loaded, ...others].slice(0, KEPT_RANGES));
}

export function prefetchSchedule(source: Pick<ScheduleSource, "calendar" | "workflows">, serverId: string): void {
  if (prefetching.has(serverId) || loadedSchedule(serverId, firstVisibleRange())) return;
  prefetching.add(serverId);
  const forgetsAtStart = forgets;
  const range = firstScheduleRange();
  void Promise.all([source.calendar({ ...range }, serverId), source.workflows({ ...range }, serverId)])
    .then(([calendar, workflows]) => {
      if (forgets === forgetsAtStart && !loadedSchedule(serverId, firstVisibleRange()))
        rememberSchedule(serverId, { range, calendar, workflows });
    })
    .catch(() => undefined)
    .finally(() => prefetching.delete(serverId));
}
