import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { utf8ToBytes } from "@noble/hashes/utils.js";
import { isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { LIVE_ACTIVITY_SECRET_BYTES, openLiveActivity, sealLiveActivity } from "./live-activity-seal";

export interface PushNotificationKeys {
  seal: Uint8Array;
  tag: Uint8Array;
}

const PUSH_NOTIFICATION_KINDS: readonly PushNotificationKind[] = [
  "reply",
  "failed",
  "input",
  "approval",
  "browser",
  "sign-in",
  "workflow",
];

function isPushNotificationKind(value: unknown): value is PushNotificationKind {
  return isString(value) && PUSH_NOTIFICATION_KINDS.some((kind) => kind === value);
}

export type PushNotificationKind = "reply" | "failed" | "input" | "approval" | "browser" | "sign-in" | "workflow";

export interface PushNotificationContent {
  serverId: string;
  agentId: string;
  threadId: string | null;
  kind: PushNotificationKind;
  title: string;
  body: string;
  messageId?: string;
  createdAt?: string;
  previewText?: string;
  previewTruncated?: boolean;
  /**
   * The member's total unread count across conversations, when the host knows it at send
   * time. Additive: a host that omits it seals payloads exactly as before, and a client that
   * predates it ignores the field, so old and new sides degrade to no badge number.
   */
  unreadCount?: number;
}

export function pushNotificationKeys(secret: Uint8Array): PushNotificationKeys {
  if (secret.length !== LIVE_ACTIVITY_SECRET_BYTES) throw new Error("The notification secret has a wrong size.");
  const derive = (label: string) => hmac(sha256, secret, utf8ToBytes(`openbot push notification ${label}`));
  return { seal: derive("seal"), tag: derive("tag") };
}

export function sealPushNotification(
  content: PushNotificationContent,
  keys: PushNotificationKeys,
  nonce: Uint8Array,
): string {
  return sealLiveActivity(JSON.stringify(content), keys, nonce);
}

export function openPushNotification(
  sealed: string,
  expectedServerId: string,
  keys: PushNotificationKeys,
): PushNotificationContent | null {
  const plain = openLiveActivity(sealed, keys);
  if (plain === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(plain);
  } catch {
    return null;
  }
  if (!isDynamicRecord(parsed)) return null;
  if (parsed.serverId !== expectedServerId) return null;
  if (!isString(parsed.agentId) || !isString(parsed.title) || !isString(parsed.body)) return null;
  if (!isPushNotificationKind(parsed.kind)) return null;
  if (parsed.threadId !== null && parsed.threadId !== undefined && !isString(parsed.threadId)) return null;
  const content: PushNotificationContent = {
    serverId: expectedServerId,
    agentId: parsed.agentId,
    threadId: isString(parsed.threadId) ? parsed.threadId : null,
    kind: parsed.kind,
    title: parsed.title,
    body: parsed.body,
  };
  if (isString(parsed.messageId) && parsed.messageId) content.messageId = parsed.messageId;
  if (isString(parsed.createdAt) && parsed.createdAt) content.createdAt = parsed.createdAt;
  if (isString(parsed.previewText) && parsed.previewText) content.previewText = parsed.previewText;
  if (parsed.previewTruncated === true) content.previewTruncated = true;
  // An invalid count drops the field instead of rejecting the whole notification.
  if (isNumber(parsed.unreadCount) && Number.isInteger(parsed.unreadCount) && parsed.unreadCount >= 0)
    content.unreadCount = parsed.unreadCount;
  return content;
}
