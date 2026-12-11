import { useCallback, useState } from "react";
import type { ChatMessage } from "@/features/chat/model/chat-messages";
import type { TurnStepsSummary } from "@/features/chat/model/turn-thinking";
import { type SwitchPreference, switchPreference } from "./secure-preference";

export type ChatDetailPreference = SwitchPreference;

const thinking = switchPreference("openbot.mobile.showThinking.v1", true);
const subagents = switchPreference("openbot.mobile.showSubagents.v1", true);
const memoryChanges = switchPreference("openbot.mobile.showMemoryChanges.v1", true);
const messageTimestamps = switchPreference("openbot.mobile.showMessageTimestamps.v1", false);

export const useThinkingDisplayPreference = thinking.store;
export const saveThinkingDisplayPreference = thinking.save;
export const useSubagentsDisplayPreference = subagents.store;
export const saveSubagentsDisplayPreference = subagents.save;
export const useMemoryChangesDisplayPreference = memoryChanges.store;
export const saveMemoryChangesDisplayPreference = memoryChanges.save;
export const useMessageTimestampsPreference = messageTimestamps.store;
export const saveMessageTimestampsPreference = messageTimestamps.save;

export async function loadChatDetailPreferences(): Promise<void> {
  await Promise.all([thinking.load(), subagents.load(), memoryChanges.load(), messageTimestamps.load()]);
}

function keptKeys(
  map: ReadonlyMap<string, unknown> | undefined,
  previous: ReadonlySet<string> | undefined,
): ReadonlySet<string> | undefined {
  if (!map) return undefined;
  if (previous?.size === map.size && [...map.keys()].every((key) => previous.has(key))) return previous;
  return new Set(map.keys());
}

export function useChatRowShown(
  turnSummaries: ReadonlyMap<string, TurnStepsSummary> | undefined,
): (message: ChatMessage) => boolean {
  const showSubagents = useSubagentsDisplayPreference((state) => state.enabled);
  const showMemories = useMemoryChangesDisplayPreference((state) => state.enabled);
  const [thinkingIds, setThinkingIds] = useState(() => keptKeys(turnSummaries, undefined));
  const nextThinkingIds = keptKeys(turnSummaries, thinkingIds);
  if (nextThinkingIds !== thinkingIds) setThinkingIds(nextThinkingIds);
  return useCallback(
    (message: ChatMessage) =>
      (message.kind !== "thinking" || Boolean(nextThinkingIds?.has(message.id))) &&
      !(message.kind === "subagents" && !showSubagents) &&
      !(message.kind === "memory-changes" && !showMemories),
    [nextThinkingIds, showSubagents, showMemories],
  );
}
