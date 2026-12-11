import type { RoutineCalendar, RoutineCalendarInput } from "@openbot/contracts/ipc";
import { addCalendarDays, type CalendarDay, calendarWeekStart } from "@openbot/team-client/routine-calendar-dates";
import type { QueryClient } from "@tanstack/react-query";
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

export function firstScheduleWeeks(today: CalendarDay): { shown: CalendarDay; sides: CalendarDay[] } {
  const shown = calendarWeekStart(today, SCHEDULE_WEEK_STARTS_ON);
  return { shown, sides: [addCalendarDays(shown, -7), addCalendarDays(shown, 7)] };
}

export async function prefetchFirstScheduleWeeks(
  queryClient: QueryClient,
  queryScope: QueryScope,
  serverId: string,
  today: CalendarDay,
  load: LoadRoutineCalendar,
): Promise<void> {
  const { shown, sides } = firstScheduleWeeks(today);
  await queryClient.prefetchQuery(scheduleWeekQuery(queryScope, serverId, shown, load));
  if (queryClient.getQueryState(scheduleWeekQuery(queryScope, serverId, shown, load).queryKey)?.status !== "success")
    return;
  await Promise.all(
    sides.map((weekStart) => queryClient.prefetchQuery(scheduleWeekQuery(queryScope, serverId, weekStart, load))),
  );
}
