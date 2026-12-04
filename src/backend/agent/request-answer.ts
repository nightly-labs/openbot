import { type ConversationMessage, type ConversationSnapshot, isAgentAnswer } from "@openbot/contracts/ipc";
import type { DeliveryContext } from "../mailbox-store";
import { isNoUpdateAnswer } from "./routine-quiet-runs";

export function continuesRequest(deliveries: readonly DeliveryContext[], turnId: string): boolean {
  return (
    deliveries.length > 0 &&
    deliveries.every(({ planContinuation }) => planContinuation?.turnIds.some((id) => id !== turnId) === true)
  );
}

export function dropConfirmations(snapshot: ConversationSnapshot, turnId: string): boolean {
  const kept = snapshot.messages.filter(
    (message) => message.turnId !== turnId || !isAgentAnswer(message) || !isNoUpdateAnswer(message.text),
  );
  const dropped = kept.length < snapshot.messages.length;
  if (dropped) snapshot.messages.splice(0, snapshot.messages.length, ...kept);
  return dropped;
}

export function requestAnswer(
  turnIds: readonly string[],
  messagesOf: (turnId: string) => readonly ConversationMessage[],
  answerOf: (messages: readonly ConversationMessage[]) => ConversationMessage | undefined,
): string | null {
  const turnId = turnIds.at(-1);
  if (turnId === undefined) return null;
  return answerOf(messagesOf(turnId).filter((message) => message.turnId === turnId))?.text ?? null;
}
