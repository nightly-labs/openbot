import { router, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { useServerUnavailableCause } from "@/features/servers/model/server-unavailable-cause";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { useMobileWorkspace } from "@/features/workspace/context/mobile-workspace-context";
import { useText } from "@/shared/lib/text";

export function TransferUnavailablePage({ serverId }: { serverId: string }) {
  const { t } = useText();
  const cause = useServerUnavailableCause(serverId, (checks) => checks.canTransferServer(serverId));
  return (
    <ServerUnavailablePage
      serverId={serverId}
      cause={cause}
      message={
        cause === "permission"
          ? t("mobile.server.transfer.unavailable")
          : cause === "update"
            ? t("mobile.server.transfer.unsupported")
            : undefined
      }
    />
  );
}

export function ServerTransferScreen() {
  const { t } = useText();
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const { servers, canTransferServer } = useMobileWorkspace();
  if (!canTransferServer(serverId)) return <TransferUnavailablePage serverId={serverId} />;
  const canCopy = servers.some((server) => server.id !== serverId && canTransferServer(server.id));
  return (
    <SettingsContent>
      <SettingsNote>{t("mobile.server.transfer.lede")}</SettingsNote>
      <SettingsSection title={t("mobile.server.transfer.title")} footer={t("mobile.server.transfer.notMoved")}>
        <SettingsRow
          supportingText={t("mobile.server.transfer.exportNote")}
          onPress={() => router.push({ pathname: "/server-settings/transfer-export", params: { serverId } })}
        >
          <Typography.Paragraph>{t("mobile.server.transfer.export")}</Typography.Paragraph>
        </SettingsRow>
        <SettingsRow
          supportingText={t("mobile.server.transfer.importNote")}
          onPress={() => router.push({ pathname: "/server-settings/transfer-import", params: { serverId } })}
        >
          <Typography.Paragraph>{t("mobile.server.transfer.import")}</Typography.Paragraph>
        </SettingsRow>
        {canCopy ? (
          <SettingsRow
            supportingText={t("mobile.server.transfer.copyNote")}
            onPress={() => router.push({ pathname: "/server-settings/transfer-copy", params: { serverId } })}
          >
            <Typography.Paragraph>{t("mobile.server.transfer.copy")}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
      </SettingsSection>
    </SettingsContent>
  );
}
