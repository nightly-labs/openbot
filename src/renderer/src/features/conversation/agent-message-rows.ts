import type { ConversationMessage } from "@openbot/contracts/ipc";
import type { AgentMessage } from "@openbot/ui/data";
import { createMemo, mapArray } from "solid-js";
import { toAgentMessage, toAgentMessages } from "../../app-message-projection";

export function createAgentMessageRows(
  source: () => readonly ConversationMessage[] | undefined,
  ownerAgentId: () => string | undefined,
): () => AgentMessage[] {
  const shown = createMemo(() => source()?.filter((message) => message.questionPrompt?.resolution !== null) ?? []);
  const rows = mapArray(shown, (message) => createMemo(() => toAgentMessage(message(), ownerAgentId())), {
    keyed: (message) => message.id,
  });
  return createMemo(() => {
    const converted = rows();
    const convert = (message: ConversationMessage, index: number) =>
      converted[index]?.() ?? toAgentMessage(message, ownerAgentId());
    return toAgentMessages(shown(), ownerAgentId(), convert, convert);
  });
}
