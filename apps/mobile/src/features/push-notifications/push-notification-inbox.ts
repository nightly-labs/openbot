import { pushNotificationKeys } from "@openbot/team-client/push-notification-seal";
import { File } from "expo-file-system";
import { liveActivityHostKeys } from "@/features/live-activity/model/live-activity-keys";
import { appGroupDirectory } from "@/shared/lib/app-group";
import {
  openPushInboxEntries,
  type PushInboxRecord,
  type PushNotificationPreview,
  parsePushInboxRecord,
} from "./push-notification-inbox-model";

const INBOX_FOLDER = "push-notification-inbox";

export function drainPushNotificationInbox(secret: Uint8Array): PushNotificationPreview[] {
  const directory = appGroupDirectory(INBOX_FOLDER);
  if (!directory?.exists) return [];
  const records: PushInboxRecord[] = [];
  for (const entry of directory.list()) {
    if (!(entry instanceof File) || !entry.name.endsWith(".json")) continue;
    try {
      const record = parsePushInboxRecord(entry.textSync());
      if (record) records.push(record);
    } catch {}
    try {
      entry.delete();
    } catch {}
  }
  if (!records.length) return [];
  return openPushInboxEntries(records, (serverId) =>
    pushNotificationKeys(liveActivityHostKeys(secret, serverId).secret),
  );
}

export function clearPushNotificationInbox(): void {
  const directory = appGroupDirectory(INBOX_FOLDER);
  if (!directory?.exists) return;
  try {
    directory.delete();
  } catch {}
}

export function removePushNotificationInboxForServer(serverId: string): void {
  const directory = appGroupDirectory(INBOX_FOLDER);
  if (!directory?.exists) return;
  for (const entry of directory.list()) {
    if (!(entry instanceof File) || !entry.name.endsWith(".json")) continue;
    try {
      const record = parsePushInboxRecord(entry.textSync());
      if (record?.serverId === serverId) entry.delete();
    } catch {}
  }
}

export function retainPushNotificationInboxServers(ids: readonly string[]): void {
  const kept = new Set(ids);
  const directory = appGroupDirectory(INBOX_FOLDER);
  if (!directory?.exists) return;
  for (const entry of directory.list()) {
    if (!(entry instanceof File) || !entry.name.endsWith(".json")) continue;
    try {
      const record = parsePushInboxRecord(entry.textSync());
      if (!record || !kept.has(record.serverId)) entry.delete();
    } catch {}
  }
}
