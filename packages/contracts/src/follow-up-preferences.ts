import { integerInRange, isBoundedString } from "./ipc-bounded-values";
import { isBoolean, isDynamicRecord, isOneOf } from "./runtime-values";

export const FOLLOW_UP_TOPICS = ["commitment", "waiting", "goal", "idea"] as const;
export type FollowUpTopic = (typeof FOLLOW_UP_TOPICS)[number];

export interface FollowUpPreferences {
  revision: number;
  enabled: boolean;
  topics: FollowUpTopic[];
  timezone: string;
  startHour: number;
  endHour: number;
  alerts: boolean;
}

export function defaultFollowUpPreferences(timezone: string): FollowUpPreferences {
  return {
    revision: 0,
    enabled: true,
    topics: ["commitment", "waiting", "goal"],
    timezone,
    startHour: 9,
    endHour: 19,
    alerts: true,
  };
}

export function isFollowUpZone(zone: unknown): zone is string {
  if (!isBoundedString(zone, 80) || !zone) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

export function isFollowUpPreferences(value: unknown): value is FollowUpPreferences {
  return (
    isDynamicRecord(value) &&
    Object.keys(value).length === 7 &&
    integerInRange(value.revision, 0, Number.MAX_SAFE_INTEGER - 1) &&
    isBoolean(value.enabled) &&
    Array.isArray(value.topics) &&
    value.topics.length > 0 &&
    value.topics.length <= FOLLOW_UP_TOPICS.length &&
    value.topics.every((topic) => isOneOf(FOLLOW_UP_TOPICS, topic)) &&
    new Set(value.topics).size === value.topics.length &&
    isFollowUpZone(value.timezone) &&
    integerInRange(value.startHour, 0, 23) &&
    integerInRange(value.endHour, 1, 24) &&
    value.startHour < value.endHour &&
    isBoolean(value.alerts)
  );
}

export function decodeFollowUpPreferences(value: unknown): { followUpPreferences?: FollowUpPreferences | null } {
  if (value === undefined) return {};
  if (value !== null && !isFollowUpPreferences(value)) throw new Error("Invalid personal follow-up preferences.");
  return { followUpPreferences: value };
}
