import { type AgentModelChoice, isAgentModelChoice } from "./ipc-agents";
import { isIdentifier } from "./ipc-bounded-values";
import { isDynamicRecord } from "./runtime-values";

export const TURN_RETRY_MODEL_LIMIT = 4;
const TURN_RETRY_ATTEMPT_LIMIT = 1_000;

export interface TurnRetryWait {
  attempt: number;
  maxAttempts: number;
  nextAttemptAt: number;
  startedAt: number;
}

export interface TurnRetryOffer {
  turnId: string;
  attempts: number;
  models: AgentModelChoice[];
}

export interface RetryTurnInput {
  agentId: string;
  turnId: string;
  model?: AgentModelChoice | undefined;
}

function isAttemptCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1 && value <= TURN_RETRY_ATTEMPT_LIMIT;
}

function isEpochMs(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

export function isTurnRetryWait(value: unknown): value is TurnRetryWait {
  return (
    isDynamicRecord(value) &&
    isAttemptCount(value.attempt) &&
    isAttemptCount(value.maxAttempts) &&
    isEpochMs(value.nextAttemptAt) &&
    isEpochMs(value.startedAt) &&
    value.startedAt <= value.nextAttemptAt
  );
}

export function isTurnRetryOffer(value: unknown): value is TurnRetryOffer {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.turnId) &&
    isAttemptCount(value.attempts) &&
    Array.isArray(value.models) &&
    value.models.length <= TURN_RETRY_MODEL_LIMIT &&
    value.models.every(isAgentModelChoice)
  );
}
