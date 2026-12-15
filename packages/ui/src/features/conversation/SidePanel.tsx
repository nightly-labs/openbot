import type { AppTextKey } from "@openbot/i18n";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Badge,
  Button,
  buttonVariants,
  ChevronDown,
  ContextMenu,
  DropdownMenu,
  Ellipsis,
  FileNameText,
  Folder,
  fileNameHiddenWidth,
  Globe2,
  Group,
  LoaderCircle,
  Maximize2,
  MessageCircleQuestionMark,
  MessageSquare,
  MessagesSquare,
  Minimize2,
  PanelRight,
  Plus,
  Rows2,
  Settings,
  SquareArrowOutUpRight,
  SquareTerminal,
  Tabs,
  Trash2,
  Ungroup,
  Workflow,
  X,
} from "@openbot/ui";
import {
  AttachmentReferenceVisual,
  attachmentReferenceTone,
} from "@openbot/ui/features/conversation/AttachmentReference";
import { ComputerIcon } from "@openbot/ui/features/conversation/ConversationIcons";
import { TabShape } from "@openbot/ui/features/conversation/TabShape";
import { type ThreadItem, threadBusy } from "@openbot/ui/features/conversation/threads/thread-types";
import { type TextValue, useText } from "@openbot/ui/text";
import { type JSX, Portal } from "@solidjs/web";
import { createEffect, createMemo, createSignal, For, flush, onSettled, Show, untrack } from "solid-js";
import { createTabRow } from "../../components/createTabRow";
import { useBrowserPageCover } from "../browser/browser-page-cover";
import {
  carriedPaneTab,
  type PaneTabArea,
  type PaneTabBox,
  type PaneTabDrop,
  type PaneTabZone,
  type SidePanelPaneDrag,
  setCarriedPaneTab,
} from "./pane-tab-drag";
import { TabCloseMenu } from "./threads/TabCloseMenu";
import { ThreadStatusText, ThreadTabIcon, threadAttention } from "./threads/ThreadStatusMark";
import { ThreadTabGhost } from "./threads/ThreadTabGhost";
import { carriedThreadTab, setCarriedThreadTab, swallowNextClick } from "./threads/thread-tab-drag";

const DRAG_START = 4;
const THREAD_VALUE = "thread:";
const FILE_VALUE = "file:";
const PAGE_VALUE = "page:";

interface CoveringMenu {
  setOpen: (open: boolean) => void;
  ref: (element: Element) => void;
}

function coveringMenu(): CoveringMenu {
  const [open, setOpen] = createSignal(false);
  let content: Element | undefined;
  useBrowserPageCover(open, () => content);
  return {
    setOpen,
    ref: (element) => {
      content = element;
    },
  };
}

function fileValue(key: string): string {
  return `${FILE_VALUE}${encodeURIComponent(key)}`;
}

const SIDE_PANEL_PANES = {
  browser: { label: "conversation.sidePanel.pane.browser", icon: () => <ComputerIcon /> },
  files: { label: "conversation.sidePanel.pane.files", icon: () => <Folder aria-hidden="true" /> },
  threads: { label: "conversation.sidePanel.pane.threads", icon: () => <MessagesSquare aria-hidden="true" /> },
  terminal: { label: "conversation.sidePanel.pane.terminal", icon: () => <SquareTerminal aria-hidden="true" /> },
  settings: { label: "conversation.sidePanel.pane.settings", icon: () => <Settings aria-hidden="true" /> },
  question: {
    label: "conversation.sidePanel.pane.question",
    icon: () => <MessageCircleQuestionMark aria-hidden="true" />,
  },
  subagent: { label: "conversation.sidePanel.pane.subagent", icon: () => <Workflow aria-hidden="true" /> },
} as const satisfies Record<string, { label: AppTextKey; icon: () => JSX.Element }>;

export type SidePanelPane = keyof typeof SIDE_PANEL_PANES;

const SIDE_PANEL_MOVES = {
  split: { label: "conversation.sidePanel.splitDown", icon: () => <Rows2 aria-hidden="true" /> },
  up: { label: "conversation.sidePanel.moveUp", icon: () => <ArrowUp aria-hidden="true" /> },
  down: { label: "conversation.sidePanel.moveDown", icon: () => <ArrowDown aria-hidden="true" /> },
} as const satisfies Record<string, { label: AppTextKey; icon: () => JSX.Element }>;

export type SidePanelMove = keyof typeof SIDE_PANEL_MOVES;

export function isSidePanelPane(value: string): value is SidePanelPane {
  return Object.hasOwn(SIDE_PANEL_PANES, value);
}

export type { PaneTabArea, PaneTabDrop, SidePanelPaneDrag };

function tabPane(tab: HTMLElement): SidePanelPane | null {
  if (tab.dataset.pageId !== undefined) return "browser";
  const value = tab.dataset.value;
  return value && isSidePanelPane(value) ? value : null;
}

function paneBefore(strip: Element, pane: SidePanelPane, x: number): SidePanelPane | null {
  const rightToLeft = getComputedStyle(strip).direction === "rtl";
  const tabs = [...strip.querySelectorAll<HTMLElement>(".side-panel-pane-tab, .side-panel-page-tab")];
  for (const tab of tabs) {
    const other = tabPane(tab);
    if (!other || other === pane) continue;
    const box = tab.getBoundingClientRect();
    const middle = box.left + box.width / 2;
    if (rightToLeft ? x > middle : x < middle) return other;
  }
  return null;
}

function paneTabDropAt(drag: SidePanelPaneDrag, pane: SidePanelPane, x: number, y: number): PaneTabDrop | null {
  const canSplit = drag.canSplit(pane);
  for (const area of drag.areas()) {
    const strip = area.strip.getBoundingClientRect();
    if (x < strip.left || x > strip.right || y < strip.top || y > area.bottom) continue;
    const own = area.group === drag.group;
    if (y <= strip.bottom) {
      const box = own
        ? null
        : { left: strip.left, top: strip.bottom, width: strip.width, height: area.bottom - strip.bottom };
      return { group: area.group, zone: "into", before: paneBefore(area.strip, pane, x), box };
    }
    const height = area.bottom - strip.bottom;
    const half = { left: strip.left, width: strip.width, height: height / 2 };
    if (canSplit && area.canSplitAbove && y < strip.bottom + height / 3)
      return { group: area.group, zone: "above", before: null, box: { ...half, top: strip.bottom } };
    if (canSplit && y > area.bottom - height / 3)
      return { group: area.group, zone: "below", before: null, box: { ...half, top: strip.bottom + height / 2 } };
    if (own) return null;
    return {
      group: area.group,
      zone: "into",
      before: null,
      box: { left: strip.left, top: strip.bottom, width: strip.width, height },
    };
  }
  return null;
}

function inPaneOrder(available: readonly SidePanelPane[]): SidePanelPane[] {
  return Object.keys(SIDE_PANEL_PANES)
    .filter(isSidePanelPane)
    .filter((pane) => available.includes(pane));
}

function PaneIcon(props: { pane: SidePanelPane }): JSX.Element {
  return SIDE_PANEL_PANES[props.pane].icon();
}

const PANE_DROP_TEXT = {
  above: "conversation.sidePanel.splitUp",
  below: "conversation.sidePanel.splitDown",
  into: "conversation.sidePanel.moveHere",
} as const satisfies Record<PaneTabZone, AppTextKey>;

function boxStyle(box: PaneTabBox): string {
  return `--pane-drop-left: ${box.left}px; --pane-drop-top: ${box.top}px; --pane-drop-width: ${box.width}px; --pane-drop-height: ${box.height}px;`;
}

function PaneTabCarry(props: { group: number; label: (pane: SidePanelPane) => string }): JSX.Element {
  const { t } = useText();
  const carried = () => {
    const carry = carriedPaneTab();
    return carry?.from === props.group ? carry : undefined;
  };
  return (
    <Show when={carried()}>
      {(carry) => (
        <Portal>
          <Show when={carry().drop}>
            {(drop) => (
              <Show when={drop().box}>
                {(box) => (
                  <div class="side-panel-pane-drop" style={boxStyle(box())} aria-hidden="true">
                    {t(PANE_DROP_TEXT[drop().zone])}
                  </div>
                )}
              </Show>
            )}
          </Show>
          <div
            class="side-panel-tab thread-tab-ghost"
            style={`left: ${carry().x}px; top: ${carry().y}px;`}
            aria-hidden="true"
          >
            <span class="side-panel-tab-icon">
              <PaneIcon pane={carry().pane} />
            </span>
            <span class="side-panel-tab-label">{props.label(carry().pane)}</span>
          </div>
        </Portal>
      )}
    </Show>
  );
}

function PaneBadge(props: { badge: SidePanelPaneBadge | undefined }) {
  return (
    <Show when={props.badge}>
      {(badge) => (
        <>
          <Badge variant="warning-light" class="side-panel-tab-count" aria-hidden="true">
            {badge().count}
          </Badge>
          <span class="sr-only">{badge().label}</span>
        </>
      )}
    </Show>
  );
}

function PageTabIcon(props: { page: SidePanelBrowserTab }): JSX.Element {
  return (
    <Show when={props.page.loading} fallback={<Globe2 aria-hidden="true" />}>
      <LoaderCircle class="browser-full-spin" aria-hidden="true" />
    </Show>
  );
}

function FileTabIcon(props: { file: SidePanelFileTab }): JSX.Element {
  return (
    <Show
      when={props.file.folder}
      fallback={
        <span class="side-panel-file-badge" data-file-tone={attachmentReferenceTone(props.file.name)}>
          <AttachmentReferenceVisual name={props.file.name} />
        </span>
      }
    >
      <Folder aria-hidden="true" />
    </Show>
  );
}

function paneLabel(t: TextValue["t"], pane: SidePanelPane, settingsLabel: string | undefined): string {
  return pane === "settings" && settingsLabel !== undefined ? settingsLabel : t(SIDE_PANEL_PANES[pane].label);
}

export interface SidePanelToggleProps {
  open: boolean;
  actingAgentName?: string | undefined;
  onToggle: () => void;
}

export function SidePanelToggle(props: SidePanelToggleProps) {
  const { t } = useText();
  const label = () => {
    if (props.actingAgentName !== undefined)
      return t("conversation.header.browserActing", { name: props.actingAgentName });
    if (props.open) return t("conversation.sidePanel.close");
    return t("conversation.sidePanel.open");
  };
  return (
    <Button
      variant="ghost"
      type="button"
      class={[
        "header-panel-toggle side-panel-toggle",
        { "computer-button-agent-active": props.actingAgentName !== undefined },
      ]}
      aria-label={label()}
      title={label()}
      aria-expanded={props.open ? "true" : "false"}
      onClick={() => props.onToggle()}
    >
      <PanelRight aria-hidden="true" class="size-[14px]" />
      <Show when={props.actingAgentName !== undefined}>
        <span class="computer-control-dot" aria-hidden="true" />
      </Show>
    </Button>
  );
}

export interface SidePanelPaneBadge {
  count: number;
  label: string;
}

export interface SidePanelHeaderProps {
  panes: readonly SidePanelPane[];
  selected: SidePanelPane | null;
  available: readonly SidePanelPane[];
  badges?: Partial<Record<SidePanelPane, SidePanelPaneBadge>> | undefined;
  maximized: boolean;
  settingsLabel?: string | undefined;
  onSelect: (pane: SidePanelPane) => void;
  onClose: (pane: SidePanelPane) => void;
  onToggleMaximized: () => void;
  onCollapse: () => void;
  outerToggle?: boolean | undefined;
  onNewBrowserTab?: (() => void) | undefined;
  threads?: SidePanelThreads | undefined;
  files?: SidePanelFiles | undefined;
  browsers?: SidePanelBrowsers | undefined;
  pageTabs?: SidePanelPageTabs | undefined;
  split?: boolean | undefined;
  label?: string | undefined;
  moves?: readonly SidePanelMove[] | undefined;
  onMove?: ((pane: SidePanelPane, move: SidePanelMove) => void) | undefined;
  windows?: Partial<Record<SidePanelPane, () => void>> | undefined;
  onCloseGroup?: (() => void) | undefined;
  paneDrag?: SidePanelPaneDrag | undefined;
}

export interface SidePanelFileTab {
  key: string;
  name: string;
  folder: boolean;
  unavailable?: boolean | undefined;
}

export interface SidePanelFiles {
  items: readonly SidePanelFileTab[];
  selectedKey: string | null;
  onSelect: (key: string) => void;
  onClose: (key: string) => void;
  onMove: (key: string, index: number) => void;
}

export interface SidePanelBrowserTab {
  id: string;
  title: string;
  loading: boolean;
}

export interface SidePanelBrowsers {
  items: readonly SidePanelBrowserTab[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onCloseMany: (ids: readonly string[]) => void;
  onMove: (id: string, index: number) => void;
}

export interface SidePanelPageTabs {
  shown: boolean;
  onChange: (shown: boolean) => void;
}

function pageTabsText(shown: boolean): AppTextKey {
  return shown ? "conversation.sidePanel.pagesInOneTab" : "conversation.sidePanel.pagesAsTabs";
}

function PageTabsIcon(props: { shown: boolean }) {
  return (
    <Show when={props.shown} fallback={<Ungroup aria-hidden="true" />}>
      <Group aria-hidden="true" />
    </Show>
  );
}

export interface SidePanelThreads {
  items: readonly ThreadItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onMove: (id: string, index: number) => void;
  onToChat: (id: string) => void;
  onArchive?: ((id: string) => void) | undefined;
  onDelete?: ((id: string) => void) | undefined;
}

interface TabHold {
  group: TabGroup;
  id: string;
  thread: ThreadItem | null;
  pane: SidePanelPane | null;
  drop: PaneTabDrop | null;
  pointerId: number;
  startX: number;
  startY: number;
  startScroll: number;
  x: number;
  frame: number;
  moving: boolean;
  away: boolean;
  target: number;
  rightToLeft: boolean;
}

const TAB_GROUPS = {
  thread: { selector: ":scope > .side-panel-thread-tab", id: (tab: HTMLElement) => tab.dataset.threadId },
  file: { selector: ":scope > .side-panel-file-tab", id: (tab: HTMLElement) => tab.dataset.fileKey },
  page: { selector: ":scope > .side-panel-page-tab", id: (tab: HTMLElement) => tab.dataset.pageId },
  pane: { selector: ":scope > .side-panel-pane-tab", id: (tab: HTMLElement) => tab.dataset.value },
} as const;
type TabGroup = keyof typeof TAB_GROUPS;

interface TabEntry {
  value: string;
  label: string;
  icon: () => JSX.Element;
  badge?: SidePanelPaneBadge | undefined;
  select: () => void;
}

type MenuTab = { pane: SidePanelPane } | { thread: string } | { file: string } | { page: string };

function menuTabKey(tab: MenuTab): string {
  if ("pane" in tab) return `pane:${tab.pane}`;
  if ("thread" in tab) return `thread:${tab.thread}`;
  if ("page" in tab) return `page:${tab.page}`;
  return `file:${tab.file}`;
}

function tabAt(target: EventTarget | null): MenuTab | null {
  const tab = target instanceof Element ? target.closest<HTMLElement>(".side-panel-tab") : null;
  const pane = tab?.dataset.value;
  if (pane && isSidePanelPane(pane)) return { pane };
  if (tab?.dataset.threadId) return { thread: tab.dataset.threadId };
  if (tab?.dataset.fileKey) return { file: tab.dataset.fileKey };
  if (tab?.dataset.pageId) return { page: tab.dataset.pageId };
  return null;
}

export function SidePanelHeader(props: SidePanelHeaderProps) {
  const { t } = useText();
  const [menuTab, setMenuTab] = createSignal<MenuTab | null>(null);
  const coverForTabMenu = coveringMenu();
  let menuReturn: { focus: Element | null; header: Element | null } | undefined;
  const pick = (event: Event) => {
    const tab = tabAt(event.target);
    setMenuTab(tab);
    menuReturn = {
      focus: document.activeElement,
      header: event.target instanceof Element ? event.target.closest(".side-panel-header") : null,
    };
    return tab;
  };
  const pickMenuTab = (event: MouseEvent) => {
    if (!pick(event)) event.preventDefault();
  };
  const pickTouchMenuTab = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") pick(event);
  };
  const liveMenuTab = () => {
    const tab = menuTab();
    if (!tab) return null;
    if ("pane" in tab) return props.panes.includes(tab.pane) ? tab : null;
    if ("thread" in tab) return props.threads?.items.some((item) => item.id === tab.thread) ? tab : null;
    if ("page" in tab) return props.browsers?.items.some((item) => item.id === tab.page) ? tab : null;
    return props.files?.items.some((item) => item.key === tab.file) ? tab : null;
  };
  const menuThread = () => {
    const tab = liveMenuTab();
    return tab && "thread" in tab ? tab.thread : undefined;
  };
  const menuThreadItem = () => {
    const id = menuThread();
    return id === undefined ? undefined : props.threads?.items.find((item) => item.id === id);
  };
  const menuPane = () => {
    const tab = liveMenuTab();
    if (tab && "page" in tab) return "browser";
    return tab && "pane" in tab ? tab.pane : undefined;
  };
  const hasPaneActions = (pane: SidePanelPane) =>
    (props.moves?.length ?? 0) > 0 ||
    props.windows?.[pane] !== undefined ||
    (pane === "browser" && props.pageTabs !== undefined);
  const actionMenuPane = () => {
    const pane = menuPane();
    return pane && hasPaneActions(pane) ? pane : undefined;
  };
  const threadRemovable = () => props.threads?.onArchive !== undefined || props.threads?.onDelete !== undefined;
  const rowTabs = (): MenuTab[] => {
    const pages = props.browsers?.items ?? [];
    return [
      ...props.panes.flatMap((pane): MenuTab[] =>
        pane === "browser" && pages.length > 0 ? pages.map((page) => ({ page: page.id })) : [{ pane }],
      ),
      ...(props.threads?.items ?? []).map((thread) => ({ thread: thread.id })),
      ...(props.files?.items ?? []).map((file) => ({ file: file.key })),
    ];
  };
  const selectedTab = (): MenuTab | null => {
    if (props.threads?.selectedId) return { thread: props.threads.selectedId };
    if (props.files?.selectedKey) return { file: props.files.selectedKey };
    if (props.browsers?.selectedId) return { page: props.browsers.selectedId };
    return props.selected ? { pane: props.selected } : null;
  };
  const selectTab = (tab: MenuTab) => {
    if ("pane" in tab) props.onSelect(tab.pane);
    else if ("thread" in tab) props.threads?.onSelect(tab.thread);
    else if ("page" in tab) props.browsers?.onSelect(tab.page);
    else props.files?.onSelect(tab.file);
  };
  const closeTab = (tab: MenuTab) => {
    if ("pane" in tab) props.onClose(tab.pane);
    else if ("thread" in tab) props.threads?.onClose(tab.thread);
    else if ("page" in tab) props.browsers?.onClose(tab.page);
    else props.files?.onClose(tab.file);
  };
  const menuTabIndex = () => {
    const tab = liveMenuTab();
    return tab ? rowTabs().findIndex((entry) => menuTabKey(entry) === menuTabKey(tab)) : -1;
  };
  const closeMenuTab = () => {
    const tab = liveMenuTab();
    if (tab) closeTab(tab);
  };
  const closeRowTabsExcept = (keep: (index: number) => boolean) => {
    const tab = liveMenuTab();
    const index = menuTabIndex();
    if (!tab || index < 0) return;
    const closing = rowTabs().filter((_, at) => !keep(at));
    const closingKeys = new Set(closing.map(menuTabKey));
    const selected = selectedTab();
    if (!selected || closingKeys.has(menuTabKey(selected))) flush(() => selectTab(tab));
    const pageIds = closing.flatMap((entry) => ("page" in entry ? [entry.page] : []));
    if (pageIds.length > 0) flush(() => props.browsers?.onCloseMany(pageIds));
    for (const entry of closing) if (!("page" in entry)) flush(() => closeTab(entry));
  };
  const returnFocus = (event: Event) => {
    const back = menuReturn?.focus?.isConnected
      ? menuReturn.focus
      : menuReturn?.header?.querySelector(".side-panel-tab[data-selected] .side-panel-tab-select");
    if (!(back instanceof HTMLElement)) return;
    event.preventDefault();
    back.focus();
  };
  return (
    <ContextMenu.Root onOpenChange={coverForTabMenu.setOpen}>
      <SidePanelTabRow {...props} onTabMenu={pickMenuTab} onTabMenuPress={pickTouchMenuTab} />
      <ContextMenu.Portal>
        <ContextMenu.Content
          ref={coverForTabMenu.ref}
          aria-label={t("conversation.sidePanel.tabActions")}
          onCloseAutoFocus={returnFocus}
        >
          <Show when={menuThread()}>
            {(thread) => (
              <>
                <ContextMenu.Item class="side-panel-menu-item" onSelect={() => props.threads?.onToChat(thread())}>
                  <MessageSquare aria-hidden="true" />
                  {t("conversation.threads.toChat")}
                </ContextMenu.Item>
                <ContextMenu.Separator />
              </>
            )}
          </Show>
          <Show when={actionMenuPane()}>
            {(pane) => (
              <>
                <For each={props.moves ?? []}>
                  {(move) => (
                    <ContextMenu.Item class="side-panel-menu-item" onSelect={() => props.onMove?.(pane(), move)}>
                      {SIDE_PANEL_MOVES[move].icon()}
                      {t(SIDE_PANEL_MOVES[move].label)}
                    </ContextMenu.Item>
                  )}
                </For>
                <Show when={props.windows?.[pane()]}>
                  {(open) => (
                    <ContextMenu.Item class="side-panel-menu-item" onSelect={() => open()()}>
                      <SquareArrowOutUpRight aria-hidden="true" />
                      {t("conversation.sidePanel.openWindow")}
                    </ContextMenu.Item>
                  )}
                </Show>
                <Show when={pane() === "browser" && props.pageTabs}>
                  {(pageTabs) => (
                    <ContextMenu.Item
                      class="side-panel-menu-item"
                      onSelect={() => pageTabs().onChange(!pageTabs().shown)}
                    >
                      <PageTabsIcon shown={pageTabs().shown} />
                      {t(pageTabsText(pageTabs().shown))}
                    </ContextMenu.Item>
                  )}
                </Show>
                <ContextMenu.Separator />
              </>
            )}
          </Show>
          <Show when={liveMenuTab()}>
            <TabCloseMenu
              nested={menuThread() !== undefined || actionMenuPane() !== undefined}
              itemClass="side-panel-menu-item"
              onClose={closeMenuTab}
              onCloseOthers={() => closeRowTabsExcept((at) => at === menuTabIndex())}
              onCloseLeft={() => closeRowTabsExcept((at) => at >= menuTabIndex())}
              onCloseRight={() => closeRowTabsExcept((at) => at <= menuTabIndex())}
              hasOthers={rowTabs().length > 1}
              hasLeft={menuTabIndex() > 0}
              hasRight={menuTabIndex() >= 0 && menuTabIndex() < rowTabs().length - 1}
            />
          </Show>
          <Show when={threadRemovable() && menuThreadItem()}>
            {(thread) => (
              <>
                <ContextMenu.Separator />
                <Show when={props.threads?.onArchive}>
                  {(archive) => (
                    <ContextMenu.Item
                      class="side-panel-menu-item"
                      disabled={
                        threadBusy(thread().status) ||
                        thread().status.kind === "queued" ||
                        thread().status.kind === "awaiting"
                      }
                      onSelect={() => archive()(thread().id)}
                    >
                      <Archive aria-hidden="true" />
                      {t("conversation.threads.archive")}
                    </ContextMenu.Item>
                  )}
                </Show>
                <Show when={props.threads?.onDelete}>
                  {(remove) => (
                    <ContextMenu.Item
                      class="side-panel-menu-item ui-action-menu-danger"
                      disabled={
                        threadBusy(thread().status) ||
                        thread().status.kind === "queued" ||
                        thread().status.kind === "awaiting"
                      }
                      onSelectAfterClose={() => remove()(thread().id)}
                    >
                      <Trash2 aria-hidden="true" />
                      {t("common.delete")}
                    </ContextMenu.Item>
                  )}
                </Show>
              </>
            )}
          </Show>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}

function pixels(value: string): number {
  return Number.parseFloat(value.replace(/^\w+\(/, "")) || 0;
}

function tabWidthFloor(tab: HTMLElement): number {
  const shrinksToContent = CSS.supports("min-width", "calc-size(max-content, size)");
  return shrinksToContent ? 0 : pixels(getComputedStyle(tab).minWidth);
}

function wantedTabWidth(tab: HTMLElement, basis: number): number {
  const select = tab.querySelector<HTMLElement>(".side-panel-tab-select");
  const label = tab.querySelector<HTMLElement>(".side-panel-tab-label");
  if (!select || !label) return tab.offsetWidth;
  const contentEnd = (select.lastElementChild ?? label).getBoundingClientRect().right;
  const slack = select.getBoundingClientRect().right - pixels(getComputedStyle(select).paddingInlineEnd) - contentEnd;
  const content =
    tab.offsetWidth -
    Math.max(0, slack) +
    Math.max(0, label.scrollWidth - label.clientWidth, fileNameHiddenWidth(label));
  return Math.max(tabWidthFloor(tab), basis > 0 ? Math.min(basis, content) : content);
}

function wantedTabsWidth(list: HTMLElement): number {
  const tabs = [...list.querySelectorAll<HTMLElement>(":scope > .side-panel-tab")];
  const style = getComputedStyle(list);
  const gaps = pixels(style.columnGap) * Math.max(0, tabs.length - 1);
  const padding = pixels(style.paddingInlineStart) + pixels(style.paddingInlineEnd);
  const basis = pixels(style.getPropertyValue("--side-panel-tab-basis"));
  return tabs.reduce((sum, tab) => sum + wantedTabWidth(tab, basis), padding + gaps);
}

function SidePanelTabRow(
  props: SidePanelHeaderProps & {
    onTabMenu: (event: MouseEvent) => void;
    onTabMenuPress: (event: PointerEvent) => void;
  },
) {
  const { t } = useText();
  const coverForHidden = coveringMenu();
  const coverForAdd = coveringMenu();
  const coverForMore = coveringMenu();
  const coverForAll = coveringMenu();
  let root: HTMLDivElement | undefined;
  let tabList: HTMLDivElement | undefined;
  let actions: HTMLDivElement | undefined;
  const [crowded, setCrowded] = createSignal(false);
  const closedPanes = () => inPaneOrder(props.available).filter((pane) => !props.panes.includes(pane));
  const threads = () => props.threads?.items ?? [];
  const files = () => props.files?.items ?? [];
  const pages = () => props.browsers?.items ?? [];
  const pageTabs = (pane: SidePanelPane) => pane === "browser" && pages().length > 0;
  const hasTabs = () => props.panes.length + threads().length + files().length > 0;
  const newBrowserTab = () =>
    props.panes.includes("browser") && props.available.includes("browser") ? props.onNewBrowserTab : undefined;
  const labelOf = (pane: SidePanelPane) => paneLabel(t, pane, props.settingsLabel);
  const actionPane = () =>
    props.threads?.selectedId == null &&
    props.files?.selectedKey == null &&
    props.selected !== null &&
    props.panes.includes(props.selected)
      ? props.selected
      : null;
  const actionWindow = () => {
    const pane = actionPane();
    return pane ? props.windows?.[pane] : undefined;
  };
  const actionPageTabs = () => (actionPane() === "browser" ? props.pageTabs : undefined);
  const selectedValue = () => {
    const thread = props.threads?.selectedId;
    if (thread) return `${THREAD_VALUE}${thread}`;
    const file = props.files?.selectedKey;
    if (file) return fileValue(file);
    const page = props.browsers?.selectedId;
    if (page) return `${PAGE_VALUE}${page}`;
    return props.selected ?? "__none";
  };
  const tabValues = () => [
    ...props.panes.flatMap((pane) => (pageTabs(pane) ? pages().map((page) => `${PAGE_VALUE}${page.id}`) : [pane])),
    ...threads().map((thread) => `${THREAD_VALUE}${thread.id}`),
    ...files().map((file) => fileValue(file.key)),
  ];
  const onTabKeyDown = (event: KeyboardEvent, value: string, close: () => void) => {
    if (event.key !== "Delete" && event.key !== "Backspace") return;
    event.preventDefault();
    const index = tabValues().indexOf(value);
    flush(close);
    const values = tabValues();
    const next = values[Math.min(index, values.length - 1)];
    if (next) tabList?.querySelector<HTMLElement>(`[data-key="${CSS.escape(next)}"]`)?.focus();
  };
  const showAdd = () => hasTabs() && (newBrowserTab() !== undefined || closedPanes().length > 0);
  const showMore = () =>
    actionPane() !== null &&
    ((props.moves?.length ?? 0) > 0 || actionWindow() !== undefined || actionPageTabs() !== undefined);
  const showMaximize = () => hasTabs() && props.onCloseGroup === undefined;
  const actionCount = () => [showAdd(), showMore(), showMaximize()].filter(Boolean).length;
  const combined = () => crowded() && actionCount() > 1;
  const fitActions = () => {
    const list = tabList;
    if (!list || !actions) return;
    const need = wantedTabsWidth(list);
    if (!crowded()) {
      if (need > list.clientWidth + 1) setCrowded(true);
      return;
    }
    const trigger = actions.querySelector<HTMLElement>(".side-panel-all-actions");
    const step = (trigger?.offsetWidth ?? 0) + pixels(getComputedStyle(actions).columnGap);
    const freed = combined() ? (actionCount() - 1) * step : 0;
    if (need + freed <= list.clientWidth) setCrowded(false);
  };
  const tabRow = createTabRow({
    list: () => tabList,
    tabs: (list) => [...list.querySelectorAll<HTMLElement>(":scope > .side-panel-tab")],
    key: (tab) => tab.dataset.value ?? "",
    measured: fitActions,
  });
  const row = tabRow.row;
  createEffect(createMemo(selectedValue), (value) => tabRow.reveal(value));
  createEffect(
    createMemo(() => row.hidden.length > 0),
    () => tabRow.reveal(untrack(selectedValue)),
  );
  createEffect(
    () => tabValues().join(),
    () => tabRow.measure(),
  );
  const keepFocus = (event: MouseEvent) => event.preventDefault();
  const closeWithPointer = (value: string, close: () => void) => {
    tabRow.freeze(value);
    close();
  };
  const entries = (): TabEntry[] => [
    ...props.panes.flatMap((pane): TabEntry[] =>
      pageTabs(pane)
        ? pages().map((page) => ({
            value: `${PAGE_VALUE}${page.id}`,
            label: page.title,
            icon: () => <PageTabIcon page={page} />,
            select: () => props.browsers?.onSelect(page.id),
          }))
        : [
            {
              value: pane,
              label: labelOf(pane),
              icon: () => <PaneIcon pane={pane} />,
              badge: props.badges?.[pane],
              select: () => props.onSelect(pane),
            },
          ],
    ),
    ...threads().map((thread) => ({
      value: `${THREAD_VALUE}${thread.id}`,
      label: thread.title,
      icon: () => <ThreadTabIcon status={thread.status} unread={thread.unread} />,
      select: () => props.threads?.onSelect(thread.id),
    })),
    ...files().map((file) => ({
      value: fileValue(file.key),
      label: file.name,
      icon: () => <FileTabIcon file={file} />,
      select: () => props.files?.onSelect(file.key),
    })),
  ];
  const hiddenEntries = () => entries().filter((entry) => row.hidden.includes(entry.value));
  createEffect(
    () =>
      `${actionCount()}|${entries()
        .map((entry) => entry.label)
        .join("|")}`,
    () => tabRow.measure(),
  );
  const addItems = (paneText: (pane: SidePanelPane) => string) => (
    <>
      <Show when={newBrowserTab() !== undefined}>
        <DropdownMenu.Item class="side-panel-menu-item" onSelectAfterClose={() => newBrowserTab()?.()}>
          <Plus aria-hidden="true" />
          {t("browser.newTab")}
        </DropdownMenu.Item>
        <Show when={closedPanes().length > 0}>
          <DropdownMenu.Separator />
        </Show>
      </Show>
      <For each={closedPanes()}>
        {(pane) => (
          <DropdownMenu.Item class="side-panel-menu-item" onSelectAfterClose={() => props.onSelect(pane)}>
            <PaneIcon pane={pane} />
            {paneText(pane)}
            <PaneBadge badge={props.badges?.[pane]} />
          </DropdownMenu.Item>
        )}
      </For>
    </>
  );
  const moreItems = () => (
    <>
      <For each={props.moves ?? []}>
        {(move) => (
          <DropdownMenu.Item
            class="side-panel-menu-item"
            onSelectAfterClose={() => {
              const pane = actionPane();
              if (pane) props.onMove?.(pane, move);
            }}
          >
            {SIDE_PANEL_MOVES[move].icon()}
            {t(SIDE_PANEL_MOVES[move].label)}
          </DropdownMenu.Item>
        )}
      </For>
      <Show when={actionWindow()}>
        {(open) => (
          <>
            <Show when={(props.moves?.length ?? 0) > 0}>
              <DropdownMenu.Separator />
            </Show>
            <DropdownMenu.Item class="side-panel-menu-item" onSelectAfterClose={() => open()()}>
              <SquareArrowOutUpRight aria-hidden="true" />
              {t("conversation.sidePanel.openWindow")}
            </DropdownMenu.Item>
          </>
        )}
      </Show>
      <Show when={actionPageTabs()}>
        {(pageTabs) => (
          <>
            <Show when={(props.moves?.length ?? 0) > 0 || actionWindow() !== undefined}>
              <DropdownMenu.Separator />
            </Show>
            <DropdownMenu.Item
              class="side-panel-menu-item"
              onSelectAfterClose={() => pageTabs().onChange(!pageTabs().shown)}
            >
              <PageTabsIcon shown={pageTabs().shown} />
              {t(pageTabsText(pageTabs().shown))}
            </DropdownMenu.Item>
          </>
        )}
      </Show>
    </>
  );
  const carriedHere = () => carriedThreadTab()?.from === "chat";
  const keyboardFocus = (event: FocusEvent) =>
    event.relatedTarget !== null &&
    event.currentTarget instanceof Element &&
    event.currentTarget.matches(":focus-visible");

  onSettled(() => {
    const element = tabList;
    if (!element) return;
    let hold: TabHold | null = null;
    const groupTabs = (group: TabGroup) => [...element.querySelectorAll<HTMLElement>(TAB_GROUPS[group].selector)];
    const tabOf = (current: TabHold) =>
      groupTabs(current.group).find((tab) => TAB_GROUPS[current.group].id(tab) === current.id);
    const clearShifts = (group: TabGroup) => {
      for (const tab of groupTabs(group)) tab.style.transform = "";
    };
    const overChat = (x: number, rightToLeft: boolean) => {
      if (props.maximized || root === undefined) return false;
      const bounds = root.getBoundingClientRect();
      return rightToLeft ? x > bounds.right : x < bounds.left;
    };
    const follow = (current: TabHold) => {
      const tabId = TAB_GROUPS[current.group].id;
      const items = groupTabs(current.group).map((tab) => ({ tab, left: tab.offsetLeft, width: tab.offsetWidth }));
      const index = items.findIndex((item) => tabId(item.tab) === current.id);
      const self = items[index];
      const first = items[0];
      const last = items.at(-1);
      if (!self || !first || !last) return;
      const offset = Math.min(
        Math.max(current.x - current.startX + element.scrollLeft - current.startScroll, first.left - self.left),
        last.left + last.width - self.left - self.width,
      );
      const edge = offset < 0 ? self.left + offset : self.left + self.width + offset;
      current.target = items.filter((item, i) => i !== index && item.left + item.width / 2 < edge).length;
      const room = self.width + Number.parseFloat(getComputedStyle(element).columnGap || "0");
      items.forEach((item, i) => {
        if (i === index) {
          item.tab.style.transform = `translateX(${offset}px)`;
          return;
        }
        const shift = i > index && i <= current.target ? -room : i < index && i >= current.target ? room : 0;
        item.tab.style.transform = shift === 0 ? "" : `translateX(${shift}px)`;
      });
    };
    const movePaneInRow = (current: TabHold, index: number) => {
      const drag = props.paneDrag;
      if (!drag || !current.pane) return;
      const others = groupTabs("pane")
        .map((tab) => tab.dataset.value)
        .filter(
          (value): value is SidePanelPane => value !== current.pane && value !== undefined && isSidePanelPane(value),
        );
      drag.onDrop(current.pane, { group: drag.group, zone: "into", before: others[index] ?? null, box: null });
    };
    const carryPane = (current: TabHold, x: number, y: number) => {
      const drag = props.paneDrag;
      if (!drag || !current.pane) return false;
      current.drop = paneTabDropAt(drag, current.pane, x, y);
      const inRow = current.drop?.group === drag.group && current.drop.box === null;
      current.away = !inRow;
      setCarriedPaneTab(inRow ? null : { pane: current.pane, from: drag.group, x, y, drop: current.drop });
      return true;
    };
    const reorder = (current: TabHold, index: number) => {
      const focused = element.contains(document.activeElement) ? document.activeElement : null;
      const before = new Map(groupTabs(current.group).map((tab) => [tab, tab.getBoundingClientRect().left]));
      for (const tab of before.keys()) {
        tab.style.transition = "none";
        tab.style.transform = "";
      }
      if (current.group === "thread") props.threads?.onMove(current.id, index);
      else if (current.group === "page") props.browsers?.onMove(current.id, index);
      else if (current.group === "pane") movePaneInRow(current, index);
      else props.files?.onMove(current.id, index);
      flush();
      if (focused instanceof HTMLElement && focused !== document.activeElement) focused.focus({ preventScroll: true });
      for (const [tab, left] of before) {
        const offset = left - tab.getBoundingClientRect().left;
        if (Math.abs(offset) > 0.5) tab.style.transform = `translateX(${offset}px)`;
      }
      element.getBoundingClientRect();
      for (const tab of before.keys()) {
        tab.style.transition = "";
        tab.style.transform = "";
      }
    };
    const edgeScroll = (time: number) => {
      const current = hold;
      if (!current?.moving) return;
      if (!current.away) {
        tabRow.scrollAtEdge(current.x, time);
        follow(current);
      }
      current.frame = requestAnimationFrame(edgeScroll);
    };
    const onMove = (event: PointerEvent) => {
      const current = hold;
      if (!current || event.pointerId !== current.pointerId) return;
      current.x = event.clientX;
      if (!current.moving) {
        if (Math.hypot(event.clientX - current.startX, event.clientY - current.startY) < DRAG_START) return;
        current.moving = true;
        element.setAttribute("data-dragging", "");
        current.frame = requestAnimationFrame(edgeScroll);
      }
      if (!carryPane(current, event.clientX, event.clientY))
        current.away = overChat(event.clientX, current.rightToLeft);
      tabOf(current)?.setAttribute("data-dragged", current.away ? "away" : "");
      if (current.away) {
        clearShifts(current.group);
        if (current.thread) {
          setCarriedThreadTab({ thread: current.thread, from: "side", x: event.clientX, y: event.clientY });
        }
      } else {
        if (current.thread) setCarriedThreadTab(null);
        follow(current);
      }
    };
    const stop = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
      window.removeEventListener("keydown", onKey, true);
    };
    const onEnd = (event: PointerEvent) => {
      const current = hold;
      if (!current || event.pointerId !== current.pointerId) return;
      finish(current, event.type === "pointercancel");
    };
    const onKey = (event: KeyboardEvent) => {
      const current = hold;
      if (event.key !== "Escape" || !current?.moving) return;
      event.preventDefault();
      event.stopPropagation();
      finish(current, true);
    };
    const finish = (current: TabHold, cancelled: boolean) => {
      hold = null;
      stop();
      cancelAnimationFrame(current.frame);
      if (!current.moving) return;
      element.removeAttribute("data-dragging");
      tabOf(current)?.removeAttribute("data-dragged");
      if (current.thread) setCarriedThreadTab(null);
      if (current.pane) setCarriedPaneTab(null);
      swallowNextClick();
      if (cancelled) {
        clearShifts(current.group);
      } else if (current.away) {
        clearShifts(current.group);
        if (current.thread) props.threads?.onToChat(current.id);
        if (current.pane && current.drop) props.paneDrag?.onDrop(current.pane, current.drop);
      } else {
        reorder(current, current.target);
      }
    };
    const onStart = (event: PointerEvent) => {
      if (event.button !== 0 || !event.isPrimary || hold || !(event.target instanceof Element)) return;
      if (event.target.closest(".side-panel-tab-close")) return;
      const threadId = event.target.closest<HTMLElement>(".side-panel-thread-tab")?.dataset.threadId;
      const fileKey = event.target.closest<HTMLElement>(".side-panel-file-tab")?.dataset.fileKey;
      const pageId = event.target.closest<HTMLElement>(".side-panel-page-tab")?.dataset.pageId;
      const paneValue = event.target.closest<HTMLElement>(".side-panel-pane-tab")?.dataset.value;
      const thread = threads().find((item) => item.id === threadId);
      const file = files().find((item) => item.key === fileKey);
      const page = pages().find((item) => item.id === pageId);
      const pane =
        props.paneDrag && paneValue && isSidePanelPane(paneValue) && props.panes.includes(paneValue) ? paneValue : null;
      const held = thread
        ? { group: "thread" as const, id: thread.id, thread, pane: null }
        : file
          ? { group: "file" as const, id: file.key, thread: null, pane: null }
          : page
            ? { group: "page" as const, id: page.id, thread: null, pane: null }
            : pane
              ? { group: "pane" as const, id: pane, thread: null, pane }
              : null;
      if (!held) return;
      hold = {
        ...held,
        drop: null,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startScroll: element.scrollLeft,
        x: event.clientX,
        frame: 0,
        moving: false,
        away: false,
        target: 0,
        rightToLeft: root !== undefined && getComputedStyle(root).direction === "rtl",
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onEnd);
      window.addEventListener("pointercancel", onEnd);
      window.addEventListener("keydown", onKey, true);
    };
    const unbind = tabRow.bind(element);
    element.addEventListener("pointerdown", onStart);
    return () => {
      unbind();
      element.removeEventListener("pointerdown", onStart);
      stop();
      if (hold) cancelAnimationFrame(hold.frame);
      if (hold?.moving && hold.thread) setCarriedThreadTab(null);
      if (hold?.moving && hold.pane) setCarriedPaneTab(null);
    };
  });

  return (
    <>
      <Tabs.Root
        as={ContextMenu.Trigger}
        ref={root}
        class={props.split ? "side-panel-header" : "window-drag side-panel-header"}
        value={selectedValue()}
        activationMode="automatic"
        onContextMenu={props.onTabMenu}
        onPointerDown={props.onTabMenuPress}
      >
        <Tabs.List
          ref={tabList}
          class="side-panel-tabs"
          aria-label={props.label ?? t("conversation.sidePanel.label")}
          data-frozen={row.frozen ? "" : undefined}
          data-fade-start={row.fadeStart ? "" : undefined}
          data-fade-end={row.fadeEnd ? "" : undefined}
          style={row.frozen ? { "--side-panel-tab-frozen": `${row.frozen}px` } : undefined}
          onPointerLeave={tabRow.unfreeze}
        >
          <For each={props.panes}>
            {(pane) => {
              const label = () => labelOf(pane);
              const pageTab = (page: () => SidePanelBrowserTab) => {
                const value = () => `${PAGE_VALUE}${page().id}`;
                const selected = () => props.browsers?.selectedId === page().id;
                const select = () => props.browsers?.onSelect(page().id);
                const close = () => props.browsers?.onClose(page().id);
                return (
                  <div
                    role="presentation"
                    class="side-panel-tab side-panel-page-tab no-drag"
                    data-value={value()}
                    data-page-id={page().id}
                    data-selected={selected() ? "true" : undefined}
                  >
                    <Tabs.Trigger
                      as="button"
                      type="button"
                      value={value()}
                      class={buttonVariants({ variant: "ghost", class: "side-panel-tab-select" })}
                      aria-keyshortcuts="Delete"
                      title={page().title}
                      onClick={select}
                      onAuxClick={(event: MouseEvent) => {
                        if (event.button === 1) closeWithPointer(value(), close);
                      }}
                      onFocus={(event) => keyboardFocus(event) && !selected() && select()}
                      onKeyDown={(event) => onTabKeyDown(event, value(), close)}
                    >
                      <span class="side-panel-tab-label">{page().title}</span>
                    </Tabs.Trigger>
                    <Button
                      variant="ghost"
                      type="button"
                      class="side-panel-tab-close"
                      tabindex={-1}
                      aria-hidden="true"
                      onMouseDown={keepFocus}
                      title={t("conversation.sidePanel.closePane", { name: page().title })}
                      onClick={() => closeWithPointer(value(), close)}
                    >
                      <span class="side-panel-tab-icon">
                        <PageTabIcon page={page()} />
                      </span>
                      <X class="side-panel-tab-x" aria-hidden="true" />
                    </Button>
                  </div>
                );
              };
              const selected = () =>
                props.threads?.selectedId == null && props.files?.selectedKey == null && props.selected === pane;
              const close = () => props.onClose(pane);
              return (
                <Show
                  when={!pageTabs(pane)}
                  fallback={
                    <For each={pages()} keyed={(page) => page.id}>
                      {pageTab}
                    </For>
                  }
                >
                  <div
                    role="presentation"
                    class="side-panel-tab side-panel-pane-tab no-drag"
                    data-value={pane}
                    data-selected={selected() ? "true" : undefined}
                  >
                    <Tabs.Trigger
                      as="button"
                      type="button"
                      value={pane}
                      class={buttonVariants({ variant: "ghost", class: "side-panel-tab-select" })}
                      aria-keyshortcuts="Delete"
                      title={label()}
                      onClick={() => props.onSelect(pane)}
                      onAuxClick={(event: MouseEvent) => {
                        if (event.button === 1) closeWithPointer(pane, close);
                      }}
                      onFocus={(event) => keyboardFocus(event) && !selected() && props.onSelect(pane)}
                      onKeyDown={(event) => onTabKeyDown(event, pane, close)}
                    >
                      <span class="side-panel-tab-label">{label()}</span>
                      <PaneBadge badge={props.badges?.[pane]} />
                    </Tabs.Trigger>
                    <Button
                      variant="ghost"
                      type="button"
                      class="side-panel-tab-close"
                      tabindex={-1}
                      aria-hidden="true"
                      onMouseDown={keepFocus}
                      title={t("conversation.sidePanel.closePane", { name: label() })}
                      onClick={() => closeWithPointer(pane, close)}
                    >
                      <span class="side-panel-tab-icon">
                        <PaneIcon pane={pane} />
                      </span>
                      <X class="side-panel-tab-x" aria-hidden="true" />
                    </Button>
                  </div>
                </Show>
              );
            }}
          </For>
          <For each={threads()} keyed={(thread) => thread.id}>
            {(thread) => {
              const value = () => `${THREAD_VALUE}${thread().id}`;
              const selected = () => props.threads?.selectedId === thread().id;
              const select = () => props.threads?.onSelect(thread().id);
              const close = () => props.threads?.onClose(thread().id);
              return (
                <div
                  role="presentation"
                  class="side-panel-tab side-panel-thread-tab no-drag"
                  data-value={value()}
                  data-thread-id={thread().id}
                  data-attention={threadAttention(thread().status)}
                  data-selected={selected() ? "true" : undefined}
                >
                  <Tabs.Trigger
                    as="button"
                    type="button"
                    value={value()}
                    class={buttonVariants({ variant: "ghost", class: "side-panel-tab-select" })}
                    aria-keyshortcuts="Delete"
                    title={thread().title}
                    onClick={select}
                    onAuxClick={(event: MouseEvent) => {
                      if (event.button === 1) closeWithPointer(value(), close);
                    }}
                    onFocus={(event) => keyboardFocus(event) && !selected() && select()}
                    onKeyDown={(event) => onTabKeyDown(event, value(), close)}
                  >
                    <span class="side-panel-tab-label">{thread().title}</span>
                    <ThreadStatusText status={thread().status} unread={thread().unread} />
                  </Tabs.Trigger>
                  <Button
                    variant="ghost"
                    type="button"
                    class="side-panel-tab-close"
                    tabindex={-1}
                    aria-hidden="true"
                    onMouseDown={keepFocus}
                    title={t("conversation.threads.closeTab")}
                    onClick={() => closeWithPointer(value(), close)}
                  >
                    <span class="side-panel-tab-icon">
                      <ThreadTabIcon status={thread().status} unread={thread().unread} />
                    </span>
                    <X class="side-panel-tab-x" aria-hidden="true" />
                  </Button>
                </div>
              );
            }}
          </For>
          <For each={files()} keyed={(file) => file.key}>
            {(file) => {
              const value = () => fileValue(file().key);
              const selected = () => props.files?.selectedKey === file().key;
              const select = () => props.files?.onSelect(file().key);
              const close = () => props.files?.onClose(file().key);
              return (
                <div
                  role="presentation"
                  class="side-panel-tab side-panel-file-tab no-drag"
                  data-value={value()}
                  data-file-key={file().key}
                  data-selected={selected() ? "true" : undefined}
                  data-unavailable={file().unavailable ? "true" : undefined}
                >
                  <Tabs.Trigger
                    as="button"
                    type="button"
                    value={value()}
                    class={buttonVariants({ variant: "ghost", class: "side-panel-tab-select" })}
                    aria-keyshortcuts="Delete"
                    title={file().name}
                    onClick={select}
                    onAuxClick={(event: MouseEvent) => {
                      if (event.button === 1) closeWithPointer(value(), close);
                    }}
                    onFocus={(event) => keyboardFocus(event) && !selected() && select()}
                    onKeyDown={(event) => onTabKeyDown(event, value(), close)}
                  >
                    <span class="side-panel-tab-label">
                      <FileNameText name={file().name} />
                    </span>
                  </Tabs.Trigger>
                  <Button
                    variant="ghost"
                    type="button"
                    class="side-panel-tab-close"
                    tabindex={-1}
                    aria-hidden="true"
                    onMouseDown={keepFocus}
                    title={t("conversation.sidePanel.closePane", { name: file().name })}
                    onClick={() => closeWithPointer(value(), close)}
                  >
                    <span class="side-panel-tab-icon">
                      <FileTabIcon file={file()} />
                    </span>
                    <X class="side-panel-tab-x" aria-hidden="true" />
                  </Button>
                </div>
              );
            }}
          </For>
        </Tabs.List>
        <div ref={actions} class="side-panel-actions no-drag">
          <Show when={row.hidden.length > 0}>
            <DropdownMenu.Root modal={false} placement="bottom-end" gutter={4} onOpenChange={coverForHidden.setOpen}>
              <DropdownMenu.Trigger
                class={buttonVariants({ variant: "ghost", size: "icon-sm" })}
                aria-label={t("browser.tabs.more", { count: row.hidden.length })}
                title={t("browser.tabs.showHidden")}
              >
                <ChevronDown aria-hidden="true" />
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content ref={coverForHidden.ref} class="side-panel-hidden-tabs">
                  <For each={hiddenEntries()} keyed={(entry) => entry.value}>
                    {(entry) => (
                      <DropdownMenu.Item
                        class="side-panel-menu-item"
                        aria-current={selectedValue() === entry().value ? "true" : undefined}
                        onSelect={() => {
                          entry().select();
                          tabRow.reveal(entry().value);
                        }}
                      >
                        <span class="side-panel-hidden-tab-icon">{entry().icon()}</span>
                        <span class="side-panel-hidden-tab-label">{entry().label}</span>
                        <PaneBadge badge={entry().badge} />
                      </DropdownMenu.Item>
                    )}
                  </For>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </Show>
          <Show when={combined()}>
            <DropdownMenu.Root placement="bottom-end" gutter={4} onOpenChange={coverForAll.setOpen}>
              <DropdownMenu.Trigger
                class={buttonVariants({ variant: "ghost", size: "icon-sm", class: "side-panel-all-actions" })}
                aria-label={t("conversation.sidePanel.more")}
                title={t("conversation.sidePanel.more")}
              >
                <Ellipsis aria-hidden="true" />
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content ref={coverForAll.ref}>
                  <Show when={showAdd()}>
                    {addItems((pane) => t("conversation.sidePanel.openPane", { name: labelOf(pane) }))}
                    <DropdownMenu.Separator />
                  </Show>
                  <Show when={showMore()}>
                    {moreItems()}
                    <Show when={showMaximize()}>
                      <DropdownMenu.Separator />
                    </Show>
                  </Show>
                  <Show when={showMaximize()}>
                    <DropdownMenu.Item
                      class="side-panel-menu-item"
                      onSelectAfterClose={() => props.onToggleMaximized()}
                    >
                      <Show when={props.maximized} fallback={<Maximize2 aria-hidden="true" />}>
                        <Minimize2 aria-hidden="true" />
                      </Show>
                      {t(props.maximized ? "conversation.sidePanel.restore" : "conversation.sidePanel.maximize")}
                    </DropdownMenu.Item>
                  </Show>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </Show>
          <Show when={!combined() && showAdd()}>
            <DropdownMenu.Root placement="bottom-end" gutter={4} onOpenChange={coverForAdd.setOpen}>
              <DropdownMenu.Trigger
                class={buttonVariants({ variant: "ghost", size: "icon-sm" })}
                aria-label={t("conversation.sidePanel.add")}
                title={t("conversation.sidePanel.add")}
              >
                <Plus aria-hidden="true" />
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content ref={coverForAdd.ref}>{addItems(labelOf)}</DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </Show>
          <Show when={!combined() && showMore()}>
            <DropdownMenu.Root placement="bottom-end" gutter={4} onOpenChange={coverForMore.setOpen}>
              <DropdownMenu.Trigger
                class={buttonVariants({ variant: "ghost", size: "icon-sm" })}
                aria-label={t("conversation.sidePanel.more")}
                title={t("conversation.sidePanel.more")}
              >
                <Ellipsis aria-hidden="true" />
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content ref={coverForMore.ref}>{moreItems()}</DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </Show>
          <Show when={props.onCloseGroup}>
            {(close) => (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("conversation.sidePanel.closeGroup")}
                title={t("conversation.sidePanel.closeGroup")}
                onClick={() => close()()}
              >
                <X aria-hidden="true" />
              </Button>
            )}
          </Show>
          <Show when={!combined() && showMaximize()}>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t(props.maximized ? "conversation.sidePanel.restore" : "conversation.sidePanel.maximize")}
              title={t(props.maximized ? "conversation.sidePanel.restore" : "conversation.sidePanel.maximize")}
              aria-pressed={props.maximized ? "true" : "false"}
              onClick={() => props.onToggleMaximized()}
            >
              <Show when={props.maximized} fallback={<Maximize2 aria-hidden="true" />}>
                <Minimize2 aria-hidden="true" />
              </Show>
            </Button>
          </Show>
          <Show when={props.maximized && !props.outerToggle}>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("conversation.sidePanel.close")}
              title={t("conversation.sidePanel.close")}
              onClick={() => props.onCollapse()}
            >
              <PanelRight aria-hidden="true" />
            </Button>
          </Show>
        </div>
        <Show when={hasTabs()}>
          <TabShape
            selected=".side-panel-tab[data-selected]"
            sized=".side-panel-tabs, .side-panel-tab"
            scroller=".side-panel-tabs"
          />
        </Show>
      </Tabs.Root>
      <Show when={carriedHere()}>
        <div class="side-panel-drop" aria-hidden="true">
          <span>{t("conversation.threads.toSide")}</span>
        </div>
      </Show>
      <ThreadTabGhost from="side" />
      <Show when={props.paneDrag}>{(drag) => <PaneTabCarry group={drag().group} label={labelOf} />}</Show>
    </>
  );
}

export function SidePanelLauncher(props: {
  available: readonly SidePanelPane[];
  badges?: Partial<Record<SidePanelPane, SidePanelPaneBadge>> | undefined;
  settingsLabel?: string | undefined;
  onOpen: (pane: SidePanelPane) => void;
}) {
  const { t } = useText();
  let launcher: HTMLElement | undefined;
  onSettled(() => {
    if (document.activeElement === null || document.activeElement === document.body)
      launcher?.querySelector<HTMLElement>("button")?.focus();
  });
  return (
    <nav ref={launcher} class="side-panel-launcher" aria-label={t("conversation.sidePanel.launcher")}>
      <For each={inPaneOrder(props.available)}>
        {(pane) => (
          <Button variant="secondary" class="side-panel-launch" onClick={() => props.onOpen(pane)}>
            <PaneIcon pane={pane} />
            {t("conversation.sidePanel.openPane", { name: paneLabel(t, pane, props.settingsLabel) })}
            <PaneBadge badge={props.badges?.[pane]} />
          </Button>
        )}
      </For>
    </nav>
  );
}
