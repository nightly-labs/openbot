import { DASHBOARD_PAGE_LIMITS, type DashboardPageSummary } from "@openbot/contracts/ipc";
import { buttonVariants, Check, DropdownMenu, LayoutDashboard, Plus, RefreshCw } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { TabShape } from "../conversation/TabShape";
import { ThreadTabs } from "../conversation/threads/ThreadTabs";
import type { ThreadItem } from "../conversation/threads/thread-types";
import { DashboardPageGlyph } from "./DashboardPageIcon";
import { DASHBOARD_CARDS_VIEW } from "./dashboard-pages";

export interface DashboardPageTabs {
  ids: readonly string[];
  onClose: (view: string) => void;
  onCloseOthers: (view: string) => void;
  onCloseLeft: (view: string) => void;
  onCloseRight: (view: string) => void;
  onMove: (view: string, index: number) => void;
}

export function DashboardTabs(props: {
  pages: readonly DashboardPageSummary[];
  mainPageId: string | null;
  activeView: string;
  cardsTitle: string | undefined;
  control: DashboardPageTabs | undefined;
  onSelect: (view: string) => void;
}) {
  const { t } = useText();
  const tab = (view: string): ThreadItem | null => {
    if (view === DASHBOARD_CARDS_VIEW) {
      const title = props.cardsTitle;
      return title ? { id: view, kind: "side", title, updatedAt: "", status: { kind: "idle" } } : null;
    }
    const page = props.pages.find((entry) => entry.id === view);
    return page
      ? { id: page.id, kind: "side", title: page.title, updatedAt: page.updatedAt, status: { kind: "idle" } }
      : null;
  };
  const tabs = () => {
    const ids = props.control?.ids ?? [];
    const views = ids.includes(props.activeView) ? ids : [...ids, props.activeView];
    return views.map(tab).filter((item): item is ThreadItem => item !== null);
  };
  const single = () => (tabs().length < 2 ? "" : undefined);
  return (
    <div class="dashboard-tab-row" data-single={single()}>
      <ThreadTabs
        threads={tabs()}
        tabs={tabs()}
        archived={[]}
        activeId={props.activeView}
        canStartNew={false}
        onOpen={props.onSelect}
        onNew={() => undefined}
        onClose={(view) => props.control?.onClose(view)}
        onCloseOthers={(view) => props.control?.onCloseOthers(view)}
        onCloseToTheLeft={(view) => props.control?.onCloseLeft(view)}
        onCloseToTheRight={(view) => props.control?.onCloseRight(view)}
        onMove={(view, index) => props.control?.onMove(view, index)}
        onRestore={props.onSelect}
        tabText={{
          list: t("dashboard.tabs.list"),
          actions: t("dashboard.tabs.actions"),
          name: t("dashboard.tabs.name"),
          limit: DASHBOARD_PAGE_LIMITS.title,
        }}
        tabIcon={(view) => <DashboardPageGlyph icon={props.pages.find((page) => page.id === view)?.icon} />}
      />
      <DashboardPagesMenu
        pages={props.pages}
        mainPageId={props.mainPageId}
        openViews={tabs().map((item) => item.id)}
        showCards={props.cardsTitle !== undefined}
        onSelect={props.onSelect}
      />
      <TabShape
        selected='.agent-threads-tab[aria-selected="true"]'
        sized=".agent-threads-tabs, .agent-threads-tab"
        scroller=".agent-threads-tabs"
      />
    </div>
  );
}

function DashboardPagesMenu(props: {
  pages: readonly DashboardPageSummary[];
  mainPageId: string | null;
  openViews: readonly string[];
  showCards: boolean;
  onSelect: (view: string) => void;
}) {
  const { t } = useText();
  const ordered = () => {
    const pages = props.pages;
    const main = pages.find((page) => page.id === props.mainPageId);
    return main ? [main, ...pages.filter((page) => page !== main)] : pages;
  };
  const open = (view: string) => props.openViews.includes(view);
  return (
    <DropdownMenu.Root placement="bottom-start" gutter={4}>
      <DropdownMenu.Trigger
        class={buttonVariants({ variant: "ghost", size: "icon-sm", class: "agent-threads-icon-button no-drag" })}
        aria-label={t("dashboard.tabs.open")}
        title={t("dashboard.tabs.open")}
      >
        <Plus aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content class="dashboard-switcher-menu" aria-label={t("dashboard.tabs.label")}>
          <For each={ordered()} keyed={(page) => page.id}>
            {(page) => (
              <DashboardPagesMenuItem
                title={page().title}
                icon={<DashboardPageGlyph icon={page().icon} class="dashboard-switcher-icon" />}
                open={open(page().id)}
                onSelect={() => props.onSelect(page().id)}
              >
                <Show when={page().nextRefreshAt}>
                  <RefreshCw class="dashboard-switcher-live" aria-label={t("dashboard.switcher.live")} />
                </Show>
                <Show when={page().id === props.mainPageId}>
                  <span class="dashboard-switcher-badge">{t("dashboard.switcher.main")}</span>
                </Show>
              </DashboardPagesMenuItem>
            )}
          </For>
          <Show when={props.showCards}>
            <DropdownMenu.Separator />
            <DashboardPagesMenuItem
              title={t("dashboard.tabs.cards")}
              icon={<LayoutDashboard class="dashboard-switcher-icon" aria-hidden="true" />}
              open={open(DASHBOARD_CARDS_VIEW)}
              onSelect={() => props.onSelect(DASHBOARD_CARDS_VIEW)}
            />
          </Show>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function DashboardPagesMenuItem(props: {
  title: string;
  icon: JSX.Element;
  open: boolean;
  onSelect: () => void;
  children?: JSX.Element;
}) {
  return (
    <DropdownMenu.Item class="dashboard-switcher-item" onSelect={() => props.onSelect()}>
      <span class="dashboard-switcher-check" aria-hidden="true">
        <Show when={props.open}>
          <Check />
        </Show>
      </span>
      {props.icon}
      <span class="dashboard-switcher-name">{props.title}</span>
      {props.children}
    </DropdownMenu.Item>
  );
}
