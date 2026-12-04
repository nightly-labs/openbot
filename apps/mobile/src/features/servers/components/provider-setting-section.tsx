import type { PropsWithChildren } from "react";
import { View } from "react-native";
import { SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { SaveError } from "@/shared/components/save-error";
import { RetryLine } from "@/shared/components/states/state-views";

export function ProviderSettingSection({
  title,
  footer,
  loadFailed,
  retrying,
  onRetry,
  saveError,
  saveFailure,
  children,
}: PropsWithChildren<{
  title?: string;
  footer?: string;
  loadFailed: string | null;
  retrying: boolean;
  onRetry: () => void;
  saveError: string | null;
  saveFailure: unknown;
}>) {
  return (
    <View className="gap-2">
      <SettingsSection title={title} footer={footer}>
        {children}
        {loadFailed ? (
          <SettingsRow disclosure={false}>
            <RetryLine message={loadFailed} retrying={retrying} onRetry={onRetry} />
          </SettingsRow>
        ) : null}
      </SettingsSection>
      <SaveError error={saveError} cause={saveFailure} className="px-4" />
    </View>
  );
}
