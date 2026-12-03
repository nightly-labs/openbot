import { CHAT_VISUAL_ITEM_TYPE_PREFIX } from "./chat-visual";
import { type DynamicRecord, isDynamicRecord } from "./runtime-values";

export const A2UI_ITEM_TYPE = `${CHAT_VISUAL_ITEM_TYPE_PREFIX}a2ui`;
export const A2UI_MIME_TYPE = "application/json";
export const A2UI_PAYLOAD_LIMIT = 256_000;
export const A2UI_MESSAGE_LIMIT = 500;

export function a2uiReply<Attachment extends { mimeType: string }>(message: {
  itemType?: string | null | undefined;
  attachments?: readonly Attachment[] | null | undefined;
}): Attachment | null {
  if (message.itemType !== A2UI_ITEM_TYPE || message.attachments?.length !== 1) return null;
  return message.attachments[0] ?? null;
}

function isA2uiMessages(value: unknown): value is DynamicRecord[] {
  return Array.isArray(value) && value.length <= A2UI_MESSAGE_LIMIT && value.every(isDynamicRecord);
}

export function parseA2uiMessages(text: string): DynamicRecord[] | null {
  if (text.length > A2UI_PAYLOAD_LIMIT) return null;
  try {
    const value = JSON.parse(text);
    return isA2uiMessages(value) ? value : null;
  } catch {
    return null;
  }
}
