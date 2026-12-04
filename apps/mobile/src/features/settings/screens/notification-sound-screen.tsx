import { NOTIFICATION_SOUNDS } from "@openbot/contracts/notification-relay";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import Check from "lucide-react-native/icons/check";
import { useState } from "react";
import { useUniwind } from "uniwind";
import { pushNotificationsNative } from "@/features/push-notifications/push-notifications-native";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { SettingsSwitch } from "@/features/settings/components/settings-controls";
import { useLiveActivitiesPreference } from "@/features/settings/model/live-activities";
import { notificationSoundKey } from "@/features/settings/model/notification-sounds";
import {
  savePushNotificationPreference,
  usePushNotificationPreference,
} from "@/features/settings/model/push-notifications";
import { haptics } from "@/shared/lib/haptics";
import { isAndroid } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";

export function NotificationSoundScreen() {
  const { t } = useText();
  const { theme } = useUniwind();
  const accent = String(useThemeColor("accent"));
  const preference = usePushNotificationPreference();
  const liveActivities = useLiveActivitiesPreference();
  const [error, setError] = useState<string | null>(null);
  const dark = theme === "dark";
  const busy = !preference.ready || preference.saving;
  const soundAvailable = !busy && (preference.enabled || (!isAndroid && liveActivities.enabled));

  function save(change: Parameters<typeof savePushNotificationPreference>[0]) {
    setError(null);
    void savePushNotificationPreference(change).catch(() => {
      setError(t("mobile.settings.saveFailed"));
      void haptics.notification("error");
    });
  }

  return (
    <SettingsContent>
      <SettingsSection footer={error ?? undefined}>
        <SettingsRow>
          <SettingsSwitch
            value={preference.playSound}
            disabled={!soundAvailable}
            label={t("mobile.settings.notifications.playSound")}
            dark={dark}
            onValueChange={(playSound) => save({ playSound })}
          />
        </SettingsRow>
      </SettingsSection>
      <SettingsSection title={t("mobile.settings.notifications.sound")}>
        {NOTIFICATION_SOUNDS.map((sound) => {
          const checked = preference.sound === sound;
          return (
            <SettingsRow
              key={sound}
              checked={checked}
              disabled={!soundAvailable || !preference.playSound}
              disclosure={false}
              trailing={checked ? <Check size={18} color={accent} /> : null}
              onPress={() => {
                void haptics.selection();
                if (!checked) save({ sound });
                void pushNotificationsNative?.previewSound(sound).catch(() => undefined);
              }}
            >
              <Typography.Paragraph>{t(notificationSoundKey(sound))}</Typography.Paragraph>
            </SettingsRow>
          );
        })}
      </SettingsSection>
    </SettingsContent>
  );
}
