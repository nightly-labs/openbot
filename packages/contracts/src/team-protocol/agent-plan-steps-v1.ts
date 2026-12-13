import { isIdentifier } from "../ipc-bounded-values";
import { CONVERSATION_PLAN_STEP_LIMIT } from "../ipc-conversation-plan";
import { copyJsonArray } from "../json-value";
import { isDynamicRecord } from "../runtime-values";
import type { TeamProtocolV8BaseJsonObject, TeamProtocolV8BaseJsonValue } from "./v8-base";

export const AGENT_PLAN_STEPS_CAPABILITY = "agent-plan-steps-v1";

const ENTRY_KEYS = ["botId", "turnId", "current", "total"] as const;

function isJsonObject(value: TeamProtocolV8BaseJsonValue | undefined): value is TeamProtocolV8BaseJsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isStepCount(value: TeamProtocolV8BaseJsonValue | undefined): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= CONVERSATION_PLAN_STEP_LIMIT;
}

function isV1Entry(entry: TeamProtocolV8BaseJsonValue): boolean {
  return (
    isJsonObject(entry) &&
    isIdentifier(entry.botId) &&
    isIdentifier(entry.turnId) &&
    isStepCount(entry.current) &&
    isStepCount(entry.total) &&
    entry.current <= entry.total
  );
}

function v1Entries(entries: unknown, sending: boolean): TeamProtocolV8BaseJsonValue {
  if (!Array.isArray(entries)) throw new Error("Invalid plan steps.");
  const json: TeamProtocolV8BaseJsonValue[] = copyJsonArray(entries);
  const projected = json.map((entry) => {
    if (!isJsonObject(entry)) return entry;
    const picked: TeamProtocolV8BaseJsonObject = {};
    for (const key of ENTRY_KEYS) if (entry[key] !== undefined) picked[key] = entry[key];
    return picked;
  });
  return sending ? projected.filter(isV1Entry) : projected;
}

export function withRuntimeSnapshotPlanSteps(
  projected: TeamProtocolV8BaseJsonValue,
  source: unknown,
  sending = false,
): TeamProtocolV8BaseJsonValue {
  if (!isDynamicRecord(projected) || projected.type !== "runtime-snapshot" || !isDynamicRecord(source)) {
    return projected;
  }
  const snapshot = projected.snapshot;
  const fromSnapshot = source.snapshot;
  if (!isDynamicRecord(snapshot) || !isDynamicRecord(fromSnapshot) || fromSnapshot.planSteps === undefined) {
    return projected;
  }
  return {
    ...projected,
    snapshot: { ...snapshot, planSteps: v1Entries(fromSnapshot.planSteps, sending) },
  };
}
