import type { UseQueryResult } from "@tanstack/react-query";
import { Typography } from "heroui-native";
import { View } from "react-native";
import { ConnectorLogo } from "@/features/servers/components/connector-logo";
import { CONNECTOR_TITLE_KEYS, type MobileConnectorId } from "@/features/servers/model/connectors";
import { SettingsContent, SettingsNote } from "@/features/settings/components/settings-content";
import { SaveError } from "@/shared/components/save-error";
import { LoadFailedView } from "@/shared/components/states/state-views";
import { useText } from "@/shared/lib/text";

export function ConnectorHeader({
  id,
  status,
  attention = false,
  description,
}: {
  id: MobileConnectorId;
  status: string | null;
  attention?: boolean;
  description: string;
}) {
  const { t } = useText();
  return (
    <View className="items-center gap-2 px-4">
      <ConnectorLogo id={id} size={64} />
      <Typography.Heading type="h4" align="center" className="mt-1">
        {t(CONNECTOR_TITLE_KEYS[id])}
      </Typography.Heading>
      {status ? (
        <Typography.Paragraph
          type="body-xs"
          align="center"
          className={attention ? "text-warning-text" : "text-grouped-secondary"}
        >
          {status}
        </Typography.Paragraph>
      ) : null}
      <Typography.Paragraph type="body-sm" align="center" className="text-grouped-secondary">
        {description}
      </Typography.Paragraph>
    </View>
  );
}

export function ConnectorError({ message, cause }: { message: string | null; cause?: unknown }) {
  return <SaveError error={message} cause={cause ?? undefined} className="-mt-4 px-4" />;
}

export function ConnectorLoading({
  query,
}: {
  query: Pick<UseQueryResult, "isError" | "error" | "isFetching" | "refetch">;
}) {
  const { t, errorMessage } = useText();
  return (
    <SettingsContent>
      {query.isError ? (
        <LoadFailedView
          title={t("mobile.server.connectors.loadFailedTitle")}
          message={errorMessage(query.error, t("mobile.server.connectors.readFailed"))}
          error={query.error}
          retrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <SettingsNote>{t("mobile.server.connectors.loading")}</SettingsNote>
      )}
    </SettingsContent>
  );
}
