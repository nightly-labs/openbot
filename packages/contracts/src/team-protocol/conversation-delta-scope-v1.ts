import { isDynamicRecord, isString } from "../runtime-values";

export const CONVERSATION_DELTA_SCOPE_CAPABILITY = "conversation-delta-scope-v1";

export const CONVERSATION_DELTA_SCOPE_CONTROL = "conversation-delta-scope";

export const CONVERSATION_DELTA_SCOPE_MAX_AGENTS = 256;

const AGENT_ID_MAX_LENGTH = 128;

export type ConversationDeltaScopeControl = {
  type: typeof CONVERSATION_DELTA_SCOPE_CONTROL;
  agentIds: string[] | null;
};

function isAgentId(value: unknown): value is string {
  return isString(value) && value.length > 0 && value.length <= AGENT_ID_MAX_LENGTH;
}

export function conversationDeltaScopeAgentIds(agentIds: readonly string[]): string[] | null {
  return agentIds.length > CONVERSATION_DELTA_SCOPE_MAX_AGENTS ? null : [...agentIds];
}

export function conversationDeltaScopeControl(value: unknown): ConversationDeltaScopeControl | null {
  if (!isDynamicRecord(value) || value.type !== CONVERSATION_DELTA_SCOPE_CONTROL) return null;
  const { agentIds } = value;
  if (agentIds === null) return { type: CONVERSATION_DELTA_SCOPE_CONTROL, agentIds: null };
  if (!Array.isArray(agentIds) || agentIds.length > CONVERSATION_DELTA_SCOPE_MAX_AGENTS || !agentIds.every(isAgentId))
    throw new Error("Invalid conversation delta scope.");
  return { type: CONVERSATION_DELTA_SCOPE_CONTROL, agentIds: [...agentIds] };
}
