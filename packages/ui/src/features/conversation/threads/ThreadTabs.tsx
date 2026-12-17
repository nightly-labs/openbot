import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { sourceTextValues } from "@openbot/i18n";
import { Archive, ContextMenu, Input, SlidingTabs, X } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createSignal, For, flush, onSettled, Show } from "solid-js";
import { createDragScrollStep } from "../../../components/createDragScroll";
import { modelPickerFit } from "../model-picker-fit";
import { ThreadStatusText, ThreadTabIcon, threadAttention } from "./ThreadStatusMark";
import { ThreadTabGhost } from "./ThreadTabGhost";
import { ThreadTabMenuItems } from "./ThreadTabMenuItems";
import { ThreadTitle } from "./ThreadTitle";
import { setCarriedThreadTab, sidePanelTabRow, swallowNextClick } from "./thread-tab-drag";
import { MAIN_THREAD_ID, type ThreadHeaderProps, type ThreadItem } from "./thread-types";

const FADE = 24;
const DRAG_START = 4;
const DRAG_EDGE = 40;
const DRAG_SCROLL_MAX = 12;
const CHOICE_EVENTS = ["pointerdown", "click", "keydown"];
const RENAME_FOCUS_GUARD = 400;

interface Rename {
  id: string;
  title: string;
  left: number;
  width: number;
}

interface TabDrag {
  id: string;
  pointerId: number;
  startX: number;
  startY: number;
  startScroll: number;
  x: number;
  moving: boolean;
  away: boolean;
  target: number;
  frame: number;
}

function renamable(props: ThreadHeaderProps, thread: ThreadItem | undefined): boolean {
  return thread?.kind === "side" && props.onRename !== undefined;
}

function ThreadTab(props: {
  thread: ThreadItem;
  icon: ((id: string) => JSX.Element) | undefined;
  menuOpen: boolean;
  onClose: () => void;
  onMove: (step: -1 | 1) => void;
  onRename: () => void;
  renaming: boolean;
}) {
  const { t, format } = useText();
  const tabTitle = () => {
    const title = props.thread.title;
    const time = sourceTextValues(title, "status.agent.meetThreadTitle")?.time;
    if (!time) return title;
    const date = new Date(`${time.replace(" ", "T")}Z`);
    if (Number.isNaN(date.getTime())) return title;
    return t("chat.meet.tab", { time: format.date(date, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) });
  };
  const stop = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
  };
  const menuMark = () => (props.menuOpen ? "" : undefined);
  const renameMark = () => (props.renaming ? "" : undefined);
  let closePressed = false;
  const closeLabel = () => t("conversation.threads.closeTab");
  return (
    <SlidingTabs.Trigger
      value={props.thread.id}
      class="agent-threads-tab no-drag"
      data-thread-id={props.thread.id}
      data-attention={threadAttention(props.thread.status)}
      data-menu-open={menuMark()}
      data-renaming={renameMark()}
      title={props.thread.title}
      onDblClick={(event: MouseEvent) => {
        if (event.target instanceof Element && event.target.closest(".agent-threads-tab-close")) return;
        props.onRename();
      }}
      onAuxClick={(event: MouseEvent) => {
        if (event.button === 1) props.onClose();
      }}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key === "Delete" || event.key === "Backspace") {
          event.preventDefault();
          props.onClose();
        } else if (event.key === "F2") {
          event.preventDefault();
          props.onRename();
        } else if (event.altKey && event.shiftKey && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
          stop(event);
          props.onMove(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}
    >
      <span
        class="agent-threads-tab-close"
        aria-hidden="true"
        title={closeLabel()}
        onPointerDown={(event) => {
          stop(event);
          closePressed = !props.renaming;
        }}
        onMouseDown={stop}
        onClick={(event) => {
          stop(event);
          if (closePressed) props.onClose();
          closePressed = false;
        }}
      >
        <span class="agent-threads-tab-icon">
          <ThreadTabIcon
            status={props.thread.status}
            unread={props.thread.unread}
            idle={() =>
              props.thread.kind === "archived" ? <Archive aria-hidden="true" /> : props.icon?.(props.thread.id)
            }
          />
        </span>
        <X class="agent-threads-tab-x" />
      </span>
      <Show when={props.thread.kind === "archived"}>
        <span class="sr-only">{t("conversation.threads.archived")}</span>
      </Show>
      <ThreadTitle class="agent-threads-tab-title" title={tabTitle()} naming={props.thread.naming} />
      <ThreadStatusText status={props.thread.status} unread={props.thread.unread} />
    </SlidingTabs.Trigger>
  );
}

export function ThreadTabs(props: ThreadHeaderProps) {
  const { t } = useText();
  let list: HTMLDivElement | undefined;
  let area: HTMLDivElement | undefined;
  const [menuTarget, setMenuTarget] = createSignal<string | null>(null);
  const [menuOpen, setMenuOpen] = createSignal(false);
  const [renaming, setRenaming] = createSignal<Rename | null>(null);
  let renameAt = Number.NEGATIVE_INFINITY;
  const [fill, setFill] = createSignal({ x: 0, width: 0 });
  const [ready, setReady] = createSignal(false);
  const [dragged, setDragged] = createSignal<{ id: string; x: number } | null>(null);
  const fillX = () => {
    const drag = dragged();
    return drag?.id === props.activeId ? fill().x + drag.x : fill().x;
  };
  const fillStyle = () => `transform: translateX(${fillX()}px); width: ${fill().width}px;`;
  let move: (id: string, step: -1 | 1) => void = () => {};
  let choosing = false;
  const initializing = () => (ready() ? undefined : "");

  onSettled(() => {
    const element = list;
    if (!element) return;
    let drag: TabDrag | null = null;
    const showAllTabs = () => {
      for (const tab of element.querySelectorAll("[data-outside]")) tab.removeAttribute("data-outside");
    };
    const markOutsideTabs = () => {
      if (drag?.moving || element.querySelector(":focus-visible")) {
        showAllTabs();
        return;
      }
      const start = element.scrollLeft;
      const end = start + element.clientWidth;
      const marks = [...element.querySelectorAll<HTMLElement>(".agent-threads-tab")].map((tab) => ({
        tab,
        outside: tab.offsetLeft + tab.offsetWidth <= start || tab.offsetLeft >= end,
      }));
      for (const { tab, outside } of marks) tab.toggleAttribute("data-outside", outside);
    };
    let markFrame = 0;
    const markSoon = () => {
      cancelAnimationFrame(markFrame);
      markFrame = requestAnimationFrame(markOutsideTabs);
    };
    const onTabKey = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      showAllTabs();
      markSoon();
    };
    const onTabSlid = (event: TransitionEvent) => {
      if (event.propertyName === "transform") markSoon();
    };
    const edges = () => {
      const max = element.scrollWidth - element.clientWidth;
      element.toggleAttribute("data-more-before", element.scrollLeft > 1);
      element.toggleAttribute("data-more-after", element.scrollLeft < max - 1);
      markOutsideTabs();
    };
    const header = element.closest<HTMLElement>(".conversation-header");
    const overflows = () => {
      if (element.scrollWidth - element.clientWidth > 1) return true;
      const tab = element.querySelector<HTMLElement>(".agent-threads-tab");
      return (
        tab !== null && tab.getBoundingClientRect().width < Number.parseFloat(getComputedStyle(tab).maxWidth) - 0.5
      );
    };
    const picker = header ? modelPickerFit(header, overflows, () => measure()) : undefined;
    const measure = () => {
      picker?.fit();
      const tab = element.querySelector<HTMLElement>('.agent-threads-tab[aria-selected="true"]');
      if (!tab) {
        setFill((current) => ({ x: current.x, width: 0 }));
        edges();
        return;
      }
      setFill({ x: tab.offsetLeft, width: tab.offsetWidth });
      if (drag?.moving) return;
      const start = tab.offsetLeft - FADE;
      const end = tab.offsetLeft + tab.offsetWidth + FADE - element.clientWidth;
      if (start < element.scrollLeft) element.scrollLeft = start;
      else if (end > element.scrollLeft) element.scrollLeft = end;
      edges();
    };
    let keyAt = Number.NEGATIVE_INFINITY;
    const focusSelected = () => element.querySelector<HTMLElement>('.agent-threads-tab[aria-selected="true"]')?.focus();
    const resize = new ResizeObserver(measure);
    resize.observe(element);
    if (header) resize.observe(header);
    const observeTabs = () => {
      for (const tab of element.querySelectorAll(".agent-threads-tab")) resize.observe(tab);
    };
    const changes = new MutationObserver(() => {
      observeTabs();
      measure();
      if (document.activeElement === document.body && performance.now() - keyAt < 500) focusSelected();
    });
    changes.observe(element, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-selected"] });
    observeTabs();
    measure();
    const frame = requestAnimationFrame(() => setReady(true));

    const onKey = (event: KeyboardEvent) => {
      keyAt = event.key === "Tab" ? Number.NEGATIVE_INFINITY : performance.now();
      showAllTabs();
      markSoon();
    };
    const keepFocus = (event: FocusEvent) => {
      if (performance.now() - keyAt > 500) return;
      if (event.target instanceof Node && element.contains(event.target)) return;
      if (event.target instanceof Element && event.target.closest(".agent-threads-rename")) return;
      focusSelected();
    };
    const onPointer = () => {
      keyAt = Number.NEGATIVE_INFINITY;
    };
    const tabElements = () => [...element.querySelectorAll<HTMLElement>(".agent-threads-tab")];

    const reorder = (id: string, index: number) => {
      const focused = document.activeElement;
      const before = new Map(tabElements().map((tab) => [tab, tab.getBoundingClientRect().left]));
      for (const tab of before.keys()) {
        tab.style.transition = "none";
        tab.style.transform = "";
      }
      setDragged(null);
      props.onMove(id, index);
      flush();
      measure();
      let slides = false;
      for (const [tab, left] of before) {
        const offset = left - tab.getBoundingClientRect().left;
        if (Math.abs(offset) <= 0.5) continue;
        tab.style.transform = `translateX(${offset}px)`;
        slides = true;
      }
      if (slides) showAllTabs();
      element.getBoundingClientRect();
      for (const tab of before.keys()) {
        tab.style.transition = "";
        tab.style.transform = "";
      }
      if (slides && ![...before.keys()].some((tab) => tab.getAnimations().length > 0)) markSoon();
      if (focused instanceof HTMLElement && focused !== document.activeElement) focused.focus();
    };
    move = (id, step) => {
      const ids = tabElements().map((tab) => tab.dataset.threadId);
      const index = ids.indexOf(id) + step;
      if (index >= 0 && index < ids.length) reorder(id, index);
    };

    const follow = (current: TabDrag) => {
      const items = tabElements().map((tab) => ({ tab, left: tab.offsetLeft, width: tab.offsetWidth }));
      const index = items.findIndex((item) => item.tab.dataset.threadId === current.id);
      const self = items[index];
      const first = items[0];
      const last = items.at(-1);
      if (!self || !first || !last) return;
      const offset = Math.min(
        Math.max(current.x - current.startX + element.scrollLeft - current.startScroll, first.left - self.left),
        last.left + last.width - self.left - self.width,
      );
      const center = self.left + self.width / 2 + offset;
      current.target = items.filter((item, i) => {
        const itemCenter = item.left + item.width / 2;
        return i < index ? itemCenter < center : i > index && itemCenter <= center;
      }).length;
      const room = self.width + Number.parseFloat(getComputedStyle(element).columnGap || "0");
      items.forEach((item, i) => {
        if (i === index) {
          item.tab.style.transform = `translateX(${offset}px)`;
          return;
        }
        const shift = i > index && i <= current.target ? -room : i < index && i >= current.target ? room : 0;
        item.tab.style.transform = shift === 0 ? "" : `translateX(${shift}px)`;
      });
      setDragged({ id: current.id, x: offset });
    };
    const carryAway = (current: TabDrag, y: number) => {
      const thread = props.tabs.find((item) => item.id === current.id);
      const row = sidePanelTabRow(element);
      const away =
        thread?.kind === "side" &&
        props.onMoveToSide !== undefined &&
        row !== null &&
        current.x >= row.getBoundingClientRect().left;
      if (away !== current.away) {
        current.away = away;
        const tab = element.querySelector<HTMLElement>(`[data-thread-id="${CSS.escape(current.id)}"]`);
        tab?.setAttribute("data-dragged", away ? "away" : "");
        if (away) {
          for (const item of tabElements()) item.style.transform = "";
          setDragged(null);
        }
      }
      setCarriedThreadTab(away && thread ? { thread, from: "chat", x: current.x, y } : null);
      return away;
    };
    const scrollStep = createDragScrollStep();
    const autoScroll = (time: number) => {
      const current = drag;
      if (!current?.moving) return;
      if (current.away) {
        current.frame = requestAnimationFrame(autoScroll);
        return;
      }
      const box = element.getBoundingClientRect();
      const speed =
        current.x < box.left + DRAG_EDGE
          ? -(box.left + DRAG_EDGE - current.x) / 3
          : current.x > box.right - DRAG_EDGE
            ? (current.x - box.right + DRAG_EDGE) / 3
            : 0;
      const step = scrollStep(Math.max(-DRAG_SCROLL_MAX, Math.min(DRAG_SCROLL_MAX, speed)), time);
      if (step !== 0) {
        element.scrollLeft += step;
        follow(current);
      }
      current.frame = requestAnimationFrame(autoScroll);
    };
    const onDragMove = (event: PointerEvent) => {
      const current = drag;
      if (!current || event.pointerId !== current.pointerId) return;
      current.x = event.clientX;
      if (!current.moving) {
        if (Math.hypot(current.x - current.startX, event.clientY - current.startY) < DRAG_START) return;
        current.moving = true;
        showAllTabs();
        element.setAttribute("data-dragging", "");
        element.querySelector(`[data-thread-id="${CSS.escape(current.id)}"]`)?.setAttribute("data-dragged", "");
        current.frame = requestAnimationFrame(autoScroll);
      }
      if (!carryAway(current, event.clientY)) follow(current);
    };
    const onDragEnd = (event: PointerEvent) => {
      const current = drag;
      if (!current || event.pointerId !== current.pointerId) return;
      endDrag(current, event.type === "pointercancel");
    };
    const onDragKey = (event: KeyboardEvent) => {
      const current = drag;
      if (event.key !== "Escape" || !current?.moving) return;
      event.preventDefault();
      event.stopPropagation();
      endDrag(current, true);
    };
    const endDrag = (current: TabDrag, cancelled: boolean) => {
      drag = null;
      window.removeEventListener("pointermove", onDragMove);
      window.removeEventListener("pointerup", onDragEnd);
      window.removeEventListener("pointercancel", onDragEnd);
      window.removeEventListener("keydown", onDragKey, true);
      if (!current.moving) return;
      cancelAnimationFrame(current.frame);
      element.removeAttribute("data-dragging");
      element.querySelector("[data-dragged]")?.removeAttribute("data-dragged");
      setCarriedThreadTab(null);
      swallowNextClick();
      if (current.away && !cancelled) {
        setDragged(null);
        props.onMoveToSide?.(current.id);
        return;
      }
      reorder(
        current.id,
        cancelled ? tabElements().findIndex((tab) => tab.dataset.threadId === current.id) : current.target,
      );
    };
    const onDragStart = (event: PointerEvent) => {
      if (event.button !== 0 || !event.isPrimary || drag) return;
      if (!(event.target instanceof Element) || event.target.closest(".agent-threads-tab-close")) return;
      const id = event.target.closest<HTMLElement>(".agent-threads-tab")?.dataset.threadId;
      if (!id || (tabElements().length < 2 && !props.onMoveToSide)) return;
      drag = {
        id,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startScroll: element.scrollLeft,
        x: event.clientX,
        moving: false,
        away: false,
        target: 0,
        frame: 0,
      };
      window.addEventListener("pointermove", onDragMove);
      window.addEventListener("pointerup", onDragEnd);
      window.addEventListener("pointercancel", onDragEnd);
      window.addEventListener("keydown", onDragKey, true);
    };

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return;
      if (element.scrollWidth <= element.clientWidth) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      element.scrollLeft += event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 16 : event.deltaY;
    };

    const endChoice = () => {
      choosing = false;
    };
    const choose = (event: Event) => {
      choosing = true;
      window.addEventListener(event.type, endChoice, { once: true });
      setTimeout(endChoice);
    };
    for (const type of CHOICE_EVENTS) element.addEventListener(type, choose, { capture: true });
    element.addEventListener("keydown", onKey);
    element.addEventListener("focusin", markSoon);
    element.addEventListener("focusout", markSoon);
    element.addEventListener("transitionend", onTabSlid);
    element.addEventListener("transitioncancel", onTabSlid);
    document.addEventListener("keydown", onTabKey, true);
    element.addEventListener("scroll", edges, { passive: true });
    element.addEventListener("pointerdown", onDragStart);
    element.addEventListener("wheel", onWheel, { passive: false });
    document.addEventListener("focusin", keepFocus);
    document.addEventListener("pointerdown", onPointer, true);
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(markFrame);
      resize.disconnect();
      changes.disconnect();
      for (const type of CHOICE_EVENTS) {
        element.removeEventListener(type, choose, { capture: true });
        window.removeEventListener(type, endChoice);
      }
      element.removeEventListener("keydown", onKey);
      element.removeEventListener("focusin", markSoon);
      element.removeEventListener("focusout", markSoon);
      element.removeEventListener("transitionend", onTabSlid);
      element.removeEventListener("transitioncancel", onTabSlid);
      document.removeEventListener("keydown", onTabKey, true);
      element.removeEventListener("scroll", edges);
      element.removeEventListener("pointerdown", onDragStart);
      element.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointermove", onDragMove);
      window.removeEventListener("pointerup", onDragEnd);
      window.removeEventListener("pointercancel", onDragEnd);
      window.removeEventListener("keydown", onDragKey, true);
      if (drag) cancelAnimationFrame(drag.frame);
      if (drag?.away) setCarriedThreadTab(null);
      picker?.stop();
      document.removeEventListener("focusin", keepFocus);
      document.removeEventListener("pointerdown", onPointer, true);
    };
  });

  const tabOf = (id: string) =>
    list?.querySelector<HTMLElement>(`.agent-threads-tab[data-thread-id="${CSS.escape(id)}"]`);
  const threadOf = (id: string | null) => props.tabs.find((thread) => thread.id === id);

  const startRename = (id: string) => {
    const tab = tabOf(id);
    const thread = threadOf(id);
    const title = tab?.querySelector(".agent-threads-tab-title");
    if (!tab || !title || !area || !thread || !renamable(props, thread)) return;
    tab.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    const box = tab.getBoundingClientRect();
    const start = title.getBoundingClientRect().left;
    const end = box.right - (Number.parseFloat(getComputedStyle(tab).paddingRight) || 0);
    renameAt = performance.now();
    setRenaming({ id, title: thread.title, width: end - start, left: start - area.getBoundingClientRect().left });
  };
  const finishRename = (value: string | null, refocus: boolean) => {
    const edit = renaming();
    if (!edit) return;
    setRenaming(null);
    const title = value?.trim();
    if (title && title !== edit.title) props.onRename?.(edit.id, title);
    if (refocus) requestAnimationFrame(() => tabOf(edit.id)?.focus());
  };
  const isRenaming = (id: string) => renaming()?.id === id;
  const renameStyle = (edit: Rename) => `left: ${edit.left}px; width: ${edit.width}px;`;

  const pickTarget = (event: MouseEvent) => {
    const id =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>(".agent-threads-tab")?.dataset.threadId
        : undefined;
    if (!id) {
      event.preventDefault();
      return;
    }
    setMenuTarget(id);
  };
  const pickTouchTarget = (event: PointerEvent) => {
    if (event.pointerType === "mouse" || !(event.target instanceof Element)) return;
    const id = event.target.closest<HTMLElement>(".agent-threads-tab")?.dataset.threadId;
    if (id) setMenuTarget(id);
  };
  const target = () => threadOf(menuTarget());
  const isMenuTarget = (id: string) => menuOpen() && menuTarget() === id;
  const openChosen = (id: string) => {
    if (choosing) props.onOpen(id);
  };
  const closeTab = (id: string) => {
    const heading = area?.closest(".conversation-heading-group");
    props.onClose(id);
    requestAnimationFrame(() => {
      if (area?.isConnected || document.activeElement !== document.body) return;
      heading?.querySelector<HTMLElement>(".conversation-title")?.focus();
    });
  };

  return (
    <div ref={area} class="agent-threads-tabs-area">
      <ContextMenu.Root onOpenChange={setMenuOpen}>
        <ContextMenu.Trigger
          class="agent-threads-tabs-trigger"
          onContextMenu={pickTarget}
          onPointerDown={pickTouchTarget}
        >
          <SlidingTabs.Root class="agent-threads-tabs-root" value={props.activeId} onChange={openChosen}>
            <SlidingTabs.List
              ref={list}
              class="agent-threads-tabs"
              aria-label={props.tabText?.list ?? t("conversation.threads.open")}
            >
              <span
                class="ui-sliding-tabs-pill agent-threads-fill"
                aria-hidden="true"
                data-initializing={initializing()}
                style={fillStyle()}
              />
              <SlidingTabs.Trigger
                value={MAIN_THREAD_ID}
                class="agent-threads-main-key"
                disabled
                tabindex={-1}
                aria-hidden="true"
              />
              <For each={props.tabs} keyed={(thread) => thread.id}>
                {(thread) => (
                  <ThreadTab
                    thread={thread()}
                    icon={props.tabIcon}
                    menuOpen={isMenuTarget(thread().id)}
                    onClose={() => closeTab(thread().id)}
                    onMove={(step) => move(thread().id, step)}
                    onRename={() => startRename(thread().id)}
                    renaming={isRenaming(thread().id)}
                  />
                )}
              </For>
            </SlidingTabs.List>
          </SlidingTabs.Root>
        </ContextMenu.Trigger>
        <Show when={target()?.id} keyed>
          {(id) => (
            <ContextMenu.Portal>
              <ContextMenu.Content
                class="agent-threads-tab-menu"
                aria-label={props.tabText?.actions ?? t("conversation.threads.actions")}
              >
                <ThreadTabMenuItems
                  header={props}
                  threadId={id}
                  onRename={renamable(props, threadOf(id)) ? () => startRename(id) : undefined}
                />
              </ContextMenu.Content>
            </ContextMenu.Portal>
          )}
        </Show>
      </ContextMenu.Root>
      <ThreadTabGhost from="chat" />
      <Show when={renaming()}>
        {(edit) => (
          <Input
            ref={(field: HTMLInputElement) =>
              requestAnimationFrame(() => {
                field.focus();
                field.select();
              })
            }
            class="agent-threads-rename"
            size="sm"
            dir="auto"
            aria-label={props.tabText?.name ?? t("conversation.threads.name")}
            maxlength={props.tabText?.limit ?? INPUT_LIMITS.agentTaskTitle}
            defaultValue={edit().title}
            style={renameStyle(edit())}
            onKeyDown={(event: KeyboardEvent & { currentTarget: HTMLInputElement }) => {
              if (event.key === "Enter") {
                event.preventDefault();
                finishRename(event.currentTarget.value, true);
              } else if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                finishRename(null, true);
              }
            }}
            onBlur={(event: FocusEvent & { currentTarget: HTMLInputElement }) => {
              const field = event.currentTarget;
              if (performance.now() - renameAt < RENAME_FOCUS_GUARD) {
                requestAnimationFrame(() => field.focus());
                return;
              }
              finishRename(field.value, false);
            }}
          />
        )}
      </Show>
    </div>
  );
}
