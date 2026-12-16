import { NOTIFICATION_SOUND_FILES } from "@openbot/contracts/notification-relay";
import * as Notifications from "expo-notifications";
import type { NotificationPermission } from "@/features/settings/model/push-notifications";
import { appGroupFile } from "@/shared/lib/app-group";
import {
  BADGE_FILE,
  KEYS_FILE,
  TAKEN_UNOPENED_FILE,
  takeUnopened,
  UNOPENED_FILE,
  writeKeysFile,
} from "./push-notification-files";
import { clearPushNotificationInbox } from "./push-notification-inbox";
import { type PushNotificationsNative, SOUND_PREVIEW_KEY } from "./push-notifications-native.types";

const UNREADABLE_TEXT_FILE = "push-notification-unreadable.txt";

const PERMISSION_REQUEST: Notifications.NotificationPermissionsRequest = {
  ios: { allowAlert: true, allowSound: true, allowBadge: true },
};

export const pushNotificationsNative: PushNotificationsNative | null = {
  async permission(asked) {
    const current = await Notifications.getPermissionsAsync();
    if (badgeNeverAsked(current)) return permissionOf(await Notifications.requestPermissionsAsync(PERMISSION_REQUEST));
    if (current.ios?.status !== Notifications.IosAuthorizationStatus.NOT_DETERMINED) return permissionOf(current);
    const answer = permissionOf(await Notifications.requestPermissionsAsync(PERMISSION_REQUEST));
    asked?.(answer);
    return answer;
  },
  async deviceToken() {
    return hexToken((await Notifications.getDevicePushTokenAsync()).data);
  },
  onDeviceToken(listener) {
    const subscription = Notifications.addPushTokenListener((device) => listener(hexToken(device.data)));
    return () => subscription.remove();
  },
  writeKeys(servers, unreadable) {
    const file = appGroupFile(KEYS_FILE);
    if (file) writeKeysFile(file, JSON.stringify({ version: 1, servers, unreadable }));
  },
  takeUnopened: () => takeUnopened(appGroupFile(UNOPENED_FILE)),
  removeKeys() {
    for (const name of [KEYS_FILE, UNREADABLE_TEXT_FILE, UNOPENED_FILE, TAKEN_UNOPENED_FILE, BADGE_FILE]) {
      const file = appGroupFile(name);
      if (file?.exists) file.delete();
    }
    clearPushNotificationInbox();
    void Notifications.setBadgeCountAsync(0).catch(() => undefined);
  },
  async setBadge(count) {
    const file = appGroupFile(BADGE_FILE);
    if (file) writeKeysFile(file, JSON.stringify({ version: 1, count }));
    await Notifications.setBadgeCountAsync(count);
  },
  async previewSound(sound) {
    await Notifications.scheduleNotificationAsync({
      content: {
        sound: sound === "default" ? "default" : NOTIFICATION_SOUND_FILES[sound],
        data: { [SOUND_PREVIEW_KEY]: true },
      },
      trigger: null,
    });
  },
};

function badgeNeverAsked(status: Notifications.NotificationPermissionsStatus): boolean {
  return status.ios?.status === Notifications.IosAuthorizationStatus.AUTHORIZED && status.ios.allowsBadge === null;
}

function permissionOf(status: Notifications.NotificationPermissionsStatus): NotificationPermission {
  switch (status.ios?.status) {
    case Notifications.IosAuthorizationStatus.AUTHORIZED:
    case Notifications.IosAuthorizationStatus.PROVISIONAL:
    case Notifications.IosAuthorizationStatus.EPHEMERAL:
      return "granted";
    case Notifications.IosAuthorizationStatus.NOT_DETERMINED:
      return "undetermined";
    default:
      return "denied";
  }
}

function hexToken(value: unknown): string | null {
  return typeof value === "string" && /^(?:[0-9a-fA-F]{2}){8,256}$/u.test(value) ? value.toLowerCase() : null;
}
