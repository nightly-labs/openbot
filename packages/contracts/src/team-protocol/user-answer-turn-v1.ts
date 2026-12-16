import { isDynamicRecord, isString } from "../runtime-values";

export const USER_ANSWER_TURN_CAPABILITY = "user-answer-turn-v1";

export interface UserAnswerTurnCompletedEvent {
  type: "user-answer-turn-completed";
  agentId: string;
  threadId: string;
  turnId: string;
  status: string;
}

export function userAnswerTurnEvent(value: unknown): UserAnswerTurnCompletedEvent | null {
  if (!isDynamicRecord(value) || value.type !== "user-answer-turn-completed") return null;
  if (!isString(value.agentId) || !isString(value.threadId) || !isString(value.turnId) || !isString(value.status))
    throw new Error("Invalid user answer turn completion.");
  return {
    type: "user-answer-turn-completed",
    agentId: value.agentId,
    threadId: value.threadId,
    turnId: value.turnId,
    status: value.status,
  };
}

export function userAnswerTurnToCurrent(event: UserAnswerTurnCompletedEvent) {
  return {
    type: "turn-completed" as const,
    agentId: event.agentId,
    threadId: event.threadId,
    turnId: event.turnId,
    status: event.status,
    origin: "agent" as const,
    answersUser: true as const,
  };
}
