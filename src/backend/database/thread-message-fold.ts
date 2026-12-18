import type { ConversationMessage, ConversationSnapshot } from "@openbot/contracts/ipc";
import { type DynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { mergeImportedMessage } from "./conversation-writer";
import { objectValue } from "./database-rows";
import { currentConversationMessage } from "./legacy-conversation-message";

export interface ThreadEventMessages {
  snapshot: ConversationSnapshot | null;
  appendedMessage: ConversationMessage | null;
  streamedMessage: ConversationMessage | null;
  importedMessage: ConversationMessage | null;
  changedEntries: Array<ConversationMessage | null>;
  changedMessages: ConversationMessage[];
  removedMessageIds: string[];
  activeTurnId: unknown;
  hasActiveTurnChange: boolean;
}

export type ThreadEventBranch = "snapshot" | "streamed" | "message" | "changes" | "none";

export function threadEventMessages(record: DynamicRecord | null): ThreadEventMessages {
  const changedEntries = Array.isArray(record?.changedMessages)
    ? record.changedMessages.map(currentConversationMessage)
    : [];
  return {
    snapshot: conversationSnapshotValue(objectValue(record?.snapshot)),
    appendedMessage: currentConversationMessage(record?.appendedMessage),
    streamedMessage: currentConversationMessage(record?.streamedMessage),
    importedMessage: currentConversationMessage(record?.importedMessage),
    changedEntries,
    changedMessages: changedEntries.filter((message): message is ConversationMessage => message !== null),
    removedMessageIds: Array.isArray(record?.removedMessageIds) ? record.removedMessageIds.filter(isString) : [],
    activeTurnId: record?.activeTurnId,
    hasActiveTurnChange: record !== null && "activeTurnId" in record,
  };
}

export class ThreadMessageFold {
  readonly #agentId: string;
  readonly #threadId: string;
  #latest: ConversationSnapshot | null = null;
  #latestSequence = 0;

  constructor(agentId: string, threadId: string) {
    this.#agentId = agentId;
    this.#threadId = threadId;
  }

  get latest(): ConversationSnapshot | null {
    return this.#latest;
  }

  get latestSequence(): number {
    return this.#latestSequence;
  }

  branchOf(event: ThreadEventMessages): ThreadEventBranch {
    if (event.snapshot) return "snapshot";
    if (this.#latest && event.streamedMessage) return "streamed";
    if (event.appendedMessage || event.importedMessage) return "message";
    if (event.changedMessages.length > 0 || event.removedMessageIds.length > 0 || event.hasActiveTurnChange) {
      return "changes";
    }
    return "none";
  }

  apply(sequence: number, event: ThreadEventMessages): ThreadEventBranch {
    const branch = this.branchOf(event);
    const { activeTurnId } = event;
    if (branch === "snapshot" && event.snapshot) {
      this.#latest = event.snapshot;
      this.#latestSequence = sequence;
    } else if (branch === "streamed" && this.#latest && event.streamedMessage) {
      const latest = this.#latest;
      const streamedMessage = event.streamedMessage;
      const index = latest.messages.findIndex((message) => message.id === streamedMessage.id);
      if (index >= 0) latest.messages[index] = structuredClone(streamedMessage);
      else latest.messages.push(structuredClone(streamedMessage));
      if (isString(activeTurnId) || activeTurnId === null) latest.activeTurnId = activeTurnId;
      this.#latestSequence = sequence;
    } else if (branch === "message") {
      const latest = this.#ensureLatest();
      const message = event.appendedMessage ?? event.importedMessage;
      if (!message) return branch;
      const index = latest.messages.findIndex((current) => current.id === message.id);
      const previousMessage = latest.messages[index];
      if (previousMessage && event.importedMessage) {
        latest.messages[index] = mergeImportedMessage(previousMessage, message);
      } else if (index < 0) latest.messages.push(structuredClone(message));
      if (isString(activeTurnId) || activeTurnId === null) latest.activeTurnId = activeTurnId;
      this.#latestSequence = sequence;
    } else if (branch === "changes") {
      const latest = this.#ensureLatest();
      const removed = new Set(event.removedMessageIds);
      const changedById = new Map(event.changedMessages.map((message) => [message.id, message]));
      latest.messages = latest.messages
        .filter((message) => !removed.has(message.id))
        .map((message) => {
          const changed = changedById.get(message.id);
          return changed ? mergeReplayedLiveMessage(message, changed) : message;
        });
      const shown = new Set(latest.messages.map((message) => message.id));
      for (const message of event.changedMessages) {
        if (shown.has(message.id)) continue;
        latest.messages.push(structuredClone(message));
        shown.add(message.id);
      }
      if (isString(activeTurnId) || activeTurnId === null) latest.activeTurnId = activeTurnId;
      this.#latestSequence = sequence;
    }
    return branch;
  }

  #ensureLatest(): ConversationSnapshot {
    this.#latest ??= {
      agentId: this.#agentId,
      threadId: this.#threadId,
      activeTurnId: null,
      revision: 0,
      messages: [],
    };
    return this.#latest;
  }
}

export function conversationSnapshotValue(value: DynamicRecord | null): ConversationSnapshot | null {
  const agentId = value?.agentId ?? value?.botId;
  if (
    !value ||
    !isString(agentId) ||
    (!isString(value.threadId) && value.threadId !== null) ||
    (!isString(value.activeTurnId) && value.activeTurnId !== null) ||
    !isNumber(value.revision) ||
    !Array.isArray(value.messages)
  ) {
    return null;
  }
  const messages = value.messages.map(currentConversationMessage).filter((message) => message !== null);
  if (messages.length !== value.messages.length) return null;
  return {
    agentId,
    threadId: value.threadId,
    activeTurnId: value.activeTurnId,
    revision: value.revision,
    messages,
  };
}

export function mergeReplayedLiveMessage(
  existing: ConversationMessage,
  updated: ConversationMessage,
): ConversationMessage {
  const turnId = updated.turnId ?? existing.turnId;
  return {
    ...existing,
    ...updated,
    id: existing.id,
    author: existing.author,
    createdAt: updated.delivery ? updated.createdAt : existing.createdAt,
    ...(turnId === undefined ? {} : { turnId }),
  };
}
