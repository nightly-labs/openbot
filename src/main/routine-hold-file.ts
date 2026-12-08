import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { isMissingFileError } from "../backend/file-errors";
import { ROUTINE_HOLD_RESTART_LIMIT_MS, type RoutineHoldWindow } from "../backend/routine-store";

export const ROUTINE_HOLD_FILE = "routine-hold.json";

export function writeRoutineHold(path: string, window: RoutineHoldWindow): void {
  const restart = window.restart === true || readRoutineHold(path)?.restart === true;
  writeFileSync(
    path,
    JSON.stringify({
      version: 1,
      since: window.since.toISOString(),
      until: window.until.toISOString(),
      ...(restart ? { restart: true } : {}),
    }),
  );
}

export function clearRoutineHold(path: string): void {
  rmSync(path, { force: true });
}

export function holdRoutinesOverRestart(path: string, now: Date): void {
  const earlier = readRoutineHold(path);
  const since =
    earlier && now.getTime() - earlier.until.getTime() <= ROUTINE_HOLD_RESTART_LIMIT_MS ? earlier.since : now;
  writeRoutineHold(path, { since, until: now, restart: true });
}

export function takeRoutineHold(path: string, log: (message: string) => void): RoutineHoldWindow | undefined {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    if (!isMissingFileError(error)) log(`The routine hold could not be read: ${String(error)}`);
    return undefined;
  }
  try {
    clearRoutineHold(path);
  } catch (error) {
    log(`The routine hold could not be removed: ${String(error)}`);
  }
  return parseRoutineHold(text);
}

function readRoutineHold(path: string): RoutineHoldWindow | undefined {
  try {
    return parseRoutineHold(readFileSync(path, "utf8"));
  } catch {
    return undefined;
  }
}

function parseRoutineHold(text: string): RoutineHoldWindow | undefined {
  try {
    const parsed = JSON.parse(text);
    if (!isDynamicRecord(parsed) || parsed.version !== 1 || !isString(parsed.since) || !isString(parsed.until)) {
      return undefined;
    }
    const since = new Date(parsed.since);
    const until = new Date(parsed.until);
    if (Number.isNaN(since.getTime()) || Number.isNaN(until.getTime())) return undefined;
    return parsed.restart === true ? { since, until, restart: true } : { since, until };
  } catch {
    return undefined;
  }
}
