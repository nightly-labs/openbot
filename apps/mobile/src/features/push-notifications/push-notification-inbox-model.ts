import { isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { openPushNotification, type PushNotificationKeys } from "@openbot/team-client/push-notification-seal";

const PUSH_INBOX_MAX_AGE_MS = 24 * 60 * 60 * 1_000;

export interface PushInboxRecord {
  id: string;
  serverId: string;
  sealed: string;
  receivedAt: number;
}

export interface PushNotificationPreview {
  serverId: string;
  agentId: string;
  threadId: string | null;
  channelId?: string;
  messageId: string;
  text: string;
  createdAt: string;
  truncated?: boolean;
}

export function parsePushInboxRecord(raw: string): PushInboxRecord | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isDynamicRecord(parsed) || parsed.version !== 1) return null;
  if (!isString(parsed.id) || !parsed.id) return null;
  if (!isString(parsed.serverId) || !parsed.serverId) return null;
  if (!isString(parsed.sealed) || !parsed.sealed) return null;
  if (!isNumber(parsed.receivedAt) || !Number.isFinite(parsed.receivedAt)) return null;
  return {
    id: parsed.id,
    serverId: parsed.serverId,
    sealed: parsed.sealed,
    receivedAt: parsed.receivedAt,
  };
}

export function openPushInboxEntries(
  records: readonly PushInboxRecord[],
  keysForServer: (serverId: string) => PushNotificationKeys | null,
  now = Date.now(),
): PushNotificationPreview[] {
  const cutoff = now - PUSH_INBOX_MAX_AGE_MS;
  const ordered = [...records]
    .filter((record) => record.receivedAt >= cutoff)
    .sort((a, b) => a.receivedAt - b.receivedAt);
  const seen = new Set<string>();
  const previews: PushNotificationPreview[] = [];
  for (const record of ordered) {
    const keys = keysForServer(record.serverId);
    if (!keys) continue;
    const opened = openPushNotification(record.sealed, record.serverId, keys);
    if (opened?.kind !== "reply" || !opened.previewText || !opened.messageId) continue;
    const { messageId } = opened;
    const dedupeKey = `${opened.serverId}\0${opened.channelId ?? ""}\0${opened.agentId}\0${messageId}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    previews.push({
      serverId: opened.serverId,
      agentId: opened.agentId,
      threadId: opened.threadId,
      ...(opened.channelId ? { channelId: opened.channelId } : {}),
      messageId,
      text: opened.previewText,
      createdAt: opened.createdAt ?? new Date(record.receivedAt).toISOString(),
      ...(opened.previewTruncated ? { truncated: true } : {}),
    });
  }
  return previews;
}
