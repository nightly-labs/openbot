import { AppLogo, type AppLogoVariant, ProviderLogo } from "@openbot/brand";
import type { CreditMediaModel } from "@openbot/contracts/credit-media";
import { usageTone } from "@openbot/team-client/plan-limits";
import {
  AppWindow,
  Button,
  buttonVariants,
  ContextMenu,
  DropdownMenu,
  Eye,
  EyeOff,
  MotionTooltip,
  Pin,
  PinOff,
  Plug,
  toast,
} from "@openbot/ui";
import { AccountUsageWindowList } from "@openbot/ui/features/account/AccountUsageDetails";
import type { AccountUsagePaceChoice, AccountUsageProviderRow } from "@openbot/ui/features/account/account-usage-view";
import { useText } from "@openbot/ui/text";
import { Dynamic, type JSX } from "@solidjs/web";
import { createMemo, createSignal, For, onSettled, Show } from "solid-js";
import { CreditIcon } from "../credits/CreditIcon";
import { CreditsRailChip } from "../credits/CreditsRailChip";
import { RailIcon } from "./RailIcon";
import { RailServerResources, type RailServerResourcesData } from "./RailServerResources";

import { RailUsage, usageRingLayout } from "./RailUsage";

interface RailMenuItem {
  label: string;
  icon: typeof AppWindow;
  open: (button: HTMLElement) => void;
}

function RailContextMenu(props: {
  label: string;
  items: readonly RailMenuItem[];
  button: () => HTMLElement | undefined;
}) {
  return (
    <ContextMenu.Portal>
      <ContextMenu.Content class="agent-context-menu" aria-label={props.label}>
        <For each={props.items}>
          {(item) => (
            <ContextMenu.Item
              onSelectAfterClose={() => {
                const button = props.button();
                if (button) item.open(button);
              }}
            >
              <Dynamic component={item.icon} class="agent-context-icon size-4" aria-hidden="true" />
              <span>{item.label}</span>
            </ContextMenu.Item>
          )}
        </For>
      </ContextMenu.Content>
    </ContextMenu.Portal>
  );
}

function RailButton(props: {
  label: string;
  card?: () => JSX.Element;
  current?: boolean;
  class?: string;
  menu?: readonly RailMenuItem[] | undefined;
  onClick: (button: HTMLElement) => void;
  onPreload?: (() => void) | undefined;
  children: JSX.Element;
}) {
  const [menuOpen, setMenuOpen] = createSignal(false);
  const plain = () => (
    <Button
      variant="ghost"
      type="button"
      class={props.class ? `window-rail-button ${props.class}` : "window-rail-button"}
      aria-label={props.label}
      aria-current={props.current ? "page" : undefined}
      onPointerEnter={() => props.onPreload?.()}
      onFocus={() => props.onPreload?.()}
      onClick={(event) => props.onClick(event.currentTarget)}
    >
      {props.children}
    </Button>
  );
  const button = () => (
    <Show when={props.menu} fallback={plain()}>
      {(items) => {
        let element: HTMLElement | undefined;
        return (
          <ContextMenu.Root modal={false} onOpenChange={setMenuOpen}>
            <ContextMenu.Trigger
              as="button"
              type="button"
              ref={(trigger: HTMLElement) => {
                element = trigger;
              }}
              class={`${buttonVariants({ variant: "ghost" })} window-rail-button`}
              aria-label={props.label}
              aria-current={props.current ? "page" : undefined}
              onPointerEnter={() => props.onPreload?.()}
              onFocus={() => props.onPreload?.()}
              onClick={(event: MouseEvent) => {
                if (event.currentTarget instanceof HTMLElement) props.onClick(event.currentTarget);
              }}
            >
              {props.children}
            </ContextMenu.Trigger>
            <RailContextMenu label={props.label} items={items()} button={() => element} />
          </ContextMenu.Root>
        );
      }}
    </Show>
  );
  return (
    <Show
      when={props.card}
      fallback={
        <MotionTooltip content={props.label} suppressed={menuOpen()}>
          {button()}
        </MotionTooltip>
      }
    >
      {(card) => (
        <MotionTooltip
          content={card()()}
          class="ui-popover-menu-surface account-usage-popover window-rail-usage-card"
          placement="right-end"
          openDelay={250}
          closeDelay={75}
        >
          {button()}
        </MotionTooltip>
      )}
    </Show>
  );
}

const START_RING_PLACES = 5;
const RAIL_MIN_FREE = 12;

export interface CustomAgentUsageRailRow {
  id: string;
  name: string;
  text: string;
}

function CustomAgentUsageButton(props: { row: CustomAgentUsageRailRow; onOpen: (button: HTMLElement) => void }) {
  const { t } = useText();
  return (
    <RailButton
      label={t("app.rail.customAgentUsage", { name: props.row.name })}
      card={() => (
        <div class="window-rail-agent-usage">
          <h2 class="account-usage-popover-title">{props.row.name}</h2>
          <p class="window-rail-agent-usage-text">{props.row.text}</p>
        </div>
      )}
      class="window-rail-usage"
      onClick={props.onOpen}
    >
      <ProviderLogo provider="acp" class="window-rail-usage-logo window-rail-agent-usage-logo" />
    </RailButton>
  );
}

export interface MediaCreditsRailRow {
  key: string;
  provider: "sunra" | "higgsfield";
  name: string;
  available: number;
  quota: number | null;
  number?: number | undefined;
}

function mediaCreditsPercent(row: MediaCreditsRailRow): number {
  const quota = row.quota ?? 0;
  return quota > 0 ? Math.min(100, Math.round((row.available / quota) * 100)) : 0;
}

function mediaCreditsTone(row: MediaCreditsRailRow) {
  if (row.quota !== null) return usageTone(mediaCreditsPercent(row));
  return row.available > 0 ? "neutral" : "critical";
}

function CreditsRailButton(props: {
  balance: number | undefined;
  welcome: number | null | undefined;
  current: boolean;
  agents: boolean | undefined;
  onAgentsChange: ((agents: boolean) => void) | undefined;
  ask: boolean | undefined;
  onAskChange: ((ask: boolean) => void) | undefined;
  walletName: string | null | undefined;
  onMove: (() => void) | undefined;
  onOpenPrices: (() => void) | undefined;
  creditModels: readonly CreditMediaModel[] | undefined;
  onOpen: () => void;
}) {
  const { t } = useText();
  return (
    <Show
      when={props.balance === undefined}
      fallback={
        <CreditsRailChip
          balance={props.balance ?? 0}
          welcome={props.welcome}
          current={props.current}
          agents={props.agents}
          onAgentsChange={props.onAgentsChange}
          ask={props.ask}
          onAskChange={props.onAskChange}
          walletName={props.walletName}
          onMove={props.onMove}
          onOpenPrices={props.onOpenPrices}
          creditModels={props.creditModels}
          onBuy={props.onOpen}
        />
      }
    >
      <RailButton label={t("app.rail.credits")} class="credit-rail-icon" current={props.current} onClick={props.onOpen}>
        <span class="credit-rail-tile">
          <CreditIcon />
        </span>
      </RailButton>
    </Show>
  );
}

function MediaCreditsButton(props: { row: MediaCreditsRailRow; onOpen: (button: HTMLElement) => void }) {
  const { t, format } = useText();
  const percent = () => mediaCreditsPercent(props.row);
  const label = () => {
    const credits = format.number(props.row.available);
    const quota = props.row.quota;
    return quota !== null
      ? t("app.rail.mediaCreditsQuota", { name: props.row.name, credits, quota: format.number(quota) })
      : t("app.rail.mediaCredits", { name: props.row.name, credits });
  };
  return (
    <RailButton
      label={label()}
      card={() => (
        <ul class="account-usage-providers" aria-label={props.row.name}>
          <li class="account-usage-provider">
            <ProviderLogo provider={props.row.provider} class="account-usage-provider-logo" />
            <Show
              when={props.row.quota !== null}
              fallback={
                <>
                  <span class="account-usage-provider-copy">
                    <strong class="account-usage-provider-name">{props.row.name}</strong>
                    <span class="account-usage-provider-meta">{t("app.rail.mediaCreditsMeta")}</span>
                  </span>
                  <strong class="account-usage-provider-remaining">{format.number(props.row.available)}</strong>
                </>
              }
            >
              <strong class="account-usage-provider-name">{props.row.name}</strong>
              <AccountUsageWindowList
                windows={[
                  {
                    label: t("app.rail.mediaCreditsWindow", {
                      credits: format.number(props.row.available),
                      quota: format.number(props.row.quota ?? 0),
                    }),
                    remainingPercent: percent(),
                    tone: usageTone(percent()),
                    durationMins: null,
                    resetsAt: null,
                    resetsAtLabel: null,
                  },
                ]}
                now={Date.now()}
              />
            </Show>
          </li>
        </ul>
      )}
      class="window-rail-credits"
      onClick={props.onOpen}
    >
      <ProviderLogo provider={props.row.provider} class="window-rail-credits-logo" />
      <span class="window-rail-credits-count" data-usage-tone={mediaCreditsTone(props.row)} aria-hidden="true">
        {format.compact(props.row.available)}
      </span>
      <Show when={props.row.number}>
        {(number) => (
          <span class="window-rail-credits-badge" aria-hidden="true">
            {number()}
          </span>
        )}
      </Show>
    </RailButton>
  );
}

export type PageRailPage =
  | "agents"
  | "dashboard"
  | "workflows"
  | "tasks"
  | "schedule"
  | "usage"
  | "library"
  | "providers"
  | "crm"
  | "email"
  | "marketplace"
  | "credits"
  | "settings";

export const PAGE_RAIL_PINNABLE_PAGES = [
  "dashboard",
  "workflows",
  "tasks",
  "schedule",
  "usage",
  "library",
  "providers",
  "crm",
  "email",
] as const satisfies readonly PageRailPage[];
export type PageRailPinnablePage = (typeof PAGE_RAIL_PINNABLE_PAGES)[number];

export const PAGE_RAIL_HIDEABLE_ITEMS = ["credits", "marketplace", "help", "serverResources"] as const;
export type PageRailHideableItem = (typeof PAGE_RAIL_HIDEABLE_ITEMS)[number];
export const PAGE_RAIL_HIDDEN_BY_DEFAULT: ReadonlySet<PageRailHideableItem> = new Set(["serverResources"]);

export interface PageRailProps {
  hidden: boolean;
  current: PageRailPage | null;
  pinned: readonly PageRailPinnablePage[];
  onPinChange: (page: PageRailPinnablePage, pinned: boolean) => void;
  usageRows: readonly AccountUsageProviderRow[];
  onRefreshUsage?: (() => Promise<void>) | undefined;
  usagePace?: AccountUsagePaceChoice | undefined;
  customAgentUsage?: readonly CustomAgentUsageRailRow[] | undefined;
  mediaCredits?: readonly MediaCreditsRailRow[] | undefined;
  onMediaCredits?: ((provider: MediaCreditsRailRow["provider"]) => void) | undefined;
  onAgents: () => void;
  onDashboard?: ((button: HTMLElement) => void) | undefined;
  onDashboardWindow?: (() => void) | undefined;
  onWorkflows?: (() => void) | undefined;
  onPreloadWorkflows?: (() => void) | undefined;
  onTasks?: ((button: HTMLElement) => void) | undefined;
  onSchedule?: ((button: HTMLElement) => void) | undefined;
  onUsage: (button: HTMLElement) => void;
  onLibrary?: ((button: HTMLElement) => void) | undefined;
  onProviders?: ((button: HTMLElement) => void) | undefined;
  onCrm?: ((button: HTMLElement) => void) | undefined;
  onCrmConnectors?: ((button: HTMLElement) => void) | undefined;
  onEmail?: ((button: HTMLElement) => void) | undefined;
  onEmailWindow?: (() => void) | undefined;
  onMarketplace?: (() => void) | undefined;
  onCredits?: (() => void) | undefined;
  creditBalance?: number | undefined;
  creditWelcome?: number | null | undefined;
  creditAgents?: boolean | undefined;
  onCreditAgentsChange?: ((agents: boolean) => void) | undefined;
  creditAsk?: boolean | undefined;
  onCreditAskChange?: ((ask: boolean) => void) | undefined;
  creditWalletName?: string | null | undefined;
  onCreditMove?: (() => void) | undefined;
  onCreditPrices?: (() => void) | undefined;
  creditModels?: readonly CreditMediaModel[] | undefined;
  hiddenItems?: readonly PageRailHideableItem[] | undefined;
  onHiddenChange?: ((item: PageRailHideableItem, hidden: boolean) => void) | undefined;
  onSettings: (button: HTMLElement) => void;
  settingsNotice?: string | undefined;
  help: JSX.Element;
  server?: JSX.Element;
  serverResources?: RailServerResourcesData | null | undefined;
  logo?: { variant: AppLogoVariant; href?: string | undefined } | undefined;
}

interface RailPage {
  id: PageRailPinnablePage;
  label: string;
  open: (button: HTMLElement) => void;
  preload?: (() => void) | undefined;
  menu?: readonly RailMenuItem[] | undefined;
}

function RailMoreMenu(props: {
  pages: readonly RailPage[];
  current: PageRailPage | null;
  pinned: readonly PageRailPinnablePage[];
  shown: readonly PageRailPinnablePage[];
  onPinChange: (page: PageRailPinnablePage, pinned: boolean) => void;
}) {
  const { t } = useText();
  const [open, setOpen] = createSignal(false);
  let trigger: HTMLElement | undefined;
  let anchor: DOMRect | undefined;
  const changeOpen = (next: boolean) => {
    anchor = next ? trigger?.getBoundingClientRect() : undefined;
    setOpen(next);
  };
  const pinned = (page: PageRailPinnablePage) => props.pinned.includes(page);
  const currentInMenu = () => props.pages.some((page) => page.id === props.current && !props.shown.includes(page.id));
  return (
    <DropdownMenu.Root
      placement="right-start"
      gutter={10}
      onOpenChange={changeOpen}
      getAnchorRect={(element?: HTMLElement) => anchor ?? element?.getBoundingClientRect()}
    >
      <MotionTooltip content={t("app.rail.more")} suppressed={open()}>
        <DropdownMenu.Trigger
          ref={(element: HTMLElement) => {
            trigger = element;
          }}
          class="window-rail-button"
          aria-label={t("app.rail.more")}
          aria-current={currentInMenu() ? "page" : undefined}
        >
          <RailIcon name="more" />
        </DropdownMenu.Trigger>
      </MotionTooltip>
      <DropdownMenu.Portal>
        <DropdownMenu.Content class="agent-context-menu window-rail-more-menu" aria-label={t("app.rail.more")}>
          <For each={props.pages} keyed={(page) => page.id}>
            {(page) => (
              <div role="none" class="window-rail-more-row" data-pinned={pinned(page().id) ? "" : undefined}>
                <DropdownMenu.Item
                  onPointerEnter={() => page().preload?.()}
                  onFocus={() => page().preload?.()}
                  onSelectAfterClose={() => trigger && page().open(trigger)}
                >
                  <RailIcon name={page().id} class="agent-context-icon size-4" />
                  <span>{page().label}</span>
                </DropdownMenu.Item>
                <DropdownMenu.CheckboxItem
                  class="window-rail-more-pin"
                  closeOnSelect={false}
                  checked={pinned(page().id)}
                  onChange={(checked: boolean) => props.onPinChange(page().id, checked)}
                  aria-label={t("app.rail.pinPage", { name: page().label })}
                >
                  <Pin class="agent-context-icon size-4" aria-hidden="true" />
                </DropdownMenu.CheckboxItem>
              </div>
            )}
          </For>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function RailItemsMenu(props: {
  items: readonly { id: PageRailHideableItem; label: string }[];
  hidden: (item: PageRailHideableItem) => boolean;
  onHiddenChange: (item: PageRailHideableItem, hidden: boolean) => void;
  serverResources: boolean;
}) {
  const { t } = useText();
  const hide = (item: { id: PageRailHideableItem; label: string }) => {
    props.onHiddenChange(item.id, true);
    toast(t("app.rail.itemHidden", { name: item.label }), {
      description: t("app.rail.itemHiddenHint"),
      action: { label: t("menu.undo"), onClick: () => props.onHiddenChange(item.id, false) },
    });
  };
  return (
    <ContextMenu.Portal>
      <ContextMenu.Content class="agent-context-menu" aria-label={t("app.rail.label")}>
        <For each={props.items} keyed={(item) => item.id}>
          {(item) => (
            <Show
              when={props.hidden(item().id)}
              fallback={
                <ContextMenu.Item onSelectAfterClose={() => hide(item())}>
                  <EyeOff class="agent-context-icon size-4" aria-hidden="true" />
                  <span>{t("app.rail.hideItem", { name: item().label })}</span>
                </ContextMenu.Item>
              }
            >
              <ContextMenu.Item onSelectAfterClose={() => props.onHiddenChange(item().id, false)}>
                <Eye class="agent-context-icon size-4" aria-hidden="true" />
                <span>{t("app.rail.showItem", { name: item().label })}</span>
              </ContextMenu.Item>
            </Show>
          )}
        </For>
        <Show when={props.serverResources}>
          <Show
            when={props.hidden("serverResources")}
            fallback={
              <ContextMenu.Item onSelectAfterClose={() => props.onHiddenChange("serverResources", true)}>
                <EyeOff class="agent-context-icon size-4" aria-hidden="true" />
                <span>{t("app.rail.serverResourcesWhenHigh")}</span>
              </ContextMenu.Item>
            }
          >
            <ContextMenu.Item onSelectAfterClose={() => props.onHiddenChange("serverResources", false)}>
              <Eye class="agent-context-icon size-4" aria-hidden="true" />
              <span>{t("app.rail.serverResourcesAlways")}</span>
            </ContextMenu.Item>
          </Show>
        </Show>
      </ContextMenu.Content>
    </ContextMenu.Portal>
  );
}

function RailLogo(props: { variant: AppLogoVariant; href: string | undefined }) {
  const { t } = useText();
  return (
    <div class="window-rail-logo">
      <Show when={props.href} fallback={<AppLogo variant={props.variant} />}>
        {(href) => (
          <MotionTooltip content={t("app.rail.website")}>
            <a
              class="window-rail-logo-link"
              href={href()}
              target="_blank"
              rel="noopener"
              aria-label={t("app.rail.website")}
            >
              <AppLogo variant={props.variant} />
            </a>
          </MotionTooltip>
        )}
      </Show>
    </div>
  );
}

export function PageRail(props: PageRailProps) {
  const { t } = useText();
  const [ringSlots, setRingSlots] = createSignal(START_RING_PLACES);
  const [pageSlots, setPageSlots] = createSignal(Number.POSITIVE_INFINITY);
  const ringLayout = createMemo(() => usageRingLayout(props.usageRows, ringSlots()));
  let rail: HTMLElement | undefined;
  let pageGroup: HTMLElement | undefined;
  let railEnd: HTMLElement | undefined;
  let endGroup: HTMLElement | undefined;
  onSettled(() => {
    if (!rail || !pageGroup || !railEnd || !endGroup) return;
    const [nav, pagesBox, endBox, end] = [rail, pageGroup, railEnd, endGroup];
    const measure = () => {
      const button = end.lastElementChild;
      if (!(button instanceof HTMLElement) || nav.hidden) return;
      const slot = button.offsetHeight + Number.parseFloat(getComputedStyle(end).rowGap);
      const rendered = ringLayout().shown.length + (ringLayout().more.length > 0 ? 1 : 0);
      const endWithoutRings = endBox.offsetHeight - rendered * slot;
      const ringMinimum = rendered > 0 ? slot : 0;
      const pagesWithoutPinned = pagesBox.offsetHeight - shownPinnedPages().length * slot;
      const height =
        nav.getBoundingClientRect().bottom -
        Number.parseFloat(getComputedStyle(nav).paddingBlockEnd) -
        pagesBox.getBoundingClientRect().top -
        RAIL_MIN_FREE;
      const pinnedRoom = height - pagesWithoutPinned - endWithoutRings - ringMinimum;
      const pinnedFit = Math.max(0, Math.min(pinnedPages().length, Math.floor(pinnedRoom / slot)));
      setPageSlots(pinnedFit === pinnedPages().length ? Number.POSITIVE_INFINITY : pinnedFit);
      const free = height - pagesWithoutPinned - pinnedFit * slot - endWithoutRings;
      setRingSlots(Math.max(1, Math.floor(free / slot)));
    };
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    for (const element of [nav, pagesBox, endBox]) observer.observe(element);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  });
  const pages = createMemo((): RailPage[] => {
    const list: RailPage[] = [];
    const { onWorkflows, onTasks, onSchedule } = props;
    const onDashboard = props.onDashboard;
    if (onDashboard) {
      const onDashboardWindow = props.onDashboardWindow;
      list.push({
        id: "dashboard",
        label: t("app.rail.dashboard"),
        open: onDashboard,
        menu: onDashboardWindow && [
          { label: t("dashboard.page.openWindow"), icon: AppWindow, open: () => onDashboardWindow() },
        ],
      });
    }
    if (onWorkflows) {
      list.push({
        id: "workflows",
        label: t("app.rail.workflows"),
        open: () => onWorkflows(),
        preload: props.onPreloadWorkflows,
      });
    }
    if (onTasks) {
      list.push({ id: "tasks", label: t("app.rail.tasks"), open: onTasks });
    }
    if (onSchedule) {
      list.push({
        id: "schedule",
        label: t("app.rail.schedule"),
        open: onSchedule,
      });
    }
    list.push({ id: "usage", label: t("app.rail.usage"), open: props.onUsage });
    const onLibrary = props.onLibrary;
    if (onLibrary) {
      list.push({ id: "library", label: t("app.rail.library"), open: onLibrary });
    }
    const onProviders = props.onProviders;
    if (onProviders) {
      list.push({ id: "providers", label: t("app.rail.providers"), open: onProviders });
    }
    const onCrm = props.onCrm;
    if (onCrm) {
      const onConnectors = props.onCrmConnectors;
      list.push({
        id: "crm",
        label: t("app.rail.crm"),
        open: onCrm,
        menu: onConnectors && [{ label: t("crm.connectors.title"), icon: Plug, open: onConnectors }],
      });
    }
    const onEmail = props.onEmail;
    if (onEmail) {
      const onEmailWindow = props.onEmailWindow;
      list.push({
        id: "email",
        label: t("app.rail.email"),
        open: onEmail,
        menu: onEmailWindow && [{ label: t("email.page.openWindow"), icon: AppWindow, open: () => onEmailWindow() }],
      });
    }
    return list;
  });
  const pinnedPages = createMemo(() => pages().filter((page) => props.pinned.includes(page.id)));
  const shownPinnedPages = createMemo(() => pinnedPages().slice(0, pageSlots()));
  const shown = (item: PageRailHideableItem) => !props.hiddenItems?.includes(item);
  const serverResourcesAlwaysChange = () => {
    const onHiddenChange = props.onHiddenChange;
    return onHiddenChange ? (always: boolean) => onHiddenChange("serverResources", !always) : undefined;
  };
  const hideableItems = () => [
    ...(props.onCredits ? [{ id: "credits" as const, label: t("app.rail.credits") }] : []),
    ...(props.onMarketplace ? [{ id: "marketplace" as const, label: t("app.rail.marketplace") }] : []),
    { id: "help" as const, label: t("app.help.label") },
  ];
  return (
    <ContextMenu.Root modal={false}>
      <ContextMenu.Trigger
        as="nav"
        class="window-rail"
        aria-label={t("app.rail.label")}
        hidden={props.hidden}
        disabled={!props.onHiddenChange}
        ref={(element: HTMLElement) => {
          rail = element;
        }}
      >
        <Show when={props.logo}>{(logo) => <RailLogo variant={logo().variant} href={logo().href} />}</Show>
        <div
          class="window-rail-group"
          ref={(element) => {
            pageGroup = element;
          }}
        >
          <RailButton label={t("app.rail.agents")} current={props.current === "agents"} onClick={props.onAgents}>
            <RailIcon name="agents" />
          </RailButton>
          <For each={shownPinnedPages()} keyed={(page) => page.id}>
            {(page) => (
              <RailButton
                label={page().label}
                current={props.current === page().id}
                menu={[
                  ...(page().menu ?? []),
                  { label: t("sidebar.unpin"), icon: PinOff, open: () => props.onPinChange(page().id, false) },
                ]}
                onClick={page().open}
                onPreload={page().preload}
              >
                <RailIcon name={page().id} />
              </RailButton>
            )}
          </For>
          <RailMoreMenu
            pages={pages()}
            current={props.current}
            pinned={props.pinned}
            shown={shownPinnedPages().map((page) => page.id)}
            onPinChange={props.onPinChange}
          />
        </div>
        <div
          class="window-rail-end"
          ref={(element) => {
            railEnd = element;
          }}
        >
          <div
            class="window-rail-group"
            ref={(element) => {
              endGroup = element;
            }}
          >
            <Show when={props.serverResources}>
              {(resources) => (
                <RailServerResources
                  resources={resources()}
                  always={shown("serverResources")}
                  onAlwaysChange={serverResourcesAlwaysChange()}
                />
              )}
            </Show>
            <For each={ringLayout().shown} keyed={(ring) => ring.provider}>
              {(ring) => (
                <RailUsage
                  groups={[ring()]}
                  pace={props.usagePace}
                  onOpen={props.onUsage}
                  onRefresh={props.onRefreshUsage}
                />
              )}
            </For>
            <Show when={ringLayout().more.length}>
              <RailUsage
                groups={ringLayout().more}
                overflow
                pace={props.usagePace}
                onOpen={props.onUsage}
                onRefresh={props.onRefreshUsage}
              />
            </Show>
            <For each={props.customAgentUsage ?? []} keyed={(row) => row.id}>
              {(row) => <CustomAgentUsageButton row={row()} onOpen={props.onUsage} />}
            </For>
            <For each={props.mediaCredits ?? []} keyed={(row) => row.key}>
              {(row) => <MediaCreditsButton row={row()} onOpen={() => props.onMediaCredits?.(row().provider)} />}
            </For>
            <Show when={shown("credits") && props.onCredits}>
              {(onCredits) => (
                <CreditsRailButton
                  balance={props.creditBalance}
                  welcome={props.creditWelcome}
                  current={props.current === "credits"}
                  agents={props.creditAgents}
                  onAgentsChange={props.onCreditAgentsChange}
                  ask={props.creditAsk}
                  onAskChange={props.onCreditAskChange}
                  walletName={props.creditWalletName}
                  onMove={props.onCreditMove}
                  onOpenPrices={props.onCreditPrices}
                  creditModels={props.creditModels}
                  onOpen={() => onCredits()()}
                />
              )}
            </Show>
            <Show when={shown("marketplace") && props.onMarketplace}>
              {(onMarketplace) => (
                <RailButton
                  label={t("app.rail.marketplace")}
                  current={props.current === "marketplace"}
                  onClick={() => onMarketplace()()}
                >
                  <RailIcon name="marketplace" />
                </RailButton>
              )}
            </Show>
            <Show when={shown("help")}>{props.help}</Show>
            <RailButton
              label={
                props.settingsNotice
                  ? t("app.rail.settingsNotice", { notice: props.settingsNotice })
                  : t("app.rail.settings")
              }
              current={props.current === "settings"}
              onClick={props.onSettings}
            >
              <RailIcon name="settings" />
              <Show when={props.settingsNotice}>
                <span class="window-rail-notice" aria-hidden="true" />
              </Show>
            </RailButton>
          </div>
          <div class="window-rail-server-slot">{props.server}</div>
        </div>
      </ContextMenu.Trigger>
      <Show when={props.onHiddenChange}>
        {(onHiddenChange) => (
          <RailItemsMenu
            items={hideableItems()}
            hidden={(item) => !shown(item)}
            onHiddenChange={(item, hidden) => onHiddenChange()(item, hidden)}
            serverResources={props.serverResources != null}
          />
        )}
      </Show>
    </ContextMenu.Root>
  );
}
