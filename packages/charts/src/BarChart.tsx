import type { JSX } from "@solidjs/web";
import { scaleBand } from "d3-scale";
import { createMemo, For, Show } from "solid-js";
import {
  axisValueFormat,
  formatValue as defaultFormatValue,
  formatX as defaultFormatX,
  numericCell,
} from "./chart-format";
import { createChartHover } from "./chart-hover";
import { createIntro, createMorph, createSpring } from "./chart-motion";
import {
  ariaFlag,
  barCategoryLabels,
  ChartDataTable,
  ChartHeader,
  ChartSkeleton,
  ChartTooltip,
  createRowTitle,
  plotStyle,
  showLegend,
  sidePlacement,
  type TooltipPlacement,
  type TooltipState,
  xLabelTransform,
} from "./chart-parts";
import {
  buildValueAxis,
  estimateLabelWidth,
  nearestIndex,
  referenceValues,
  seriesValues,
  xCell,
  xPosition,
} from "./chart-scales";
import { createSeriesState, type ShownSeries } from "./chart-series";
import { createElementSize } from "./chart-size";
import { createChartSync, xKey } from "./chart-sync";
import type {
  ChartBarVariant,
  ChartFrameProps,
  ChartReferenceArea,
  ChartReferenceLine,
  ChartTrendLine,
} from "./chart-types";
import { type BarInterval, IntervalBars, intervalValues } from "./interval-bars";
import {
  type BarGeometry,
  type BarShape,
  bandTotal,
  barPath,
  groupSegments,
  mixBars,
  stackSegments,
  stackTotals,
} from "./trend-bars";
import {
  hasStandingLabels,
  OverlayList,
  ReferenceLabels,
  ReferenceMarks,
  type ReferenceShapes,
  referenceShapes,
  TrendMarks,
  type TrendSegment,
  trendKeys,
  trendSegment,
} from "./trend-overlays";

const MARGIN_TOP = 12;
const STANDING_LABEL_ROOM = 18;
const MARGIN_RIGHT = 16;
const MARGIN_BOTTOM = 32;
const BARE_MARGIN = 8;
const LABEL_GAP = 12;
const X_LABEL_OFFSET = 10;
const CATEGORY_LABEL_MAX = 160;
const PADDING_INNER = 0.32;
const PADDING_OUTER = 0.16;
const GROUP_GAP = 4;
const GROUPED_BAR_MAX = 28;
const STACKED_BAR_MAX = 40;
const STACK_GAP = 2;
const GROW_STAGGER = 35;
const GROW_STAGGER_MAX = 400;
const VALUE_LABEL_GAP = 6;
const VALUE_LABEL_HEIGHT = 18;
const INTRO_MS = 1200;
const LOLLIPOP_RADIUS = 6;
const LOLLIPOP_ACTIVE_RADIUS = 7.5;
const LOLLIPOP_HALO = 12;
const LOLLIPOP_GAP = 3;

export type { BarInterval } from "./interval-bars";

export type BarOrientation = "vertical" | "horizontal";

export type BarChartProps = ChartFrameProps &
  Readonly<{
    stacked?: boolean;
    orientation?: BarOrientation;
    valueLabels?: boolean | undefined;
    variant?: ChartBarVariant;
    intervals?: readonly BarInterval[] | undefined;
    referenceLines?: readonly ChartReferenceLine[];
    referenceAreas?: readonly ChartReferenceArea[];
    trendLine?: ChartTrendLine | undefined;
  }>;

type Bar = Readonly<{ band: number; key: string; color: string; d: string; style: JSX.CSSProperties }>;

type EndLabel = Readonly<{ band: number; key: string; text: string; style: JSX.CSSProperties }>;

type Line = Readonly<{ x1: number; x2: number; y1: number; y2: number }>;

type Lollipop = Readonly<{
  band: number;
  key: string;
  color: string;
  stem: Line | undefined;
  x: number;
  y: number;
  stemStyle: JSX.CSSProperties;
  dotStyle: JSX.CSSProperties;
}>;

type Label = Readonly<{ text: string; band: number; style: JSX.CSSProperties }>;

type ActiveState = Readonly<{ band: number; x: number; y: number; placement: TooltipPlacement; title: string }>;

export function BarChart(props: BarChartProps) {
  const [size, measure] = createElementSize();
  const series = createSeriesState(() => props.series);
  const hover = createChartHover(() => ({ start: 0, end: props.data.length - 1 }));
  const horizontal = () => props.orientation === "horizontal";
  const lollipop = () => props.variant === "lollipop";
  const stacked = () => props.stacked === true && !lollipop();
  const labelGap = () => VALUE_LABEL_GAP + (lollipop() ? LOLLIPOP_RADIUS : 0);
  const showValueAxis = () => props.valueAxis !== false;
  const formatValue = (value: number) => (props.formatValue ?? defaultFormatValue)(value);
  const formatRowX = createRowTitle(props);
  const includeZero = () => !props.intervals?.[0]?.whiskers;
  const values = createMemo(() => [
    ...(props.intervals
      ? intervalValues(props.intervals)
      : stacked()
        ? stackTotals(props.data, series.visible())
        : seriesValues(props.data, series.visible())),
    ...referenceValues(props.referenceLines, props.referenceAreas),
  ]);
  const endTexts = createMemo(() =>
    props.valueLabels ? endValues(props, stacked(), series.visible()).map(formatValue) : [],
  );

  const layout = createMemo(() => {
    const { width, height } = size();
    const categories = props.data.map(formatRowX);
    const isHorizontal = horizontal();
    const labelRoom = props.valueLabels ? VALUE_LABEL_HEIGHT + labelGap() - VALUE_LABEL_GAP : 0;
    const endRoom = props.valueLabels ? estimateLabelWidth(endTexts()) + labelGap() : 0;
    const standingRoom = hasStandingLabels(props.referenceLines, props.referenceAreas, isHorizontal)
      ? STANDING_LABEL_ROOM
      : 0;
    const top = MARGIN_TOP + Math.max(isHorizontal ? 0 : labelRoom, standingRoom);
    const bottom = Math.max(top, height - (isHorizontal && !showValueAxis() ? BARE_MARGIN : MARGIN_BOTTOM));
    const left = isHorizontal
      ? Math.ceil(Math.min(estimateLabelWidth(categories), CATEGORY_LABEL_MAX)) + LABEL_GAP
      : showValueAxis()
        ? valueLabelRoom(values(), [bottom, top], includeZero())
        : BARE_MARGIN;
    const right = Math.max(left, width - MARGIN_RIGHT - (isHorizontal ? endRoom : 0));
    const valueAxis = buildValueAxis(values(), isHorizontal ? [left, right] : [bottom, top], includeZero());
    const tickLabel = axisValueFormat(valueAxis.ticks);
    const band = scaleBand<number>()
      .domain(props.data.map((_, index) => index))
      .range(isHorizontal ? [top, bottom] : [left, right])
      .paddingInner(PADDING_INNER)
      .paddingOuter(PADDING_OUTER);
    const starts = props.data.map((_, index) => band(index) ?? 0);
    return {
      width,
      height,
      horizontal: isHorizontal,
      left,
      right,
      top,
      bottom,
      baseline: valueAxis.scale(0),
      value: valueAxis.scale,
      valueTicks: showValueAxis()
        ? valueAxis.ticks.map((tick) => ({ position: valueAxis.scale(tick), label: tickLabel(tick) }))
        : [],
      categories,
      starts,
      centers: starts.map((start) => start + band.bandwidth() / 2),
      bandwidth: band.bandwidth(),
      step: band.step(),
    };
  });

  const targetShape = createMemo((): BarShape => {
    if (props.intervals) return { bars: [] };
    const frame = layout();
    const visible = series.visible();
    const count = visible.length;
    const thickness =
      stacked() || count === 1
        ? Math.min(frame.bandwidth, STACKED_BAR_MAX)
        : Math.min(Math.max(0, (frame.bandwidth - GROUP_GAP * (count - 1)) / Math.max(1, count)), GROUPED_BAR_MAX);
    const groupWidth = stacked() ? thickness : thickness * count + GROUP_GAP * (count - 1);
    const segments = stacked() ? stackSegments(props.data, visible) : groupSegments(props.data, visible);
    return {
      bars: segments.map((segment) => {
        const center = frame.centers[segment.band] ?? 0;
        const offset = stacked() ? 0 : segment.slot * (thickness + GROUP_GAP);
        let from = frame.value(segment.from);
        const to = frame.value(segment.to);
        if (segment.inner) from += Math.sign(to - from) * STACK_GAP;
        return {
          id: `${segment.band}:${segment.series.key}`,
          band: segment.band,
          key: segment.series.key,
          color: segment.series.color,
          crossStart: center - groupWidth / 2 + offset,
          thickness,
          from,
          to,
          outer: segment.outer,
        };
      }),
    };
  });

  const shape = createMorph({
    target: targetShape,
    trigger: () => [props.data, series.visible(), stacked(), props.orientation, props.variant],
    mix: mixBars,
    enabled: () => props.animate !== false,
  });

  const bars = createMemo((): Bar[] => {
    const frame = layout();
    return shape().bars.flatMap((bar) => {
      if (Math.abs(bar.to - bar.from) < 0.5 || bar.thickness <= 0) return [];
      const delay = Math.min(bar.band * GROW_STAGGER, GROW_STAGGER_MAX);
      const originCross = bar.crossStart + bar.thickness / 2;
      const origin = frame.horizontal ? `${frame.baseline}px ${originCross}px` : `${originCross}px ${frame.baseline}px`;
      return [
        {
          band: bar.band,
          key: bar.key,
          color: bar.color,
          d: barPath(frame.horizontal, bar.crossStart, bar.thickness, bar.from, bar.to, bar.outer),
          style: { "transform-origin": origin, "animation-delay": `${delay}ms` },
        },
      ];
    });
  });

  const lollipops = createMemo((): Lollipop[] => {
    if (!lollipop()) return [];
    const frame = layout();
    return shape().bars.flatMap((bar) => {
      if (bar.thickness <= 0) return [];
      const cross = bar.crossStart + bar.thickness / 2;
      const length = bar.to - bar.from;
      const reach = Math.abs(length) - LOLLIPOP_RADIUS - LOLLIPOP_GAP;
      const stemEnd = bar.from + Math.sign(length) * reach;
      const stem =
        reach <= 0
          ? undefined
          : frame.horizontal
            ? { x1: bar.from, x2: stemEnd, y1: cross, y2: cross }
            : { x1: cross, x2: cross, y1: bar.from, y2: stemEnd };
      const delay = `${Math.min(bar.band * GROW_STAGGER, GROW_STAGGER_MAX)}ms`;
      const origin = frame.horizontal ? `${frame.baseline}px ${cross}px` : `${cross}px ${frame.baseline}px`;
      return [
        {
          band: bar.band,
          key: bar.key,
          color: bar.color,
          stem,
          x: frame.horizontal ? bar.to : cross,
          y: frame.horizontal ? cross : bar.to,
          stemStyle: { "transform-origin": origin, "animation-delay": delay },
          dotStyle: { "--chart-rise": `${bar.from - bar.to}px`, "animation-delay": delay },
        },
      ];
    });
  });

  const rowValues = createMemo(() => props.data.map((row) => xCell(row, props.x)));
  const references = createMemo((): ReferenceShapes => {
    const frame = layout();
    return referenceShapes({
      lines: props.referenceLines,
      areas: props.referenceAreas,
      box: { left: frame.left, right: frame.right, top: frame.top, bottom: frame.bottom },
      horizontal: frame.horizontal,
      value: (value) => frame.value(value),
      cross: (value) => xPosition(rowValues(), frame.centers, value),
      crossPad: frame.step / 2,
      labelsAbove: true,
    });
  });
  const referenceAreas = createMemo((): ReferenceShapes => ({ lines: [], areas: references().areas }));
  const referenceLines = createMemo((): ReferenceShapes => ({ lines: references().lines, areas: [] }));

  const trends = createMemo((): TrendSegment[] => {
    if (stacked()) return [];
    const keys = trendKeys(
      props.trendLine,
      series.visible().map((entry) => entry.key),
    );
    if (keys.length === 0) return [];
    const frame = layout();
    const current = shape().bars;
    return series.visible().flatMap((entry) => {
      if (!keys.includes(entry.key)) return [];
      const points = current.flatMap((bar) =>
        bar.key === entry.key ? [{ x: bar.crossStart + bar.thickness / 2, y: bar.to }] : [],
      );
      const crosses = points.map((point) => point.x);
      const segment = trendSegment(entry.key, entry.color, points, Math.min(...crosses), Math.max(...crosses));
      if (segment === null) return [];
      if (!frame.horizontal) return [segment];
      return [{ ...segment, x1: segment.y1, y1: segment.x1, x2: segment.y2, y2: segment.x2 }];
    });
  });

  const endLabels = createMemo((): EndLabel[] => {
    if (!props.valueLabels) return [];
    const frame = layout();
    const current = shape().bars;
    const anchors = stacked() ? stackEnds(current, frame.horizontal) : current;
    return anchors.flatMap((bar) => {
      const row = props.data[bar.band];
      const value = stacked() ? bandTotal(row, series.visible()) : numericCell(row?.[bar.key]);
      if (value === null) return [];
      const cross = bar.crossStart + bar.thickness / 2;
      const positive = rises(bar, frame.horizontal);
      const offset = positive ? labelGap() : -labelGap();
      const style: JSX.CSSProperties = frame.horizontal
        ? {
            left: `${bar.to + offset}px`,
            top: `${cross}px`,
            transform: positive ? "translateY(-50%)" : "translate(-100%, -50%)",
          }
        : {
            left: `${cross}px`,
            top: `${bar.to - offset}px`,
            transform: positive ? "translate(-50%, -100%)" : "translateX(-50%)",
          };
      return [{ band: bar.band, key: stacked() ? "" : bar.key, text: formatValue(value), style }];
    });
  });

  const gridLines = createMemo((): Line[] => {
    const frame = layout();
    return frame.valueTicks.map((tick) =>
      frame.horizontal
        ? { x1: tick.position, x2: tick.position, y1: frame.top, y2: frame.bottom }
        : { x1: frame.left, x2: frame.right, y1: tick.position, y2: tick.position },
    );
  });

  const baselineLine = createMemo((): Line => {
    const frame = layout();
    return frame.horizontal
      ? { x1: frame.baseline, x2: frame.baseline, y1: frame.top, y2: frame.bottom }
      : { x1: frame.left, x2: frame.right, y1: frame.baseline, y2: frame.baseline };
  });

  const valueLabels = createMemo((): Label[] => {
    const frame = layout();
    return frame.valueTicks.map((tick) => ({
      text: tick.label,
      band: -1,
      style: frame.horizontal
        ? {
            left: `${tick.position}px`,
            top: `${frame.bottom + X_LABEL_OFFSET}px`,
            transform: xLabelTransform(tick.position, frame.width - tick.position),
          }
        : { left: `${frame.left - LABEL_GAP}px`, top: `${tick.position}px`, transform: "translate(-100%, -50%)" },
    }));
  });

  const categoryLabels = createMemo((): Label[] => {
    const frame = layout();
    if (frame.horizontal) {
      return frame.categories.map((text, band) => ({
        text,
        band,
        style: {
          left: `${frame.left - LABEL_GAP}px`,
          top: `${frame.centers[band] ?? 0}px`,
          transform: "translate(-100%, -50%)",
          "max-width": `${CATEGORY_LABEL_MAX}px`,
        },
      }));
    }
    return barCategoryLabels(frame);
  });

  const rowKeys = createMemo(() => props.data.map((row) => xKey(xCell(row, props.x))));
  const followed = createChartSync(
    () => props.syncId,
    rowKeys,
    () => hover.hover.index,
  );
  const activeIndex = () => hover.hover.index ?? followed();
  const ownHover = () => hover.hover.index !== null;

  const active = createMemo((): ActiveState | undefined => {
    const band = activeIndex();
    const row = band === null ? undefined : props.data[band];
    if (band === null || !row) return undefined;
    const frame = layout();
    const center = frame.centers[band] ?? 0;
    if (frame.horizontal) {
      const x = Math.min(Math.max(hover.hover.offset ?? frame.baseline, frame.left), frame.right);
      const lowerHalf = center > (frame.top + frame.bottom) / 2;
      const edge = lowerHalf ? center - frame.step / 2 : center + frame.step / 2;
      return { band, x, y: edge, placement: lowerHalf ? "above" : "below", title: formatRowX(row) };
    }
    const anchor = hover.hover.offset ?? (frame.top + frame.bottom) / 2;
    return {
      band,
      x: center,
      y: Math.min(Math.max(anchor, frame.top), frame.bottom),
      placement: sidePlacement(center, frame.width),
      title: formatRowX(row),
    };
  });

  const shown = createMemo<ActiveState | undefined>((previous) => active() ?? previous);
  const isActive = () => active() !== undefined;
  const activeBand = () => active()?.band ?? -1;
  const isMuted = (band: number) => isActive() && band !== activeBand();
  const isDimmed = (band: number, key: string) => isMuted(band) || series.isDimmed(key);
  const tooltipX = createSpring(() => shown()?.x ?? 0, isActive);
  const tooltipY = createSpring(() => shown()?.y ?? 0, isActive);
  const bandStart = createSpring(() => {
    const frame = layout();
    return (frame.starts[shown()?.band ?? 0] ?? 0) - (frame.step - frame.bandwidth) / 2;
  }, isActive);

  const bandHighlight = () => {
    const frame = layout();
    return frame.horizontal
      ? { x: frame.left, y: bandStart(), width: frame.right - frame.left, height: frame.step }
      : { x: bandStart(), y: frame.top, width: frame.step, height: frame.bottom - frame.top };
  };

  const tooltip = createMemo((): TooltipState => {
    const state = shown();
    const row = state === undefined ? undefined : props.data[state.band];
    const interval = state === undefined ? undefined : props.intervals?.[state.band];
    const rows = series.visible().flatMap((entry) => {
      const value = numericCell(row?.[entry.key]);
      if (value === null) return [];
      const color = interval ? (interval.color ?? "var(--chart-1)") : entry.color;
      return [{ key: entry.key, label: entry.label, color, value: formatValue(value) }];
    });
    if (interval?.endLabel)
      rows.push({ key: "end", label: interval.endLabel, color: "var(--chart-1)", value: formatValue(interval.to) });
    return {
      visible: ownHover() && isActive(),
      x: tooltipX(),
      y: tooltipY(),
      width: layout().width,
      placement: state?.placement ?? "right",
      title: state?.title ?? "",
      rows,
    };
  });

  const intro = createIntro(() => layout().right > layout().left && props.loading !== true, INTRO_MS);
  const grows = () => props.animate !== false && intro();
  const growClass = () => (horizontal() ? "openbot-chart-grow-x" : "openbot-chart-grow-y");
  const riseClass = () => (horizontal() ? "openbot-chart-rise-x" : "openbot-chart-rise-y");
  const dotRadius = (band: number) => (band === activeBand() ? LOLLIPOP_ACTIVE_RADIUS : LOLLIPOP_RADIUS);
  const skeletonKind = () => (horizontal() ? "bars-horizontal" : "bars-vertical");

  return (
    <figure class="openbot-chart" aria-busy={ariaFlag(props.loading === true)}>
      <ChartHeader legend={!props.intervals && showLegend(props)} series={series} />
      <div
        ref={measure}
        class="openbot-chart-plot"
        style={plotStyle(props)}
        role="img"
        aria-label={props.title}
        tabindex="0"
        onPointerMove={(event) => {
          const bounds = event.currentTarget.getBoundingClientRect();
          const pointerX = event.clientX - bounds.left;
          const pointerY = event.clientY - bounds.top;
          const frame = layout();
          hover.select(
            nearestIndex(frame.centers, frame.horizontal ? pointerY : pointerX),
            frame.horizontal ? pointerX : pointerY,
          );
        }}
        onPointerLeave={() => hover.clear()}
        onBlur={() => hover.clear()}
        onKeyDown={(event) => hover.onKeyDown(event)}
      >
        <Show when={props.loading !== true} fallback={<ChartSkeleton kind={skeletonKind()} />}>
          <Show when={layout().right > layout().left && layout().bottom > layout().top}>
            <svg class="openbot-chart-svg" width={layout().width} height={layout().height} aria-hidden="true">
              <rect
                class={["openbot-chart-band", { "is-visible": isActive() }]}
                x={bandHighlight().x}
                y={bandHighlight().y}
                width={bandHighlight().width}
                height={bandHighlight().height}
                rx="6"
              />
              <For each={gridLines()} keyed={false}>
                {(line) => (
                  <line class="openbot-chart-grid-line" x1={line().x1} x2={line().x2} y1={line().y1} y2={line().y2} />
                )}
              </For>
              <ReferenceMarks shapes={referenceAreas()} />
              <Show when={props.intervals}>
                {(intervals) => (
                  <IntervalBars
                    intervals={intervals()}
                    frame={layout()}
                    maxWidth={STACKED_BAR_MAX}
                    active={activeBand()}
                    reveal={grows()}
                  />
                )}
              </Show>
              <Show when={!lollipop() && !props.intervals}>
                <For each={bars()} keyed={false}>
                  {(bar) => (
                    <path
                      class={[
                        "openbot-chart-bar",
                        { [growClass()]: grows(), "is-dimmed": isDimmed(bar().band, bar().key) },
                      ]}
                      d={bar().d}
                      fill={bar().color}
                      style={bar().style}
                    />
                  )}
                </For>
              </Show>
              <Show when={includeZero()}>
                <line
                  class="openbot-chart-baseline"
                  x1={baselineLine().x1}
                  x2={baselineLine().x2}
                  y1={baselineLine().y1}
                  y2={baselineLine().y2}
                />
              </Show>
              <For each={lollipops()} keyed={false}>
                {(item) => (
                  <g
                    class={[
                      "openbot-chart-lollipop",
                      {
                        "is-dimmed": isDimmed(item().band, item().key),
                        "is-active": activeBand() === item().band,
                      },
                    ]}
                  >
                    <Show when={item().stem}>
                      {(stem) => (
                        <line
                          class={["openbot-chart-lollipop-stem", { [growClass()]: grows() }]}
                          x1={stem().x1}
                          x2={stem().x2}
                          y1={stem().y1}
                          y2={stem().y2}
                          stroke={item().color}
                          style={item().stemStyle}
                        />
                      )}
                    </Show>
                    <g class={{ [riseClass()]: grows() }} style={item().dotStyle}>
                      <circle
                        class="openbot-chart-lollipop-halo"
                        cx={item().x}
                        cy={item().y}
                        r={LOLLIPOP_HALO}
                        fill={item().color}
                      />
                      <circle
                        class="openbot-chart-lollipop-dot"
                        cx={item().x}
                        cy={item().y}
                        r={dotRadius(item().band)}
                        fill={item().color}
                      />
                    </g>
                  </g>
                )}
              </For>
              <ReferenceMarks shapes={referenceLines()} />
              <TrendMarks segments={trends()} isDimmed={series.isDimmed} intro={grows()} contrast />
            </svg>
            <div class="openbot-chart-labels" aria-hidden="true">
              <ReferenceLabels shapes={references()} />
              <For each={valueLabels()} keyed={false}>
                {(label) => (
                  <span class="openbot-chart-tick" style={label().style}>
                    {label().text}
                  </span>
                )}
              </For>
              <For each={categoryLabels()} keyed={false}>
                {(label) => (
                  <span
                    class={[
                      "openbot-chart-tick openbot-chart-category",
                      { "is-active": activeBand() === label().band },
                    ]}
                    style={label().style}
                  >
                    {label().text}
                  </span>
                )}
              </For>
              <For each={endLabels()} keyed={false}>
                {(label) => (
                  <span
                    class={[
                      "openbot-chart-bar-value",
                      {
                        "openbot-chart-end-intro": grows(),
                        "is-dimmed": isDimmed(label().band, label().key),
                      },
                    ]}
                    style={label().style}
                  >
                    {label().text}
                  </span>
                )}
              </For>
            </div>
            <ChartTooltip state={tooltip()} />
          </Show>
        </Show>
      </div>
      <ChartDataTable {...props} />
      <OverlayList
        lines={props.referenceLines}
        areas={props.referenceAreas}
        formatValue={formatValue}
        formatX={(value) => (props.formatX ?? defaultFormatX)(value)}
      />
    </figure>
  );
}

function valueLabelRoom(values: readonly number[], range: readonly [number, number], includeZero: boolean): number {
  const ticks = buildValueAxis(values, range, includeZero).ticks;
  return Math.ceil(estimateLabelWidth(ticks.map(axisValueFormat(ticks)))) + LABEL_GAP;
}

function endValues(props: BarChartProps, stacked: boolean, series: readonly ShownSeries[]): number[] {
  if (stacked) return props.data.flatMap((row) => bandTotal(row, series) ?? []);
  return props.data.flatMap((row) => series.flatMap((entry) => numericCell(row[entry.key]) ?? []));
}

function rises(bar: BarGeometry, horizontal: boolean): boolean {
  return horizontal ? bar.to >= bar.from : bar.to <= bar.from;
}

function stackEnds(bars: readonly BarGeometry[], horizontal: boolean): BarGeometry[] {
  const ends = new Map<number, BarGeometry>();
  for (const bar of bars) {
    if (!bar.outer) continue;
    const current = ends.get(bar.band);
    if (!current || (rises(bar, horizontal) && !rises(current, horizontal))) ends.set(bar.band, bar);
  }
  return [...ends.values()];
}
