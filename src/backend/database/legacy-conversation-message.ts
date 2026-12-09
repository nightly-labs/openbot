import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type { ConversationMessage } from "@openbot/contracts/ipc";
import {
  isAttachmentSummary,
  isConversationMessage,
  isConversationReaction,
  isConversationTurnTrace,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isBoolean, isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";

const LEGACY_MESSAGE_KEYS: Readonly<Record<string, string>> = {
  botId: "agentId",
  recipientBotId: "recipientAgentId",
  recipientBotIds: "recipientAgentIds",
  senderBotId: "senderAgentId",
};

export function currentConversationMessage(value: unknown): ConversationMessage | null {
  if (isDynamicRecord(value) && value.senderBotId === undefined && isConversationMessage(value)) return value;
  const current = normalizedMessage(value);
  return isConversationMessage(current) ? current : null;
}

const PRESERVED_MESSAGE_KEYS = [
  "turnId",
  "itemType",
  "source",
  "senderAgentId",
  "senderMember",
  "replyToMessageId",
  "attachments",
  "voiceRecording",
  "delivery",
  "steered",
  "exchange",
  "reaction",
  "reactions",
  "routine",
  "imageGeneration",
  "videoGeneration",
  "questionPrompt",
  "plan",
  "subagents",
  "memoryChanges",
  "instructionsChange",
  "skillSuggestion",
  "uiBlock",
  "nearPayment",
  "trace",
] as const;

export interface PreservedConversationMessage {
  message: ConversationMessage;
  changed: boolean;
}

export function preservedConversationMessage(value: unknown): PreservedConversationMessage | null {
  const current = currentConversationMessage(value);
  if (current) return { message: current, changed: false };
  const normalized = normalizedMessage(value);
  if (!isDynamicRecord(normalized)) return null;
  const core = coreMessage(normalized);
  if (!isConversationMessage(core)) return null;
  let message = core;
  for (const key of PRESERVED_MESSAGE_KEYS) message = withPreservedPart(message, normalized, key);
  return { message, changed: true };
}

function normalizedMessage(value: unknown): JsonValue {
  return withoutInvalidTrace(withRoutineNameInLimit(withoutEmptyReplyIds(toCurrentKeys(value))));
}

function coreMessage(record: DynamicRecord): {
  id: unknown;
  author: unknown;
  text: unknown;
  createdAt: unknown;
  status: string;
} {
  const status = record.status;
  return {
    id: record.id,
    author: record.author === "bot" ? "agent" : record.author,
    text: record.text,
    createdAt: isString(record.createdAt) ? record.createdAt.slice(0, 160) : record.createdAt,
    status:
      status === "streaming" || status === "completed" || status === "failed" || status === "interrupted"
        ? status
        : "interrupted",
  };
}

function withPreservedPart(
  message: ConversationMessage,
  record: DynamicRecord,
  key: (typeof PRESERVED_MESSAGE_KEYS)[number],
): ConversationMessage {
  const value = record[key];
  if (value === undefined) return message;
  if (key === "attachments" && Array.isArray(value)) {
    const kept = value.filter(isAttachmentSummary).slice(0, INPUT_LIMITS.attachments);
    if (kept.length === 0) return message;
    const trial = { ...message, attachments: kept };
    return isConversationMessage(trial) ? trial : message;
  }
  if (key === "reactions" && Array.isArray(value)) {
    const kept = value.filter(isConversationReaction).slice(0, INPUT_LIMITS.teamMembers);
    if (kept.length === 0) return message;
    const trial = { ...message, reactions: kept };
    return isConversationMessage(trial) ? trial : message;
  }
  if (key === "voiceRecording") {
    if (!isAttachmentSummary(value)) return message;
    const trial = { ...message, voiceRecording: value };
    return isConversationMessage(trial) ? trial : message;
  }
  const trial = { ...message, [key]: value };
  return isConversationMessage(trial) ? trial : message;
}

function withoutInvalidTrace(value: JsonValue): JsonValue {
  if (!isDynamicRecord(value) || value.trace === undefined || isConversationTurnTrace(value.trace)) return value;
  const { trace: _dropped, ...message } = value;
  return message;
}

function withoutEmptyReplyIds(value: JsonValue): JsonValue {
  if (!isDynamicRecord(value)) return value;
  const { exchange } = value;
  return {
    ...value,
    ...(value.replyToMessageId === "" ? { replyToMessageId: null } : {}),
    ...(isDynamicRecord(exchange) && exchange.replyToMessageId === ""
      ? { exchange: { ...exchange, replyToMessageId: null } }
      : {}),
  };
}

function withRoutineNameInLimit(value: JsonValue): JsonValue {
  if (!isDynamicRecord(value) || !isDynamicRecord(value.routine) || !isString(value.routine.name)) return value;
  return { ...value, routine: { ...value.routine, name: routineNameInLimit(value.routine.name) } };
}

export function routineNameInLimit(name: string): string {
  if (name.length <= INPUT_LIMITS.routineName) return name;
  const start = name.slice(0, INPUT_LIMITS.routineName);
  const last = start.charCodeAt(start.length - 1);
  return last >= 0xd800 && last <= 0xdbff ? start.slice(0, -1) : start;
}

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

function toCurrentKeys(value: unknown): JsonValue {
  if (Array.isArray(value)) return value.map(toCurrentKeys);
  if (isDynamicRecord(value)) {
    const result: Record<string, JsonValue> = {};
    for (const [key, entry] of Object.entries(value)) {
      const current = LEGACY_MESSAGE_KEYS[key] ?? key;
      if (current !== key && value[current] !== undefined) continue;
      result[current] = key === "kind" && entry === "bot" ? "agent" : toCurrentKeys(entry);
    }
    return result;
  }
  return isString(value) || isNumber(value) || isBoolean(value) ? value : null;
}
