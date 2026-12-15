import { ConfirmDialog } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import type { AgentThreadTabsState } from "./agent-thread-tabs";

export function ThreadDeleteConfirmation(props: { tabs: AgentThreadTabsState }) {
  const { t } = useText();
  return (
    <ConfirmDialog
      open={props.tabs.deleteTarget() !== null}
      title={t("sidebar.delete.title", { name: props.tabs.deleteTarget()?.title ?? "" })}
      description={t("conversation.threads.deleteConfirm.body")}
      confirmLabel={t("common.delete")}
      initialFocus="cancel"
      onCancel={props.tabs.cancelRemove}
      onConfirm={props.tabs.confirmRemove}
    />
  );
}
