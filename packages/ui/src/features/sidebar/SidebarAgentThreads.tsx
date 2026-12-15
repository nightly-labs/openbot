import { Archive, Button, ChevronDown, ContextMenu, MessageCirclePlus, Popover, Trash2 } from "@openbot/ui";
import { createScrollFades } from "@openbot/ui/components/createScrollFades";
import type { JSX } from "@solidjs/web";
import { createEffect, createMemo, createSignal, For, onCleanup, onSettled, Show } from "solid-js";
import { useText } from "../../text";
import { ThreadStatusText, ThreadTabIcon } from "../conversation/threads/ThreadStatusMark";
import { ThreadTitle } from "../conversation/threads/ThreadTitle";
import { type ThreadItem, threadBusy } from "../conversation/threads/thread-types";
import { sidebarMessageTime } from "./sidebar-filtering";
import { useSidebarScope } from "./sidebar-scope";
import type { SidebarAgentThreads as SidebarAgentThreadsModel } from "./sidebar-types";

const CARD_OPEN_DELAY = 700;
const CARD_CLOSE_DELAY = 220;
const EARLIER_LIMIT = 3;

function needsLook(thread: ThreadItem): boolean {
  return thread.status.kind !== "idle" || (thread.unread ?? 0) > 0;
}

function shownThreads(threads: readonly ThreadItem[], openId: string | undefined, limit: number): ThreadItem[] {
  const latest = threads.slice(0, limit);
  const open = threads.find((thread) => thread.id === openId);
  if (!open || latest.includes(open)) return latest;
  return [...latest.slice(0, limit - 1), open];
}

function ThreadRowItem(props: {
  model: SidebarAgentThreadsModel;
  agentId: string;
  thread: ThreadItem;
  class?: string | undefined;
  index?: number | undefined;
  onMenuChange?: ((open: boolean) => void) | undefined;
  children: JSX.Element;
}) {
  const { t } = useText();
  const busy = () =>
    threadBusy(props.thread.status) || props.thread.status.kind === "queued" || props.thread.status.kind === "awaiting";
  let menuOpen = false;
  const menuChange = (open: boolean) => {
    menuOpen = open;
    props.onMenuChange?.(open);
  };
  onCleanup(() => {
    if (menuOpen) props.onMenuChange?.(false);
  });
  const style = () => (props.index === undefined ? undefined : { "--sidebar-thread-index": props.index });
  return (
    <Show
      when={props.model.onArchive || props.model.onDelete}
      fallback={
        <li class={props.class} style={style()}>
          {props.children}
        </li>
      }
    >
      <ContextMenu.Root modal={false} onOpenChange={menuChange}>
        <ContextMenu.Trigger as="li" class={props.class ?? ""} style={style() ?? {}}>
          {props.children}
        </ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Content class="agent-context-menu" aria-label={t("conversation.threads.actions")}>
            <Show when={props.model.onArchive}>
              {(archive) => (
                <ContextMenu.Item disabled={busy()} onSelect={() => archive()(props.agentId, props.thread.id)}>
                  <Archive class="agent-context-icon size-4" aria-hidden="true" />
                  <span>{t("conversation.threads.archive")}</span>
                </ContextMenu.Item>
              )}
            </Show>
            <Show when={props.model.onDelete}>
              {(remove) => (
                <ContextMenu.Item
                  class="ui-action-menu-danger"
                  disabled={busy()}
                  onSelectAfterClose={() => remove()(props.agentId, props.thread.id)}
                >
                  <Trash2 class="agent-context-icon size-4" aria-hidden="true" />
                  <span>{t("common.delete")}</span>
                </ContextMenu.Item>
              )}
            </Show>
          </ContextMenu.Content>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    </Show>
  );
}

function ThreadRow(props: {
  model: SidebarAgentThreadsModel;
  agentId: string;
  thread: ThreadItem;
  current: boolean;
  index: number;
  onOpen: () => void;
}) {
  const { format } = useText();
  return (
    <ThreadRowItem
      model={props.model}
      agentId={props.agentId}
      thread={props.thread}
      class="sidebar-thread-item"
      index={props.index}
    >
      <Button
        variant="ghost"
        class="sidebar-thread-row"
        aria-current={props.current ? "page" : undefined}
        onClick={props.onOpen}
      >
        <span class="sidebar-thread-icon" aria-hidden="true">
          <ThreadTabIcon status={props.thread.status} unread={props.thread.unread} />
        </span>
        <ThreadTitle class="sidebar-thread-title" title={props.thread.title} naming={props.thread.naming} />
        <ThreadStatusText status={props.thread.status} unread={props.thread.unread} />
        <span class="sidebar-thread-time">{sidebarMessageTime(props.thread.updatedAt, format)}</span>
      </Button>
    </ThreadRowItem>
  );
}

function InlineThreads(props: {
  model: SidebarAgentThreadsModel;
  agentId: string;
  agentName: string;
  threads: readonly ThreadItem[];
  open: boolean;
}) {
  const { t } = useText();
  const [all, setAll] = createSignal(false);
  const active = () => props.threads.filter(needsLook);
  const earlier = () => props.threads.filter((thread) => !needsLook(thread));
  const shownEarlier = () =>
    all() ? earlier() : shownThreads(earlier(), props.model.openId(props.agentId), EARLIER_LIMIT);
  const shown = () => [...active(), ...shownEarlier()];
  return (
    <div class="sidebar-threads" data-open={props.open ? "" : undefined} inert={!props.open}>
      <div class="sidebar-threads-clip">
        <ul class="sidebar-threads-list" aria-label={t("sidebar.threads.label", { name: props.agentName })}>
          <For each={shown()} keyed={(thread) => thread.id}>
            {(thread, index) => (
              <ThreadRow
                model={props.model}
                agentId={props.agentId}
                thread={thread()}
                current={props.model.openId(props.agentId) === thread().id}
                index={index()}
                onOpen={() => props.model.onOpen(props.agentId, thread().id)}
              />
            )}
          </For>
          <Show when={earlier().length > EARLIER_LIMIT}>
            <li class="sidebar-thread-item" style={{ "--sidebar-thread-index": shown().length }}>
              <Button
                variant="ghost"
                class="sidebar-thread-row sidebar-thread-more"
                aria-expanded={all() ? "true" : "false"}
                onClick={() => setAll(!all())}
              >
                <span class="sidebar-thread-icon" aria-hidden="true">
                  <ChevronDown class="sidebar-thread-more-icon" />
                </span>
                <span class="sidebar-thread-title">
                  {all()
                    ? t("sidebar.threads.less")
                    : t("sidebar.threads.more", { count: earlier().length - shownEarlier().length })}
                </span>
              </Button>
            </li>
          </Show>
        </ul>
      </div>
    </div>
  );
}

function ThreadCard(props: {
  model: SidebarAgentThreadsModel;
  agentId: string;
  agentName: string;
  threads: readonly ThreadItem[];
  open: boolean;
  anchor: HTMLElement | undefined;
  onKeep: () => void;
  onLeave: () => void;
  onClose: () => void;
}) {
  const { format, t } = useText();
  const [rowMenuOpen, setRowMenuOpen] = createSignal(false);
  const fades = createScrollFades();
  onSettled(() => fades.stop);
  let content: HTMLElement | undefined;
  const pick = (action: () => void) => {
    props.onClose();
    action();
  };
  const rowMenuChange = (open: boolean) => {
    setRowMenuOpen(open);
    if (open) props.onKeep();
    else if (!content?.matches(":hover") && !props.anchor?.matches(":hover")) props.onLeave();
  };
  createEffect(
    () => props.open,
    (open) => {
      if (!open) setRowMenuOpen(false);
    },
  );
  return (
    <Popover.Root
      open={props.open}
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
      anchorRef={() => props.anchor}
      placement="right-start"
      gutter={14}
      modal={false}
    >
      <Popover.Portal>
        <Popover.Content
          ref={(element: HTMLElement) => {
            content = element;
          }}
          class="ui-action-menu sidebar-threads-card"
          aria-label={t("sidebar.threads.label", { name: props.agentName })}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            if (rowMenuOpen()) event.preventDefault();
          }}
          onPointerEnter={props.onKeep}
          onPointerLeave={() => {
            if (!rowMenuOpen()) props.onLeave();
          }}
        >
          <Show when={props.model.onNew}>
            {(onNew) => (
              <Button
                variant="ghost"
                class="sidebar-threads-card-row sidebar-threads-card-new"
                onClick={() => pick(() => onNew()(props.agentId))}
              >
                <span class="sidebar-threads-card-icon" aria-hidden="true">
                  <MessageCirclePlus />
                </span>
                <span class="sidebar-threads-card-title">{t("sidebar.agentMenu.newThread")}</span>
              </Button>
            )}
          </Show>
          <ul class={["sidebar-threads-card-list", fades.classes()]} ref={fades.bind} onScroll={fades.measure}>
            <For each={props.threads} keyed={(thread) => thread.id}>
              {(thread) => (
                <ThreadRowItem
                  model={props.model}
                  agentId={props.agentId}
                  thread={thread()}
                  onMenuChange={rowMenuChange}
                >
                  <Button
                    variant="ghost"
                    class="sidebar-threads-card-row"
                    aria-current={props.model.openId(props.agentId) === thread().id ? "page" : undefined}
                    onClick={() => pick(() => props.model.onOpen(props.agentId, thread().id))}
                  >
                    <span class="sidebar-threads-card-icon" aria-hidden="true">
                      <ThreadTabIcon status={thread().status} unread={thread().unread} />
                    </span>
                    <ThreadTitle class="sidebar-threads-card-title" title={thread().title} naming={thread().naming} />
                    <ThreadStatusText status={thread().status} unread={thread().unread} />
                    <span class="sidebar-threads-card-time">{sidebarMessageTime(thread().updatedAt, format)}</span>
                  </Button>
                </ThreadRowItem>
              )}
            </For>
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function SidebarAgentThreads(threadProps: {
  model: SidebarAgentThreadsModel;
  agentId: string;
  agentName: string;
  row: HTMLElement | undefined;
  menuOpen: boolean;
  onCardChange?: ((open: boolean) => void) | undefined;
}) {
  const { t } = useText();
  const { agentThreadsOpen, toggleAgentThreads } = useSidebarScope();
  const threads = createMemo(() => threadProps.model.threads(threadProps.agentId));
  const expanded = () => agentThreadsOpen(threadProps.agentId);
  const [card, setCard] = createSignal(false);
  let openTimer: ReturnType<typeof setTimeout> | undefined;
  let closeTimer: ReturnType<typeof setTimeout> | undefined;
  const clear = () => {
    clearTimeout(openTimer);
    clearTimeout(closeTimer);
  };
  const close = () => {
    clear();
    setCard(false);
  };
  const arm = () => {
    clear();
    threadProps.model.load(threadProps.agentId);
    if (expanded()) return;
    openTimer = setTimeout(() => {
      if (!expanded() && !threadProps.menuOpen && threads().length > 0) setCard(true);
    }, CARD_OPEN_DELAY);
  };
  const leave = () => {
    clear();
    closeTimer = setTimeout(() => setCard(false), CARD_CLOSE_DELAY);
  };

  createEffect(expanded, (open) => {
    if (open) threadProps.model.load(threadProps.agentId);
  });
  createEffect(card, (open) => {
    threadProps.onCardChange?.(open);
  });
  createEffect(
    () => threads().length === 0,
    (empty) => {
      if (empty) close();
    },
  );
  onCleanup(() => {
    clear();
    threadProps.onCardChange?.(false);
  });
  createEffect(
    () => threadProps.menuOpen,
    (menuOpen) => {
      if (menuOpen) close();
    },
  );
  createEffect(
    () => threadProps.row,
    (row) => {
      if (!row) return;
      const load = () => threadProps.model.load(threadProps.agentId);
      row.addEventListener("pointerenter", arm);
      row.addEventListener("pointerleave", leave);
      row.addEventListener("focus", load);
      row.addEventListener("pointerdown", close);
      return () => {
        clear();
        row.removeEventListener("pointerenter", arm);
        row.removeEventListener("pointerleave", leave);
        row.removeEventListener("focus", load);
        row.removeEventListener("pointerdown", close);
      };
    },
  );

  return (
    <Show when={threads().length > 0}>
      <Button
        variant="ghost"
        class="sidebar-threads-toggle"
        data-open={expanded() ? "" : undefined}
        aria-expanded={expanded() ? "true" : "false"}
        aria-label={t("sidebar.threads.label", { name: threadProps.agentName })}
        title={expanded() ? t("sidebar.threads.hide") : t("sidebar.threads.show")}
        onClick={() => {
          close();
          toggleAgentThreads(threadProps.agentId);
        }}
      >
        <ChevronDown class="sidebar-threads-toggle-icon" aria-hidden="true" />
      </Button>
      <InlineThreads
        model={threadProps.model}
        agentId={threadProps.agentId}
        agentName={threadProps.agentName}
        threads={threads()}
        open={expanded()}
      />
      <ThreadCard
        model={threadProps.model}
        agentId={threadProps.agentId}
        agentName={threadProps.agentName}
        threads={threads()}
        open={card()}
        anchor={threadProps.row}
        onKeep={clear}
        onLeave={leave}
        onClose={close}
      />
    </Show>
  );
}
