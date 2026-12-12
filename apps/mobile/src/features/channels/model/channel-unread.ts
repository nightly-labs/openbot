import { channelItemTypeCountsAsUnread } from "@openbot/contracts/conversation-read";
import type { ChannelMessage } from "@openbot/contracts/ipc";

export function firstUnreadChannelMessageId(
  entries: readonly ChannelMessage[],
  unreadCount: number,
  memberId: string | null,
): string | null {
  if (unreadCount <= 0) return null;
  let remaining = unreadCount;
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const entry = entries[index];
    if (!entry) continue;
    if (entry.author.id === memberId || !channelItemTypeCountsAsUnread(entry.message.itemType)) continue;
    remaining -= 1;
    if (remaining === 0) return entry.id;
  }
  return entries[0]?.id ?? null;
}
