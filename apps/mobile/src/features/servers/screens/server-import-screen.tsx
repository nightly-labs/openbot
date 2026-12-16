import type { AgentImportSkillSource } from "@openbot/contracts/ipc";
import { router, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { useServerUnavailableCause } from "@/features/servers/model/server-unavailable-cause";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { useMobileWorkspace } from "@/features/workspace/context/mobile-workspace-context";
import { useText } from "@/shared/lib/text";

export const IMPORT_SOURCE_NAMES = {
  "grok-bot": "Grok Bot",
  "hermes-agent": "Hermes Agent",
} as const satisfies Record<AgentImportSkillSource, string>;

export function ImportUnavailablePage({ serverId }: { serverId: string }) {
  const { t } = useText();
  const cause = useServerUnavailableCause(serverId, (checks) => checks.canImportAgents(serverId), "member");
  return (
    <ServerUnavailablePage
      serverId={serverId}
      cause={cause}
      message={cause === "offline" ? t("mobile.server.import.unavailable") : undefined}
    />
  );
}

export function ServerImportScreen() {
  const { t } = useText();
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const { canImportAgents, canTransferServer } = useMobileWorkspace();
  if (!canImportAgents(serverId)) return <ImportUnavailablePage serverId={serverId} />;
  const open = (source: AgentImportSkillSource) =>
    router.push({ pathname: "/server-settings/import-guide", params: { serverId, source } });
  return (
    <SettingsContent>
      <SettingsSection title={t("mobile.server.import.sourceTitle")} footer={t("mobile.server.import.sourceLede")}>
        <SettingsRow supportingText={t("mobile.server.import.hermesNote")} onPress={() => open("hermes-agent")}>
          <Typography.Paragraph>{IMPORT_SOURCE_NAMES["hermes-agent"]}</Typography.Paragraph>
        </SettingsRow>
        <SettingsRow supportingText={t("mobile.server.import.grokNote")} onPress={() => open("grok-bot")}>
          <Typography.Paragraph>{IMPORT_SOURCE_NAMES["grok-bot"]}</Typography.Paragraph>
        </SettingsRow>
        {canTransferServer(serverId) ? (
          <SettingsRow
            supportingText={t("mobile.server.import.transferNote")}
            onPress={() => router.push({ pathname: "/server-settings/transfer", params: { serverId } })}
          >
            <Typography.Paragraph>{t("mobile.server.import.transfer")}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
      </SettingsSection>
    </SettingsContent>
  );
}
