import type { AgentProviderId } from "./agent-providers";
import { isClaudeCompactWindowTokens } from "./ipc-claude-compact-window";
import { isDynamicRecord, isOneOf } from "./runtime-values";

export const CONTEXT_COMPACTION_SIZE_PROVIDERS = [
  "claude",
  "codex",
  "opencode",
  "antigravity",
  "pi",
  "inception",
  "deepseek",
  "openrouter",
  "martllm",
] as const satisfies readonly AgentProviderId[];

export type ContextCompactionSizeProvider = (typeof CONTEXT_COMPACTION_SIZE_PROVIDERS)[number];

export const DEFAULT_CONTEXT_COMPACTION_SIZE = 200_000;

export interface ContextCompactionSize {
  provider: ContextCompactionSizeProvider;
  tokens: number | null;
}

export interface ContextCompactionSizes {
  sizes: ContextCompactionSize[];
}

export interface ContextCompactionSizeUpdate {
  provider: ContextCompactionSizeProvider;
  tokens: number | null;
}

export function isContextCompactionSizeProvider(value: unknown): value is ContextCompactionSizeProvider {
  return isOneOf(CONTEXT_COMPACTION_SIZE_PROVIDERS, value);
}

export function contextCompactionSizeOf(
  sizes: ContextCompactionSizes | null | undefined,
  provider: string,
): number | null | undefined {
  return sizes?.sizes.find((size) => size.provider === provider)?.tokens;
}

export function decodeContextCompactionSizeUpdate(value: unknown): ContextCompactionSizeUpdate {
  if (
    !isDynamicRecord(value) ||
    !isContextCompactionSizeProvider(value.provider) ||
    !isClaudeCompactWindowTokens(value.tokens)
  )
    throw new Error("Invalid context compaction size.");
  return { provider: value.provider, tokens: value.tokens };
}

export function decodeContextCompactionSizes(value: unknown): ContextCompactionSizes {
  if (!isDynamicRecord(value) || !Array.isArray(value.sizes)) throw new Error("Invalid context compaction sizes.");
  const sizes: ContextCompactionSize[] = [];
  for (const item of value.sizes) {
    if (!isDynamicRecord(item) || !isClaudeCompactWindowTokens(item.tokens))
      throw new Error("Invalid context compaction sizes.");
    if (isContextCompactionSizeProvider(item.provider)) sizes.push({ provider: item.provider, tokens: item.tokens });
  }
  return { sizes };
}
