import { INPUT_LIMITS } from "../input-limits";
import { isRoutineCalendar, isRoutineSchedule, type RoutineCalendar, type RoutineCalendarRun } from "../ipc-routines";
import { isDynamicRecord, isNumber, isString } from "../runtime-values";
import {
  type AdminDecoder,
  adminRoute,
  boolean,
  count,
  fields,
  identifier,
  list,
  type OptionalRouteCodec,
  oneOf,
  string,
  variant,
} from "./admin-wire";
import { decodeTeamProtocolV2Json } from "./webrtc-framing";

export const ROUTINE_CALENDAR_CAPABILITY = "routine-calendar-v1";

export const ROUTINE_CALENDAR_ROUTES = { calendar: "/v1/routine-calendar" } as const;

export const ROUTINE_CALENDAR_LIMITS = { routines: 20_000, runs: 500_000 } as const;

const timestamp = string(40);

const schedule: AdminDecoder = (value) => {
  if (!isRoutineSchedule(value)) throw new Error("Invalid routine schedule.");
  return decodeTeamProtocolV2Json(value);
};

const owner = variant({
  agent: fields({ kind: oneOf("agent"), agentId: identifier }),
  channel: fields({ kind: oneOf("channel"), channelId: identifier }),
});

const routine = fields({
  id: identifier,
  name: string(INPUT_LIMITS.routineName),
  owner,
  active: boolean,
  timezone: string(128),
  schedule,
});

const RUN_STATUSES = [
  "scheduled",
  "queued",
  "running",
  "needs-attention",
  "succeeded",
  "failed",
  "interrupted",
  "cancelled",
] as const;

const history = fields({
  routineId: identifier,
  ids: list(string(256), ROUTINE_CALENDAR_LIMITS.runs),
  times: list(count, ROUTINE_CALENDAR_LIMITS.runs),
  statuses: list(oneOf(...RUN_STATUSES), ROUTINE_CALENDAR_LIMITS.runs),
});

const scheduled = fields({
  routineId: identifier,
  times: list(count, ROUTINE_CALENDAR_LIMITS.runs),
});

const calendar = fields(
  {
    routines: list(routine, ROUTINE_CALENDAR_LIMITS.routines),
    history: list(history, ROUTINE_CALENDAR_LIMITS.routines),
    scheduled: list(scheduled, ROUTINE_CALENDAR_LIMITS.routines),
  },
  { tooLarge: boolean },
);

export const ROUTINE_CALENDAR_TOO_LARGE = { routines: [], history: [], scheduled: [], tooLarge: true } as const;

export const ROUTINE_CALENDAR_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [
    ROUTINE_CALENDAR_ROUTES.calendar,
    adminRoute(
      fields({ from: timestamp, to: timestamp }, { upcomingRunLimit: count, pausedDayTimeZone: string(64) }),
      calendar,
    ),
  ],
]);

export interface CompactRoutineCalendar {
  routines: RoutineCalendar["routines"];
  runs: RoutineCalendarRun[];
  scheduled: { routineId: string; times: number[] }[];
}

interface RoutineCalendarWire {
  routines: RoutineCalendar["routines"];
  history: { routineId: string; ids: string[]; times: number[]; statuses: RoutineCalendarRun["status"][] }[];
  scheduled: { routineId: string; times: number[] }[];
}

const INVALID_CALENDAR = "The host returned an invalid routine calendar.";

function gaps(times: readonly number[]): number[] {
  return times.map((at, index) => at - (index === 0 ? 0 : (times[index - 1] ?? 0)));
}

function grouped<T>(items: readonly T[], routineIdOf: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const routineId = routineIdOf(item);
    const group = groups.get(routineId);
    if (group) group.push(item);
    else groups.set(routineId, [item]);
  }
  return groups;
}

export function compactRoutineCalendar(calendar: RoutineCalendar): CompactRoutineCalendar {
  const runs = calendar.runs.filter((run) => run.status !== "scheduled");
  const scheduled = grouped(
    calendar.runs.filter((run) => run.status === "scheduled"),
    (run) => run.routineId,
  );
  return {
    routines: calendar.routines,
    runs,
    scheduled: [...scheduled].map(([routineId, list]) => ({
      routineId,
      times: list.map((run) => Date.parse(run.at)).sort((left, right) => left - right),
    })),
  };
}

export function encodeRoutineCalendarWire(calendar: RoutineCalendar): RoutineCalendarWire {
  const compact = compactRoutineCalendar(calendar);
  const history = grouped(
    compact.runs.map((run) => ({ run, at: Date.parse(run.at) })).sort((left, right) => left.at - right.at),
    ({ run }) => run.routineId,
  );
  return {
    routines: compact.routines,
    history: [...history].map(([routineId, list]) => ({
      routineId,
      ids: list.map(({ run }) => run.id),
      times: gaps(list.map(({ at }) => at)),
      statuses: list.map(({ run }) => run.status),
    })),
    scheduled: compact.scheduled.map(({ routineId, times }) => ({ routineId, times: gaps(times) })),
  };
}

function absoluteTimes(value: unknown): number[] {
  if (!Array.isArray(value)) throw new Error(INVALID_CALENDAR);
  const times: number[] = [];
  let at = 0;
  for (const gap of value) {
    if (!isNumber(gap) || !Number.isSafeInteger(gap) || gap < 0) throw new Error(INVALID_CALENDAR);
    at += gap;
    times.push(at);
  }
  return times;
}

function scheduledTimes(value: unknown): { routineId: string; times: number[] } {
  if (!isDynamicRecord(value) || !isString(value.routineId)) throw new Error(INVALID_CALENDAR);
  return { routineId: value.routineId, times: absoluteTimes(value.times) };
}

function historyRuns(value: unknown): unknown[] {
  if (
    !isDynamicRecord(value) ||
    !isString(value.routineId) ||
    !Array.isArray(value.ids) ||
    !Array.isArray(value.statuses)
  )
    throw new Error(INVALID_CALENDAR);
  const routineId = value.routineId;
  const { ids, statuses } = value;
  const times = absoluteTimes(value.times);
  if (ids.length !== times.length || statuses.length !== times.length) throw new Error(INVALID_CALENDAR);
  return times.map((at, index) => ({
    id: ids[index],
    routineId,
    at: new Date(at).toISOString(),
    status: statuses[index],
  }));
}

export function decodeCompactRoutineCalendar(value: unknown): CompactRoutineCalendar | null {
  if (isDynamicRecord(value) && value.tooLarge === true) return null;
  if (!isDynamicRecord(value) || !Array.isArray(value.history) || !Array.isArray(value.scheduled))
    throw new Error(INVALID_CALENDAR);
  const fromHost = { routines: value.routines, runs: value.history.flatMap(historyRuns) };
  if (!isRoutineCalendar(fromHost)) throw new Error(INVALID_CALENDAR);
  return { routines: fromHost.routines, runs: fromHost.runs, scheduled: value.scheduled.map(scheduledTimes) };
}

export function scheduledRunId(routineId: string, at: number): string {
  return `${routineId}@${new Date(at).toISOString()}`;
}

export function routineCalendarOfCompact(compact: CompactRoutineCalendar): RoutineCalendar {
  return {
    routines: compact.routines,
    runs: [
      ...compact.runs,
      ...compact.scheduled.flatMap(({ routineId, times }) =>
        times.map((at): RoutineCalendarRun => {
          const iso = new Date(at).toISOString();
          return { id: `${routineId}@${iso}`, routineId, at: iso, status: "scheduled" };
        }),
      ),
    ],
  };
}

export function decodeRoutineCalendarResponse(value: unknown): RoutineCalendar | null {
  const compact = decodeCompactRoutineCalendar(value);
  return compact ? routineCalendarOfCompact(compact) : null;
}
