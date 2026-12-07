import { ANDROID_PUSH_TOKEN_PATTERN } from "@openbot/contracts/team-protocol/push-notifications-android-v1";
import { File, Paths } from "expo-file-system";
import * as Notifications from "expo-notifications";
import type { NotificationPermission } from "@/features/settings/model/push-notifications";
import { androidChannelId, createAndroidChannels } from "./android-notification-channels";
import { KEYS_FILE, TAKEN_UNOPENED_FILE, takeUnopened, UNOPENED_FILE, writeKeysFile } from "./push-notification-files";
import { type PushNotificationsNative, SOUND_PREVIEW_KEY } from "./push-notifications-native.types";

export const androidPushNotifications: PushNotificationsNative = {
  async permission(asked) {
    await createAndroidChannels();
    const current = await Notifications.getPermissionsAsync();
    if (current.status !== "undetermined") return permissionOf(current);
    const answer = permissionOf(await Notifications.requestPermissionsAsync());
    asked?.(answer);
    return answer;
  },
  async deviceToken() {
    return fcmToken((await Notifications.getDevicePushTokenAsync()).data);
  },
  onDeviceToken(listener) {
    const subscription = Notifications.addPushTokenListener((device) => listener(fcmToken(device.data)));
    return () => subscription.remove();
  },
  writeKeys(servers, unreadable) {
    writeKeysFile(new File(Paths.document, KEYS_FILE), JSON.stringify({ version: 1, servers, unreadable }));
  },
  takeUnopened: () => takeUnopened(new File(Paths.document, UNOPENED_FILE)),
  removeKeys() {
    for (const name of [KEYS_FILE, UNOPENED_FILE, TAKEN_UNOPENED_FILE]) {
      const file = new File(Paths.document, name);
      if (file.exists) file.delete();
    }
  },
  async previewSound(sound) {
    await Notifications.scheduleNotificationAsync({
      content: { data: { [SOUND_PREVIEW_KEY]: true } },
      trigger: { channelId: androidChannelId(sound) },
    });
  },
};

function permissionOf(status: Notifications.NotificationPermissionsStatus): NotificationPermission {
  if (status.granted) return "granted";
  return status.status === "undetermined" ? "undetermined" : "denied";
}

function fcmToken(value: unknown): string | null {
  return typeof value === "string" && ANDROID_PUSH_TOKEN_PATTERN.test(value) ? value : null;
}
