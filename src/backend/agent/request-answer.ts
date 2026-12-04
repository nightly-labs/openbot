import {
  type ConversationMessage,
  type ConversationSnapshot,
  isAgentAnswer,
  ROUTINE_QUIET_ANSWER_ITEM_TYPE,
} from "@openbot/contracts/ipc";
import type { DeliveryContext } from "../mailbox-store";
import { isNoUpdateAnswer } from "./routine-quiet-runs";

export function continuesRequest(deliveries: readonly DeliveryContext[], turnId: string): boolean {
  return (
    deliveries.length > 0 &&
    deliveries.every(({ planContinuation }) => planContinuation?.turnIds.some((id) => id !== turnId) === true)
  );
}

export function hideConfirmations(snapshot: ConversationSnapshot, turnId: string): boolean {
  let hidden = false;
  for (const [index, message] of snapshot.messages.entries()) {
    if (message.turnId !== turnId || !isAgentAnswer(message) || !isNoUpdateAnswer(message.text)) continue;
    snapshot.messages[index] = { ...message, itemType: ROUTINE_QUIET_ANSWER_ITEM_TYPE };
    hidden = true;
  }
  return hidden;
}

function confirmsEarlierAnswer(messages: readonly ConversationMessage[], turnId: string): boolean {
  return messages.some(
    (message) =>
      message.turnId === turnId &&
      message.itemType === ROUTINE_QUIET_ANSWER_ITEM_TYPE &&
      isNoUpdateAnswer(message.text),
  );
}

export function requestAnswer(
  turnIds: readonly string[],
  messagesOf: (turnId: string) => readonly ConversationMessage[],
  answerOf: (messages: readonly ConversationMessage[]) => ConversationMessage | undefined,
): string | null {
  for (let index = turnIds.length - 1; index >= 0; index -= 1) {
    const turnId = turnIds[index];
    if (turnId === undefined) return null;
    const messages = messagesOf(turnId).filter((message) => message.turnId === turnId);
    if (index > 0 && confirmsEarlierAnswer(messages, turnId)) continue;
    return answerOf(messages)?.text ?? null;
  }
  return null;
}
