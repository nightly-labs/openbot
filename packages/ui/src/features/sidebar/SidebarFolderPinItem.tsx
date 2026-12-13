import { ContextMenu, Pin, PinOff } from "@openbot/ui";
import { Show } from "solid-js";
import { useText } from "../../text";
import type { SidebarPinnedItem } from "./sidebar-pins";
import { useSidebarScope } from "./sidebar-scope";

export function SidebarFolderPinItem(itemProps: { item: SidebarPinnedItem }) {
  const { chatIsFolderPinned, customSectionById, props } = useSidebarScope();
  const { t } = useText();
  const pinned = () => chatIsFolderPinned(itemProps.item);
  const inFolder = () => customSectionById().has(props.layout.agentAssignments[itemProps.item.id] ?? "");
  return (
    <Show when={props.onFolderPin && props.onFolderUnpin && inFolder()}>
      <ContextMenu.Item
        data-cuelume-tap="toggle"
        onSelect={() => (pinned() ? props.onFolderUnpin?.(itemProps.item) : props.onFolderPin?.(itemProps.item))}
      >
        <Show when={pinned()} fallback={<Pin class="agent-context-icon size-4" aria-hidden="true" />}>
          <PinOff class="agent-context-icon size-4" aria-hidden="true" />
        </Show>
        <span>{pinned() ? t("sidebar.unpinFromFolder") : t("sidebar.pinInFolder")}</span>
      </ContextMenu.Item>
    </Show>
  );
}

export function SidebarFolderPinMark(markProps: { item: SidebarPinnedItem }) {
  const { chatIsFolderPinned } = useSidebarScope();
  const { t } = useText();
  return (
    <Show when={chatIsFolderPinned(markProps.item)}>
      <span class="agent-row-access" title={t("sidebar.pinnedInFolder")}>
        <Pin aria-hidden="true" />
      </span>
    </Show>
  );
}
