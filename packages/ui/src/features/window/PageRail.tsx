import { AppLogo, type AppLogoVariant, ProviderLogo } from "@openbot/brand";
import type { CreditMediaModel } from "@openbot/contracts/credit-media";
import { usagePaceRemainingPercent, usageTone } from "@openbot/team-client/plan-limits";
import {
  AppWindow,
  Bot,
  BriefcaseBusiness,
  Button,
  buttonVariants,
  CalendarClock,
  ChartArea,
  ContextMenu,
  DropdownMenu,
  Ellipsis,
  Eye,
  EyeOff,
  GalleryVerticalEnd,
  LayoutDashboard,
  ListChecks,
  Mail,
  MotionTooltip,
  Pin,
  PinOff,
  Plug,
  Settings,
  Sparkles,
  Store,
  toast,
  Waypoints,
} from "@openbot/ui";
import { AccountUsageDetails, AccountUsageWindowList } from "@openbot/ui/features/account/AccountUsageDetails";
import {
  type AccountUsagePaceChoice,
  type AccountUsageProviderRow,
  accountUsageRowKey,
} from "@openbot/ui/features/account/account-usage-view";
import { useText } from "@openbot/ui/text";
import { Dynamic, type JSX } from "@solidjs/web";
import { createMemo, createSignal, For, onCleanup, onSettled, Show } from "solid-js";
import { CreditIcon } from "../credits/CreditIcon";
import { CreditsRailChip } from "../credits/CreditsRailChip";
import { RailServerResources, type RailServerResourcesData } from "./RailServerResources";

interface RailMenuItem {
  label: string;
  icon: typeof Bot;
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

function UsageCard(props: { rows: AccountUsageProviderRow[]; pace: AccountUsagePaceChoice | undefined }) {
  const { t } = useText();
  return (
    <AccountUsageDetails
      rows={props.rows}
      loading={false}
      error={null}
      refreshActive={false}
      refreshDisabled
      onRefresh={() => undefined}
      title={<h2 class="account-usage-popover-title">{t("account.usage.title")}</h2>}
      pace={props.pace}
    />
  );
}

const RING = { size: 34, stroke: 2.25, spacing: 4.5, paceTick: 3.75, paceClockMs: 30_000 };

function paceTick(radius: number, pacePercent: number) {
  const angle = (pacePercent / 100) * 2 * Math.PI;
  const point = (distance: number) => ({
    x: RING.size / 2 + distance * Math.cos(angle),
    y: RING.size / 2 + distance * Math.sin(angle),
  });
  const inner = point(radius - RING.paceTick / 2);
  const outer = point(radius + RING.paceTick / 2);
  return { x1: inner.x, y1: inner.y, x2: outer.x, y2: outer.y };
}

function UsageRings(props: {
  row: AccountUsageProviderRow;
  shared: readonly AccountUsageProviderRow[];
  accounts: readonly AccountUsageProviderRow[];
  pace: AccountUsagePaceChoice | undefined;
  onOpen: (button: HTMLElement) => void;
}) {
  const { t, format } = useText();
  const rows = () => [props.row, ...props.shared, ...props.accounts];
  const label = () =>
    unavailable()
      ? props.row.verifyAccount
        ? t("app.rail.usageVerifyAccount", { name: props.row.name })
        : t("app.rail.usageUnavailable", { name: format.list(rows().map((row) => row.name)) })
      : t("app.rail.usageRings", {
          name: format.list(rows().map((row) => row.name)),
          windows: rows()
            .flatMap((row) => row.windows)
            .map((window) => t("account.usage.row.window", { window: window.label, percent: window.remainingPercent }))
            .join(", "),
        });
  const ringRow = () => {
    const drawn = [props.row, ...props.shared];
    const read = drawn.filter((row) => !row.readFailed);
    return (read.length > 0 ? read : drawn).reduce((lowest, row) =>
      (row.remainingPercent ?? 100) < (lowest.remainingPercent ?? 100) ? row : lowest,
    );
  };
  const windows = () => [...ringRow().ringWindows].reverse().slice(0, 2);
  const paceShown = () =>
    [props.row, ...props.shared].some((row) => props.pace?.shown.includes(accountUsageRowKey(row)) === true);
  const unavailable = () => props.row.readFailed && windows().length === 0;
  const outerRadius = (RING.size - RING.stroke) / 2;
  const [now, setNow] = createSignal(Date.now());
  const clock = window.setInterval(() => setNow(Date.now()), RING.paceClockMs);
  onCleanup(() => window.clearInterval(clock));
  return (
    <RailButton
      label={label()}
      card={() => <UsageCard rows={rows()} pace={props.pace} />}
      class="window-rail-usage"
      onClick={props.onOpen}
    >
      <svg class="window-rail-usage-ring" viewBox={`0 0 ${RING.size} ${RING.size}`} fill="none" aria-hidden="true">
        <For each={windows()} keyed={false}>
          {(window, index) => (
            <g>
              <circle
                class="window-rail-usage-track"
                cx={RING.size / 2}
                cy={RING.size / 2}
                r={outerRadius - index * RING.spacing}
                stroke-width={RING.stroke}
              />
              <Show when={window().remainingPercent > 0}>
                <circle
                  class="window-rail-usage-arc"
                  data-usage-tone={window().tone}
                  cx={RING.size / 2}
                  cy={RING.size / 2}
                  r={outerRadius - index * RING.spacing}
                  stroke-width={RING.stroke}
                  stroke-linecap="round"
                  pathLength={100}
                  stroke-dasharray={`${window().remainingPercent} 100`}
                />
              </Show>
              <Show
                when={paceShown() ? usagePaceRemainingPercent(window().durationMins, window().resetsAt, now()) : null}
              >
                {(pace) => {
                  const tick = () => paceTick(outerRadius - index * RING.spacing, pace());
                  return (
                    <line
                      class="window-rail-usage-pace"
                      x1={tick().x1}
                      y1={tick().y1}
                      x2={tick().x2}
                      y2={tick().y2}
                      stroke-width={1.5}
                      stroke-linecap="round"
                    />
                  );
                }}
              </Show>
            </g>
          )}
        </For>
        <Show when={unavailable()}>
          <circle
            class="window-rail-usage-track"
            cx={RING.size / 2}
            cy={RING.size / 2}
            r={outerRadius}
            stroke-width={RING.stroke}
            pathLength={100}
            stroke-dasharray="4 6"
          />
        </Show>
      </svg>
      <ProviderLogo provider={props.row.provider} class="window-rail-usage-logo" />
    </RailButton>
  );
}

interface UsageRing {
  row: AccountUsageProviderRow;
  shared: AccountUsageProviderRow[];
  accounts: AccountUsageProviderRow[];
}

function ringLeft(ring: UsageRing): number {
  return Math.min(...[ring.row, ...ring.shared].map((row) => row.remainingPercent ?? 100));
}

function mostLeftRing(rings: readonly UsageRing[]): UsageRing {
  const read = rings.filter((ring) => !ring.row.readFailed);
  return (read.length > 0 ? read : rings).reduce((best, ring) => (ringLeft(ring) > ringLeft(best) ? ring : best));
}

function providerRings(rings: readonly UsageRing[]): UsageRing[] {
  const byProvider = new Map<AccountUsageProviderRow["provider"], UsageRing[]>();
  for (const ring of rings) byProvider.set(ring.row.provider, [...(byProvider.get(ring.row.provider) ?? []), ring]);
  return [...byProvider.values()].map((group) => {
    const best = mostLeftRing(group);
    const others = group.filter((ring) => ring !== best);
    return { ...best, accounts: others.flatMap((ring) => [ring.row, ...ring.shared, ...ring.accounts]) };
  });
}

function MoreUsageRings(props: {
  rings: readonly UsageRing[];
  pace: AccountUsagePaceChoice | undefined;
  onOpen: (button: HTMLElement) => void;
}) {
  const { t } = useText();
  const rows = () => props.rings.flatMap((ring) => [ring.row, ...ring.shared, ...ring.accounts]);
  return (
    <RailButton
      label={t("app.rail.moreUsage", { count: rows().length })}
      card={() => <UsageCard rows={rows()} pace={props.pace} />}
      class="window-rail-usage window-rail-usage-more"
      onClick={props.onOpen}
    >
      <svg class="window-rail-usage-ring" viewBox={`0 0 ${RING.size} ${RING.size}`} fill="none" aria-hidden="true">
        <circle
          class="window-rail-usage-track"
          cx={RING.size / 2}
          cy={RING.size / 2}
          r={(RING.size - RING.stroke) / 2}
          stroke-width={RING.stroke}
        />
      </svg>
      <span class="window-rail-usage-count" aria-hidden="true">
        {t("app.rail.moreUsageCount", { count: rows().length })}
      </span>
    </RailButton>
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
  icon: typeof Bot;
  iconClass?: string | undefined;
  open: (button: HTMLElement) => void;
  preload?: (() => void) | undefined;
  menu?: readonly RailMenuItem[] | undefined;
}

function RailMoreMenu(props: {
  pages: readonly RailPage[];
  current: PageRailPage | null;
  pinned: readonly PageRailPinnablePage[];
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
  const currentInMenu = () => props.pages.some((page) => page.id === props.current && !pinned(page.id));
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
          <Ellipsis aria-hidden="true" />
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
                  <Dynamic component={page().icon} class="agent-context-icon size-4" aria-hidden="true" />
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
  const rings = createMemo((): UsageRing[] => {
    const rows = props.usageRows.filter((row) => row.reportsUsage && (row.windows.length > 0 || row.readFailed));
    const owner = (row: AccountUsageProviderRow) =>
      rows.find((other) => other.accountId === null && other.provider === row.sharedQuotaWith);
    return rows
      .filter((row) => !owner(row))
      .map((row) => ({ row, shared: rows.filter((other) => owner(other) === row), accounts: [] }));
  });
  const [ringSlots, setRingSlots] = createSignal(START_RING_PLACES);
  const ringLayout = createMemo(() => {
    if (rings().length <= ringSlots()) return { shown: rings(), more: [] };
    const all = providerRings(rings());
    if (all.length <= ringSlots()) return { shown: all, more: [] };
    const kept = new Set([...all].sort((a, b) => ringLeft(a) - ringLeft(b)).slice(0, ringSlots() - 1));
    return { shown: all.filter((ring) => kept.has(ring)), more: all.filter((ring) => !kept.has(ring)) };
  });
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
      const free =
        nav.getBoundingClientRect().bottom -
        Number.parseFloat(getComputedStyle(nav).paddingBlockEnd) -
        pagesBox.getBoundingClientRect().bottom -
        endWithoutRings -
        RAIL_MIN_FREE;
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
        icon: LayoutDashboard,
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
        icon: Waypoints,
        open: () => onWorkflows(),
        preload: props.onPreloadWorkflows,
      });
    }
    if (onTasks) {
      list.push({ id: "tasks", label: t("app.rail.tasks"), icon: ListChecks, open: onTasks });
    }
    if (onSchedule) {
      list.push({
        id: "schedule",
        label: t("app.rail.schedule"),
        icon: CalendarClock,
        open: onSchedule,
      });
    }
    list.push({
      id: "usage",
      label: t("app.rail.usage"),
      icon: ChartArea,
      iconClass: "window-rail-page-icon-usage",
      open: props.onUsage,
    });
    const onLibrary = props.onLibrary;
    if (onLibrary) {
      list.push({ id: "library", label: t("app.rail.library"), icon: GalleryVerticalEnd, open: onLibrary });
    }
    const onProviders = props.onProviders;
    if (onProviders) {
      list.push({ id: "providers", label: t("app.rail.providers"), icon: Sparkles, open: onProviders });
    }
    const onCrm = props.onCrm;
    if (onCrm) {
      const onConnectors = props.onCrmConnectors;
      list.push({
        id: "crm",
        label: t("app.rail.crm"),
        icon: BriefcaseBusiness,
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
        icon: Mail,
        open: onEmail,
        menu: onEmailWindow && [{ label: t("email.page.openWindow"), icon: AppWindow, open: () => onEmailWindow() }],
      });
    }
    return list;
  });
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
            <Bot aria-hidden="true" />
          </RailButton>
          <For each={pages().filter((page) => props.pinned.includes(page.id))} keyed={(page) => page.id}>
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
                <Dynamic component={page().icon} class={page().iconClass ?? ""} aria-hidden="true" />
              </RailButton>
            )}
          </For>
          <RailMoreMenu pages={pages()} current={props.current} pinned={props.pinned} onPinChange={props.onPinChange} />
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
            <For each={ringLayout().shown} keyed={(ring) => accountUsageRowKey(ring.row)}>
              {(ring) => (
                <UsageRings
                  row={ring().row}
                  shared={ring().shared}
                  accounts={ring().accounts}
                  pace={props.usagePace}
                  onOpen={props.onUsage}
                />
              )}
            </For>
            <Show when={ringLayout().more.length > 0}>
              <MoreUsageRings rings={ringLayout().more} pace={props.usagePace} onOpen={props.onUsage} />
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
                  <Store aria-hidden="true" />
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
              <Settings aria-hidden="true" />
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
