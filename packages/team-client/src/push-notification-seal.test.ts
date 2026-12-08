import { describe, expect, it } from "vitest";
import { sealLiveActivity } from "./live-activity-seal";
import {
  openPushNotification,
  type PushNotificationContent,
  pushNotificationKeys,
  sealPushNotification,
} from "./push-notification-seal";

const SERVER_ID = "server-1";
const keys = pushNotificationKeys(new Uint8Array(32).fill(7));
const nonce = new Uint8Array(16).fill(3);

function baseContent(): PushNotificationContent {
  return {
    serverId: SERVER_ID,
    agentId: "agent-1",
    threadId: "thread-1",
    kind: "reply",
    title: "Agent One",
    body: "Done",
  };
}

function openSealed(content: PushNotificationContent): PushNotificationContent | null {
  return openPushNotification(sealPushNotification(content, keys, nonce), SERVER_ID, keys);
}

function openRaw(fields: { unreadCount: unknown }): PushNotificationContent | null {
  const sealed = sealLiveActivity(JSON.stringify({ ...baseContent(), ...fields }), keys, nonce);
  return openPushNotification(sealed, SERVER_ID, keys);
}

describe("push notification seal unreadCount", () => {
  it("round-trips a valid unread count", () => {
    expect(openSealed({ ...baseContent(), unreadCount: 3 })?.unreadCount).toBe(3);
    expect(openSealed({ ...baseContent(), unreadCount: 0 })?.unreadCount).toBe(0);
  });

  it("leaves the count unset when the host seals no count, as older hosts do", () => {
    const opened = openSealed(baseContent());
    expect(opened?.title).toBe("Agent One");
    expect(opened?.unreadCount).toBeUndefined();
  });

  it("drops an invalid count instead of rejecting the notification", () => {
    for (const unreadCount of [-1, 1.5, "3", null, Number.NaN] as const) {
      const opened = openRaw({ unreadCount });
      expect(opened?.body).toBe("Done");
      expect(opened?.unreadCount).toBeUndefined();
    }
  });
});
