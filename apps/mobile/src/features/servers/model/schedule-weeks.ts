import type { RoutineCalendar, RoutineCalendarInput } from "@openbot/contracts/ipc";
import { addCalendarDays, type CalendarDay, calendarWeekStart } from "@openbot/team-client/routine-calendar-dates";
import { type QueryScope, queryKeys } from "@/features/workspace/model/query-keys";

const DAY = 86_400_000;

export const SCHEDULE_WEEK_STARTS_ON = 1;

type LoadRoutineCalendar = (input: RoutineCalendarInput, serverId: string) => Promise<RoutineCalendar>;

function weekRange(weekStart: CalendarDay): RoutineCalendarInput {
  return {
    from: new Date(Date.parse(weekStart) - DAY).toISOString(),
    to: new Date(Date.parse(addCalendarDays(weekStart, 6)) + 2 * DAY).toISOString(),
  };
}

export function scheduleWeekQuery(
  queryScope: QueryScope,
  serverId: string,
  weekStart: CalendarDay,
  load: LoadRoutineCalendar,
) {
  const range = weekRange(weekStart);
  return {
    queryKey: queryKeys.serverRoutines(queryScope, serverId, range.from, range.to),
    queryFn: () => load(range, serverId),
    retry: false,
    staleTime: 60_000,
  };
}

export function firstScheduleWeeks(today: CalendarDay): CalendarDay[] {
  const start = calendarWeekStart(today, SCHEDULE_WEEK_STARTS_ON);
  return [addCalendarDays(start, -7), start, addCalendarDays(start, 7)];
}
