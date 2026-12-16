import type { AgentEvent } from "@openbot/contracts/ipc";
import { composerDraftKey } from "./conversation-keys";

export interface PromptSuggestion {
  turnId: string;
  text: string;
}

export interface PromptSuggestionStore {
  showPromptSuggestion(key: string, suggestion: PromptSuggestion): void;
  clearPromptSuggestion(key: string): void;
}

type PromptSuggestionTurnEvent = Extract<
  AgentEvent,
  { type: "turn-started" } | { type: "turn-completed" } | { type: "prompt-suggestion" }
>;

function isPromptSuggestionTurnEvent(event: { type: string }): event is PromptSuggestionTurnEvent {
  return event.type === "turn-started" || event.type === "turn-completed" || event.type === "prompt-suggestion";
}

export function createPromptSuggestionTracker(store: PromptSuggestionStore) {
  const completedTurns = new Map<string, string>();
  return function trackPromptSuggestion(
    event: { type: string },
    serverId: string,
    isMainThread: (agentId: string, threadId: string) => boolean,
  ): void {
    if (!isPromptSuggestionTurnEvent(event) || !isMainThread(event.agentId, event.threadId)) return;
    const key = composerDraftKey({ agentId: event.agentId, serverId });
    if (event.type === "turn-started") {
      completedTurns.delete(key);
      store.clearPromptSuggestion(key);
    } else if (event.type === "turn-completed") {
      if (event.status === "completed") completedTurns.set(key, event.turnId);
      else completedTurns.delete(key);
    } else if (completedTurns.get(key) === event.turnId) {
      store.showPromptSuggestion(key, { turnId: event.turnId, text: event.text });
    }
  };
}

export function suggestionForLatestTurn(
  suggestion: PromptSuggestion | undefined,
  messages: readonly { author: string; turnId?: string | undefined }[],
): string | null {
  if (!suggestion) return null;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (!message || message.author === "you") return null;
    if (message.turnId) return message.turnId === suggestion.turnId ? suggestion.text : null;
  }
  return null;
}
