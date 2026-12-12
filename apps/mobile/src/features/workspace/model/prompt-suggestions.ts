import type { AgentEvent, TeamRealtimeEvent } from "@openbot/contracts/ipc";

export interface MobilePromptSuggestion {
  threadId: string;
  turnId: string;
  text: string;
}

export type MobilePromptSuggestions = Record<string, MobilePromptSuggestion>;

export const NO_PROMPT_SUGGESTIONS: MobilePromptSuggestions = {};

export function withoutPromptSuggestion(current: MobilePromptSuggestions, agentId: string): MobilePromptSuggestions {
  if (!current[agentId]) return current;
  const next = { ...current };
  delete next[agentId];
  return next;
}

export function reducePromptSuggestions(
  current: MobilePromptSuggestions,
  event: AgentEvent | TeamRealtimeEvent,
): MobilePromptSuggestions {
  if (event.type === "prompt-suggestion") {
    const { agentId, threadId, turnId, text } = event;
    return { ...current, [agentId]: { threadId, turnId, text } };
  }
  if (event.type === "turn-started")
    return current[event.agentId]?.threadId === event.threadId
      ? withoutPromptSuggestion(current, event.agentId)
      : current;
  if (event.type === "agents-changed") {
    const ids = new Set(event.agents.map((agent) => agent.id));
    if (Object.keys(current).every((id) => ids.has(id))) return current;
    return Object.fromEntries(Object.entries(current).filter(([id]) => ids.has(id)));
  }
  return current;
}

function latestTurnId(messages: readonly { turnId?: string | null | undefined }[]): string | null {
  for (let index = messages.length - 1; index >= 0; index--) {
    const turnId = messages[index]?.turnId;
    if (turnId) return turnId;
  }
  return null;
}

export function shownPromptSuggestion(
  suggestion: MobilePromptSuggestion | undefined,
  conversation:
    | {
        threadId: string | null;
        activeTurnId: string | null;
        messages: readonly { turnId?: string | null | undefined }[];
      }
    | undefined,
  turnRunning: boolean,
): string | null {
  if (!suggestion || !conversation || turnRunning || conversation.activeTurnId !== null) return null;
  if (conversation.threadId !== suggestion.threadId) return null;
  return latestTurnId(conversation.messages) === suggestion.turnId ? suggestion.text : null;
}
