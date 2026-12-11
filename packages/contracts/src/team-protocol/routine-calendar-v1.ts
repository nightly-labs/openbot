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

const run = fields({
  id: string(256),
  routineId: identifier,
  at: timestamp,
  status: oneOf("scheduled", "queued", "running", "needs-attention", "succeeded", "failed", "interrupted", "cancelled"),
});

const scheduled = fields({
  routineId: identifier,
  times: list(count, ROUTINE_CALENDAR_LIMITS.runs),
});

const calendar = fields({
  routines: list(routine, ROUTINE_CALENDAR_LIMITS.routines),
  runs: list(run, ROUTINE_CALENDAR_LIMITS.runs),
  scheduled: list(scheduled, ROUTINE_CALENDAR_LIMITS.routines),
});

export const ROUTINE_CALENDAR_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [
    ROUTINE_CALENDAR_ROUTES.calendar,
    adminRoute(fields({ from: timestamp, to: timestamp }, { upcomingRunLimit: count }), calendar),
  ],
]);

export interface CompactRoutineCalendar {
  routines: RoutineCalendar["routines"];
  runs: RoutineCalendarRun[];
  scheduled: { routineId: string; times: number[] }[];
}

const INVALID_CALENDAR = "The host returned an invalid routine calendar.";

export function compactRoutineCalendar(calendar: RoutineCalendar): CompactRoutineCalendar {
  const runs: RoutineCalendarRun[] = [];
  const times = new Map<string, number[]>();
  for (const run of calendar.runs) {
    if (run.status !== "scheduled") {
      runs.push(run);
      continue;
    }
    const at = Date.parse(run.at);
    const list = times.get(run.routineId);
    if (list) list.push(at);
    else times.set(run.routineId, [at]);
  }
  return {
    routines: calendar.routines,
    runs,
    scheduled: [...times].map(([routineId, list]) => ({ routineId, times: list.sort((left, right) => left - right) })),
  };
}

export function encodeRoutineCalendarWire(calendar: RoutineCalendar): CompactRoutineCalendar {
  const compact = compactRoutineCalendar(calendar);
  return {
    ...compact,
    scheduled: compact.scheduled.map(({ routineId, times }) => ({
      routineId,
      times: times.map((at, index) => at - (index === 0 ? 0 : (times[index - 1] ?? 0))),
    })),
  };
}

function scheduledTimes(value: unknown): { routineId: string; times: number[] } {
  if (!isDynamicRecord(value) || !isString(value.routineId) || !Array.isArray(value.times))
    throw new Error(INVALID_CALENDAR);
  const times: number[] = [];
  let at = 0;
  for (const gap of value.times) {
    if (!isNumber(gap) || !Number.isSafeInteger(gap) || gap < 0) throw new Error(INVALID_CALENDAR);
    at += gap;
    times.push(at);
  }
  return { routineId: value.routineId, times };
}

export function decodeCompactRoutineCalendar(value: unknown): CompactRoutineCalendar {
  if (!isDynamicRecord(value) || !Array.isArray(value.scheduled)) throw new Error(INVALID_CALENDAR);
  const fromHost = { routines: value.routines, runs: value.runs };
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

export function decodeRoutineCalendarResponse(value: unknown): RoutineCalendar {
  return routineCalendarOfCompact(decodeCompactRoutineCalendar(value));
}
