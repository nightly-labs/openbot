import { Typography } from "heroui-native";
import { useState } from "react";
import { useUniwind } from "uniwind";
import { saveAnalyticsPreference, useAnalyticsPreference } from "@/features/analytics/preference";
import { useMobileSession } from "@/features/auth/context/mobile-session-context";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { SettingsSwitch } from "@/features/settings/components/settings-controls";
import { useSaveFailure } from "@/features/settings/model/save-failure";
import { useText } from "@/shared/lib/text";

export function PrivacySettingsScreen() {
  const { t } = useText();
  const { theme } = useUniwind();
  const analytics = useAnalyticsPreference();
  const { session, sendAnalyticsChoice } = useMobileSession();
  const { failure, fail, clear } = useSaveFailure();
  const [retryValue, setRetryValue] = useState<boolean | null>(null);
  function save(enabled: boolean) {
    clear();
    setRetryValue(null);
    void saveAnalyticsPreference(enabled).then(
      () => {
        if (session) void sendAnalyticsChoice().catch(() => undefined);
      },
      (cause: unknown) => {
        setRetryValue(enabled);
        fail(cause);
      },
    );
  }
  return (
    <SettingsContent>
      <SettingsSection failure={failure} footer={t("mobile.settings.privacy.footer")}>
        <SettingsRow>
          <SettingsSwitch
            value={analytics.enabled}
            disabled={!analytics.ready || analytics.saving}
            label={t("mobile.settings.privacy.analytics")}
            dark={theme === "dark"}
            onValueChange={save}
          />
        </SettingsRow>
        {retryValue !== null ? (
          <SettingsRow disabled={analytics.saving} disclosure={false} onPress={() => save(retryValue)}>
            <Typography.Paragraph>{t("mobile.settings.privacy.retry")}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
      </SettingsSection>
    </SettingsContent>
  );
}
