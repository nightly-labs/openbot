import type { ChatChartSpec } from "@openbot/contracts/chat-chart";
import {
  DASHBOARD_LIMITS,
  DASHBOARD_SIZES,
  type DashboardCard,
  type DashboardChangeDirection,
  type DashboardNumbersBody,
  type DashboardPageIcon,
  type DashboardPageSummary,
  type DashboardPageView,
  type DashboardSizeName,
  type DashboardStatBody,
  type DashboardStatChange,
  type DashboardStatProgress,
  dashboardCardChart,
  dashboardNearestSize,
  dashboardProgressShare,
  dashboardSizeFits,
  dashboardTrendReading,
  dashboardTrendValue,
} from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import {
  AppWindow,
  ArrowDown,
  ArrowUp,
  Button,
  buttonVariants,
  Check,
  DropdownMenu,
  Ellipsis,
  GripVertical,
  IconButton,
  LabelTooltip,
  LabelTooltipTrigger,
  LayoutDashboard,
  Minus,
  RefreshCw,
  Trash2,
  TriangleAlert,
} from "@openbot/ui";
import { createScrollFades } from "@openbot/ui/components/createScrollFades";
import { useSparklineView } from "@openbot/ui/features/conversation/chat-chart-view";
import { MarkdownMessageText } from "@openbot/ui/features/conversation/MarkdownMessageText";
import { PageHeader } from "@openbot/ui/features/window/PageHeader";
import { useText } from "@openbot/ui/text";
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  flush,
  Match,
  onCleanup,
  onSettled,
  Show,
  Switch,
} from "solid-js";
import { DashboardChart, DashboardChartToggle } from "./DashboardChart";
import {
  createDashboardPageDraft,
  type DashboardModelPicker,
  DashboardPageDocument,
  type DashboardPagePublishing,
} from "./DashboardPageDocument";
import { type DashboardPageTabs, DashboardTabs } from "./DashboardTabs";
import { activeDashboardPageId, DASHBOARD_CARDS_VIEW } from "./dashboard-pages";
import { createClock, relativeTime } from "./dashboard-time";

export type { DashboardModelPicker, DashboardPageTabs };

export type DashboardViewProps = Readonly<{
  cards: readonly DashboardCard[];
  loaded: boolean;
  canChange?: ((agentId: string) => boolean) | undefined;
  pagesEnabled?: boolean | undefined;
  pagesLoaded?: boolean | undefined;
  onRetryPages?: (() => void) | undefined;
  agentName: (agentId: string) => string | undefined;
  onMove: (cardId: string, beforeCardId: string | null) => void;
  onResize: (cardId: string, cols: number, rows: number) => void;
  onRemove: (cardId: string) => void;
  onRefresh?: ((card: DashboardCard) => Promise<boolean>) | undefined;
  onAskUpdate?: ((card: DashboardCard) => void) | undefined;
  onOpenLink: (url: string) => void;
  onOpenWindow?: (() => void) | undefined;
  pages?: readonly DashboardPageSummary[] | undefined;
  selectedPageId?: string | null | undefined;
  mainPageId?: string | null | undefined;
  page?: DashboardPageView | null | undefined;
  pageSource?: string | null | undefined;
  onSelectPage?: ((pageId: string | null) => void) | undefined;
  onSendPageRequest?: ((page: DashboardPageView, text: string) => Promise<void>) | undefined;
  onRemovePage?: ((pageId: string) => void) | undefined;
  onMakeMainPage?: ((pageId: string) => void) | undefined;
  onSetPageIcon?: ((pageId: string, icon: DashboardPageIcon | null) => void) | undefined;
  canPublishPages?: boolean | undefined;
  publishingPageId?: string | null | undefined;
  onPublishPage?: ((pageId: string, password?: string | null) => void) | undefined;
  onUnpublishPage?: ((pageId: string) => void) | undefined;
  onCopyPageLink?: ((url: string) => void) | undefined;
  remoteContent?: boolean | undefined;
  onOpenAgentChat?: ((agentId: string) => void) | undefined;
  modelPicker?: ((agentId: string) => DashboardModelPicker | undefined) | undefined;
  tabs?: DashboardPageTabs | undefined;
  class?: string | undefined;
}>;

type GridSize = { cols: number; rows: number };
type LiveSize = { id: string; width: number; height: number; settling: boolean };

const SIZE_LABELS = {
  small: "dashboard.size.small",
  wide: "dashboard.size.wide",
  tall: "dashboard.size.tall",
  large: "dashboard.size.large",
  largeTall: "dashboard.size.largeTall",
  full: "dashboard.size.full",
  largeExtraTall: "dashboard.size.largeExtraTall",
  fullTall: "dashboard.size.fullTall",
  fullExtraTall: "dashboard.size.fullExtraTall",
} as const satisfies Record<DashboardSizeName, AppTextKey>;

const CHANGE_LABELS = {
  up: "dashboard.stat.up",
  down: "dashboard.stat.down",
  flat: "dashboard.stat.flat",
} as const satisfies Record<DashboardChangeDirection, AppTextKey>;

const RING_RADIUS = 15;
const MIN_VALUE_CHARS = 3;

const GRID_ROW = 136;
const GRID_GAP = 8;
const CARD_CHROME = 60;
const LAYOUT_DURATION = 160;
const LAYOUT_EASING = "cubic-bezier(0.2, 0, 0, 1)";
const RESIZE_KEYS: Readonly<Record<string, GridSize>> = {
  ArrowRight: { cols: 1, rows: 0 },
  ArrowLeft: { cols: -1, rows: 0 },
  ArrowDown: { cols: 0, rows: 1 },
  ArrowUp: { cols: 0, rows: -1 },
};
const MOVE_KEYS: Readonly<Record<string, number>> = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 };
const EXAMPLE_REQUESTS = [
  "dashboard.empty.example.usage",
  "dashboard.empty.example.issues",
  "dashboard.empty.example.leads",
  "dashboard.empty.example.page",
] as const satisfies readonly AppTextKey[];

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function bodyHeight(rows: number): number {
  return rows * GRID_ROW + (rows - 1) * GRID_GAP - CARD_CHROME;
}

function cardPixels(size: GridSize, column: number, minCols: number): { width: number; height: number } {
  const cols = Math.max(size.cols, minCols);
  return {
    width: cols * column + (cols - 1) * GRID_GAP,
    height: size.rows * GRID_ROW + (size.rows - 1) * GRID_GAP,
  };
}

function movedIds(ids: readonly string[], id: string, target: string): string[] {
  const from = ids.indexOf(id);
  const to = ids.indexOf(target);
  if (from < 0 || to < 0 || from === to) return [...ids];
  const next = [...ids];
  next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}

function beforeCardId(ids: readonly string[], id: string): string | null {
  return ids[ids.indexOf(id) + 1] ?? null;
}

function startPointerDrag(event: PointerEvent, move: (event: PointerEvent) => void, end: () => void): boolean {
  const handle = event.currentTarget;
  if (!(handle instanceof HTMLElement) || event.button !== 0) return false;
  event.preventDefault();
  event.stopPropagation();
  handle.setPointerCapture(event.pointerId);
  const finish = () => {
    handle.removeEventListener("pointermove", move);
    handle.removeEventListener("pointerup", finish);
    handle.removeEventListener("pointercancel", finish);
    end();
  };
  handle.addEventListener("pointermove", move);
  handle.addEventListener("pointerup", finish);
  handle.addEventListener("pointercancel", finish);
  return true;
}

function cardUnder(event: PointerEvent): string | undefined {
  const element = document.elementFromPoint(event.clientX, event.clientY);
  return element?.closest<HTMLElement>("[data-dashboard-card]")?.dataset.dashboardCard;
}

function createDashboardGrid(props: DashboardViewProps) {
  const [dragOrder, setDragOrder] = createSignal<readonly string[] | null>(null);
  const [dragging, setDragging] = createSignal<string | null>(null);
  const [span, setSpan] = createSignal<({ id: string } & GridSize) | null>(null);
  const [live, setLive] = createSignal<LiveSize | null>(null);
  let grid: HTMLDivElement | undefined;
  let animating = 0;

  const cards = createMemo(() => {
    const order = dragOrder();
    let listed = props.cards;
    if (order) {
      const byId = new Map(listed.map((card) => [card.id, card]));
      listed = order.flatMap((id) => byId.get(id) ?? []);
    }
    const resized = span();
    return resized
      ? listed.map((card) => (card.id === resized.id ? { ...card, cols: resized.cols, rows: resized.rows } : card))
      : [...listed];
  });

  const slots = () => (grid ? [...grid.querySelectorAll<HTMLElement>("[data-dashboard-card]")] : []);

  const animateLayout = (change: () => void) => {
    if (!grid || reducedMotion()) {
      change();
      return;
    }
    const before = new Map(slots().map((slot) => [slot, slot.getBoundingClientRect()]));
    change();
    flush();
    const running: Promise<unknown>[] = [];
    for (const slot of slots()) {
      const previous = before.get(slot);
      if (!previous) continue;
      const next = slot.getBoundingClientRect();
      for (const animation of slot.getAnimations()) animation.cancel();
      const dx = previous.left - next.left;
      const dy = previous.top - next.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      const animation = slot.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], {
        duration: LAYOUT_DURATION,
        easing: LAYOUT_EASING,
      });
      running.push(animation.finished.catch(() => undefined));
    }
    if (running.length === 0) return;
    animating += 1;
    void Promise.all(running).then(() => {
      animating -= 1;
    });
  };

  const current = (id: string) => cards().find((card) => card.id === id);

  const fittedSize = (card: DashboardCard, cols: number, rows: number) =>
    dashboardNearestSize(card.body, clamp(cols, 1, DASHBOARD_LIMITS.columns), clamp(rows, 1, DASHBOARD_LIMITS.rows));

  const resize = (card: DashboardCard, cols: number, rows: number) => {
    const next = fittedSize(card, cols, rows);
    if (!next || (next.cols === card.cols && next.rows === card.rows)) return;
    animateLayout(() => props.onResize(card.id, next.cols, next.rows));
  };

  const move = (id: string, before: string | null) => {
    animateLayout(() => props.onMove(id, before));
  };

  const startMove = (event: PointerEvent, id: string) => {
    const started = startPointerDrag(
      event,
      (pointer) => {
        if (animating > 0) return;
        const target = cardUnder(pointer);
        if (!target || target === id) return;
        animateLayout(() => setDragOrder((order) => movedIds(order ?? cards().map((card) => card.id), id, target)));
      },
      () => {
        const order = dragOrder();
        setDragging(null);
        if (!order) return;
        const before = beforeCardId(order, id);
        const original = props.cards.map((card) => card.id);
        if (beforeCardId(original, id) !== before) props.onMove(id, before);
        setDragOrder(null);
      },
    );
    if (started) setDragging(id);
  };

  const startResize = (event: PointerEvent, card: DashboardCard) => {
    const handle = event.currentTarget;
    const slot = handle instanceof HTMLElement ? handle.closest<HTMLElement>("[data-dashboard-card]") : null;
    if (!slot || !grid) return;
    const startX = event.clientX;
    const startY = event.clientY;
    const startWidth = slot.offsetWidth;
    const startHeight = slot.offsetHeight;
    const column = (grid.clientWidth - GRID_GAP * (DASHBOARD_LIMITS.columns - 1)) / DASHBOARD_LIMITS.columns;
    const minCols = Number(getComputedStyle(slot).getPropertyValue("--dashboard-min-cols")) || 1;
    const minimum = cardPixels(fittedSize(card, 1, 1) ?? { cols: 1, rows: 1 }, column, minCols);
    const maximumHeight = cardPixels({ cols: 1, rows: DASHBOARD_LIMITS.rows }, column, minCols).height;
    const started = startPointerDrag(
      event,
      (pointer) => {
        if (!grid) return;
        const maximumWidth = grid.getBoundingClientRect().right - slot.getBoundingClientRect().left;
        const width = clamp(startWidth + pointer.clientX - startX, minimum.width, maximumWidth);
        const height = clamp(startHeight + pointer.clientY - startY, minimum.height, maximumHeight);
        setLive({ id: card.id, width, height, settling: false });
        const shown = current(card.id) ?? card;
        const span = Math.round((width + GRID_GAP) / (column + GRID_GAP));
        const cols = span === minCols ? Math.min(card.cols, minCols) : span;
        const next = fittedSize(card, cols, Math.round((height + GRID_GAP) / (GRID_ROW + GRID_GAP)));
        if (!next || (next.cols === shown.cols && next.rows === shown.rows)) return;
        animateLayout(() => setSpan({ id: card.id, ...next }));
      },
      () => {
        const shown = current(card.id) ?? card;
        const size = live();
        if (shown.cols !== card.cols || shown.rows !== card.rows) props.onResize(card.id, shown.cols, shown.rows);
        setSpan(null);
        const target = cardPixels(shown, column, minCols);
        const settled = !size || (Math.abs(size.width - target.width) < 1 && Math.abs(size.height - target.height) < 1);
        if (settled || reducedMotion()) {
          setLive(null);
          return;
        }
        setLive({ id: card.id, width: target.width, height: target.height, settling: true });
      },
    );
    if (started) setLive({ id: card.id, width: startWidth, height: startHeight, settling: false });
  };

  const settle = (id: string) => {
    const size = live();
    if (size?.id === id && size.settling) setLive(null);
  };

  const resizeKey = (event: KeyboardEvent, card: DashboardCard) => {
    const step = RESIZE_KEYS[event.key];
    if (!step) return;
    event.preventDefault();
    resize(card, card.cols + step.cols, card.rows + step.rows);
  };

  const moveKey = (event: KeyboardEvent, id: string) => {
    const step = MOVE_KEYS[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const ids = cards().map((card) => card.id);
    const from = ids.indexOf(id);
    const target = ids[clamp(from + step, 0, ids.length - 1)];
    if (!target || target === id) return;
    const order = movedIds(ids, id, target);
    move(id, beforeCardId(order, id));
    const handle = event.currentTarget;
    if (handle instanceof HTMLElement) requestAnimationFrame(() => handle.focus());
  };

  return {
    cards,
    dragging,
    live,
    attach: (element: HTMLDivElement) => {
      grid = element;
    },
    resize,
    remove: (id: string) => animateLayout(() => props.onRemove(id)),
    startMove,
    startResize,
    settle,
    resizeKey,
    moveKey,
  };
}

type DashboardGrid = ReturnType<typeof createDashboardGrid>;

function OpenWindowButton(props: { onOpen: (() => void) | undefined }) {
  const { t } = useText();
  return (
    <Show when={props.onOpen}>
      {(open) => (
        <IconButton
          variant="ghost"
          class="dashboard-window-button"
          label={t("dashboard.page.openWindow")}
          tooltip={t("dashboard.page.openWindow")}
          onClick={() => open()()}
        >
          <AppWindow aria-hidden="true" />
        </IconButton>
      )}
    </Show>
  );
}

function sizeName(card: DashboardCard): string {
  return DASHBOARD_SIZES.find((size) => size.cols === card.cols && size.rows === card.rows)?.name ?? "";
}

function CardMenu(props: {
  card: DashboardCard;
  title: string;
  agent: string | undefined;
  onSize: (cols: number, rows: number) => void;
  onAskUpdate: (() => void) | undefined;
  onRemove: () => void;
}) {
  const { t } = useText();
  const sizes = () => DASHBOARD_SIZES.filter((size) => dashboardSizeFits(props.card.body, size.cols, size.rows));
  const askUpdate = () => {
    const agent = props.agent;
    const ask = props.onAskUpdate;
    return agent && ask ? { agent, ask } : null;
  };
  return (
    <DropdownMenu.Root placement="bottom-end" gutter={4}>
      <DropdownMenu.Trigger
        class={buttonVariants({ variant: "ghost", size: "icon-xs", class: "dashboard-card-action" })}
        aria-label={t("dashboard.card.options", { title: props.title })}
      >
        <Ellipsis aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content aria-label={t("dashboard.card.options", { title: props.title })}>
          <DropdownMenu.RadioGroup value={sizeName(props.card)}>
            <For each={sizes()}>
              {(size) => (
                <DropdownMenu.RadioItem
                  closeOnSelect
                  value={size.name}
                  onSelect={() => props.onSize(size.cols, size.rows)}
                >
                  <span>{t(SIZE_LABELS[size.name])}</span>
                </DropdownMenu.RadioItem>
              )}
            </For>
          </DropdownMenu.RadioGroup>
          <DropdownMenu.Separator />
          <Show when={askUpdate()}>
            {(update) => (
              <DropdownMenu.Item onSelect={() => update().ask()}>
                <RefreshCw class="size-4" aria-hidden="true" />
                <span>{t("dashboard.card.askUpdate", { agent: update().agent })}</span>
              </DropdownMenu.Item>
            )}
          </Show>
          <DropdownMenu.Item onSelect={() => props.onRemove()}>
            <Trash2 class="size-4" aria-hidden="true" />
            <span>{t("dashboard.card.remove")}</span>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function valueChars(value: string): number {
  return Math.max(MIN_VALUE_CHARS, [...value].length);
}

function ChangeIcon(props: { direction: DashboardChangeDirection }) {
  return (
    <Switch fallback={<Minus aria-hidden="true" />}>
      <Match when={props.direction === "up"}>
        <ArrowUp aria-hidden="true" />
      </Match>
      <Match when={props.direction === "down"}>
        <ArrowDown aria-hidden="true" />
      </Match>
    </Switch>
  );
}

function StatChange(props: { change: DashboardStatChange }) {
  const { t } = useText();
  return (
    <span class="dashboard-change" data-tone={props.change.tone}>
      <ChangeIcon direction={props.change.direction} />
      <span class="sr-only">{`${t(CHANGE_LABELS[props.change.direction])} `}</span>
      {props.change.text}
    </span>
  );
}

type TrendSelection = {
  index: () => number | null;
  select: (index: number | null) => void;
};

function StatTrend(props: {
  values: readonly number[];
  stat: DashboardStatBody;
  title: string;
  selection: TrendSelection;
}) {
  const { t, format } = useText();
  const Sparkline = useSparklineView();
  if (!Sparkline) return null;
  const rows = createMemo(() => {
    const labels = props.stat.sparkline?.labels;
    return props.values.map((value, index) => ({ value, label: labels?.[index] ?? format.number(index + 1) }));
  });
  const select = props.selection.select;
  onCleanup(() => select(null));
  return (
    <div class="dashboard-trend openbot-chart-fit">
      <Sparkline
        data={rows()}
        title={`${props.title} · ${t("dashboard.stat.trend")}`}
        variant={props.stat.sparkline?.variant ?? "area"}
        color="var(--dashboard-line)"
        formatValue={(value) => dashboardTrendValue(value, props.stat.sparkline, format.number)}
        onHoverChange={select}
      />
    </div>
  );
}

function progressPercent(progress: DashboardStatProgress): number {
  return Math.round(dashboardProgressShare(progress) * 100);
}

function ProgressMeter(props: { progress: DashboardStatProgress; label: string }) {
  return (
    <meter
      class="sr-only"
      aria-label={props.label}
      min={0}
      max={props.progress.max}
      value={Math.min(props.progress.value, props.progress.max)}
    />
  );
}

function StatBar(props: { progress: DashboardStatProgress; label: string }) {
  return (
    <>
      <ProgressMeter progress={props.progress} label={props.label} />
      <div class="dashboard-bar" aria-hidden="true">
        <div class="dashboard-bar-fill" style={{ width: `${progressPercent(props.progress)}%` }} />
      </div>
    </>
  );
}

function StatRing(props: { progress: DashboardStatProgress; label: string }) {
  return (
    <>
      <ProgressMeter progress={props.progress} label={props.label} />
      <RingShape progress={props.progress} />
    </>
  );
}

function RingShape(props: { progress: DashboardStatProgress }) {
  return (
    <svg class="dashboard-ring" viewBox="0 0 36 36" aria-hidden="true">
      <circle class="dashboard-ring-track" cx="18" cy="18" r={RING_RADIUS} pathLength="100" />
      <circle
        class="dashboard-ring-fill"
        cx="18"
        cy="18"
        r={RING_RADIUS}
        pathLength="100"
        stroke-dasharray={`${progressPercent(props.progress)} 100`}
        transform="rotate(-90 18 18)"
      />
    </svg>
  );
}

function StatBody(props: { stat: DashboardStatBody; title: string; selection: TrendSelection }) {
  const { format } = useText();
  const reading = createMemo(() => dashboardTrendReading(props.stat, props.selection.index(), format.number));
  const ring = () => (props.stat.progress?.shape === "ring" ? props.stat.progress : undefined);
  const bar = () => (props.stat.progress?.shape === "bar" ? props.stat.progress : undefined);
  const form = () => {
    if (props.stat.trend) return "trend";
    if (ring()) return "ring";
    if (bar()) return "bar";
    return "plain";
  };
  return (
    <div
      class="dashboard-stat"
      data-form={form()}
      data-tone={props.stat.change?.tone}
      style={{ "--dashboard-value-chars": Math.max(valueChars(props.stat.value), valueChars(reading().value)) }}
    >
      <div class="dashboard-stat-layout">
        <div class="dashboard-stat-main">
          <Show when={ring()}>{(progress) => <StatRing progress={progress()} label={props.title} />}</Show>
          <div class="dashboard-stat-figure">
            <div class="dashboard-stat-value">{reading().value}</div>
            <Show when={props.stat.change || props.stat.caption}>
              <div class="dashboard-stat-line" data-historical={reading().historical ? "" : undefined}>
                <Show when={props.stat.change}>{(change) => <StatChange change={change()} />}</Show>
                <Show when={props.stat.caption}>
                  {(caption) => <span class="dashboard-stat-caption">{caption()}</span>}
                </Show>
              </div>
            </Show>
          </div>
        </div>
        <Show when={bar()}>{(progress) => <StatBar progress={progress()} label={props.title} />}</Show>
        <Show when={props.stat.trend}>
          {(values) => (
            <StatTrend values={values()} stat={props.stat} title={props.title} selection={props.selection} />
          )}
        </Show>
      </div>
    </div>
  );
}

function NumbersBody(props: { numbers: DashboardNumbersBody }) {
  const chars = () => Math.max(...props.numbers.items.map((item) => valueChars(item.value)));
  return (
    <div
      class="dashboard-numbers"
      data-count={props.numbers.items.length}
      style={{ "--dashboard-value-chars": chars(), "--dashboard-number-count": props.numbers.items.length }}
    >
      <dl class="dashboard-number-list">
        <For each={props.numbers.items}>
          {(item) => (
            <div class="dashboard-number">
              <dt class="dashboard-number-label">{item.label}</dt>
              <dd class="dashboard-number-value">{item.value}</dd>
            </div>
          )}
        </For>
      </dl>
    </div>
  );
}

function CardBody(props: {
  card: DashboardCard;
  selection: TrendSelection;
  chart: ChatChartSpec | null;
  showTable: boolean;
  height: number;
  onOpenLink: (url: string) => void;
}) {
  const body = () => props.card.body;
  const stat = () => {
    const value = body();
    return value.kind === "stat" ? value : null;
  };
  const numbers = () => {
    const value = body();
    return value.kind === "numbers" ? value : null;
  };
  const text = () => {
    const value = body();
    return value.kind === "text" ? value.text : null;
  };
  const plotAttribute = () => (body().kind === "text" ? undefined : "");
  return (
    <div class="dashboard-card-body" data-plot={plotAttribute()} data-kind={body().kind}>
      <Show when={body().kind === "chart"}>
        <DashboardChart
          inCard
          spec={props.chart}
          showTable={props.showTable}
          title={props.chart?.title ?? props.card.title}
          fit={{
            height: props.height,
            legend: props.card.rows > 1,
            narrow: props.card.cols === 1,
          }}
        />
      </Show>
      <Show when={stat()}>
        {(value) => <StatBody stat={value()} title={props.card.title} selection={props.selection} />}
      </Show>
      <Show when={numbers()}>{(value) => <NumbersBody numbers={value()} />}</Show>
      <Show when={text()}>
        {(value) => (
          <div class="dashboard-text message-markdown">
            <MarkdownMessageText
              imagesAsLinks
              linkFavicons={false}
              body={value()}
              agents={[]}
              onSelectAgent={() => undefined}
              onOpenLink={props.onOpenLink}
            />
          </div>
        )}
      </Show>
    </div>
  );
}

function CardDetails(props: {
  title: string;
  updatedAt: string;
  agent?: string | undefined;
  request?: string | undefined;
}) {
  const { t, format } = useText();
  const now = createClock();
  const source = () => {
    const updated = relativeTime(props.updatedAt, now(), format.locale);
    return [props.agent, updated ? t("dashboard.updated", { time: updated }) : undefined].filter(Boolean).join(" · ");
  };
  return (
    <>
      <strong>{props.title}</strong>
      <Show when={source()}>{(text) => <span>{text()}</span>}</Show>
      <Show when={props.request}>
        {(request) => <span class="dashboard-card-request">{t("dashboard.card.request", { request: request() })}</span>}
      </Show>
    </>
  );
}

function DashboardGridCard(props: {
  canChange: boolean;
  card: DashboardCard;
  grid: DashboardGrid;
  agentName: (agentId: string) => string | undefined;
  onRefresh: DashboardViewProps["onRefresh"];
  onAskUpdate: ((card: DashboardCard) => void) | undefined;
  onOpenLink: (url: string) => void;
}) {
  const { t, format } = useText();
  const agent = () => props.agentName(props.card.agentId);
  const chart = createMemo(() => dashboardCardChart(props.card));
  const [index, select] = createSignal<number | null>(null);
  const selection = { index, select };
  const trendLabel = () => {
    const body = props.card.body;
    return body.kind === "stat" ? dashboardTrendReading(body, index(), format.number).label : undefined;
  };
  const [showTable, setShowTable] = createSignal(false);
  const title = () => chart()?.title ?? props.card.title;
  const draggingAttribute = () => (props.grid.dragging() === props.card.id ? "" : undefined);
  const liveSize = () => {
    const size = props.grid.live();
    return size?.id === props.card.id ? size : null;
  };
  const resizingAttribute = () => (liveSize() ? "" : undefined);
  const settlingAttribute = () => (liveSize()?.settling ? "" : undefined);
  const cardStyle = () => {
    const size = liveSize();
    return size ? { width: `${size.width}px`, height: `${size.height}px` } : {};
  };
  const height = () => {
    const size = liveSize();
    return size && !size.settling ? size.height - CARD_CHROME : bodyHeight(props.card.rows);
  };
  const askUpdate = () => {
    const ask = props.onAskUpdate;
    if (!ask) return undefined;
    const card = props.card;
    return () => ask(card);
  };
  return (
    <div
      class="dashboard-slot"
      data-dashboard-card={props.card.id}
      data-kind={props.card.body.kind}
      data-resizing={resizingAttribute()}
      style={{ "--dashboard-cols": props.card.cols, "grid-row": `span ${props.card.rows}` }}
    >
      <article
        class="dashboard-card"
        data-dragging={draggingAttribute()}
        data-settling={settlingAttribute()}
        aria-label={title()}
        style={cardStyle()}
        onTransitionEnd={(event) => {
          if (event.target === event.currentTarget) props.grid.settle(props.card.id);
        }}
      >
        <header class="dashboard-card-header">
          <LabelTooltip
            class="dashboard-card-details"
            content={
              <CardDetails
                title={title()}
                updatedAt={props.card.updatedAt}
                agent={agent()}
                request={props.card.request}
              />
            }
          >
            <LabelTooltipTrigger as="span" class="dashboard-card-title" tabindex={0}>
              {title()}
            </LabelTooltipTrigger>
          </LabelTooltip>
          <Show when={trendLabel()}>
            {(label) => (
              <bdi class="dashboard-trend-label" title={label()}>
                {label()}
              </bdi>
            )}
          </Show>
          <div class="dashboard-card-tools">
            <Show when={chart()}>
              <DashboardChartToggle inCard showTable={showTable()} onToggle={() => setShowTable((shown) => !shown)} />
            </Show>
            <Show when={props.canChange}>
              <Button
                variant="ghost"
                size="icon-xs"
                class="dashboard-grip"
                aria-label={t("dashboard.card.move", { title: title() })}
                aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
                onPointerDown={(event) => props.grid.startMove(event, props.card.id)}
                onKeyDown={(event) => props.grid.moveKey(event, props.card.id)}
              >
                <GripVertical aria-hidden="true" />
              </Button>
              <CardMenu
                card={props.card}
                title={title()}
                agent={agent()}
                onSize={(cols, rows) => props.grid.resize(props.card, cols, rows)}
                onAskUpdate={askUpdate()}
                onRemove={() => props.grid.remove(props.card.id)}
              />
            </Show>
          </div>
          <Show
            when={props.canChange && props.onRefresh}
            fallback={
              <Show when={props.card.refresh}>
                {(refresh) => <RefreshMark failed={refresh().failure !== undefined} updatedAt={props.card.updatedAt} />}
              </Show>
            }
          >
            {(refresh) => <CardRefreshButton card={props.card} title={title()} onRefresh={refresh()} />}
          </Show>
        </header>
        <CardBody
          card={props.card}
          selection={selection}
          chart={chart()}
          showTable={showTable()}
          height={height()}
          onOpenLink={props.onOpenLink}
        />
        <Show when={props.canChange}>
          <Button
            variant="ghost"
            class="dashboard-resize"
            aria-label={t("dashboard.card.resize", { title: title() })}
            aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
            onPointerDown={(event) => props.grid.startResize(event, props.card)}
            onKeyDown={(event) => props.grid.resizeKey(event, props.card)}
          />
        </Show>
      </article>
    </div>
  );
}

function CardRefreshButton(props: {
  card: DashboardCard;
  title: string;
  onRefresh: (card: DashboardCard) => Promise<boolean>;
}) {
  const { t } = useText();
  const [state, setState] = createSignal<"idle" | "running" | "done" | "failed">("idle");
  let reset: number | undefined;
  let disposed = false;
  onCleanup(() => {
    disposed = true;
    window.clearTimeout(reset);
  });
  const automatic = () => props.card.refresh;
  const busy = () => state() === "running" || state() === "done";
  const failed = () => state() === "failed" || (state() === "idle" && automatic()?.failure !== undefined);
  const status = () => {
    if (state() === "running") return t("common.loading");
    if (state() === "done") return t("common.refreshed");
    if (state() === "failed") return t("common.refreshFailed");
    if (failed()) return t("dashboard.card.autoUpdateFailed");
    return t("common.refresh");
  };
  const refresh = async () => {
    if (busy()) return;
    window.clearTimeout(reset);
    setState("running");
    const ok = await props.onRefresh(props.card).catch(() => false);
    if (disposed) return;
    setState(ok ? "done" : "failed");
    reset = window.setTimeout(() => setState("idle"), 1800);
  };
  return (
    <LabelTooltip
      class="dashboard-card-details"
      content={<CardDetails title={status()} updatedAt={props.card.updatedAt} />}
    >
      <LabelTooltipTrigger
        as={Button}
        variant="ghost"
        size="icon-xs"
        class="dashboard-refresh-button"
        aria-label={`${t("common.refresh")} · ${props.title}`}
        aria-disabled={busy() ? "true" : undefined}
        aria-description={
          automatic() ? t(failed() ? "dashboard.card.autoUpdateFailed" : "dashboard.card.autoUpdate") : undefined
        }
        data-failed={failed() ? "true" : undefined}
        data-transient={!automatic() && state() === "idle" ? "" : undefined}
        loading={state() === "running"}
        onClick={() => void refresh()}
      >
        <Switch>
          <Match when={state() === "done"}>
            <Check aria-hidden="true" />
          </Match>
          <Match when={failed()}>
            <TriangleAlert aria-hidden="true" />
          </Match>
          <Match when={state() === "idle"}>
            <RefreshCw aria-hidden="true" />
          </Match>
        </Switch>
      </LabelTooltipTrigger>
    </LabelTooltip>
  );
}

function RefreshMark(props: Readonly<{ failed: boolean; updatedAt: string }>) {
  const { t } = useText();
  const label = () => t(props.failed ? "dashboard.card.autoUpdateFailed" : "dashboard.card.autoUpdate");
  const failedAttribute = () => (props.failed ? "true" : undefined);
  return (
    <LabelTooltip class="dashboard-card-details" content={<CardDetails title={label()} updatedAt={props.updatedAt} />}>
      <LabelTooltipTrigger
        as="span"
        class="dashboard-refresh-mark"
        role="img"
        tabindex={0}
        aria-label={label()}
        data-failed={failedAttribute()}
      >
        <Show when={props.failed} fallback={<RefreshCw aria-hidden="true" />}>
          <TriangleAlert aria-hidden="true" />
        </Show>
      </LabelTooltipTrigger>
    </LabelTooltip>
  );
}

function DashboardEmpty(props: { pagesEnabled: boolean }) {
  const { t } = useText();
  return (
    <div class="dashboard-empty">
      <span class="dashboard-empty-icon">
        <LayoutDashboard aria-hidden="true" />
      </span>
      <h2 class="dashboard-empty-title">{t("dashboard.empty.title")}</h2>
      <p class="dashboard-empty-text">{t("dashboard.page.empty")}</p>
      <p class="dashboard-empty-label">{t("dashboard.empty.examples")}</p>
      <ul class="dashboard-empty-examples">
        <For each={EXAMPLE_REQUESTS.filter((key) => props.pagesEnabled || key !== "dashboard.empty.example.page")}>
          {(key) => <li>{t(key)}</li>}
        </For>
      </ul>
    </div>
  );
}

function DashboardCards(props: DashboardViewProps & { grid: DashboardGrid }) {
  const empty = () => props.loaded && props.cards.length === 0;
  const fades = createScrollFades();
  onSettled(() => fades.stop);
  return (
    <div class={["dashboard-scroll", fades.classes()]} ref={fades.bind} onScroll={fades.measure}>
      <Show when={empty()}>
        <DashboardEmpty pagesEnabled={props.pagesEnabled !== false} />
      </Show>
      <div
        class="dashboard-grid"
        ref={(element) => {
          props.grid.attach(element);
          fades.watch(element);
        }}
      >
        <For each={props.grid.cards()} keyed={(card) => card.id}>
          {(card) => (
            <DashboardGridCard
              canChange={props.canChange?.(card().agentId) !== false}
              card={card()}
              grid={props.grid}
              agentName={props.agentName}
              onRefresh={props.onRefresh}
              onAskUpdate={props.onAskUpdate}
              onOpenLink={props.onOpenLink}
            />
          )}
        </For>
      </div>
    </div>
  );
}

function DashboardPageArea(
  props: DashboardViewProps & {
    page: DashboardPageView;
    draftFor: (id: string) => ReturnType<typeof createDashboardPageDraft>;
    actionsMount: HTMLElement | undefined;
  },
) {
  const readOnly = () => props.canChange?.(props.page.agentId) === false;
  const openChat = () => {
    const open = props.onOpenAgentChat;
    if (!open) return undefined;
    const agentId = props.page.agentId;
    return () => open(agentId);
  };
  const makeMain = () => {
    const make = props.onMakeMainPage;
    if (!make || readOnly()) return undefined;
    const pageId = props.page.id;
    return () => make(pageId);
  };
  const setIcon = () => {
    const set = props.onSetPageIcon;
    if (!set || readOnly()) return undefined;
    const pageId = props.page.id;
    return (icon: DashboardPageIcon | null) => set(pageId, icon);
  };
  const publishing = (): DashboardPagePublishing | undefined => {
    const publish = props.onPublishPage;
    const unpublish = props.onUnpublishPage;
    const copy = props.onCopyPageLink;
    if (!publish || !unpublish || !copy) return undefined;
    const pageId = props.page.id;
    const publicUrl = props.page.publicUrl;
    if (props.canPublishPages !== true && publicUrl === undefined) return undefined;
    return {
      canPublish: !readOnly() && props.canPublishPages === true,
      busy: props.publishingPageId === pageId,
      publicUrl,
      protected: props.page.protected === true,
      outdated: props.page.publicOutdated === true,
      onPublish: (password) => publish(pageId, password),
      onUnpublish: () => unpublish(pageId),
      onCopy: copy,
    };
  };
  return (
    <Show when={readOnly() ? "read" : "write"} keyed>
      {(mode) => (
        <DashboardPageDocument
          readOnly={mode === "read"}
          draftState={mode === "read" ? createDashboardPageDraft() : props.draftFor(props.page.id)}
          page={props.page}
          agentName={props.agentName(props.page.agentId)}
          onSend={(text) =>
            readOnly() ? Promise.reject() : (props.onSendPageRequest?.(props.page, text) ?? Promise.resolve())
          }
          onRemove={() => {
            if (!readOnly()) props.onRemovePage?.(props.page.id);
          }}
          main={props.page.id === props.mainPageId}
          onMakeMain={makeMain()}
          onSetIcon={setIcon()}
          onOpenChat={openChat()}
          onOpenLink={props.onOpenLink}
          publishing={publishing()}
          remoteContent={props.remoteContent}
          htmlSource={props.pageSource}
          actionsMount={props.actionsMount}
          modelPicker={props.modelPicker?.(props.page.agentId)}
        />
      )}
    </Show>
  );
}

export function DashboardView(props: DashboardViewProps) {
  const { t } = useText();
  const grid = createDashboardGrid(props);
  const pageClass = () => (props.class ? `dashboard-page ${props.class}` : "dashboard-page");
  const pages = () => props.pages ?? [];
  const drafts = new Map<string, ReturnType<typeof createDashboardPageDraft>>();
  function draftFor(id: string) {
    const existing = drafts.get(id);
    if (existing) return existing;
    const draft = createDashboardPageDraft();
    drafts.set(id, draft);
    return draft;
  }
  createEffect(
    () =>
      new Set(
        pages()
          .filter((page) => props.canChange?.(page.agentId) !== false)
          .map((page) => page.id),
      ),
    (ids) => {
      for (const [id, draft] of drafts) {
        if (ids.has(id)) continue;
        draft.dispose();
        drafts.delete(id);
      }
    },
  );
  onCleanup(() => {
    for (const draft of drafts.values()) draft.dispose();
  });
  const settled = () => props.loaded && props.pagesLoaded !== false;
  const hasCards = () => !props.loaded || props.cards.length > 0;
  const cardsTitle = createMemo(() => {
    const count = props.cards.length;
    return count > 0 ? t("dashboard.page.cards", { count }) : undefined;
  });
  const mainPageId = () => props.mainPageId ?? null;
  const activePage = () => activeDashboardPageId(pages(), hasCards(), props.selectedPageId ?? null, mainPageId());
  const [actionsMount, setActionsMount] = createSignal<HTMLElement>();
  const shownPage = () => {
    const page = props.page;
    return page && page.id === activePage() ? page : null;
  };
  return (
    <section class={pageClass()} aria-label={t("dashboard.page.title")}>
      <PageHeader title={t("dashboard.page.title")} frame="window" class="dashboard-header">
        <Show when={settled() && pages().length === 0 && cardsTitle()}>
          {(count) => <span class="dashboard-title-count">{count()}</span>}
        </Show>
        <Show when={settled() && pages().length > 0}>
          <DashboardTabs
            pages={pages()}
            mainPageId={mainPageId()}
            activeView={activePage() ?? DASHBOARD_CARDS_VIEW}
            cardsTitle={cardsTitle()}
            control={props.tabs}
            onSelect={(view) => props.onSelectPage?.(view)}
          />
        </Show>
        <div class="dashboard-header-actions" ref={setActionsMount} />
        <OpenWindowButton onOpen={props.onOpenWindow} />
      </PageHeader>
      <div class="dashboard-tab-panel">
        <Show when={props.onRetryPages}>
          {(retry) => (
            <div class="dashboard-empty" role="alert">
              <p class="dashboard-empty-text">{t("dashboard.error.load")}</p>
              <Button variant="outline" onClick={() => retry()()}>
                {t("common.retry")}
              </Button>
            </div>
          )}
        </Show>
        <Show when={props.onRetryPages && props.loaded && props.pagesLoaded === false && props.cards.length > 0}>
          <DashboardCards {...props} grid={grid} />
        </Show>
        <Show when={settled() && !props.onRetryPages}>
          <Show
            when={activePage() === null}
            fallback={
              <Show when={activePage()} keyed>
                {(id) => (
                  <Show when={shownPage()?.id === id && shownPage()}>
                    {(page) => (
                      <DashboardPageArea {...props} draftFor={draftFor} page={page()} actionsMount={actionsMount()} />
                    )}
                  </Show>
                )}
              </Show>
            }
          >
            <DashboardCards {...props} grid={grid} />
          </Show>
        </Show>
      </div>
    </section>
  );
}
