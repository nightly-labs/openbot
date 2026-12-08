import { isIdentifier } from "../ipc-bounded-values";
import { isDynamicRecord } from "../runtime-values";
import type { TeamProtocolV8BaseJsonObject, TeamProtocolV8BaseJsonValue } from "./v8-base";

export const AGENT_CHANNEL_TURNS_CAPABILITY = "agent-channel-turns-v1";

const ENTRY_KEYS = ["botId", "channelId", "threadId", "turnId"] as const;

function isJsonObject(value: TeamProtocolV8BaseJsonValue | undefined): value is TeamProtocolV8BaseJsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isV1Entry(entry: TeamProtocolV8BaseJsonValue): boolean {
  return (
    isJsonObject(entry) &&
    isIdentifier(entry.botId) &&
    isIdentifier(entry.channelId) &&
    isIdentifier(entry.threadId) &&
    isIdentifier(entry.turnId)
  );
}

function v1Entries(entries: unknown, sending: boolean): TeamProtocolV8BaseJsonValue {
  if (!Array.isArray(entries)) throw new Error("Invalid channel turns.");
  const json: TeamProtocolV8BaseJsonValue[] = JSON.parse(JSON.stringify(entries));
  const projected = json.map((entry) => {
    if (!isJsonObject(entry)) return entry;
    const picked: TeamProtocolV8BaseJsonObject = {};
    for (const key of ENTRY_KEYS) if (entry[key] !== undefined) picked[key] = entry[key];
    return picked;
  });
  return sending ? projected.filter(isV1Entry) : projected;
}

export function withRuntimeSnapshotChannelTurns(
  projected: TeamProtocolV8BaseJsonValue,
  source: unknown,
  sending = false,
): TeamProtocolV8BaseJsonValue {
  if (!isDynamicRecord(projected) || projected.type !== "runtime-snapshot" || !isDynamicRecord(source)) {
    return projected;
  }
  const snapshot = projected.snapshot;
  const fromSnapshot = source.snapshot;
  if (!isDynamicRecord(snapshot) || !isDynamicRecord(fromSnapshot) || fromSnapshot.channelTurns === undefined) {
    return projected;
  }
  return {
    ...projected,
    snapshot: { ...snapshot, channelTurns: v1Entries(fromSnapshot.channelTurns, sending) },
  };
}
