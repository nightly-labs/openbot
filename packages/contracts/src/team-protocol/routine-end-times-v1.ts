import { isRoutineEnded, isRoutineEndTime, ROUTINE_END_REASONS, type RoutineEnded } from "../ipc-routines";
import { isDynamicRecord } from "../runtime-values";
import { adminRoute, fields, identifier, list, nullable, type OptionalRouteCodec, oneOf } from "./admin-wire";

export const ROUTINE_END_TIMES_CAPABILITY = "routine-end-times-v1";

export const ROUTINE_END_TIMES_ROUTES = {
  list: "/v1/routine-end-times",
  set: "/v1/routine-end-times/set",
} as const;

const endTime = (value: unknown) => {
  if (!isRoutineEndTime(value)) throw new Error("Invalid routine end time.");
  return value;
};
const entry = fields(
  { routineId: identifier },
  { endsAt: endTime, endedAt: endTime, endReason: oneOf(...ROUTINE_END_REASONS) },
);
const entries = fields({ routines: list(entry, 10_000) });

export const ROUTINE_END_TIMES_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [ROUTINE_END_TIMES_ROUTES.list, adminRoute(fields({ agentId: identifier }), entries)],
  [
    ROUTINE_END_TIMES_ROUTES.set,
    adminRoute(fields({ agentId: identifier, routineId: identifier, endsAt: nullable(endTime) }), entry),
  ],
]);

export interface RoutineEndTimeEntry {
  routineId: string;
  endsAt?: string;
  ended?: RoutineEnded;
}

export function routineEndTimeWire(entry: RoutineEndTimeEntry) {
  return {
    routineId: entry.routineId,
    ...(entry.endsAt ? { endsAt: entry.endsAt } : {}),
    ...(entry.ended ? { endedAt: entry.ended.at, endReason: entry.ended.reason } : {}),
  };
}

export function decodeRoutineEndTime(value: unknown): RoutineEndTimeEntry {
  const decoded = entry(value);
  if (!isDynamicRecord(decoded) || typeof decoded.routineId !== "string") throw new Error("Invalid routine end time.");
  const ended = { at: decoded.endedAt, reason: decoded.endReason };
  return {
    routineId: decoded.routineId,
    ...(isRoutineEndTime(decoded.endsAt) ? { endsAt: decoded.endsAt } : {}),
    ...(isRoutineEnded(ended) ? { ended } : {}),
  };
}

export function decodeRoutineEndTimes(value: unknown): RoutineEndTimeEntry[] {
  const decoded = entries(value);
  if (!isDynamicRecord(decoded) || !Array.isArray(decoded.routines)) throw new Error("Invalid routine end times.");
  return decoded.routines.map(decodeRoutineEndTime);
}
