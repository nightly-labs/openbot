import { isExtensionSignInSnoozedForever } from "@openbot/contracts/extension-sign-in";
import { Button, Spinner, Typography } from "heroui-native";
import { useState } from "react";
import { turnOnExtensionSignIn } from "@/features/auth/api/extension-sign-in";
import { useMobileSession } from "@/features/auth/context/mobile-session-context";
import {
  refreshExtensionSignInRequests,
  saveExtensionSignInSnooze,
  snoozeEndText,
  useExtensionSignInRequests,
} from "@/features/auth/model/extension-sign-in";
import { SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";

export function ExtensionSignInSnoozeSection() {
  const { session, handleSessionError } = useMobileSession();
  const { t, format, errorMessage } = useText();
  const snoozedUntil = useExtensionSignInRequests().data?.snoozedUntil ?? null;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (snoozedUntil === null || !session) return null;

  async function turnOn(current: NonNullable<typeof session>): Promise<void> {
    setSaving(true);
    setError(null);
    try {
      await turnOnExtensionSignIn(current);
      saveExtensionSignInSnooze(null);
      void haptics.notification("success");
    } catch (cause) {
      handleSessionError(cause, current);
      setError(errorMessage(cause, t("mobile.settings.profile.extensionSignIn.failed")));
      void haptics.notification("error");
    } finally {
      setSaving(false);
      void refreshExtensionSignInRequests();
    }
  }

  return (
    <SettingsSection title={t("mobile.settings.profile.extensionSignIn.title")} footer={error ?? undefined}>
      <SettingsRow
        trailing={
          <Button size="sm" variant="secondary" isDisabled={saving} onPress={() => void turnOn(session)}>
            {saving ? <Spinner /> : <Button.Label>{t("mobile.settings.profile.extensionSignIn.turnOn")}</Button.Label>}
          </Button>
        }
      >
        <Typography.Paragraph>
          {isExtensionSignInSnoozedForever(snoozedUntil)
            ? t("mobile.settings.profile.extensionSignIn.snoozedOff")
            : t("mobile.settings.profile.extensionSignIn.snoozed", { time: snoozeEndText(format, snoozedUntil) })}
        </Typography.Paragraph>
      </SettingsRow>
    </SettingsSection>
  );
}
