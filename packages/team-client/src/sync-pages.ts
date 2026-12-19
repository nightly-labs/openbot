import type {
  ChannelMessage,
  ChannelPage,
  ConversationMessage,
  ConversationPage,
  ConversationPageInfo,
} from "@openbot/contracts/ipc";
import type { ChannelPageMeta, ConversationPageMeta } from "@openbot/contracts/team-protocol/sync-logs";

export interface ConversationSyncWindow {
  readonly olderCursor: string | null;
  readonly newerCount?: number;
  readonly limit?: number;
}

function olderThanWindow(
  rows: readonly ConversationMessage[],
  meta: ConversationPageMeta,
  window: ConversationSyncWindow,
): number {
  return meta.messageCount - rows.length - (window.newerCount ?? 0);
}

export function conversationSyncWindowStale(
  rows: readonly ConversationMessage[],
  meta: ConversationPageMeta,
  window: ConversationSyncWindow,
): boolean {
  return window.olderCursor !== null && olderThanWindow(rows, meta, window) === 0;
}

export function conversationPageFromSync(
  rows: readonly ConversationMessage[],
  meta: ConversationPageMeta,
  references: ReadonlyMap<string, ConversationMessage>,
  window: ConversationSyncWindow,
): ConversationPage | null {
  const loadedOlderCount = olderThanWindow(rows, meta, window);
  if (loadedOlderCount < 0 || loadedOlderCount > 0 !== (window.olderCursor !== null)) return null;
  const trimmed = window.limit === undefined ? 0 : Math.max(rows.length - window.limit, 0);
  const messages = rows.slice(trimmed);
  const olderCount = loadedOlderCount + trimmed;
  const hasOlder = olderCount > 0;
  const pageInfo: ConversationPageInfo = {
    hasOlder,
    olderCursor: hasOlder && trimmed === 0 ? window.olderCursor : null,
    ...(meta.historyExtent && hasOlder ? { olderCount } : {}),
    ...(meta.historyExtent && messages.length > 0 && meta.oldestAt !== null ? { oldestAt: meta.oldestAt } : {}),
  };
  return {
    agentId: meta.agentId,
    threadId: meta.threadId,
    activeTurnId: meta.activeTurnId,
    revision: meta.revision,
    messages,
    references: replyReferences(messages, trimmed === 0 ? references : withTrimmedRows(references, rows, trimmed)),
    pageInfo,
    ...(meta.readState === undefined ? {} : { readState: meta.readState }),
  };
}

function withTrimmedRows(
  references: ReadonlyMap<string, ConversationMessage>,
  rows: readonly ConversationMessage[],
  trimmed: number,
): ReadonlyMap<string, ConversationMessage> {
  const merged = new Map(references);
  for (const message of rows.slice(0, trimmed)) merged.set(message.id, message);
  return merged;
}

function replyReferences(
  messages: readonly ConversationMessage[],
  references: ReadonlyMap<string, ConversationMessage>,
): Record<string, ConversationMessage> {
  const shown = new Set(messages.map((message) => message.id));
  const found: Record<string, ConversationMessage> = {};
  for (const message of messages) {
    const target = message.replyToMessageId;
    if (!target || shown.has(target)) continue;
    const reference = references.get(target);
    if (reference) found[target] = reference;
  }
  return found;
}

const SEQUENCE_CURSOR = /^\d{1,15}$/u;

export function channelSyncWindowStale(
  meta: ChannelPageMeta,
  window: { readonly olderCursor: string | null },
): boolean {
  if (window.olderCursor === null) return false;
  if (!SEQUENCE_CURSOR.test(window.olderCursor)) return true;
  return meta.olderCursor === null || Number(window.olderCursor) > meta.olderCursor;
}

export function channelPageFromSync(
  rows: readonly ChannelMessage[],
  meta: ChannelPageMeta,
  window: { readonly olderCursor: string | null },
): ChannelPage | null {
  if (channelSyncWindowStale(meta, window)) return null;
  if (rows.some((item) => item.sequence > meta.throughSequence)) return null;
  const start = meta.olderCursor;
  const messages = start === null ? [...rows] : rows.filter((item) => item.sequence >= start);
  return { ...meta, messages };
}
