import { isRoutineCheckScriptName } from "../ipc-routines";
import { isDynamicRecord } from "../runtime-values";
import { adminRoute, fields, identifier, list, type OptionalRouteCodec } from "./admin-wire";

export const ROUTINE_CHECK_SCRIPTS_CAPABILITY = "routine-check-scripts-v1";

export const ROUTINE_CHECK_SCRIPTS_ROUTES = {
  list: "/v1/routine-check-scripts",
  remove: "/v1/routine-check-scripts/remove",
} as const;

const scriptName = (value: unknown) => {
  if (!isRoutineCheckScriptName(value)) throw new Error("Invalid routine check script.");
  return value;
};
const entry = fields({ routineId: identifier, checkScript: scriptName });
const entries = fields({ routines: list(entry, 10_000) });
const removed = fields({ routineId: identifier });

export const ROUTINE_CHECK_SCRIPTS_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [ROUTINE_CHECK_SCRIPTS_ROUTES.list, adminRoute(fields({ agentId: identifier }), entries)],
  [ROUTINE_CHECK_SCRIPTS_ROUTES.remove, adminRoute(fields({ agentId: identifier, routineId: identifier }), removed)],
]);

export interface RoutineCheckScriptEntry {
  routineId: string;
  checkScript: string;
}

export function decodeRoutineCheckScripts(value: unknown): RoutineCheckScriptEntry[] {
  const decoded = entries(value);
  if (!isDynamicRecord(decoded) || !Array.isArray(decoded.routines)) throw new Error("Invalid routine check scripts.");
  return decoded.routines.flatMap((routine) =>
    isDynamicRecord(routine) && typeof routine.routineId === "string" && isRoutineCheckScriptName(routine.checkScript)
      ? [{ routineId: routine.routineId, checkScript: routine.checkScript }]
      : [],
  );
}

export function decodeRemovedRoutineCheckScript(value: unknown): { routineId: string } {
  const decoded = removed(value);
  if (!isDynamicRecord(decoded) || typeof decoded.routineId !== "string")
    throw new Error("Invalid removed routine check script.");
  return { routineId: decoded.routineId };
}
