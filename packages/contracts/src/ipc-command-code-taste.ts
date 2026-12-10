import { isBoolean, isDynamicRecord } from "./runtime-values";

export interface CommandCodeTasteLearningSetting {
  enabled: boolean;
}

export const DEFAULT_COMMAND_CODE_TASTE_LEARNING: CommandCodeTasteLearningSetting = { enabled: true };

export function decodeCommandCodeTasteLearningSetting(value: unknown): CommandCodeTasteLearningSetting {
  if (!isDynamicRecord(value) || !isBoolean(value.enabled))
    throw new Error("Invalid Command Code taste learning setting.");
  return { enabled: value.enabled };
}
