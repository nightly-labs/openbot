import type { JSX } from "@solidjs/web";
import { extent } from "d3-array";
import { scaleSqrt } from "d3-scale";
import { createMemo, For, Show } from "solid-js";
import { axisValueFormat, formatValue as defaultFormatValue, numericCell } from "./chart-format";
import { createChartHover } from "./chart-hover";
import { createIntro, createSpring } from "./chart-motion";
import {
  ariaFlag,
  ChartDataTable,
  ChartHeader,
  ChartTooltip,
  plotStyle,
  showLegend,
  sidePlacement,
  type TooltipRow,
  type TooltipState,
} from "./chart-parts";
import { buildValueAxis, estimateLabelWidth } from "./chart-scales";
import { createSeriesState } from "./chart-series";
import { createElementSize } from "./chart-size";
import type { ChartRow, ChartSeries, ChartValueFormat } from "./chart-types";
import { seededUnit } from "./matrix-motion";
import "./matrix-charts.css";

const MARGIN_TOP = 12;
const MARGIN_RIGHT = 16;
const MARGIN_BOTTOM = 32;
const BARE_MARGIN = 8;
const LABEL_GAP = 12;
const X_LABEL_OFFSET = 10;
const AXIS_TITLE_ROOM = 20;
const POINT_RADIUS = 5;
const SIZE_RANGE: readonly [number, number] = [4, 14];
const RANGE_PADDING = 10;
const ACTIVE_SCALE = 1.35;
const DEFAULT_JITTER = 0.35;
const ENTER_SWEEP_MS = 1100;
const ENTER_MS = 500;
const SKELETON_POINTS = 28;
const SKELETON_SEED = 3;

export type ScatterInactive = "opacity" | "blur";

export type ScatterChartProps = Readonly<{
  data: readonly ChartRow[];
  x: string;
  y: string;
  series: readonly ChartSeries[];
  title: string;
  group?: string;
  size?: string;
  label?: string;
  labelTitle?: string;
  xLabel?: string;
  yLabel?: string;
  sizeLabel?: string;
  height?: number;
  aspectRatio?: string;
  legend?: boolean;
  animate?: boolean;
  loading?: boolean;
  valueAxis?: boolean;
  jitter?: boolean | number;
  inactive?: ScatterInactive;
  formatX?: ChartValueFormat;
  formatValue?: ChartValueFormat;
  formatSize?: ChartValueFormat;
}>;

type ScatterPoint = Readonly<{
  key: string;
  row: ChartRow;
  rowIndex: number;
  x: number;
  y: number;
  size: number | null;
}>;

type PlacedPoint = Readonly<{
  point: ScatterPoint;
  cx: number;
  cy: number;
  r: number;
  color: string;
  delay: number;
}>;

type Line = Readonly<{ x1: number; x2: number; y1: number; y2: number }>;

type Label = Readonly<{ text: string; style: JSX.CSSProperties }>;

type SkeletonDot = Readonly<{ cx: string; cy: string; r: number }>;

const SKELETON_DOTS: readonly SkeletonDot[] = Array.from({ length: SKELETON_POINTS }, (_, index) => {
  const across = (index + 0.5) / SKELETON_POINTS;
  const lift = 0.2 + across * 0.55 + seededUnit(SKELETON_SEED, index, 0) * 0.18;
  return {
    cx: `${(6 + across * 88).toFixed(2)}%`,
    cy: `${(88 - lift * 80).toFixed(2)}%`,
    r: 3 + Math.abs(seededUnit(SKELETON_SEED, index, 1)) * 4,
  };
});

export function ScatterChart(props: ScatterChartProps) {
  const [size, measure] = createElementSize();
  const series = createSeriesState(() => props.series);
  const showValueAxis = () => props.valueAxis !== false;
  const formatY = (value: number) => (props.formatValue ?? defaultFormatValue)(value);
  const formatX = (value: number) => (props.formatX ?? defaultFormatValue)(value);
  const formatSize = (value: number) => (props.formatSize ?? defaultFormatValue)(value);
  const jitter = () => (props.jitter === true ? DEFAULT_JITTER : typeof props.jitter === "number" ? props.jitter : 0);

  const allPoints = createMemo((): ScatterPoint[] => {
    const fallback = props.series[0]?.key ?? "";
    return props.data.flatMap((row, rowIndex) => {
      const x = numericCell(row[props.x]);
      const y = numericCell(row[props.y]);
      if (x === null || y === null) return [];
      const key = props.group === undefined ? fallback : String(row[props.group] ?? "");
      return [{ key, row, rowIndex, x, y, size: props.size === undefined ? null : numericCell(row[props.size]) }];
    });
  });

  const points = createMemo(() => {
    const shown = new Set(series.visible().map((entry) => entry.key));
    return allPoints()
      .filter((point) => shown.has(point.key))
      .sort((left, right) => left.x - right.x || left.y - right.y);
  });

  const colorOf = createMemo(() => new Map(series.all().map((entry) => [entry.key, entry.color])));
  const labelOf = createMemo(() => new Map(series.all().map((entry) => [entry.key, entry.label])));

  const radius = createMemo(() => {
    const sizes = allPoints().flatMap((point) => (point.size === null ? [] : [point.size]));
    const [low = 0, high = 0] = extent(sizes);
    if (sizes.length === 0) return { of: () => POINT_RADIUS, max: POINT_RADIUS };
    const scale = scaleSqrt()
      .domain(low === high ? [0, high || 1] : [low, high])
      .range(SIZE_RANGE);
    return {
      of: (value: number | null) => (value === null ? POINT_RADIUS : scale(value)),
      max: SIZE_RANGE[1],
    };
  });

  const layout = createMemo(() => {
    const { width, height } = size();
    const ys = points().map((point) => point.y);
    const xs = points().map((point) => point.x);
    const top = MARGIN_TOP + (props.yLabel === undefined ? 0 : AXIS_TITLE_ROOM);
    const bottom = Math.max(top, height - MARGIN_BOTTOM - (props.xLabel === undefined ? 0 : AXIS_TITLE_ROOM));
    const probe = buildValueAxis(ys, [bottom, top], true).ticks;
    const left = showValueAxis()
      ? Math.ceil(estimateLabelWidth(probe.map(axisValueFormat(probe)))) + LABEL_GAP
      : BARE_MARGIN;
    const right = Math.max(left, width - MARGIN_RIGHT);
    const inner = right - left;
    const stepRatio = jitter() > 0 ? distinctStepRatio(xs) : 0;
    const base = radius().max + RANGE_PADDING;
    const padding = Math.min(
      inner / 2,
      stepRatio > 0 ? (base + (jitter() / 2) * inner * stepRatio) / (1 + jitter() * stepRatio) : base,
    );
    const xAxis = buildValueAxis(xs, [left + padding, right - padding], false);
    const yAxis = buildValueAxis(ys, [bottom, top], true);
    const wholeTicks = xAxis.ticks.filter((tick) => Number.isInteger(tick));
    const xTickValues =
      xs.every((value) => Number.isInteger(value)) && wholeTicks.length > 1 ? wholeTicks : xAxis.ticks;
    const formatXTick = axisValueFormat(xTickValues);
    const formatYTick = axisValueFormat(yAxis.ticks);
    return {
      width,
      height,
      left,
      right,
      top,
      bottom,
      x: xAxis.scale,
      y: yAxis.scale,
      spread: (jitter() / 2) * (right - left - padding * 2) * stepRatio,
      xTicks: xTickValues.map((tick) => ({ position: xAxis.scale(tick), label: formatXTick(tick) })),
      yTicks: showValueAxis()
        ? yAxis.ticks.map((tick) => ({ position: yAxis.scale(tick), label: formatYTick(tick) }))
        : [],
    };
  });

  const placed = createMemo((): PlacedPoint[] => {
    const frame = layout();
    const inner = Math.max(1, frame.right - frame.left);
    return points().map((point) => {
      const cx = frame.x(point.x) + seededUnit(point.rowIndex, point.rowIndex, 0) * frame.spread;
      return {
        point,
        cx,
        cy: frame.y(point.y),
        r: radius().of(point.size),
        color: colorOf().get(point.key) ?? "var(--chart-other)",
        delay: (Math.max(0, cx - frame.left) / inner) * ENTER_SWEEP_MS,
      };
    });
  });

  const gridLines = createMemo((): Line[] => {
    const frame = layout();
    return frame.yTicks.map((tick) => ({ x1: frame.left, x2: frame.right, y1: tick.position, y2: tick.position }));
  });

  const tickLabels = createMemo((): Label[] => {
    const frame = layout();
    const yLabels = frame.yTicks.map((tick) => ({
      text: tick.label,
      style: { left: `${frame.left - LABEL_GAP}px`, top: `${tick.position}px`, transform: "translate(-100%, -50%)" },
    }));
    const xLabels = frame.xTicks.map((tick) => ({
      text: tick.label,
      style: { left: `${tick.position}px`, top: `${frame.bottom + X_LABEL_OFFSET}px`, transform: "translateX(-50%)" },
    }));
    return [...yLabels, ...xLabels];
  });

  const axisTitles = createMemo((): Label[] => {
    const frame = layout();
    const titles: Label[] = [];
    if (props.yLabel !== undefined) titles.push({ text: props.yLabel, style: { left: "0px", top: "0px" } });
    if (props.xLabel !== undefined) {
      titles.push({
        text: props.xLabel,
        style: { left: `${frame.right}px`, top: `${frame.height}px`, transform: "translate(-100%, -100%)" },
      });
    }
    return titles;
  });

  const hover = createChartHover(() => ({ start: 0, end: placed().length - 1 }));
  const active = createMemo(() => {
    const index = hover.hover.index;
    return index === null ? undefined : placed()[index];
  });
  const shown = createMemo<PlacedPoint | undefined>((previous) => active() ?? previous);
  const isActive = () => active() !== undefined;
  const tooltipX = createSpring(() => shown()?.cx ?? 0, isActive);
  const tooltipY = createSpring(() => shown()?.cy ?? 0, isActive);

  const tooltip = createMemo((): TooltipState => {
    const current = shown();
    return {
      visible: isActive(),
      x: tooltipX(),
      y: tooltipY(),
      width: layout().width,
      placement: sidePlacement(current?.cx ?? 0, layout().width),
      title: current ? pointTitle(current.point) : "",
      rows: current ? pointRows(current) : [],
    };
  });

  const pointTitle = (point: ScatterPoint) => {
    const name = props.label === undefined ? undefined : point.row[props.label];
    if (name !== undefined && name !== null) return String(name);
    return labelOf().get(point.key) ?? point.key;
  };

  const pointRows = (current: PlacedPoint): TooltipRow[] => {
    const rows: TooltipRow[] = [
      { key: "x", label: props.xLabel ?? props.x, color: current.color, value: formatX(current.point.x) },
      { key: "y", label: props.yLabel ?? props.y, value: formatY(current.point.y) },
    ];
    if (props.size !== undefined && current.point.size !== null) {
      rows.push({
        key: "size",
        label: props.sizeLabel ?? props.size,

        value: formatSize(current.point.size),
      });
    }
    return rows;
  };

  const nearest = (pointerX: number, pointerY: number) => {
    let best: number | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    placed().forEach((entry, index) => {
      const distance = (entry.cx - pointerX) ** 2 + (entry.cy - pointerY) ** 2;
      if (distance < bestDistance) {
        best = index;
        bestDistance = distance;
      }
    });
    return best;
  };

  const intro = createIntro(() => layout().right > layout().left && props.loading !== true, ENTER_SWEEP_MS + ENTER_MS);
  const enters = () => props.animate !== false && intro();
  const blurred = () => props.inactive === "blur";

  const tableSeries = createMemo((): ChartSeries[] => {
    const columns = [
      { key: props.x, label: props.xLabel ?? props.x },
      { key: props.y, label: props.yLabel ?? props.y },
    ];
    if (props.size !== undefined) columns.push({ key: props.size, label: props.sizeLabel ?? props.size });
    return columns;
  });
  const tableKey = () => props.label ?? props.group ?? props.x;
  const tableFormats = (): Record<string, ChartValueFormat> => (props.formatX ? { [props.x]: props.formatX } : {});

  return (
    <figure class="openbot-chart openbot-chart-scatter" aria-busy={ariaFlag(props.loading === true)}>
      <ChartHeader legend={showLegend(props)} series={series} />
      <div
        ref={measure}
        class="openbot-chart-plot"
        style={plotStyle(props)}
        role="img"
        aria-label={props.title}
        tabindex="0"
        onPointerMove={(event) => {
          const bounds = event.currentTarget.getBoundingClientRect();
          hover.select(nearest(event.clientX - bounds.left, event.clientY - bounds.top), null);
        }}
        onPointerLeave={() => hover.clear()}
        onBlur={() => hover.clear()}
        onKeyDown={(event) => hover.onKeyDown(event)}
      >
        <Show
          when={props.loading !== true}
          fallback={
            <svg class="openbot-chart-scatter-skeleton" width="100%" height="100%" aria-hidden="true">
              <For each={SKELETON_DOTS}>{(dot) => <circle cx={dot.cx} cy={dot.cy} r={dot.r} />}</For>
            </svg>
          }
        >
          <Show when={layout().right > layout().left && layout().bottom > layout().top}>
            <svg class="openbot-chart-svg" width={layout().width} height={layout().height} aria-hidden="true">
              <For each={gridLines()} keyed={false}>
                {(line) => (
                  <line class="openbot-chart-grid-line" x1={line().x1} x2={line().x2} y1={line().y1} y2={line().y2} />
                )}
              </For>
              <g
                class={[
                  "openbot-chart-scatter-points",
                  { "is-hovering": isActive(), "is-blurred": isActive() && blurred() },
                ]}
              >
                <For each={placed()} keyed={false}>
                  {(entry) => (
                    <circle
                      class={[
                        "openbot-chart-scatter-point",
                        {
                          "openbot-chart-scatter-enter": enters(),
                          "is-dimmed": series.isDimmed(entry().point.key),
                        },
                      ]}
                      cx={entry().cx}
                      cy={entry().cy}
                      r={entry().r}
                      fill={entry().color}
                      style={{ "animation-delay": `${Math.round(entry().delay)}ms` }}
                    />
                  )}
                </For>
              </g>
              <Show when={active()}>
                {(entry) => (
                  <circle
                    class="openbot-chart-scatter-active"
                    cx={entry().cx}
                    cy={entry().cy}
                    r={entry().r * ACTIVE_SCALE}
                    fill={entry().color}
                  />
                )}
              </Show>
            </svg>
            <div class="openbot-chart-labels" aria-hidden="true">
              <For each={tickLabels()} keyed={false}>
                {(label) => (
                  <span class="openbot-chart-tick" style={label().style}>
                    {label().text}
                  </span>
                )}
              </For>
              <For each={axisTitles()} keyed={false}>
                {(label) => (
                  <span class="openbot-chart-scatter-axis-title" style={label().style}>
                    {label().text}
                  </span>
                )}
              </For>
            </div>
            <ChartTooltip state={tooltip()} />
          </Show>
        </Show>
      </div>
      <ChartDataTable
        data={props.data}
        x={tableKey()}
        xLabel={props.labelTitle ?? tableKey()}
        series={tableSeries()}
        title={props.title}
        formatValue={props.formatValue}
        columnFormats={tableFormats()}
      />
    </figure>
  );
}

function distinctStepRatio(values: readonly number[]): number {
  const distinct = [...new Set(values)].sort((left, right) => left - right);
  if (distinct.length < 2) return 1;
  const span = (distinct.at(-1) ?? 0) - (distinct[0] ?? 0);
  if (span <= 0) return 1;
  let smallest = span;
  for (let index = 1; index < distinct.length; index += 1) {
    smallest = Math.min(smallest, (distinct[index] ?? 0) - (distinct[index - 1] ?? 0));
  }
  return smallest / span;
}
