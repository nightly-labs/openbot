import type { PropsWithChildren } from "react";
import { SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { RetryLine } from "@/shared/components/states/state-views";
import type { SaveFailure } from "@/shared/lib/save-failure";
import { useText } from "@/shared/lib/text";

export function HostSettingSection({
  title,
  footer,
  failure,
  query,
  loadFailed,
  children,
}: PropsWithChildren<{
  title?: string;
  footer?: string;
  failure: SaveFailure | null;
  query: { isError: boolean; error: unknown; isFetching: boolean; refetch: () => Promise<unknown> };
  loadFailed: string;
}>) {
  const { errorMessage } = useText();
  return (
    <SettingsSection title={title} footer={footer} failure={failure}>
      {children}
      {query.isError ? (
        <SettingsRow disclosure={false}>
          <RetryLine
            message={errorMessage(query.error, loadFailed)}
            retrying={query.isFetching}
            onRetry={() => void query.refetch()}
          />
        </SettingsRow>
      ) : null}
    </SettingsSection>
  );
}
