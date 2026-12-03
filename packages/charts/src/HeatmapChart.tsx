import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { quantileSorted } from "d3-array";
import { createMemo, createSignal, For, Show } from "solid-js";
import { formatValue as defaultFormatValue, numericCell } from "./chart-format";
import { createChartHover } from "./chart-hover";
import { createIntro, createSpring } from "./chart-motion";
import { ariaFlag, ChartDataTable, ChartTooltip, sidePlacement, type TooltipState } from "./chart-parts";
import { estimateLabelWidth } from "./chart-scales";
import { createElementSize } from "./chart-size";
import type { ChartCell, ChartRow, ChartValueFormat, ChartX } from "./chart-types";
import { SWEEP_EASE, seededUnit } from "./matrix-motion";
import "./matrix-charts.css";

const MARGIN_TOP = 28;
const MARGIN_RIGHT = 16;
const MARGIN_BOTTOM = 4;
const WEEKDAY_ROOM = 40;
const LABEL_GAP = 8;
const MONTH_SPACING = 8;
const GAP = 2;
const CELL_RADIUS = 2;
const MAX_STEP = 40;
const DAYS = 7;
const DAY_MS = 86_400_000;
const LEVELS = [0, 1, 2, 3, 4];
const WEEK_ROWS = [0, 1, 2, 3, 4, 5, 6];
const TOP_LEVEL = 4;
const SWEEP_MS = 1100;
const ROW_STAGGER = 12;
const ENTER_MS = 450;
const SKELETON_COLUMNS = 53;
const SKELETON_PEAK = 0.85;
const SKELETON_FLOOR = 0.35;
const SKELETON_CYCLE = 1600;
const QUARTILES = [0.25, 0.5, 0.75];
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})/;
const SUNDAY = new Date(2026, 0, 4);

const monthName = new Intl.DateTimeFormat(undefined, { month: "short" });
const weekdayName = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const longDate = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric",
});

export type HeatmapLegend = "swatches" | "gradient" | "none";

export type HeatmapWeekdays = "alternate" | "all" | "none";

export type HeatmapChartProps = Readonly<{
  data: readonly ChartRow[];
  x: string;
  value: string;
  valueLabel: string;
  xLabel?: string;
  title: string;
  start?: ChartX;
  end?: ChartX;
  weekStart?: number;
  thresholds?: readonly number[];
  color?: string;
  legend?: HeatmapLegend;
  weekdays?: HeatmapWeekdays;
  animate?: boolean;
  loading?: boolean;
  formatValue?: ChartValueFormat;
}>;

type HeatmapDay = Readonly<{
  index: number;
  date: Date;
  value: number;
  level: number;
  column: number;
  row: number;
}>;

type HeatmapModel = Readonly<{ days: readonly HeatmapDay[]; columns: number; weekStart: number }>;

type HeatmapCell = Readonly<{ day: HeatmapDay; x: number; y: number; delay: number }>;

type ShimmerCell = Readonly<{ x: number; y: number; style: JSX.CSSProperties }>;

type Placed = Readonly<{ text: string; style: JSX.CSSProperties }>;

export function HeatmapChart(props: HeatmapChartProps) {
  const { t } = useText();
  const [size, measure] = createElementSize();
  const [legendLevel, setLegendLevel] = createSignal<number | null>(null);
  const formatValue = (value: number) => (props.formatValue ?? defaultFormatValue)(value);
  const weekdayMode = () => props.weekdays ?? "alternate";
  const legendMode = () => props.legend ?? "swatches";

  const model = createMemo((): HeatmapModel => buildModel(props));

  const layout = createMemo(() => {
    const width = size().width;
    const columns = model().columns > 0 ? model().columns : SKELETON_COLUMNS;
    const names = WEEK_ROWS.map((row) => weekdayLabel(model().weekStart, row));
    const left =
      weekdayMode() === "none" ? 0 : Math.max(WEEKDAY_ROOM, Math.ceil(estimateLabelWidth(names)) + LABEL_GAP * 2);
    const available = Math.max(0, width - left - MARGIN_RIGHT);
    const step = Math.min(MAX_STEP, available / columns);
    return {
      width,
      left,
      step,
      cell: Math.max(1, step - GAP),
      columns,
      height: Math.max(MARGIN_TOP, MARGIN_TOP + step * DAYS - GAP + MARGIN_BOTTOM),
    };
  });

  const cells = createMemo((): HeatmapCell[] => {
    const frame = layout();
    const last = Math.max(1, model().columns - 1);
    return model().days.map((day) => ({
      day,
      x: frame.left + day.column * frame.step,
      y: MARGIN_TOP + day.row * frame.step,
      delay: SWEEP_EASE(day.column / last) * SWEEP_MS + day.row * ROW_STAGGER,
    }));
  });

  const shimmer = createMemo((): ShimmerCell[] => {
    const frame = layout();
    return Array.from({ length: frame.columns * DAYS }, (_, index) => {
      const column = Math.floor(index / DAYS);
      const row = index % DAYS;
      const peak = SKELETON_FLOOR + Math.abs(seededUnit(7, index, 0)) * (SKELETON_PEAK - SKELETON_FLOOR);
      return {
        x: frame.left + column * frame.step,
        y: MARGIN_TOP + row * frame.step,
        style: {
          "--chart-heatmap-peak": String(peak),
          "animation-delay": `${Math.round(Math.abs(seededUnit(11, index, 1)) * SKELETON_CYCLE)}ms`,
        },
      };
    });
  });

  const months = createMemo((): Placed[] => {
    const frame = layout();
    const anchors: { text: string; x: number }[] = [];
    let previous = -1;
    for (const day of model().days) {
      const month = day.date.getFullYear() * 12 + day.date.getMonth();
      if (month === previous || (previous !== -1 && day.date.getDate() !== 1)) continue;
      previous = month;
      anchors.push({ text: monthName.format(day.date), x: frame.left + day.column * frame.step });
    }
    const kept: { text: string; x: number }[] = [];
    for (const anchor of anchors.reverse()) {
      const next = kept[0];
      if (next && next.x - anchor.x < estimateLabelWidth([anchor.text]) + MONTH_SPACING) continue;
      kept.unshift(anchor);
    }
    return kept.map((anchor) => ({ text: anchor.text, style: { left: `${anchor.x}px`, top: "0px" } }));
  });

  const weekdays = createMemo((): Placed[] => {
    const frame = layout();
    const mode = weekdayMode();
    if (mode === "none") return [];
    return WEEK_ROWS.filter((row) => mode === "all" || row % 2 === 1).map((row) => ({
      text: weekdayLabel(model().weekStart, row),
      style: {
        left: `${frame.left - LABEL_GAP}px`,
        top: `${MARGIN_TOP + row * frame.step + frame.cell / 2}px`,
      },
    }));
  });

  const cellIndex = createMemo(() => new Map(model().days.map((day) => [`${day.column}:${day.row}`, day.index])));
  const hover = createChartHover(() => ({ start: 0, end: model().days.length - 1 }));
  const active = createMemo(() => {
    const index = hover.hover.index;
    return index === null ? undefined : model().days[index];
  });
  const shown = createMemo<HeatmapDay | undefined>((previous) => active() ?? previous);
  const isActive = () => active() !== undefined;
  const anchor = createMemo(() => {
    const day = shown();
    const frame = layout();
    if (!day) return { x: 0, y: 0 };
    return {
      x: frame.left + day.column * frame.step + frame.cell / 2,
      y: MARGIN_TOP + day.row * frame.step + frame.cell / 2,
    };
  });
  const tooltipX = createSpring(() => anchor().x, isActive);
  const tooltipY = createSpring(() => anchor().y, isActive);

  const tooltip = createMemo((): TooltipState => {
    const day = shown();
    return {
      visible: isActive(),
      x: tooltipX(),
      y: tooltipY(),
      width: layout().width,
      placement: sidePlacement(anchor().x, layout().width),
      title: day ? longDate.format(day.date) : "",
      rows: day
        ? [
            {
              key: props.value,
              label: props.valueLabel,
              color: `var(--chart-heatmap-${day.level})`,
              value: formatValue(day.value),
            },
          ]
        : [],
    };
  });

  const isCellDimmed = (day: HeatmapDay) => {
    const current = active();
    if (current) return current.index !== day.index;
    const level = legendLevel();
    return level !== null && level !== day.level;
  };
  const isStepDimmed = (level: number) => {
    const current = active();
    if (current) return current.level !== level;
    const focused = legendLevel();
    return focused !== null && focused !== level;
  };

  const intro = createIntro(
    () => layout().step > 0 && props.loading !== true,
    SWEEP_MS + ROW_STAGGER * DAYS + ENTER_MS,
  );
  const enters = () => props.animate !== false && intro();
  const rootStyle = (): JSX.CSSProperties =>
    props.color === undefined ? {} : { "--chart-heatmap-color": props.color };
  const tableSeries = () => [{ key: props.value, label: props.valueLabel }];
  const formatDay = (value: ChartX) => {
    const date = toDay(value);
    return date ? longDate.format(date) : String(value);
  };

  return (
    <figure
      class="openbot-chart openbot-chart-heatmap"
      style={rootStyle()}
      aria-busy={ariaFlag(props.loading === true)}
    >
      <div
        ref={measure}
        class="openbot-chart-plot"
        style={{ height: `${layout().height}px` }}
        role="img"
        aria-label={props.title}
        tabindex="0"
        onPointerMove={(event) => {
          const bounds = event.currentTarget.getBoundingClientRect();
          const frame = layout();
          if (frame.step <= 0) return;
          const column = Math.floor((event.clientX - bounds.left - frame.left) / frame.step);
          const row = Math.floor((event.clientY - bounds.top - MARGIN_TOP) / frame.step);
          hover.select(cellIndex().get(`${column}:${row}`) ?? null, null);
        }}
        onPointerLeave={() => hover.clear()}
        onBlur={() => hover.clear()}
        onKeyDown={(event) => hover.onKeyDown(event)}
      >
        <Show when={layout().step > 0}>
          <svg class="openbot-chart-svg" width={layout().width} height={layout().height} aria-hidden="true">
            <Show
              when={props.loading !== true}
              fallback={
                <For each={shimmer()} keyed={false}>
                  {(cell) => (
                    <rect
                      class="openbot-chart-heatmap-shimmer"
                      x={cell().x}
                      y={cell().y}
                      width={layout().cell}
                      height={layout().cell}
                      rx={CELL_RADIUS}
                      style={cell().style}
                    />
                  )}
                </For>
              }
            >
              <For each={cells()} keyed={false}>
                {(cell) => (
                  <rect
                    class={[
                      "openbot-chart-heatmap-cell",
                      { "openbot-chart-heatmap-enter": enters(), "is-dimmed": isCellDimmed(cell().day) },
                    ]}
                    x={cell().x}
                    y={cell().y}
                    width={layout().cell}
                    height={layout().cell}
                    rx={CELL_RADIUS}
                    style={{
                      fill: `var(--chart-heatmap-${cell().day.level})`,
                      "animation-delay": `${Math.round(cell().delay)}ms`,
                    }}
                  />
                )}
              </For>
            </Show>
          </svg>
          <div class="openbot-chart-labels" aria-hidden="true">
            <Show when={props.loading !== true}>
              <For each={months()} keyed={false}>
                {(label) => (
                  <span class="openbot-chart-heatmap-month" style={label().style}>
                    {label().text}
                  </span>
                )}
              </For>
            </Show>
            <For each={weekdays()} keyed={false}>
              {(label) => (
                <span class="openbot-chart-heatmap-weekday" style={label().style}>
                  {label().text}
                </span>
              )}
            </For>
          </div>
          <ChartTooltip state={tooltip()} />
        </Show>
      </div>
      <Show when={legendMode() !== "none" && props.loading !== true}>
        <div class="openbot-chart-heatmap-footer" aria-hidden="true">
          <span>{t("chart.heatmap.less")}</span>
          <div class={["openbot-chart-heatmap-scale", { "is-gradient": legendMode() === "gradient" }]}>
            <For each={LEVELS}>
              {(level) => (
                <span
                  class={["openbot-chart-heatmap-step", { "is-dimmed": isStepDimmed(level) }]}
                  style={{
                    "--chart-heatmap-step": `var(--chart-heatmap-${level})`,
                    "--chart-heatmap-offset": `${(level / TOP_LEVEL) * 100}%`,
                  }}
                  onPointerEnter={() => setLegendLevel(level)}
                  onPointerLeave={() => setLegendLevel(null)}
                />
              )}
            </For>
          </div>
          <span>{t("chart.heatmap.more")}</span>
        </div>
      </Show>
      <ChartDataTable
        data={props.data}
        x={props.x}
        xLabel={props.xLabel}
        series={tableSeries()}
        title={props.title}
        formatValue={props.formatValue}
        formatX={formatDay}
      />
    </figure>
  );
}

function buildModel(props: HeatmapChartProps): HeatmapModel {
  const weekStart = normalizeWeekStart(props.weekStart);
  const totals = new Map<number, number>();
  let first: Date | null = null;
  let last: Date | null = null;
  for (const row of props.data) {
    const date = toDay(row[props.x]);
    if (!date) continue;
    const time = date.getTime();
    totals.set(time, (totals.get(time) ?? 0) + (numericCell(row[props.value]) ?? 0));
    if (!first || time < first.getTime()) first = date;
    if (!last || time > last.getTime()) last = date;
  }
  const start = toDay(props.start) ?? first;
  const end = toDay(props.end) ?? last;
  if (!start || !end || end.getTime() < start.getTime()) return { days: [], columns: 0, weekStart };
  const lead = (start.getDay() - weekStart + DAYS) % DAYS;
  const span = Math.round((end.getTime() - start.getTime()) / DAY_MS);
  const positive = [...totals.values()].filter((value) => value > 0).sort((left, right) => left - right);
  const bounds = props.thresholds ?? QUARTILES.map((share) => quantileSorted(positive, share) ?? 0);
  const days = Array.from({ length: span + 1 }, (_, index): HeatmapDay => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
    const value = totals.get(date.getTime()) ?? 0;
    const offset = lead + index;
    return {
      index,
      date,
      value,
      level: levelOf(value, bounds),
      column: Math.floor(offset / DAYS),
      row: offset % DAYS,
    };
  });
  return { days, columns: Math.floor((lead + span) / DAYS) + 1, weekStart };
}

function levelOf(value: number, bounds: readonly number[]): number {
  if (value <= 0) return 0;
  const above = bounds.slice(0, TOP_LEVEL - 1).filter((bound) => value > bound).length;
  return Math.min(TOP_LEVEL, 1 + above);
}

function normalizeWeekStart(value: number | undefined): number {
  const day = Math.trunc(value ?? 0);
  return ((day % DAYS) + DAYS) % DAYS;
}

function weekdayLabel(weekStart: number, row: number): string {
  return weekdayName.format(
    new Date(SUNDAY.getFullYear(), SUNDAY.getMonth(), SUNDAY.getDate() + ((weekStart + row) % DAYS)),
  );
}

function toDay(cell: ChartCell): Date | null {
  if (cell === null || cell === undefined) return null;
  if (typeof cell === "string") {
    const match = ISO_DAY.exec(cell);
    if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const date = cell instanceof Date ? cell : new Date(cell);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}
