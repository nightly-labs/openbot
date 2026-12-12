import { type AgentProviderId, isAgentProvider } from "./agent-providers";
import { isDynamicRecord, isString } from "./runtime-values";

export const MAX_SYSTEM_PROMPT_TEXT = 8_000;
export const MAX_SYSTEM_PROMPTS_TOTAL = 32_000;

export interface HostSystemPrompts {
  version: 1;
  enabled: boolean;
  providers: Partial<Record<AgentProviderId, string>>;
}

export const EMPTY_HOST_SYSTEM_PROMPTS: HostSystemPrompts = { version: 1, enabled: false, providers: {} };

export function isHostSystemPrompts(value: unknown): value is HostSystemPrompts {
  if (
    !isDynamicRecord(value) ||
    value.version !== 1 ||
    typeof value.enabled !== "boolean" ||
    !isDynamicRecord(value.providers)
  )
    return false;
  let total = 0;
  for (const [provider, text] of Object.entries(value.providers)) {
    if (!isAgentProvider(provider) || !isString(text) || text.length > MAX_SYSTEM_PROMPT_TEXT) return false;
    total += text.length;
  }
  return total <= MAX_SYSTEM_PROMPTS_TOTAL;
}

export function decodeHostSystemPrompts(value: unknown): HostSystemPrompts {
  if (!isHostSystemPrompts(value)) throw new Error("Invalid system prompts response.");
  return { version: 1, enabled: value.enabled, providers: { ...value.providers } };
}
