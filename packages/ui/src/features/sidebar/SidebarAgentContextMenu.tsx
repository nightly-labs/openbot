import {
  AppWindow,
  Bell,
  BellOff,
  CheckCheck,
  ChevronRight,
  CircleDot,
  ContextMenu,
  Copy,
  CopyPlus,
  Ellipsis,
  MessageCirclePlus,
  Moon,
  RotateCcw,
  Upload,
} from "@openbot/ui";
import { Show } from "solid-js";
import type { AgentProfile } from "../../data";
import { useText } from "../../text";
import { DeleteIcon, EditIcon } from "./SidebarIcons";
import { SidebarMoveToSubmenu } from "./SidebarMoveToSubmenu";
import { SidebarPinSubmenu } from "./SidebarPinSubmenu";
import type { SidebarPinnedItem } from "./sidebar-pins";
import { useSidebarScope } from "./sidebar-scope";

export function SidebarAgentContextMenu(menuProps: { agent: AgentProfile; pinned: boolean; userHidden?: boolean }) {
  const { customSectionById, openDelete, props } = useSidebarScope();
  const { t } = useText();
  const ref = (): SidebarPinnedItem => ({ kind: "agent", id: menuProps.agent.id });
  const unread = () => props.unreadAgentIds?.has(menuProps.agent.id) ?? false;
  const muted = () => props.mutedAgentIds?.has(menuProps.agent.id) ?? false;
  const hasOpenActions = () =>
    !menuProps.userHidden && (props.onNewAgentThread !== undefined || props.onOpenAgentWindow !== undefined);
  const restoreLabel = () => {
    const assigned = props.layout.agentAssignments[menuProps.agent.id];
    const section = assigned ? customSectionById().get(assigned) : undefined;
    return section ? t("sidebar.agentMenu.restoreTo", { section: section.name }) : t("sidebar.agentMenu.restore");
  };
  return (
    <ContextMenu.Portal>
      <ContextMenu.Content class="agent-context-menu" aria-label={t("sidebar.agentMenu.label")}>
        <Show when={hasOpenActions()}>
          <Show when={props.onNewAgentThread}>
            {(start) => (
              <ContextMenu.Item onSelectAfterClose={() => start()(menuProps.agent.id)}>
                <MessageCirclePlus class="agent-context-icon size-4" aria-hidden="true" />
                <span>{t("sidebar.agentMenu.newThread")}</span>
              </ContextMenu.Item>
            )}
          </Show>
          <Show when={props.onOpenAgentWindow}>
            {(open) => (
              <ContextMenu.Item onSelect={() => open()(menuProps.agent.id)}>
                <AppWindow class="agent-context-icon size-4" aria-hidden="true" />
                <span>{t("sidebar.agentMenu.openWindow")}</span>
              </ContextMenu.Item>
            )}
          </Show>
          <ContextMenu.Separator />
        </Show>
        <SidebarPinSubmenu item={ref()} pinned={menuProps.pinned} folderPinAllowed={!menuProps.userHidden} />
        <Show when={unread() && props.onMarkAgentRead}>
          {(markRead) => (
            <ContextMenu.Item onSelect={() => markRead()(menuProps.agent.id)}>
              <CheckCheck class="agent-context-icon size-4" aria-hidden="true" />
              <span>{t("sidebar.agentMenu.markRead")}</span>
            </ContextMenu.Item>
          )}
        </Show>
        <Show when={!unread() && props.onMarkAgentUnread}>
          {(markUnread) => (
            <ContextMenu.Item onSelect={() => markUnread()(menuProps.agent.id)}>
              <CircleDot class="agent-context-icon size-4" aria-hidden="true" />
              <span>{t("sidebar.agentMenu.markUnread")}</span>
            </ContextMenu.Item>
          )}
        </Show>
        <Show when={props.onSetAgentMuted}>
          {(setMuted) => (
            <ContextMenu.Item data-cuelume-tap="toggle" onSelect={() => setMuted()(menuProps.agent.id, !muted())}>
              <Show when={muted()} fallback={<BellOff class="agent-context-icon size-4" aria-hidden="true" />}>
                <Bell class="agent-context-icon size-4" aria-hidden="true" />
              </Show>
              <span>{muted() ? t("sidebar.agentMenu.unmute") : t("sidebar.agentMenu.mute")}</span>
            </ContextMenu.Item>
          )}
        </Show>
        <ContextMenu.Separator />
        <ContextMenu.Item onSelect={() => props.onEditAgent(menuProps.agent.id)}>
          <EditIcon />
          <span>{t("sidebar.agentMenu.edit")}</span>
        </ContextMenu.Item>
        <SidebarMoveToSubmenu chatId={menuProps.agent.id} />
        <Show when={menuProps.userHidden && props.onRestoreAgent}>
          <ContextMenu.Item onSelectAfterClose={() => props.onRestoreAgent?.(menuProps.agent.id)}>
            <RotateCcw class="agent-context-icon size-4" aria-hidden="true" />
            <span>{restoreLabel()}</span>
          </ContextMenu.Item>
        </Show>
        <ContextMenu.Separator />
        <ContextMenu.Sub>
          <ContextMenu.SubTrigger>
            <Ellipsis class="agent-context-icon size-4" aria-hidden="true" />
            <span>{t("sidebar.agentMenu.more")}</span>
            <ChevronRight class="agent-context-submenu-chevron size-4" aria-hidden="true" />
          </ContextMenu.SubTrigger>
          <ContextMenu.Portal>
            <ContextMenu.SubContent
              class="ui-action-menu agent-context-menu agent-context-submenu"
              aria-label={t("sidebar.agentMenu.more")}
            >
              <Show when={!menuProps.userHidden && props.onPublishAgent}>
                {(publish) => (
                  <ContextMenu.Item onSelectAfterClose={() => publish()(menuProps.agent.id)}>
                    <Upload class="agent-context-icon size-4" aria-hidden="true" />
                    <span>{t("sidebar.agentMenu.publish")}</span>
                  </ContextMenu.Item>
                )}
              </Show>
              <ContextMenu.Item onSelect={() => void navigator.clipboard.writeText(menuProps.agent.id)}>
                <Copy class="agent-context-icon size-4" aria-hidden="true" />
                <span>{t("sidebar.agentMenu.copyId")}</span>
              </ContextMenu.Item>
              <Show when={props.duplicateSupported !== false && props.onDuplicateAgent}>
                <ContextMenu.Item
                  disabled={props.duplicatingAgentIds?.has(menuProps.agent.id) ?? false}
                  onSelect={() => void props.onDuplicateAgent?.(menuProps.agent.id).catch(() => undefined)}
                >
                  <CopyPlus class="agent-context-icon size-4" aria-hidden="true" />
                  <span>
                    {props.duplicatingAgentIds?.has(menuProps.agent.id)
                      ? t("sidebar.agentMenu.duplicating")
                      : t("sidebar.agentMenu.duplicate")}
                  </span>
                </ContextMenu.Item>
              </Show>
              <Show when={!menuProps.userHidden && props.onHideAgent}>
                <ContextMenu.Item onSelectAfterClose={() => props.onHideAgent?.(menuProps.agent.id)}>
                  <Moon class="agent-context-icon size-4" aria-hidden="true" />
                  <span>{t("sidebar.agentMenu.hide")}</span>
                </ContextMenu.Item>
              </Show>
              <Show when={props.deleteSupported !== false}>
                <ContextMenu.Separator />
                <ContextMenu.Item
                  class="ui-action-menu-danger agent-context-danger"
                  onSelect={() => openDelete("agent", menuProps.agent.id)}
                >
                  <DeleteIcon />
                  <span>{t("sidebar.agentMenu.delete")}</span>
                </ContextMenu.Item>
              </Show>
            </ContextMenu.SubContent>
          </ContextMenu.Portal>
        </ContextMenu.Sub>
      </ContextMenu.Content>
    </ContextMenu.Portal>
  );
}
