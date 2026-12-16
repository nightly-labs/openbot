import { INPUT_LIMITS } from "../input-limits";
import { isBoundedString } from "../ipc-bounded-values";
import { isDynamicRecord } from "../runtime-values";
import type { OptionalTeamEvent } from "./optional-events";
import type { TeamProtocolV8BaseJsonValue } from "./v8-base";

export const CONVERSATION_DELTA_ITEM_TYPE_CAPABILITY = "conversation-delta-item-type-v1";

function isDeltaItemType(value: unknown): value is string {
  return isBoundedString(value, INPUT_LIMITS.identifier);
}

export function withConversationDeltaItemType(
  projected: TeamProtocolV8BaseJsonValue,
  source: unknown,
  sending = false,
): TeamProtocolV8BaseJsonValue {
  if (!isDynamicRecord(projected) || projected.type !== "conversation-delta") return projected;
  if (!isDynamicRecord(source) || source.itemType === undefined) return projected;
  if (isDeltaItemType(source.itemType)) return { ...projected, itemType: source.itemType };
  if (sending) return projected;
  throw new Error("Invalid conversation delta item type.");
}

export function withAgentTaskDeltaItemType(
  event: OptionalTeamEvent,
  source: unknown,
  sending = false,
): OptionalTeamEvent {
  if (event.type !== "agent-task-conversation-delta") return event;
  if (!isDynamicRecord(source) || source.itemType === undefined) return event;
  if (isDeltaItemType(source.itemType)) return { ...event, itemType: source.itemType };
  if (sending) return event;
  throw new Error("Invalid agent task delta item type.");
}
