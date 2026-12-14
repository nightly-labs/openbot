import { channelItemTypeCountsAsUnread } from "@openbot/contracts/conversation-read";
import type { ChannelMessage } from "@openbot/contracts/ipc";

export function firstUnreadChannelMessageId(
  entries: readonly ChannelMessage[],
  shownIds: ReadonlySet<string>,
  unreadCount: number,
  isOwnSender: (memberId: string) => boolean,
): string | null {
  if (unreadCount <= 0) return null;
  let remaining = unreadCount;
  let firstUnread = 0;
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const entry = entries[index];
    if (!entry || !channelEntryCountsAsUnread(entry, isOwnSender)) continue;
    remaining -= 1;
    if (remaining === 0) {
      firstUnread = index;
      break;
    }
  }
  return entries.slice(firstUnread).find((entry) => shownIds.has(entry.id))?.id ?? null;
}

function channelEntryCountsAsUnread(entry: ChannelMessage, isOwnSender: (memberId: string) => boolean): boolean {
  if (entry.author.kind === "member" && isOwnSender(entry.author.id)) return false;
  return channelItemTypeCountsAsUnread(entry.message.itemType);
}
