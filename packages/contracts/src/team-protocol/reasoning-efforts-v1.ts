import { type AgentReasoningEffort, isReasoningEffort, legacyReasoningEffort } from "../ipc-agent-identity";
import { copyJsonValue } from "../json-value";

export const TEAM_REASONING_EFFORTS_CAPABILITY = "reasoning-efforts-v1";

export const TEAM_REASONING_EFFORTS = [
  "none",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
  "ultra",
] as const satisfies readonly AgentReasoningEffort[];

export type TeamReasoningEffortJson =
  | string
  | number
  | boolean
  | null
  | TeamReasoningEffortJson[]
  | { [key: string]: TeamReasoningEffortJson };
type JsonValue = TeamReasoningEffortJson;

const EFFORT_FIELDS = new Set(["reasoningEffort", "defaultReasoningEffort", "supportedReasoningEfforts"]);

export type TeamReasoningEffortMapping = (effort: AgentReasoningEffort) => AgentReasoningEffort;

export function withLegacyReasoningEfforts<T>(value: T): T | JsonValue {
  return withMappedReasoningEfforts(value, legacyReasoningEffort);
}

export function withMappedReasoningEfforts<T>(value: T, mapping: TeamReasoningEffortMapping): T | JsonValue {
  if (!hasMappedReasoningEffort(value, "", mapping)) return value;
  const json: JsonValue = copyJsonValue(value);
  return mappedEfforts(json, mapping);
}

function hasMappedReasoningEffort(value: unknown, key: string, mapping: TeamReasoningEffortMapping): boolean {
  if (EFFORT_FIELDS.has(key)) {
    const levels = Array.isArray(value) ? value : [value];
    return levels.some((level) => isReasoningEffort(level) && mapping(level) !== level);
  }
  if (Array.isArray(value)) return value.some((item) => hasMappedReasoningEffort(item, "", mapping));
  if (value === null || typeof value !== "object") return false;
  return Object.entries(value).some(([field, child]) => hasMappedReasoningEffort(child, field, mapping));
}

function mappedEfforts(value: JsonValue, mapping: TeamReasoningEffortMapping, key = ""): JsonValue {
  if (Array.isArray(value)) {
    if (key !== "supportedReasoningEfforts") return value.map((item) => mappedEfforts(item, mapping));
    const levels = value.map((item) => (isReasoningEffort(item) ? mapping(item) : item));
    return levels.filter((level, index) => levels.indexOf(level) === index);
  }
  if (typeof value === "string") {
    return (key === "reasoningEffort" || key === "defaultReasoningEffort") && isReasoningEffort(value)
      ? mapping(value)
      : value;
  }
  if (value === null || typeof value !== "object") return value;
  const result: { [key: string]: JsonValue } = {};
  for (const [field, child] of Object.entries(value)) result[field] = mappedEfforts(child, mapping, field);
  return result;
}
