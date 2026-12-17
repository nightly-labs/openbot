import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  ROUTINE_MINIMUM_INTERVAL_MINUTES,
  type RoutineCalendar,
  type RoutineCalendarInput,
  type RoutineCalendarOwner,
  type RoutineCalendarRun,
  type RoutineCalendarWorkflow,
  type RoutineFields,
  type RoutineRunFields,
  type RoutineSchedule,
} from "@openbot/contracts/ipc";
import type { CompactRoutineCalendar } from "@openbot/contracts/team-protocol/routine-calendar-v1";
import { errorReference } from "@openbot/user-errors/reference";
import { Effect } from "effect";
import { type CalendarDay, calendarDayOf } from "./routine-calendar-dates";
import { nextValidRoutineOccurrence, validateStoredRoutineSchedule } from "./routine-schedule";

const PARALLEL_REQUESTS = 8;
const HOST_CALENDAR_SPLITS = 6;
const DAY_BUCKET_MS = 15 * 60_000;

export interface RoutineCalendarSource<E> {
  owners(): Effect.Effect<RoutineCalendarOwner[], E>;
  routines(owner: RoutineCalendarOwner): Effect.Effect<RoutineFields[], E>;
  runs(owner: RoutineCalendarOwner, routineId: string, limit: number): Effect.Effect<RoutineRunFields[], E>;
}

export const buildRoutineCalendar = Effect.fn("RoutineCalendar.build")(function* <E>(
  range: { from: Date; to: Date },
  now: Date,
  source: RoutineCalendarSource<E>,
  upcomingRunLimit?: number,
  concurrency = PARALLEL_REQUESTS,
  pausedDayTimeZone?: string,
): Effect.fn.Return<RoutineCalendar, E> {
  const pausedDayOf = pausedDayTimeZone ? dayFinder(pausedDayTimeZone) : null;
  const owners = yield* source.owners();
  const lists = yield* Effect.forEach(
    owners,
    (owner) => source.routines(owner).pipe(Effect.map((routines) => routines.map((routine) => ({ owner, routine })))),
    { concurrency },
  );
  const routines = lists.flat();
  const runLists = yield* Effect.forEach(
    routines,
    ({ owner, routine }) =>
      Effect.gen(function* () {
        const history =
          range.from.getTime() < now.getTime()
            ? yield* source
                .runs(owner, routine.id, INPUT_LIMITS.routineRunsPage)
                .pipe(Effect.catchIf(isReplyTooLarge, () => Effect.succeed([])))
            : [];
        yield* Effect.callback<void>((resume) => {
          const timer = setTimeout(() => resume(Effect.void), 0);
          return Effect.sync(() => clearTimeout(timer));
        });
        return routineRuns(routine, history, range, now, upcomingRunLimit, routine.active ? null : pausedDayOf);
      }),
    { concurrency },
  );
  return {
    routines: routines.map(({ owner, routine }) => ({
      id: routine.id,
      name: routine.name,
      owner,
      active: routine.active,
      timezone: routine.timezone,
      schedule: routine.trigger.schedule,
    })),
    runs: runLists.flat(),
  };
});

function dayFinder(timeZone: string): (at: number) => CalendarDay {
  const days = new Map<number, CalendarDay>();
  return (at) => {
    const bucket = Math.floor(at / DAY_BUCKET_MS);
    const known = days.get(bucket);
    if (known) return known;
    const day = calendarDayOf(new Date(bucket * DAY_BUCKET_MS), timeZone);
    days.set(bucket, day);
    return day;
  };
}

function isReplyTooLarge(error: unknown): boolean {
  return errorReference(error)?.endsWith("/413/response_too_large") ?? false;
}

function routineRuns(
  routine: RoutineFields,
  history: RoutineRunFields[],
  range: { from: Date; to: Date },
  now: Date,
  upcomingRunLimit: number | undefined,
  pausedDayOf: ((at: number) => CalendarDay) | null,
): RoutineCalendarRun[] {
  const runs: RoutineCalendarRun[] = [];
  const made = new Set<number>();
  let pausedDay: CalendarDay | null = null;
  for (const run of history) {
    const at = Date.parse(run.scheduledFor);
    if (!(at >= range.from.getTime() && at < range.to.getTime())) continue;
    made.add(at);
    runs.push({ id: run.id, routineId: routine.id, at: new Date(at).toISOString(), status: run.status });
  }
  const upcoming = upcomingOccurrences(
    routine.trigger.schedule,
    routine.timezone,
    Math.max(range.from.getTime() - 1, now.getTime()),
    range,
    upcomingRunLimit,
  );
  for (const next of upcoming ?? []) {
    if (made.has(next.getTime())) continue;
    if (pausedDayOf) {
      const day = pausedDayOf(next.getTime());
      if (day === pausedDay) continue;
      pausedDay = day;
    }
    runs.push({
      id: `${routine.id}@${next.toISOString()}`,
      routineId: routine.id,
      at: next.toISOString(),
      status: "scheduled",
    });
  }
  return runs;
}

export interface WorkflowCalendarTrigger {
  workflowId: string;
  nodeId: string;
  title: string;
  schedule: RoutineSchedule;
  timezone: string;
  nextDueAt: string;
}

export function buildWorkflowCalendar(
  triggers: readonly WorkflowCalendarTrigger[],
  range: { from: Date; to: Date },
  now: Date,
  upcomingRunLimit?: number,
): RoutineCalendarWorkflow[] {
  return triggers.flatMap((trigger) => {
    const runs = upcomingOccurrences(
      trigger.schedule,
      trigger.timezone,
      Math.max(range.from.getTime() - 1, now.getTime(), Date.parse(trigger.nextDueAt) - 1),
      range,
      upcomingRunLimit,
    );
    if (!runs) return [];
    return [
      {
        workflowId: trigger.workflowId,
        nodeId: trigger.nodeId,
        name: trigger.title,
        timezone: trigger.timezone,
        schedule: trigger.schedule,
        runs: runs.map((at) => at.toISOString()),
      },
    ];
  });
}

function upcomingOccurrences(
  schedule: RoutineSchedule,
  timezone: string,
  start: number,
  range: { from: Date; to: Date },
  upcomingRunLimit: number | undefined,
): Date[] | null {
  try {
    validateStoredRoutineSchedule(schedule, timezone);
  } catch {
    return null;
  }
  const rangeRuns =
    Math.ceil((range.to.getTime() - range.from.getTime()) / (ROUTINE_MINIMUM_INTERVAL_MINUTES * 60_000)) + 1;
  const maxRuns = upcomingRunLimit === undefined ? rangeRuns : Math.min(upcomingRunLimit, rangeRuns);
  const times: Date[] = [];
  let cursor = new Date(start);
  while (times.length < maxRuns) {
    let next: Date;
    try {
      next = nextValidRoutineOccurrence(schedule, timezone, cursor);
    } catch {
      break;
    }
    if (next.getTime() >= range.to.getTime()) break;
    times.push(next);
    cursor = next;
  }
  return times;
}

export async function splitHostRoutineCalendar(
  load: (range: RoutineCalendarInput) => Promise<CompactRoutineCalendar | null>,
  range: RoutineCalendarInput,
  upcomingRunLimit?: number,
  splits = 0,
): Promise<CompactRoutineCalendar | null> {
  const whole = await load(range);
  if (whole || splits >= HOST_CALENDAR_SPLITS) return whole;
  const from = Date.parse(range.from);
  const to = Date.parse(range.to);
  if (!(to - from >= 2)) return null;
  const middle = new Date(from + Math.floor((to - from) / 2)).toISOString();
  const [first, second] = await Promise.all([
    splitHostRoutineCalendar(load, { from: range.from, to: middle }, upcomingRunLimit, splits + 1),
    splitHostRoutineCalendar(load, { from: middle, to: range.to }, upcomingRunLimit, splits + 1),
  ]);
  return first && second ? joinedCalendars(first, second, upcomingRunLimit) : null;
}

function joinedCalendars(
  first: CompactRoutineCalendar,
  second: CompactRoutineCalendar,
  upcomingRunLimit: number | undefined,
): CompactRoutineCalendar {
  const routines = new Map([...first.routines, ...second.routines].map((routine) => [routine.id, routine]));
  const scheduled = new Map<string, number[]>();
  for (const { routineId, times } of [...first.scheduled, ...second.scheduled]) {
    const known = scheduled.get(routineId);
    if (known) known.push(...times);
    else scheduled.set(routineId, [...times]);
  }
  return {
    routines: [...routines.values()],
    runs: [...first.runs, ...second.runs],
    scheduled: [...scheduled].map(([routineId, times]) => ({
      routineId,
      times: upcomingRunLimit === undefined ? times : times.slice(0, upcomingRunLimit),
    })),
  };
}
