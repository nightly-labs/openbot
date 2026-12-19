import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { isRoutineEndTime } from "@openbot/contracts/ipc";
import {
  type EventRoutineOwner,
  type EventRoutineRef,
  isEventRoutineOwner,
  isEventRoutineTriggerInput,
  type ListEventActivityInput,
  type ListEventRoutineRunsInput,
  type ListEventRoutinesInput,
  type SaveEventRoutineInput,
  type SetWebhookSecretInput,
  type WebhookDomainSettings,
} from "@openbot/contracts/ipc-events";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { WEBHOOK_DOMAIN_MAX_LENGTH } from "@openbot/contracts/team-protocol/webhook-domain-v1";
import { sourceText } from "@openbot/i18n/source";

const invalidEventInput = () => new Error(sourceText("error.backend.webhookSettingsInvalid"));

function requiredString(value: unknown, maximum: number): string {
  if (typeof value !== "string" || value.trim().length === 0 || value.length > maximum) throw invalidEventInput();
  return value;
}

function record(value: unknown): DynamicRecord {
  if (!isDynamicRecord(value)) throw invalidEventInput();
  return value;
}

function owner(value: unknown): EventRoutineOwner {
  if (!isEventRoutineOwner(value)) throw invalidEventInput();
  return { kind: value.kind, id: requiredString(value.id, 128) };
}

export function parseListEventRoutines(value: unknown): ListEventRoutinesInput {
  return { owner: owner(record(value).owner) };
}

export function parseEventRoutineRef(value: unknown): EventRoutineRef {
  const input = record(value);
  return { id: requiredString(input.id, 128), owner: owner(input.owner) };
}

export function parseSetWebhookSecret(value: unknown): SetWebhookSecretInput {
  const input = record(value);
  return { id: requiredString(input.id, 128), owner: owner(input.owner), secret: requiredString(input.secret, 1024) };
}

export function parseWebhookDomainSettings(value: unknown): WebhookDomainSettings {
  const input = record(value);
  return { domain: input.domain === null ? null : requiredString(input.domain, WEBHOOK_DOMAIN_MAX_LENGTH) };
}

export function parseSaveEventRoutine(value: unknown): SaveEventRoutineInput {
  const input = record(value);
  const { trigger } = input;
  if (!isEventRoutineTriggerInput(trigger)) throw invalidEventInput();
  if (typeof input.active !== "boolean") throw invalidEventInput();
  if (input.limitPolicy !== undefined && input.limitPolicy !== "wait" && input.limitPolicy !== "skip") {
    throw invalidEventInput();
  }
  if (input.missedPolicy !== undefined && input.missedPolicy !== "skip" && input.missedPolicy !== "run-once") {
    throw invalidEventInput();
  }
  if (input.runIn !== undefined && input.runIn !== "chat" && input.runIn !== "thread") throw invalidEventInput();
  return {
    ...(input.id === undefined ? {} : { id: requiredString(input.id, 128) }),
    owner: owner(input.owner),
    name: requiredString(input.name, 256),
    instruction: requiredString(input.instruction, 100_000),
    active: input.active,
    timezone: requiredString(input.timezone, 128),
    trigger:
      trigger.kind === "schedule"
        ? { kind: "schedule", schedule: trigger.schedule }
        : {
            kind: "webhook",
            eventType: trigger.eventType,
            filters: trigger.filters.map(({ pointer, value }) => ({ pointer, value })),
          },
    ...(input.limitPolicy === undefined ? {} : { limitPolicy: input.limitPolicy }),
    ...(input.missedPolicy === undefined ? {} : { missedPolicy: input.missedPolicy }),
    ...(input.runIn === undefined ? {} : { runIn: input.runIn }),
  };
}

export function parseLocalSaveEventRoutine(value: unknown): SaveEventRoutineInput {
  const parsed = parseSaveEventRoutine(value);
  const { endsAt } = record(value);
  if (endsAt === undefined) return parsed;
  if (endsAt === null || isRoutineEndTime(endsAt)) return { ...parsed, endsAt };
  throw new Error(sourceText("error.backend.routineEndTimeInvalid"));
}

export function parseListEventActivity(value: unknown): ListEventActivityInput {
  const input = record(value);
  const scope = { owner: owner(input.owner), routineId: requiredString(input.routineId, 128) };
  if (input.limit === undefined) return scope;
  if (typeof input.limit !== "number" || !Number.isSafeInteger(input.limit) || input.limit < 1 || input.limit > 500) {
    throw invalidEventInput();
  }
  return { ...scope, limit: input.limit };
}

export function parseListEventRoutineRuns(value: unknown): ListEventRoutineRunsInput {
  const input = record(value);
  const scope = { owner: owner(input.owner), routineId: requiredString(input.routineId, 128) };
  if (input.limit === undefined) return scope;
  if (
    typeof input.limit !== "number" ||
    !Number.isSafeInteger(input.limit) ||
    input.limit < 1 ||
    input.limit > INPUT_LIMITS.routineRunsPage
  ) {
    throw invalidEventInput();
  }
  return { ...scope, limit: input.limit };
}
