import type { SharedTable } from "@openbot/contracts/ipc";
import { useQuery } from "@tanstack/react-query";
import { Typography } from "heroui-native";
import Table2 from "lucide-react-native/icons/table-2";
import { useState } from "react";
import { RowDeleteButton } from "@/features/agents/components/agent-files";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { SettingsNote, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { type MobileAgent, useMobileWorkspace } from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { LoadFailedView } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText, useText } from "@/shared/lib/text";

export function AgentSharedTables({ agent, available }: { agent: MobileAgent; available: boolean }) {
  const { t } = useText();
  const workspace = useMobileWorkspace();
  const queryScope = useQueryScope();
  const tables = useQuery({
    queryKey: queryKeys.sharedTables(queryScope, agent.serverId),
    queryFn: () => workspace.listSharedTables(agent.serverId),
    enabled: available,
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });

  if (!available) return null;
  if (tables.isPending) return <Typography.Paragraph>{t("mobile.agent.tables.loading")}</Typography.Paragraph>;
  if (tables.isError)
    return (
      <LoadFailedView
        icon={Table2}
        title={t("mobile.agent.tables.failed")}
        error={tables.error}
        retrying={tables.isFetching}
        onRetry={() => void tables.refetch()}
      />
    );
  return (
    <>
      <SettingsSection>
        {tables.data.map((table) => (
          <SharedTableRow key={table.name} agent={agent} table={table} onChanged={() => void tables.refetch()} />
        ))}
        {!tables.data.length ? (
          <SettingsRow>
            <Typography.Paragraph className="text-grouped-secondary">
              {t("mobile.agent.tables.empty")}
            </Typography.Paragraph>
          </SettingsRow>
        ) : null}
      </SettingsSection>
      <SettingsNote>{t("mobile.agent.tables.note")}</SettingsNote>
    </>
  );
}

function SharedTableRow({
  agent,
  table,
  onChanged,
}: {
  agent: MobileAgent;
  table: SharedTable;
  onChanged: () => void;
}) {
  const { t } = useText();
  const { agents, deleteSharedTable } = useMobileWorkspace();
  const [deleting, setDeleting] = useState(false);
  const owner = table.ownerAgentId
    ? agents.find((candidate) => candidate.id === table.ownerAgentId && candidate.serverId === agent.serverId)
    : undefined;
  const ownerLine = !table.ownerAgentId
    ? t("mobile.agent.tables.madeOutside")
    : owner
      ? t("mobile.agent.tables.keptBy", { name: owner.name })
      : t("mobile.agent.tables.keptByDeleted");
  const records =
    table.rowCount === null
      ? t("mobile.agent.tables.notCounted")
      : t("mobile.agent.tables.records", { count: table.rowCount });

  function confirmDelete() {
    showConfirmSheet(t("mobile.agent.tables.deleteTitle", { name: table.name }), t("mobile.agent.tables.deleteBody"), [
      { text: t("mobile.agent.tables.keep"), style: "cancel" },
      {
        text: t("common.delete"),
        style: "destructive",
        onPress: () => {
          setDeleting(true);
          deleteSharedTable(table.name, agent.serverId)
            .then(() => {
              void haptics.notification("success");
            })
            .catch((cause: unknown) => {
              const text = currentText();
              showFailureAlert(
                cause,
                "agent",
                text.t("mobile.agent.tables.deleteFailed"),
                text.errorMessage(cause, text.t("mobile.agent.tables.deleteFailedBody")),
              );
            })
            .finally(() => {
              setDeleting(false);
              onChanged();
            });
        },
      },
    ]);
  }

  return (
    <SettingsRow
      disclosure={false}
      disabled={deleting}
      supportingText={`${records} · ${ownerLine}`}
      trailing={
        <RowDeleteButton
          label={t("mobile.agent.tables.deleteNamed", { name: table.name })}
          deleting={deleting}
          onPress={confirmDelete}
        />
      }
    >
      <Typography numberOfLines={1}>{table.name}</Typography>
    </SettingsRow>
  );
}
