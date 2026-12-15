import { ArrowLeftToLine, ArrowRightToLine, ChevronRight, CircleX, ContextMenu, X } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { Show } from "solid-js";

export interface TabCloseMenuProps {
  nested: boolean;
  onClose: () => void;
  onCloseOthers: () => void;
  onCloseLeft: () => void;
  onCloseRight: () => void;
  hasOthers: boolean;
  hasLeft: boolean;
  hasRight: boolean;
  itemClass?: string | undefined;
}

export function TabCloseMenu(props: TabCloseMenuProps) {
  const { t } = useText();
  const items = () => (
    <>
      <ContextMenu.Item class={props.itemClass} onSelect={props.onClose}>
        <X class="agent-context-icon size-4" aria-hidden="true" />
        <span>{t("conversation.threads.closeTab")}</span>
      </ContextMenu.Item>
      <ContextMenu.Item class={props.itemClass} disabled={!props.hasOthers} onSelect={props.onCloseOthers}>
        <CircleX class="agent-context-icon size-4" aria-hidden="true" />
        <span>{t("conversation.threads.closeOthers")}</span>
      </ContextMenu.Item>
      <ContextMenu.Item class={props.itemClass} disabled={!props.hasLeft} onSelect={props.onCloseLeft}>
        <ArrowLeftToLine class="agent-context-icon size-4" aria-hidden="true" />
        <span>{t("conversation.threads.closeLeft")}</span>
      </ContextMenu.Item>
      <ContextMenu.Item class={props.itemClass} disabled={!props.hasRight} onSelect={props.onCloseRight}>
        <ArrowRightToLine class="agent-context-icon size-4" aria-hidden="true" />
        <span>{t("conversation.threads.closeRight")}</span>
      </ContextMenu.Item>
    </>
  );
  return (
    <Show when={props.nested} fallback={items()}>
      <ContextMenu.Sub>
        <ContextMenu.SubTrigger class={props.itemClass} onSelect={props.onClose}>
          <X class="agent-context-icon size-4" aria-hidden="true" />
          <span>{t("conversation.threads.closeTab")}</span>
          <ChevronRight class="ui-menu-trailing size-4" aria-hidden="true" />
        </ContextMenu.SubTrigger>
        <ContextMenu.Portal>
          <ContextMenu.SubContent class="ui-action-menu" aria-label={t("conversation.threads.closeTab")}>
            {items()}
          </ContextMenu.SubContent>
        </ContextMenu.Portal>
      </ContextMenu.Sub>
    </Show>
  );
}
