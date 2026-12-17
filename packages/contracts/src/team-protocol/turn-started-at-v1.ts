import { isBoundedString } from "../ipc-bounded-values";
import { isDynamicRecord, isString, isValueArray } from "../runtime-values";
import type { TeamProtocolV7BaseJsonObject, TeamProtocolV7BaseJsonValue } from "./v7-base";

export const TEAM_TURN_STARTED_AT_CAPABILITY = "turn-started-at-v1";

function turnStartsById(source: unknown): Map<string, string> {
  const starts = new Map<string, string>();
  if (!isDynamicRecord(source)) return starts;
  const fromMessages = isValueArray(source.messages) ? source.messages : [];
  const fromReferences = isDynamicRecord(source.references) ? Object.values(source.references) : [];
  for (const message of [...fromMessages, ...fromReferences]) {
    if (!isDynamicRecord(message) || message.turnStartedAt === undefined || !isString(message.id)) continue;
    if (!isBoundedString(message.turnStartedAt, 160)) throw new Error("Invalid conversation turn start.");
    starts.set(message.id, message.turnStartedAt);
  }
  return starts;
}

export function withConversationTurnStarts(
  projected: TeamProtocolV7BaseJsonValue,
  source: unknown,
): TeamProtocolV7BaseJsonValue {
  if (!isDynamicRecord(projected)) return projected;
  const starts = turnStartsById(source);
  if (starts.size === 0) return projected;
  const withStart = (message: TeamProtocolV7BaseJsonValue): TeamProtocolV7BaseJsonValue => {
    if (!isDynamicRecord(message) || !isString(message.id)) return message;
    const startedAt = starts.get(message.id);
    return startedAt === undefined ? message : { ...message, turnStartedAt: startedAt };
  };
  const result: TeamProtocolV7BaseJsonObject = { ...projected };
  if (Array.isArray(result.messages)) result.messages = result.messages.map(withStart);
  if (isDynamicRecord(result.references)) {
    result.references = Object.fromEntries(
      Object.entries(result.references).map(([id, value]) => [id, withStart(value)]),
    );
  }
  return result;
}
