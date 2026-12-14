import { ArrowUpToLine, ChevronRight, ContextMenu, Pin, PinOff } from "@openbot/ui";
import { Show } from "solid-js";
import { useText } from "../../text";
import type { SidebarPinnedItem } from "./sidebar-pins";
import { useSidebarScope } from "./sidebar-scope";

export function SidebarPinSubmenu(menuProps: { item: SidebarPinnedItem; pinned: boolean; folderPinAllowed: boolean }) {
  const { chatIsFolderPinned, customSectionById, props } = useSidebarScope();
  const { t } = useText();
  const folderPinned = () => chatIsFolderPinned(menuProps.item);
  const folderPinShown = () =>
    menuProps.folderPinAllowed &&
    !menuProps.pinned &&
    props.onFolderPin !== undefined &&
    props.onFolderUnpin !== undefined &&
    customSectionById().has(props.layout.agentAssignments[menuProps.item.id] ?? "");
  const pinToTop = () => props.onPin(menuProps.item);
  const toggleFolderPin = () =>
    folderPinned() ? props.onFolderUnpin?.(menuProps.item) : props.onFolderPin?.(menuProps.item);
  const plainItem = () => (
    <ContextMenu.Item
      data-cuelume-tap="toggle"
      onSelect={() => (menuProps.pinned ? props.onUnpin(menuProps.item) : pinToTop())}
    >
      <Show when={menuProps.pinned} fallback={<Pin class="agent-context-icon size-4" aria-hidden="true" />}>
        <PinOff class="agent-context-icon size-4" aria-hidden="true" />
      </Show>
      <span>{menuProps.pinned ? t("sidebar.unpin") : t("sidebar.pin")}</span>
    </ContextMenu.Item>
  );
  return (
    <Show when={folderPinShown()} fallback={plainItem()}>
      <ContextMenu.Sub>
        <ContextMenu.SubTrigger data-cuelume-tap="toggle" onSelect={pinToTop}>
          <Pin class="agent-context-icon size-4" aria-hidden="true" />
          <span>{t("sidebar.pin")}</span>
          <ChevronRight class="agent-context-submenu-chevron size-4" aria-hidden="true" />
        </ContextMenu.SubTrigger>
        <ContextMenu.Portal>
          <ContextMenu.SubContent
            class="ui-action-menu agent-context-menu agent-context-submenu"
            aria-label={t("sidebar.pin")}
          >
            <ContextMenu.Item data-cuelume-tap="toggle" onSelect={pinToTop}>
              <ArrowUpToLine class="agent-context-icon size-4" aria-hidden="true" />
              <span>{t("sidebar.pinToTop")}</span>
            </ContextMenu.Item>
            <ContextMenu.Item data-cuelume-tap="toggle" onSelect={toggleFolderPin}>
              <Show when={folderPinned()} fallback={<Pin class="agent-context-icon size-4" aria-hidden="true" />}>
                <PinOff class="agent-context-icon size-4" aria-hidden="true" />
              </Show>
              <span>{folderPinned() ? t("sidebar.unpinFromFolder") : t("sidebar.pinInFolder")}</span>
            </ContextMenu.Item>
          </ContextMenu.SubContent>
        </ContextMenu.Portal>
      </ContextMenu.Sub>
    </Show>
  );
}
