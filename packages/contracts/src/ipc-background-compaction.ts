import { isBoolean, isDynamicRecord } from "./runtime-values";

export interface BackgroundCompactionSetting {
  enabled: boolean;
}

export const DEFAULT_BACKGROUND_COMPACTION: BackgroundCompactionSetting = { enabled: false };

export function decodeBackgroundCompactionSetting(value: unknown): BackgroundCompactionSetting {
  if (!isDynamicRecord(value) || !isBoolean(value.enabled)) throw new Error("Invalid background compaction setting.");
  return { enabled: value.enabled };
}
