import { localeDirection } from "@openbot/i18n/mobile";
import { DevSettings, I18nManager } from "react-native";
import { reloadAppOnce } from "@/shared/lib/app-reload";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentLocale, currentText } from "@/shared/lib/text";

function syncLayoutDirection(): boolean {
  const rightToLeft = localeDirection(currentLocale()) === "rtl";
  I18nManager.allowRTL(rightToLeft);
  I18nManager.forceRTL(rightToLeft);
  return rightToLeft !== I18nManager.isRTL;
}

async function restartApp(backgroundColor: string): Promise<void> {
  if (__DEV__) {
    DevSettings.reload();
    return;
  }
  await reloadAppOnce(backgroundColor);
}

export function offerLayoutRestart(
  backgroundColor: string,
  onRestartFailed: (cause: unknown, message: string) => void,
): void {
  if (!syncLayoutDirection()) return;
  const text = currentText();
  showConfirmSheet(text.t("mobile.settings.language.restartTitle"), text.t("mobile.settings.language.restartBody"), [
    { text: text.t("common.cancel"), style: "cancel" },
    {
      text: text.t("mobile.settings.language.restartNow"),
      onPress: () => {
        void restartApp(backgroundColor).catch((error: unknown) => {
          onRestartFailed(error, text.t("mobile.settings.language.restartFailed"));
        });
      },
    },
  ]);
}
