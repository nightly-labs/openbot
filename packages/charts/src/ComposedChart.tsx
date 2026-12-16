import type { JSX } from "@solidjs/web";
import { scaleBand } from "d3-scale";
import { area, type CurveFactory, curveLinear, curveMonotoneX, curveStepAfter, line } from "d3-shape";
import { createMemo, createUniqueId, For, Show } from "solid-js";
import {
  axisValueFormat,
  formatValue as defaultFormatValue,
  formatX as defaultFormatX,
  numericCell,
} from "./chart-format";
import { createChartHover } from "./chart-hover";
import { createIntro, createMorph, createSpring, lerp } from "./chart-motion";
import {
  ariaFlag,
  ChartDataTable,
  ChartHeader,
  ChartSkeleton,
  ChartTooltip,
  createRowTitle,
  plotStyle,
  showLegend,
  sidePlacement,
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
  ChartCurve,
  ChartFrameProps,
  ChartReferenceArea,
  ChartReferenceLine,
  ChartSeries,
  ChartTrendLine,
} from "./chart-types";
import { type BarShape, barPath, groupSegments, mixBars, stackSegments, stackTotals } from "./trend-bars";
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
const CATEGORY_LABEL_SPACING = 12;
const PADDING_INNER = 0.32;
const PADDING_OUTER = 0.16;
const GROUP_GAP = 4;
const GROUPED_BAR_MAX = 28;
const STACKED_BAR_MAX = 40;
const STACK_GAP = 2;
const GROW_STAGGER = 35;
const GROW_STAGGER_MAX = 400;
const INTRO_MS = 1200;
const DOT_RADIUS = 4;
const HALO_RADIUS = 9;

const CURVES: Record<ChartCurve, CurveFactory> = {
  monotone: curveMonotoneX,
  linear: curveLinear,
  step: curveStepAfter,
};

export type ComposedKind = "bar" | "line" | "area";

export type ComposedSeries = ChartSeries & Readonly<{ kind: ComposedKind }>;

export type ComposedChartProps = Omit<ChartFrameProps, "series"> &
  Readonly<{
    series: readonly ComposedSeries[];
    stacked?: boolean;
    curve?: ChartCurve;
    referenceLines?: readonly ChartReferenceLine[];
    referenceAreas?: readonly ChartReferenceArea[];
    trendLine?: ChartTrendLine;
  }>;

type Point = Readonly<{ x: number; y: number | null }>;

type PathLine = Readonly<{ key: string; color: string; kind: ComposedKind; points: readonly Point[] }>;

type ComposedShape = Readonly<{ baseline: number; bars: BarShape; lines: readonly PathLine[] }>;

type Bar = Readonly<{ band: number; key: string; color: string; d: string; style: JSX.CSSProperties }>;

type Label = Readonly<{ text: string; band: number; style: JSX.CSSProperties }>;

type ActivePoint = Readonly<{ key: string; color: string; y: number }>;

export function ComposedChart(props: ComposedChartProps) {
  const id = createUniqueId();
  const [size, measure] = createElementSize();
  const series = createSeriesState(() => props.series);
  const hover = createChartHover(() => ({ start: 0, end: props.data.length - 1 }));
  const showValueAxis = () => props.valueAxis !== false;
  const formatValue = (value: number) => (props.formatValue ?? defaultFormatValue)(value);
  const formatRowX = createRowTitle(props);
  const kinds = createMemo(() => new Map(props.series.map((entry) => [entry.key, entry.kind])));
  const kindOf = (key: string): ComposedKind => kinds().get(key) ?? "line";
  const barSeries = createMemo(() => series.visible().filter((entry) => kindOf(entry.key) === "bar"));
  const pathSeries = createMemo(() => series.visible().filter((entry) => kindOf(entry.key) !== "bar"));
  const stacked = () => props.stacked === true;

  const values = createMemo(() => [
    ...(stacked() ? stackTotals(props.data, barSeries()) : seriesValues(props.data, barSeries())),
    ...seriesValues(props.data, pathSeries()),
    ...referenceValues(props.referenceLines, props.referenceAreas),
  ]);

  const layout = createMemo(() => {
    const { width, height } = size();
    const categories = props.data.map(formatRowX);
    const top =
      MARGIN_TOP + (hasStandingLabels(props.referenceLines, props.referenceAreas, false) ? STANDING_LABEL_ROOM : 0);
    const bottom = Math.max(top, height - MARGIN_BOTTOM);
    const left = showValueAxis() ? valueLabelRoom(values(), [bottom, top]) : BARE_MARGIN;
    const right = Math.max(left, width - MARGIN_RIGHT);
    const valueAxis = buildValueAxis(values(), [bottom, top], true);
    const tickLabel = axisValueFormat(valueAxis.ticks);
    const band = scaleBand<number>()
      .domain(props.data.map((_, index) => index))
      .range([left, right])
      .paddingInner(PADDING_INNER)
      .paddingOuter(PADDING_OUTER);
    const starts = props.data.map((_, index) => band(index) ?? 0);
    return {
      width,
      height,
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

  const targetShape = createMemo((): ComposedShape => {
    const frame = layout();
    const visible = barSeries();
    const count = visible.length;
    const thickness =
      stacked() || count <= 1
        ? Math.min(frame.bandwidth, STACKED_BAR_MAX)
        : Math.min(Math.max(0, (frame.bandwidth - GROUP_GAP * (count - 1)) / count), GROUPED_BAR_MAX);
    const groupWidth = stacked() ? thickness : thickness * count + GROUP_GAP * (count - 1);
    const segments = stacked() ? stackSegments(props.data, visible) : groupSegments(props.data, visible);
    return {
      baseline: frame.baseline,
      bars: {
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
      },
      lines: pathSeries().map((entry) => ({
        key: entry.key,
        color: entry.color,
        kind: kindOf(entry.key),
        points: props.data.map((row, index) => {
          const value = numericCell(row[entry.key]);
          return { x: frame.centers[index] ?? 0, y: value === null ? null : frame.value(value) };
        }),
      })),
    };
  });

  const shape = createMorph({
    target: targetShape,
    trigger: () => [props.data, series.visible(), stacked(), props.series],
    mix: mixShape,
    enabled: () => props.animate !== false,
  });

  const bars = createMemo((): Bar[] => {
    const frame = layout();
    return shape().bars.bars.flatMap((bar) => {
      if (Math.abs(bar.to - bar.from) < 0.5 || bar.thickness <= 0) return [];
      const delay = Math.min(bar.band * GROW_STAGGER, GROW_STAGGER_MAX);
      const originCross = bar.crossStart + bar.thickness / 2;
      return [
        {
          band: bar.band,
          key: bar.key,
          color: bar.color,
          d: barPath(false, bar.crossStart, bar.thickness, bar.from, bar.to, bar.outer),
          style: { "transform-origin": `${originCross}px ${frame.baseline}px`, "animation-delay": `${delay}ms` },
        },
      ];
    });
  });

  const paths = createMemo(() => {
    const current = shape();
    const curve = CURVES[props.curve ?? "monotone"];
    const defined = (point: Point) => point.y !== null;
    const y = (point: Point) => point.y ?? current.baseline;
    return current.lines.map((entry, index) => ({
      key: entry.key,
      color: entry.color,
      gradient: `${id}-area-${index}`,
      fill: entry.kind === "area" ? `url(#${id}-area-${index})` : "",
      line:
        line<Point>()
          .defined(defined)
          .x((point) => point.x)
          .y(y)
          .curve(curve)(entry.points) ?? "",
      area:
        entry.kind === "area"
          ? (area<Point>()
              .defined(defined)
              .x((point) => point.x)
              .y0(current.baseline)
              .y1(y)
              .curve(curve)(entry.points) ?? "")
          : "",
    }));
  });
  const areaPaths = createMemo(() => paths().filter((path) => path.area !== ""));

  const rowValues = createMemo(() => props.data.map((row) => xCell(row, props.x)));
  const references = createMemo((): ReferenceShapes => {
    const frame = layout();
    return referenceShapes({
      lines: props.referenceLines,
      areas: props.referenceAreas,
      box: { left: frame.left, right: frame.right, top: frame.top, bottom: frame.bottom },
      horizontal: false,
      value: (value) => frame.value(value),
      cross: (value) => xPosition(rowValues(), frame.centers, value),
      crossPad: frame.step / 2,
      labelsAbove: true,
    });
  });
  const referenceAreas = createMemo((): ReferenceShapes => ({ lines: [], areas: references().areas }));
  const referenceLines = createMemo((): ReferenceShapes => ({ lines: references().lines, areas: [] }));

  const trends = createMemo((): TrendSegment[] => {
    const keys = trendKeys(
      props.trendLine,
      series.visible().map((entry) => entry.key),
    );
    if (keys.length === 0) return [];
    const current = shape();
    return series.visible().flatMap((entry) => {
      if (!keys.includes(entry.key)) return [];
      const points = trendPoints(current, entry, stacked());
      if (points.length < 2) return [];
      const crosses = points.map((point) => point.x);
      const segment = trendSegment(entry.key, entry.color, points, Math.min(...crosses), Math.max(...crosses));
      return segment === null ? [] : [segment];
    });
  });

  const valueLabels = createMemo((): Label[] => {
    const frame = layout();
    return frame.valueTicks.map((tick) => ({
      text: tick.label,
      band: -1,
      style: { left: `${frame.left - LABEL_GAP}px`, top: `${tick.position}px`, transform: "translate(-100%, -50%)" },
    }));
  });

  const categoryLabels = createMemo((): Label[] => {
    const frame = layout();
    const room = estimateLabelWidth(frame.categories) + CATEGORY_LABEL_SPACING;
    const fits = Math.max(1, Math.floor((frame.right - frame.left) / room));
    const stride = Math.ceil(frame.categories.length / fits);
    return frame.categories
      .flatMap((_, band) => (band % stride === 0 ? [band] : []))
      .map((band) => {
        const center = frame.centers[band] ?? 0;
        return {
          text: frame.categories[band] ?? "",
          band,
          style: {
            left: `${center}px`,
            top: `${frame.bottom + X_LABEL_OFFSET}px`,
            transform: xLabelTransform(center, frame.width - center),
          },
        };
      });
  });

  const rowKeys = createMemo(() => props.data.map((row) => xKey(xCell(row, props.x))));
  const followed = createChartSync(
    () => props.syncId,
    rowKeys,
    () => hover.hover.index,
  );
  const activeIndex = () => hover.hover.index ?? followed();
  const ownHover = () => hover.hover.index !== null;

  const active = createMemo(() => {
    const band = activeIndex();
    const row = band === null ? undefined : props.data[band];
    if (band === null || !row) return undefined;
    const frame = layout();
    const center = frame.centers[band] ?? 0;
    const anchor = hover.hover.offset ?? (frame.top + frame.bottom) / 2;
    return {
      band,
      x: center,
      y: Math.min(Math.max(anchor, frame.top), frame.bottom),
      placement: sidePlacement(center, frame.width),
      title: formatRowX(row),
    };
  });

  const shown = createMemo<ReturnType<typeof active>>((previous) => active() ?? previous);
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

  const activePoints = createMemo((): ActivePoint[] => {
    const band = shown()?.band;
    if (band === undefined) return [];
    return shape().lines.flatMap((entry) => {
      const y = entry.points[band]?.y;
      if (y === null || y === undefined) return [];
      return [{ key: entry.key, color: entry.color, y }];
    });
  });

  const tooltip = createMemo((): TooltipState => {
    const state = shown();
    const row = state === undefined ? undefined : props.data[state.band];
    return {
      visible: ownHover() && isActive(),
      x: tooltipX(),
      y: tooltipY(),
      width: layout().width,
      placement: state?.placement ?? "right",
      title: state?.title ?? "",
      rows: series.visible().flatMap((entry) => {
        const value = numericCell(row?.[entry.key]);
        if (value === null) return [];
        return [{ key: entry.key, label: entry.label, color: entry.color, value: formatValue(value) }];
      }),
    };
  });

  const intro = createIntro(() => layout().right > layout().left && props.loading !== true, INTRO_MS);
  const grows = () => props.animate !== false && intro();

  return (
    <figure class="openbot-chart" aria-busy={ariaFlag(props.loading === true)}>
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
          hover.select(nearestIndex(layout().centers, event.clientX - bounds.left), event.clientY - bounds.top);
        }}
        onPointerLeave={() => hover.clear()}
        onBlur={() => hover.clear()}
        onKeyDown={(event) => hover.onKeyDown(event)}
      >
        <Show when={props.loading !== true} fallback={<ChartSkeleton kind="bars-vertical" />}>
          <Show when={layout().right > layout().left && layout().bottom > layout().top}>
            <svg class="openbot-chart-svg" width={layout().width} height={layout().height} aria-hidden="true">
              <defs>
                <For each={areaPaths()} keyed={false}>
                  {(path) => (
                    <linearGradient id={path().gradient} x1="0" x2="0" y1="0" y2="1">
                      <stop class="openbot-chart-area-top" offset="0" stop-color={path().color} />
                      <stop offset="1" stop-color={path().color} stop-opacity="0" />
                    </linearGradient>
                  )}
                </For>
              </defs>
              <rect
                class={["openbot-chart-band", { "is-visible": isActive() }]}
                x={bandStart()}
                y={layout().top}
                width={layout().step}
                height={layout().bottom - layout().top}
                rx="6"
              />
              <For each={layout().valueTicks} keyed={false}>
                {(tick) => (
                  <line
                    class="openbot-chart-grid-line"
                    x1={layout().left}
                    x2={layout().right}
                    y1={tick().position}
                    y2={tick().position}
                  />
                )}
              </For>
              <ReferenceMarks shapes={referenceAreas()} />
              <g class={["openbot-chart-marks", { "openbot-chart-reveal": grows() }]}>
                <For each={areaPaths()} keyed={false}>
                  {(path) => (
                    <path
                      class={["openbot-chart-area", { "is-dimmed": series.isDimmed(path().key) }]}
                      d={path().area}
                      fill={path().fill}
                    />
                  )}
                </For>
              </g>
              <For each={bars()} keyed={false}>
                {(bar) => (
                  <path
                    class={[
                      "openbot-chart-bar",
                      { "openbot-chart-grow-y": grows(), "is-dimmed": isDimmed(bar().band, bar().key) },
                    ]}
                    d={bar().d}
                    fill={bar().color}
                    style={bar().style}
                  />
                )}
              </For>
              <line
                class="openbot-chart-baseline"
                x1={layout().left}
                x2={layout().right}
                y1={layout().baseline}
                y2={layout().baseline}
              />
              <g class={["openbot-chart-marks", { "openbot-chart-reveal": grows() }]}>
                <For each={paths()} keyed={false}>
                  {(path) => (
                    <path
                      class={["openbot-chart-line", { "is-dimmed": series.isDimmed(path().key) }]}
                      d={path().line}
                      stroke={path().color}
                    />
                  )}
                </For>
              </g>
              <ReferenceMarks shapes={referenceLines()} />
              <TrendMarks segments={trends()} isDimmed={series.isDimmed} intro={grows()} contrast />
              <g class={["openbot-chart-hover", { "is-visible": isActive() }]}>
                <For each={activePoints()} keyed={false}>
                  {(point) => {
                    const dotY = createSpring(() => point().y, isActive);
                    return (
                      <>
                        <circle
                          class="openbot-chart-dot-halo"
                          cx={tooltipX()}
                          cy={dotY()}
                          r={HALO_RADIUS}
                          fill={point().color}
                        />
                        <circle
                          class="openbot-chart-dot"
                          cx={tooltipX()}
                          cy={dotY()}
                          r={DOT_RADIUS}
                          fill={point().color}
                        />
                      </>
                    );
                  }}
                </For>
              </g>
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

function valueLabelRoom(values: readonly number[], range: readonly [number, number]): number {
  const ticks = buildValueAxis(values, range, true).ticks;
  return Math.ceil(estimateLabelWidth(ticks.map(axisValueFormat(ticks)))) + LABEL_GAP;
}

function trendPoints(shape: ComposedShape, entry: ShownSeries, stacked: boolean): { x: number; y: number }[] {
  const path = shape.lines.find((item) => item.key === entry.key);
  if (path) return path.points.flatMap((point) => (point.y === null ? [] : [{ x: point.x, y: point.y }]));
  if (stacked) return [];
  return shape.bars.bars.flatMap((bar) =>
    bar.key === entry.key ? [{ x: bar.crossStart + bar.thickness / 2, y: bar.to }] : [],
  );
}

function mixShape(from: ComposedShape, to: ComposedShape, progress: number): ComposedShape {
  return {
    baseline: lerp(from.baseline, to.baseline, progress),
    bars: mixBars(from.bars, to.bars, progress),
    lines: to.lines.map((target) => {
      const source = from.lines.find((entry) => entry.key === target.key);
      const sourcePoints = source?.points.length === target.points.length ? source.points : undefined;
      return {
        ...target,
        points: target.points.map((point, index) => {
          const previous = sourcePoints?.[index];
          if (point.y === null) return point;
          return {
            x: lerp(previous?.x ?? point.x, point.x, progress),
            y: lerp(previous?.y ?? from.baseline, point.y, progress),
          };
        }),
      };
    }),
  };
}
