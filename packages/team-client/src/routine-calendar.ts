import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  ROUTINE_MINIMUM_INTERVAL_MINUTES,
  type RoutineCalendar,
  type RoutineCalendarOwner,
  type RoutineCalendarRun,
  type RoutineCalendarWorkflow,
  type RoutineFields,
  type RoutineRunFields,
  type RoutineSchedule,
} from "@openbot/contracts/ipc";
import { errorReference } from "@openbot/user-errors/reference";
import { Effect } from "effect";
import { nextValidRoutineOccurrence, validateStoredRoutineSchedule } from "./routine-schedule";

const PARALLEL_REQUESTS = 8;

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
): Effect.fn.Return<RoutineCalendar, E> {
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
        return routineRuns(routine, history, range, now, upcomingRunLimit);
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

function isReplyTooLarge(error: unknown): boolean {
  return errorReference(error)?.endsWith("/413/response_too_large") ?? false;
}

function routineRuns(
  routine: RoutineFields,
  history: RoutineRunFields[],
  range: { from: Date; to: Date },
  now: Date,
  upcomingRunLimit: number | undefined,
): RoutineCalendarRun[] {
  const runs: RoutineCalendarRun[] = [];
  const made = new Set<number>();
  for (const run of history) {
    const at = Date.parse(run.scheduledFor);
    if (!(at >= range.from.getTime() && at < range.to.getTime())) continue;
    made.add(at);
    runs.push({ id: run.id, routineId: routine.id, at: new Date(at).toISOString(), status: run.status });
  }
  try {
    validateStoredRoutineSchedule(routine.trigger.schedule, routine.timezone);
  } catch {
    return runs;
  }
  const rangeRuns =
    Math.ceil((range.to.getTime() - range.from.getTime()) / (ROUTINE_MINIMUM_INTERVAL_MINUTES * 60_000)) + 1;
  const maxRuns = upcomingRunLimit === undefined ? rangeRuns : Math.min(upcomingRunLimit, rangeRuns);
  let cursor = new Date(Math.max(range.from.getTime() - 1, now.getTime()));
  for (let count = 0; count < maxRuns; count += 1) {
    let next: Date;
    try {
      next = nextValidRoutineOccurrence(routine.trigger.schedule, routine.timezone, cursor);
    } catch {
      break;
    }
    if (next.getTime() >= range.to.getTime()) break;
    if (!made.has(next.getTime())) {
      runs.push({
        id: `${routine.id}@${next.toISOString()}`,
        routineId: routine.id,
        at: next.toISOString(),
        status: "scheduled",
      });
    }
    cursor = next;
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
    if (!validSchedule(trigger.schedule, trigger.timezone)) return [];
    const runs = upcomingTimes(
      trigger.schedule,
      trigger.timezone,
      Math.max(range.from.getTime() - 1, now.getTime(), Date.parse(trigger.nextDueAt) - 1),
      range,
      upcomingRunLimit,
    );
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

function validSchedule(schedule: RoutineSchedule, timezone: string): boolean {
  try {
    validateStoredRoutineSchedule(schedule, timezone);
    return true;
  } catch {
    return false;
  }
}

function upcomingTimes(
  schedule: RoutineSchedule,
  timezone: string,
  start: number,
  range: { from: Date; to: Date },
  upcomingRunLimit: number | undefined,
): Date[] {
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
