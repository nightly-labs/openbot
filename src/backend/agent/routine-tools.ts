import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  isRoutineCheckScriptName,
  isRoutineSchedule,
  ROUTINE_LIMIT_POLICIES,
  ROUTINE_MINIMUM_INTERVAL_MINUTES,
  ROUTINE_MISSED_POLICIES,
  ROUTINE_RUN_PLACES,
  type RoutineLimitPolicy,
  type RoutineMissedPolicy,
  type RoutineRunPlace,
  type RoutineSchedule,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isOneOf, isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { RoutineInputError } from "@openbot/team-client/routine-schedule";
import { isRecord } from "../protocol";
import { routineScheduleZodSchema } from "../routine-tool-schema";
import { ROUTINE_CHECK_SCRIPT_FOLDER } from "./routine-check-script";

export function routineToolArguments(value: unknown, allowedKeys: readonly string[]): DynamicRecord {
  if (!isRecord(value)) throw new RoutineInputError("Routine tool arguments are required.");
  const allowed = new Set(allowedKeys);
  const unexpected = Object.keys(value).find((key) => !allowed.has(key));
  if (unexpected) throw new RoutineInputError(`Unexpected routine argument: ${unexpected}.`);
  return value;
}

export function routineToolAgentId(args: DynamicRecord, senderAgentId: string): string {
  if (args.agentId === undefined) return senderAgentId;
  return routineToolString(args.agentId, "agentId", INPUT_LIMITS.identifier, "agentId is required.");
}

export function routineToolString(value: unknown, field: string, limit: number, requiredMessage: string): string {
  if (!isString(value) || !value.trim()) throw new RoutineInputError(requiredMessage);
  if (value.length > limit) throw new RoutineInputError(`${field} is too long.`);
  return value;
}

export function routineToolPolicies(args: DynamicRecord): {
  limitPolicy?: RoutineLimitPolicy;
  missedPolicy?: RoutineMissedPolicy;
} {
  const { limitPolicy, missedPolicy } = args;
  if (limitPolicy !== undefined && !isOneOf(ROUTINE_LIMIT_POLICIES, limitPolicy)) {
    throw new RoutineInputError(`limitPolicy must be one of: ${ROUTINE_LIMIT_POLICIES.join(", ")}.`);
  }
  if (missedPolicy !== undefined && !isOneOf(ROUTINE_MISSED_POLICIES, missedPolicy)) {
    throw new RoutineInputError(`missedPolicy must be one of: ${ROUTINE_MISSED_POLICIES.join(", ")}.`);
  }
  return {
    ...(limitPolicy === undefined ? {} : { limitPolicy }),
    ...(missedPolicy === undefined ? {} : { missedPolicy }),
  };
}

export function routineToolRunPlace(args: DynamicRecord): { runIn?: RoutineRunPlace } {
  const { runIn } = args;
  if (runIn === undefined) return {};
  if (!isOneOf(ROUTINE_RUN_PLACES, runIn)) {
    throw new RoutineInputError(`runIn must be one of: ${ROUTINE_RUN_PLACES.join(", ")}.`);
  }
  return { runIn };
}

function checkScriptName(value: unknown): string {
  if (!isRoutineCheckScriptName(value)) {
    throw new RoutineInputError(
      `checkScript must be the file name of a script in the agent's ${ROUTINE_CHECK_SCRIPT_FOLDER} folder, with no folder part.`,
    );
  }
  return value;
}

export function routineToolCreatedCheckScript(args: DynamicRecord): { checkScript?: string } {
  return args.checkScript === undefined ? {} : { checkScript: checkScriptName(args.checkScript) };
}

export function routineToolCheckScript(args: DynamicRecord): { checkScript?: string | null } {
  const { checkScript } = args;
  if (checkScript === undefined) return {};
  if (checkScript === null || checkScript === "") return { checkScript: null };
  return { checkScript: checkScriptName(checkScript) };
}

export function siteToolString(value: unknown, field: string, limit: number): string {
  if (!isString(value) || !value.trim()) throw new Error(`${field} is required.`);
  if (value.length > limit) throw new Error(`${field} is too long.`);
  return value.trim();
}

export type RoutineToolTimezonePlace = "beside-schedule" | "saved-on-routine";

type RoutineScheduleParse = ReturnType<typeof routineScheduleZodSchema.safeParse>;

const MISPLACED_TIMEZONE_HINT: Record<RoutineToolTimezonePlace, string> = {
  "beside-schedule": "Give timezone as its own argument next to schedule, not inside schedule.",
  "saved-on-routine":
    "This tool has no timezone argument: the routine keeps its saved timezone, so give the time in that timezone.",
};

export function routineToolSchedule(value: unknown, timezonePlace: RoutineToolTimezonePlace): RoutineSchedule {
  const parsed = routineScheduleZodSchema.safeParse(value);
  if (!isRoutineSchedule(value) || hasUnknownScheduleKeys(parsed)) {
    const detail = routineScheduleProblem(parsed, timezonePlace);
    if (detail === null) throw new RoutineInputError(sourceText("error.backend.routineScheduleInvalid"));
    throw new RoutineInputError(sourceText("error.agent.routineScheduleArgumentsInvalid", { detail }));
  }
  if (value.kind === "interval" && intervalMinutes(value.amount, value.unit) < ROUTINE_MINIMUM_INTERVAL_MINUTES) {
    throw new RoutineInputError(
      `Routine intervals must be at least ${ROUTINE_MINIMUM_INTERVAL_MINUTES} minutes. Use ${ROUTINE_MINIMUM_INTERVAL_MINUTES} minutes or more, or a daily, weekly, or cron schedule.`,
    );
  }
  if (
    value.kind === "advanced" &&
    value.time.kind === "every" &&
    intervalMinutes(value.time.amount, value.time.unit) < ROUTINE_MINIMUM_INTERVAL_MINUTES
  ) {
    throw new RoutineInputError(
      `Routine intervals must be at least ${ROUTINE_MINIMUM_INTERVAL_MINUTES} minutes. Use ${ROUTINE_MINIMUM_INTERVAL_MINUTES} minutes or more, or a fixed time.`,
    );
  }
  return structuredClone(value);
}

function hasUnknownScheduleKeys(parsed: RoutineScheduleParse): boolean {
  return !parsed.success && parsed.error.issues.some((issue) => issue.code === "unrecognized_keys");
}

function hasTimezoneInsideSchedule(parsed: RoutineScheduleParse): boolean {
  return (
    !parsed.success &&
    parsed.error.issues.some(
      (issue) => issue.code === "unrecognized_keys" && issue.path.length === 0 && issue.keys.includes("timezone"),
    )
  );
}

function routineScheduleProblem(parsed: RoutineScheduleParse, timezonePlace: RoutineToolTimezonePlace): string | null {
  const problems = parsed.success
    ? // The schema checks the format of these values; `isRoutineSchedule` also checks that they exist.
      parsed.data.kind === "interval"
      ? ["schedule.anchorAt: Invalid date-time"]
      : parsed.data.kind === "once"
        ? ["schedule.date: Not a calendar date"]
        : []
    : parsed.error.issues.map((issue) => `${["schedule", ...issue.path.map(String)].join(".")}: ${issue.message}`);
  if (problems.length === 0) return null;
  const detail = `${problems.join("; ")}.`;
  const shortDetail = detail.length > 600 ? `${detail.slice(0, 597)}...` : detail;
  return hasTimezoneInsideSchedule(parsed) ? `${shortDetail} ${MISPLACED_TIMEZONE_HINT[timezonePlace]}` : shortDetail;
}

function intervalMinutes(amount: number, unit: "minutes" | "hours" | "days"): number {
  return unit === "minutes" ? amount : unit === "hours" ? amount * 60 : amount * 1440;
}

export function localTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export interface OpenBotToolResponse {
  success: boolean;
  contentItems: Array<{ type: "inputText"; text: string }>;
}

const ROUTINE_LIST_INSTRUCTION_PREVIEW = 1_000;

export const ROUTINE_LIST_TRUNCATION_NOTE =
  "A routine with instructionTruncated shows only the start of its instruction. Before you change that instruction, call list_routines with its routineId to get the full text: instruction in update_routine replaces the full saved text.";

export function routineListInstruction(instruction: string) {
  if (instruction.length <= ROUTINE_LIST_INSTRUCTION_PREVIEW) return { instruction };
  const end = /[\uD800-\uDBFF]/.test(instruction.charAt(ROUTINE_LIST_INSTRUCTION_PREVIEW - 1))
    ? ROUTINE_LIST_INSTRUCTION_PREVIEW - 1
    : ROUTINE_LIST_INSTRUCTION_PREVIEW;
  return {
    instruction: instruction.slice(0, end),
    instructionTruncated: true,
    instructionLength: instruction.length,
  } as const;
}

export function openBotToolResult(value: unknown): OpenBotToolResponse {
  return {
    success: true,
    contentItems: [{ type: "inputText", text: JSON.stringify(value) }],
  };
}

export function openBotToolFailure(message: string, details?: Readonly<Record<string, number>>): OpenBotToolResponse {
  return {
    success: false,
    contentItems: [{ type: "inputText", text: JSON.stringify({ ...details, error: message }) }],
  };
}
