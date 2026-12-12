import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  ROUTINE_CHECK_SCRIPT_NAME_LIMIT,
  ROUTINE_LIMIT_POLICIES,
  ROUTINE_MISSED_POLICIES,
  ROUTINE_RUN_PLACES,
} from "@openbot/contracts/ipc";
import { z } from "zod";
import { WEBHOOK_EVENT_TYPE_MAX_LENGTH, WEBHOOK_FILTERS_LIMIT } from "./webhook-trigger";

const ROUTINE_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const routineTimeSchema = z.string().regex(ROUTINE_TIME_PATTERN).describe("Local time in HH:mm format.");
const routineDaySelectionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("every-day") }).strict(),
  z.object({ kind: z.literal("days-of-week"), days: z.array(z.number().int().min(0).max(6)).min(1) }).strict(),
  z.object({ kind: z.literal("days-of-month"), days: z.array(z.number().int().min(1).max(31)).min(1) }).strict(),
]);
const routineTimeSelectionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("at-time"), time: routineTimeSchema }).strict(),
  z
    .object({
      kind: z.literal("every"),
      amount: z.number().int().min(1).max(100_000),
      unit: z.enum(["minutes", "hours"]),
    })
    .strict(),
]);

export const routineScheduleZodSchema = z
  .discriminatedUnion("kind", [
    z.object({ kind: z.literal("hourly"), minute: z.number().int().min(0).max(59) }).strict(),
    z.object({ kind: z.literal("daily"), time: routineTimeSchema }).strict(),
    z.object({ kind: z.literal("weekdays"), time: routineTimeSchema }).strict(),
    z.object({ kind: z.literal("weekly"), weekday: z.number().int().min(0).max(6), time: routineTimeSchema }).strict(),
    z.object({ kind: z.literal("monthly"), day: z.number().int().min(1).max(31), time: routineTimeSchema }).strict(),
    z
      .object({
        kind: z.literal("interval"),
        amount: z.number().int().min(1).max(100_000),
        unit: z.enum(["minutes", "hours", "days"]),
        anchorAt: z.string().describe("An ISO 8601 date-time anchoring the interval."),
      })
      .strict(),
    z
      .object({
        kind: z.literal("advanced"),
        months: z.array(z.number().int().min(1).max(12)).min(1),
        days: routineDaySelectionSchema,
        time: routineTimeSelectionSchema,
      })
      .strict(),
    z.object({ kind: z.literal("custom"), expression: z.string().min(1).max(INPUT_LIMITS.routineCron) }).strict(),
    z
      .object({
        kind: z.literal("once"),
        date: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .describe("Local date in YYYY-MM-DD format."),
        time: routineTimeSchema,
      })
      .strict()
      .describe(
        "One run at this local date and time, such as a reminder. The routine then pauses and does not repeat.",
      ),
  ])
  .describe("Routine schedule. Weekdays use 0 for Sunday through 6 for Saturday; clock values use HH:mm local time.");

export const ROUTINE_INSTRUCTION_RULE =
  "Each run starts a new session that sees only the newest chat messages, so write an instruction that a reader with no chat can follow. Name the service and the tool to use, such as openbot_browser for a website with the site and its signed-in tab, or the MCP tool or teammate. Also name the account, the steps, what to report and where, and when to report nothing. Do not write 'as before' or refer to the chat. A run cannot create, change, or delete routines; a timed run of an agent's own routine can still pause that routine when its task says to stop. So do not put a routine change in the instruction: make the routines now, or tell the user that a run cannot make them.";

export const routineInstructionZodSchema = z
  .string()
  .min(1)
  .max(INPUT_LIMITS.routineInstruction)
  .describe(`What each run does. ${ROUTINE_INSTRUCTION_RULE}`);

export const routineLimitPolicyZodSchema = z
  .enum(ROUTINE_LIMIT_POLICIES)
  .describe(
    "What a run does while the agent's provider account is at its usage limit: wait runs it after the reset, skip drops it. New routines use wait. A one-time schedule always uses wait.",
  );

const ROUTINE_MISSED_POLICY_MEANING =
  "What the routine does with occurrences that came due while OpenBot or its server was off: skip records and drops them, run-once runs the newest one when OpenBot starts and records the others.";

export const routineMissedPolicyZodSchema = z
  .enum(ROUTINE_MISSED_POLICIES)
  .describe(
    `${ROUTINE_MISSED_POLICY_MEANING} With no value, a one-time schedule uses run-once and other schedules use skip.`,
  );

export const routineMissedPolicyUpdateZodSchema = z
  .enum(ROUTINE_MISSED_POLICIES)
  .describe(ROUTINE_MISSED_POLICY_MEANING);

export const routineRunPlaceZodSchema = z
  .enum(ROUTINE_RUN_PLACES)
  .describe("chat (default) or the routine's own thread. Use thread only when the user asks.");

const ROUTINE_CHECK_SCRIPT_RULE =
  'Executable in your workspace scripts folder. It runs before each scheduled run; a last output line {"wakeAgent": false} skips the turn. Own routines only.';

const routineCheckScriptNameZodSchema = z
  .string()
  .min(1)
  .max(ROUTINE_CHECK_SCRIPT_NAME_LIMIT)
  .regex(/^[A-Za-z0-9_][A-Za-z0-9._-]*$/u);

export const routineCheckScriptZodSchema = routineCheckScriptNameZodSchema.describe(ROUTINE_CHECK_SCRIPT_RULE);

export const routineCheckScriptUpdateZodSchema = routineCheckScriptNameZodSchema
  .or(z.literal(""))
  .nullable()
  .describe("checkScript of create_routine. null removes it.");

export const webhookEventTypeZodSchema = z
  .string()
  .min(1)
  .max(WEBHOOK_EVENT_TYPE_MAX_LENGTH)
  .nullable()
  .describe(
    'Only a request whose body "type" equals this value starts the routine. Null or omitted accepts every type.',
  );

export const webhookFiltersZodSchema = z
  .array(
    z
      .object({
        pointer: z
          .string()
          .max(2048)
          .describe('A JSON Pointer into the request "data", such as /repository/name. "" selects all of "data".'),
        value: z.union([z.string(), z.number(), z.boolean(), z.null()]),
      })
      .strict(),
  )
  .max(WEBHOOK_FILTERS_LIMIT)
  .describe("A request starts the routine only when every filter matches. Omit for no filter.");
