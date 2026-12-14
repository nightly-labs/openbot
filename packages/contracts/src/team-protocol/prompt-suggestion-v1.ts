import { type AgentEvent, isAgentEvent } from "../ipc-agent-events";
import type { PromptSuggestionsSetting } from "../ipc-prompt-suggestions";
import { isBoolean, isDynamicRecord } from "../runtime-values";
import { adminRoute, boolean, empty, fields, type OptionalRouteCodec } from "./admin-wire";

export const PROMPT_SUGGESTION_CAPABILITY = "prompt-suggestion-v1";

export const PROMPT_SUGGESTION_ROUTES = {
  settings: "/v1/admin/host/prompt-suggestions",
  update: "/v1/admin/host/prompt-suggestions/update",
} as const;

const snapshot = fields({ enabled: boolean });

export const PROMPT_SUGGESTION_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [PROMPT_SUGGESTION_ROUTES.settings, adminRoute(empty, snapshot)],
  [PROMPT_SUGGESTION_ROUTES.update, adminRoute(snapshot, snapshot)],
]);

export function decodePromptSuggestionsResponse(value: unknown): PromptSuggestionsSetting {
  if (!isDynamicRecord(value) || !isBoolean(value.enabled)) throw new Error("Invalid prompt suggestions setting.");
  return { enabled: value.enabled };
}

export type PromptSuggestionEvent = Extract<AgentEvent, { type: "prompt-suggestion" }>;

export function promptSuggestionEvent(input: unknown): PromptSuggestionEvent | null {
  if (!isDynamicRecord(input) || input.type !== "prompt-suggestion") return null;
  if (!isAgentEvent(input) || input.type !== "prompt-suggestion") throw new Error("Invalid prompt suggestion event.");
  const { agentId, threadId, turnId, text } = input;
  return { type: "prompt-suggestion", agentId, threadId, turnId, text };
}
