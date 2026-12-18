import { parseChatChart } from "@openbot/contracts/chat-chart";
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
  dashboardChartType,
  dashboardNearestSize,
  dashboardProgressShare,
  dashboardSizeFits,
  dashboardTrendPoints,
} from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import {
  AppWindow,
  ArrowDown,
  ArrowUp,
  Button,
  buttonVariants,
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
import { useChatChartView } from "@openbot/ui/features/conversation/chat-chart-view";
import { MarkdownMessageText } from "@openbot/ui/features/conversation/MarkdownMessageText";
import { PageHeader } from "@openbot/ui/features/window/PageHeader";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  For,
  flush,
  Match,
  onCleanup,
  onSettled,
  Show,
  Switch,
} from "solid-js";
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
  onAskUpdate?: ((card: DashboardCard) => void) | undefined;
  onOpenLink: (url: string) => void;
  onOpenSharedFile?: ((path: string) => void) | undefined;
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

const TREND_WIDTH = 100;
const TREND_HEIGHT = 40;
const TREND_INSET = 4;
const RING_RADIUS = 15;
const MIN_VALUE_CHARS = 3;

const GRID_ROW = 136;
const GRID_GAP = 8;
const CARD_CHROME = 60;
const LAYOUT_DURATION = 160;
const LAYOUT_EASING = "cubic-bezier(0.2, 0, 0, 1)";
const SCROLLED_CHARTS = new Set(["heatmap", "gantt"]);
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

function latestUpdate(cards: readonly DashboardCard[]): string | undefined {
  let latest: string | undefined;
  for (const card of cards) if (!latest || Date.parse(card.updatedAt) > Date.parse(latest)) latest = card.updatedAt;
  return latest;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function bodyHeight(rows: number): number {
  return rows * GRID_ROW + (rows - 1) * GRID_GAP - CARD_CHROME;
}

function cardPixels(size: GridSize, column: number): { width: number; height: number } {
  return {
    width: size.cols * column + (size.cols - 1) * GRID_GAP,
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
    const byId = new Map(props.cards.map((card) => [card.id, card]));
    const listed = order ? order.flatMap((id) => byId.get(id) ?? []) : props.cards;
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
    const minimum = cardPixels(fittedSize(card, 1, 1) ?? { cols: 1, rows: 1 }, column);
    const maximumHeight = cardPixels({ cols: 1, rows: DASHBOARD_LIMITS.rows }, column).height;
    const started = startPointerDrag(
      event,
      (pointer) => {
        if (!grid) return;
        const maximumWidth = grid.getBoundingClientRect().right - slot.getBoundingClientRect().left;
        const width = clamp(startWidth + pointer.clientX - startX, minimum.width, maximumWidth);
        const height = clamp(startHeight + pointer.clientY - startY, minimum.height, maximumHeight);
        setLive({ id: card.id, width, height, settling: false });
        const shown = current(card.id) ?? card;
        const next = fittedSize(
          card,
          Math.round((width + GRID_GAP) / (column + GRID_GAP)),
          Math.round((height + GRID_GAP) / (GRID_ROW + GRID_GAP)),
        );
        if (!next || (next.cols === shown.cols && next.rows === shown.rows)) return;
        animateLayout(() => setSpan({ id: card.id, ...next }));
      },
      () => {
        const shown = current(card.id) ?? card;
        const size = live();
        if (shown.cols !== card.cols || shown.rows !== card.rows) props.onResize(card.id, shown.cols, shown.rows);
        setSpan(null);
        const target = cardPixels(shown, column);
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
        aria-label={t("dashboard.card.options", { title: props.card.title })}
      >
        <Ellipsis aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content aria-label={t("dashboard.card.options", { title: props.card.title })}>
          <DropdownMenu.RadioGroup value={sizeName(props.card)}>
            <For each={sizes()}>
              {(size) => (
                <DropdownMenu.RadioItem value={size.name} onSelect={() => props.onSize(size.cols, size.rows)}>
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

function ChartBody(props: { card: DashboardCard; source: string; height: number }) {
  const { t } = useText();
  const view = useChatChartView();
  const spec = createMemo(() => parseChatChart(props.source));
  const scrolled = () => SCROLLED_CHARTS.has(dashboardChartType(props.card.body) ?? "");
  const chart = () => {
    const parsed = spec();
    return parsed && view ? { parsed, view } : null;
  };
  return (
    <Show when={chart()} fallback={<p class="dashboard-card-unavailable">{t("dashboard.card.chartUnavailable")}</p>}>
      {(ready) => {
        const Chart = ready().view;
        const drawn = (): JSX.Element => (
          <Chart
            spec={ready().parsed}
            title={props.card.title}
            fit={{ height: props.height, legend: props.card.rows > 1, narrow: props.card.cols === 1 }}
          />
        );
        return (
          <Show when={scrolled()} fallback={drawn()}>
            <section class="dashboard-card-scroll" tabindex="0" aria-label={props.card.title}>
              {drawn()}
            </section>
          </Show>
        );
      }}
    </Show>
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

function StatTrend(props: { values: readonly number[] }) {
  const { t } = useText();
  const fill = createUniqueId();
  const points = createMemo(() => dashboardTrendPoints(props.values, TREND_WIDTH, TREND_HEIGHT));
  const line = () =>
    points()
      .map((point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`)
      .join(" ");
  const last = () => points().at(-1);
  const frameHeight = TREND_HEIGHT + TREND_INSET * 2;
  return (
    <div class="dashboard-trend">
      <svg
        class="dashboard-trend-plot"
        viewBox={`0 ${-TREND_INSET} ${TREND_WIDTH} ${frameHeight}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={t("dashboard.stat.trend")}
      >
        <defs>
          <linearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
            <stop class="dashboard-trend-stop" offset="0" stop-opacity="0.2" />
            <stop class="dashboard-trend-stop" offset="1" stop-opacity="0" />
          </linearGradient>
        </defs>
        <polygon
          fill={`url(#${fill})`}
          points={`0,${TREND_HEIGHT + TREND_INSET} ${line()} ${TREND_WIDTH},${TREND_HEIGHT + TREND_INSET}`}
        />
        <polyline class="dashboard-trend-line" points={line()} vector-effect="non-scaling-stroke" />
      </svg>
      <Show when={last()}>
        {(point) => (
          <span
            class="dashboard-trend-dot"
            aria-hidden="true"
            style={{
              left: `${(point().x / TREND_WIDTH) * 100}%`,
              top: `${((point().y + TREND_INSET) / frameHeight) * 100}%`,
            }}
          />
        )}
      </Show>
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

function StatBody(props: { stat: DashboardStatBody; title: string }) {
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
      style={{ "--dashboard-value-chars": valueChars(props.stat.value) }}
    >
      <div class="dashboard-stat-layout">
        <div class="dashboard-stat-main">
          <Show when={ring()}>{(progress) => <StatRing progress={progress()} label={props.title} />}</Show>
          <div class="dashboard-stat-figure">
            <div class="dashboard-stat-value">{props.stat.value}</div>
            <Show when={props.stat.change || props.stat.caption}>
              <div class="dashboard-stat-line">
                <Show when={props.stat.change}>{(change) => <StatChange change={change()} />}</Show>
                <Show when={props.stat.caption}>
                  {(caption) => <span class="dashboard-stat-caption">{caption()}</span>}
                </Show>
              </div>
            </Show>
          </div>
        </div>
        <Show when={bar()}>{(progress) => <StatBar progress={progress()} label={props.title} />}</Show>
        <Show when={props.stat.trend}>{(values) => <StatTrend values={values()} />}</Show>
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
  height: number;
  onOpenLink: (url: string) => void;
  onOpenSharedFile: ((path: string) => void) | undefined;
}) {
  const body = () => props.card.body;
  const chartSource = () => {
    const value = body();
    return value.kind === "chart" ? value.source : null;
  };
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
      <Show when={chartSource()}>
        {(source) => <ChartBody card={props.card} source={source()} height={props.height} />}
      </Show>
      <Show when={stat()}>{(value) => <StatBody stat={value()} title={props.card.title} />}</Show>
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
              onOpenSharedFile={props.onOpenSharedFile}
            />
          </div>
        )}
      </Show>
    </div>
  );
}

function CardMeta(props: { agent: string | undefined; updated: string | undefined; request: string | undefined }) {
  const { t } = useText();
  const text = () => {
    const updated = props.updated;
    return [props.agent, updated ? t("dashboard.updated", { time: updated }) : undefined].filter(Boolean).join(" · ");
  };
  return (
    <Show when={text()}>
      <Show when={props.request} fallback={<span class="dashboard-card-source">{text()}</span>}>
        {(request) => (
          <LabelTooltip content={t("dashboard.card.request", { request: request() })}>
            <LabelTooltipTrigger as="span" class="dashboard-card-source" tabindex={0}>
              {text()}
            </LabelTooltipTrigger>
          </LabelTooltip>
        )}
      </Show>
    </Show>
  );
}

function DashboardGridCard(props: {
  canChange: boolean;
  card: DashboardCard;
  grid: DashboardGrid;
  now: () => number;
  agentName: (agentId: string) => string | undefined;
  onAskUpdate: ((card: DashboardCard) => void) | undefined;
  onOpenLink: (url: string) => void;
  onOpenSharedFile: ((path: string) => void) | undefined;
}) {
  const { t, format } = useText();
  const agent = () => props.agentName(props.card.agentId);
  const updated = () => relativeTime(props.card.updatedAt, props.now(), format.locale);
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
      data-resizing={resizingAttribute()}
      style={{ "grid-column": `span ${props.card.cols}`, "grid-row": `span ${props.card.rows}` }}
    >
      <article
        class="dashboard-card"
        data-dragging={draggingAttribute()}
        data-settling={settlingAttribute()}
        aria-label={props.card.title}
        style={cardStyle()}
        onTransitionEnd={(event) => {
          if (event.target === event.currentTarget) props.grid.settle(props.card.id);
        }}
      >
        <header class="dashboard-card-header">
          <div class="dashboard-card-titles">
            <span class="dashboard-card-title">{props.card.title}</span>
            <CardMeta agent={agent()} updated={updated()} request={props.card.request} />
          </div>
          <Show when={props.card.refresh}>{(refresh) => <RefreshMark failed={refresh().failure !== undefined} />}</Show>
          <Show when={props.canChange}>
            <Button
              variant="ghost"
              size="icon-xs"
              class="dashboard-grip"
              aria-label={t("dashboard.card.move", { title: props.card.title })}
              aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
              onPointerDown={(event) => props.grid.startMove(event, props.card.id)}
              onKeyDown={(event) => props.grid.moveKey(event, props.card.id)}
            >
              <GripVertical aria-hidden="true" />
            </Button>
            <CardMenu
              card={props.card}
              agent={agent()}
              onSize={(cols, rows) => props.grid.resize(props.card, cols, rows)}
              onAskUpdate={askUpdate()}
              onRemove={() => props.grid.remove(props.card.id)}
            />
          </Show>
        </header>
        <CardBody
          card={props.card}
          height={height()}
          onOpenLink={props.onOpenLink}
          onOpenSharedFile={props.onOpenSharedFile}
        />
        <Show when={props.canChange}>
          <Button
            variant="ghost"
            class="dashboard-resize"
            aria-label={t("dashboard.card.resize", { title: props.card.title })}
            aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
            onPointerDown={(event) => props.grid.startResize(event, props.card)}
            onKeyDown={(event) => props.grid.resizeKey(event, props.card)}
          />
        </Show>
      </article>
    </div>
  );
}

function RefreshMark(props: Readonly<{ failed: boolean }>) {
  const { t } = useText();
  const label = () => t(props.failed ? "dashboard.card.autoUpdateFailed" : "dashboard.card.autoUpdate");
  const failedAttribute = () => (props.failed ? "true" : undefined);
  return (
    <LabelTooltip content={label()}>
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

function DashboardSummary(props: {
  cards: readonly DashboardCard[];
  now: () => number;
  agentName: (agentId: string) => string | undefined;
}) {
  const { t, format } = useText();
  const text = () => {
    const agents = [...new Set(props.cards.flatMap((card) => props.agentName(card.agentId) ?? []))];
    const latest = latestUpdate(props.cards);
    const updated = latest ? relativeTime(latest, props.now(), format.locale) : undefined;
    return [
      t("dashboard.page.cards", { count: props.cards.length }),
      agents.length > 0 ? format.list(agents) : undefined,
      updated ? t("dashboard.updated", { time: updated }) : undefined,
    ]
      .filter(Boolean)
      .join(" · ");
  };
  return <p class="dashboard-summary">{text()}</p>;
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

function DashboardCards(props: DashboardViewProps & { grid: DashboardGrid; now: () => number }) {
  const empty = () => props.loaded && props.cards.length === 0;
  const fades = createScrollFades();
  onSettled(() => fades.stop);
  return (
    <div class={["dashboard-scroll", fades.classes()]} ref={fades.bind} onScroll={fades.measure}>
      <Show when={empty()}>
        <DashboardEmpty pagesEnabled={props.pagesEnabled !== false} />
      </Show>
      <Show when={props.cards.length > 0}>
        <DashboardSummary cards={props.cards} now={props.now} agentName={props.agentName} />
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
              now={props.now}
              agentName={props.agentName}
              onAskUpdate={props.onAskUpdate}
              onOpenLink={props.onOpenLink}
              onOpenSharedFile={props.onOpenSharedFile}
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
          onOpenSharedFile={props.onOpenSharedFile}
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
  const now = createClock();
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
  const showCards = () => hasCards() || pages().length === 0;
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
        <Show when={settled() && pages().length > 0}>
          <DashboardTabs
            pages={pages()}
            mainPageId={mainPageId()}
            activeView={activePage() ?? DASHBOARD_CARDS_VIEW}
            showCards={showCards()}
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
          <DashboardCards {...props} grid={grid} now={now} />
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
            <DashboardCards {...props} grid={grid} now={now} />
          </Show>
        </Show>
      </div>
    </section>
  );
}
