import { isBoolean, isDynamicRecord } from "./runtime-values";

export interface PromptSuggestionsSetting {
  enabled: boolean;
}

export const DEFAULT_PROMPT_SUGGESTIONS: PromptSuggestionsSetting = { enabled: true };

export const PROMPT_SUGGESTION_MAX_LENGTH = 500;

export function decodePromptSuggestionsSetting(value: unknown): PromptSuggestionsSetting {
  if (!isDynamicRecord(value) || !isBoolean(value.enabled)) throw new Error("Invalid prompt suggestions setting.");
  return { enabled: value.enabled };
}
