import {
  Archive,
  ArchiveRestore,
  ArrowRightToLine,
  CircleX,
  ContextMenu,
  PanelRight,
  PencilLine,
  Trash2,
  X,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { Show } from "solid-js";
import { type ThreadHeaderProps, threadBusy } from "./thread-types";

export function ThreadTabMenuItems(props: {
  header: ThreadHeaderProps;
  threadId: string;
  onRename?: (() => void) | undefined;
}) {
  const { t } = useText();
  const tabs = () => props.header.tabs;
  const target = () => tabs().find((thread) => thread.id === props.threadId);
  const index = () => tabs().findIndex((thread) => thread.id === props.threadId);
  const hasOthers = () => tabs().some((thread) => thread.id !== props.threadId);
  const hasTabsToTheRight = () => index() < tabs().length - 1;
  const isSide = () => target()?.kind === "side";
  const busy = () => {
    const thread = target();
    return thread ? threadBusy(thread) : false;
  };
  const canDelete = () => isSide() && props.header.onDelete !== undefined;
  const canMoveToSide = () => isSide() && props.header.onMoveToSide !== undefined;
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
      <ContextMenu.Item onSelect={() => props.header.onClose(props.threadId)}>
        <X class="agent-context-icon size-4" aria-hidden="true" />
        <span>{t("conversation.threads.closeTab")}</span>
      </ContextMenu.Item>
      <ContextMenu.Item disabled={!hasOthers()} onSelect={() => props.header.onCloseOthers(props.threadId)}>
        <CircleX class="agent-context-icon size-4" aria-hidden="true" />
        <span>{t("conversation.threads.closeOthers")}</span>
      </ContextMenu.Item>
      <ContextMenu.Item disabled={!hasTabsToTheRight()} onSelect={() => props.header.onCloseToTheRight(props.threadId)}>
        <ArrowRightToLine class="agent-context-icon size-4" aria-hidden="true" />
        <span>{t("conversation.threads.closeRight")}</span>
      </ContextMenu.Item>
      <Show when={target()?.kind === "archived"}>
        <ContextMenu.Separator />
        <ContextMenu.Item onSelect={() => props.header.onRestore(props.threadId)}>
          <ArchiveRestore class="agent-context-icon size-4" aria-hidden="true" />
          <span>{t("conversation.threads.restore")}</span>
        </ContextMenu.Item>
      </Show>
      <Show when={isSide() && (props.header.onArchive !== undefined || canDelete())}>
        <ContextMenu.Separator />
        <Show when={props.header.onArchive}>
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
            disabled={busy() || target()?.status.kind === "queued"}
            onSelect={() => props.header.onDelete?.(props.threadId)}
          >
            <Trash2 class="agent-context-icon size-4" aria-hidden="true" />
            <span>{t("common.delete")}</span>
          </ContextMenu.Item>
        </Show>
      </Show>
    </>
  );
}
