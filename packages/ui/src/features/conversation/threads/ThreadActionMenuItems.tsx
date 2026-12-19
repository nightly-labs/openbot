import { Archive, ArchiveRestore, ContextMenu, Trash2 } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { Show } from "solid-js";

export function ThreadActionMenuItems(props: {
  busy: boolean;
  deleteBusy?: boolean | undefined;
  itemClass?: string;
  onArchive?: (() => void) | undefined;
  onRestore?: (() => void) | undefined;
  onDelete?: (() => void) | undefined;
}) {
  const { t } = useText();
  return (
    <>
      <Show when={props.onRestore}>
        {(restore) => (
          <ContextMenu.Item class={props.itemClass ?? ""} onSelect={() => restore()()}>
            <ArchiveRestore class="agent-context-icon size-4" aria-hidden="true" />
            <span>{t("conversation.threads.restore")}</span>
          </ContextMenu.Item>
        )}
      </Show>
      <Show when={props.onArchive}>
        {(archive) => (
          <ContextMenu.Item class={props.itemClass ?? ""} disabled={props.busy} onSelect={() => archive()()}>
            <Archive class="agent-context-icon size-4" aria-hidden="true" />
            <span>{t("conversation.threads.archive")}</span>
          </ContextMenu.Item>
        )}
      </Show>
      <Show when={props.onDelete}>
        {(remove) => (
          <ContextMenu.Item
            class={`${props.itemClass ?? ""} ui-action-menu-danger`}
            disabled={props.deleteBusy ?? props.busy}
            onSelectAfterClose={() => remove()()}
          >
            <Trash2 class="agent-context-icon size-4" aria-hidden="true" />
            <span>{t("common.delete")}</span>
          </ContextMenu.Item>
        )}
      </Show>
    </>
  );
}
