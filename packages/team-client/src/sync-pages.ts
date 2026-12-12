import {
  type ChannelMessage,
  type ChannelPage,
  type ConversationMessage,
  type ConversationPage,
  type ConversationPageInfo,
  mergeChannelTasks,
} from "@openbot/contracts/ipc";
import type { ChannelPageMeta, ConversationPageMeta } from "@openbot/contracts/team-protocol/sync-logs";

export interface ConversationSyncWindow {
  readonly olderCursor: string | null;
  readonly newerCount?: number;
  readonly limit?: number;
}

export function conversationPageFromSync(
  rows: readonly ConversationMessage[],
  meta: ConversationPageMeta,
  references: ReadonlyMap<string, ConversationMessage>,
  window: ConversationSyncWindow,
): ConversationPage | null {
  const loadedOlderCount = meta.messageCount - rows.length - (window.newerCount ?? 0);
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

export function channelPageFromSync(
  rows: readonly ChannelMessage[],
  meta: ChannelPageMeta,
  window: { readonly olderCursor: string | null; readonly syncResetVersion?: number },
): ChannelPage | null {
  const start = meta.olderCursor;
  if (window.olderCursor !== null && !SEQUENCE_CURSOR.test(window.olderCursor)) return null;
  const logStart = window.olderCursor === null ? null : Number(window.olderCursor);
  if (start === null ? logStart !== null : logStart !== null && logStart > start) return null;
  if (rows.some((item) => item.sequence > meta.throughSequence)) return null;
  const messages = start === null ? [...rows] : rows.filter((item) => item.sequence >= start);
  return {
    ...meta,
    messages,
    ...(window.syncResetVersion ? { syncResetVersion: window.syncResetVersion } : {}),
  };
}

export interface ChannelPageMerge {
  messages: ChannelMessage[];
  takeFetchedCursor: boolean;
}

export async function restoreChannelHistoryWindow(
  latest: ChannelPage,
  oldestLoaded: number,
  readOlder: (beforeSequence: number) => Promise<ChannelPage>,
  isCurrent: () => boolean,
): Promise<ChannelPage | null> {
  let page = latest;
  while (page.olderCursor !== null && page.olderCursor > oldestLoaded) {
    if (!isCurrent()) return null;
    const older = await readOlder(page.olderCursor);
    if (!isCurrent()) return null;
    if (older.channel.id !== latest.channel.id || older.channel.revision !== latest.channel.revision) return null;
    if (older.olderCursor !== null && older.olderCursor >= page.olderCursor) return latest;
    const ids = new Set(page.messages.map((message) => message.id));
    const added = older.messages.filter((message) => !ids.has(message.id));
    const { olderCursor, olderCount, oldestAt } = older;
    const { olderCount: _olderCount, oldestAt: _oldestAt, ...current } = page;
    page = {
      ...current,
      olderCursor,
      ...(olderCount === undefined ? {} : { olderCount }),
      ...(oldestAt === undefined ? {} : { oldestAt }),
      messages: [...added, ...page.messages],
      tasks: mergeChannelTasks(page.tasks, older.tasks, added),
    };
  }
  return page;
}

export function mergeChannelPage(
  loaded: ChannelPage,
  fetched: ChannelPage,
  replaceLoaded = false,
  verifiedOlderBoundary?: number,
): ChannelPageMerge {
  if (
    replaceLoaded ||
    (fetched.syncResetVersion !== undefined && loaded.syncResetVersion !== fetched.syncResetVersion) ||
    fetched.olderCursor === null
  )
    return { messages: fetched.messages, takeFetchedCursor: true };
  if (verifiedOlderBoundary === fetched.olderCursor && loaded.channel.revision === fetched.channel.revision)
    return {
      messages: [...loaded.messages.filter((message) => message.sequence < verifiedOlderBoundary), ...fetched.messages],
      takeFetchedCursor: false,
    };
  const first = fetched.messages[0]?.sequence ?? 0;
  const older = loaded.messages.filter((message) => message.sequence < first);
  const last = older.at(-1);
  return last && last.sequence + 1 >= first
    ? { messages: [...older, ...fetched.messages], takeFetchedCursor: false }
    : { messages: fetched.messages, takeFetchedCursor: true };
}
