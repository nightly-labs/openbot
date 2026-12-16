import { INPUT_LIMITS } from "../input-limits";
import { isRoutineCalendarWorkflow, isRoutineSchedule, type RoutineCalendarWorkflow } from "../ipc-routines";
import { isDynamicRecord, isNumber } from "../runtime-values";
import {
  type AdminDecoder,
  adminRoute,
  boolean,
  count,
  fields,
  identifier,
  list,
  type OptionalRouteCodec,
  string,
} from "./admin-wire";
import { ROUTINE_CALENDAR_LIMITS } from "./routine-calendar-v1";
import { decodeTeamProtocolV2Json } from "./webrtc-framing";

export const ROUTINE_CALENDAR_WORKFLOWS_CAPABILITY = "routine-calendar-workflows-v1";

export const ROUTINE_CALENDAR_WORKFLOWS_ROUTES = { workflows: "/v1/routine-calendar/workflows" } as const;

const timestamp = string(40);

const schedule: AdminDecoder = (value) => {
  if (!isRoutineSchedule(value)) throw new Error("Invalid workflow schedule.");
  return decodeTeamProtocolV2Json(value);
};

const workflow = fields({
  workflowId: identifier,
  nodeId: identifier,
  name: string(INPUT_LIMITS.workflowTitle),
  timezone: string(128),
  schedule,
  times: list(count, ROUTINE_CALENDAR_LIMITS.runs),
});

const calendar = fields({ workflows: list(workflow, ROUTINE_CALENDAR_LIMITS.routines) }, { tooLarge: boolean });

export const ROUTINE_CALENDAR_WORKFLOWS_TOO_LARGE = { workflows: [], tooLarge: true } as const;

export const ROUTINE_CALENDAR_WORKFLOWS_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [
    ROUTINE_CALENDAR_WORKFLOWS_ROUTES.workflows,
    adminRoute(fields({ from: timestamp, to: timestamp }, { upcomingRunLimit: count }), calendar),
  ],
]);

interface RoutineCalendarWorkflowWire extends Omit<RoutineCalendarWorkflow, "runs"> {
  times: number[];
}

const INVALID_CALENDAR = "The host returned an invalid workflow calendar.";

export function encodeRoutineCalendarWorkflowsWire(workflows: readonly RoutineCalendarWorkflow[]): {
  workflows: RoutineCalendarWorkflowWire[];
} {
  return {
    workflows: workflows.map(({ runs, ...entry }) => {
      const times = runs.map((at) => Date.parse(at)).sort((left, right) => left - right);
      return { ...entry, times: times.map((at, index) => at - (index === 0 ? 0 : (times[index - 1] ?? 0))) };
    }),
  };
}

function runsOf(gaps: unknown): string[] {
  if (!Array.isArray(gaps)) throw new Error(INVALID_CALENDAR);
  let at = 0;
  return gaps.map((gap) => {
    if (!isNumber(gap) || !Number.isSafeInteger(gap) || gap < 0) throw new Error(INVALID_CALENDAR);
    at += gap;
    return new Date(at).toISOString();
  });
}

export function decodeRoutineCalendarWorkflowsResponse(value: unknown): RoutineCalendarWorkflow[] | null {
  if (isDynamicRecord(value) && value.tooLarge === true) return null;
  if (!isDynamicRecord(value) || !Array.isArray(value.workflows)) throw new Error(INVALID_CALENDAR);
  return value.workflows.map((wire) => {
    if (!isDynamicRecord(wire)) throw new Error(INVALID_CALENDAR);
    const { times, ...rest } = wire;
    const entry = { ...rest, runs: runsOf(times) };
    if (!isRoutineCalendarWorkflow(entry)) throw new Error(INVALID_CALENDAR);
    return entry;
  });
}
