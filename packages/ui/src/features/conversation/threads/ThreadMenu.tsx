import {
  Archive,
  buttonVariants,
  ChevronDown,
  ChevronRight,
  ContextMenu,
  DropdownMenu,
  MessageCirclePlus,
} from "@openbot/ui";
import { createScrollFades } from "@openbot/ui/components/createScrollFades";
import { sidebarMessageTime } from "@openbot/ui/features/sidebar/sidebar-filtering";
import { useText } from "@openbot/ui/text";
import { createSignal, For, onSettled, Show } from "solid-js";
import { ThreadStatusMark, ThreadStatusText, ThreadTabIcon, threadAttention } from "./ThreadStatusMark";
import { ThreadTabMenuItems } from "./ThreadTabMenuItems";
import { ThreadTitle } from "./ThreadTitle";
import type { ThreadHeaderProps, ThreadRowMode, ThreadStem } from "./thread-types";

export function ThreadStemMark(props: { stem: ThreadStem }) {
  return (
    <span class="agent-threads-menu-stem" aria-hidden="true">
      <For each={props.stem.through}>
        {(line) => <span class={["agent-threads-stem-rail", line && "agent-threads-stem-line"]} />}
      </For>
      <span class={["agent-threads-stem-elbow", props.stem.last && "agent-threads-stem-last"]} />
    </span>
  );
}

function ThreadMenuList(props: ThreadHeaderProps & { onActions: (id: string, x: number, y: number) => void }) {
  const { format } = useText();
  const fades = createScrollFades();
  onSettled(() => fades.stop);
  const current = (id: string) => (id === props.activeId ? "true" : undefined);
  return (
    <div class={["agent-threads-menu-list", fades.classes()]} ref={fades.bind} onScroll={fades.measure}>
      <For each={props.threads}>
        {(thread) => (
          <DropdownMenu.Item
            class="agent-threads-menu-item"
            aria-current={current(thread.id)}
            onSelectAfterClose={() => props.onOpen(thread.id)}
            onContextMenu={(event: MouseEvent) => {
              event.preventDefault();
              props.onActions(thread.id, event.clientX, event.clientY);
            }}
            onKeyDown={(event: KeyboardEvent & { currentTarget: HTMLElement }) => {
              if (!isContextMenuKey(event)) return;
              event.preventDefault();
              const bounds = event.currentTarget.getBoundingClientRect();
              props.onActions(thread.id, bounds.left, bounds.bottom);
            }}
          >
            <Show when={thread.stem}>{(stem) => <ThreadStemMark stem={stem()} />}</Show>
            <ThreadTitle class="agent-threads-menu-title" title={thread.title} naming={thread.naming} />
            <ThreadStatusMark status={thread.status} unread={thread.unread} />
            <span class="agent-threads-menu-time ui-menu-trailing">{sidebarMessageTime(thread.updatedAt, format)}</span>
          </DropdownMenu.Item>
        )}
      </For>
    </div>
  );
}

function isContextMenuKey(event: KeyboardEvent): boolean {
  return event.key === "ContextMenu" || (event.shiftKey && event.key === "F10");
}

function ThreadMenuTrigger(
  props: ThreadHeaderProps & { mode: ThreadRowMode; onActions: (clientX: number, clientY: number) => void },
) {
  const { t } = useText();
  const active = () => props.tabs.find((thread) => thread.id === props.activeId);
  const switcher = () => (props.mode === "compact" ? active() : undefined);
  const unreadInMenu = () =>
    props.threads.some(
      (thread) =>
        (thread.unread ?? 0) > 0 &&
        thread.id !== props.activeId &&
        (props.mode !== "tabs" || !props.tabs.some((tab) => tab.id === thread.id)),
    );
  const allLabel = () => t(unreadInMenu() ? "conversation.threads.allUnread" : "conversation.threads.all");
  return (
    <Show
      when={switcher()}
      fallback={
        <DropdownMenu.Trigger
          class={buttonVariants({
            variant: "ghost",
            size: "icon-sm",
            class: "agent-threads-icon-button agent-threads-menu-button no-drag",
          })}
          aria-label={allLabel()}
          title={allLabel()}
        >
          <ChevronDown aria-hidden="true" />
          <Show when={unreadInMenu()}>
            <span class="agent-threads-menu-unread" aria-hidden="true" />
          </Show>
        </DropdownMenu.Trigger>
      }
    >
      {(thread) => (
        <DropdownMenu.Trigger
          class={buttonVariants({ variant: "ghost", size: "sm", class: "agent-threads-switcher no-drag" })}
          data-attention={threadAttention(thread().status)}
          title={thread().title}
          aria-label={t("conversation.threads.current", { title: thread().title })}
          aria-description={unreadInMenu() ? t("conversation.threads.allUnread") : undefined}
          aria-keyshortcuts="Shift+F10"
          onContextMenu={(event: MouseEvent) => {
            event.preventDefault();
            props.onActions(event.clientX, event.clientY);
          }}
          onKeyDown={(event: KeyboardEvent & { currentTarget: HTMLElement }) => {
            if (!isContextMenuKey(event)) return;
            event.preventDefault();
            const bounds = event.currentTarget.getBoundingClientRect();
            props.onActions(bounds.left, bounds.bottom);
          }}
        >
          <span class="agent-threads-switcher-icon" aria-hidden="true">
            <ThreadTabIcon
              status={thread().status}
              idle={() => (thread().kind === "archived" ? <Archive aria-hidden="true" /> : undefined)}
            />
          </span>
          <ThreadTitle class="agent-threads-tab-title" title={thread().title} naming={thread().naming} />
          <ThreadStatusText status={thread().status} />
          <ChevronDown class="agent-threads-switcher-chevron" aria-hidden="true" />
          <Show when={unreadInMenu()}>
            <span class="agent-threads-menu-unread" aria-hidden="true" />
          </Show>
        </DropdownMenu.Trigger>
      )}
    </Show>
  );
}

export function ThreadMenu(props: ThreadHeaderProps & { mode: ThreadRowMode }) {
  const { t, format } = useText();
  let archivedMenu: HTMLDivElement | undefined;
  let actionsAnchor: HTMLElement | undefined;
  const [listOpen, setListOpen] = createSignal(false);
  const [actionsId, setActionsId] = createSignal("");
  const openActions = (id: string, clientX: number, clientY: number) => {
    const archived = props.archived.some((thread) => thread.id === id);
    if (
      !props.tabs.some((thread) => thread.id === id) &&
      !props.onDelete &&
      !(archived ? props.onRestore : props.onArchive)
    )
      return;
    setListOpen(false);
    setActionsId(id);
    actionsAnchor?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX, clientY }));
  };
  return (
    <>
      <DropdownMenu.Root open={listOpen()} onOpenChange={setListOpen} placement="bottom-start" gutter={4}>
        <ThreadMenuTrigger {...props} onActions={(x, y) => openActions(props.activeId, x, y)} />
        <DropdownMenu.Portal>
          <DropdownMenu.Content class="agent-threads-menu">
            <DropdownMenu.Item disabled={!props.canStartNew} onSelectAfterClose={props.onNew}>
              <MessageCirclePlus aria-hidden="true" />
              {t("conversation.threads.new")}
            </DropdownMenu.Item>
            <Show when={props.threads.length > 0}>
              <DropdownMenu.Separator />
              <ThreadMenuList {...props} onActions={openActions} />
            </Show>
            <Show when={props.archived.length > 0 || props.olderArchived}>
              <DropdownMenu.Separator />
              <DropdownMenu.Sub>
                <DropdownMenu.SubTrigger>
                  <Archive class="agent-context-icon size-4" aria-hidden="true" />
                  <span>{t("conversation.threads.archived")}</span>
                  <ChevronRight class="agent-context-submenu-chevron size-4" aria-hidden="true" />
                </DropdownMenu.SubTrigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.SubContent
                    ref={(element: HTMLDivElement) => {
                      archivedMenu = element;
                    }}
                    class="ui-action-menu agent-context-menu agent-context-submenu agent-threads-archived"
                  >
                    <For each={props.archived}>
                      {(thread) => (
                        <DropdownMenu.Item
                          class="agent-threads-menu-item"
                          disabled={!props.onRestore && !props.onDelete}
                          onSelectAfterClose={() => props.onRestore?.(thread.id)}
                          onContextMenu={(event: MouseEvent) => {
                            event.preventDefault();
                            openActions(thread.id, event.clientX, event.clientY);
                          }}
                          onKeyDown={(event: KeyboardEvent & { currentTarget: HTMLElement }) => {
                            if (!isContextMenuKey(event)) return;
                            event.preventDefault();
                            const bounds = event.currentTarget.getBoundingClientRect();
                            openActions(thread.id, bounds.left, bounds.bottom);
                          }}
                        >
                          <ThreadTitle class="agent-threads-menu-title" title={thread.title} naming={thread.naming} />
                          <span class="agent-threads-menu-time ui-menu-trailing">
                            {sidebarMessageTime(thread.updatedAt, format)}
                          </span>
                        </DropdownMenu.Item>
                      )}
                    </For>
                    <Show when={props.olderArchived}>
                      {(older) => (
                        <DropdownMenu.Item
                          class="agent-threads-menu-item"
                          closeOnSelect={false}
                          disabled={older().loading}
                          onSelect={() => {
                            archivedMenu?.focus();
                            props.onShowOlderArchived?.();
                          }}
                        >
                          {t("conversation.threads.archivedOlder")}
                        </DropdownMenu.Item>
                      )}
                    </Show>
                  </DropdownMenu.SubContent>
                </DropdownMenu.Portal>
              </DropdownMenu.Sub>
            </Show>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <ContextMenu.Root>
        <ContextMenu.Trigger hidden ref={(element) => (actionsAnchor = element)} />
        <ContextMenu.Portal>
          <ContextMenu.Content
            class="agent-threads-tab-menu"
            aria-label={props.tabText?.actions ?? t("conversation.threads.actions")}
          >
            <ThreadTabMenuItems header={props} threadId={actionsId()} />
          </ContextMenu.Content>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    </>
  );
}
