import type { NotificationSound } from "@openbot/contracts/notification-relay";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { isAndroid } from "@/shared/lib/platform";

const SOUND_KEYS = {
  openbot: "mobile.settings.notifications.sound.openbot",
  warm: "mobile.settings.notifications.sound.warm",
  mech: "mobile.settings.notifications.sound.mech",
  bubble: "mobile.settings.notifications.sound.bubble",
  press: "mobile.settings.notifications.sound.press",
  default: "mobile.settings.notifications.sound.default",
} as const satisfies Record<NotificationSound, MobileTextKey>;

export function notificationSoundKey(sound: NotificationSound): MobileTextKey {
  if (sound === "default" && isAndroid) return "mobile.settings.notifications.sound.defaultAndroid";
  return SOUND_KEYS[sound];
}
