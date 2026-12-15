import { Archive, ContextMenu, PanelRight, PencilLine, RotateCcw, Trash2 } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { Show } from "solid-js";
import { TabCloseMenu } from "./TabCloseMenu";
import { type ThreadHeaderProps, threadBusy } from "./thread-types";

export function ThreadTabMenuItems(props: {
  header: ThreadHeaderProps;
  threadId: string;
  onRename?: (() => void) | undefined;
}) {
  const { t } = useText();
  const tabs = () => props.header.tabs;
  const target = () =>
    [...tabs(), ...props.header.threads, ...props.header.archived].find((thread) => thread.id === props.threadId);
  const index = () => tabs().findIndex((thread) => thread.id === props.threadId);
  const archived = () => props.header.archived.some((thread) => thread.id === props.threadId);
  const isSide = () => target()?.kind === "side";
  const busy = () => {
    const thread = target();
    return thread
      ? threadBusy(thread.status) || thread.status.kind === "queued" || thread.status.kind === "awaiting"
      : false;
  };
  const canDelete = () => isSide() && props.header.onDelete !== undefined;
  const canMoveToSide = () => isSide() && index() >= 0 && props.header.onMoveToSide !== undefined;
  const canRemove = () => isSide() && (props.header.onArchive !== undefined || canDelete());
  const hasOtherActions = () => props.onRename !== undefined || canMoveToSide() || canRemove();
  return (
    <>
      <Show when={props.onRename}>
        {(rename) => (
          <>
            <ContextMenu.Item onSelectAfterClose={() => rename()()}>
              <PencilLine class="agent-context-icon size-4" aria-hidden="true" />
              <span>{t("common.rename")}</span>
            </ContextMenu.Item>
            <ContextMenu.Separator />
          </>
        )}
      </Show>
      <Show when={canMoveToSide()}>
        <ContextMenu.Item onSelect={() => props.header.onMoveToSide?.(props.threadId)}>
          <PanelRight class="agent-context-icon size-4" aria-hidden="true" />
          <span>{t("conversation.threads.toSide")}</span>
        </ContextMenu.Item>
        <ContextMenu.Separator />
      </Show>
      <Show when={index() >= 0}>
        <TabCloseMenu
          nested={hasOtherActions()}
          onClose={() => props.header.onClose(props.threadId)}
          onCloseOthers={() => props.header.onCloseOthers(props.threadId)}
          onCloseLeft={() => props.header.onCloseToTheLeft(props.threadId)}
          onCloseRight={() => props.header.onCloseToTheRight(props.threadId)}
          hasOthers={tabs().some((thread) => thread.id !== props.threadId)}
          hasLeft={index() > 0}
          hasRight={index() < tabs().length - 1}
        />
      </Show>
      <Show when={canRemove()}>
        <Show when={index() >= 0}>
          <ContextMenu.Separator />
        </Show>
        <Show when={archived()}>
          <ContextMenu.Item onSelect={() => props.header.onRestore(props.threadId)}>
            <RotateCcw class="agent-context-icon size-4" aria-hidden="true" />
            <span>{t("conversation.threads.restore")}</span>
          </ContextMenu.Item>
        </Show>
        <Show when={!archived() && props.header.onArchive}>
          {(archive) => (
            <ContextMenu.Item disabled={busy()} onSelect={() => archive()(props.threadId)}>
              <Archive class="agent-context-icon size-4" aria-hidden="true" />
              <span>{t("conversation.threads.archive")}</span>
            </ContextMenu.Item>
          )}
        </Show>
        <Show when={canDelete()}>
          <ContextMenu.Item
            class="ui-action-menu-danger"
            disabled={busy()}
            onSelectAfterClose={() => props.header.onDelete?.(props.threadId)}
          >
            <Trash2 class="agent-context-icon size-4" aria-hidden="true" />
            <span>{t("common.delete")}</span>
          </ContextMenu.Item>
        </Show>
      </Show>
    </>
  );
}
