import { NO_ANSWER_NOTICE_ITEM_TYPE } from "../ipc-conversation-events";
import type { ConversationMessage } from "../ipc-conversation-messages";
import { copyJsonValue } from "../json-value";
import { isDynamicRecord } from "../runtime-values";

export const STOPPED_NOTICE_TURN_CAPABILITY = "stopped-notice-turn-v1";

export type StoppedNoticeTurnJson =
  | string
  | number
  | boolean
  | null
  | StoppedNoticeTurnJson[]
  | { [key: string]: StoppedNoticeTurnJson };

function isNoticeWithTurn(value: { author?: unknown; itemType?: unknown; turnId?: unknown }): boolean {
  return value.author === "system" && value.itemType === NO_ANSWER_NOTICE_ITEM_TYPE && value.turnId !== undefined;
}

function hasNoticeWithTurn(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasNoticeWithTurn);
  if (!isDynamicRecord(value)) return false;
  return isNoticeWithTurn(value) || Object.values(value).some(hasNoticeWithTurn);
}

function withoutTurns(value: StoppedNoticeTurnJson): StoppedNoticeTurnJson {
  if (Array.isArray(value)) return value.map(withoutTurns);
  if (value === null || typeof value !== "object") return value;
  if (isNoticeWithTurn(value)) {
    const { turnId: _turnId, ...notice } = value;
    return notice;
  }
  const result: { [key: string]: StoppedNoticeTurnJson } = {};
  for (const [key, child] of Object.entries(value)) result[key] = withoutTurns(child);
  return result;
}

export function noticeTurnsForPeer<T>(value: T, capabilities: ReadonlySet<string>): T | StoppedNoticeTurnJson {
  if (capabilities.has(STOPPED_NOTICE_TURN_CAPABILITY) || !hasNoticeWithTurn(value)) return value;
  return withoutTurns(copyJsonValue(value));
}

export function noticeMessageForPeer(
  message: ConversationMessage,
  capabilities: ReadonlySet<string>,
): ConversationMessage {
  if (capabilities.has(STOPPED_NOTICE_TURN_CAPABILITY) || !isNoticeWithTurn(message)) return message;
  const { turnId: _turnId, ...notice } = message;
  return notice;
}
