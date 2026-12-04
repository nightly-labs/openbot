import type { ConversationMessage, QueueDelivery } from "@openbot/contracts/ipc";
import { speechTextFromMarkdown } from "@openbot/contracts/speech-text";

export type LiveConversationPhase = "starting" | "listening" | "sending" | "thinking" | "speaking" | "offline";

const PART_LENGTHS = [25, 60, 110, 160] as const;
const SENTENCE = /[^.!?…。！？]+(?:[.!?…。！？]+|$)/gu;

function partLength(index: number): number {
  return PART_LENGTHS[Math.min(index, PART_LENGTHS.length - 1)] ?? 160;
}

export function liveReplyTurn(
  messages: readonly ConversationMessage[],
  deliveries: readonly Pick<QueueDelivery, "messageId" | "turnId">[],
  messageId: string,
): string | null {
  const index = messages.findIndex((message) => message.id === messageId);
  const own = messages[index]?.turnId;
  if (own) return own;
  const delivery = deliveries.find((item) => item.messageId === messageId);
  if (delivery) return delivery.turnId;
  if (index < 0) return null;
  return messages.slice(index + 1).find((message) => message.author === "assistant" && message.turnId)?.turnId ?? null;
}

export function liveSpeechParts(markdown: string, maximumLength: number, finished: boolean): string[] {
  const sentences = (speechTextFromMarkdown(markdown).match(SENTENCE) ?? [])
    .map((sentence) => sentence.trim())
    .filter(Boolean);
  const parts: string[] = [];
  let current = "";
  for (const piece of finished ? sentences : sentences.slice(0, -1)) {
    current = current ? `${current} ${piece}` : piece;
    if (current.length >= partLength(parts.length)) {
      parts.push(current);
      current = "";
    }
  }
  if (current && finished) parts.push(current);
  return parts.flatMap((part) => splitAt(part, maximumLength));
}

function splitAt(text: string, limit: number): string[] {
  const pieces: string[] = [];
  let rest = text;
  while (rest.length > limit) {
    const space = rest.lastIndexOf(" ", limit);
    const cut = space > limit / 2 ? space : limit;
    pieces.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) pieces.push(rest);
  return pieces;
}
